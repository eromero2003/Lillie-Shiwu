document.addEventListener('DOMContentLoaded', function () {
  loadGroceryList();
  loadLowStockItems();

  const addGroceryBtn = document.getElementById('add-grocery-btn');
  const groceryInput = document.getElementById('grocery-item');

  if (addGroceryBtn && groceryInput) {
    addGroceryBtn.addEventListener('click', async function () {
      const item = groceryInput.value.trim();
      if (!item) return;

      try {
        const response = await fetch('/api/grocery-list', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ item })
        });

        const data = await response.json();
        if (data.success) {
          groceryInput.value = '';
          loadGroceryList();
        } else {
          alert('Error adding grocery item: ' + (data.message || 'Unknown error'));
        }
      } catch (err) {
        console.error(err);
        alert('Error adding the grocery item');
      }
    });

    groceryInput.addEventListener('keypress', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        addGroceryBtn.click();
      }
    });
  }

  document.querySelectorAll('.read-more-btn').forEach((btn) => {
    btn.addEventListener('click', function () {
      const topic = this.getAttribute('data-topic');
      openStorageLink(topic);
    });
  });

  document.querySelectorAll('.download-btn').forEach((btn) => {
    btn.addEventListener('click', function () {
      const resource = this.getAttribute('data-resource');
      openDownloadLink(resource);
    });
  });
});


async function loadGroceryList() {
  try {
    const response = await fetch('/api/grocery-list');
    const data = await response.json();

    if (!data.success) {
      console.error('Error loading grocery list:', data.message);
      return;
    }

    const groceryList = document.getElementById('grocery-list');
    if (!groceryList) return;

    groceryList.innerHTML = '';

    if (!data.items || data.items.length === 0) {
      const noItems = document.createElement('p');
      noItems.textContent = 'Your grocery list is empty.';
      groceryList.appendChild(noItems);
      return;
    }

    data.items.forEach((item) => {
      const itemId = 'item-' + item.id;
      const row = document.createElement('div');
      row.className = 'inventory-item';
      row.innerHTML = `
        <div>
          <input type="checkbox"
                 id="${itemId}"
                 class="grocery-checkbox"
                 ${item.checked ? 'checked' : ''}>
          <label for="${itemId}"
                 style="display:inline; ${item.checked ? 'text-decoration: line-through;' : ''}">
            ${item.name}
          </label>
        </div>
        <button class="remove-btn" data-id="${item.id}">×</button>
      `;
      groceryList.appendChild(row);
    });

    groceryList.querySelectorAll('.grocery-checkbox').forEach((checkbox) => {
      checkbox.addEventListener('change', toggleGroceryItem);
    });

    groceryList.querySelectorAll('.remove-btn').forEach((btn) => {
      btn.addEventListener('click', removeGroceryItem);
    });
  } catch (err) {
    console.error('Error:', err);
  }
}

async function toggleGroceryItem() {
  const itemId = this.id.replace('item-', '');
  const checked = this.checked;

  try {
    const response = await fetch(`/api/grocery-list/${itemId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checked })
    });

    const data = await response.json();
    if (!data.success) {
      console.error('Error updating grocery item:', data.message);
      this.checked = !checked;
      return;
    }

    const label = this.nextElementSibling;
    label.style.textDecoration = checked ? 'line-through' : 'none';
  } catch (err) {
    console.error(err);
    this.checked = !checked;
  }
}

async function removeGroceryItem() {
  const itemId = this.getAttribute('data-id');

  try {
    const response = await fetch(`/api/grocery-list/${itemId}`, {
      method: 'DELETE'
    });
    const data = await response.json();

    if (data.success) {
      this.closest('.inventory-item').remove();
    } else {
      alert('Error removing grocery item: ' + (data.message || 'Unknown error'));
    }
  } catch (err) {
    console.error(err);
    alert('Error');
  }
}


async function loadLowStockItems() {
  try {
    const response = await fetch('/api/low-stock');
    const data = await response.json();

    const lowStock = document.getElementById('low-stock-items');
    if (!lowStock) return;

    lowStock.innerHTML = '';

    if (!data.success || !data.items || data.items.length === 0) {
      const p = document.createElement('p');
      p.textContent = 'No low stock items.';
      lowStock.appendChild(p);
      return;
    }

    data.items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'inventory-item';
      row.innerHTML = `
        <span>${item.name} (Low stock: ${item.quantity})</span>
        <button class="add-to-list-btn" data-item="${item.name}">Add to list</button>
      `;
      lowStock.appendChild(row);
    });

    lowStock.querySelectorAll('.add-to-list-btn').forEach((btn) => {
      btn.addEventListener('click', function () {
        const itemName = this.getAttribute('data-item');
        const input = document.getElementById('grocery-item');
        const addBtn = document.getElementById('add-grocery-btn');
        if (input && addBtn) {
          input.value = itemName;
          addBtn.click();
        }
      });
    });
  } catch (err) {
    console.error('Error loading low stock items:', err);
  }
}


function openStorageLink(topic) {
  const urls = {
    expiration:
      'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/food-product-dating',
    freezing:
      'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/freezing-and-food-safety',
    produce:
      'https://www.webmd.com/food-recipes/ss/slideshow-food-freshness-tricks-hacks'
  };

  const url = urls[topic];
  if (!url) {
    alert('No resource.');
    return;
  }
  window.open(url, '_blank');
}

function openDownloadLink(resource) {
  const urls = {
    'meal-planner': 'https://www.canva.com/planners/templates/meal/',
    'storage-guide':
      'https://www.nutrition.gov/topics/food-safety/safe-food-storage'
  };

  const url = urls[resource];
  if (!url) {
    alert('No download configured for this resource.');
    return;
  }
  window.open(url, '_blank');
}
