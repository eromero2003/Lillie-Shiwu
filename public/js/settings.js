document.addEventListener('DOMContentLoaded', function () {
  loadUserProfile();

  const profileForm = document.getElementById('user-profile-form');
  if (profileForm) {
    profileForm.addEventListener('submit', async function (e) {
      e.preventDefault();

      const name = document.getElementById('settings-name').value;
      const email = document.getElementById('settings-email').value;
      const heightFt = document.getElementById('settings-height-ft').value;
      const heightIn = document.getElementById('settings-height-in').value;
      const weight = document.getElementById('settings-weight').value;
      const age = document.getElementById('settings-age').value;
      const gender = document.getElementById('settings-gender').value;
      const diet = document.getElementById('settings-diet').value;
      const allergies = document.getElementById('settings-allergies').value;

      try {
        const response = await fetch('/api/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name,
            email,
            heightFt,
            heightIn,
            weight,
            age,
            gender,
            diet,
            allergies
          })
        });

        const data = await response.json();

        if (data.success) {
          alert('Profile updated successfully!');
        } else {
          alert('Error updating profile: ' + data.message);
        }
      } catch (error) {
        console.error('Error:', error);
        alert('Error updating your profile');
      }
    });
  }

  const accountForm = document.getElementById('account-settings-form');
  if (accountForm) {
    accountForm.addEventListener('submit', async function (e) {
      e.preventDefault();

      const currentPassword = document.getElementById('current-password').value;
      const newPassword = document.getElementById('new-password').value;
      const confirmPassword = document.getElementById('confirm-password').value;

      if (newPassword && newPassword !== confirmPassword) {
        alert('New passwords do not match!');
        return;
      }

      const notifyExpiration = document.getElementById('notify-expiration').checked;
      const notifyTips = document.getElementById('notify-tips').checked;
      const notifyRecipes = document.getElementById('notify-recipes').checked;

      try {
        const response = await fetch('/api/account-settings', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            currentPassword,
            newPassword,
            notifications: {
              expiration: notifyExpiration,
              tips: notifyTips,
              recipes: notifyRecipes
            }
          })
        });

        const data = await response.json();

        if (data.success) {
          alert('Account settings updated successfully!');
          accountForm.reset();
        } else {
          alert('Error updating account settings: ' + data.message);
        }
      } catch (error) {
        console.error('Error:', error);
        alert('An error occurred while updating account settings');
      }
    });
  }

  const deleteAccountBtn = document.getElementById('delete-account-btn');
  if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener('click', async function () {
      if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
        try {
          const response = await fetch('/api/account', {
            method: 'DELETE'
          });

          const data = await response.json();

          if (data.success) {
            alert('Account deleted successfully!');
            window.location.href = 'login.html';
          } else {
            alert('Error deleting account: ' + data.message);
          }
        } catch (error) {
          console.error('Error:', error);
          alert('An error occurred while deleting your account');
        }
      }
    });
  }
});

async function loadUserProfile() {
  try {
    const response = await fetch('/api/profile');
    const data = await response.json();

    if (data.success && data.profile) {
      const p = data.profile;
      const nameInput = document.getElementById('settings-name');
      const emailInput = document.getElementById('settings-email');
      const heightFtInput = document.getElementById('settings-height-ft');
      const heightInInput = document.getElementById('settings-height-in');
      const weightInput = document.getElementById('settings-weight');
      const ageInput = document.getElementById('settings-age');
      const genderSelect = document.getElementById('settings-gender');
      const dietSelect = document.getElementById('settings-diet');
      const allergiesInput = document.getElementById('settings-allergies');

      if (nameInput) nameInput.value = p.name || '';
      if (emailInput) emailInput.value = p.email || '';

      if (heightFtInput)
        heightFtInput.value = p.height_ft ?? p.heightFt ?? '';
      if (heightInInput)
        heightInInput.value = p.height_in ?? p.heightIn ?? '';
      if (weightInput)
        weightInput.value = p.weight != null ? p.weight : '';
      if (ageInput)
        ageInput.value = p.age != null ? p.age : '';

      if (genderSelect && p.gender) {
        Array.from(genderSelect.options).forEach((opt) => {
          if (opt.value === p.gender) opt.selected = true;
        });
      }

      if (dietSelect && p.diet) {
        Array.from(dietSelect.options).forEach((opt) => {
          if (opt.value === p.diet) opt.selected = true;
        });
      }

      if (allergiesInput) allergiesInput.value = p.allergies || '';
    } else {
      console.error('Error loading user profile:', data.message);
    }
  } catch (error) {
    console.error('Error:', error);
  }
}
