// IronPulse v3.6 - Exercise Library with Tracking Types & Swimming
// Tracking types:
// - 'weight_reps': Standard weight x reps (bench press, squat)
// - 'bodyweight_reps': No weight, just reps (crunches, pushups)
// - 'bodyweight_time': Hold for time in seconds (planks)
// - 'time_distance': Time and optional distance (treadmill, rowing)
// - 'time_only': Just time (stretching, yoga)
// - 'weight_time': Weight and time (farmer's walk)
// - 'reps_only': Just count reps (box jumps)

const ExerciseLib = {
  // Current exercise library version - increment when exercises change
  LIBRARY_VERSION: 6,

  categories: [
    { id: 'chest', name: 'Chest', icon: '🏋', color: '#ef4444' },
    { id: 'back', name: 'Back', icon: '💪', color: '#f97316' },
    { id: 'shoulders', name: 'Shoulders', icon: '🔝', color: '#f59e0b' },
    { id: 'legs', name: 'Legs', icon: '🦵', color: '#84cc16' },
    { id: 'biceps', name: 'Biceps', icon: '💪', color: '#10b981' },
    { id: 'triceps', name: 'Triceps', icon: '🤜', color: '#14b8a6' },
    { id: 'core', name: 'Core', icon: '🎯', color: '#06b6d4' },
    { id: 'cardio', name: 'Cardio', icon: '❤️', color: '#3b82f6' },
    { id: 'flexibility', name: 'Flexibility', icon: '🧘', color: '#8b5cf6' },
    { id: 'functional', name: 'Functional', icon: '⚡', color: '#a855f7' }
  ],

  // Tracking type configs - how to display inputs and calculate volume
  trackingTypes: {
    'weight_reps': {
      label: 'Weight × Reps',
      inputs: ['weight', 'reps'],
      volumeCalc: (w, r) => w * r,
      volumeUnit: 'lbs'
    },
    'bodyweight_reps': {
      label: 'Reps (Bodyweight)',
      inputs: ['reps'],
      volumeCalc: (w, r, bodyweight = 160) => bodyweight * r * 0.65, // ~65% body engaged
      volumeUnit: 'lbs'
    },
    'bodyweight_time': {
      label: 'Hold Time (seconds)',
      inputs: ['time'],
      volumeCalc: (w, r, bodyweight = 160) => bodyweight * (r / 60) * 0.5, // time in seconds, ~50% engaged per minute
      volumeUnit: 'lbs',
      inputLabel: 'seconds'
    },
    'time_distance': {
      label: 'Time & Distance',
      inputs: ['time', 'distance'],
      // Cardio MET values * weight * time = calories, convert to "equivalent lbs moved"
      // Average: 8 METs, 160lb person, 30 min = 8*160*0.5 = 640 cal ≈ 640 "effort units"
      volumeCalc: (time, distance, bodyweight = 160, mets = 8) => {
        const hours = time / 3600;
        return Math.round(mets * bodyweight * hours * 10); // scaled effort
      },
      volumeUnit: 'effort'
    },
    'time_only': {
      label: 'Time (minutes)',
      inputs: ['time'],
      volumeCalc: (w, time, bodyweight = 160) => {
        const mins = time / 60;
        return Math.round(bodyweight * mins * 0.3); // Light activity ~30% engagement per min
      },
      volumeUnit: 'effort'
    },
    'weight_time': {
      label: 'Weight × Time',
      inputs: ['weight', 'time'],
      volumeCalc: (weight, time) => weight * (time / 30), // weight * 30-sec intervals
      volumeUnit: 'lbs'
    },
    'reps_only': {
      label: 'Reps Only',
      inputs: ['reps'],
      volumeCalc: (w, reps, bodyweight = 160) => bodyweight * reps * 0.5, // explosive movements
      volumeUnit: 'lbs'
    }
  },

  defaultExercises: [
    // Chest - all weight_reps
    { id: 'bench-press', name: 'Bench Press', category: 'chest', trackingType: 'weight_reps', muscleGroups: ['chest', 'triceps', 'shoulders'], equipment: ['barbell', 'bench'], difficulty: 'intermediate' },
    { id: 'db-bench', name: 'Dumbbell Press', category: 'chest', trackingType: 'weight_reps', muscleGroups: ['chest', 'triceps', 'shoulders'], equipment: ['dumbbells', 'bench'], difficulty: 'beginner' },
    { id: 'pushups', name: 'Push-ups', category: 'chest', trackingType: 'bodyweight_reps', muscleGroups: ['chest', 'triceps', 'shoulders'], equipment: ['bodyweight'], difficulty: 'beginner' },
    { id: 'incline-press', name: 'Incline Press', category: 'chest', trackingType: 'weight_reps', muscleGroups: ['chest', 'shoulders'], equipment: ['barbell', 'incline bench'], difficulty: 'intermediate' },
    { id: 'chest-fly', name: 'Chest Fly', category: 'chest', trackingType: 'weight_reps', muscleGroups: ['chest'], equipment: ['dumbbells', 'bench'], difficulty: 'beginner' },
    { id: 'cable-crossover', name: 'Cable Crossover', category: 'chest', trackingType: 'weight_reps', muscleGroups: ['chest'], equipment: ['cable machine'], difficulty: 'intermediate' },
    { id: 'decline-press', name: 'Decline Press', category: 'chest', trackingType: 'weight_reps', muscleGroups: ['chest', 'triceps'], equipment: ['barbell', 'decline bench'], difficulty: 'intermediate' },

    // Back
    { id: 'deadlift', name: 'Deadlift', category: 'back', trackingType: 'weight_reps', muscleGroups: ['back', 'legs', 'core'], equipment: ['barbell'], difficulty: 'advanced' },
    { id: 'pullups', name: 'Pull-ups', category: 'back', trackingType: 'bodyweight_reps', muscleGroups: ['back', 'biceps'], equipment: ['pull-up bar'], difficulty: 'intermediate' },
    { id: 'barbell-rows', name: 'Barbell Rows', category: 'back', trackingType: 'weight_reps', muscleGroups: ['back', 'biceps'], equipment: ['barbell'], difficulty: 'intermediate' },
    { id: 'lat-pulldown', name: 'Lat Pulldown', category: 'back', trackingType: 'weight_reps', muscleGroups: ['back', 'biceps'], equipment: ['cable machine'], difficulty: 'beginner' },
    { id: 'db-rows', name: 'Dumbbell Rows', category: 'back', trackingType: 'weight_reps', muscleGroups: ['back', 'biceps'], equipment: ['dumbbells'], difficulty: 'beginner' },
    { id: 'seated-cable-row', name: 'Seated Cable Row', category: 'back', trackingType: 'weight_reps', muscleGroups: ['back', 'biceps'], equipment: ['cable machine'], difficulty: 'beginner' },
    { id: 't-bar-row', name: 'T-Bar Row', category: 'back', trackingType: 'weight_reps', muscleGroups: ['back'], equipment: ['barbell'], difficulty: 'intermediate' },

    // Shoulders
    { id: 'shoulder-press', name: 'Shoulder Press', category: 'shoulders', trackingType: 'weight_reps', muscleGroups: ['shoulders', 'triceps'], equipment: ['barbell', 'bench'], difficulty: 'intermediate' },
    { id: 'lateral-raises', name: 'Lateral Raises', category: 'shoulders', trackingType: 'weight_reps', muscleGroups: ['shoulders'], equipment: ['dumbbells'], difficulty: 'beginner' },
    { id: 'upright-rows', name: 'Upright Rows', category: 'shoulders', trackingType: 'weight_reps', muscleGroups: ['shoulders', 'traps'], equipment: ['barbell'], difficulty: 'intermediate' },
    { id: 'face-pulls', name: 'Face Pulls', category: 'shoulders', trackingType: 'weight_reps', muscleGroups: ['shoulders', 'back'], equipment: ['cable machine'], difficulty: 'beginner' },
    { id: 'rear-delt-fly', name: 'Rear Delt Fly', category: 'shoulders', trackingType: 'weight_reps', muscleGroups: ['shoulders'], equipment: ['dumbbells'], difficulty: 'beginner' },
    { id: 'arnold-press', name: 'Arnold Press', category: 'shoulders', trackingType: 'weight_reps', muscleGroups: ['shoulders'], equipment: ['dumbbells'], difficulty: 'intermediate' },

    // Legs
    { id: 'squat', name: 'Squat', category: 'legs', trackingType: 'weight_reps', muscleGroups: ['quadriceps', 'glutes', 'core'], equipment: ['barbell', 'rack'], difficulty: 'intermediate' },
    { id: 'leg-press', name: 'Leg Press', category: 'legs', trackingType: 'weight_reps', muscleGroups: ['quadriceps', 'glutes'], equipment: ['leg press machine'], difficulty: 'beginner' },
    { id: 'lunges', name: 'Lunges', category: 'legs', trackingType: 'weight_reps', muscleGroups: ['quadriceps', 'glutes'], equipment: ['dumbbells'], difficulty: 'beginner' },
    { id: 'leg-curl', name: 'Leg Curl', category: 'legs', trackingType: 'weight_reps', muscleGroups: ['hamstrings'], equipment: ['machine'], difficulty: 'beginner' },
    { id: 'leg-extension', name: 'Leg Extension', category: 'legs', trackingType: 'weight_reps', muscleGroups: ['quadriceps'], equipment: ['machine'], difficulty: 'beginner' },
    { id: 'calf-raises', name: 'Calf Raises', category: 'legs', trackingType: 'weight_reps', muscleGroups: ['calves'], equipment: ['machine'], difficulty: 'beginner' },
    { id: 'romanian-deadlift', name: 'Romanian Deadlift', category: 'legs', trackingType: 'weight_reps', muscleGroups: ['hamstrings', 'glutes'], equipment: ['barbell'], difficulty: 'intermediate' },
    { id: 'hip-thrust', name: 'Hip Thrust', category: 'legs', trackingType: 'weight_reps', muscleGroups: ['glutes', 'hamstrings'], equipment: ['barbell', 'bench'], difficulty: 'intermediate' },
    { id: 'bodyweight-squats', name: 'Bodyweight Squats', category: 'legs', trackingType: 'bodyweight_reps', muscleGroups: ['quadriceps', 'glutes'], equipment: ['bodyweight'], difficulty: 'beginner' },

    // Biceps
    { id: 'barbell-curls', name: 'Barbell Curls', category: 'biceps', trackingType: 'weight_reps', muscleGroups: ['biceps'], equipment: ['barbell'], difficulty: 'beginner' },
    { id: 'db-curls', name: 'Dumbbell Curls', category: 'biceps', trackingType: 'weight_reps', muscleGroups: ['biceps'], equipment: ['dumbbells'], difficulty: 'beginner' },
    { id: 'cable-curls', name: 'Cable Curls', category: 'biceps', trackingType: 'weight_reps', muscleGroups: ['biceps'], equipment: ['cable machine'], difficulty: 'beginner' },
    { id: 'hammer-curls', name: 'Hammer Curls', category: 'biceps', trackingType: 'weight_reps', muscleGroups: ['biceps', 'forearms'], equipment: ['dumbbells'], difficulty: 'beginner' },
    { id: 'preacher-curls', name: 'Preacher Curls', category: 'biceps', trackingType: 'weight_reps', muscleGroups: ['biceps'], equipment: ['barbell', 'preacher bench'], difficulty: 'beginner' },
    { id: 'incline-db-curls', name: 'Incline DB Curls', category: 'biceps', trackingType: 'weight_reps', muscleGroups: ['biceps'], equipment: ['dumbbells', 'incline bench'], difficulty: 'intermediate' },

    // Triceps
    { id: 'tricep-dips', name: 'Tricep Dips', category: 'triceps', trackingType: 'bodyweight_reps', muscleGroups: ['triceps', 'chest'], equipment: ['dip bar'], difficulty: 'intermediate' },
    { id: 'tricep-pushdown', name: 'Tricep Pushdown', category: 'triceps', trackingType: 'weight_reps', muscleGroups: ['triceps'], equipment: ['cable machine'], difficulty: 'beginner' },
    { id: 'skull-crushers', name: 'Skull Crushers', category: 'triceps', trackingType: 'weight_reps', muscleGroups: ['triceps'], equipment: ['barbell', 'bench'], difficulty: 'intermediate' },
    { id: 'overhead-ext', name: 'Overhead Extension', category: 'triceps', trackingType: 'weight_reps', muscleGroups: ['triceps'], equipment: ['dumbbell'], difficulty: 'beginner' },
    { id: 'close-grip-bench', name: 'Close Grip Bench', category: 'triceps', trackingType: 'weight_reps', muscleGroups: ['triceps', 'chest'], equipment: ['barbell', 'bench'], difficulty: 'intermediate' },

    // Core - various tracking types
    { id: 'planks', name: 'Planks', category: 'core', trackingType: 'bodyweight_time', muscleGroups: ['core', 'shoulders'], equipment: ['bodyweight'], difficulty: 'beginner', defaultTarget: 60 },
    { id: 'crunches', name: 'Crunches', category: 'core', trackingType: 'bodyweight_reps', muscleGroups: ['core'], equipment: ['bodyweight'], difficulty: 'beginner' },
    { id: 'leg-raises', name: 'Leg Raises', category: 'core', trackingType: 'bodyweight_reps', muscleGroups: ['core', 'hip flexors'], equipment: ['bodyweight'], difficulty: 'intermediate' },
    { id: 'russian-twists', name: 'Russian Twists', category: 'core', trackingType: 'bodyweight_reps', muscleGroups: ['core', 'obliques'], equipment: ['bodyweight'], difficulty: 'beginner' },
    { id: 'weighted-russian-twists', name: 'Weighted Russian Twists', category: 'core', trackingType: 'weight_reps', muscleGroups: ['core', 'obliques'], equipment: ['dumbbell'], difficulty: 'intermediate' },
    { id: 'cable-woodchops', name: 'Cable Woodchops', category: 'core', trackingType: 'weight_reps', muscleGroups: ['core', 'obliques'], equipment: ['cable machine'], difficulty: 'intermediate' },
    { id: 'ab-rollout', name: 'Ab Rollout', category: 'core', trackingType: 'bodyweight_reps', muscleGroups: ['core'], equipment: ['ab wheel'], difficulty: 'intermediate' },
    { id: 'hanging-leg-raises', name: 'Hanging Leg Raises', category: 'core', trackingType: 'bodyweight_reps', muscleGroups: ['core', 'hip flexors'], equipment: ['pull-up bar'], difficulty: 'advanced' },
    { id: 'side-planks', name: 'Side Planks', category: 'core', trackingType: 'bodyweight_time', muscleGroups: ['core', 'obliques'], equipment: ['bodyweight'], difficulty: 'beginner', defaultTarget: 30 },
    { id: 'dead-bug', name: 'Dead Bug', category: 'core', trackingType: 'bodyweight_reps', muscleGroups: ['core'], equipment: ['bodyweight'], difficulty: 'beginner' },
    { id: 'mountain-climbers', name: 'Mountain Climbers', category: 'core', trackingType: 'bodyweight_reps', muscleGroups: ['core', 'cardio'], equipment: ['bodyweight'], difficulty: 'beginner' },

    // Cardio - time and distance based (MET values for volume calculation)
    { id: 'treadmill-run', name: 'Treadmill (Running)', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['legs', 'cardio'], equipment: ['treadmill'], difficulty: 'intermediate', mets: 9.8 },
    { id: 'treadmill-walk', name: 'Treadmill (Walking)', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['legs', 'cardio'], equipment: ['treadmill'], difficulty: 'beginner', mets: 3.5 },
    { id: 'treadmill-incline', name: 'Treadmill (Incline Walk)', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['legs', 'glutes', 'cardio'], equipment: ['treadmill'], difficulty: 'intermediate', mets: 6.0 },
    { id: 'rowing-machine', name: 'Rowing Machine', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['back', 'legs', 'cardio'], equipment: ['rowing machine'], difficulty: 'intermediate', mets: 7.0 },
    { id: 'cycling', name: 'Stationary Bike', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['legs', 'cardio'], equipment: ['bike'], difficulty: 'beginner', mets: 6.8 },
    { id: 'cycling-hiit', name: 'Bike (HIIT/Spin)', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['legs', 'cardio'], equipment: ['bike'], difficulty: 'advanced', mets: 9.0 },
    { id: 'stairmaster', name: 'Stairmaster', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['legs', 'glutes', 'cardio'], equipment: ['stairmaster'], difficulty: 'intermediate', mets: 9.0 },
    { id: 'elliptical', name: 'Elliptical', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['legs', 'cardio'], equipment: ['elliptical'], difficulty: 'beginner', mets: 5.0 },
    { id: 'jump-rope', name: 'Jump Rope', category: 'cardio', trackingType: 'time_only', muscleGroups: ['legs', 'cardio'], equipment: ['jump rope'], difficulty: 'intermediate', mets: 11.0 },
    { id: 'outdoor-run', name: 'Outdoor Running', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['legs', 'cardio'], equipment: ['none'], difficulty: 'intermediate', mets: 9.8 },

    // Swimming - time and distance based
    { id: 'swimming-freestyle', name: 'Swimming (Freestyle)', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['full body', 'cardio', 'shoulders', 'back'], equipment: ['pool'], difficulty: 'intermediate', mets: 8.0 },
    { id: 'swimming-breaststroke', name: 'Swimming (Breaststroke)', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['full body', 'cardio', 'chest', 'legs'], equipment: ['pool'], difficulty: 'intermediate', mets: 7.0 },
    { id: 'swimming-backstroke', name: 'Swimming (Backstroke)', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['full body', 'cardio', 'back', 'shoulders'], equipment: ['pool'], difficulty: 'intermediate', mets: 7.0 },
    { id: 'swimming-butterfly', name: 'Swimming (Butterfly)', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['full body', 'cardio', 'shoulders', 'core'], equipment: ['pool'], difficulty: 'advanced', mets: 11.0 },
    { id: 'swimming-laps', name: 'Swimming (General Laps)', category: 'cardio', trackingType: 'time_distance', muscleGroups: ['full body', 'cardio'], equipment: ['pool'], difficulty: 'beginner', mets: 6.0 },
    { id: 'water-aerobics', name: 'Water Aerobics', category: 'cardio', trackingType: 'time_only', muscleGroups: ['full body', 'cardio'], equipment: ['pool'], difficulty: 'beginner', mets: 4.0 },

    // Flexibility - time based
    { id: 'stretching', name: 'Stretching (General)', category: 'flexibility', trackingType: 'time_only', muscleGroups: ['full body'], equipment: ['bodyweight'], difficulty: 'beginner', mets: 2.3 },
    { id: 'dynamic-stretching', name: 'Dynamic Stretching', category: 'flexibility', trackingType: 'time_only', muscleGroups: ['full body'], equipment: ['bodyweight'], difficulty: 'beginner', mets: 3.0 },
    { id: 'yoga', name: 'Yoga', category: 'flexibility', trackingType: 'time_only', muscleGroups: ['full body'], equipment: ['yoga mat'], difficulty: 'beginner', mets: 3.0 },
    { id: 'yoga-power', name: 'Power Yoga', category: 'flexibility', trackingType: 'time_only', muscleGroups: ['full body', 'core'], equipment: ['yoga mat'], difficulty: 'intermediate', mets: 4.0 },
    { id: 'foam-rolling', name: 'Foam Rolling', category: 'flexibility', trackingType: 'time_only', muscleGroups: ['full body'], equipment: ['foam roller'], difficulty: 'beginner', mets: 2.0 },
    { id: 'hip-stretches', name: 'Hip Stretches', category: 'flexibility', trackingType: 'time_only', muscleGroups: ['hip flexors', 'glutes'], equipment: ['bodyweight'], difficulty: 'beginner', mets: 2.3 },
    { id: 'shoulder-stretches', name: 'Shoulder Stretches', category: 'flexibility', trackingType: 'time_only', muscleGroups: ['shoulders'], equipment: ['bodyweight'], difficulty: 'beginner', mets: 2.3 },

    // Functional - various tracking types
    { id: 'kettlebell-swings', name: 'Kettlebell Swings', category: 'functional', trackingType: 'weight_reps', muscleGroups: ['glutes', 'hamstrings', 'core'], equipment: ['kettlebell'], difficulty: 'intermediate' },
    { id: 'kettlebell-goblet-squat', name: 'Goblet Squat', category: 'functional', trackingType: 'weight_reps', muscleGroups: ['quadriceps', 'glutes', 'core'], equipment: ['kettlebell'], difficulty: 'beginner' },
    { id: 'battle-ropes', name: 'Battle Ropes', category: 'functional', trackingType: 'time_only', muscleGroups: ['shoulders', 'core', 'cardio'], equipment: ['battle ropes'], difficulty: 'intermediate', mets: 8.0 },
    { id: 'box-jumps', name: 'Box Jumps', category: 'functional', trackingType: 'reps_only', muscleGroups: ['legs', 'core'], equipment: ['plyo box'], difficulty: 'intermediate' },
    { id: 'burpees', name: 'Burpees', category: 'functional', trackingType: 'reps_only', muscleGroups: ['full body', 'cardio'], equipment: ['bodyweight'], difficulty: 'intermediate' },
    { id: 'farmers-walk', name: "Farmer's Walk", category: 'functional', trackingType: 'weight_time', muscleGroups: ['forearms', 'traps', 'core'], equipment: ['dumbbells'], difficulty: 'beginner' },
    { id: 'sled-push', name: 'Sled Push', category: 'functional', trackingType: 'weight_time', muscleGroups: ['legs', 'core'], equipment: ['sled'], difficulty: 'intermediate' },
    { id: 'sled-pull', name: 'Sled Pull', category: 'functional', trackingType: 'weight_time', muscleGroups: ['back', 'legs', 'core'], equipment: ['sled'], difficulty: 'intermediate' },
    { id: 'tire-flips', name: 'Tire Flips', category: 'functional', trackingType: 'reps_only', muscleGroups: ['full body'], equipment: ['tire'], difficulty: 'advanced' },
    { id: 'medicine-ball-slams', name: 'Medicine Ball Slams', category: 'functional', trackingType: 'weight_reps', muscleGroups: ['core', 'shoulders'], equipment: ['medicine ball'], difficulty: 'intermediate' },
    { id: 'wall-balls', name: 'Wall Balls', category: 'functional', trackingType: 'weight_reps', muscleGroups: ['legs', 'shoulders', 'core'], equipment: ['medicine ball'], difficulty: 'intermediate' },
    { id: 'thrusters', name: 'Thrusters', category: 'functional', trackingType: 'weight_reps', muscleGroups: ['legs', 'shoulders', 'core'], equipment: ['barbell'], difficulty: 'advanced' },
    { id: 'clean-and-press', name: 'Clean and Press', category: 'functional', trackingType: 'weight_reps', muscleGroups: ['full body'], equipment: ['barbell'], difficulty: 'advanced' }
  ],

  // Muscle group mapping for heat map and exercise swapping
  muscleGroupMap: {
    'chest': { display: 'Chest', primary: ['bench-press', 'db-bench', 'incline-press', 'decline-press', 'chest-fly', 'cable-crossover', 'pushups'] },
    'back': { display: 'Back', primary: ['deadlift', 'pullups', 'barbell-rows', 'lat-pulldown', 'db-rows', 'seated-cable-row', 't-bar-row', 'rowing-machine'] },
    'shoulders': { display: 'Shoulders', primary: ['shoulder-press', 'lateral-raises', 'upright-rows', 'face-pulls', 'rear-delt-fly', 'arnold-press'] },
    'quadriceps': { display: 'Quads', primary: ['squat', 'leg-press', 'lunges', 'leg-extension', 'bodyweight-squats'] },
    'hamstrings': { display: 'Hamstrings', primary: ['leg-curl', 'romanian-deadlift'] },
    'glutes': { display: 'Glutes', primary: ['hip-thrust', 'squat', 'lunges', 'stairmaster', 'kettlebell-swings'] },
    'biceps': { display: 'Biceps', primary: ['barbell-curls', 'db-curls', 'cable-curls', 'hammer-curls', 'preacher-curls', 'incline-db-curls'] },
    'triceps': { display: 'Triceps', primary: ['tricep-dips', 'tricep-pushdown', 'skull-crushers', 'overhead-ext', 'close-grip-bench'] },
    'core': { display: 'Core', primary: ['planks', 'crunches', 'leg-raises', 'russian-twists', 'cable-woodchops', 'ab-rollout', 'hanging-leg-raises', 'side-planks', 'dead-bug'] },
    'calves': { display: 'Calves', primary: ['calf-raises'] },
    'forearms': { display: 'Forearms', primary: ['hammer-curls', 'farmers-walk'] },
    'traps': { display: 'Traps', primary: ['upright-rows', 'farmers-walk'] },
    'cardio': { display: 'Cardio', primary: ['treadmill-run', 'treadmill-walk', 'cycling', 'stairmaster', 'rowing-machine', 'elliptical', 'jump-rope', 'swimming-freestyle', 'swimming-laps', 'water-aerobics'] },
    'running': { display: 'Run (miles)', primary: ['treadmill-run', 'outdoor-run'], isDistance: true },
    'swimming': { display: 'Swim', primary: ['swimming-freestyle', 'swimming-breaststroke', 'swimming-backstroke', 'swimming-butterfly', 'swimming-laps', 'water-aerobics'] },
    'full body': { display: 'Full Body', primary: ['burpees', 'thrusters', 'clean-and-press', 'tire-flips', 'swimming-freestyle', 'swimming-butterfly'] }
  },

  // Get tracking type config for an exercise
  getTrackingType(exerciseId) {
    const exercise = this.defaultExercises.find(e => e.id === exerciseId);
    const type = exercise?.trackingType || 'weight_reps';
    return this.trackingTypes[type];
  },

  // Get exercise by ID - check both defaultExercises and DB
  getExerciseById(exerciseId) {
    return this.defaultExercises.find(e => e.id === exerciseId);
  },

  // Calculate volume based on exercise type
  calculateVolume(exerciseId, value1, value2, bodyweight = 160) {
    const exercise = this.defaultExercises.find(e => e.id === exerciseId);
    if (!exercise) return value1 * (value2 || 1);

    const typeConfig = this.trackingTypes[exercise.trackingType];
    if (!typeConfig) return value1 * (value2 || 1);

    const mets = exercise.mets || 5;

    switch (exercise.trackingType) {
      case 'weight_reps':
        return value1 * value2;
      case 'bodyweight_reps':
        return bodyweight * value2 * 0.65;
      case 'bodyweight_time':
        return bodyweight * (value1 / 60) * 0.5;
      case 'time_distance':
        return Math.round(mets * bodyweight * (value1 / 3600) * 10);
      case 'time_only':
        return Math.round(mets * bodyweight * (value1 / 3600) * 10);
      case 'weight_time':
        return value1 * (value2 / 30);
      case 'reps_only':
        return bodyweight * value1 * 0.5;
      default:
        return value1 * (value2 || 1);
    }
  },

  // Get exercises that target similar muscle groups (for swapping)
  getAlternatives(exerciseId) {
    const exercise = this.defaultExercises.find(e => e.id === exerciseId);
    if (!exercise) return [];

    const primaryMuscle = exercise.muscleGroups[0];
    return this.defaultExercises.filter(e =>
      e.id !== exerciseId &&
      e.muscleGroups.includes(primaryMuscle)
    );
  },

  // Get category info
  getCategory(categoryId) {
    return this.categories.find(c => c.id === categoryId);
  },

  // Seed exercises to DB - checks version for updates
  async seed() {
    const count = await DB.count('exercises');
    const profile = await DB.getProfile();
    const savedVersion = profile.exerciseLibVersion || 0;

    // Reseed if DB is empty OR if library version has been updated
    if (count === 0 || savedVersion < this.LIBRARY_VERSION) {
      console.log(`Reseeding exercises: DB version ${savedVersion} -> Library version ${this.LIBRARY_VERSION}`);
      await this.reseed();

      // Save the new version
      profile.exerciseLibVersion = this.LIBRARY_VERSION;
      await DB.saveProfile(profile);
    }
  },

  // Force re-seed exercises (update existing DB with new exercises)
  async reseed() {
    const exercises = this.defaultExercises.map((e, i) => ({
      ...e,
      isCustom: false,
      isVisible: true,
      order: i,
      createdAt: new Date().toISOString()
    }));
    await DB.putAll('exercises', exercises);
    console.log(`Reseeded ${exercises.length} exercises to database`);
  },

  // Get all exercises (from DB, includes custom)
  async getAll() {
    const dbExercises = await DB.getAll('exercises');

    // Merge with defaultExercises to ensure all exercises are available
    // This handles the case where DB hasn't been reseeded yet
    const dbIds = new Set(dbExercises.map(e => e.id));
    const merged = [...dbExercises];

    for (const defaultEx of this.defaultExercises) {
      if (!dbIds.has(defaultEx.id)) {
        merged.push({
          ...defaultEx,
          isCustom: false,
          isVisible: true,
          order: merged.length,
          createdAt: new Date().toISOString()
        });
      }
    }

    return merged;
  },

  // Get exercises by category
  async getByCategory(categoryId) {
    return DB.getAllByIndex('exercises', 'category', categoryId);
  },

  // Add custom exercise
  async addCustom(exercise) {
    const ex = {
      id: 'custom-' + Utils.uid(),
      ...exercise,
      trackingType: exercise.trackingType || 'weight_reps',
      isCustom: true,
      isVisible: true,
      order: 999,
      createdAt: new Date().toISOString()
    };
    await DB.put('exercises', ex);
    return ex;
  }
};

window.ExerciseLib = ExerciseLib;
