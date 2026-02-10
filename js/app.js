// IronPulse v3.6 - Main App Controller
// Features: All-time stats, Running Miles tracking, Swimming exercises, Enhanced progress metrics

const App = {
  VERSION: '3.6.0',
  currentTab: 'home',
  previousTab: null,
  workoutTimerInterval: null,
  selectedRoutineId: null,
  selectedDayIndex: null,
  adHocExercises: [],
  lastViewedExercise: null,
  lastCompletedWorkout: null,
  isInitialized: false,
  isBlankWorkout: false,

  async init() {
    console.log('IronPulse v3.6 initializing...');

    try {
      // Initialize database
      await DB.init();
      console.log('DB initialized');

      // Seed exercise library (with version check for updates)
      await ExerciseLib.seed();
      console.log('Exercises seeded');

      // Seed routine templates
      await Routines.seedTemplates();
      console.log('Routines seeded');

      // Register service worker (only for http/https, not file://)
      if ('serviceWorker' in navigator && location.protocol !== 'file:') {
        navigator.serviceWorker.register('/sw.js').catch(e => console.log('SW:', e));
      }

      // Setup navigation
      document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.onclick = (e) => {
          e.preventDefault();
          const tabName = tab.getAttribute('data-tab');
          console.log('Nav clicked:', tabName);
          App.navigate(tabName);
        };
      });

      // Load saved theme
      const profile = await DB.getProfile();
      if (profile.darkMode === false) {
        document.documentElement.setAttribute('data-theme', 'light');
      }

      this.isInitialized = true;

      // Show home screen
      this.navigate('home');
      console.log('IronPulse v3.6 ready!');

    } catch (err) {
      console.error('Init error:', err);
      document.getElementById('main-content').innerHTML = `
        <div class="text-center" style="padding: 40px 20px">
          <div style="font-size: 3rem; margin-bottom: 16px">⚠️</div>
          <h2 style="margin-bottom: 12px">Initialization Error</h2>
          <p style="color: var(--text-secondary); margin-bottom: 20px">${err.message || 'Failed to initialize database'}</p>
          <button class="btn btn-primary" onclick="location.reload()">Retry</button>
          <p style="font-size: 0.75rem; color: var(--text-muted); margin-top: 20px">
            Tip: For best results, run via local server (python -m http.server 3456)
          </p>
        </div>`;
    }
  },

  navigate(tab) {
    console.log('Navigating to:', tab, 'from:', this.currentTab);

    // Track where we came from
    if (this.currentTab !== tab) {
      this.previousTab = this.currentTab;
    }
    this.currentTab = tab;

    // Update nav highlighting
    document.querySelectorAll('.nav-tab').forEach(t => {
      const isActive = t.getAttribute('data-tab') === tab;
      t.classList.toggle('active', isActive);
    });

    // Update header title
    const titles = {
      home: 'IronPulse',
      workout: Workout.activeSession ? 'Active Workout' : 'Start Workout',
      progress: 'Progress',
      tools: 'Tools',
      settings: 'Settings'
    };
    document.getElementById('page-title').textContent = titles[tab] || 'IronPulse';

    // Render screen - ALWAYS re-render, never skip
    const content = document.getElementById('main-content');
    switch (tab) {
      case 'home': this.renderHome(content); break;
      case 'workout': this.renderWorkout(content); break;
      case 'progress': this.renderProgress(content); break;
      case 'tools': this.renderTools(content); break;
      case 'settings': this.renderSettings(content); break;
      default: this.renderHome(content);
    }
  },

  // ==========================================
  // HOME SCREEN - Context-Aware Dashboard
  // ==========================================
  async renderHome(container) {
    // Show loading state briefly
    container.innerHTML = '<div class="text-center" style="padding: 60px"><span class="muted">Loading...</span></div>';

    try {
      const weekly = await Analytics.getWeeklySummary();
      const allTimeStats = await Analytics.getAllTimeStats();
      const history = await Analytics.getHistory(5);
      const recommendation = await Coach.getTopRecommendation();
      const todayStr = Utils.dayNameFull() + ', ' + Utils.dateDisplay();

      // CONTEXT AWARENESS: Show different content based on where user came from
      let contextBanner = '';

      // If just finished a workout, show celebration
      if (this.lastCompletedWorkout) {
        const session = this.lastCompletedWorkout;
        contextBanner = `
          <div class="card" style="border-color: var(--success); background: linear-gradient(135deg, rgba(16,185,129,0.15), rgba(16,185,129,0.05)); margin-bottom: 16px; text-align: center; padding: 20px">
            <div style="font-size: 2.5rem; margin-bottom: 8px">🎉</div>
            <div style="font-weight: 700; font-size: 1.1rem; color: var(--success)">Great Workout!</div>
            <div style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 4px">
              ${session.setCount || 0} sets • ${Utils.formatNumber(session.totalVolume || 0)} lbs • Grade: ${session.grade || 'A'}
            </div>
            <button class="btn btn-sm btn-outline" style="margin-top: 12px" onclick="App.viewWorkoutDetail('${session.id}')">View Details</button>
          </div>`;
        // Clear after showing once
        this.lastCompletedWorkout = null;
      }

      // If coming from viewing an exercise, show that exercise's info
      if (this.lastViewedExercise && this.previousTab === 'workout') {
        const ex = this.lastViewedExercise;
        contextBanner = `
          <div class="card" style="border-color: var(--accent); background: rgba(99,102,241,0.1); margin-bottom: 16px; padding: 16px">
            <div style="font-weight: 600; margin-bottom: 4px">📋 ${ex.name}</div>
            <div style="font-size: 0.8rem; color: var(--text-secondary)">${ex.muscleGroups?.join(', ') || 'General'}</div>
            <div style="margin-top: 12px; display: flex; gap: 8px">
              <button class="btn btn-sm btn-primary" onclick="App.quickStartWithExercise('${ex.id}')">Start Workout</button>
              <button class="btn btn-sm btn-ghost" onclick="App.lastViewedExercise=null; App.navigate('home')">Dismiss</button>
            </div>
          </div>`;
      }

      // Active workout banner
      let activeWorkoutBanner = '';
      if (Workout.activeSession) {
        const elapsed = Math.floor((Date.now() - Workout.workoutStartTime) / 1000);
        activeWorkoutBanner = `
          <div class="card" style="border-color: var(--success); background: var(--success-bg); margin-bottom: 16px">
            <div class="flex-between">
              <div>
                <div class="card-title" style="color: var(--success)">🟢 Workout In Progress</div>
                <div class="card-subtitle">${Utils.formatDuration(elapsed)} • ${Workout.currentSets.length} sets logged</div>
              </div>
              <button class="btn btn-success btn-sm" onclick="App.navigate('workout')">Continue</button>
            </div>
          </div>`;
      }

      // Coach recommendation
      let coachHTML = '';
      if (recommendation) {
        coachHTML = `
          <div class="coach-card">
            <span class="coach-priority ${recommendation.priority}">${recommendation.priority}</span>
            <div class="coach-title">${recommendation.title}</div>
            <div class="coach-message">${recommendation.message}</div>
          </div>`;
      }

      // History with clickable items
      let historyHTML = '';
      if (history.length > 0) {
        historyHTML = `
          <div class="section-header"><span class="section-title">Recent Workouts</span></div>
          <div class="card">
            ${history.map(h => `
              <div class="history-item" onclick="App.viewWorkoutDetail('${h.id}')" style="cursor:pointer">
                <div class="history-date">
                  <div class="day">${Utils.dayName(new Date(h.date + 'T00:00:00'))}</div>
                  <div class="date-num">${new Date(h.date + 'T00:00:00').getDate()}</div>
                </div>
                <div class="history-info">
                  <div style="font-weight:600; font-size:0.85rem">${h.exerciseNames.slice(0, 3).join(', ')}${h.exerciseNames.length > 3 ? '...' : ''}</div>
                  <div class="history-stats">${h.setCount} sets • ${Utils.formatNumber(h.totalVolume)} lbs${h.duration ? ' • ' + Utils.formatDuration(h.duration) : ''}</div>
                </div>
                <span class="grade-badge grade-${(h.grade || 'b').toLowerCase().replace('+','')}">${h.grade || '-'}</span>
              </div>
            `).join('')}
          </div>`;
      } else {
        historyHTML = `
          <div class="section-header"><span class="section-title">Get Started</span></div>
          <div class="card text-center" style="padding: 30px 20px">
            <div style="font-size: 2rem; margin-bottom: 12px">💪</div>
            <p style="font-weight: 600; margin-bottom: 8px">No workouts yet!</p>
            <p style="font-size: 0.85rem; color: var(--text-secondary)">Start your first workout to begin tracking progress</p>
          </div>`;
      }

      container.innerHTML = `
        <div class="stagger">
          <div class="mb-12" style="color: var(--text-secondary); font-size: 0.85rem;">${todayStr}</div>

          ${contextBanner}
          ${activeWorkoutBanner}

          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-value">${weekly.sessions}</div>
              <div class="stat-label">This Week</div>
            </div>
            <div class="stat-card">
              <div class="stat-value">${Utils.formatNumber(weekly.totalVolume)}</div>
              <div class="stat-label">Volume (lbs)</div>
            </div>
            <div class="stat-card">
              <div class="stat-value" style="color: ${Utils.gradeColor(weekly.weekGrade)}">${weekly.weekGrade}</div>
              <div class="stat-label">Week Grade</div>
            </div>
            <div class="stat-card">
              <div class="stat-value">${weekly.streak}</div>
              <div class="stat-label">Day Streak</div>
            </div>
          </div>

          <div class="stats-grid" style="margin-top: 12px">
            <div class="stat-card">
              <div class="stat-value">${allTimeStats.avgSessionsPerWorkoutDay.toFixed(1)}</div>
              <div class="stat-label">Avg Sessions/Day</div>
            </div>
            <div class="stat-card">
              <div class="stat-value">${Utils.formatNumber(allTimeStats.avgVolumePerWorkoutDay)}</div>
              <div class="stat-label">Avg Vol/Day</div>
            </div>
          </div>

          ${!Workout.activeSession ? `
            <button class="btn btn-start" onclick="App.navigate('workout')">
              🏋️ START A WORKOUT
            </button>
          ` : ''}

          ${coachHTML}

          <div class="section-header">
            <span class="section-title">Quick Actions</span>
          </div>
          <div class="flex gap-8" style="flex-wrap: wrap">
            <button class="btn btn-outline btn-sm" onclick="App.quickStartEmpty()">⚡ Free Workout</button>
            <button class="btn btn-outline btn-sm" onclick="App.navigate('tools')">🧮 Calculators</button>
            <button class="btn btn-outline btn-sm" onclick="App.showExerciseLibrary()">📚 Exercises</button>
          </div>

          ${historyHTML}
        </div>
      `;
    } catch (err) {
      console.error('renderHome error:', err);
      container.innerHTML = `
        <div class="text-center" style="padding: 40px">
          <p style="color: var(--danger)">Error loading home: ${err.message}</p>
          <button class="btn btn-primary" style="margin-top: 16px" onclick="App.navigate('home')">Retry</button>
        </div>`;
    }
  },

  // View a past workout in detail
  async viewWorkoutDetail(sessionId) {
    const session = await DB.get('sessions', sessionId);
    if (!session) {
      Utils.toast('Workout not found', 'error');
      return;
    }

    const sets = await DB.getSessionSets(sessionId);
    const allExercises = await ExerciseLib.getAll();
    const exMap = {};
    for (const ex of allExercises) exMap[ex.id] = ex;

    // Group sets by exercise
    const byExercise = {};
    for (const set of sets) {
      if (!byExercise[set.exerciseId]) byExercise[set.exerciseId] = [];
      byExercise[set.exerciseId].push(set);
    }

    const overlay = document.getElementById('modal-overlay');
    const sheet = document.getElementById('modal-sheet');

    sheet.innerHTML = `
      <div class="modal-handle"></div>
      <div class="modal-title">Workout on ${Utils.dateDisplay(session.date)}</div>

      <div class="stats-grid mb-12">
        <div class="stat-card">
          <div class="stat-value" style="color: ${Utils.gradeColor(session.grade)}">${session.grade || 'N/A'}</div>
          <div class="stat-label">Grade</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${Utils.formatNumber(session.totalVolume || 0)}</div>
          <div class="stat-label">Volume</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${sets.length}</div>
          <div class="stat-label">Sets</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${session.duration ? Utils.formatDuration(session.duration) : '-'}</div>
          <div class="stat-label">Duration</div>
        </div>
      </div>

      <div class="section-title mb-8">Exercises</div>
      ${Object.entries(byExercise).map(([exId, exSets]) => {
        const ex = exMap[exId] || ExerciseLib.getExerciseById(exId);
        const exDef = ExerciseLib.getExerciseById(exId);
        const trackingType = exDef?.trackingType || 'weight_reps';

        // Calculate volume based on tracking type
        let vol = 0;
        for (const s of exSets) {
          vol += ExerciseLib.calculateVolume(exId, s.weight, s.reps);
        }

        const grade = session.exerciseGrades?.[exId] || '';

        // Format sets display based on tracking type
        let setsDisplay = '';
        switch (trackingType) {
          case 'weight_reps':
            setsDisplay = exSets.map(s => `${s.weight}×${s.reps}`).join(' | ');
            break;
          case 'bodyweight_reps':
          case 'reps_only':
            setsDisplay = exSets.map(s => `${s.reps} reps`).join(' | ');
            break;
          case 'bodyweight_time':
          case 'time_only':
            setsDisplay = exSets.map(s => this.formatTimeInput(s.weight)).join(' | ');
            break;
          case 'time_distance':
            setsDisplay = exSets.map(s => `${Math.round(s.weight/60)}min${s.reps ? ', ' + (s.reps/10) + 'mi' : ''}`).join(' | ');
            break;
          case 'weight_time':
            setsDisplay = exSets.map(s => `${s.weight}lbs × ${this.formatTimeInput(s.reps)}`).join(' | ');
            break;
          default:
            setsDisplay = exSets.map(s => `${s.weight}×${s.reps}`).join(' | ');
        }

        return `
          <div class="card mb-8" style="padding: 12px">
            <div class="flex-between mb-8">
              <div>
                <div style="font-weight:600">${ex?.name || 'Unknown'}</div>
                <div style="font-size:0.75rem; color:var(--text-secondary)">${exSets.length} sets • ${Utils.formatNumber(Math.round(vol))} effort</div>
              </div>
              ${grade ? `<span class="grade-badge grade-${grade.toLowerCase().replace('+','')}">${grade}</span>` : ''}
            </div>
            <div style="font-size:0.8rem; color:var(--text-secondary)">
              ${setsDisplay}
            </div>
          </div>`;
      }).join('')}

      ${session.notes ? `<div class="mt-12"><strong>Notes:</strong> ${session.notes}</div>` : ''}

      <button class="btn btn-outline btn-block mt-12" onclick="App.closeModal()">Close</button>
    `;

    overlay.classList.add('show');
  },

  // ==========================================
  // WORKOUT SCREEN
  // ==========================================
  async renderWorkout(container) {
    if (Workout.activeSession) {
      await this.renderActiveWorkout(container);
      return;
    }
    await this.renderWorkoutPicker(container);
  },

  // Workout picker - choose ANY program, ANY day
  async renderWorkoutPicker(container) {
    const routines = await Routines.getAll();
    const allExercises = await ExerciseLib.getAll();
    const exMap = {};
    for (const ex of allExercises) exMap[ex.id] = ex;

    let programsHTML = routines.map(r => {
      const isExpanded = r.id === this.selectedRoutineId;
      return `
        <div class="routine-card ${isExpanded ? 'active-routine' : ''}">
          <div class="flex-between" style="cursor:pointer" onclick="App.toggleRoutineExpand('${r.id}')">
            <div>
              <div class="routine-name">${r.name}</div>
              <div class="routine-type">${r.type} • ${r.days.length} day${r.days.length > 1 ? 's' : ''}</div>
            </div>
            <span style="font-size:1.2rem; color:var(--text-muted); transition: 0.2s; ${isExpanded ? 'transform: rotate(180deg)' : ''}">▼</span>
          </div>

          ${isExpanded ? `
            <div class="mt-12">
              <div style="font-size:0.75rem; color:var(--text-secondary); margin-bottom:8px">
                👉 Tap any day to select, then START:
              </div>
              ${r.days.map((d, i) => {
                const daySelected = this.selectedDayIndex === i;
                const exerciseNames = d.exercises.slice(0, 4).map(e => exMap[e.exerciseId]?.name || '?').join(', ');
                const moreCount = d.exercises.length > 4 ? ` +${d.exercises.length - 4} more` : '';
                return `
                  <div class="card" style="padding:12px; margin-bottom:8px; cursor:pointer; ${daySelected ? 'border-color: var(--accent); background: rgba(99,102,241,0.1)' : ''}" onclick="App.selectDay('${r.id}', ${i})">
                    <div class="flex-between">
                      <div style="flex:1">
                        <div style="font-weight:600; font-size:0.95rem">${d.name}</div>
                        <div style="font-size:0.75rem; color:var(--text-secondary); margin-top:4px">${exerciseNames}${moreCount}</div>
                      </div>
                      ${daySelected ? '<span style="color:var(--accent); font-size:1.5rem; margin-left:8px">✓</span>' : ''}
                    </div>
                  </div>`;
              }).join('')}

              ${this.selectedDayIndex !== null ? `
                <button class="btn btn-start" onclick="App.startSelectedWorkout()" style="margin-top:8px">
                  🏋️ START ${r.days[this.selectedDayIndex]?.name?.toUpperCase() || 'WORKOUT'}
                </button>
              ` : ''}
            </div>
          ` : `
            <div class="routine-days" style="margin-top:10px">
              ${r.days.map((d, i) => `
                <span class="routine-day-chip" onclick="event.stopPropagation(); App.quickSelectDay('${r.id}', ${i})" style="cursor:pointer" title="Quick select ${d.name}">${d.name}</span>
              `).join('')}
            </div>
          `}
        </div>`;
    }).join('');

    container.innerHTML = `
      <div>
        <div class="section-header">
          <span class="section-title">🎯 Choose Your Workout</span>
        </div>
        <p style="font-size:0.8rem; color:var(--text-secondary); margin-bottom:16px">
          Pick any program and any day. You can also add extra exercises during your workout.
        </p>

        ${programsHTML}

        <div style="margin-top:20px; padding-top:16px; border-top: 1px solid var(--border)">
          <button class="btn btn-outline btn-block mb-8" onclick="App.quickStartEmpty()">
            ⚡ Start Free Workout (pick exercises as you go)
          </button>
          <button class="btn btn-ghost btn-block" onclick="App.startBlankWorkout()">
            📝 Start A Blank Workout (completely empty)
          </button>
        </div>
      </div>
    `;
  },

  toggleRoutineExpand(routineId) {
    if (this.selectedRoutineId === routineId) {
      this.selectedRoutineId = null;
      this.selectedDayIndex = null;
    } else {
      this.selectedRoutineId = routineId;
      this.selectedDayIndex = null;
    }
    this.renderWorkout(document.getElementById('main-content'));
  },

  selectDay(routineId, dayIndex) {
    this.selectedRoutineId = routineId;
    this.selectedDayIndex = dayIndex;
    this.renderWorkout(document.getElementById('main-content'));
    Utils.haptic('light');
  },

  quickSelectDay(routineId, dayIndex) {
    this.selectedRoutineId = routineId;
    this.selectedDayIndex = dayIndex;
    this.renderWorkout(document.getElementById('main-content'));
    Utils.haptic('light');
  },

  async startSelectedWorkout() {
    if (!this.selectedRoutineId || this.selectedDayIndex === null) {
      Utils.toast('Select a program and day first', 'warning');
      return;
    }

    const profile = await DB.getProfile();
    profile.currentRoutineId = this.selectedRoutineId;
    profile.currentRoutineDay = this.selectedDayIndex;
    await DB.saveProfile(profile);

    await Workout.startSession(this.selectedRoutineId);
    Workout.activeSession.dayIndex = this.selectedDayIndex;
    await DB.put('sessions', Workout.activeSession);

    this.adHocExercises = [];
    Utils.haptic('medium');
    Utils.toast('Workout started!', 'success');
    this.navigate('workout');
  },

  async quickStartEmpty() {
    await Workout.startSession(null);
    this.adHocExercises = [];
    Utils.haptic('medium');
    Utils.toast('Free workout started! Add any exercises.', 'success');
    this.navigate('workout');
  },

  async startBlankWorkout() {
    // Start a completely blank workout - set a flag to show blank UI
    await Workout.startSession(null);
    this.adHocExercises = [];
    this.isBlankWorkout = true; // Flag to show blank UI
    Utils.haptic('medium');
    Utils.toast('Blank workout started. Add exercises manually.', 'success');
    this.navigate('workout');
  },

  async quickStartWithExercise(exerciseId) {
    await Workout.startSession(null);
    this.adHocExercises = [exerciseId];
    Utils.haptic('medium');
    Utils.toast('Workout started with selected exercise!', 'success');
    this.navigate('workout');
  },

  // ACTIVE WORKOUT SCREEN
  async renderActiveWorkout(container) {
    document.getElementById('page-title').textContent = 'Active Workout';

    const profile = await DB.getProfile();
    const routine = profile.currentRoutineId ? await Routines.get(profile.currentRoutineId) : null;
    const dayIndex = profile.currentRoutineDay || 0;
    const todayDay = routine?.days?.[dayIndex];

    // Determine the day name based on workout type
    let dayName = 'Free Workout';
    let routineName = '';

    if (this.isBlankWorkout) {
      dayName = 'New Blank Day';
      routineName = 'Custom Workout';
    } else if (todayDay) {
      dayName = todayDay.name;
      routineName = routine?.name || '';
    }

    // Get ALL exercises (from DB merged with defaults)
    const allExercises = await ExerciseLib.getAll();
    const exMap = {};
    for (const ex of allExercises) exMap[ex.id] = ex;

    // Also add any from defaultExercises that might be missing
    for (const ex of ExerciseLib.defaultExercises) {
      if (!exMap[ex.id]) exMap[ex.id] = ex;
    }

    // For blank workout, don't show routine exercises
    const dayExercises = (this.isBlankWorkout || !todayDay) ? [] : todayDay.exercises;
    const elapsed = Workout.workoutStartTime ? Math.floor((Date.now() - Workout.workoutStartTime) / 1000) : 0;

    // Build exercise cards for routine exercises (not for blank workout)
    let exercisesHTML = '';
    for (let i = 0; i < dayExercises.length; i++) {
      const e = dayExercises[i];
      const ex = exMap[e.exerciseId] || ExerciseLib.getExerciseById(e.exerciseId);
      if (!ex) {
        console.warn('Exercise not found:', e.exerciseId);
        continue;
      }
      exercisesHTML += await this.renderExerciseCard(ex, e, i, false);
    }

    // Ad-hoc exercises (added during this workout)
    for (let i = 0; i < this.adHocExercises.length; i++) {
      const exId = this.adHocExercises[i];
      const ex = exMap[exId] || ExerciseLib.getExerciseById(exId);
      if (!ex) {
        console.warn('Ad-hoc exercise not found:', exId);
        continue;
      }
      exercisesHTML += await this.renderExerciseCard(ex, { targetSets: 3, targetReps: 10 }, dayExercises.length + i, true);
    }

    // Also check for any exercises with logged sets not in routine or ad-hoc list
    const loggedExIds = [...new Set(Workout.currentSets.map(s => s.exerciseId))];
    const knownExIds = new Set([...dayExercises.map(e => e.exerciseId), ...this.adHocExercises]);
    for (const exId of loggedExIds) {
      if (!knownExIds.has(exId)) {
        const ex = exMap[exId] || ExerciseLib.getExerciseById(exId);
        if (ex) {
          exercisesHTML += await this.renderExerciseCard(ex, { targetSets: 3, targetReps: 10 }, 999, true);
        }
      }
    }

    // Empty state - different message for blank workout
    if (!exercisesHTML) {
      if (this.isBlankWorkout) {
        exercisesHTML = `
          <div class="empty-state" style="padding: 60px 20px; text-align: center">
            <div style="font-size: 3rem; margin-bottom: 16px">📝</div>
            <p style="font-weight: 700; font-size: 1.1rem; margin-bottom: 8px">New Blank Day</p>
            <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 20px">
              Your workout is completely empty.<br>
              Add any exercises you want to track today.
            </p>
            <button class="btn btn-primary" onclick="App.addExerciseToWorkout()" style="font-size: 1rem; padding: 14px 28px">
              + Add Exercise
            </button>
          </div>`;
      } else {
        exercisesHTML = `
          <div class="empty-state" style="padding: 40px 20px">
            <div style="font-size: 2rem; margin-bottom: 12px">💪</div>
            <p style="font-weight: 600">No exercises yet!</p>
            <p style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 8px">Tap "+ Add Exercise" above to start logging</p>
          </div>`;
      }
    }

    // Rest timer
    let restTimerHTML = '';
    if (Workout.restTimerInterval) {
      const pct = Workout.restTimeRemaining / (profile.restTimerDefault || 90);
      restTimerHTML = `
        <div class="rest-timer">
          <div class="rest-timer-circle" style="--progress: ${pct}">
            <span id="rest-timer-display">${Utils.formatDuration(Workout.restTimeRemaining)}</span>
          </div>
          <div class="rest-controls">
            <button class="btn btn-sm btn-ghost" onclick="Workout.stopRestTimer(); App.navigate('workout')">Skip</button>
            <button class="btn btn-sm btn-ghost" onclick="Workout.startRestTimer(Workout.restTimeRemaining + 30)">+30s</button>
          </div>
        </div>`;
    }

    // Calculate current session stats
    const totalVol = Utils.totalVolume(Workout.currentSets);
    const exerciseCount = new Set(Workout.currentSets.map(s => s.exerciseId)).size;

    container.innerHTML = `
      <div class="workout-active-header" style="flex-wrap: wrap; gap: 8px">
        <div style="flex: 1; min-width: 150px">
          <div style="font-weight: 700; font-size: 1.1rem">${dayName}</div>
          <div style="font-size: 0.8rem; color: var(--text-secondary)">${routineName}</div>
        </div>
        <div style="text-align: right">
          <span class="workout-timer" id="workout-timer" style="font-size: 1.2rem">${Utils.formatDuration(elapsed)}</span>
          <div style="font-size: 0.7rem; color: var(--text-secondary)">${Workout.currentSets.length} sets | ${Utils.formatNumber(totalVol)} lbs</div>
        </div>
      </div>

      <div class="flex gap-8 mb-12" style="flex-wrap: wrap">
        <button class="btn btn-sm btn-primary" onclick="App.addExerciseToWorkout()">+ Add Exercise</button>
        <button class="btn btn-sm btn-outline" onclick="App.cancelWorkout()">Cancel</button>
        <button class="btn btn-sm btn-success" onclick="App.finishWorkout()">✓ Finish</button>
      </div>

      ${restTimerHTML}
      <div id="exercise-list">${exercisesHTML}</div>
    `;

    this.startWorkoutTimer();
  },

  async renderExerciseCard(exercise, routineExercise, index, isAdHoc = false) {
    if (!exercise) {
      console.warn('renderExerciseCard called with null exercise');
      return '';
    }

    const comparison = await Workout.getExerciseComparison(exercise.id);
    const currentSets = Workout.currentSets.filter(s => s.exerciseId === exercise.id);
    const targetSets = routineExercise?.targetSets || 3;
    const targetReps = routineExercise?.targetReps || 10;
    const exerciseGrade = Workout.activeSession?.exerciseGrades?.[exercise.id] || '';
    const formCue = Coach.getFormCue(exercise.id);

    // Get tracking type for this exercise
    const exDef = ExerciseLib.getExerciseById(exercise.id) || exercise;
    const trackingType = exDef.trackingType || 'weight_reps';
    const trackConfig = ExerciseLib.trackingTypes[trackingType] || ExerciseLib.trackingTypes['weight_reps'];

    // Previous session info based on tracking type
    let prevInfo = '';
    if (comparison && trackingType === 'weight_reps') {
      prevInfo = `
        <div class="prev-session">
          <span>Last:</span>
          <strong>${comparison.lastMaxWeight} lbs × ${comparison.lastMaxReps}</strong>
          <span class="muted">(${comparison.lastSetCount} sets)</span>
        </div>`;
    }

    // Build logged sets display based on tracking type
    let setsHTML = '';
    for (const set of currentSets) {
      const arrowClass = set.grade === 'A' || set.grade === 'A+' ? 'arrow-up' :
                         set.grade === 'F' || set.grade === 'D' ? 'arrow-down' : 'arrow-flat';
      const arrow = set.grade === 'A' || set.grade === 'A+' ? '▲' :
                    set.grade === 'F' || set.grade === 'D' ? '▼' : '─';

      // Format based on tracking type
      let val1Display = '', val2Display = '';
      switch (trackingType) {
        case 'weight_reps':
          val1Display = `${set.weight} lbs`;
          val2Display = `${set.reps}`;
          break;
        case 'bodyweight_reps':
        case 'reps_only':
          val1Display = `${set.reps} reps`;
          val2Display = '';
          break;
        case 'bodyweight_time':
        case 'time_only':
          val1Display = this.formatTimeInput(set.weight || set.reps);
          val2Display = '';
          break;
        case 'time_distance':
          val1Display = this.formatTimeInput(set.weight);
          val2Display = set.reps ? `${(set.reps / 10).toFixed(1)} mi` : '';
          break;
        case 'weight_time':
          val1Display = `${set.weight} lbs`;
          val2Display = this.formatTimeInput(set.reps);
          break;
        default:
          val1Display = `${set.weight}`;
          val2Display = `${set.reps}`;
      }

      setsHTML += `
        <div class="set-row">
          <span class="set-number">${set.setNumber}</span>
          <span class="set-input" style="font-size:0.9rem">${val1Display}</span>
          ${val2Display ? `<span class="set-input" style="font-size:0.9rem">${val2Display}</span>` : '<span></span>'}
          <span class="set-check completed"><span class="${arrowClass}">${arrow}</span></span>
        </div>`;
    }

    const nextSetNum = currentSets.length + 1;
    const suggestedWeight = comparison?.suggestedWeight || '';
    const suggestedReps = comparison?.suggestedReps || targetReps;

    const gradeHTML = exerciseGrade ?
      `<span class="grade-badge grade-${exerciseGrade.toLowerCase().replace('+','')}">${exerciseGrade}</span>` : '';

    const adHocBadge = isAdHoc ? '<span class="pill pill-accent" style="font-size:0.65rem">Added</span>' : '';

    // Build input row based on tracking type
    let inputRowHTML = '';
    let labelsHTML = '';
    let quickIncrementsHTML = '';

    switch (trackingType) {
      case 'weight_reps':
        labelsHTML = '<span>SET</span><span>WEIGHT</span><span>REPS</span><span></span>';
        inputRowHTML = `
          <span class="set-number">${nextSetNum}</span>
          <input type="number" class="set-input" id="weight-${exercise.id}" value="${suggestedWeight}" min="0" step="2.5" placeholder="lbs" inputmode="decimal">
          <input type="number" class="set-input" id="reps-${exercise.id}" value="${suggestedReps}" min="0" step="1" placeholder="reps" inputmode="numeric">
          <button class="set-check" onclick="App.logSet('${exercise.id}')">✓</button>`;
        quickIncrementsHTML = `
          <button class="quick-inc-btn" onclick="App.adjustWeight('${exercise.id}', -5)">-5</button>
          <button class="quick-inc-btn" onclick="App.adjustWeight('${exercise.id}', -2.5)">-2.5</button>
          <button class="quick-inc-btn" onclick="App.adjustWeight('${exercise.id}', 2.5)">+2.5</button>
          <button class="quick-inc-btn" onclick="App.adjustWeight('${exercise.id}', 5)">+5</button>
          <button class="quick-inc-btn" onclick="App.adjustWeight('${exercise.id}', 10)">+10</button>`;
        break;

      case 'bodyweight_reps':
      case 'reps_only':
        labelsHTML = '<span>SET</span><span>REPS</span><span></span><span></span>';
        inputRowHTML = `
          <span class="set-number">${nextSetNum}</span>
          <input type="number" class="set-input" id="reps-${exercise.id}" value="${suggestedReps}" min="0" step="1" placeholder="reps" inputmode="numeric" style="flex:2">
          <span></span>
          <button class="set-check" onclick="App.logSetBodyweight('${exercise.id}')">✓</button>`;
        quickIncrementsHTML = `
          <button class="quick-inc-btn" onclick="App.adjustReps('${exercise.id}', -5)">-5</button>
          <button class="quick-inc-btn" onclick="App.adjustReps('${exercise.id}', -1)">-1</button>
          <button class="quick-inc-btn" onclick="App.adjustReps('${exercise.id}', 1)">+1</button>
          <button class="quick-inc-btn" onclick="App.adjustReps('${exercise.id}', 5)">+5</button>
          <button class="quick-inc-btn" onclick="App.adjustReps('${exercise.id}', 10)">+10</button>`;
        break;

      case 'bodyweight_time':
        const defaultHold = exDef.defaultTarget || 60;
        labelsHTML = '<span>SET</span><span>SECONDS</span><span></span><span></span>';
        inputRowHTML = `
          <span class="set-number">${nextSetNum}</span>
          <input type="number" class="set-input" id="time-${exercise.id}" value="${defaultHold}" min="0" step="5" placeholder="sec" inputmode="numeric" style="flex:2">
          <span></span>
          <button class="set-check" onclick="App.logSetTime('${exercise.id}')">✓</button>`;
        quickIncrementsHTML = `
          <button class="quick-inc-btn" onclick="App.adjustTime('${exercise.id}', -15)">-15s</button>
          <button class="quick-inc-btn" onclick="App.adjustTime('${exercise.id}', -5)">-5s</button>
          <button class="quick-inc-btn" onclick="App.adjustTime('${exercise.id}', 5)">+5s</button>
          <button class="quick-inc-btn" onclick="App.adjustTime('${exercise.id}', 15)">+15s</button>
          <button class="quick-inc-btn" onclick="App.adjustTime('${exercise.id}', 30)">+30s</button>`;
        break;

      case 'time_only':
        labelsHTML = '<span>SET</span><span>MINUTES</span><span></span><span></span>';
        inputRowHTML = `
          <span class="set-number">${nextSetNum}</span>
          <input type="number" class="set-input" id="time-${exercise.id}" value="10" min="0" step="1" placeholder="min" inputmode="numeric" style="flex:2">
          <span></span>
          <button class="set-check" onclick="App.logSetTimeMinutes('${exercise.id}')">✓</button>`;
        quickIncrementsHTML = `
          <button class="quick-inc-btn" onclick="App.adjustTimeMin('${exercise.id}', -5)">-5m</button>
          <button class="quick-inc-btn" onclick="App.adjustTimeMin('${exercise.id}', -1)">-1m</button>
          <button class="quick-inc-btn" onclick="App.adjustTimeMin('${exercise.id}', 1)">+1m</button>
          <button class="quick-inc-btn" onclick="App.adjustTimeMin('${exercise.id}', 5)">+5m</button>
          <button class="quick-inc-btn" onclick="App.adjustTimeMin('${exercise.id}', 10)">+10m</button>`;
        break;

      case 'time_distance':
        labelsHTML = '<span>SET</span><span>MINUTES</span><span>MILES</span><span></span>';
        inputRowHTML = `
          <span class="set-number">${nextSetNum}</span>
          <input type="number" class="set-input" id="time-${exercise.id}" value="20" min="0" step="1" placeholder="min" inputmode="numeric">
          <input type="number" class="set-input" id="dist-${exercise.id}" value="" min="0" step="0.1" placeholder="mi" inputmode="decimal">
          <button class="set-check" onclick="App.logSetCardio('${exercise.id}')">✓</button>`;
        quickIncrementsHTML = `
          <button class="quick-inc-btn" onclick="App.adjustTimeMin('${exercise.id}', -5)">-5m</button>
          <button class="quick-inc-btn" onclick="App.adjustTimeMin('${exercise.id}', 5)">+5m</button>
          <button class="quick-inc-btn" onclick="App.adjustDist('${exercise.id}', -0.5)">-0.5mi</button>
          <button class="quick-inc-btn" onclick="App.adjustDist('${exercise.id}', 0.5)">+0.5mi</button>`;
        break;

      case 'weight_time':
        labelsHTML = '<span>SET</span><span>WEIGHT</span><span>SECONDS</span><span></span>';
        inputRowHTML = `
          <span class="set-number">${nextSetNum}</span>
          <input type="number" class="set-input" id="weight-${exercise.id}" value="${suggestedWeight}" min="0" step="5" placeholder="lbs" inputmode="decimal">
          <input type="number" class="set-input" id="time-${exercise.id}" value="30" min="0" step="5" placeholder="sec" inputmode="numeric">
          <button class="set-check" onclick="App.logSetWeightTime('${exercise.id}')">✓</button>`;
        quickIncrementsHTML = `
          <button class="quick-inc-btn" onclick="App.adjustWeight('${exercise.id}', -10)">-10lb</button>
          <button class="quick-inc-btn" onclick="App.adjustWeight('${exercise.id}', 10)">+10lb</button>
          <button class="quick-inc-btn" onclick="App.adjustTime('${exercise.id}', -10)">-10s</button>
          <button class="quick-inc-btn" onclick="App.adjustTime('${exercise.id}', 10)">+10s</button>`;
        break;

      default:
        labelsHTML = '<span>SET</span><span>WEIGHT</span><span>REPS</span><span></span>';
        inputRowHTML = `
          <span class="set-number">${nextSetNum}</span>
          <input type="number" class="set-input" id="weight-${exercise.id}" value="${suggestedWeight}" min="0" step="2.5" placeholder="lbs" inputmode="decimal">
          <input type="number" class="set-input" id="reps-${exercise.id}" value="${suggestedReps}" min="0" step="1" placeholder="reps" inputmode="numeric">
          <button class="set-check" onclick="App.logSet('${exercise.id}')">✓</button>`;
    }

    // Target display based on type
    let targetDisplay = `${targetSets}×${targetReps}`;
    if (trackingType === 'bodyweight_time') targetDisplay = `${targetSets}×${targetReps}s`;
    if (trackingType === 'time_only' || trackingType === 'time_distance') targetDisplay = `${targetSets} session(s)`;

    // Only show swap button for non-ad-hoc exercises
    const swapButton = !isAdHoc ?
      `<button class="btn btn-sm btn-ghost" onclick="App.showExerciseSwap('${exercise.id}', ${index})" title="Swap">⇄</button>` : '';

    return `
      <div class="exercise-card" data-exercise="${exercise.id}">
        <div class="exercise-header">
          <div style="flex:1">
            <div class="flex gap-8" style="align-items:center">
              <span class="exercise-name">${exercise.name}</span>
              ${adHocBadge}
              <span class="pill" style="font-size:0.6rem; opacity:0.7">${trackConfig.label}</span>
            </div>
            <div class="exercise-meta">
              <span>Target: ${targetDisplay}</span>
              <span>${currentSets.length}/${targetSets} done</span>
            </div>
          </div>
          <div class="flex gap-8" style="align-items:center">
            ${gradeHTML}
            ${swapButton}
          </div>
        </div>

        ${formCue ? `<div style="font-size:0.72rem; color:var(--accent); margin-bottom:8px; font-style:italic">💡 ${formCue}</div>` : ''}
        ${prevInfo}

        <div class="set-labels">${labelsHTML}</div>

        ${setsHTML}

        <div class="set-row" id="input-row-${exercise.id}">${inputRowHTML}</div>

        <div class="quick-increments">${quickIncrementsHTML}</div>
      </div>`;
  },

  // Format seconds to readable time
  formatTimeInput(seconds) {
    if (!seconds) return '0s';
    if (seconds < 60) return `${seconds}s`;
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return s > 0 ? `${m}m ${s}s` : `${m}m`;
  },

  adjustWeight(exerciseId, delta) {
    const el = document.getElementById(`weight-${exerciseId}`);
    if (el) {
      const current = parseFloat(el.value) || 0;
      el.value = Math.max(0, current + delta);
      Utils.haptic('light');
    }
  },

  adjustReps(exerciseId, delta) {
    const el = document.getElementById(`reps-${exerciseId}`);
    if (el) {
      const current = parseInt(el.value) || 0;
      el.value = Math.max(0, current + delta);
      Utils.haptic('light');
    }
  },

  adjustTime(exerciseId, delta) {
    const el = document.getElementById(`time-${exerciseId}`);
    if (el) {
      const current = parseInt(el.value) || 0;
      el.value = Math.max(0, current + delta);
      Utils.haptic('light');
    }
  },

  adjustTimeMin(exerciseId, delta) {
    const el = document.getElementById(`time-${exerciseId}`);
    if (el) {
      const current = parseInt(el.value) || 0;
      el.value = Math.max(0, current + delta);
      Utils.haptic('light');
    }
  },

  adjustDist(exerciseId, delta) {
    const el = document.getElementById(`dist-${exerciseId}`);
    if (el) {
      const current = parseFloat(el.value) || 0;
      el.value = Math.max(0, (current + delta).toFixed(1));
      Utils.haptic('light');
    }
  },

  // Standard weight x reps
  async logSet(exerciseId) {
    const weightEl = document.getElementById(`weight-${exerciseId}`);
    const repsEl = document.getElementById(`reps-${exerciseId}`);
    const weight = parseFloat(weightEl?.value) || 0;
    const reps = parseInt(repsEl?.value) || 0;

    if (weight <= 0 || reps <= 0) {
      Utils.toast('Enter weight and reps', 'warning');
      return;
    }

    await Workout.logSet(exerciseId, weight, reps);
    Utils.toast(`Set logged: ${weight} lbs × ${reps}`, 'success', 1500);
    this.navigate('workout');
  },

  // Bodyweight reps (no weight input)
  async logSetBodyweight(exerciseId) {
    const repsEl = document.getElementById(`reps-${exerciseId}`);
    const reps = parseInt(repsEl?.value) || 0;

    if (reps <= 0) {
      Utils.toast('Enter reps', 'warning');
      return;
    }

    // Store reps in the reps field, weight as 0 (volume calculated via bodyweight)
    await Workout.logSet(exerciseId, 0, reps);
    Utils.toast(`Set logged: ${reps} reps`, 'success', 1500);
    this.navigate('workout');
  },

  // Time-based hold (planks) - seconds
  async logSetTime(exerciseId) {
    const timeEl = document.getElementById(`time-${exerciseId}`);
    const seconds = parseInt(timeEl?.value) || 0;

    if (seconds <= 0) {
      Utils.toast('Enter time in seconds', 'warning');
      return;
    }

    // Store seconds in weight field (for volume calc), reps as 1
    await Workout.logSet(exerciseId, seconds, 1);
    Utils.toast(`Set logged: ${this.formatTimeInput(seconds)}`, 'success', 1500);
    this.navigate('workout');
  },

  // Time-based (cardio/flexibility) - minutes converted to seconds
  async logSetTimeMinutes(exerciseId) {
    const timeEl = document.getElementById(`time-${exerciseId}`);
    const minutes = parseFloat(timeEl?.value) || 0;

    if (minutes <= 0) {
      Utils.toast('Enter time in minutes', 'warning');
      return;
    }

    const seconds = Math.round(minutes * 60);
    await Workout.logSet(exerciseId, seconds, 1);
    Utils.toast(`Set logged: ${minutes} min`, 'success', 1500);
    this.navigate('workout');
  },

  // Cardio - time and distance
  async logSetCardio(exerciseId) {
    const timeEl = document.getElementById(`time-${exerciseId}`);
    const distEl = document.getElementById(`dist-${exerciseId}`);
    const minutes = parseFloat(timeEl?.value) || 0;
    const distance = parseFloat(distEl?.value) || 0;

    if (minutes <= 0) {
      Utils.toast('Enter time', 'warning');
      return;
    }

    const seconds = Math.round(minutes * 60);
    // Store time in weight, distance in reps (multiplied by 10 to preserve decimal)
    await Workout.logSet(exerciseId, seconds, Math.round(distance * 10));
    const distStr = distance > 0 ? ` • ${distance} mi` : '';
    Utils.toast(`Set logged: ${minutes} min${distStr}`, 'success', 1500);
    this.navigate('workout');
  },

  // Weight x time (farmer's walk, sled)
  async logSetWeightTime(exerciseId) {
    const weightEl = document.getElementById(`weight-${exerciseId}`);
    const timeEl = document.getElementById(`time-${exerciseId}`);
    const weight = parseFloat(weightEl?.value) || 0;
    const seconds = parseInt(timeEl?.value) || 0;

    if (weight <= 0 || seconds <= 0) {
      Utils.toast('Enter weight and time', 'warning');
      return;
    }

    // Store weight and seconds (in reps field)
    await Workout.logSet(exerciseId, weight, seconds);
    Utils.toast(`Set logged: ${weight} lbs × ${this.formatTimeInput(seconds)}`, 'success', 1500);
    this.navigate('workout');
  },

  // ADD EXERCISE TO CURRENT WORKOUT
  async addExerciseToWorkout() {
    const overlay = document.getElementById('modal-overlay');
    const sheet = document.getElementById('modal-sheet');

    const categories = ExerciseLib.categories;
    const exercises = ExerciseLib.defaultExercises;

    sheet.innerHTML = `
      <div class="modal-handle"></div>
      <div class="modal-title">💪 Add Exercise to This Workout</div>
      <p style="font-size:0.8rem; color:var(--text-secondary); margin-bottom:12px">
        This adds the exercise for today only - it won't change your routine.
      </p>
      <input type="text" id="exercise-search" placeholder="Search exercises..." oninput="App.filterExercises()" style="margin-bottom:12px">
      <div id="exercise-lib-list" style="max-height: 55vh; overflow-y: auto">
        ${categories.map(cat => {
          const catExercises = exercises.filter(e => e.category === cat.id);
          return `
            <div class="mb-12">
              <div class="section-title" style="color: ${cat.color}; margin-bottom: 6px">${cat.icon} ${cat.name} (${catExercises.length})</div>
              ${catExercises.map(ex => {
                const trackConfig = ExerciseLib.trackingTypes[ex.trackingType] || ExerciseLib.trackingTypes['weight_reps'];
                return `
                <div class="swap-item exercise-lib-item" data-name="${ex.name.toLowerCase()}" onclick="App.addExerciseNow('${ex.id}')">
                  <div>
                    <div style="font-weight:600">${ex.name}</div>
                    <div style="font-size:0.7rem; color:var(--text-secondary)">${ex.muscleGroups.join(', ')} • ${trackConfig.label}</div>
                  </div>
                  <span style="color:var(--accent); font-weight:600">+ Add</span>
                </div>`;
              }).join('')}
            </div>`;
        }).join('')}
      </div>
    `;

    overlay.classList.add('show');
  },

  // Actually add the exercise to the current workout
  addExerciseNow(exerciseId) {
    if (!Workout.activeSession) {
      Utils.toast('No active workout', 'error');
      this.closeModal();
      return;
    }

    // Verify exercise exists
    const exercise = ExerciseLib.getExerciseById(exerciseId);
    if (!exercise) {
      this.showExerciseNotFoundPopup(exerciseId);
      return;
    }

    if (!this.adHocExercises.includes(exerciseId)) {
      this.adHocExercises.push(exerciseId);
    }

    this.closeModal();
    Utils.toast(`${exercise.name} added! Scroll down to log sets.`, 'success');
    this.navigate('workout');
  },

  // Show popup when exercise cannot be added
  showExerciseNotFoundPopup(exerciseId) {
    const overlay = document.getElementById('modal-overlay');
    const sheet = document.getElementById('modal-sheet');

    sheet.innerHTML = `
      <div class="modal-handle"></div>
      <div class="modal-title" style="color: var(--danger)">⚠️ Exercise Not Available</div>
      <div class="card" style="padding: 20px; text-align: center; margin: 16px 0">
        <p style="margin-bottom: 12px">
          This exercise (<strong>${exerciseId}</strong>) is not currently available in the database.
        </p>
        <p style="font-size: 0.85rem; color: var(--text-secondary)">
          This can happen if:
        </p>
        <ul style="text-align: left; font-size: 0.85rem; color: var(--text-secondary); margin: 12px 0; padding-left: 20px">
          <li>The exercise was recently added and the database hasn't synced</li>
          <li>There's a mismatch between exercise IDs</li>
          <li>The exercise is a custom exercise that was deleted</li>
        </ul>
        <p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 12px">
          Try refreshing the page or resetting the exercise database in Settings.
        </p>
      </div>
      <button class="btn btn-primary btn-block" onclick="App.forceReseedExercises()">🔄 Refresh Exercise Database</button>
      <button class="btn btn-outline btn-block mt-8" onclick="App.closeModal()">Cancel</button>
    `;
  },

  // Force reseed exercises
  async forceReseedExercises() {
    try {
      await ExerciseLib.reseed();
      const profile = await DB.getProfile();
      profile.exerciseLibVersion = ExerciseLib.LIBRARY_VERSION;
      await DB.saveProfile(profile);
      Utils.toast('Exercise database refreshed!', 'success');
      this.closeModal();
      this.navigate('workout');
    } catch (err) {
      Utils.toast('Error refreshing: ' + err.message, 'error');
    }
  },

  async finishWorkout() {
    if (Workout.currentSets.length === 0) {
      if (!confirm('No sets logged. Cancel this workout?')) return;
    } else {
      if (!confirm(`Finish workout with ${Workout.currentSets.length} sets?`)) return;
    }

    const session = await Workout.finishSession();
    if (!session) {
      this.navigate('home');
      return;
    }

    // Store for context-aware home display
    this.lastCompletedWorkout = session;

    this.stopWorkoutTimer();
    this.selectedRoutineId = null;
    this.selectedDayIndex = null;
    this.adHocExercises = [];
    this.isBlankWorkout = false;
    Utils.haptic('heavy');
    this.showWorkoutSummary(session);
  },

  async cancelWorkout() {
    if (!confirm('Cancel this workout? Any logged sets will still be saved.')) return;
    const session = await Workout.finishSession();
    this.stopWorkoutTimer();
    this.selectedRoutineId = null;
    this.selectedDayIndex = null;
    this.adHocExercises = [];
    this.isBlankWorkout = false;
    Utils.toast('Workout ended', 'info');
    this.navigate('home');
  },

  async showWorkoutSummary(session) {
    const sets = await DB.getSessionSets(session.id);
    const allExercises = await ExerciseLib.getAll();
    const exMap = {};
    for (const ex of allExercises) exMap[ex.id] = ex;

    const exerciseIds = [...new Set(sets.map(s => s.exerciseId))];

    const content = document.getElementById('main-content');
    content.innerHTML = `
      <div class="text-center mt-16">
        <div style="font-size:4rem; margin-bottom:12px">🏆</div>
        <h2 style="margin-bottom:4px">Workout Complete!</h2>
        <p class="muted">${Utils.formatDuration(session.duration)}</p>
      </div>

      <div class="stats-grid mt-16">
        <div class="stat-card">
          <div class="stat-value" style="color: ${Utils.gradeColor(session.grade)}">${session.grade || 'A'}</div>
          <div class="stat-label">Grade</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${Utils.formatNumber(session.totalVolume)}</div>
          <div class="stat-label">Volume</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${sets.length}</div>
          <div class="stat-label">Sets</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${exerciseIds.length}</div>
          <div class="stat-label">Exercises</div>
        </div>
      </div>

      <div class="section-header mt-16">
        <span class="section-title">Exercise Breakdown</span>
      </div>
      ${exerciseIds.map(id => {
        const grade = session.exerciseGrades?.[id] || 'A';
        const exSets = sets.filter(s => s.exerciseId === id);
        let vol = 0;
        for (const s of exSets) {
          vol += ExerciseLib.calculateVolume(id, s.weight, s.reps);
        }
        return `
          <div class="card" style="padding: 12px 16px; margin-bottom: 8px">
            <div class="flex-between">
              <div>
                <div style="font-weight:600; font-size:0.9rem">${exMap[id]?.name || 'Unknown'}</div>
                <div style="font-size:0.75rem; color:var(--text-secondary)">${exSets.length} sets • ${Utils.formatNumber(Math.round(vol))} effort</div>
              </div>
              <span class="grade-badge grade-${grade.toLowerCase().replace('+','')}">${grade}</span>
            </div>
          </div>`;
      }).join('')}

      <button class="btn btn-primary btn-block mt-16" onclick="App.navigate('home')">🏠 Back to Home</button>
    `;
  },

  startWorkoutTimer() {
    this.stopWorkoutTimer();
    this.workoutTimerInterval = setInterval(() => {
      if (!Workout.workoutStartTime) return;
      const elapsed = Math.floor((Date.now() - Workout.workoutStartTime) / 1000);
      const el = document.getElementById('workout-timer');
      if (el) el.textContent = Utils.formatDuration(elapsed);
    }, 1000);
  },

  stopWorkoutTimer() {
    if (this.workoutTimerInterval) {
      clearInterval(this.workoutTimerInterval);
      this.workoutTimerInterval = null;
    }
  },

  async showExerciseSwap(currentExerciseId, index) {
    const alternatives = ExerciseLib.getAlternatives(currentExerciseId);
    const allExercises = await ExerciseLib.getAll();
    const current = allExercises.find(e => e.id === currentExerciseId) || ExerciseLib.getExerciseById(currentExerciseId);

    // Store the current exercise ID for the swap
    this._swapCurrentExerciseId = currentExerciseId;
    this._swapIndex = index;

    const overlay = document.getElementById('modal-overlay');
    const sheet = document.getElementById('modal-sheet');

    sheet.innerHTML = `
      <div class="modal-handle"></div>
      <div class="modal-title">Swap ${current?.name || 'Exercise'}</div>
      <div class="section-title mb-8">Same Muscle Group</div>
      <div class="swap-list" style="max-height: 60vh; overflow-y: auto">
        ${alternatives.map(alt => `
          <div class="swap-item" onclick="App.executeSwap('${currentExerciseId}', '${alt.id}', ${index})">
            <div>
              <div style="font-weight:600">${alt.name}</div>
              <div style="font-size:0.75rem; color:var(--text-secondary)">${alt.muscleGroups.join(', ')}</div>
            </div>
            <span style="color:var(--accent)">➔</span>
          </div>
        `).join('')}
        ${alternatives.length === 0 ? '<p class="muted text-center" style="padding:20px">No alternatives found</p>' : ''}
      </div>
      <button class="btn btn-outline btn-block mt-12" onclick="App.closeModal()">Cancel</button>
    `;

    overlay.classList.add('show');
  },

  async executeSwap(oldExerciseId, newExerciseId, index) {
    const profile = await DB.getProfile();

    // Only swap in routine if we have an active routine
    if (profile.currentRoutineId) {
      const dayIndex = profile.currentRoutineDay || 0;
      await Routines.swapExercise(dayIndex, index, newExerciseId);
    }

    // Also swap in the ad-hoc list if the old exercise was ad-hoc
    const adHocIndex = this.adHocExercises.indexOf(oldExerciseId);
    if (adHocIndex >= 0) {
      this.adHocExercises[adHocIndex] = newExerciseId;
    }

    this.closeModal();

    // Force re-render by navigating
    const content = document.getElementById('main-content');
    await this.renderActiveWorkout(content);

    Utils.toast('Exercise swapped!', 'success');
  },

  // ==========================================
  // PROGRESS SCREEN
  // ==========================================
  async renderProgress(container) {
    const stats = await Analytics.getStats(30);
    const weekly = await Analytics.getWeeklySummary();
    const allTimeStats = await Analytics.getAllTimeStats();
    const runningMiles = await Analytics.getRunningMiles(7);
    const heatMap = await Analytics.getMuscleHeatMap(7);
    const prs = await Analytics.getAllPRs();
    const volumeTrend = await Analytics.getVolumeTrend(30);
    const history = await Analytics.getHistory(20);

    // Filter muscle groups for heat map display (exclude special tracking groups)
    const muscleGroups = Object.keys(ExerciseLib.muscleGroupMap).filter(m =>
      m !== 'running' && m !== 'swimming'  // These get special treatment
    );
    let heatMapHTML = muscleGroups.map(m => {
      const data = heatMap[m] || { sets: 0, volume: 0, intensity: 0 };
      const display = ExerciseLib.muscleGroupMap[m]?.display || m;
      const heatLevel = data.intensity / 100;
      return `
        <div class="heat-cell" style="--heat: ${heatLevel * 0.6}; background: var(--bg-card); border: 1px solid var(--border)">
          <span class="heat-name">${display}</span>
          <span class="heat-sets">${data.sets}</span>
        </div>`;
    }).join('');

    // Add Running Miles as a special cell in the heat map
    const runHeatLevel = runningMiles.totalMiles > 0 ? Math.min(runningMiles.totalMiles / 20, 1) : 0;
    heatMapHTML += `
      <div class="heat-cell" style="--heat: ${runHeatLevel * 0.6}; background: var(--bg-card); border: 1px solid var(--accent)">
        <span class="heat-name">🏃 Run</span>
        <span class="heat-sets" style="font-weight: 700">${runningMiles.totalMiles} mi</span>
      </div>`;

    const maxVol = Math.max(...volumeTrend.map(v => v.volume), 1);
    let chartHTML = '';
    if (volumeTrend.length > 0) {
      chartHTML = `
        <div class="bar-chart" style="margin-bottom: 28px">
          ${volumeTrend.slice(-10).map(v => {
            const pct = (v.volume / maxVol) * 100;
            const d = new Date(v.date + 'T00:00:00');
            return `
              <div class="bar" style="height: ${Math.max(pct, 8)}%" title="${v.date}: ${Utils.formatNumber(v.volume)} vol" onclick="App.viewWorkoutByDate('${v.date}')">
                <span class="bar-value">${Utils.formatNumber(v.volume)}</span>
                <span class="bar-label">${d.getDate()}</span>
              </div>`;
          }).join('')}
        </div>`;
    }

    let prsHTML = '';
    if (prs.length > 0) {
      prsHTML = prs.slice(0, 5).map(pr => `
        <div class="pr-card">
          <div class="pr-icon">🏆</div>
          <div class="pr-info">
            <div class="pr-exercise">${pr.exercise?.name || 'Unknown'}</div>
            <div class="pr-detail">${pr.weight} lbs × ${pr.reps} - Est 1RM: ${Math.round(pr.estimatedOneRM)} lbs</div>
          </div>
          <span class="muted" style="font-size:0.7rem">${Utils.dateDisplay(pr.date)}</span>
        </div>
      `).join('');
    }

    container.innerHTML = `
      <div>
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-value">${stats.totalSessions}</div>
            <div class="stat-label">Sessions (30d)</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${Utils.formatNumber(stats.totalVolume)}</div>
            <div class="stat-label">Total Volume</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${stats.sessionsPerWeek.toFixed(1)}</div>
            <div class="stat-label">Per Week</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${Math.round(stats.avgSetsPerSession)}</div>
            <div class="stat-label">Avg Sets</div>
          </div>
        </div>

        <div class="section-header" style="margin-top: 16px">
          <span class="section-title">All-Time Averages</span>
        </div>
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-value">${allTimeStats.avgSessionsPerWorkoutDay.toFixed(2)}</div>
            <div class="stat-label">Avg Sessions/Day</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${Utils.formatNumber(allTimeStats.avgVolumePerWorkoutDay)}</div>
            <div class="stat-label">Avg Vol/Day</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${allTimeStats.totalWorkoutDays}</div>
            <div class="stat-label">Total Days</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${allTimeStats.totalRunningMiles}</div>
            <div class="stat-label">Total Miles</div>
          </div>
        </div>

        <div class="section-header">
          <span class="section-title">Volume Trend</span>
        </div>
        ${chartHTML || '<p class="muted text-center mb-12">Log workouts to see trends</p>'}

        <div class="section-header">
          <span class="section-title">Muscle Map (7 Days)</span>
        </div>
        <div class="heat-map">${heatMapHTML}</div>

        ${prsHTML ? `
          <div class="section-header">
            <span class="section-title">Personal Records</span>
          </div>
          ${prsHTML}
        ` : ''}

        <div class="section-header">
          <span class="section-title">Workout History</span>
          <span class="muted" style="font-size:0.75rem">(tap to view)</span>
        </div>
        <div class="card">
          ${history.map(h => `
            <div class="history-item" onclick="App.viewWorkoutDetail('${h.id}')" style="cursor:pointer">
              <div class="history-date">
                <div class="day">${Utils.dayName(new Date(h.date + 'T00:00:00'))}</div>
                <div class="date-num">${new Date(h.date + 'T00:00:00').getDate()}</div>
              </div>
              <div class="history-info">
                <div style="font-weight:600; font-size:0.85rem">${h.exerciseNames.slice(0,3).join(', ')}</div>
                <div class="history-stats">${h.setCount} sets • ${Utils.formatNumber(h.totalVolume)} vol</div>
              </div>
              <span class="grade-badge grade-${(h.grade || 'b').toLowerCase().replace('+','')}">${h.grade || '-'}</span>
            </div>
          `).join('')}
          ${history.length === 0 ? '<p class="muted text-center" style="padding:20px">No workouts yet</p>' : ''}
        </div>
      </div>
    `;
  },

  async viewWorkoutByDate(date) {
    const sessions = await DB.getAll('sessions');
    const session = sessions.find(s => s.date === date);
    if (session) {
      this.viewWorkoutDetail(session.id);
    }
  },

  // ==========================================
  // TOOLS SCREEN
  // ==========================================
  async renderTools(container) {
    const routines = await Routines.getAll();
    const customRoutines = routines.filter(r => r.isCustom);

    container.innerHTML = `
      <div>
        <div class="section-header">
          <span class="section-title">🧮 Plate Calculator</span>
        </div>
        <div id="plate-calc-container"></div>

        <div class="section-header mt-16">
          <span class="section-title">💪 1RM Calculator</span>
        </div>
        <div id="onerm-calc-container"></div>

        <div class="section-header mt-16">
          <span class="section-title">📝 Custom Programs</span>
          <button class="section-action" onclick="App.createCustomRoutine()">+ Create</button>
        </div>
        ${customRoutines.length > 0 ? customRoutines.map(r => `
          <div class="routine-card">
            <div class="flex-between">
              <div>
                <div class="routine-name">${r.name}</div>
                <div class="routine-type">${r.days.length} day${r.days.length > 1 ? 's' : ''}</div>
              </div>
              <button class="btn btn-sm btn-ghost" onclick="App.editCustomRoutine('${r.id}')" style="color:var(--accent)">Edit</button>
            </div>
          </div>
        `).join('') : '<p class="muted" style="font-size:0.85rem">No custom routines yet. Create one above!</p>'}

        <div class="section-header mt-16">
          <span class="section-title">📚 Exercise Library</span>
        </div>
        <button class="btn btn-outline btn-block" onclick="App.showExerciseLibrary()">Browse All ${ExerciseLib.defaultExercises.length} Exercises</button>
      </div>
    `;

    Plates.renderCalculator(document.getElementById('plate-calc-container'));
    OneRM.renderCalculator(document.getElementById('onerm-calc-container'));
  },

  async createCustomRoutine() {
    const overlay = document.getElementById('modal-overlay');
    const sheet = document.getElementById('modal-sheet');

    sheet.innerHTML = `
      <div class="modal-handle"></div>
      <div class="modal-title">Create Custom Routine</div>
      <div class="input-group">
        <label>Routine Name</label>
        <input type="text" id="custom-routine-name" placeholder="e.g., My Push Day">
      </div>
      <div class="input-group">
        <label>Description (optional)</label>
        <input type="text" id="custom-routine-desc" placeholder="Brief description">
      </div>
      <div class="input-group">
        <label>Number of Days</label>
        <div class="stepper">
          <button class="stepper-btn" onclick="App.adjustCustomDays(-1)">-</button>
          <input type="number" id="custom-routine-days" value="1" min="1" max="7" class="calc-input" style="width:60px">
          <button class="stepper-btn" onclick="App.adjustCustomDays(1)">+</button>
        </div>
      </div>
      <div id="custom-day-names"></div>
      <button class="btn btn-primary btn-block mt-12" onclick="App.saveCustomRoutine()">Create Routine</button>
      <button class="btn btn-ghost btn-block mt-8" onclick="App.closeModal()">Cancel</button>
    `;

    this.updateCustomDayNames();
    overlay.classList.add('show');
  },

  adjustCustomDays(delta) {
    const el = document.getElementById('custom-routine-days');
    if (!el) return;
    el.value = Math.max(1, Math.min(7, parseInt(el.value || 1) + delta));
    this.updateCustomDayNames();
  },

  updateCustomDayNames() {
    const count = parseInt(document.getElementById('custom-routine-days')?.value || 1);
    const container = document.getElementById('custom-day-names');
    if (!container) return;

    let html = '<div style="margin-top:12px">';
    for (let i = 0; i < count; i++) {
      html += `
        <div class="input-group">
          <label>Day ${i + 1} Name</label>
          <input type="text" id="custom-day-name-${i}" placeholder="e.g., Chest, Legs, etc." value="Day ${i + 1}">
        </div>`;
    }
    html += '</div>';
    container.innerHTML = html;
  },

  async saveCustomRoutine() {
    const name = document.getElementById('custom-routine-name')?.value?.trim();
    const desc = document.getElementById('custom-routine-desc')?.value?.trim();
    const dayCount = parseInt(document.getElementById('custom-routine-days')?.value || 1);

    if (!name) {
      Utils.toast('Enter a routine name', 'warning');
      return;
    }

    const days = [];
    for (let i = 0; i < dayCount; i++) {
      const dayName = document.getElementById(`custom-day-name-${i}`)?.value?.trim() || `Day ${i + 1}`;
      days.push({ name: dayName, dayOfWeek: [], exercises: [] });
    }

    const routine = await Routines.create({
      name,
      description: desc || '',
      type: 'custom',
      days,
      progressionType: 'linear',
      progressionAmount: 5
    });

    this.closeModal();
    Utils.toast('Routine created!', 'success');
    this.editCustomRoutine(routine.id);
  },

  async editCustomRoutine(routineId) {
    const routine = await Routines.get(routineId);
    if (!routine) return;

    const allExercises = await ExerciseLib.getAll();
    const exMap = {};
    for (const ex of allExercises) exMap[ex.id] = ex;

    const overlay = document.getElementById('modal-overlay');
    const sheet = document.getElementById('modal-sheet');

    sheet.innerHTML = `
      <div class="modal-handle"></div>
      <div class="modal-title">Edit: ${routine.name}</div>
      <div style="max-height: 60vh; overflow-y: auto">
        ${routine.days.map((d, di) => `
          <div class="card mb-12">
            <div class="flex-between mb-8">
              <strong>${d.name}</strong>
              <button class="btn btn-sm btn-outline" onclick="App.addExerciseToRoutineDay('${routineId}', ${di})">+ Add</button>
            </div>
            ${d.exercises.length === 0 ? '<p class="muted" style="font-size:0.8rem">No exercises yet - tap + Add</p>' : ''}
            ${d.exercises.map((e, ei) => `
              <div class="flex-between" style="padding:8px 0; border-bottom:1px solid var(--border)">
                <span style="font-size:0.85rem">${exMap[e.exerciseId]?.name || '?'} (${e.targetSets}×${e.targetReps})</span>
                <button class="btn btn-sm btn-ghost" style="color:var(--danger); min-width:32px" onclick="App.removeExerciseFromRoutine('${routineId}', ${di}, ${ei})">✕</button>
              </div>
            `).join('')}
          </div>
        `).join('')}
      </div>
      <button class="btn btn-primary btn-block mt-8" onclick="App.closeModal(); App.renderTools(document.getElementById('main-content'))">Done</button>
    `;

    overlay.classList.add('show');
  },

  async addExerciseToRoutineDay(routineId, dayIndex) {
    this.closeModal();

    const overlay = document.getElementById('modal-overlay');
    const sheet = document.getElementById('modal-sheet');
    const categories = ExerciseLib.categories;
    const exercises = ExerciseLib.defaultExercises;

    sheet.innerHTML = `
      <div class="modal-handle"></div>
      <div class="modal-title">Add Exercise to Routine</div>
      <input type="text" id="exercise-search" placeholder="Search..." oninput="App.filterExercises()" style="margin-bottom:12px">
      <div style="max-height: 55vh; overflow-y: auto">
        ${categories.map(cat => {
          const catExercises = exercises.filter(e => e.category === cat.id);
          return `
            <div class="mb-12">
              <div class="section-title" style="color: ${cat.color}; margin-bottom: 6px">${cat.name}</div>
              ${catExercises.map(ex => `
                <div class="swap-item exercise-lib-item" data-name="${ex.name.toLowerCase()}" onclick="App.confirmAddToRoutine('${routineId}', ${dayIndex}, '${ex.id}')">
                  <div>
                    <div style="font-weight:600">${ex.name}</div>
                    <div style="font-size:0.7rem; color:var(--text-secondary)">${ex.muscleGroups.join(', ')}</div>
                  </div>
                  <span style="color:var(--accent)">+ Add</span>
                </div>
              `).join('')}
            </div>`;
        }).join('')}
      </div>
    `;

    overlay.classList.add('show');
  },

  async confirmAddToRoutine(routineId, dayIndex, exerciseId) {
    const routine = await Routines.get(routineId);
    if (routine && routine.days[dayIndex]) {
      routine.days[dayIndex].exercises.push({
        exerciseId,
        targetSets: 3,
        targetReps: 10
      });
      await DB.put('routines', routine);
    }
    this.closeModal();
    Utils.toast('Exercise added to routine!', 'success');
    this.editCustomRoutine(routineId);
  },

  async removeExerciseFromRoutine(routineId, dayIndex, exerciseIndex) {
    const routine = await Routines.get(routineId);
    if (routine && routine.days[dayIndex]) {
      routine.days[dayIndex].exercises.splice(exerciseIndex, 1);
      await DB.put('routines', routine);
      this.editCustomRoutine(routineId);
      Utils.toast('Exercise removed', 'info');
    }
  },

  // ==========================================
  // SETTINGS SCREEN
  // ==========================================
  async renderSettings(container) {
    const profile = await DB.getProfile();
    const sessionCount = await DB.count('sessions');
    const exerciseCount = await DB.count('exercises');

    container.innerHTML = `
      <div>
        <div class="settings-group">
          <h3>Display</h3>
          <div class="settings-item" onclick="App.toggleSetting('darkMode')">
            <span class="settings-label">Dark Mode</span>
            <div class="toggle ${profile.darkMode !== false ? 'on' : ''}" id="toggle-darkMode"></div>
          </div>
          <div class="settings-item" onclick="App.toggleSetting('haptics')">
            <span class="settings-label">Haptic Feedback</span>
            <div class="toggle ${profile.haptics !== false ? 'on' : ''}" id="toggle-haptics"></div>
          </div>
        </div>

        <div class="settings-group">
          <h3>Workout</h3>
          <div class="settings-item" onclick="App.toggleSetting('autoRestTimer')">
            <span class="settings-label">Auto Rest Timer</span>
            <div class="toggle ${profile.autoRestTimer !== false ? 'on' : ''}" id="toggle-autoRestTimer"></div>
          </div>
          <div class="settings-item">
            <span class="settings-label">Rest Duration (sec)</span>
            <div class="stepper">
              <button class="stepper-btn" onclick="App.adjustRestTimer(-15)">-</button>
              <input type="number" id="rest-timer-setting" value="${profile.restTimerDefault || 90}" class="set-input" style="width:50px; padding:6px" onchange="App.saveRestTimer()">
              <button class="stepper-btn" onclick="App.adjustRestTimer(15)">+</button>
            </div>
          </div>
        </div>

        <div class="settings-group">
          <h3>Weight Unit</h3>
          <div class="settings-item" onclick="App.setWeightUnit('lbs')">
            <span class="settings-label">Pounds (lbs)</span>
            <span style="color: ${profile.weightUnit !== 'kg' ? 'var(--accent)' : 'transparent'}; font-size:1.2rem">✓</span>
          </div>
          <div class="settings-item" onclick="App.setWeightUnit('kg')">
            <span class="settings-label">Kilograms (kg)</span>
            <span style="color: ${profile.weightUnit === 'kg' ? 'var(--accent)' : 'transparent'}; font-size:1.2rem">✓</span>
          </div>
        </div>

        <div class="settings-group">
          <h3>Data</h3>
          <div class="settings-item" onclick="App.exportData()">
            <span class="settings-label">Export All Data</span>
            <span class="settings-value">💾</span>
          </div>
          <div class="settings-item" onclick="App.importData()">
            <span class="settings-label">Import Data</span>
            <span class="settings-value">📂</span>
          </div>
          <div class="settings-item" onclick="App.refreshExerciseDatabase()">
            <span class="settings-label">Refresh Exercise Database</span>
            <span class="settings-value">🔄</span>
          </div>
          <div class="settings-item" onclick="App.resetData()">
            <span class="settings-label" style="color: var(--danger)">Reset All Data</span>
            <span class="settings-value" style="color: var(--danger)">⚠️</span>
          </div>
        </div>

        <div class="settings-group">
          <h3>About</h3>
          <div class="settings-item">
            <span class="settings-label">Version</span>
            <span class="settings-value">3.5.0</span>
          </div>
          <div class="settings-item">
            <span class="settings-label">Exercises in Library</span>
            <span class="settings-value">${exerciseCount}</span>
          </div>
          <div class="settings-item">
            <span class="settings-label">Workouts Logged</span>
            <span class="settings-value">${sessionCount}</span>
          </div>
          <div class="settings-item">
            <span class="settings-label">Exercise Lib Version</span>
            <span class="settings-value">${profile.exerciseLibVersion || 'Unknown'}</span>
          </div>
        </div>
      </div>
    `;
  },

  async toggleSetting(key) {
    const profile = await DB.getProfile();
    profile[key] = !profile[key];
    await DB.saveProfile(profile);

    const toggle = document.getElementById(`toggle-${key}`);
    if (toggle) toggle.classList.toggle('on');

    if (key === 'darkMode') {
      document.documentElement.setAttribute('data-theme', profile.darkMode ? '' : 'light');
    }

    Utils.haptic('light');
  },

  async adjustRestTimer(delta) {
    const el = document.getElementById('rest-timer-setting');
    if (!el) return;
    el.value = Math.max(15, Math.min(300, parseInt(el.value) + delta));
    await this.saveRestTimer();
  },

  async saveRestTimer() {
    const val = parseInt(document.getElementById('rest-timer-setting')?.value) || 90;
    const profile = await DB.getProfile();
    profile.restTimerDefault = val;
    await DB.saveProfile(profile);
  },

  async setWeightUnit(unit) {
    const profile = await DB.getProfile();
    profile.weightUnit = unit;
    await DB.saveProfile(profile);
    this.renderSettings(document.getElementById('main-content'));
    Utils.toast(`Unit set to ${unit}`, 'info');
  },

  async refreshExerciseDatabase() {
    if (!confirm('Refresh exercise database? This will add any new exercises and update existing ones.')) return;
    try {
      await ExerciseLib.reseed();
      const profile = await DB.getProfile();
      profile.exerciseLibVersion = ExerciseLib.LIBRARY_VERSION;
      await DB.saveProfile(profile);
      Utils.toast('Exercise database refreshed!', 'success');
      this.renderSettings(document.getElementById('main-content'));
    } catch (err) {
      Utils.toast('Error: ' + err.message, 'error');
    }
  },

  async exportData() {
    const data = await DB.exportAll();
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ironpulse-backup-${Utils.dateStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    Utils.toast('Data exported!', 'success');
  },

  async importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        await DB.importAll(data);
        Utils.toast('Data imported!', 'success');
        this.navigate('home');
      } catch (err) {
        Utils.toast('Invalid file', 'error');
      }
    };
    input.click();
  },

  async resetData() {
    if (!confirm('Delete ALL workout data?')) return;
    if (!confirm('This cannot be undone. Really delete?')) return;

    const stores = ['exercises', 'routines', 'sessions', 'sets', 'personalRecords', 'goals', 'userProfile', 'bodyMetrics', 'recommendations'];
    for (const store of stores) {
      await DB.clear(store);
    }

    await ExerciseLib.seed();
    await Routines.seedTemplates();
    Utils.toast('All data reset', 'info');
    this.navigate('home');
  },

  // ==========================================
  // EXERCISE LIBRARY MODAL - IMPROVED
  // ==========================================
  showExerciseLibrary(onSelect = null) {
    const overlay = document.getElementById('modal-overlay');
    const sheet = document.getElementById('modal-sheet');
    this._exerciseSelectCallback = onSelect;

    const categories = ExerciseLib.categories;
    const exercises = ExerciseLib.defaultExercises;

    // Determine what action to show based on context
    const hasActiveWorkout = !!Workout.activeSession;
    const actionLabel = hasActiveWorkout ? '+ Add to Workout' : 'View Details';

    sheet.innerHTML = `
      <div class="modal-handle"></div>
      <div class="modal-title">Exercise Library (${exercises.length})</div>
      <input type="text" id="exercise-search" placeholder="Search exercises..." oninput="App.filterExercises()" style="margin-bottom:12px">
      <div id="exercise-lib-list" style="max-height: 60vh; overflow-y: auto">
        ${categories.map(cat => {
          const catExercises = exercises.filter(e => e.category === cat.id);
          return `
            <div class="mb-12">
              <div class="section-title" style="color: ${cat.color}; margin-bottom: 6px">${cat.icon} ${cat.name} (${catExercises.length})</div>
              ${catExercises.map(ex => {
                const trackConfig = ExerciseLib.trackingTypes[ex.trackingType] || ExerciseLib.trackingTypes['weight_reps'];
                return `
                <div class="swap-item exercise-lib-item" data-name="${ex.name.toLowerCase()}" onclick="App.onExerciseLibraryClick('${ex.id}')">
                  <div>
                    <div style="font-weight:600">${ex.name}</div>
                    <div style="font-size:0.7rem; color:var(--text-secondary)">${ex.muscleGroups.join(', ')} | ${trackConfig.label}</div>
                  </div>
                  <span style="color:var(--accent); font-size:0.8rem">${actionLabel}</span>
                </div>`;
              }).join('')}
            </div>`;
        }).join('')}
      </div>
      <button class="btn btn-ghost btn-block mt-8" onclick="App.closeModal()">Close</button>
    `;

    overlay.classList.add('show');
  },

  // Handle exercise library click based on context
  async onExerciseLibraryClick(exerciseId) {
    const exercises = ExerciseLib.defaultExercises;
    const exercise = exercises.find(e => e.id === exerciseId);

    if (this._exerciseSelectCallback) {
      // If there's a callback, use it
      this._exerciseSelectCallback(exerciseId);
      this._exerciseSelectCallback = null;
      return;
    }

    if (Workout.activeSession) {
      // If workout is active, add the exercise
      this.addExerciseNow(exerciseId);
    } else {
      // If no active workout, show exercise details with option to start workout
      this.showExerciseDetails(exercise);
    }
  },

  showExerciseDetails(exercise) {
    if (!exercise) return;

    const trackConfig = ExerciseLib.trackingTypes[exercise.trackingType] || ExerciseLib.trackingTypes['weight_reps'];
    const overlay = document.getElementById('modal-overlay');
    const sheet = document.getElementById('modal-sheet');

    sheet.innerHTML = `
      <div class="modal-handle"></div>
      <div class="modal-title">${exercise.name}</div>

      <div class="card mb-12" style="padding: 16px">
        <div style="margin-bottom: 12px">
          <strong>Tracking Type:</strong>
          <div style="margin-top: 4px"><span class="pill pill-accent">${trackConfig.label}</span></div>
        </div>
        <div style="margin-bottom: 12px">
          <strong>Muscle Groups:</strong>
          <div style="margin-top: 4px">${exercise.muscleGroups.map(m => `<span class="pill">${m}</span>`).join(' ')}</div>
        </div>
        <div style="margin-bottom: 12px">
          <strong>Equipment:</strong>
          <div style="margin-top: 4px">${exercise.equipment.map(e => `<span class="pill pill-outline">${e}</span>`).join(' ')}</div>
        </div>
        <div>
          <strong>Category:</strong> ${exercise.category}
        </div>
        <div style="margin-top: 8px">
          <strong>Difficulty:</strong> ${exercise.difficulty || 'beginner'}
        </div>
      </div>

      <button class="btn btn-primary btn-block mb-8" onclick="App.quickStartWithExercise('${exercise.id}'); App.closeModal()">
        🏋️ Start Workout with This Exercise
      </button>
      <button class="btn btn-outline btn-block mb-8" onclick="App.rememberExercise('${exercise.id}')">
        📌 Remember & Go Home
      </button>
      <button class="btn btn-ghost btn-block" onclick="App.showExerciseLibrary()">← Back to Library</button>
    `;
  },

  rememberExercise(exerciseId) {
    const exercise = ExerciseLib.defaultExercises.find(e => e.id === exerciseId);
    this.lastViewedExercise = exercise;
    this.closeModal();
    this.navigate('home');
  },

  filterExercises() {
    const query = document.getElementById('exercise-search')?.value?.toLowerCase() || '';
    document.querySelectorAll('.exercise-lib-item').forEach(item => {
      const name = item.dataset.name || '';
      item.style.display = name.includes(query) ? '' : 'none';
    });
  },

  onExerciseSelect(exerciseId) {
    if (this._exerciseSelectCallback) {
      this._exerciseSelectCallback(exerciseId);
      this._exerciseSelectCallback = null;
    } else {
      this.closeModal();
    }
  },

  closeModal() {
    document.getElementById('modal-overlay')?.classList.remove('show');
  }
};

// Initialize when DOM ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

// Close modal on backdrop click
document.addEventListener('click', (e) => {
  if (e.target.id === 'modal-overlay') {
    App.closeModal();
  }
});

window.App = App;
