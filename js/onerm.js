// IronPulse v3 - One Rep Max Calculator

const OneRM = {
  // Calculate 1RM using 4 standard formulas
  calculate(weight, reps) {
    if (reps <= 0 || weight <= 0) return { epley: 0, brzycki: 0, lander: 0, lombardi: 0, average: 0 };
    if (reps === 1) return { epley: weight, brzycki: weight, lander: weight, lombardi: weight, average: weight };

    const epley = weight * (1 + reps / 30);
    const brzycki = weight * 36 / (37 - reps);
    const lander = (100 * weight) / (101.3 - 2.67123 * reps);
    const lombardi = weight * Math.pow(reps, 0.10);
    const average = (epley + brzycki + lander + lombardi) / 4;

    return {
      epley: Math.round(epley * 10) / 10,
      brzycki: Math.round(brzycki * 10) / 10,
      lander: Math.round(lander * 10) / 10,
      lombardi: Math.round(lombardi * 10) / 10,
      average: Math.round(average * 10) / 10
    };
  },

  // Age-adjusted safe max (2-3 rep max recommended for 56+)
  safeMax(oneRM, age = 56) {
    // For lifters over 50, recommend 2-3 rep max instead of true 1RM
    // 2RM ~= 95% of 1RM, 3RM ~= 90% of 1RM
    const safeMultiplier = age >= 60 ? 0.88 : age >= 50 ? 0.90 : age >= 40 ? 0.93 : 0.95;
    return Math.round(oneRM * safeMultiplier * 10) / 10;
  },

  // Training percentages
  trainingPercentages(oneRM) {
    return {
      '100%': oneRM,
      '95%': Math.round(oneRM * 0.95),
      '90%': Math.round(oneRM * 0.90),
      '85%': Math.round(oneRM * 0.85),
      '80%': Math.round(oneRM * 0.80),
      '75%': Math.round(oneRM * 0.75),
      '70%': Math.round(oneRM * 0.70),
      '65%': Math.round(oneRM * 0.65),
      '60%': Math.round(oneRM * 0.60)
    };
  },

  // Rep range recommendations based on percentage
  repRanges(oneRM) {
    return [
      { pct: '90-100%', weight: `${Math.round(oneRM * 0.9)}-${oneRM}`, reps: '1-3', purpose: 'Max Strength' },
      { pct: '80-90%', weight: `${Math.round(oneRM * 0.8)}-${Math.round(oneRM * 0.9)}`, reps: '3-6', purpose: 'Strength' },
      { pct: '70-80%', weight: `${Math.round(oneRM * 0.7)}-${Math.round(oneRM * 0.8)}`, reps: '6-12', purpose: 'Hypertrophy' },
      { pct: '60-70%', weight: `${Math.round(oneRM * 0.6)}-${Math.round(oneRM * 0.7)}`, reps: '12-15', purpose: 'Endurance' },
      { pct: '50-60%', weight: `${Math.round(oneRM * 0.5)}-${Math.round(oneRM * 0.6)}`, reps: '15-20', purpose: 'Warm-up' }
    ];
  },

  // Estimate 1RM from exercise history
  async estimateFromHistory(exerciseId) {
    const sets = await DB.getExerciseSets(exerciseId);
    if (!sets.length) return null;

    // Find best effort (highest calculated 1RM)
    let best = { weight: 0, reps: 0, estimated1RM: 0 };
    for (const set of sets) {
      if (set.weight > 0 && set.reps > 0) {
        const est = this.calculate(set.weight, set.reps).average;
        if (est > best.estimated1RM) {
          best = { weight: set.weight, reps: set.reps, estimated1RM: est };
        }
      }
    }

    return best.estimated1RM > 0 ? best : null;
  },

  // Render 1RM calculator UI
  renderCalculator(container) {
    container.innerHTML = `
      <div class="tool-card">
        <h3>1RM Calculator</h3>
        <p class="tool-desc">Enter your best set to estimate your one-rep max</p>

        <div class="calc-inputs">
          <div class="input-group">
            <label>Weight</label>
            <div class="stepper">
              <button class="stepper-btn" onclick="OneRM.adjustCalcWeight(-5)">-5</button>
              <input type="number" id="onerm-weight" value="135" min="0" step="5" class="calc-input" onchange="OneRM.updateCalc()">
              <button class="stepper-btn" onclick="OneRM.adjustCalcWeight(5)">+5</button>
            </div>
          </div>
          <div class="input-group">
            <label>Reps</label>
            <div class="stepper">
              <button class="stepper-btn" onclick="OneRM.adjustCalcReps(-1)">-1</button>
              <input type="number" id="onerm-reps" value="5" min="1" max="30" class="calc-input" onchange="OneRM.updateCalc()">
              <button class="stepper-btn" onclick="OneRM.adjustCalcReps(1)">+1</button>
            </div>
          </div>
        </div>

        <div id="onerm-results" class="calc-results"></div>
      </div>
    `;
    this.updateCalc();
  },

  adjustCalcWeight(delta) {
    const el = document.getElementById('onerm-weight');
    el.value = Math.max(0, parseFloat(el.value) + delta);
    this.updateCalc();
  },

  adjustCalcReps(delta) {
    const el = document.getElementById('onerm-reps');
    el.value = Math.max(1, Math.min(30, parseInt(el.value) + delta));
    this.updateCalc();
  },

  updateCalc() {
    const weight = parseFloat(document.getElementById('onerm-weight')?.value) || 0;
    const reps = parseInt(document.getElementById('onerm-reps')?.value) || 1;
    const results = this.calculate(weight, reps);
    const safe = this.safeMax(results.average);
    const percentages = this.trainingPercentages(results.average);
    const ranges = this.repRanges(results.average);

    const container = document.getElementById('onerm-results');
    if (!container) return;

    container.innerHTML = `
      <div class="onerm-summary">
        <div class="onerm-big">
          <span class="onerm-label">Estimated 1RM</span>
          <span class="onerm-value">${results.average} lbs</span>
        </div>
        <div class="onerm-safe">
          <span class="onerm-label">Safe Max (age-adjusted)</span>
          <span class="onerm-value accent">${safe} lbs</span>
        </div>
      </div>

      <div class="onerm-formulas">
        <div class="formula-row"><span>Epley</span><span>${results.epley} lbs</span></div>
        <div class="formula-row"><span>Brzycki</span><span>${results.brzycki} lbs</span></div>
        <div class="formula-row"><span>Lander</span><span>${results.lander} lbs</span></div>
        <div class="formula-row"><span>Lombardi</span><span>${results.lombardi} lbs</span></div>
      </div>

      <h4>Training Zones</h4>
      <div class="training-zones">
        ${ranges.map(r => `
          <div class="zone-row">
            <span class="zone-pct">${r.pct}</span>
            <span class="zone-weight">${r.weight} lbs</span>
            <span class="zone-reps">${r.reps} reps</span>
            <span class="zone-purpose">${r.purpose}</span>
          </div>
        `).join('')}
      </div>
    `;
  }
};

window.OneRM = OneRM;
