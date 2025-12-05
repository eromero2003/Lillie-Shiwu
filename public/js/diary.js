document.addEventListener('DOMContentLoaded', function () {
  loadWasteEntries();

  const wasteForm = document.getElementById('waste-entry-form');
  if (wasteForm) {
    wasteForm.addEventListener('submit', async function (e) {
      e.preventDefault();

      const item = document.getElementById('waste-item').value.trim();
      const quantityValue = document.getElementById('waste-quantity').value;
      const reason = document.getElementById('waste-reason').value.trim();

      if (!item || !quantityValue || !reason) {
        alert('Please fill out everything.');
        return;
      }

      const quantity = parseFloat(quantityValue);
      const today = new Date().toISOString().split("T")[0]; 


      try {
        const response = await fetch('/api/waste', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            item,
            quantity,
            reason,
            date: today
          })
        });

        const data = await response.json();

        if (data.success) {
          wasteForm.reset();
          loadWasteEntries(); 
        } else {
          alert('Error adding: ' + (data.message || 'Unknown error'));
        }
      } catch (error) {
        console.error('Error:', error);
        alert('Error while adding');
      }
    });
  }
});

async function loadWasteEntries() {
  try {
    const response = await fetch('/api/waste');
    const data = await response.json();

    if (!data.success) {
      console.error('Error loading:', data.message);
      return;
    }

    const entriesContainer = document.getElementById('recent-entries-card');
    if (!entriesContainer) return;

    const heading = entriesContainer.querySelector('h2');
    entriesContainer.innerHTML = '';
    if (heading) entriesContainer.appendChild(heading);

    if (!data.entries || data.entries.length === 0) {
      const noEntries = document.createElement('p');
      noEntries.textContent = 'No entries yet.';
      entriesContainer.appendChild(noEntries);
      return;
    }

    data.entries.forEach((entry) => {
      entriesContainer.appendChild(renderEntry(entry));
    });
  } catch (error) {
    console.error('Error:', error);
  }
}

function renderEntry(entry) {
  const entryDiv = document.createElement('div');
  entryDiv.className = 'inventory-item';
  entryDiv.dataset.id = entry.id;

  const infoDiv = document.createElement('div');

  const strong = document.createElement('strong');
  strong.textContent = entry.item;

  const p = document.createElement('p');
  const qtyText =
    entry.quantity != null && entry.quantity !== ''
      ? `${entry.quantity} oz · `
      : '';
  p.textContent = `${qtyText}${entry.reason || ''}`;

  const small = document.createElement('small');
  const dateObj = new Date(entry.date);
  small.textContent = dateObj.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  infoDiv.appendChild(strong);
  infoDiv.appendChild(p);
  infoDiv.appendChild(small);

  const actionsDiv = document.createElement('div');

  const editBtn = document.createElement('button');
  editBtn.textContent = 'Edit';
  editBtn.className = 'secondary';
  editBtn.addEventListener('click', () => editEntry(entry));

  const deleteBtn = document.createElement('button');
  deleteBtn.textContent = 'Delete';
  deleteBtn.className = 'remove-btn';
  deleteBtn.addEventListener('click', () => deleteEntry(entry.id));

  actionsDiv.appendChild(editBtn);
  actionsDiv.appendChild(deleteBtn);

  entryDiv.appendChild(infoDiv);
  entryDiv.appendChild(actionsDiv);

  return entryDiv;
}

async function editEntry(entry) {
  const newItem = prompt('Item Name:', entry.item);
  if (newItem === null) return;

  const newQtyStr = prompt('Quantity in oz:', entry.quantity);
  if (newQtyStr === null) return;

  const newReason = prompt('Why did you throw it away?:', entry.reason || '');
  if (newReason === null) return;

  const newQty = parseFloat(newQtyStr);
  if (Number.isNaN(newQty)) {
    alert('Quantity must be a number.');
    return;
  }

  const dateIso = entry.date || new Date().toISOString();

  try {
    const res = await fetch(`/api/waste/${entry.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        item: newItem.trim(),
        quantity: newQty,
        reason: newReason.trim(),
        date: dateIso
      })
    });

    const data = await res.json();
    if (!data.success) {
      alert(data.message || 'Error updating entry.');
      return;
    }

    loadWasteEntries();
  } catch (err) {
    console.error(err);
    alert('Network error while updating entry.');
  }
}

async function deleteEntry(id) {
  if (!confirm('Delete this entry?')) return;

  try {
    const res = await fetch(`/api/waste/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!data.success) {
      alert(data.message || 'Error deleting entry.');
      return;
    }

    loadWasteEntries();
  } catch (err) {
    console.error(err);
    alert('Network error while deleting entry.');
  }
}
