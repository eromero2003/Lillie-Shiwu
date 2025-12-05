document.addEventListener('DOMContentLoaded', () => {
  setupMealForms();
  loadMealLog();
});

function setupMealForms() {
  const beforeForm = document.getElementById('before-meal-form');
  const afterForm = document.getElementById('after-meal-form');

  if (beforeForm) {
    beforeForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fileInput = document.getElementById('before-photo');
      await uploadMealPhoto('before', fileInput, beforeForm);
    });
  }

  if (afterForm) {
    afterForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fileInput = document.getElementById('after-photo');
      await uploadMealPhoto('after', fileInput, afterForm);
    });
  }
}

async function uploadMealPhoto(phase, fileInput, form) {
  const resultDiv = document.getElementById('meal-analysis-result');

  if (!fileInput || !fileInput.files || !fileInput.files[0]) {
    alert('Please choose an image first.');
    return;
  }

  const formData = new FormData();
  formData.append('photo', fileInput.files[0]);

  try {
    const res = await fetch(`/api/meal-analyzer/${phase}`, {
      method: 'POST',
      body: formData
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      alert(data.message || 'Error uploading meal photo.');
      return;
    }

    if (resultDiv) {
      resultDiv.textContent = `Saved ${phase} meal photo for ${data.date}.`;
    }

    if (form) form.reset();

    await loadMealLog();
  } catch (err) {
    console.error('Error uploading meal photo:', err);
    alert('Network error while uploading photo.');
  }
}

async function loadMealLog() {
  const logDiv = document.getElementById('meal-analysis-log');
  if (!logDiv) return;

  logDiv.innerHTML = 'Loading...';

  try {
    const res = await fetch('/api/meal-logs');
    const data = await res.json();

    if (!res.ok || !data.success) {
      logDiv.textContent = data.message || 'Error loading meal log.';
      return;
    }

    const items = data.items || [];
    logDiv.innerHTML = '';

    if (!items.length) {
      logDiv.textContent = 'No meal photos yet.';
      return;
    }

    items.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'inventory-item';

      const left = document.createElement('div');

      const title = document.createElement('strong');
      title.textContent =
        (item.phase === 'before' ? 'Before Meal' : 'After Meal') +
        ` – ${item.date}`;
      left.appendChild(title);

      const img = document.createElement('img');
      img.src = item.imageUrl;
      img.alt = `${item.phase} meal photo`;
      img.style.maxWidth = '120px';
      img.style.borderRadius = '8px';
      img.style.display = 'block';
      img.style.marginTop = '6px';
      left.appendChild(img);

      const deleteBtn = document.createElement('button');
      deleteBtn.textContent = 'Delete';
      deleteBtn.className = 'remove-btn';
      deleteBtn.addEventListener('click', () => {
        deleteMealEntry(item.id);
      });

      card.appendChild(left);
      card.appendChild(deleteBtn);

      logDiv.appendChild(card);
    });
  } catch (err) {
    console.error('Error loading meal log:', err);
    logDiv.textContent = 'Error loading meal log.';
  }
}

async function deleteMealEntry(entryId) {
  if (!confirm('Delete this meal photo?')) return;

  try {
    const res = await fetch(`/api/meal-logs/${encodeURIComponent(entryId)}`, {
      method: 'DELETE'
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      alert(data.message || 'Error deleting meal photo.');
      return;
    }
    await loadMealLog();
  } catch (err) {
    console.error('Error deleting meal entry:', err);
    alert('Network error while deleting meal photo.');
  }
}
