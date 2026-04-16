// IronPulse v3 - IndexedDB Database Layer

const DB = {
  name: 'IronPulseDB',
  version: 1,
  db: null,

  async init() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB.name, DB.version);

      req.onupgradeneeded = (e) => {
        const db = e.target.result;

        // Exercise library
        if (!db.objectStoreNames.contains('exercises')) {
          const store = db.createObjectStore('exercises', { keyPath: 'id' });
          store.createIndex('category', 'category', { unique: false });
          store.createIndex('name', 'name', { unique: false });
        }

        // Workout routines/templates
        if (!db.objectStoreNames.contains('routines')) {
          const store = db.createObjectStore('routines', { keyPath: 'id' });
          store.createIndex('type', 'type', { unique: false });
        }

        // Workout sessions
        if (!db.objectStoreNames.contains('sessions')) {
          const store = db.createObjectStore('sessions', { keyPath: 'id' });
          store.createIndex('date', 'date', { unique: false });
          store.createIndex('routineId', 'routineId', { unique: false });
        }

        // Individual set logs
        if (!db.objectStoreNames.contains('sets')) {
          const store = db.createObjectStore('sets', { keyPath: 'id' });
          store.createIndex('sessionId', 'sessionId', { unique: false });
          store.createIndex('exerciseId', 'exerciseId', { unique: false });
          store.createIndex('session_exercise', ['sessionId', 'exerciseId'], { unique: false });
        }

        // Personal records
        if (!db.objectStoreNames.contains('personalRecords')) {
          const store = db.createObjectStore('personalRecords', { keyPath: 'id' });
          store.createIndex('exerciseId', 'exerciseId', { unique: false });
        }

        // User goals
        if (!db.objectStoreNames.contains('goals')) {
          const store = db.createObjectStore('goals', { keyPath: 'id' });
          store.createIndex('exerciseId', 'exerciseId', { unique: false });
          store.createIndex('status', 'status', { unique: false });
        }

        // User profile and settings
        if (!db.objectStoreNames.contains('userProfile')) {
          db.createObjectStore('userProfile', { keyPath: 'id' });
        }

        // Body metrics
        if (!db.objectStoreNames.contains('bodyMetrics')) {
          const store = db.createObjectStore('bodyMetrics', { keyPath: 'id' });
          store.createIndex('date', 'date', { unique: false });
        }

        // AI Coach recommendations
        if (!db.objectStoreNames.contains('recommendations')) {
          const store = db.createObjectStore('recommendations', { keyPath: 'id' });
          store.createIndex('type', 'type', { unique: false });
          store.createIndex('priority', 'priority', { unique: false });
        }
      };

      req.onsuccess = (e) => {
        DB.db = e.target.result;
        resolve(DB.db);
      };

      req.onerror = (e) => {
        reject(e.target.error);
      };
    });
  },

  // Generic CRUD operations
  async put(storeName, data) {
    return new Promise((resolve, reject) => {
      const tx = DB.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(data);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async get(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = DB.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async getAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = DB.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  },

  async getAllByIndex(storeName, indexName, value) {
    return new Promise((resolve, reject) => {
      const tx = DB.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  },

  async delete(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = DB.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async clear(storeName) {
    return new Promise((resolve, reject) => {
      const tx = DB.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async count(storeName) {
    return new Promise((resolve, reject) => {
      const tx = DB.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  // Batch put multiple records
  async putAll(storeName, items) {
    return new Promise((resolve, reject) => {
      const tx = DB.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  // Get sets for a specific session
  async getSessionSets(sessionId) {
    return DB.getAllByIndex('sets', 'sessionId', sessionId);
  },

  // Get sets for a specific exercise across all sessions
  async getExerciseSets(exerciseId) {
    return DB.getAllByIndex('sets', 'exerciseId', exerciseId);
  },

  // Get last session's sets for an exercise
  async getLastSetsForExercise(exerciseId) {
    const allSets = await DB.getExerciseSets(exerciseId);
    if (!allSets.length) return [];

    // Group by session, get the most recent session
    const bySession = {};
    for (const set of allSets) {
      if (!bySession[set.sessionId]) bySession[set.sessionId] = [];
      bySession[set.sessionId].push(set);
    }

    const sessions = await DB.getAll('sessions');
    const sessionDates = {};
    for (const s of sessions) sessionDates[s.id] = s.date;

    let lastSessionId = null;
    let lastDate = '';
    for (const sid of Object.keys(bySession)) {
      const d = sessionDates[sid] || '';
      if (d > lastDate) {
        lastDate = d;
        lastSessionId = sid;
      }
    }

    return lastSessionId ? bySession[lastSessionId].sort((a, b) => a.setNumber - b.setNumber) : [];
  },

  // Get personal records for an exercise
  async getExercisePRs(exerciseId) {
    return DB.getAllByIndex('personalRecords', 'exerciseId', exerciseId);
  },

  // Get user profile (or default)
  async getProfile() {
    const profile = await DB.get('userProfile', 'default');
    return profile || {
      id: 'default',
      name: '',
      age: 56,
      weightUnit: 'lbs',
      darkMode: true,
      restTimerDefault: 90,
      currentRoutineId: null,
      currentRoutineDay: 0,
      haptics: true,
      autoRestTimer: true,
      showRPE: false,
      createdAt: new Date().toISOString()
    };
  },

  // Save user profile
  async saveProfile(profile) {
    profile.id = 'default';
    return DB.put('userProfile', profile);
  },

  // Get sessions within date range
  async getSessionsInRange(startDate, endDate) {
    const all = await DB.getAll('sessions');
    return all.filter(s => s.date >= startDate && s.date <= endDate);
  },

  // Export all data as JSON
  async exportAll() {
    const data = {};
    const stores = ['exercises', 'routines', 'sessions', 'sets', 'personalRecords', 'goals', 'userProfile', 'bodyMetrics', 'recommendations'];
    for (const store of stores) {
      data[store] = await DB.getAll(store);
    }
    data.exportDate = new Date().toISOString();
    data.version = '3.0.0';
    return data;
  },

  // Import data from JSON
  async importAll(data) {
    const stores = ['exercises', 'routines', 'sessions', 'sets', 'personalRecords', 'goals', 'userProfile', 'bodyMetrics', 'recommendations'];
    for (const store of stores) {
      if (data[store] && data[store].length) {
        await DB.putAll(store, data[store]);
      }
    }
  }
};

window.DB = DB;
