// IronPulse v3 - Routine Management

const Routines = {
  // Pre-built program templates
  templates: {
    'stronglifts-5x5': {
      id: 'stronglifts-5x5',
      name: 'StrongLifts 5x5',
      type: '5x5',
      description: 'Classic 5x5 strength program. 3 days/week alternating A/B workouts.',
      days: [
        { name: 'Workout A', dayOfWeek: [1, 3, 5], exercises: [
          { exerciseId: 'squat', targetSets: 5, targetReps: 5 },
          { exerciseId: 'bench-press', targetSets: 5, targetReps: 5 },
          { exerciseId: 'barbell-rows', targetSets: 5, targetReps: 5 }
        ]},
        { name: 'Workout B', dayOfWeek: [1, 3, 5], exercises: [
          { exerciseId: 'squat', targetSets: 5, targetReps: 5 },
          { exerciseId: 'shoulder-press', targetSets: 5, targetReps: 5 },
          { exerciseId: 'deadlift', targetSets: 1, targetReps: 5 }
        ]}
      ],
      progressionType: 'linear',
      progressionAmount: 5
    },

    'ppl': {
      id: 'ppl',
      name: 'Push / Pull / Legs',
      type: 'ppl',
      description: '6-day split targeting push, pull, and leg movements.',
      days: [
        { name: 'Push', dayOfWeek: [1, 4], exercises: [
          { exerciseId: 'bench-press', targetSets: 4, targetReps: 8 },
          { exerciseId: 'shoulder-press', targetSets: 3, targetReps: 10 },
          { exerciseId: 'incline-press', targetSets: 3, targetReps: 10 },
          { exerciseId: 'lateral-raises', targetSets: 3, targetReps: 15 },
          { exerciseId: 'tricep-pushdown', targetSets: 3, targetReps: 12 },
          { exerciseId: 'overhead-ext', targetSets: 3, targetReps: 12 }
        ]},
        { name: 'Pull', dayOfWeek: [2, 5], exercises: [
          { exerciseId: 'barbell-rows', targetSets: 4, targetReps: 8 },
          { exerciseId: 'pullups', targetSets: 3, targetReps: 8 },
          { exerciseId: 'lat-pulldown', targetSets: 3, targetReps: 10 },
          { exerciseId: 'face-pulls', targetSets: 3, targetReps: 15 },
          { exerciseId: 'barbell-curls', targetSets: 3, targetReps: 10 },
          { exerciseId: 'hammer-curls', targetSets: 3, targetReps: 12 }
        ]},
        { name: 'Legs', dayOfWeek: [3, 6], exercises: [
          { exerciseId: 'squat', targetSets: 4, targetReps: 8 },
          { exerciseId: 'romanian-deadlift', targetSets: 3, targetReps: 10 },
          { exerciseId: 'leg-press', targetSets: 3, targetReps: 12 },
          { exerciseId: 'leg-curl', targetSets: 3, targetReps: 12 },
          { exerciseId: 'leg-extension', targetSets: 3, targetReps: 12 },
          { exerciseId: 'calf-raises', targetSets: 4, targetReps: 15 }
        ]}
      ],
      progressionType: 'linear',
      progressionAmount: 5
    },

    'upper-lower': {
      id: 'upper-lower',
      name: 'Upper / Lower Split',
      type: 'upper-lower',
      description: '4-day split alternating upper and lower body.',
      days: [
        { name: 'Upper A (Strength)', dayOfWeek: [1, 4], exercises: [
          { exerciseId: 'bench-press', targetSets: 4, targetReps: 6 },
          { exerciseId: 'barbell-rows', targetSets: 4, targetReps: 6 },
          { exerciseId: 'shoulder-press', targetSets: 3, targetReps: 8 },
          { exerciseId: 'pullups', targetSets: 3, targetReps: 8 },
          { exerciseId: 'barbell-curls', targetSets: 2, targetReps: 10 },
          { exerciseId: 'tricep-pushdown', targetSets: 2, targetReps: 10 }
        ]},
        { name: 'Lower A (Strength)', dayOfWeek: [2, 5], exercises: [
          { exerciseId: 'squat', targetSets: 4, targetReps: 6 },
          { exerciseId: 'romanian-deadlift', targetSets: 3, targetReps: 8 },
          { exerciseId: 'leg-press', targetSets: 3, targetReps: 10 },
          { exerciseId: 'leg-curl', targetSets: 3, targetReps: 10 },
          { exerciseId: 'calf-raises', targetSets: 3, targetReps: 12 },
          { exerciseId: 'planks', targetSets: 3, targetReps: 60 }
        ]},
        { name: 'Upper B (Hypertrophy)', dayOfWeek: [1, 4], exercises: [
          { exerciseId: 'db-bench', targetSets: 4, targetReps: 10 },
          { exerciseId: 'db-rows', targetSets: 4, targetReps: 10 },
          { exerciseId: 'arnold-press', targetSets: 3, targetReps: 12 },
          { exerciseId: 'lat-pulldown', targetSets: 3, targetReps: 12 },
          { exerciseId: 'hammer-curls', targetSets: 3, targetReps: 12 },
          { exerciseId: 'skull-crushers', targetSets: 3, targetReps: 12 }
        ]},
        { name: 'Lower B (Hypertrophy)', dayOfWeek: [2, 5], exercises: [
          { exerciseId: 'leg-press', targetSets: 4, targetReps: 12 },
          { exerciseId: 'lunges', targetSets: 3, targetReps: 12 },
          { exerciseId: 'leg-extension', targetSets: 3, targetReps: 15 },
          { exerciseId: 'leg-curl', targetSets: 3, targetReps: 15 },
          { exerciseId: 'hip-thrust', targetSets: 3, targetReps: 12 },
          { exerciseId: 'calf-raises', targetSets: 4, targetReps: 15 }
        ]}
      ],
      progressionType: 'linear',
      progressionAmount: 5
    },

    'bro-split': {
      id: 'bro-split',
      name: 'Bro Split',
      type: 'bro-split',
      description: '5-day bodypart split. One muscle group per day.',
      days: [
        { name: 'Chest Day', dayOfWeek: [1], exercises: [
          { exerciseId: 'bench-press', targetSets: 4, targetReps: 8 },
          { exerciseId: 'incline-press', targetSets: 4, targetReps: 10 },
          { exerciseId: 'db-bench', targetSets: 3, targetReps: 10 },
          { exerciseId: 'chest-fly', targetSets: 3, targetReps: 12 },
          { exerciseId: 'cable-crossover', targetSets: 3, targetReps: 15 }
        ]},
        { name: 'Back Day', dayOfWeek: [2], exercises: [
          { exerciseId: 'deadlift', targetSets: 4, targetReps: 6 },
          { exerciseId: 'barbell-rows', targetSets: 4, targetReps: 8 },
          { exerciseId: 'pullups', targetSets: 3, targetReps: 8 },
          { exerciseId: 'lat-pulldown', targetSets: 3, targetReps: 10 },
          { exerciseId: 'seated-cable-row', targetSets: 3, targetReps: 12 }
        ]},
        { name: 'Shoulders Day', dayOfWeek: [3], exercises: [
          { exerciseId: 'shoulder-press', targetSets: 4, targetReps: 8 },
          { exerciseId: 'lateral-raises', targetSets: 4, targetReps: 15 },
          { exerciseId: 'face-pulls', targetSets: 3, targetReps: 15 },
          { exerciseId: 'rear-delt-fly', targetSets: 3, targetReps: 15 },
          { exerciseId: 'upright-rows', targetSets: 3, targetReps: 10 }
        ]},
        { name: 'Legs Day', dayOfWeek: [4], exercises: [
          { exerciseId: 'squat', targetSets: 4, targetReps: 8 },
          { exerciseId: 'leg-press', targetSets: 4, targetReps: 10 },
          { exerciseId: 'romanian-deadlift', targetSets: 3, targetReps: 10 },
          { exerciseId: 'leg-extension', targetSets: 3, targetReps: 12 },
          { exerciseId: 'leg-curl', targetSets: 3, targetReps: 12 },
          { exerciseId: 'calf-raises', targetSets: 4, targetReps: 15 }
        ]},
        { name: 'Arms Day', dayOfWeek: [5], exercises: [
          { exerciseId: 'barbell-curls', targetSets: 3, targetReps: 10 },
          { exerciseId: 'skull-crushers', targetSets: 3, targetReps: 10 },
          { exerciseId: 'hammer-curls', targetSets: 3, targetReps: 12 },
          { exerciseId: 'tricep-pushdown', targetSets: 3, targetReps: 12 },
          { exerciseId: 'preacher-curls', targetSets: 3, targetReps: 12 },
          { exerciseId: 'overhead-ext', targetSets: 3, targetReps: 12 }
        ]}
      ],
      progressionType: 'linear',
      progressionAmount: 5
    },

    'full-body': {
      id: 'full-body',
      name: 'Full Body 3x/Week',
      type: 'full-body',
      description: 'Hit every major muscle group 3 times per week. Great for beginners.',
      days: [
        { name: 'Full Body A', dayOfWeek: [1, 3, 5], exercises: [
          { exerciseId: 'squat', targetSets: 3, targetReps: 8 },
          { exerciseId: 'bench-press', targetSets: 3, targetReps: 8 },
          { exerciseId: 'barbell-rows', targetSets: 3, targetReps: 8 },
          { exerciseId: 'shoulder-press', targetSets: 2, targetReps: 10 },
          { exerciseId: 'barbell-curls', targetSets: 2, targetReps: 12 },
          { exerciseId: 'tricep-pushdown', targetSets: 2, targetReps: 12 },
          { exerciseId: 'planks', targetSets: 2, targetReps: 60 }
        ]},
        { name: 'Full Body B', dayOfWeek: [1, 3, 5], exercises: [
          { exerciseId: 'deadlift', targetSets: 3, targetReps: 6 },
          { exerciseId: 'db-bench', targetSets: 3, targetReps: 10 },
          { exerciseId: 'pullups', targetSets: 3, targetReps: 8 },
          { exerciseId: 'lunges', targetSets: 3, targetReps: 10 },
          { exerciseId: 'lateral-raises', targetSets: 2, targetReps: 15 },
          { exerciseId: 'hammer-curls', targetSets: 2, targetReps: 12 },
          { exerciseId: 'leg-raises', targetSets: 2, targetReps: 15 }
        ]}
      ],
      progressionType: 'linear',
      progressionAmount: 5
    }
  },

  // Seed template routines to DB
  async seedTemplates() {
    const existing = await DB.getAll('routines');
    if (existing.some(r => !r.isCustom)) return;

    for (const [key, template] of Object.entries(this.templates)) {
      await DB.put('routines', {
        ...template,
        isCustom: false,
        usageCount: 0,
        lastUsed: null,
        createdAt: new Date().toISOString()
      });
    }
  },

  // Get all routines
  async getAll() {
    return DB.getAll('routines');
  },

  // Get a specific routine
  async get(id) {
    return DB.get('routines', id);
  },

  // Create custom routine
  async create(routine) {
    const r = {
      id: Utils.uid(),
      ...routine,
      isCustom: true,
      usageCount: 0,
      lastUsed: null,
      createdAt: new Date().toISOString()
    };
    await DB.put('routines', r);
    return r;
  },

  // Update routine
  async update(id, updates) {
    const routine = await DB.get('routines', id);
    if (!routine) return null;
    Object.assign(routine, updates);
    await DB.put('routines', routine);
    return routine;
  },

  // Delete routine
  async remove(id) {
    await DB.delete('routines', id);
  },

  // Get today's workout based on active routine
  async getTodaysWorkout() {
    const profile = await DB.getProfile();
    if (!profile.currentRoutineId) return null;

    const routine = await DB.get('routines', profile.currentRoutineId);
    if (!routine) return null;

    const dayIndex = profile.currentRoutineDay || 0;
    const todayWorkout = routine.days[dayIndex % routine.days.length];

    // Enrich exercises with full data
    const allExercises = await ExerciseLib.getAll();
    const exMap = {};
    for (const ex of allExercises) exMap[ex.id] = ex;

    const enrichedExercises = await Promise.all(todayWorkout.exercises.map(async (e) => {
      const comparison = await Workout.getExerciseComparison(e.exerciseId);
      return {
        ...e,
        exercise: exMap[e.exerciseId],
        comparison,
        alternatives: ExerciseLib.getAlternatives(e.exerciseId)
      };
    }));

    return {
      routine,
      dayName: todayWorkout.name,
      dayIndex,
      exercises: enrichedExercises
    };
  },

  // Advance to next day in routine
  async advanceDay() {
    const profile = await DB.getProfile();
    if (!profile.currentRoutineId) return;

    const routine = await DB.get('routines', profile.currentRoutineId);
    if (!routine) return;

    profile.currentRoutineDay = ((profile.currentRoutineDay || 0) + 1) % routine.days.length;
    await DB.saveProfile(profile);
  },

  // Swap an exercise in today's workout
  async swapExercise(dayIndex, exerciseIndex, newExerciseId) {
    const profile = await DB.getProfile();
    if (!profile.currentRoutineId) return;

    const routine = await DB.get('routines', profile.currentRoutineId);
    if (!routine || !routine.days[dayIndex]) return;

    const oldExercise = routine.days[dayIndex].exercises[exerciseIndex];
    routine.days[dayIndex].exercises[exerciseIndex] = {
      ...oldExercise,
      exerciseId: newExerciseId
    };

    await DB.put('routines', routine);
    return routine;
  },

  // Reorder exercises in a day
  async reorderExercises(dayIndex, newOrder) {
    const profile = await DB.getProfile();
    if (!profile.currentRoutineId) return;

    const routine = await DB.get('routines', profile.currentRoutineId);
    if (!routine || !routine.days[dayIndex]) return;

    const day = routine.days[dayIndex];
    const reordered = newOrder.map(i => day.exercises[i]);
    routine.days[dayIndex].exercises = reordered;

    await DB.put('routines', routine);
    return routine;
  },

  // Quick switch: Change today's focus
  async switchDay(newDayIndex) {
    const profile = await DB.getProfile();
    profile.currentRoutineDay = newDayIndex;
    await DB.saveProfile(profile);
  },

  // Add exercise to a routine day
  async addExerciseToDay(dayIndex, exercise) {
    const profile = await DB.getProfile();
    if (!profile.currentRoutineId) return;

    const routine = await DB.get('routines', profile.currentRoutineId);
    if (!routine || !routine.days[dayIndex]) return;

    routine.days[dayIndex].exercises.push(exercise);
    await DB.put('routines', routine);
    return routine;
  },

  // Remove exercise from a routine day
  async removeExerciseFromDay(dayIndex, exerciseIndex) {
    const profile = await DB.getProfile();
    if (!profile.currentRoutineId) return;

    const routine = await DB.get('routines', profile.currentRoutineId);
    if (!routine || !routine.days[dayIndex]) return;

    routine.days[dayIndex].exercises.splice(exerciseIndex, 1);
    await DB.put('routines', routine);
    return routine;
  },

  // Reshuffle exercises in a day randomly
  async reshuffleDay(dayIndex) {
    const profile = await DB.getProfile();
    if (!profile.currentRoutineId) return;

    const routine = await DB.get('routines', profile.currentRoutineId);
    if (!routine || !routine.days[dayIndex]) return;

    const exercises = routine.days[dayIndex].exercises;
    for (let i = exercises.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [exercises[i], exercises[j]] = [exercises[j], exercises[i]];
    }

    await DB.put('routines', routine);
    Utils.toast('Exercises reshuffled!', 'info');
    return routine;
  },

  // Set active routine
  async setActive(routineId) {
    const profile = await DB.getProfile();
    profile.currentRoutineId = routineId;
    profile.currentRoutineDay = 0;
    await DB.saveProfile(profile);

    // Update usage
    const routine = await DB.get('routines', routineId);
    if (routine) {
      routine.usageCount = (routine.usageCount || 0) + 1;
      routine.lastUsed = new Date().toISOString();
      await DB.put('routines', routine);
    }
  }
};

window.Routines = Routines;
