let currentProfile = null;
document.addEventListener('DOMContentLoaded', async function () {
  const sessionRes = await fetch('/api/session');
  const sessionData = await sessionRes.json();
  if (!sessionData.loggedIn) {
    window.location.href = 'login.html';
    return;
  }

  const calculateBtn = document.getElementById('calculate-macros-btn');
  if (calculateBtn) {
    calculateBtn.addEventListener('click', calculateMacros);
  }


  await loadUserProfile();
});

async function loadUserProfile() {
  try {
    const res = await fetch('/api/profile');
    const data = await res.json();
    if (!data.success || !data.profile) return;

    const p = data.profile;
    currentProfile = p;

    const heightFtInput = document.getElementById('height-ft');
    const heightInInput = document.getElementById('height-in');
    const weightInput = document.getElementById('weight-lb');
    const ageInput = document.getElementById('age');
    const genderSelect = document.getElementById('gender');

    if (heightFtInput && p.height_ft != null) {
      heightFtInput.value = p.height_ft;
    }
    if (heightInInput && p.height_in != null) {
      heightInInput.value = p.height_in;
    }
    if (weightInput && p.weight != null) {
      weightInput.value = p.weight;
    }
    if (ageInput && p.age != null) {
      ageInput.value = p.age;
    }
    if (genderSelect && p.gender) {
      genderSelect.value = p.gender;
    }
  } catch (err) {
    console.error('Error loading profile', err);
  }
}

function calculateMacros() {
  const heightFt = parseInt(document.getElementById('height-ft').value);
  const heightIn = parseInt(document.getElementById('height-in').value);
  const weightLb = parseFloat(document.getElementById('weight-lb').value);
  const age = parseInt(document.getElementById('age').value);
  const gender = document.getElementById('gender').value;
  const activity = document.getElementById('activity').value;
  const goal = document.getElementById('goal').value;

  if (
    isNaN(heightFt) ||
    isNaN(heightIn) ||
    isNaN(weightLb) ||
    isNaN(age) ||
    !gender
  ) {
    alert('Please fill in everything');
    return;
  }

  const heightCm = heightFt * 30.48 + heightIn * 2.54;
  const weightKg = weightLb * 0.453592;

  let bmr;
  if (gender === 'male') {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
  } else {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  }

  let tdee;
  switch (activity) {
    case 'sedentary':
      tdee = bmr * 1.2;
      break;
    case 'light':
      tdee = bmr * 1.375;
      break;
    case 'moderate':
      tdee = bmr * 1.55;
      break;
    case 'active':
      tdee = bmr * 1.725;
      break;
    case 'very':
      tdee = bmr * 1.9;
      break;
    default:
      tdee = bmr * 1.2;
  }

  let calories;
  switch (goal) {
    case 'lose':
      calories = tdee - 500;
      break;
    case 'gain':
      calories = tdee + 500;
      break;
    default:
      calories = tdee;
  }

  const protein = weightKg * 1.8; // g
  const fat = (calories * 0.25) / 9; // g
  const carbs = (calories - protein * 4 - fat * 9) / 4; // g
  const fiber = 14 * (calories / 1000); // g per 1000 kcal
  const water = weightKg * 30; // ml

  document.getElementById('calories').textContent =
    Math.round(calories).toLocaleString();
  document.getElementById('protein').textContent = Math.round(protein);
  document.getElementById('carbs').textContent = Math.round(carbs);
  document.getElementById('fat').textContent = Math.round(fat);
  document.getElementById('fiber').textContent = Math.round(fiber);
  document.getElementById('water').textContent =
    Math.round(water).toLocaleString();

  const resultBox = document.getElementById('macro-results');
  if (resultBox) {
    resultBox.style.display = 'block';
  }

  saveUserProfileToServer(heightFt, heightIn, weightLb, age, gender);
}

async function saveUserProfileToServer(
  heightFt,
  heightIn,
  weightLb,
  age,
  gender
) {
  if (!currentProfile) {
    return;
  }

  const payload = {
    name: currentProfile.name,
    email: currentProfile.email,
    heightFt,
    heightIn,
    weight: weightLb,
    age,
    gender,
    diet: currentProfile.diet,
    allergies: currentProfile.allergies
  };

  try {
    await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.error('Error saving profile', err);
  }
}
