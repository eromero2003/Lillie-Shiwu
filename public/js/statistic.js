document.addEventListener('DOMContentLoaded', function () {
  loadStatistics();
});

async function loadStatistics() {
  try {
    const response = await fetch('/api/statistics');
    if (!response.ok) {
      console.error('Error loading statistics: HTTP', response.status);
      return;
    }

    const data = await response.json();
    if (!data.success || !data.stats) {
      console.error('Error loading statistics:', data.message);
      return;
    }

    const stats = data.stats;

    const monthlyWasteEl = document.getElementById('monthly-waste');
    if (monthlyWasteEl) {
      monthlyWasteEl.textContent = `${stats.monthlyWaste} kg`;
    }

    const moneySavedEl = document.getElementById('money-saved');
    if (moneySavedEl) {
      moneySavedEl.textContent = `$${stats.moneySaved.toFixed(2)}`;
    }

    const envImpactEl = document.getElementById('env-impact');
    if (envImpactEl) {
      envImpactEl.textContent = `${stats.environmentalImpact} kg CO₂`;
    }

    const wasteChangeEl = document.getElementById('waste-change');
    if (wasteChangeEl) {
      const pct = stats.wasteChangePercent;
      if (pct === 0) {
        wasteChangeEl.textContent = 'No change from last month';
        wasteChangeEl.className = 'stat-change';
      } else if (pct < 0) {
        wasteChangeEl.textContent = `↓ ${Math.abs(pct)}% from last month`;
        wasteChangeEl.className = 'stat-change positive';
      } else {
        wasteChangeEl.textContent = `↑ ${pct}% from last month`;
        wasteChangeEl.className = 'stat-change negative';
      }
    }

    const moneyChangeEl = document.getElementById('money-change');
    if (moneyChangeEl) {
      const pct = stats.moneyChangePercent;
      if (pct === 0) {
        moneyChangeEl.textContent = 'No change from last month';
        moneyChangeEl.className = 'stat-change';
      } else if (pct > 0) {
        moneyChangeEl.textContent = `↑ ${pct}% from last month`;
        moneyChangeEl.className = 'stat-change positive';
      } else {
        moneyChangeEl.textContent = `↓ ${Math.abs(pct)}% from last month`;
        moneyChangeEl.className = 'stat-change negative';
      }
    }

    const envChangeEl = document.getElementById('env-change');
    if (envChangeEl) {
      const pct = stats.envChangePercent;
      if (pct === 0) {
        envChangeEl.textContent = 'No change from last month';
        envChangeEl.className = 'stat-change';
      } else if (pct < 0) {
        envChangeEl.textContent = `↓ ${Math.abs(pct)}% from last month`;
        envChangeEl.className = 'stat-change positive';
      } else {
        envChangeEl.textContent = `↑ ${pct}% from last month`;
        envChangeEl.className = 'stat-change negative';
      }
    }
  } catch (error) {
    console.error('Error loading statistics:', error);
  }
}
