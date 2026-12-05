/**
 * Offline Mode Manager
 * Handles UI/UX differences between online and offline modes
 * Hides online-only features in offline mode
 */

class OfflineModeManager {
    constructor() {
        this.isOfflineMode = window.OFFLINE_MODE === true;
        this.isGuest = window.IS_GUEST === true;
        this.init();
    }

    init() {
        if (this.isOfflineMode) {
            console.log("🔌 Offline Mode Activated - Guest Player");
            this.setupOfflineMode();
        } else {
            console.log("🌐 Online Mode Activated");
        }
    }

    setupOfflineMode() {
        // Hide online-only menu items
        this.hideOnlineFeatures();
        
        // Setup data persistence for offline
        this.setupOfflineDataPersistence();
        
        // Setup offline co-op
        this.setupOfflineCoop();
        
        // Modify menu display
        this.modifyMenuForOffline();
    }

    hideOnlineFeatures() {
        const elementsToHide = [
            'btnMarket',           // Badge Market button
            'btnLogout',           // Logout button
            'btnRanking',          // Ranking/Leaderboard button
            'btnAccount',          // Account management button
            'menuMarket',          // Market menu card
            'menuLogout',          // Logout menu card
            'menuRanking',         // Ranking menu card
            'loginModal',          // Login modal
            'googleLoginBtn',      // Google login button
            'accountModal',        // Account management modal
        ];

        elementsToHide.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.style.display = 'none';
                element.classList.add('offline-hidden');
                console.log(`✓ Hidden: ${id}`);
            }
        });

        // Hide by class if elements not found by ID
        const classesToHide = [
            '.market-menu-card',
            '.logout-menu-card',
            '.ranking-menu-card',
            '.login-section',
            '.account-management'
        ];

        classesToHide.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            elements.forEach(el => {
                el.style.display = 'none';
                el.classList.add('offline-hidden');
            });
        });
    }

    setupOfflineDataPersistence() {
        // Use localStorage + IndexedDB for offline game data
        window.offlineDataStore = {
            playerProgress: JSON.parse(localStorage.getItem('ordal_offline_progress') || '{}'),
            playerStats: JSON.parse(localStorage.getItem('ordal_offline_stats') || '{}'),
            coopSessions: JSON.parse(localStorage.getItem('ordal_coop_sessions') || '[]'),
            
            saveProgress(levelData) {
                this.playerProgress = levelData;
                localStorage.setItem('ordal_offline_progress', JSON.stringify(levelData));
            },
            
            saveStats(statsData) {
                this.playerStats = statsData;
                localStorage.setItem('ordal_offline_stats', JSON.stringify(statsData));
            },
            
            saveCoop(sessionData) {
                this.coopSessions = sessionData;
                localStorage.setItem('ordal_coop_sessions', JSON.stringify(sessionData));
            },
            
            getProgress() {
                return this.playerProgress;
            },
            
            getStats() {
                return this.playerStats;
            },
            
            getCoop() {
                return this.coopSessions;
            }
        };
        
        console.log("✓ Offline data persistence initialized");
    }

    setupOfflineCoop() {
        // Enable local co-op
        window.ALLOW_LOCAL_COOP = true;
        window.COOP_MODE = 'LOCAL'; // LOCAL or REMOTE (network)
        
        // Disable remote co-op (network-based)
        window.ALLOW_REMOTE_COOP = false;
        
        console.log("✓ Local co-op enabled for offline mode");
    }

    modifyMenuForOffline() {
        // Update menu display to show only available options
        this.showOnlyOfflineMenuItems();
    }

    showOnlyOfflineMenuItems() {
        const menuContainer = document.querySelector('.menu-container') || document.getElementById('menuContainer');
        
        if (!menuContainer) return;

        // Define offline-available menu items
        const offlineMenuItems = [
            { id: 'btnSolo', label: 'SOLO MODE' },
            { id: 'btnCoop', label: 'CO-OP MODE' },
            { id: 'btnSettings', label: 'SETTINGS' },
        ];

        // Hide all menu items first
        const allMenuCards = menuContainer.querySelectorAll('.menu-card');
        allMenuCards.forEach(card => {
            card.style.display = 'none';
        });

        // Show only offline items
        offlineMenuItems.forEach(item => {
            const element = document.getElementById(item.id) || menuContainer.querySelector(`[data-menu="${item.id}"]`);
            if (element) {
                element.style.display = 'block';
                console.log(`✓ Showing: ${item.label}`);
            }
        });

        // Add guest info to menu
        this.addGuestBadgeToMenu();
    }

    addGuestBadgeToMenu() {
        const menuContainer = document.querySelector('.menu-container') || document.getElementById('menuContainer');
        if (!menuContainer) return;

        // Check if badge already exists
        if (menuContainer.querySelector('.guest-badge')) return;

        const badge = document.createElement('div');
        badge.className = 'guest-badge';
        badge.style.cssText = `
            position: absolute;
            top: 10px;
            right: 10px;
            background: rgba(255, 255, 0, 0.1);
            border: 2px solid #ffff00;
            color: #ffff00;
            padding: 8px 12px;
            font-size: 10px;
            font-family: 'Press Start 2P', cursive;
            border-radius: 4px;
            z-index: 100;
        `;
        badge.textContent = '👤 GUEST';
        
        menuContainer.appendChild(badge);
        console.log("✓ Guest badge added to menu");
    }

    // Check if offline mode is detected
    isOffline() {
        return this.isOfflineMode;
    }

    // Check if player is guest
    isGuestPlayer() {
        return this.isGuest;
    }

    // Get available features
    getAvailableFeatures() {
        return {
            solo: true,
            coop: true,
            market: false,
            ranking: false,
            accountManagement: false,
            login: false,
            logout: false
        };
    }

    // Warn about data persistence
    warnAboutDataPersistence() {
        const warned = localStorage.getItem('ordal_offline_data_warning_shown');
        if (!warned && this.isOfflineMode) {
            const warning = `
⚠️ OFFLINE MODE - DATA PERSISTENCE

Your game data is stored locally on this device.
If you clear browser data or storage, your progress WILL BE LOST.

Please export your progress periodically:
Settings → Export Game Data

Continue?
            `;
            
            if (confirm(warning)) {
                localStorage.setItem('ordal_offline_data_warning_shown', 'true');
            }
        }
    }

    // Export game data
    exportGameData() {
        const data = {
            timestamp: new Date().toISOString(),
            progress: window.offlineDataStore.getProgress(),
            stats: window.offlineDataStore.getStats(),
            coop: window.offlineDataStore.getCoop()
        };

        const dataStr = JSON.stringify(data, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ordal-backup-${Date.now()}.json`;
        link.click();
        URL.revokeObjectURL(url);
        
        console.log("✓ Game data exported");
    }

    // Import game data
    importGameData(jsonData) {
        try {
            const data = JSON.parse(jsonData);
            window.offlineDataStore.saveProgress(data.progress);
            window.offlineDataStore.saveStats(data.stats);
            window.offlineDataStore.saveCoop(data.coop);
            console.log("✓ Game data imported successfully");
            return true;
        } catch (error) {
            console.error("✗ Failed to import game data:", error);
            return false;
        }
    }
}

// Initialize offline mode manager when document is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.offlineModeManager = new OfflineModeManager();
    });
} else {
    window.offlineModeManager = new OfflineModeManager();
}
