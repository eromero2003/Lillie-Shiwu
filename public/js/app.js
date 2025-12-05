document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await fetch('/api/session');
    const data = await res.json();

    if (!data.loggedIn) {
      window.location.href = '/login.html';
      return;
    }

    const username = data.username;
    const welcomeText = document.getElementById('welcome-text');
    const avatar = document.getElementById('user-avatar');
    if (welcomeText) {
      welcomeText.textContent = `Welcome, ${username}`;
    }
    if (avatar && username) {
      avatar.textContent = username.charAt(0).toUpperCase();
    }

    await loadInventory();
    await loadDiary();
  } catch (err) {
    console.error(err);
    window.location.href = '/login.html';
  }

  setupTabs();
  setupLogout();
  setupInventoryForm();
  setupDiaryForm();
  setupMCP();
  setupRecipeTags();
});

function setupTabs() {
  const navItems = document.querySelectorAll('.nav-item[data-tab]');
  const tabContents = document.querySelectorAll('.tab-content');

  navItems.forEach((item) => {
    item.addEventListener('click', () => {
      const tabId = item.getAttribute('data-tab');

      tabContents.forEach((tab) => tab.classList.remove('active'));
      document.getElementById(tabId).classList.add('active');

      navItems.forEach((nav) => nav.classList.remove('active'));
      item.classList.add('active');
    });
  });

  document.querySelectorAll('[data-tab-link]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab-link');
      const targetNav = document.querySelector(`.nav-item[data-tab="${tabId}"]`);
      if (targetNav) targetNav.click();
    });
  });
}

function setupLogout() {
  const logoutLink = document.getElementById('logout-link');
  if (!logoutLink) return;

  logoutLink.addEventListener('click', async () => {
    try {
      await fetch('/api/logout', { method: 'POST' });
    } catch (err) {
      console.error(err);
    }
    window.location.href = '/login.html';
  });
}


async function loadInventory() {
  const list = document.getElementById('inventory-list');
  if (!list) return;

  list.innerHTML = 'Loading...';

  try {
    const res = await fetch('/api/inventory');
    if (!res.ok) {
      list.textContent = 'You need to log in.';
      return;
    }
    const items = await res.json();

    if (!items.length) {
      list.textContent = 'No items yet plz add.';
      return;
    }

    list.innerHTML = '';
    items.forEach((item) => {
      list.appendChild(renderInventoryItem(item));
    });
  } catch (err) {
    console.error(err);
    list.textContent = 'Error loading inventory.';
  }
}

function renderInventoryItem(item) {
  const div = document.createElement('div');
  div.className = 'inventory-item';
  div.dataset.id = item.id;

  const info = document.createElement('span');
  info.textContent = `${item.item_name} (${item.quantity}) - exp: ${item.expiration_date}`;

  const btnBox = document.createElement('div');

  const editBtn = document.createElement('button');
  editBtn.textContent = 'Edit';
  editBtn.className = 'secondary';
  editBtn.addEventListener('click', () => editInventoryItem(item, div));

  const deleteBtn = document.createElement('button');
  deleteBtn.textContent = 'Delete';
  deleteBtn.className = 'remove-btn';
  deleteBtn.addEventListener('click', () => deleteInventoryItem(item.id));

  btnBox.appendChild(editBtn);
  btnBox.appendChild(deleteBtn);

  div.appendChild(info);
  div.appendChild(btnBox);
  return div;
}

function setupInventoryForm() {
  const form = document.getElementById('add-item-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const item_name = form['item-name'].value.trim();
    const quantity = parseFloat(form['quantity'].value);
    const expiration_date = form['expiration-date'].value;
    const nutrition_info = form['nutrition-info'].value;

    if (!item_name || !quantity || !expiration_date) {
      alert('Please fill out item name, quantity, and expiration date.');
      return;
    }

    try {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          item_name,
          quantity,
          expiration_date,
          nutrition_info
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || 'Error adding item.');
        return;
      }

      form.reset();
      loadInventory();
    } catch (err) {
      console.error(err);
      alert('Network error.');
    }
  });
}

function editInventoryItem(item, container) {
  const name = prompt('New item name:', item.item_name);
  if (name === null) return;
  const quantity = prompt('New quantity:', item.quantity);
  if (quantity === null) return;
  const exp = prompt('New expiration date (YYYY-MM-DD):', item.expiration_date);
  if (exp === null) return;
  const nutrition = prompt(
    'New nutrition info (optional):',
    item.nutrition_info || ''
  );
  if (nutrition === null) return;

  fetch(`/api/inventory/${item.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      item_name: name,
      quantity: parseFloat(quantity),
      expiration_date: exp,
      nutrition_info: nutrition
    })
  })
    .then((res) => res.json())
    .then((data) => {
      if (!data.success) {
        alert(data.error || 'Error updating item.');
      } else {
        loadInventory();
      }
    })
    .catch((err) => {
      console.error(err);
      alert('Network error.');
    });
}

function deleteInventoryItem(id) {
  if (!confirm('Delete this item?')) return;

  fetch(`/api/inventory/${id}`, { method: 'DELETE' })
    .then((res) => res.json())
    .then((data) => {
      if (!data.success) {
        alert(data.error || 'Error deleting item.');
      } else {
        loadInventory();
      }
    })
    .catch((err) => {
      console.error(err);
      alert('Network error.');
    });
}


async function loadDiary() {
  const list = document.getElementById('diary-list');
  if (!list) return;

  list.innerHTML = 'Loading...';

  try {
    const res = await fetch('/api/diary');
    if (!res.ok) {
      list.textContent = 'You need to be logged in for diary.';
      return;
    }
    const entries = await res.json();

    if (!entries.length) {
      list.textContent = 'No entries yet.';
      return;
    }

    list.innerHTML = '';
    entries.forEach((entry) => {
      const itemDiv = document.createElement('div');
      itemDiv.className = 'inventory-item';
      itemDiv.dataset.id = entry.id;

      const textDiv = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = entry.item_name;
      const p = document.createElement('p');
      p.textContent = entry.reason;
      const small = document.createElement('small');
      small.textContent = new Date(entry.created_at).toLocaleString();

      textDiv.appendChild(strong);
      textDiv.appendChild(document.createElement('br'));
      textDiv.appendChild(p);
      textDiv.appendChild(document.createElement('br'));
      textDiv.appendChild(small);

      const deleteBtn = document.createElement('button');
      deleteBtn.textContent = 'Delete';
      deleteBtn.className = 'remove-btn';
      deleteBtn.addEventListener('click', () => deleteDiaryEntry(entry.id));

      itemDiv.appendChild(textDiv);
      itemDiv.appendChild(deleteBtn);

      list.appendChild(itemDiv);
    });
  } catch (err) {
    console.error(err);
    list.textContent = 'Error loading diary.';
  }
}

function setupDiaryForm() {
  const form = document.getElementById('diary-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const item_name = form['waste-item'].value.trim();
    const reason = form['waste-reason'].value.trim();

    if (!item_name || !reason) {
      alert('Please fill in both fields.');
      return;
    }

    try {
      const res = await fetch('/api/diary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_name, reason })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || 'Error adding diary entry.');
        return;
      }

      form.reset();
      loadDiary();
    } catch (err) {
      console.error(err);
      alert('Network error.');
    }
  });
}

function deleteDiaryEntry(id) {
  if (!confirm('Delete this diary entry?')) return;

  fetch(`/api/diary/${id}`, { method: 'DELETE' })
    .then((res) => res.json())
    .then((data) => {
      if (!data.success) {
        alert(data.error || 'Error deleting diary entry.');
      } else {
        loadDiary();
      }
    })
    .catch((err) => {
      console.error(err);
      alert('Network error.');
    });
}

function setupRecipeTags() {
  document.querySelectorAll('.recipe-tag').forEach((tag) => {
    tag.addEventListener('click', function () {
      document.querySelectorAll('.recipe-tag').forEach((t) => t.classList.remove('active'));
      this.classList.add('active');
    });
  });
}
