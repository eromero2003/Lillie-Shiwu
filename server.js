const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const db = require('./db');
const fs = require('fs');
const app = express();

function getESTDateString() {
  const estString = new Date().toLocaleString('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  const [month, day, year] = estString.split('/');
  return `${year}-${month}-${day}`; 
}

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const user = req.session && req.session.user;
    const baseName =
      (user && user.username) ||
      (user && user.name) ||
      'user';

    const safeName = baseName.toLowerCase().replace(/[^a-z0-9_-]/g, '_');

    const userDir = path.join(uploadDir, safeName);
    if (!fs.existsSync(userDir)) {
      fs.mkdirSync(userDir, { recursive: true });
    }

    req.userUploadSubdir = safeName;

    cb(null, userDir);
  },
  filename: (req, file, cb) => {
    const datePart = getESTDateString(); 
    const timePart = new Date().toLocaleString('en-US', {
      timeZone: 'America/New_York',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).replace(/:/g, '-');

    const ext = path.extname(file.originalname) || '';
    const phase = req.params && req.params.phase ? req.params.phase : 'meal';

    const fileName = `${datePart}_${timePart}_${phase}${ext}`;
    cb(null, fileName);
  }
});

const upload = multer({ storage });

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(
  session({
    secret: 'change-this-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true
    }
  })
);

app.use(express.static(path.join(__dirname, 'public')));

app.use('/uploads', express.static(uploadDir));


function requireLogin(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'Not logged in' });
  }
  next();
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .pbkdf2Sync(password, salt, 100000, 64, 'sha256')
    .toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, hash) {
  const derived = crypto
    .pbkdf2Sync(password, salt, 100000, 64, 'sha256')
    .toString('hex');
  return crypto.timingSafeEqual(
    Buffer.from(hash, 'hex'),
    Buffer.from(derived, 'hex')
  );
}


app.get('/api/session', (req, res) => {
  if (req.session.user) {
    res.json({
      loggedIn: true,
      user: req.session.user
    });
  } else {
    res.json({ loggedIn: false });
  }
});

app.post('/api/register', (req, res) => {
  const { name, username, email, password } = req.body;

  if (!name || !username || !email || !password) {
    return res
      .status(400)
      .json({ error: 'Name, username, email and password are required.' });
  }

  const { salt, hash } = hashPassword(password);
  const stmt = `
    INSERT INTO users (name, username, email, password_hash, password_salt)
    VALUES (?, ?, ?, ?, ?)
  `;

  db.run(stmt, [name, username, email, hash, salt], function (err) {
    if (err) {
      console.error(err);
      return res
        .status(400)
        .json({ error: 'Username or email already exists.' });
    }

    const userId = this.lastID;
    db.run(
      `INSERT OR IGNORE INTO mcp_settings (user_id) VALUES (?)`,
      [userId],
      () => {}
    );
    db.run(
      `INSERT OR IGNORE INTO notification_settings (user_id) VALUES (?)`,
      [userId],
      () => {}
    );

    req.session.user = { id: userId, username, name };
    res.json({ success: true, username, name });
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: 'Username and password required.' });

  const query = `
    SELECT id, name, username, password_hash, password_salt
    FROM users
    WHERE username = ?
  `;

  db.get(query, [username], (err, row) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error.' });
    }
    if (!row || !verifyPassword(password, row.password_salt, row.password_hash)) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    req.session.user = { id: row.id, username: row.username, name: row.name };
    res.json({ success: true, username: row.username, name: row.name });
  });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

app.get('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login.html');
  });
});


app.get('/api/profile', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  db.get(
    `SELECT id, name, email, height_ft, height_in, weight, age, gender, diet, allergies
     FROM users WHERE id = ?`,
    [userId],
    (err, row) => {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      res.json({ success: true, profile: row });
    }
  );
});

app.put('/api/profile', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const {
    name,
    email,
    heightFt,
    heightIn,
    weight,
    age,
    gender,
    diet,
    allergies
  } = req.body;

  db.run(
    `UPDATE users
     SET name = ?, email = ?, height_ft = ?, height_in = ?, weight = ?,
         age = ?, gender = ?, diet = ?, allergies = ?
     WHERE id = ?`,
    [
      name,
      email,
      heightFt,
      heightIn,
      weight,
      age,
      gender,
      diet,
      allergies,
      userId
    ],
    function (err) {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }

      if (req.session.user) {
        req.session.user.name = name;
      }

      res.json({ success: true });
    }
  );
});

app.get('/api/current-user', (req, res) => {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ success: false, loggedIn: false });
  }

  const { id, name, username, height_ft, height_in, weight, diet } =
    req.session.user;

  res.json({
    success: true,
    loggedIn: true,
    id,
    name,
    username,
    height_ft,
    height_in,
    weight,
    diet
  });
});


app.get('/api/inventory', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  db.all(
    `SELECT * FROM inventory WHERE user_id = ? ORDER BY expiration_date`,
    [userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error.' });
      res.json(rows);
    }
  );
});

app.post('/api/inventory', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { item_name, quantity, expiration_date, nutrition_info } = req.body;

  if (!item_name || !quantity || !expiration_date) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  db.run(
    `INSERT INTO inventory (user_id, item_name, quantity, expiration_date, nutrition_info)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, item_name, quantity, expiration_date, nutrition_info || ''],
    function (err) {
      if (err) return res.status(500).json({ error: 'Database error.' });
      res.json({
        success: true,
        item: {
          id: this.lastID,
          user_id: userId,
          item_name,
          quantity,
          expiration_date,
          nutrition_info: nutrition_info || ''
        }
      });
    }
  );
});

app.put('/api/inventory/:id', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { id } = req.params;
  const { item_name, quantity, expiration_date, nutrition_info } = req.body;

  db.run(
    `UPDATE inventory
     SET item_name = ?, quantity = ?, expiration_date = ?, nutrition_info = ?
     WHERE id = ? AND user_id = ?`,
    [item_name, quantity, expiration_date, nutrition_info || '', id, userId],
    function (err) {
      if (err) return res.status(500).json({ error: 'Database error.' });
      if (this.changes === 0)
        return res.status(404).json({ error: 'Item not found.' });
      res.json({ success: true });
    }
  );
});

app.delete('/api/inventory/:id', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { id } = req.params;

  db.run(
    `DELETE FROM inventory WHERE id = ? AND user_id = ?`,
    [id, userId],
    function (err) {
      if (err) return res.status(500).json({ error: 'Database error.' });
      if (this.changes === 0)
        return res.status(404).json({ error: 'Item not found.' });
      res.json({ success: true });
    }
  );
});


app.get('/api/grocery-list', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  db.all(
    `SELECT id, name, checked
       FROM grocery_list
      WHERE user_id = ?
      ORDER BY id DESC`,
    [userId],
    (err, rows) => {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      const items = rows.map((r) => ({
        id: r.id,
        name: r.name,
        checked: !!r.checked
      }));
      res.json({ success: true, items });
    }
  );
});

app.post('/api/grocery-list', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const name = (req.body.item || '').trim();

  if (!name) {
    return res
      .status(400)
      .json({ success: false, message: 'Item name is required.' });
  }

  db.run(
    `INSERT INTO grocery_list (user_id, name, checked)
       VALUES (?, ?, 0)`,
    [userId, name],
    function (err) {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      res.json({ success: true, id: this.lastID });
    }
  );
});

app.put('/api/grocery-list/:id', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { id } = req.params;
  const checked = req.body.checked ? 1 : 0;

  db.run(
    `UPDATE grocery_list
        SET checked = ?
      WHERE id = ? AND user_id = ?`,
    [checked, id, userId],
    function (err) {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      if (this.changes === 0) {
        return res
          .status(404)
          .json({ success: false, message: 'Item not found.' });
      }
      res.json({ success: true });
    }
  );
});

app.delete('/api/grocery-list/:id', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { id } = req.params;

  db.run(
    `DELETE FROM grocery_list WHERE id = ? AND user_id = ?`,
    [id, userId],
    function (err) {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      if (this.changes === 0) {
        return res
          .status(404)
          .json({ success: false, message: 'Item not found.' });
      }
      res.json({ success: true });
    }
  );
});


app.get('/api/low-stock', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  db.all(
    `SELECT item_name AS name, quantity
       FROM inventory
      WHERE user_id = ?
        AND quantity <= 1
      ORDER BY item_name`,
    [userId],
    (err, rows) => {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      res.json({ success: true, items: rows });
    }
  );
});


app.get('/api/diary', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  db.all(
    `SELECT * FROM diary WHERE user_id = ? ORDER BY created_at DESC`,
    [userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error.' });
      res.json(rows);
    }
  );
});

app.post('/api/diary', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { item_name, reason } = req.body;
  if (!item_name || !reason)
    return res.status(400).json({ error: 'Missing required fields.' });

  const created_at = new Date().toISOString();
  db.run(
    `INSERT INTO diary (user_id, item_name, reason, created_at)
     VALUES (?, ?, ?, ?)`,
    [userId, item_name, reason, created_at],
    function (err) {
      if (err) return res.status(500).json({ error: 'Database error.' });
      res.json({
        success: true,
        entry: {
          id: this.lastID,
          user_id: userId,
          item_name,
          reason,
          created_at
        }
      });
    }
  );
});

app.delete('/api/diary/:id', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { id } = req.params;

  db.run(
    `DELETE FROM diary WHERE id = ? AND user_id = ?`,
    [id, userId],
    function (err) {
      if (err) return res.status(500).json({ error: 'Database error.' });
      if (this.changes === 0)
        return res.status(404).json({ error: 'Entry not found.' });
      res.json({ success: true });
    }
  );
});

app.get('/api/waste', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  db.all(
    `SELECT * FROM waste_entries WHERE user_id = ? ORDER BY date DESC`,
    [userId],
    (err, rows) => {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      res.json({ success: true, entries: rows });
    }
  );
});

app.post('/api/waste', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { item, quantity, reason, date } = req.body;
  const finalDate =
    date || new Date().toISOString().split('T')[0]; // yyyy-mm-dd

  db.run(
    `INSERT INTO waste_entries (user_id, item, quantity, reason, date)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, item, quantity, reason, finalDate],
    function (err) {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      res.json({ success: true, id: this.lastID });
    }
  );
});

app.put('/api/waste/:id', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { id } = req.params;
  const { item, quantity, reason, date } = req.body;

  if (!item || quantity == null || !reason || !date) {
    return res.status(400).json({ success: false, message: 'Missing fields.' });
  }

  db.run(
    `UPDATE waste_entries
     SET item = ?, quantity = ?, reason = ?, date = ?
     WHERE id = ? AND user_id = ?`,
    [item, quantity, reason, date, id, userId],
    function (err) {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      if (this.changes === 0) {
        return res
          .status(404)
          .json({ success: false, message: 'Entry not found.' });
      }
      res.json({ success: true });
    }
  );
});

app.delete('/api/waste/:id', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { id } = req.params;

  db.run(
    `DELETE FROM waste_entries WHERE id = ? AND user_id = ?`,
    [id, userId],
    function (err) {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      if (this.changes === 0) {
        return res
          .status(404)
          .json({ success: false, message: 'Entry not found.' });
      }
      res.json({ success: true });
    }
  );
});



app.get('/api/expiration-alerts', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const today = new Date().toISOString().split('T')[0];

  db.all(
    `SELECT * FROM inventory
     WHERE user_id = ?
       AND expiration_date <= date(?, '+7 days')
     ORDER BY expiration_date`,
    [userId, today],
    (err, rows) => {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      res.json({ success: true, alerts: rows });
    }
  );
});

app.delete('/api/account', requireLogin, (req, res) => {
  const userId = req.session.user.id;

  db.serialize(() => {
    const tablesWithUserId = [
      'inventory',
      'diary',
      'waste_entries',
      'saved_recipes',
      'meal_photos',
      'mcp_settings',
      'notification_settings'
    ];

    tablesWithUserId.forEach((table) => {
      db.run(`DELETE FROM ${table} WHERE user_id = ?`, [userId]);
    });

    db.run(`DELETE FROM users WHERE id = ?`, [userId], function (err) {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }

      req.session.destroy(() => {
        res.json({ success: true });
      });
    });
  });
});

const SPOONACULAR_API_KEY = process.env.SPOONACULAR_API_KEY || '';

async function fetchAndCacheRecipes() {
  return new Promise((resolve, reject) => {
    db.all(`SELECT * FROM recipes`, async (err, rows) => {
      if (err) return reject(err);
      if (rows && rows.length > 0) return resolve(rows);

      if (!SPOONACULAR_API_KEY) {
        return resolve([]);
      }

      try {
        const url = `https://api.spoonacular.com/recipes/complexSearch` +
          `?number=40` +
          `&addRecipeInformation=true` +
          `&addRecipeNutrition=true` +
          `&fillIngredients=true` +
          `&sort=healthiness` +
          `&apiKey=${SPOONACULAR_API_KEY}`;

        const response = await fetch(url);
        const json = await response.json();

        const insertStmt = db.prepare(`
          INSERT INTO recipes (external_id, name, description, ingredients,
                               instructions, calories, protein, time,
                               categories, image_url)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        json.results.forEach((r) => {
          const calories =
            r.nutrition && r.nutrition.nutrients
              ? (r.nutrition.nutrients.find((n) => n.name === 'Calories') ||
                  {}).amount || null
              : null;

          const protein =
            r.nutrition && r.nutrition.nutrients
              ? (r.nutrition.nutrients.find((n) => n.name === 'Protein') ||
                  {}).amount || null
              : null;

          const categories = [
            ...(r.diets || []),
            ...(r.cuisines || [])
          ].join(' ');

          const ingredients = (r.extendedIngredients || [])
            .map((i) => i.original)
            .join(', ');

          const instructions =
            (r.analyzedInstructions?.[0]?.steps || [])
              .map((s) => s.step)
              .join('\n') || r.instructions || '';

          insertStmt.run(
            r.id,
            r.title,
            r.summary || '',
            ingredients,
            instructions,
            calories,
            protein,
            r.readyInMinutes || null,
            categories,
            r.image || null
          );
        });

        insertStmt.finalize(() => {
          db.all(`SELECT * FROM recipes`, (err2, newRows) => {
            if (err2) reject(err2);
            else resolve(newRows);
          });
        });
      } catch (apiErr) {
        reject(apiErr);
      }
    });
  });
}

app.get('/api/recipes', requireLogin, async (req, res) => {
  try {
    const recipes = await fetchAndCacheRecipes();
    res.json({ success: true, recipes });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ success: false, message: 'Error loading recipes.' });
  }
});

app.get('/api/recipes/:id', requireLogin, (req, res) => {
  db.get(
    `SELECT * FROM recipes WHERE id = ?`,
    [req.params.id],
    (err, row) => {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      if (!row)
        return res
          .status(404)
          .json({ success: false, message: 'Recipe not found.' });

      res.json({ success: true, recipe: row });
    }
  );
});

app.post('/api/saved-recipes', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const { recipeId } = req.body;

  if (!recipeId) {
    return res.status(400).json({ success: false, message: 'recipeId required' });
  }

  db.get(
    `SELECT id FROM saved_recipes WHERE user_id = ? AND recipe_id = ?`,
    [userId, recipeId],
    (err, row) => {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }

      if (row) {
        db.run(
          `DELETE FROM saved_recipes WHERE id = ?`,
          [row.id],
          (err2) => {
            if (err2) {
              console.error(err2);
              return res.status(500).json({
                success: false,
                message: 'Error updating saved recipes.'
              });
            }
            res.json({ success: true, saved: false });
          }
        );
      } else {
        db.run(
          `INSERT INTO saved_recipes (user_id, recipe_id) VALUES (?, ?)`,
          [userId, recipeId],
          (err2) => {
            if (err2) {
              console.error(err2);
              return res.status(500).json({
                success: false,
                message: 'Error updating saved recipes.'
              });
            }
            res.json({ success: true, saved: true });
          }
        );
      }
    }
  );
});

app.get('/api/saved-recipes', requireLogin, (req, res) => {
  const userId = req.session.user.id;

  db.all(
    `SELECT recipe_id
       FROM saved_recipes
      WHERE user_id = ?`,
    [userId],
    (err, rows) => {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }

      const recipeIds = rows.map((r) => r.recipe_id);
      res.json({ success: true, recipeIds });
    }
  );
});


function saveMealPhoto(userId, phase, filePath, callback) {
  const createdAt = new Date().toISOString();
  db.run(
    `INSERT INTO meal_photos (user_id, phase, image_path, created_at)
     VALUES (?, ?, ?, ?)`,
    [userId, phase, filePath, createdAt],
    callback
  );
}

app.post(
  '/api/meal-analyzer/:phase',
  requireLogin,
  upload.single('photo'),
  (req, res) => {
    const rawPhase = req.params.phase;
    const phase = rawPhase === 'after' ? 'after' : 'before'; 

    if (!req.file) {
      return res
        .status(400)
        .json({ success: false, message: 'No image uploaded.' });
    }

    const userId = req.session.user.id;
    const folder = req.userUploadSubdir || 'user';
    const filePath = `/uploads/${folder}/${req.file.filename}`;

    saveMealPhoto(userId, phase, filePath, (err) => {
      if (err) {
        console.error('Error saving meal photo:', err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error saving meal.' });
      }

      const mealDate = getESTDateString();

      res.json({
        success: true,
        phase,
        date: mealDate,
        imageUrl: filePath
      });
    });
  }
);

app.get('/api/meal-logs', requireLogin, (req, res) => {
  const userId = req.session.user.id;

  db.all(
    `SELECT id, phase, image_path, created_at
       FROM meal_photos
      WHERE user_id = ?
      ORDER BY created_at DESC`,
    [userId],
    (err, rows) => {
      if (err) {
        console.error('Error loading meal log:', err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error loading meals.' });
      }

      const items = rows.map((row) => ({
        id: row.id,
        phase: row.phase,
        date: row.created_at ? row.created_at.slice(0, 10) : null,
        created_at: row.created_at,
        imageUrl: row.image_path
      }));

      res.json({ success: true, items });
    }
  );
});

app.delete('/api/meal-logs/:id', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  const photoId = parseInt(req.params.id, 10);

  if (!photoId) {
    return res
      .status(400)
      .json({ success: false, message: 'Invalid photo id.' });
  }

  db.get(
    `SELECT image_path FROM meal_photos WHERE id = ? AND user_id = ?`,
    [photoId, userId],
    (err, row) => {
      if (err) {
        console.error('Error fetching meal photo:', err);
        return res
          .status(500)
          .json({ success: false, message: 'Database error.' });
      }
      if (!row) {
        return res
          .status(404)
          .json({ success: false, message: 'Photo not found.' });
      }

      const imagePath = row.image_path;

      db.run(
        `DELETE FROM meal_photos WHERE id = ? AND user_id = ?`,
        [photoId, userId],
        (dbErr) => {
          if (dbErr) {
            console.error('Error deleting meal photo:', dbErr);
            return res
              .status(500)
              .json({ success: false, message: 'Database error.' });
          }

          if (imagePath) {
            const diskPath = path.join(
              __dirname,
              imagePath.replace(/^\//, '').replace(/\//g, path.sep)
            );
            fs.unlink(diskPath, (unlinkErr) => {
              if (unlinkErr && unlinkErr.code !== 'ENOENT') {
                console.error('Error deleting meal image file:', unlinkErr);
              }
            });
          }

          res.json({ success: true });
        }
      );
    }
  );
});

app.get('/api/statistics', requireLogin, (req, res) => {
  const userId = req.session.user.id;

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); 

  const startThis = new Date(year, month, 1);
  const startNext = new Date(year, month + 1, 1);
  const startPrev = new Date(year, month - 1, 1);

  function fmt(d) {
    return d.toISOString().split('T')[0]; 
  }

  const startThisStr = fmt(startThis);
  const startNextStr = fmt(startNext);
  const startPrevStr = fmt(startPrev);

  const sql = `
    SELECT SUM(quantity) AS total
      FROM waste_entries
     WHERE user_id = ?
       AND date >= ?
       AND date < ?
  `;

  db.get(sql, [userId, startThisStr, startNextStr], (err, rowThis) => {
    if (err) {
      console.error('Error loading current month waste:', err);
      return res.status(500).json({
        success: false,
        message: 'Database error loading statistics.'
      });
    }

    db.get(sql, [userId, startPrevStr, startThisStr], (err2, rowPrev) => {
      if (err2) {
        console.error('Error loading previous month waste:', err2);
        return res.status(500).json({
          success: false,
          message: 'Database error loading statistics.'
        });
      }

      const thisWaste = rowThis && rowThis.total ? Number(rowThis.total) : 0;
      const prevWaste = rowPrev && rowPrev.total ? Number(rowPrev.total) : 0;
      let wasteChangePercent = 0;
      if (prevWaste > 0) {
        wasteChangePercent = Math.round(
          ((thisWaste - prevWaste) / prevWaste) * 100
        );
      }

      const KG_CO2_PER_UNIT = 2.5;
      const environmentalImpact = Number(
        (thisWaste * KG_CO2_PER_UNIT).toFixed(1)
      );
      const envChangePercent = wasteChangePercent;
      const COST_PER_UNIT = 5; 
      const costThis = thisWaste * COST_PER_UNIT;
      const costPrev = prevWaste * COST_PER_UNIT;

      let moneySaved = 0;
      if (costPrev > costThis) {
        moneySaved = costPrev - costThis;
      }

      const moneyChangePercent = prevWaste > 0 ? -wasteChangePercent : 0;

      res.json({
        success: true,
        stats: {
          monthlyWaste: Number(thisWaste.toFixed(2)),
          wasteChangePercent,
          moneySaved: Number(moneySaved.toFixed(2)),
          moneyChangePercent,
          environmentalImpact,
          envChangePercent
        }
      });
    });
  });
});

app.get('/app', requireLogin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'app.html'));
});

app.get('/', (req, res) => {
  res.redirect('/login.html');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Running on port ${PORT}`);
});

