// IronPulse v3 - Utility Functions

const Utils = {
  // Generate unique ID
  uid() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  },

  // Format date as YYYY-MM-DD
  dateStr(d = new Date()) {
    return d.toISOString().split('T')[0];
  },

  // Format date for display
  dateDisplay(d) {
    if (!d) d = new Date();
    const date = typeof d === 'string' ? new Date(d + 'T00:00:00') : d;
    if (isNaN(date.getTime())) return 'Unknown date';
    const opts = { weekday: 'short', month: 'short', day: 'numeric' };
    return date.toLocaleDateString('en-US', opts);
  },

  // Format time duration (seconds -> "1h 23m" or "5:30")
  formatDuration(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}:${s.toString().padStart(2, '0')}`;
    return `${s}s`;
  },

  // Format weight with unit
  formatWeight(lbs, unit = 'lbs') {
    if (unit === 'kg') return `${(lbs * 0.453592).toFixed(1)} kg`;
    return `${lbs} lbs`;
  },

  // Format large numbers (1234 -> "1.2K")
  formatNumber(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return n.toString();
  },

  // Calculate volume for a set
  setVolume(weight, reps) {
    return weight * reps;
  },

  // Calculate total volume for array of sets
  // For weight exercises: weight * reps
  // For cardio/time exercises: uses MET-based calculation from ExerciseLib
  totalVolume(sets, exercises = null) {
    return sets.reduce((sum, s) => {
      // Try to get exercise tracking type
      let exercise = null;
      if (exercises) {
        exercise = Array.isArray(exercises)
          ? exercises.find(e => e.id === s.exerciseId)
          : exercises[s.exerciseId];
      }

      // If we have ExerciseLib available, use its calculateVolume
      if (typeof ExerciseLib !== 'undefined' && s.exerciseId) {
        return sum + ExerciseLib.calculateVolume(s.exerciseId, s.weight, s.reps);
      }

      // Fallback: simple weight * reps
      return sum + (s.weight * s.reps);
    }, 0);
  },

  // Days between two dates
  daysBetween(d1, d2) {
    const a = new Date(d1);
    const b = new Date(d2);
    return Math.floor((b - a) / 86400000);
  },

  // Get day of week (0=Sun, 1=Mon, etc.)
  dayOfWeek(d = new Date()) {
    return d.getDay();
  },

  // Day name
  dayName(d = new Date()) {
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  },

  // Full day name
  dayNameFull(d = new Date()) {
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()];
  },

  // Check if two dates are the same day
  sameDay(d1, d2) {
    return Utils.dateStr(new Date(d1)) === Utils.dateStr(new Date(d2));
  },

  // Start of week (Monday)
  weekStart(d = new Date()) {
    const date = new Date(d);
    const day = date.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    date.setDate(date.getDate() + diff);
    date.setHours(0, 0, 0, 0);
    return date;
  },

  // Haptic feedback (on supported devices)
  haptic(type = 'light') {
    if ('vibrate' in navigator) {
      switch (type) {
        case 'light': navigator.vibrate(10); break;
        case 'medium': navigator.vibrate(25); break;
        case 'heavy': navigator.vibrate([30, 10, 30]); break;
        case 'success': navigator.vibrate([10, 50, 20]); break;
        case 'error': navigator.vibrate([50, 30, 50, 30, 50]); break;
      }
    }
  },

  // Grade color mapping
  gradeColor(grade) {
    const colors = {
      'A': '#10b981', 'A+': '#10b981',
      'B': '#6366f1', 'B+': '#6366f1',
      'C': '#f59e0b', 'C+': '#f59e0b',
      'D': '#f97316',
      'F': '#ef4444'
    };
    return colors[grade] || '#6b7280';
  },

  // Grade from percentage
  gradeFromPercent(pct) {
    if (pct >= 110) return 'A+';
    if (pct >= 100) return 'A';
    if (pct >= 95) return 'B+';
    if (pct >= 90) return 'B';
    if (pct >= 80) return 'C';
    if (pct >= 70) return 'D';
    return 'F';
  },

  // Debounce function
  debounce(fn, ms = 300) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  },

  // Simple element creation helper
  el(tag, attrs = {}, children = []) {
    const elem = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'className') elem.className = v;
      else if (k === 'innerHTML') elem.innerHTML = v;
      else if (k === 'textContent') elem.textContent = v;
      else if (k.startsWith('on')) elem.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(elem.style, v);
      else if (k === 'dataset') Object.assign(elem.dataset, v);
      else elem.setAttribute(k, v);
    }
    for (const c of children) {
      if (typeof c === 'string') elem.appendChild(document.createTextNode(c));
      else if (c) elem.appendChild(c);
    }
    return elem;
  },

  // Show toast notification
  toast(message, type = 'info', duration = 3000) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = Utils.el('div', {
      className: `toast toast-${type}`,
      textContent: message
    });
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  // Calculate streak
  calculateStreak(sessionDates) {
    if (!sessionDates.length) return 0;
    const sorted = [...sessionDates].sort().reverse();
    const today = Utils.dateStr();
    let streak = 0;
    let checkDate = new Date(today + 'T00:00:00');

    // Check if worked out today or yesterday
    const lastDate = sorted[0];
    const diff = Utils.daysBetween(lastDate, today);
    if (diff > 1) return 0;

    for (const dateStr of sorted) {
      const daysDiff = Utils.daysBetween(dateStr, Utils.dateStr(checkDate));
      if (daysDiff === 0) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else if (daysDiff === 1) {
        checkDate.setDate(checkDate.getDate() - 1);
        if (Utils.dateStr(checkDate) === dateStr) {
          streak++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      } else {
        break;
      }
    }
    return streak;
  }
};

window.Utils = Utils;
