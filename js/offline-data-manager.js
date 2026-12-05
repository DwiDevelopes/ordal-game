// --- OFFLINE DATA MANAGER ---
// Stores and retrieves player progress locally using IndexedDB + localStorage

(function () {
    const OFFLINE_DB_NAME = 'ordal_offline_game';
    const OFFLINE_DB_VERSION = 1;

    window.OfflineDataManager = {
        async init() {
            return new Promise((resolve, reject) => {
                const req = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
                req.onerror = () => {
                    console.error('IndexedDB open error:', req.error);
                    reject(req.error);
                };
                req.onsuccess = () => {
                    window._offlineDB = req.result;
                    resolve();
                };
                req.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains('player')) {
                        db.createObjectStore('player', { keyPath: 'id' });
                    }
                    if (!db.objectStoreNames.contains('levels')) {
                        db.createObjectStore('levels', { keyPath: 'levelId' });
                    }
                    if (!db.objectStoreNames.contains('coop_sessions')) {
                        db.createObjectStore('coop_sessions', { keyPath: 'sessionId' });
                    }
                };
            });
        },

        // Player progress
        async savePlayerState(playerData) {
            if (!window._offlineDB) return playerData;
            const store = window._offlineDB
                .transaction('player', 'readwrite')
                .objectStore('player');
            playerData.id = playerData.id || 'default_player';
            playerData.updatedAt = Date.now();
            return new Promise((resolve, reject) => {
                const req = store.put(playerData);
                req.onsuccess = () => resolve(playerData);
                req.onerror = () => reject(req.error);
            });
        },

        async getPlayerState() {
            if (!window._offlineDB) return this.getDefaultPlayerState();
            const store = window._offlineDB
                .transaction('player', 'readonly')
                .objectStore('player');
            return new Promise((resolve, reject) => {
                const req = store.get('default_player');
                req.onsuccess = () => resolve(req.result || this.getDefaultPlayerState());
                req.onerror = () => reject(req.error);
            });
        },

        getDefaultPlayerState() {
            return {
                id: 'default_player',
                name: 'Player',
                level: 1,
                experience: 0,
                coins: 0,
                inventory: [],
                skillsUnlocked: [],
                modesUnlocked: ['easy', 'normal', 'hard'], // All modes available offline
                levelProgress: {}, // { levelId: { completed: true, stars: 3, bestTime: 120 }, ... }
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
        },

        // Level progress
        async saveLevelResult(levelId, result) {
            if (!window._offlineDB) return result;
            const store = window._offlineDB
                .transaction('levels', 'readwrite')
                .objectStore('levels');
            const data = { levelId, ...result, updatedAt: Date.now() };
            return new Promise((resolve, reject) => {
                const req = store.put(data);
                req.onsuccess = () => resolve(data);
                req.onerror = () => reject(req.error);
            });
        },

        async getLevelResult(levelId) {
            if (!window._offlineDB) return null;
            const store = window._offlineDB
                .transaction('levels', 'readonly')
                .objectStore('levels');
            return new Promise((resolve, reject) => {
                const req = store.get(levelId);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => reject(req.error);
            });
        },

        // Co-op sessions
        async createCoopSession(players) {
            const sessionId = 'coop_' + Date.now() + '_' + Math.random().toString(36).slice(2);
            const session = {
                sessionId,
                players,
                createdAt: Date.now(),
                state: 'lobby'
            };
            if (!window._offlineDB) return sessionId;
            const store = window._offlineDB
                .transaction('coop_sessions', 'readwrite')
                .objectStore('coop_sessions');
            return new Promise((resolve, reject) => {
                const req = store.put(session);
                req.onsuccess = () => resolve(sessionId);
                req.onerror = () => reject(req.error);
            });
        },

        async getCoopSession(sessionId) {
            if (!window._offlineDB) return null;
            const store = window._offlineDB
                .transaction('coop_sessions', 'readonly')
                .objectStore('coop_sessions');
            return new Promise((resolve, reject) => {
                const req = store.get(sessionId);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => reject(req.error);
            });
        }
    };

    // Initialize on page load if offline mode
    window.addEventListener('load', () => {
        if (window.OFFLINE_MODE) {
            window.OfflineDataManager.init().catch(err => {
                console.error('Offline DB init failed:', err);
                window.USE_LOCALSTORAGE_ONLY = true;
            });
        }
    });
})();
