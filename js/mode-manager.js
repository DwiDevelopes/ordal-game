// --- MODE MANAGER ---
// Tracks and enforces mode-specific rules (online vs offline)

(function () {
    window.ModeManager = {
        mode: 'online', // 'online' or 'offline'

        init() {
            this.mode = window.OFFLINE_MODE ? 'offline' : 'online';

            if (this.mode === 'offline') {
                this.disableOnlineFeatures();
            }
        },

        disableOnlineFeatures() {
            // Hide login UI elements
            const loginBtn = document.getElementById('btnLogin');
            const signupBtn = document.getElementById('btnSignup');
            const profileBtn = document.getElementById('btnProfile');
            const logoutBtn = document.getElementById('btnLogout');

            if (loginBtn) loginBtn.classList.add('hidden');
            if (signupBtn) signupBtn.classList.add('hidden');
            if (profileBtn) profileBtn.classList.add('hidden');
            if (logoutBtn) logoutBtn.classList.add('hidden');

            // Hide market/shop/online features
            const marketBtn = document.getElementById('btnMarket');
            const shopBtn = document.getElementById('btnShop');
            const rankingBtn = document.getElementById('btnRanking');
            const arenBtn = document.getElementById('btnArena');

            if (marketBtn) marketBtn.classList.add('hidden');
            if (shopBtn) shopBtn.classList.add('hidden');
            if (rankingBtn) rankingBtn.classList.add('hidden');
            if (arenBtn) arenBtn.classList.add('hidden');

            // Show offline co-op button if exists
            const coopBtn = document.getElementById('btnCoopLobby');
            if (coopBtn) coopBtn.classList.remove('hidden');

            // Update UI title if offline
            const pageTitle = document.title;
            if (!pageTitle.includes('Offline')) {
                document.title = pageTitle + ' (Offline)';
            }
        },

        isOnline() {
            return this.mode === 'online';
        },

        isOffline() {
            return this.mode === 'offline';
        }
    };

    // Initialize on load
    window.addEventListener('DOMContentLoaded', () => {
        window.ModeManager.init();
    });
})();
