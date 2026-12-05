// --- OFFLINE CO-OP MODULE ---
// Handles local co-op multiplayer (same device, turn-based)

(function () {
    window.OfflineCoOp = {
        isCoopSession: false,
        players: [], // Array of local players
        currentPlayerIndex: 0,
        sessionId: null,

        async startCoopSession(numPlayers = 2) {
            this.players = [];
            for (let i = 0; i < numPlayers; i++) {
                this.players.push({
                    id: 'player_' + i,
                    name: 'Player ' + (i + 1),
                    score: 0,
                    health: 100,
                    ready: false
                });
            }
            this.isCoopSession = true;
            this.currentPlayerIndex = 0;

            // Save session
            if (window.OfflineDataManager && window.OfflineDataManager.createCoopSession) {
                this.sessionId = await window.OfflineDataManager.createCoopSession(this.players);
            }

            this.updateUIForCurrentPlayer();
            return this.sessionId;
        },

        nextPlayer() {
            if (!this.isCoopSession || this.players.length === 0) return;
            this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
            this.updateUIForCurrentPlayer();
        },

        getCurrentPlayer() {
            if (this.currentPlayerIndex < this.players.length) {
                return this.players[this.currentPlayerIndex];
            }
            return null;
        },

        updateUIForCurrentPlayer() {
            const player = this.getCurrentPlayer();
            if (!player) return;

            const hud = document.getElementById('hud');
            if (hud) {
                // Update HUD to show current player's turn
                const playerNameEl = hud.querySelector('[data-player-name]');
                if (playerNameEl) {
                    playerNameEl.textContent = player.name + ' - Turn';
                    playerNameEl.style.color = '#d400ff';
                    playerNameEl.style.textShadow = '0 0 10px #d400ff';
                }

                // Update player health/score display
                const playerHealthEl = hud.querySelector('[data-player-health]');
                if (playerHealthEl) {
                    playerHealthEl.textContent = player.health + 'HP';
                }

                const playerScoreEl = hud.querySelector('[data-player-score]');
                if (playerScoreEl) {
                    playerScoreEl.textContent = player.score;
                }
            }

            // Show turn notification
            this.showTurnNotification(player.name);
        },

        showTurnNotification(playerName) {
            let notif = document.getElementById('coopTurnNotification');
            if (!notif) {
                notif = document.createElement('div');
                notif.id = 'coopTurnNotification';
                notif.style.cssText = `
                    position: fixed;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    background: rgba(0, 0, 0, 0.9);
                    color: #d400ff;
                    border: 3px solid #d400ff;
                    padding: 30px 50px;
                    font-family: 'Press Start 2P', cursive;
                    font-size: 20px;
                    text-align: center;
                    z-index: 999;
                    box-shadow: 0 0 20px rgba(212, 0, 255, 0.6);
                    animation: fadeInOut 2s ease-in-out;
                    border-radius: 4px;
                `;
                document.body.appendChild(notif);
            }

            notif.textContent = playerName + "'s Turn!";
            notif.style.display = 'block';

            setTimeout(() => {
                notif.style.display = 'none';
            }, 2000);
        },

        addPlayerScore(points) {
            const player = this.getCurrentPlayer();
            if (player) {
                player.score += points;
                this.updateUIForCurrentPlayer();
            }
        },

        reducePlayerHealth(damage) {
            const player = this.getCurrentPlayer();
            if (player) {
                player.health = Math.max(0, player.health - damage);
                this.updateUIForCurrentPlayer();
            }
        },

        endGame() {
            this.isCoopSession = false;
            const results = this.players
                .sort((a, b) => b.score - a.score)
                .map((p, i) => `${i + 1}. ${p.name}: ${p.score} pts (${p.health}HP)`)
                .join('\n');
            alert('Co-op Results:\n\n' + results);
        }
    };
})();
