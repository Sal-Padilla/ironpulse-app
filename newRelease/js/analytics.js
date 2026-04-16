// IronPulse v3.6 - Analytics & Progress Tracking with All-Time Stats & Running Miles

const Analytics = {

  // Get ALL-TIME stats for lifetime averages
  async getAllTimeStats() {
    const allSessions = await DB.getAll('sessions');
    if (!allSessions.length) {
      return {
        totalSessions: 0,
        totalWorkoutDays: 0,
        totalVolume: 0,
        avgSessionsPerWorkoutDay: 0,
        avgVolumePerWorkoutDay: 0,
        firstWorkoutDate: null,
        totalRunningMiles: 0
      };
    }

    // Get unique workout days
    const workoutDays = new Set(allSessions.map(s => s.date));
    const totalWorkoutDays = workoutDays.size;

    // Calculate total volume across all sessions
    let totalVolume = 0;
    let totalRunningMiles = 0;

    for (const session of allSessions) {
      const sets = await DB.getSessionSets(session.id);
      totalVolume += Utils.totalVolume(sets);

      // Calculate running miles (treadmill-run and outdoor-run)
      for (const set of sets) {
        if (set.exerciseId === 'treadmill-run' || set.exerciseId === 'outdoor-run') {
          // Distance is stored in reps field as tenths of miles (e.g., 32 = 3.2 miles)
          if (set.reps) {
            totalRunningMiles += set.reps / 10;
          }
        }
      }
    }

    // Get first workout date for context
    const sortedDates = [...workoutDays].sort();
    const firstWorkoutDate = sortedDates[0];

    return {
      totalSessions: allSessions.length,
      totalWorkoutDays,
      totalVolume: Math.round(totalVolume),
      avgSessionsPerWorkoutDay: totalWorkoutDays > 0 ? (allSessions.length / totalWorkoutDays) : 0,
      avgVolumePerWorkoutDay: totalWorkoutDays > 0 ? Math.round(totalVolume / totalWorkoutDays) : 0,
      firstWorkoutDate,
      totalRunningMiles: Math.round(totalRunningMiles * 10) / 10
    };
  },

  // Get running miles for a specific period
  async getRunningMiles(days = 7) {
    const cutoff = Utils.dateStr(new Date(Date.now() - days * 86400000));
    const sessions = await DB.getAll('sessions');
    const recentSessions = sessions.filter(s => s.date >= cutoff);

    let totalMiles = 0;
    let runCount = 0;

    for (const session of recentSessions) {
      const sets = await DB.getSessionSets(session.id);
      for (const set of sets) {
        // Include both treadmill running and outdoor running
        if (set.exerciseId === 'treadmill-run' || set.exerciseId === 'outdoor-run') {
          if (set.reps) {
            totalMiles += set.reps / 10; // reps stores tenths of miles
            runCount++;
          }
        }
      }
    }

    return {
      totalMiles: Math.round(totalMiles * 10) / 10,
      runCount,
      avgMilesPerRun: runCount > 0 ? Math.round((totalMiles / runCount) * 10) / 10 : 0
    };
  },

  // Get comprehensive stats for a date range
  async getStats(days = 30) {
    const endDate = Utils.dateStr();
    const startDate = Utils.dateStr(new Date(Date.now() - days * 86400000));
    const sessions = await DB.getSessionsInRange(startDate, endDate);
    const allSets = [];

    for (const session of sessions) {
      const sets = await DB.getSessionSets(session.id);
      allSets.push(...sets.map(s => ({ ...s, sessionDate: session.date })));
    }

    return {
      totalSessions: sessions.length,
      totalSets: allSets.length,
      totalVolume: Utils.totalVolume(allSets),
      avgSessionVolume: sessions.length ? Utils.totalVolume(allSets) / sessions.length : 0,
      avgSetsPerSession: sessions.length ? allSets.length / sessions.length : 0,
      sessionsPerWeek: sessions.length / (days / 7),
      sessions,
      sets: allSets
    };
  },

  // Get per-exercise progress metrics
  async getExerciseProgress(exerciseId, days = 30) {
    const allSets = await DB.getExerciseSets(exerciseId);
    const sessions = await DB.getAll('sessions');
    const sessionDates = {};
    for (const s of sessions) sessionDates[s.id] = s.date;

    // Filter to date range
    const cutoff = Utils.dateStr(new Date(Date.now() - days * 86400000));
    const sets = allSets.filter(s => (sessionDates[s.sessionId] || '') >= cutoff);

    if (!sets.length) return null;

    // Group by session
    const bySession = {};
    for (const set of sets) {
      const date = sessionDates[set.sessionId];
      if (!bySession[date]) bySession[date] = [];
      bySession[date].push(set);
    }

    // Calculate per-session metrics
    const dataPoints = Object.entries(bySession)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, sets]) => ({
        date,
        maxWeight: Math.max(...sets.map(s => s.weight)),
        maxReps: Math.max(...sets.map(s => s.reps)),
        totalVolume: Utils.totalVolume(sets),
        setCount: sets.length,
        avgRPE: sets.filter(s => s.rpe).length ?
          sets.filter(s => s.rpe).reduce((s, x) => s + x.rpe, 0) / sets.filter(s => s.rpe).length : null
      }));

    // Calculate trends
    const first = dataPoints[0];
    const last = dataPoints[dataPoints.length - 1];
    const weightChange = last.maxWeight - first.maxWeight;
    const volumeChange = last.totalVolume - first.totalVolume;

    let trend = 'stable';
    if (weightChange > 0 || volumeChange > 0) trend = 'improving';
    else if (weightChange < 0 && volumeChange < 0) trend = 'declining';

    return {
      dataPoints,
      currentMax: last.maxWeight,
      previousMax: first.maxWeight,
      weightChange,
      weightChangePct: first.maxWeight ? ((weightChange / first.maxWeight) * 100).toFixed(1) : 0,
      volumeChange,
      trend,
      totalSessions: dataPoints.length
    };
  },

  // Muscle group heat map data
  async getMuscleHeatMap(days = 7) {
    const cutoff = Utils.dateStr(new Date(Date.now() - days * 86400000));
    const sessions = await DB.getAll('sessions');
    const recentSessions = sessions.filter(s => s.date >= cutoff);

    const exercises = await DB.getAll('exercises');
    const exMap = {};
    for (const ex of exercises) exMap[ex.id] = ex;

    const muscleVolume = {};

    for (const session of recentSessions) {
      const sets = await DB.getSessionSets(session.id);
      for (const set of sets) {
        const exercise = exMap[set.exerciseId];
        if (!exercise) continue;
        const volume = set.weight * set.reps;

        for (const muscle of exercise.muscleGroups) {
          if (!muscleVolume[muscle]) muscleVolume[muscle] = { sets: 0, volume: 0 };
          muscleVolume[muscle].sets++;
          muscleVolume[muscle].volume += volume;
        }
      }
    }

    // Calculate intensity (0-100%)
    const maxVolume = Math.max(...Object.values(muscleVolume).map(m => m.volume), 1);
    const heatMap = {};
    for (const [muscle, data] of Object.entries(muscleVolume)) {
      heatMap[muscle] = {
        ...data,
        intensity: Math.round((data.volume / maxVolume) * 100)
      };
    }

    return heatMap;
  },

  // Weekly summary
  async getWeeklySummary() {
    const weekStart = Utils.weekStart();
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

    const sessions = await DB.getSessionsInRange(
      Utils.dateStr(weekStart),
      Utils.dateStr(weekEnd)
    );

    let totalVolume = 0;
    let totalSets = 0;
    const daysCovered = new Set();

    for (const session of sessions) {
      const sets = await DB.getSessionSets(session.id);
      totalVolume += Utils.totalVolume(sets);
      totalSets += sets.length;
      daysCovered.add(session.date);
    }

    // Weekly grade
    const grades = sessions.filter(s => s.grade).map(s => s.grade);
    const gradeValues = { 'A+': 4.3, 'A': 4.0, 'B+': 3.3, 'B': 3.0, 'C': 2.0, 'D': 1.0, 'F': 0 };
    const avgGrade = grades.length ?
      grades.reduce((s, g) => s + (gradeValues[g] || 0), 0) / grades.length : null;

    let weekGrade = 'N/A';
    if (avgGrade !== null) {
      if (avgGrade >= 4.15) weekGrade = 'A+';
      else if (avgGrade >= 3.5) weekGrade = 'A';
      else if (avgGrade >= 3.15) weekGrade = 'B+';
      else if (avgGrade >= 2.5) weekGrade = 'B';
      else if (avgGrade >= 1.5) weekGrade = 'C';
      else if (avgGrade >= 0.5) weekGrade = 'D';
      else weekGrade = 'F';
    }

    // Streak
    const allSessions = await DB.getAll('sessions');
    const allDates = [...new Set(allSessions.map(s => s.date))].sort();
    const streak = Utils.calculateStreak(allDates);

    return {
      sessions: sessions.length,
      totalVolume,
      totalSets,
      daysActive: daysCovered.size,
      weekGrade,
      streak,
      sessionGrades: sessions.map(s => ({ date: s.date, grade: s.grade }))
    };
  },

  // Get all personal records
  async getAllPRs() {
    const prs = await DB.getAll('personalRecords');
    const exercises = await DB.getAll('exercises');
    const exMap = {};
    for (const ex of exercises) exMap[ex.id] = ex;

    return prs.map(pr => ({
      ...pr,
      exercise: exMap[pr.exerciseId]
    })).sort((a, b) => b.date.localeCompare(a.date));
  },

  // Volume trend data (for charts)
  async getVolumeTrend(days = 30) {
    const cutoff = Utils.dateStr(new Date(Date.now() - days * 86400000));
    const sessions = await DB.getAll('sessions');
    const recent = sessions.filter(s => s.date >= cutoff).sort((a, b) => a.date.localeCompare(b.date));

    const trend = [];
    for (const session of recent) {
      const sets = await DB.getSessionSets(session.id);
      trend.push({
        date: session.date,
        volume: Utils.totalVolume(sets),
        sets: sets.length,
        grade: session.grade
      });
    }
    return trend;
  },

  // Strength level classification
  strengthLevel(exercise, oneRM, bodyweight = 180, gender = 'male') {
    // Simplified strength standards based on body weight ratios
    const standards = {
      'bench-press': { beginner: 0.5, intermediate: 1.0, advanced: 1.5, elite: 2.0 },
      'squat': { beginner: 0.75, intermediate: 1.25, advanced: 1.75, elite: 2.5 },
      'deadlift': { beginner: 1.0, intermediate: 1.5, advanced: 2.0, elite: 3.0 },
      'shoulder-press': { beginner: 0.35, intermediate: 0.65, advanced: 1.0, elite: 1.35 },
      'barbell-rows': { beginner: 0.5, intermediate: 0.85, advanced: 1.25, elite: 1.7 }
    };

    const std = standards[exercise] || standards['bench-press'];
    const ratio = oneRM / bodyweight;

    if (ratio >= std.elite) return { level: 'Elite', color: '#a855f7', pct: 100 };
    if (ratio >= std.advanced) return { level: 'Advanced', color: '#10b981', pct: 75 };
    if (ratio >= std.intermediate) return { level: 'Intermediate', color: '#3b82f6', pct: 50 };
    return { level: 'Beginner', color: '#f59e0b', pct: 25 };
  },

  // Generate workout history (last N sessions)
  async getHistory(limit = 20) {
    const sessions = await DB.getAll('sessions');
    const sorted = sessions.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
    const exercises = await DB.getAll('exercises');
    const exMap = {};
    for (const ex of exercises) exMap[ex.id] = ex;

    const history = [];
    for (const session of sorted) {
      const sets = await DB.getSessionSets(session.id);
      const exerciseIds = [...new Set(sets.map(s => s.exerciseId))];
      history.push({
        ...session,
        totalVolume: Utils.totalVolume(sets),
        setCount: sets.length,
        exerciseCount: exerciseIds.length,
        exerciseNames: exerciseIds.map(id => exMap[id]?.name || 'Unknown').slice(0, 4)
      });
    }

    return history;
  }
};

window.Analytics = Analytics;
