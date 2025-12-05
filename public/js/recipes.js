let allRecipes = [];
let savedIds = new Set();
let currentFilter = 'all';
let currentSearch = '';
let ingredientTokens = [];
let inventoryIngredientTokens = [];

document.addEventListener('DOMContentLoaded', async () => {
  try {
    await loadUserProfile();
    await loadRecipes();
    setupFilterTags();
    setupSearch();
    setupIngredientFilter();
    await loadInventoryIngredients();
  } catch (err) {
    console.error(err);
  }
});


async function loadUserProfile() {
  const infoEl = document.getElementById('user-profile-info');
  if (!infoEl) return;

  try {
    const res = await fetch('/api/profile');
    if (!res.ok) return;
    const data = await res.json();
    if (!data.success || !data.profile) return;

    const p = data.profile;
    const parts = [];

    if (p.height_ft != null && p.height_in != null) {
      parts.push(`${p.height_ft}'${p.height_in}"`);
    }
    if (p.weight != null) {
      parts.push(`${p.weight} lbs`);
    }
    if (p.diet) {
      parts.push(`${p.diet} diet`);
    }

    if (parts.length) {
      infoEl.textContent = `Yes recipes specifically for you: ${parts.join(
        ', '
      )}`;
    }
  } catch (err) {
    console.error('Error loading profile for recipe header:', err);
  }
}


async function loadRecipes() {
  const container = document.getElementById('recipe-container');
  if (!container) return;

  container.textContent = 'Loading recipes...';

  try {
    const [recipesRes, savedRes] = await Promise.all([
      fetch('/api/recipes'),
      fetch('/api/saved-recipes')
    ]);

    if (recipesRes.status === 401 || savedRes.status === 401) {
      window.location.href = '/login.html';
      return;
    }

    const recipesData = await recipesRes.json();
    const savedData = await savedRes.json();

    if (!recipesRes.ok || !recipesData.success) {
      container.textContent = recipesData.message || 'Error loading recipes.';
      return;
    }

    allRecipes = recipesData.recipes || [];

    if (savedRes.ok && savedData.success && Array.isArray(savedData.recipeIds)) {
      savedIds = new Set(savedData.recipeIds);
    } else {
      savedIds = new Set();
    }

    renderRecipes();
  } catch (err) {
    console.error('Error loading recipes:', err);
    container.textContent = 'Error loading recipes.';
  }
}


function setupFilterTags() {
  const tags = document.querySelectorAll('.recipe-tag');
  tags.forEach((tag) => {
    tag.addEventListener('click', () => {
      tags.forEach((t) => t.classList.remove('active'));
      tag.classList.add('active');
      currentFilter = tag.dataset.filter || 'all';
      if (currentFilter === 'inventory') {
        const input = document.getElementById('ingredient-filter');
        if (input && inventoryIngredientTokens.length) {
          input.value = inventoryIngredientTokens.join(', ');
          ingredientTokens = [...inventoryIngredientTokens];
        }
      }

      renderRecipes();
    });
  });
}

function setupSearch() {
  const input = document.getElementById('recipe-search');
  if (!input) return;

  input.addEventListener('input', () => {
    currentSearch = input.value.toLowerCase();
    renderRecipes();
  });
}


function setupIngredientFilter() {
  const input = document.getElementById('ingredient-filter');
  if (!input) return;

  input.addEventListener('input', () => {
    const raw = input.value.toLowerCase();
    ingredientTokens = raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    renderRecipes();
  });

  const inventoryBtn = document.getElementById('inventory-filter-btn');
  if (inventoryBtn) {
    inventoryBtn.addEventListener('click', () => {
      if (!inventoryIngredientTokens.length) {
        alert('No inventory ingredients found yet.');
        return;
      }

      const existing = ingredientTokens.slice();
      const combinedSet = new Set([
        ...inventoryIngredientTokens,
        ...existing
      ]);
      const combined = Array.from(combinedSet);

      const inputEl = document.getElementById('ingredient-filter');
      if (inputEl) {
        inputEl.value = combined.join(', ');
      }

      ingredientTokens = combined;
      renderRecipes();
    });
  }
}


async function loadInventoryIngredients() {
  const displayEl = document.getElementById('inventory-ingredient-list');
  if (!displayEl) return;

  try {
    const res = await fetch('/api/inventory');
    if (res.status === 401) {
      displayEl.textContent = 'Please log in to see your inventory.';
      return;
    }
    if (!res.ok) {
      displayEl.textContent = 'Could not load inventory ingredients.';
      return;
    }

    const items = await res.json();
    if (!Array.isArray(items) || !items.length) {
      displayEl.textContent = 'No items in the inventory yet.';
      inventoryIngredientTokens = [];
      return;
    }

    const set = new Set();
    items.forEach((item) => {
      if (item.item_name) {
        set.add(item.item_name.toLowerCase());
      }
    });

    inventoryIngredientTokens = Array.from(set);
    displayEl.textContent = inventoryIngredientTokens.join(', ');
  } catch (err) {
    console.error('Error loading inventory ingredients:', err);
    displayEl.textContent = 'Error loading inventory ingredients.';
  }
}


function renderRecipes() {
  const container = document.getElementById('recipe-container');
  if (!container) return;

  container.innerHTML = '';

  const tagFiltered = allRecipes.filter((r) => {
    const cats = (r.categories || '').toLowerCase();

    if (currentFilter === 'mediterranean') {
      return cats.includes('mediterranean');
    }
    if (currentFilter === 'low-calorie') {
      return r.calories != null && r.calories <= 400;
    }
    if (currentFilter === 'high-protein') {
      return r.protein != null && r.protein >= 20;
    }
    if (currentFilter === 'vegetarian') {
      return cats.includes('vegetarian');
    }
    if (currentFilter === 'vegan') {
      return cats.includes('vegan');
    }
    if (currentFilter === 'pescatarian') {
      return cats.includes('pescatarian');
    }
    if (currentFilter === 'quick') {
      return r.time != null && r.time <= 30;
    }
    if (currentFilter === 'saved') {
      return savedIds.has(r.id);
    }
    return true;
  });

  const ingredientsLower = (r) => (r.ingredients || '').toLowerCase();

  const ingredientFiltered = tagFiltered.filter((r) => {
    let tokensToUse;

    if (currentFilter === 'inventory') {
      const comboSet = new Set([
        ...inventoryIngredientTokens,
        ...ingredientTokens
      ]);
      tokensToUse = Array.from(comboSet);
    } else {
      tokensToUse = ingredientTokens;
    }

    if (!tokensToUse.length) return true;

    const ingStr = ingredientsLower(r);
    return tokensToUse.every((token) => ingStr.includes(token));
  });

  const searched = ingredientFiltered.filter((r) => {
    if (!currentSearch) return true;
    const haystack = `${r.name || ''} ${(r.ingredients || '')}`.toLowerCase();
    return haystack.includes(currentSearch);
  });

  if (!searched.length) {
    container.textContent = 'No recipes match the filters yet.';
    return;
  }

  searched.forEach((recipe) => {
    container.appendChild(renderRecipeCard(recipe));
  });
}

function renderRecipeCard(recipe) {
  const card = document.createElement('div');
  card.className = 'glass-card recipe-card';
  card.style.cursor = 'pointer';

  if (recipe.image_url) {
    const img = document.createElement('img');
    img.src = recipe.image_url;
    img.alt = recipe.name || 'Recipe image';
    img.className = 'recipe-image';
    card.appendChild(img);
  }

  const titleEl = document.createElement('h3');
  titleEl.textContent = recipe.name || 'Untitled recipe';
  card.appendChild(titleEl);

  const meta = document.createElement('div');
  meta.className = 'recipe-meta';
  meta.style.display = 'flex';
  meta.style.gap = '1rem';
  meta.style.marginTop = '0.25rem';
  meta.style.fontSize = '0.9rem';
  meta.style.opacity = '0.85';

  const calSpan = document.createElement('span');
  calSpan.textContent =
    recipe.calories != null ? `${recipe.calories} calories` : '— calories';
  meta.appendChild(calSpan);

  const proteinSpan = document.createElement('span');
  proteinSpan.textContent =
    recipe.protein != null ? `${recipe.protein} g protein` : '— g protein';
  meta.appendChild(proteinSpan);

  if (recipe.time != null) {
    const timeSpan = document.createElement('span');
    timeSpan.textContent = `${recipe.time} min`;
    meta.appendChild(timeSpan);
  }

  card.appendChild(meta);

  if (recipe.description) {
    const desc = document.createElement('p');
    desc.innerHTML = stripHtml(recipe.description).slice(0, 140) + '…';
    desc.style.marginTop = '0.5rem';
    card.appendChild(desc);
  }

  const saveBtn = document.createElement('button');
  saveBtn.className = 'secondary recipe-save-btn';
  saveBtn.style.marginTop = '0.5rem';

  function syncSaveButton() {
    const isSaved = savedIds.has(recipe.id);
    saveBtn.textContent = isSaved ? 'Saved' : 'Save';
  }

  syncSaveButton();

  saveBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleSaveRecipe(recipe.id, saveBtn);
  });

  card.addEventListener('click', () => {
    openRecipeDetail(recipe.id);
  });

  card.appendChild(saveBtn);

  return card;
}

async function toggleSaveRecipe(recipeId, button) {
  try {
    const res = await fetch('/api/saved-recipes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipeId })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.message || 'Error updating saved recipes.');
      return;
    }

    if (data.saved) {
      savedIds.add(recipeId);
    } else {
      savedIds.delete(recipeId);
    }

    if (button) {
      button.textContent = savedIds.has(recipeId) ? 'Saved' : 'Save';
    }

    if (currentFilter === 'saved') {
      renderRecipes();
    }
  } catch (err) {
    console.error('Error toggling saved recipe:', err);
    alert('Network error while saving recipe.');
  }
}


async function openRecipeDetail(recipeId) {
  const detailEl = document.getElementById('recipe-detail');
  if (!detailEl) return;

  detailEl.style.display = 'block';
  detailEl.textContent = 'Loading recipe...';

  try {
    const res = await fetch(`/api/recipes/${recipeId}`);
    const data = await res.json();

    if (!res.ok || !data.success || !data.recipe) {
      detailEl.textContent = data.message || 'Could not load recipe.';
      return;
    }

    const r = data.recipe;

    const calories =
      r.calories != null ? `${r.calories} calories` : '— calories';
    const protein =
      r.protein != null ? `${r.protein} g protein` : '— g protein';
    const time = r.time != null ? `${r.time} minutes` : '';

    const ingredientsList = (r.ingredients || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => `<li>${s}</li>`)
      .join('');

    const instructionsHtml = (r.instructions || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `<p>${line}</p>`)
      .join('');

    detailEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:1rem;">
        <h2 style="margin:0;">${r.name}</h2>
        <button id="recipe-detail-close" class="secondary">Close</button>
      </div>

      <div style="margin-top:0.5rem; font-size:0.9rem; opacity:0.85;">
        <span>${calories}</span>
        &nbsp;•&nbsp;
        <span>${protein}</span>
        ${time ? '&nbsp;•&nbsp;<span>' + time + '</span>' : ''}
      </div>

      ${
        r.image_url
          ? `<img src="${r.image_url}" alt="${
              r.name || 'Recipe image'
            }"
                 style="width:100%; max-height:300px; object-fit:cover; border-radius:1rem; margin:1rem 0;">`
          : ''
      }

      ${
        ingredientsList
          ? `<h3>Ingredients</h3><ul>${ingredientsList}</ul>`
          : ''
      }

      ${
        instructionsHtml
          ? `<h3>Instructions</h3>${instructionsHtml}`
          : ''
      }
    `;

    const closeBtn = document.getElementById('recipe-detail-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        detailEl.style.display = 'none';
      });
    }
  } catch (err) {
    console.error('Error loading recipe detail:', err);
    detailEl.textContent = 'Error loading recipe.';
  }
}

function stripHtml(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html || '';
  return tmp.textContent || tmp.innerText || '';
}
