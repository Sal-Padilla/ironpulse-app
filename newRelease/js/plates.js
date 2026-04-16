// IronPulse v3 - Plate Calculator

const Plates = {
  // Standard plate weights (lbs)
  standardPlates: [45, 35, 25, 10, 5, 2.5],
  barWeight: 45,

  // Calculate plates needed per side
  calculate(targetWeight, barWeight = 45, availablePlates = null) {
    const plates = availablePlates || this.standardPlates;
    let remaining = (targetWeight - barWeight) / 2;

    if (remaining < 0) return { perSide: [], totalWeight: barWeight, error: 'Target weight is less than bar weight' };
    if (remaining === 0) return { perSide: [], totalWeight: barWeight, error: null };

    const perSide = [];
    for (const plate of plates) {
      while (remaining >= plate) {
        perSide.push(plate);
        remaining -= plate;
      }
    }

    const actualPerSide = Utils.totalVolume === undefined ? perSide : perSide;
    const actualTotal = barWeight + (perSide.reduce((a, b) => a + b, 0) * 2);

    return {
      perSide,
      totalWeight: actualTotal,
      remainder: Math.round(remaining * 100) / 100,
      error: remaining > 0 ? `Cannot reach exact weight. Closest: ${actualTotal} lbs (off by ${(remaining * 2).toFixed(1)} lbs)` : null
    };
  },

  // Generate warm-up sets
  warmupSets(workingWeight, barWeight = 45) {
    const warmups = [
      { pct: 0, label: 'Empty Bar' },
      { pct: 50, label: '50%' },
      { pct: 70, label: '70%' },
      { pct: 85, label: '85%' },
      { pct: 95, label: '95%' }
    ];

    return warmups.map(w => {
      const weight = w.pct === 0 ? barWeight : Math.round(workingWeight * w.pct / 100 / 5) * 5;
      const plates = this.calculate(weight, barWeight);
      const reps = w.pct === 0 ? 10 : w.pct <= 50 ? 8 : w.pct <= 70 ? 5 : w.pct <= 85 ? 3 : 1;
      return {
        ...w,
        weight,
        reps,
        plates: plates.perSide
      };
    }).filter(w => w.weight >= barWeight);
  },

  // Visual plate display (text-based)
  visualize(perSide) {
    if (!perSide.length) return '[--- BAR ---]';

    const plateChars = perSide.map(p => {
      if (p >= 45) return '|##|';
      if (p >= 35) return '|#|';
      if (p >= 25) return '|=|';
      if (p >= 10) return '|-|';
      if (p >= 5) return '|.|';
      return '|*|';
    });

    const left = plateChars.join('');
    const right = [...plateChars].reverse().join('');
    return `${left}===BAR===${right}`;
  },

  // Render plate calculator UI
  renderCalculator(container) {
    container.innerHTML = `
      <div class="tool-card">
        <h3>Plate Calculator</h3>
        <p class="tool-desc">See exactly which plates to load on each side</p>

        <div class="calc-inputs">
          <div class="input-group">
            <label>Target Weight</label>
            <div class="stepper">
              <button class="stepper-btn" onclick="Plates.adjustWeight(-5)">-5</button>
              <input type="number" id="plate-target" value="135" min="45" step="5" class="calc-input" onchange="Plates.updateCalc()">
              <button class="stepper-btn" onclick="Plates.adjustWeight(5)">+5</button>
            </div>
          </div>
          <div class="input-group">
            <label>Bar Weight</label>
            <div class="stepper">
              <button class="stepper-btn" onclick="Plates.adjustBar(-5)">-5</button>
              <input type="number" id="plate-bar" value="45" min="0" step="5" class="calc-input" onchange="Plates.updateCalc()">
              <button class="stepper-btn" onclick="Plates.adjustBar(5)">+5</button>
            </div>
          </div>
        </div>

        <div id="plate-results" class="calc-results"></div>
      </div>
    `;
    this.updateCalc();
  },

  adjustWeight(delta) {
    const el = document.getElementById('plate-target');
    el.value = Math.max(0, parseFloat(el.value) + delta);
    this.updateCalc();
  },

  adjustBar(delta) {
    const el = document.getElementById('plate-bar');
    el.value = Math.max(0, parseFloat(el.value) + delta);
    this.updateCalc();
  },

  updateCalc() {
    const target = parseFloat(document.getElementById('plate-target')?.value) || 135;
    const bar = parseFloat(document.getElementById('plate-bar')?.value) || 45;
    const result = this.calculate(target, bar);
    const warmups = this.warmupSets(target, bar);

    const container = document.getElementById('plate-results');
    if (!container) return;

    // Count plates
    const plateCounts = {};
    for (const p of result.perSide) {
      plateCounts[p] = (plateCounts[p] || 0) + 1;
    }

    container.innerHTML = `
      <div class="plate-visual">
        <div class="plate-bar-display">${this.visualize(result.perSide)}</div>
        <div class="plate-total">Total: ${result.totalWeight} lbs</div>
        ${result.error ? `<div class="plate-error">${result.error}</div>` : ''}
      </div>

      <div class="plate-breakdown">
        <h4>Each Side:</h4>
        ${result.perSide.length === 0 ? '<p class="muted">Empty bar</p>' :
          Object.entries(plateCounts).map(([plate, count]) =>
            `<div class="plate-item">
              <span class="plate-weight">${plate} lb</span>
              <span class="plate-count">x${count}</span>
            </div>`
          ).join('')
        }
      </div>

      <div class="warmup-section">
        <h4>Warm-up Sets</h4>
        ${warmups.map(w => `
          <div class="warmup-row">
            <span class="warmup-label">${w.label}</span>
            <span class="warmup-weight">${w.weight} lbs</span>
            <span class="warmup-reps">${w.reps} reps</span>
            <span class="warmup-plates">${w.plates.length ? w.plates.join(' + ') : 'Empty bar'}</span>
          </div>
        `).join('')}
      </div>
    `;
  }
};

window.Plates = Plates;
