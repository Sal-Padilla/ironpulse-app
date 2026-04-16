// IronPulse v3 - Workout Logging Engine

const Workout = {
  activeSession: null,
  activeExerciseId: null,
  currentSets: [],
  restTimerInterval: null,
  restTimeRemaining: 0,
  workoutStartTime: null,

  // Start a new workout session
  async startSession(routineId = null) {
    const id = Utils.uid();
    this.activeSession = {
      id,
      date: Utils.dateStr(),
      routineId,
      duration: 0,
      grade: null,
      notes: '',
      totalVolume: 0,
      exerciseGrades: {},
      createdAt: new Date().toISOString()
    };
    this.workoutStartTime = Date.now();
    this.currentSets = [];
    await DB.put('sessions', this.activeSession);
    return this.activeSession;
  },

  // End current workout session
  async finishSession() {
    if (!this.activeSession) return null;

    // Calculate duration
    const durationSec = Math.floor((Date.now() - this.workoutStartTime) / 1000);
    this.activeSession.duration = durationSec;

    // Calculate total volume using exercise-specific calculations
    const allSets = await DB.getSessionSets(this.activeSession.id);
    let totalVol = 0;
    for (const set of allSets) {
      totalVol += ExerciseLib.calculateVolume(set.exerciseId, set.weight, set.reps);
    }
    this.activeSession.totalVolume = Math.round(totalVol);

    // Calculate session grade
    this.activeSession.grade = await this.calculateSessionGrade(this.activeSession.id);

    // Save final session
    await DB.put('sessions', this.activeSession);

    // Check for personal records (only for weight_reps exercises)
    await this.checkPRs(allSets);

    const session = { ...this.activeSession };
    this.activeSession = null;
    this.currentSets = [];
    this.workoutStartTime = null;
    this.stopRestTimer();

    return session;
  },

  // Log a single set
  async logSet(exerciseId, weight, reps, rpe = null) {
    if (!this.activeSession) return null;

    const setNumber = this.currentSets.filter(s => s.exerciseId === exerciseId).length + 1;

    const set = {
      id: Utils.uid(),
      sessionId: this.activeSession.id,
      exerciseId,
      setNumber,
      weight: parseFloat(weight) || 0,
      reps: parseInt(reps) || 0,
      rpe: rpe ? parseInt(rpe) : null,
      timestamp: new Date().toISOString(),
      grade: null
    };

    // Calculate set grade vs previous session
    set.grade = await this.gradeSet(set);

    await DB.put('sets', set);
    this.currentSets.push(set);

    // Update exercise grade
    await this.updateExerciseGrade(exerciseId);

    // Start rest timer
    const profile = await DB.getProfile();
    if (profile.autoRestTimer) {
      this.startRestTimer(profile.restTimerDefault || 90);
    }

    Utils.haptic('success');
    return set;
  },

  // Delete a set
  async deleteSet(setId) {
    await DB.delete('sets', setId);
    this.currentSets = this.currentSets.filter(s => s.id !== setId);
    Utils.haptic('light');
  },

  // Update an existing set
  async updateSet(setId, updates) {
    const set = this.currentSets.find(s => s.id === setId);
    if (!set) return;
    Object.assign(set, updates);
    set.grade = await this.gradeSet(set);
    await DB.put('sets', set);
    await this.updateExerciseGrade(set.exerciseId);
  },

  // Grade a single set against previous session
  async gradeSet(set) {
    const lastSets = await DB.getLastSetsForExercise(set.exerciseId);
    if (!lastSets.length) return 'A'; // First time = A

    const matchingSet = lastSets.find(s => s.setNumber === set.setNumber);
    if (!matchingSet) return 'A'; // Extra set = A

    const prevVolume = matchingSet.weight * matchingSet.reps;
    const curVolume = set.weight * set.reps;

    if (prevVolume === 0) return 'A';
    const pct = (curVolume / prevVolume) * 100;
    return Utils.gradeFromPercent(pct);
  },

  // Update the grade for an exercise (average of set grades)
  async updateExerciseGrade(exerciseId) {
    const exerciseSets = this.currentSets.filter(s => s.exerciseId === exerciseId);
    if (!exerciseSets.length) return;

    const gradeValues = { 'A+': 4.3, 'A': 4.0, 'B+': 3.3, 'B': 3.0, 'C': 2.0, 'D': 1.0, 'F': 0 };
    const avg = exerciseSets.reduce((sum, s) => sum + (gradeValues[s.grade] || 0), 0) / exerciseSets.length;

    let grade;
    if (avg >= 4.15) grade = 'A+';
    else if (avg >= 3.5) grade = 'A';
    else if (avg >= 3.15) grade = 'B+';
    else if (avg >= 2.5) grade = 'B';
    else if (avg >= 1.5) grade = 'C';
    else if (avg >= 0.5) grade = 'D';
    else grade = 'F';

    if (this.activeSession) {
      this.activeSession.exerciseGrades[exerciseId] = grade;
      await DB.put('sessions', this.activeSession);
    }
  },

  // Calculate overall session grade
  async calculateSessionGrade(sessionId) {
    const sets = await DB.getSessionSets(sessionId);
    if (!sets.length) return 'N/A';

    const gradeValues = { 'A+': 4.3, 'A': 4.0, 'B+': 3.3, 'B': 3.0, 'C': 2.0, 'D': 1.0, 'F': 0 };
    const validSets = sets.filter(s => s.grade && gradeValues[s.grade] !== undefined);
    if (!validSets.length) return 'A';

    const avg = validSets.reduce((sum, s) => sum + gradeValues[s.grade], 0) / validSets.length;

    if (avg >= 4.15) return 'A+';
    if (avg >= 3.5) return 'A';
    if (avg >= 3.15) return 'B+';
    if (avg >= 2.5) return 'B';
    if (avg >= 1.5) return 'C';
    if (avg >= 0.5) return 'D';
    return 'F';
  },

  // Check for personal records (only for weight_reps exercises)
  async checkPRs(sets) {
    const exerciseMap = {};
    for (const set of sets) {
      // Only check PRs for weight-based exercises
      const exDef = ExerciseLib.getExerciseById(set.exerciseId);
      if (exDef && exDef.trackingType !== 'weight_reps') continue;

      if (!exerciseMap[set.exerciseId]) exerciseMap[set.exerciseId] = [];
      exerciseMap[set.exerciseId].push(set);
    }

    const newPRs = [];
    for (const [exId, exSets] of Object.entries(exerciseMap)) {
      const maxWeight = Math.max(...exSets.map(s => s.weight));
      const maxReps = Math.max(...exSets.filter(s => s.weight === maxWeight).map(s => s.reps));

      if (maxWeight <= 0) continue; // Skip if no weight (bodyweight exercises)

      const existingPRs = await DB.getExercisePRs(exId);
      const currentPR = existingPRs.sort((a, b) => b.weight - a.weight || b.reps - a.reps)[0];

      if (!currentPR || maxWeight > currentPR.weight || (maxWeight === currentPR.weight && maxReps > currentPR.reps)) {
        const pr = {
          id: Utils.uid(),
          exerciseId: exId,
          weight: maxWeight,
          reps: maxReps,
          estimatedOneRM: OneRM.calculate(maxWeight, maxReps).average,
          date: Utils.dateStr(),
          createdAt: new Date().toISOString()
        };
        await DB.put('personalRecords', pr);
        newPRs.push(pr);
      }
    }

    if (newPRs.length > 0) {
      Utils.haptic('heavy');
    }
    return newPRs;
  },

  // Get comparison data for an exercise (vs last session)
  async getExerciseComparison(exerciseId) {
    const lastSets = await DB.getLastSetsForExercise(exerciseId);
    if (!lastSets.length) return null;

    const lastMaxWeight = Math.max(...lastSets.map(s => s.weight));
    const lastMaxReps = Math.max(...lastSets.filter(s => s.weight === lastMaxWeight).map(s => s.reps));
    const lastVolume = Utils.totalVolume(lastSets);
    const lastSetCount = lastSets.length;

    return {
      lastSets,
      lastMaxWeight,
      lastMaxReps,
      lastVolume,
      lastSetCount,
      suggestedWeight: lastMaxWeight,
      suggestedReps: lastMaxReps
    };
  },

  // Rest Timer
  startRestTimer(seconds) {
    this.stopRestTimer();
    this.restTimeRemaining = seconds;

    this.restTimerInterval = setInterval(() => {
      this.restTimeRemaining--;

      // Haptic warnings
      if (this.restTimeRemaining === 10) Utils.haptic('light');
      if (this.restTimeRemaining === 5) Utils.haptic('medium');
      if (this.restTimeRemaining <= 0) {
        this.stopRestTimer();
        Utils.haptic('heavy');
        Utils.toast('Rest complete! Next set!', 'success');
      }

      // Update UI
      const timerEl = document.getElementById('rest-timer-display');
      if (timerEl) {
        timerEl.textContent = Utils.formatDuration(Math.max(0, this.restTimeRemaining));
        const pct = (this.restTimeRemaining / seconds) * 100;
        const ring = document.getElementById('rest-timer-ring');
        if (ring) ring.style.setProperty('--progress', pct + '%');
      }
    }, 1000);
  },

  stopRestTimer() {
    if (this.restTimerInterval) {
      clearInterval(this.restTimerInterval);
      this.restTimerInterval = null;
    }
    this.restTimeRemaining = 0;
  },

  // Get today's workout summary
  async getTodaySummary() {
    const today = Utils.dateStr();
    const sessions = await DB.getAll('sessions');
    const todaySession = sessions.find(s => s.date === today);
    if (!todaySession) return null;

    const sets = await DB.getSessionSets(todaySession.id);
    const exercises = await DB.getAll('exercises');
    const exMap = {};
    for (const ex of exercises) exMap[ex.id] = ex;

    const exerciseSummary = {};
    for (const set of sets) {
      if (!exerciseSummary[set.exerciseId]) {
        exerciseSummary[set.exerciseId] = {
          exercise: exMap[set.exerciseId],
          sets: [],
          totalVolume: 0,
          maxWeight: 0,
          maxReps: 0,
          grade: todaySession.exerciseGrades?.[set.exerciseId] || 'N/A'
        };
      }
      exerciseSummary[set.exerciseId].sets.push(set);
      exerciseSummary[set.exerciseId].totalVolume += set.weight * set.reps;
      exerciseSummary[set.exerciseId].maxWeight = Math.max(exerciseSummary[set.exerciseId].maxWeight, set.weight);
      exerciseSummary[set.exerciseId].maxReps = Math.max(exerciseSummary[set.exerciseId].maxReps, set.reps);
    }

    return {
      session: todaySession,
      sets,
      exerciseSummary,
      totalVolume: Utils.totalVolume(sets),
      exerciseCount: Object.keys(exerciseSummary).length,
      setCount: sets.length,
      duration: todaySession.duration,
      grade: todaySession.grade
    };
  }
};

window.Workout = Workout;
