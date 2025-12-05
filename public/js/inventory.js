document.addEventListener('DOMContentLoaded', () => {
  loadUserHeader();
  setupAddItemForm();
  loadInventory();
  loadExpirationAlerts();
});

async function loadUserHeader() {
  const nameSpan = document.getElementById('user-name');
  const avatarDiv = document.querySelector('.user-avatar');
  const statsP = document.getElementById('user-stats');

  if (!nameSpan && !avatarDiv && !statsP) return; 

  try {
    const res = await fetch('/api/current-user');
    if (!res.ok) return;
    const data = await res.json();
    if (!data.success) return;

    const { name, username, height_ft, height_in, weight, diet } = data;

    if (nameSpan && name) {
      nameSpan.textContent = name; 
    }
    if (avatarDiv && (name || username)) {
      const initial = (name || username)[0].toUpperCase();
      avatarDiv.textContent = initial;
    }
    if (statsP) {
      const parts = [];
      if (height_ft != null && height_in != null)
        parts.push(`Height: ${height_ft}'${height_in}"`);
      if (weight != null) parts.push(`Weight: ${weight} lbs`);
      if (diet) parts.push(`Diet: ${diet}`);
      statsP.textContent = parts.join(' | ');
    }
  } catch (err) {
    console.error('Error loading current user header:', err);
  }
}


function setupAddItemForm() {
  const form = document.getElementById('add-item-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const item_name = document.getElementById('item-name').value.trim();
    const quantityRaw = document.getElementById('quantity').value;
    const expiration_date =
      document.getElementById('expiration-date').value.trim();
    const nutrition_info =
      document.getElementById('nutrition-info').value.trim();

    const quantity = parseFloat(quantityRaw);

    if (!item_name || !expiration_date || isNaN(quantity)) {
      alert('Please fill in item name, quantity (oz), and expiration date.');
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
        alert(data.error || data.message || 'Error adding item.');
        return;
      }

      form.reset();
      loadInventory();
      loadExpirationAlerts();
    } catch (err) {
      console.error('Error adding inventory item:', err);
      alert('Network error while adding item.');
    }
  });
}

async function loadInventory() {
  const inventoryList = document.getElementById('inventory-list');
  if (!inventoryList) return;

  inventoryList.innerHTML = 'Loading...';

  try {
    const res = await fetch('/api/inventory');

    if (res.status === 401) {
      window.location.href = '/login.html';
      return;
    }

    const items = await res.json(); 

    inventoryList.innerHTML = '';

    if (!Array.isArray(items) || items.length === 0) {
      const p = document.createElement('p');
      p.textContent = 'No items in inventory.';
      inventoryList.appendChild(p);
      return;
    }

    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'inventory-item';
      row.dataset.id = item.id;

      const info = document.createElement('span');
      info.textContent = `${item.item_name} (${item.quantity} oz)${
        item.expiration_date ? ' – exp: ' + item.expiration_date : ''
      }`;

      const removeBtn = document.createElement('button');
      removeBtn.className = 'remove-btn';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () =>
        removeInventoryItem(item.id)
      );

      row.appendChild(info);
      row.appendChild(removeBtn);

      inventoryList.appendChild(row);
    });
  } catch (err) {
    console.error('Error loading inventory:', err);
    inventoryList.textContent = 'Error loading inventory.';
  }
}

async function removeInventoryItem(id) {
  if (!confirm('Remove this item from your inventory?')) return;

  try {
    const res = await fetch(`/api/inventory/${id}`, {
      method: 'DELETE'
    });
    const data = await res.json();

    if (!res.ok || !data.success) {
      alert(data.error || data.message || 'Error removing item.');
      return;
    }

    loadInventory();
    loadExpirationAlerts();
  } catch (err) {
    console.error('Error removing item:', err);
    alert('Network error while removing item.');
  }
}


async function loadExpirationAlerts() {
  const alertsList = document.getElementById('expiration-alerts');
  if (!alertsList) return;

  alertsList.innerHTML = 'Loading...';

  try {
    const res = await fetch('/api/expiration-alerts');

    if (res.status === 401) {
      window.location.href = '/login.html';
      return;
    }

    const data = await res.json();
    alertsList.innerHTML = '';

    if (!data.success || !Array.isArray(data.alerts) || data.alerts.length === 0) {
      const p = document.createElement('p');
      p.textContent = 'No expiration alerts.';
      alertsList.appendChild(p);
      return;
    }

    data.alerts.forEach((item) => {
      const alertDiv = document.createElement('div');
      alertDiv.className = 'inventory-item';
      alertDiv.textContent = `${item.item_name} (${item.quantity} oz) expires on ${item.expiration_date}`;
      alertsList.appendChild(alertDiv);
    });
  } catch (err) {
    console.error('Error loading expiration alerts:', err);
    alertsList.textContent = 'Error loading alerts.';
  }
}
