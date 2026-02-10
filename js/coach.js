// IronPulse v3 - AI Coach & Progressive Overload Engine

const Coach = {

  // Check progressive overload status for an exercise
  async checkProgressiveOverload(exerciseId) {
    const allSets = await DB.getExerciseSets(exerciseId);
    if (allSets.length < 2) return null;

    const sessions = await DB.getAll('sessions');
    const sessionDates = {};
    for (const s of sessions) sessionDates[s.id] = s.date;

    // Group sets by session date
    const byDate = {};
    for (const set of allSets) {
      const date = sessionDates[set.sessionId];
      if (!date) continue;
      if (!byDate[date]) byDate[date] = [];
      byDate[date].push(set);
    }

    const sortedDates = Object.keys(byDate).sort();
    if (sortedDates.length < 2) return null;

    const lastDate = sortedDates[sortedDates.length - 1];
    const prevDate = sortedDates[sortedDates.length - 2];
    const lastSets = byDate[lastDate];
    const prevSets = byDate[prevDate];

    // 2-for-2 Rule: If user got 2+ reps above target for 2 consecutive sessions
    const lastMaxReps = Math.max(...lastSets.map(s => s.reps));
    const prevMaxReps = Math.max(...prevSets.map(s => s.reps));
    const lastMaxWeight = Math.max(...lastSets.map(s => s.weight));
    const prevMaxWeight = Math.max(...prevSets.map(s => s.weight));

    const twoForTwo = lastMaxReps >= prevMaxReps && prevMaxReps > 0;

    // Plateau detection: No improvement for 3+ sessions
    let plateauCount = 0;
    for (let i = sortedDates.length - 1; i > 0 && i > sortedDates.length - 5; i--) {
      const curr = byDate[sortedDates[i]];
      const prev = byDate[sortedDates[i - 1]];
      const currBest = Math.max(...curr.map(s => s.weight * s.reps));
      const prevBest = Math.max(...prev.map(s => s.weight * s.reps));
      if (currBest <= prevBest) plateauCount++;
    }

    // Calculate suggestion
    let suggestion = null;
    if (twoForTwo && lastMaxReps > 8) {
      // 2-for-2 met: suggest weight increase (max 10%)
      const increase = Math.min(lastMaxWeight * 0.1, 10);
      const newWeight = Math.round((lastMaxWeight + increase) / 2.5) * 2.5;
      suggestion = {
        type: 'increase_weight',
        message: `Increase to ${newWeight} lbs (you hit ${lastMaxReps} reps for 2 sessions)`,
        newWeight,
        reason: '2-for-2 rule met'
      };
    } else if (plateauCount >= 3) {
      // Plateau: suggest deload
      const deloadWeight = Math.round(lastMaxWeight * 0.9 / 2.5) * 2.5;
      suggestion = {
        type: 'deload',
        message: `Deload to ${deloadWeight} lbs (plateau detected - ${plateauCount} sessions without progress)`,
        newWeight: deloadWeight,
        reason: 'Plateau detected'
      };
    }

    return {
      exerciseId,
      lastMaxWeight,
      lastMaxReps,
      prevMaxWeight,
      prevMaxReps,
      twoForTwo,
      plateauCount,
      isPlateaued: plateauCount >= 3,
      suggestion,
      trend: lastMaxWeight * lastMaxReps > prevMaxWeight * prevMaxReps ? 'up' :
             lastMaxWeight * lastMaxReps < prevMaxWeight * prevMaxReps ? 'down' : 'flat'
    };
  },

  // Generate all recommendations
  async generateRecommendations() {
    const recommendations = [];
    const exercises = await DB.getAll('exercises');
    const sessions = await DB.getAll('sessions');

    if (sessions.length < 2) {
      recommendations.push({
        id: Utils.uid(),
        type: 'tip',
        priority: 'medium',
        title: 'Welcome to IronPulse!',
        message: 'Log at least 2 workouts to start receiving personalized recommendations.',
        createdAt: new Date().toISOString()
      });
      return recommendations;
    }

    // Check each exercise with data
    for (const exercise of exercises) {
      const sets = await DB.getExerciseSets(exercise.id);
      if (sets.length < 4) continue; // Need at least 4 sets (2 sessions)

      const overload = await this.checkProgressiveOverload(exercise.id);
      if (overload?.suggestion) {
        recommendations.push({
          id: Utils.uid(),
          type: overload.suggestion.type,
          priority: overload.isPlateaued ? 'high' : 'medium',
          exerciseId: exercise.id,
          title: `${exercise.name}: ${overload.suggestion.type === 'increase_weight' ? 'Ready to Progress' : 'Time to Deload'}`,
          message: overload.suggestion.message,
          createdAt: new Date().toISOString()
        });
      }
    }

    // Check muscle group balance
    const heatMap = await Analytics.getMuscleHeatMap(7);
    const workedMuscles = Object.keys(heatMap);
    const allMuscles = Object.keys(ExerciseLib.muscleGroupMap);
    const neglected = allMuscles.filter(m => !workedMuscles.includes(m) || heatMap[m]?.sets < 3);

    if (neglected.length > 0) {
      const muscleNames = neglected.slice(0, 3).map(m =>
        ExerciseLib.muscleGroupMap[m]?.display || m
      ).join(', ');
      recommendations.push({
        id: Utils.uid(),
        type: 'weak_point',
        priority: 'medium',
        title: 'Muscle Group Imbalance',
        message: `Consider adding more work for: ${muscleNames}`,
        createdAt: new Date().toISOString()
      });
    }

    // Check overtraining (more than 6 sessions in a week)
    const weekly = await Analytics.getWeeklySummary();
    if (weekly.sessions >= 6) {
      recommendations.push({
        id: Utils.uid(),
        type: 'overtraining',
        priority: 'high',
        title: 'Recovery Check',
        message: `You've trained ${weekly.sessions} times this week. Consider a rest day for recovery.`,
        createdAt: new Date().toISOString()
      });
    }

    // Session consistency check
    const stats = await Analytics.getStats(30);
    if (stats.sessionsPerWeek < 2 && sessions.length > 4) {
      recommendations.push({
        id: Utils.uid(),
        type: 'consistency',
        priority: 'medium',
        title: 'Consistency Opportunity',
        message: `You're averaging ${stats.sessionsPerWeek.toFixed(1)} sessions/week. Aim for 3-4 for optimal progress.`,
        createdAt: new Date().toISOString()
      });
    }

    // Save recommendations
    for (const rec of recommendations) {
      await DB.put('recommendations', rec);
    }

    return recommendations;
  },

  // Get top recommendation for dashboard
  async getTopRecommendation() {
    const recs = await this.generateRecommendations();
    if (!recs.length) return null;

    // Priority sort: high > medium > low
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    recs.sort((a, b) => (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2));
    return recs[0];
  },

  // Grade an exercise performance (A/B/C/D/F)
  async gradeExercise(exerciseId, currentSets) {
    const lastSets = await DB.getLastSetsForExercise(exerciseId);
    if (!lastSets.length) return 'A'; // First time

    const lastVolume = Utils.totalVolume(lastSets);
    const currentVolume = Utils.totalVolume(currentSets);

    if (lastVolume === 0) return 'A';
    const pct = (currentVolume / lastVolume) * 100;
    return Utils.gradeFromPercent(pct);
  },

  // Form cues for common exercises
  getFormCue(exerciseId) {
    const cues = {
      'bench-press': 'Retract shoulder blades. Drive feet into floor. Touch chest, don\'t bounce.',
      'squat': 'Brace core hard. Knees track over toes. Depth: hip crease below knee.',
      'deadlift': 'Flat back. Drive through heels. Bar stays close to shins.',
      'shoulder-press': 'Brace core. No excessive back lean. Full lockout overhead.',
      'barbell-rows': 'Slight knee bend. Pull to lower chest. Squeeze shoulder blades.',
      'pullups': 'Full hang at bottom. Pull chest to bar. Control the negative.',
      'barbell-curls': 'Elbows pinned to sides. No swinging. Full range of motion.',
      'tricep-dips': 'Lean slightly forward. Lower to 90 degrees. Drive up from triceps.',
      'lunges': 'Front knee behind toes. Back knee almost touches floor. Upright torso.',
      'leg-press': 'Full range of motion. Don\'t lock knees. Controlled descent.'
    };
    return cues[exerciseId] || null;
  }
};

window.Coach = Coach;
