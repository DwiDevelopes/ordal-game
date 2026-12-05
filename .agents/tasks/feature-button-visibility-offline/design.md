# Technical Design: Button Visibility Fix, Button Sizing, Offline Mode, and Index Menu

**Version:** 1.0  
**Status:** Ready for Implementation  
**Scope:** Four interconnected sub-features (can be implemented in parallel)  
**Tech Stack:** Vanilla JavaScript, HTML5, CSS3 (CSS variables), LocalStorage/IndexedDB, no external frameworks

---

## Overview

This design unifies four features into a cohesive implementation strategy:

1. **Button Visibility Bug Fix** – Buttons disappear after 100% download on PC/mobile
2. **Button Sizing in Settings** – Dynamic button scaling (10–150%) with live preview
3. **Offline Mode** – Standalone game without login, full level/mode access, local data, co-op support
4. **Index Menu** – Mode selector with persistent last-choice memory

The core insight is that all four features depend on a unified **Settings/Configuration System** and **Mode State Management** (online vs. offline). By designing these once, all four features integrate cleanly.

---

## 1. Button Visibility Bug Fix

### Root Cause Analysis

The button visibility issue occurs in `game/downloader.js`:

- `updateSoundVisibilityUI()` sets `.hidden` class (display: none) on controls when download is incomplete
- When download completes (`allSoundsReady = true`), the hidden class is removed
- **Bug**: `.hidden { display: none !important; }` is defined in `ordal.html` CSS, but the removal logic may race with other UI state changes (edit mode, settings modal), or the controls DIV's display property is overridden by media queries or inline styles

### Fix Strategy

**File:** `ordal.html` and `game/downloader.js`

1. **Explicit Visibility State Class** (ordal.html, CSS section):
   - Remove reliance on `.hidden` for visibility control of `#controls`
   - Add explicit class `.controls-hidden` specific to download state:
     ```css
     .controls-hidden {
         display: none !important;
         pointer-events: none !important;
     }
     ```
   - Keep `.hidden` only for overlay modals (non-game-controls)

2. **Update Downloader Logic** (game/downloader.js, `updateSoundVisibilityUI()` function):
   - Replace toggle on `.hidden` with toggle on `.controls-hidden` for the `#controls` element
   - Remove any inline style assignments to `#controls.style.display`
   - After `allSoundsReady = true`:
     ```javascript
     const controls = document.getElementById('controls');
     if (controls) {
         controls.classList.remove('controls-hidden');
     }
     ```

3. **Edit Mode Interaction** (ordal.html, `toggleEditMode()` function):
   - Ensure edit mode respects download state:
     ```javascript
     if (editModeActive) {
         const controls = document.getElementById('controls');
         if (window.allSoundsReady || someDevModeFlag) {
             controls.style.display = 'block';
         }
         // else: keep hidden if download not complete
     }
     ```

4. **Responsive Media Query Check**:
   - Media queries that set `#controls { display: block/none }` will override class-based logic
   - Solution: Add inline `!important` to class-based rules, or use CSS hierarchy where `.controls-hidden` is defined after all media queries

**Edge Cases:**
- Download restart during active game → controls re-hidden, then restored when complete
- Download modal displayed → controls are behind modal (z-index: 50 for modal) so visibility doesn't matter
- Edit mode toggle → check `allSoundsReady` flag before showing controls

---

## 2. Button Sizing in Settings

### Current State

The game already uses CSS custom properties for responsive button sizing:

```css
:root {
    --btn-size-desktop: 70px;
    --btn-size-tablet: 50px;
    --btn-size-mobile: 35px;
    --btn-action-size-desktop: 70px;
    --btn-action-size-tablet: 50px;
    --btn-action-size-mobile: 40px;
    --btn-font-size-desktop: 20px;
    --btn-font-size-tablet: 16px;
    --btn-font-size-mobile: 14px;
    --btn-action-font-size-desktop: 30px;
    --btn-action-font-size-tablet: 24px;
    --btn-action-font-size-mobile: 18px;
}

@media (max-width: 767px) { :root { --btn-size-desktop: var(--btn-size-mobile); ... } }
@media (min-width: 768px) and (max-width: 1199px) { :root { --btn-size-desktop: var(--btn-size-tablet); ... } }
@media (min-width: 1200px) { :root { --btn-size-desktop: var(--btn-size-desktop); ... } }
```

The `.d-btn` and `.btn-passive-action` classes already use these variables and have `transition: width 0.3s ease, height 0.3s ease, font-size 0.3s ease`.

### Implementation

**File:** `ordal.html` (Settings section) + new module `js/button-sizer.js`

#### Part A: Settings UI for Button Sizing

In Settings modal, add new setting row:

```html
<div class="setting-row">
    <label style="flex: 1;">Button Scale</label>
    <input type="range" id="btnScaleSlider" 
        min="10" max="150" value="100" 
        style="width: 80px; margin: 0 5px;"
        oninput="updateButtonScale(this.value)">
    <span id="btnScaleDisplay" style="width: 30px; text-align: right; font-size: 9px; color: #0af;">100%</span>
</div>
```

#### Part B: Button Sizer Module (js/button-sizer.js)

```javascript
// Global button scale state (default 100%)
window.buttonScalePercent = parseInt(localStorage.getItem('ordal_btn_scale') || '100');

function updateButtonScale(newPercent) {
    newPercent = Math.max(10, Math.min(150, parseInt(newPercent)));
    window.buttonScalePercent = newPercent;
    
    // Update display
    const display = document.getElementById('btnScaleDisplay');
    if (display) display.innerText = newPercent + '%';
    
    // Calculate scale factor (0.1 to 1.5)
    const scaleFactor = newPercent / 100;
    
    // Apply via CSS custom property (or inline styles)
    // Option 1: Use CSS variable (requires DOM override)
    document.documentElement.style.setProperty('--btn-size-scale', scaleFactor);
    
    // Option 2: Apply directly to all button elements (more reliable)
    const buttons = document.querySelectorAll('.d-btn, .btn-passive-action');
    buttons.forEach(btn => {
        // Store original dimensions in data attributes if not cached
        if (!btn.dataset.origWidth) {
            const style = window.getComputedStyle(btn);
            btn.dataset.origWidth = style.width;
            btn.dataset.origHeight = style.height;
            btn.dataset.origFontSize = style.fontSize;
        }
        
        // Calculate new dimensions
        const origPx = parseFloat(btn.dataset.origWidth);
        const newPx = origPx * scaleFactor;
        
        // Apply with transition (already in CSS)
        btn.style.setProperty('--btn-size-scale', scaleFactor, 'important');
        // Or directly:
        btn.style.width = newPx + 'px';
        btn.style.height = newPx + 'px';
        btn.style.fontSize = (parseFloat(btn.dataset.origFontSize) * scaleFactor) + 'px';
    });
    
    // Persist to localStorage
    try {
        localStorage.setItem('ordal_btn_scale', newPercent.toString());
    } catch (e) {}
}

function restoreButtonScale() {
    const saved = window.buttonScalePercent;
    if (saved !== 100) {
        updateButtonScale(saved);
    }
}

// Call on page load
window.addEventListener('load', restoreButtonScale);
```

**Key Design Decisions:**

- **Slider range: 10–150%** – Covers accessibility (smaller) and large touch targets (bigger)
- **Live update** – Changes apply immediately to on-screen buttons
- **Persistence** – Saved to localStorage as `ordal_btn_scale`
- **Works in both online and offline modes** – Scale is a UI preference, not mode-specific
- **Responsive** – Scale is applied on top of media-query-based sizing (cascades correctly)

**Edge Cases:**

- Button added after scale applied → `restoreButtonScale()` must re-apply to new elements, or use a MutationObserver
- Transition smoothness → CSS already has `transition` rule; scaling via CSS variables or inline style preserves it
- Very small scale (10%) → buttons may be hard to click; acceptable (user choice)

---

## 3. Offline Mode (No Login, Full Game, Co-op, Local Data)

### Architecture Overview

The game currently has:

- **Online mode** (current `ordal.html`):
  - Firebase authentication (login/signup)
  - Market, Shop, Online Ranking
  - Multiplayer via networking (assumed WebSocket or similar)
  
- **Offline mode** (new `ordal-offline.html`):
  - No login required
  - No market, shop, online ranking
  - Full access to all levels (1–∞) and all modes (easy/normal/hard)
  - Local co-op (same device, turn-based or simultaneous, assumed peer-to-peer or local networking)
  - Game data stored locally (localStorage + IndexedDB)

### File Structure

```
ordal-games/
├── index.html                    # NEW: Mode selector menu
├── ordal.html                    # EXISTING: Online mode (with login)
├── ordal-offline.html            # NEW: Offline mode (no login)
├── js/
│   ├── button-sizer.js           # NEW: Button scaling module
│   ├── mode-manager.js           # NEW: Online/Offline mode state
│   ├── offline-data-manager.js   # NEW: LocalStorage/IndexedDB for offline game state
│   └── ...existing
├── game/
│   ├── data.js                   # EXISTING: Shared game logic, auth, database
│   ├── downloader.js             # EXISTING: Sound/patch download (modified for visibility bug)
│   ├── offline-co-op.js          # NEW: Local co-op networking (Peer.js or WebRTC)
│   └── ...existing
├── css/
│   ├── style.css                 # EXISTING: Main styles
│   └── offline-overrides.css     # NEW: Offline-specific style adjustments
└── ...existing
```

### File: index.html (Mode Selector)

**Purpose:** Show two buttons, remember user's choice, auto-redirect.

```html
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
    <title>Dungeon Ordal - Mode Select</title>
    <link href="https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap" rel="stylesheet">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body, html { width: 100%; height: 100%; overflow: hidden; background-color: #050011; font-family: 'Press Start 2P', cursive; color: #fff; }
        
        .mode-container {
            position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
            display: flex; align-items: center; justify-content: center; 
            flex-direction: column; gap: 30px; padding: 20px;
            background: linear-gradient(135deg, #000 0%, #050011 100%);
        }
        
        h1 { font-size: 2.5rem; color: #00f3ff; text-shadow: 3px 3px 0 #d400ff, 0 0 20px #00f3ff; margin-bottom: 20px; }
        
        .mode-buttons { display: flex; gap: 20px; flex-wrap: wrap; justify-content: center; }
        
        .mode-btn {
            background: rgba(0, 0, 0, 0.7); color: #00f3ff; font-family: 'Press Start 2P', cursive; 
            font-size: 1rem; padding: 20px 40px; border: 3px solid #00f3ff; 
            cursor: pointer; text-transform: uppercase; box-shadow: 0 0 15px rgba(0, 243, 255, 0.5);
            transition: all 0.3s ease; border-radius: 4px;
            min-width: 200px;
        }
        
        .mode-btn:hover {
            background: #00f3ff; color: #000; box-shadow: 0 0 25px #00f3ff, inset 0 0 10px rgba(255, 255, 255, 0.2);
            transform: scale(1.05);
        }
        
        .mode-btn:active { transform: scale(0.95); }
        
        .mode-btn.online { border-color: #00f3ff; }
        .mode-btn.offline { border-color: #d400ff; color: #d400ff; }
        .mode-btn.offline:hover { background: #d400ff; color: #fff; box-shadow: 0 0 25px #d400ff; }
        
        .info-text { font-size: 0.6rem; color: #aaa; text-align: center; max-width: 400px; line-height: 1.6; margin-top: 40px; }
        
        @media (max-width: 768px) {
            h1 { font-size: 1.5rem; }
            .mode-btn { font-size: 0.8rem; padding: 15px 25px; min-width: 160px; }
            .info-text { font-size: 0.5rem; }
        }
    </style>
</head>
<body>
    <div class="mode-container">
        <h1>DUNGEON ORDAL</h1>
        <div class="mode-buttons">
            <button class="mode-btn online" onclick="selectMode('online')">🌐 ONLINE<br>(dengan login)</button>
            <button class="mode-btn offline" onclick="selectMode('offline')">📴 OFFLINE<br>(tanpa login)</button>
        </div>
        <div class="info-text">
            <strong>ONLINE:</strong> Login diperlukan, akses marketplace, ranking global.<br>
            <strong>OFFLINE:</strong> Tidak ada login, main semua level & mode, co-op lokal, simpan data di perangkat.
        </div>
    </div>
    
    <script>
        function selectMode(mode) {
            // Remember choice
            try {
                localStorage.setItem('ordal_last_mode', mode);
            } catch (e) {}
            
            // Redirect
            if (mode === 'online') {
                window.location.href = 'ordal.html';
            } else {
                window.location.href = 'ordal-offline.html';
            }
        }
        
        // Auto-redirect if previous mode remembered
        window.addEventListener('DOMContentLoaded', () => {
            try {
                const lastMode = localStorage.getItem('ordal_last_mode');
                if (lastMode === 'online' || lastMode === 'offline') {
                    selectMode(lastMode);
                }
            } catch (e) {}
        });
    </script>
</body>
</html>
```

### File: ordal-offline.html (Offline Game)

**Strategy:** Copy `ordal.html`, then:

1. Remove all Firebase/login UI elements
2. Remove market, shop, online ranking UI sections
3. Import offline data manager
4. Set a global flag `window.OFFLINE_MODE = true`
5. Conditionally load co-op module

```html
<!DOCTYPE html>
<html lang="id">
<head>
    <!-- Same as ordal.html -->
</head>
<body>
    <!-- Same structure as ordal.html, but: -->
    <!-- REMOVE: Login overlay, Market button, Shop button, Online Ranking section -->
    <!-- ADD: Local Co-op lobby UI (optional, for inviting friends on same device) -->
    
    <script>
        window.OFFLINE_MODE = true;
        window.firebaseReady = true; // Fake ready state to skip firebase init
    </script>
    
    <!-- Load offline modules instead of firebase -->
    <script src="js/mode-manager.js"></script>
    <script src="js/offline-data-manager.js"></script>
    <script src="game/offline-co-op.js"></script>
    
    <!-- Then load existing scripts (data.js, patch.js, etc.) -->
    <script src="game/data.js"></script>
    <script src="game/patch.js"></script>
    <!-- ... rest -->
</body>
</html>
```

### File: js/offline-data-manager.js (Local Game State)

**Purpose:** Store and retrieve player progress locally (levels, inventory, stats, co-op invites).

```javascript
// Offline data stored in localStorage + IndexedDB for large data (images, etc.)
const OFFLINE_DB_NAME = 'ordal_offline_game';
const OFFLINE_DB_VERSION = 1;

window.OfflineDataManager = {
    async init() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
            req.onerror = () => reject(req.error);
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
        const store = window._offlineDB.transaction('player', 'readwrite').objectStore('player');
        playerData.id = playerData.id || 'default_player';
        playerData.updatedAt = Date.now();
        return new Promise((resolve, reject) => {
            const req = store.put(playerData);
            req.onsuccess = () => resolve(playerData);
            req.onerror = () => reject(req.error);
        });
    },
    
    async getPlayerState() {
        const store = window._offlineDB.transaction('player', 'readonly').objectStore('player');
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
            modesUnlocked: ['easy', 'normal'], // Start with easy & normal, unlock hard
            levelProgress: {}, // { levelId: { completed: true, stars: 3, bestTime: 120 }, ... }
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
    },
    
    // Level progress
    async saveLevelResult(levelId, result) {
        const store = window._offlineDB.transaction('levels', 'readwrite').objectStore('levels');
        const data = { levelId, ...result, updatedAt: Date.now() };
        return new Promise((resolve, reject) => {
            const req = store.put(data);
            req.onsuccess = () => resolve(data);
            req.onerror = () => reject(req.error);
        });
    },
    
    async getLevelResult(levelId) {
        const store = window._offlineDB.transaction('levels', 'readonly').objectStore('levels');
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
        const store = window._offlineDB.transaction('coop_sessions', 'readwrite').objectStore('coop_sessions');
        return new Promise((resolve, reject) => {
            const req = store.put(session);
            req.onsuccess = () => resolve(sessionId);
            req.onerror = () => reject(req.error);
        });
    },
    
    async getCoopSession(sessionId) {
        const store = window._offlineDB.transaction('coop_sessions', 'readonly').objectStore('coop_sessions');
        return new Promise((resolve, reject) => {
            const req = store.get(sessionId);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    }
};

// Initialize on page load
window.addEventListener('load', () => {
    if (window.OFFLINE_MODE) {
        window.OfflineDataManager.init().catch(err => {
            console.error('Offline DB init failed:', err);
            // Fallback to localStorage only
            window.USE_LOCALSTORAGE_ONLY = true;
        });
    }
});
```

### File: game/offline-co-op.js (Local Co-op Networking)

**Purpose:** Handle local co-op multiplayer (same device, same network, or Peer.js for P2P).

**Strategy:**

- **Turn 1 (MVP)**: Local same-device co-op (alternating turns in turn-based mode)
- **Turn 2 (Future)**: LAN or Peer.js-based co-op for friends on same network

```javascript
window.OfflineCoOp = {
    isCoopSession: false,
    players: [], // Array of local players
    currentPlayerIndex: 0,
    
    async startCoopSession(numPlayers = 2) {
        this.players = [];
        for (let i = 0; i < numPlayers; i++) {
            this.players.push({
                id: 'player_' + i,
                name: 'Player ' + (i + 1),
                score: 0,
                ready: false
            });
        }
        this.isCoopSession = true;
        this.currentPlayerIndex = 0;
        
        // Save session
        const sessionId = await window.OfflineDataManager.createCoopSession(this.players);
        this.sessionId = sessionId;
        return sessionId;
    },
    
    nextPlayer() {
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
        this.updateUIForCurrentPlayer();
    },
    
    updateUIForCurrentPlayer() {
        const player = this.players[this.currentPlayerIndex];
        const hud = document.getElementById('hud');
        if (hud) {
            const playerNameEl = hud.querySelector('[data-player-name]');
            if (playerNameEl) {
                playerNameEl.textContent = player.name + ' - Turn';
            }
        }
    },
    
    endGame() {
        this.isCoopSession = false;
        // Show results
        const results = this.players.map((p, i) => `${p.name}: ${p.score}`).join('\n');
        alert('Co-op Results:\n' + results);
    }
};
```

### File: js/mode-manager.js (Online/Offline Mode State)

**Purpose:** Track and enforce mode-specific rules (disable login UI in offline, disable market/shop, etc.).

```javascript
window.ModeManager = {
    mode: 'online', // 'online' or 'offline'
    
    init() {
        this.mode = window.OFFLINE_MODE ? 'offline' : 'online';
        
        if (this.mode === 'offline') {
            this.disableOnlineFeatures();
        }
    },
    
    disableOnlineFeatures() {
        // Hide login UI
        const loginBtn = document.getElementById('btnLogin');
        if (loginBtn) loginBtn.classList.add('hidden');
        
        // Hide market/shop
        const marketBtn = document.getElementById('btnMarket');
        const shopBtn = document.getElementById('btnShop');
        const rankingBtn = document.getElementById('btnRanking');
        if (marketBtn) marketBtn.classList.add('hidden');
        if (shopBtn) shopBtn.classList.add('hidden');
        if (rankingBtn) rankingBtn.classList.add('hidden');
        
        // Show offline co-op lobby button
        const coopBtn = document.getElementById('btnCoopLobby');
        if (coopBtn) coopBtn.classList.remove('hidden');
    },
    
    isOnline() { return this.mode === 'online'; },
    isOffline() { return this.mode === 'offline'; }
};

// Initialize on load
window.addEventListener('load', () => {
    window.ModeManager.init();
});
```

### Design: Offline Game Data Structure

All offline game state is stored in IndexedDB with optional localStorage fallback:

```
Player Document:
{
  id: "default_player",
  name: "PlayerName",
  level: 1,
  coins: 100,
  inventory: [ { id: "sword_1", equipped: true }, ... ],
  skillsUnlocked: [ "fireball", "freeze", ... ],
  modesUnlocked: [ "easy", "normal", "hard" ],
  levelProgress: {
    "level_1_easy": { completed: true, stars: 3, bestTime: 120 },
    "level_1_normal": { completed: true, stars: 2, bestTime: 180 }
  },
  createdAt: 1234567890,
  updatedAt: 1234567890
}

Level Result Document:
{
  levelId: "level_1_easy",
  completed: true,
  stars: 3,
  score: 5000,
  bestTime: 120,
  attempts: 3,
  updatedAt: 1234567890
}

Co-op Session Document:
{
  sessionId: "coop_1234567890_xyz",
  players: [ { id: "player_0", name: "Player 1" }, ... ],
  createdAt: 1234567890,
  state: "lobby" | "playing" | "finished"
}
```

---

## 4. Index Menu (Mode Selector)

Already covered in **Section 3, File: index.html**.

### Integration Summary

| Feature | File | Key Logic |
|---------|------|-----------|
| Mode Selection | `index.html` | Two buttons, localStorage memory, auto-redirect |
| Online Redirect | `index.html` → `ordal.html` | Existing game, no changes needed |
| Offline Redirect | `index.html` → `ordal-offline.html` | New file, offline-specific UI/logic |
| Last Mode Memory | `localStorage: ordal_last_mode` | Checked on `index.html` load |

**UX Flow:**

1. User lands on `index.html`
2. `ordal_last_mode` is checked; if set, auto-redirect
3. If not set, show two buttons: ONLINE and OFFLINE
4. Click ONLINE → save to localStorage, redirect to `ordal.html`
5. Click OFFLINE → save to localStorage, redirect to `ordal-offline.html`
6. Next visit → automatically redirect to last-selected mode
7. User can click "BACK TO MENU" in-game to return to `index.html` and select the other mode

---

## Cross-Feature Integration Points

### Button Sizing (Feature 2) × Offline Mode (Feature 3)

- Button scale is applied equally in both `ordal.html` and `ordal-offline.html`
- Settings in both modes save/load from same localStorage key: `ordal_btn_scale`
- Result: Switching between online and offline preserves user's button size preference

### Button Visibility (Feature 1) × Button Sizing (Feature 2)

- Button visibility uses `.controls-hidden` class
- Button sizing uses inline style/CSS variable
- These are orthogonal (don't conflict)
- When download completes: visibility is restored AND any user-set scale is reapplied

### Offline Mode (Feature 3) × Index Menu (Feature 4)

- Index menu (`index.html`) is the entrypoint
- Redirects to `ordal.html` (online) or `ordal-offline.html` (offline)
- Last mode is remembered in localStorage
- Offline mode can have a "Back to Menu" button to allow mode switching

---

## Technical Stack & Dependencies

| Component | Technology | Notes |
|-----------|-----------|-------|
| Button Sizing | CSS variables, vanilla JS | No external dependencies |
| Offline Data | IndexedDB + localStorage | Native browser APIs |
| Co-op Networking (MVP) | Same-device turn-based | No external dependencies |
| Co-op Networking (Future) | Peer.js or similar P2P | Optional future enhancement |
| Mode Selection | HTML + vanilla JS | No external dependencies |
| Button Visibility Fix | Vanilla JS + CSS | No external dependencies |

---

## Testing & Edge Cases

### Button Visibility Bug
- [ ] Download 100% → buttons visible immediately (no race condition)
- [ ] Edit mode + download in progress → buttons hidden correctly
- [ ] Download restart → buttons hidden, then restored when complete
- [ ] Mobile + tablet + desktop → all screen sizes

### Button Sizing
- [ ] Scale 10% → buttons very small but functional
- [ ] Scale 150% → buttons very large, may overlap
- [ ] Switch between online/offline → scale persists
- [ ] New buttons added dynamically → scale applies
- [ ] Transition smoothness verified

### Offline Mode
- [ ] No Firebase errors when `firebaseReady = true` and offline
- [ ] All levels accessible (1 through max)
- [ ] All difficulty modes accessible (easy, normal, hard)
- [ ] Game progress saved to IndexedDB
- [ ] Co-op session created with correct player count
- [ ] Player data persists after page reload
- [ ] Cannot access market/shop/online ranking (UI hidden)

### Index Menu
- [ ] First visit → no auto-redirect, show two buttons
- [ ] Select ONLINE → redirect, localStorage set
- [ ] Select OFFLINE → redirect, localStorage set
- [ ] Second visit → auto-redirect to last mode
- [ ] "Back to Menu" button → return to `index.html`
- [ ] Clear localStorage → reset to button selection

### Integration
- [ ] Switch online → offline → online → button scale persists
- [ ] Offline mode: buttons visible, scale applied
- [ ] Edit mode in offline → buttons can be repositioned and scaled
- [ ] Multi-player co-op in offline → no Firebase calls, local only

---

## Implementation Phases

### Phase 1: Critical (Blocking User Play)
1. **Fix Button Visibility Bug** (Section 1)
   - Remove `.hidden` logic, add `.controls-hidden` class
   - Update `updateSoundVisibilityUI()` in downloader.js
   - Update `toggleEditMode()` to check `allSoundsReady`
   
2. **Index Menu + Offline HTML Stub** (Section 4 + 3a)
   - Create `index.html` with mode selector
   - Create `ordal-offline.html` as copy of `ordal.html` with Firebase calls stubbed
   - Set `window.OFFLINE_MODE` and `window.firebaseReady = true`

### Phase 2: Features (Enhance User Experience)
3. **Button Sizing in Settings** (Section 2)
   - Create `js/button-sizer.js` module
   - Add slider to Settings modal
   - Apply scale to button elements

4. **Offline Data Manager** (Section 3c)
   - Create `js/offline-data-manager.js`
   - Initialize IndexedDB on page load
   - Integrate with game state saving (patch.js / data.js)

5. **Mode Manager** (Section 3d)
   - Create `js/mode-manager.js`
   - Hide online-only UI in offline mode
   - Show offline-specific UI (co-op lobby)

6. **Co-op Module** (Section 3e)
   - Create `game/offline-co-op.js` (MVP: same-device turn-based)
   - Add co-op lobby UI in `ordal-offline.html`
   - Integrate with player state

### Phase 3: Polish (Future)
- P2P co-op via Peer.js
- Offline asset preloading
- Sync when going back online (future feature)
- Cloud save/load for offline progress

---

## Files to Modify / Create

### Modify (Existing)
- `ordal.html` – Fix button visibility, add button sizer slider, update script tags
- `game/downloader.js` – Fix visibility bug (`.controls-hidden` instead of `.hidden`)

### Create (New)
- `index.html` – Mode selector menu
- `ordal-offline.html` – Offline game version
- `js/button-sizer.js` – Button scaling module
- `js/mode-manager.js` – Online/offline state management
- `js/offline-data-manager.js` – Local game state storage
- `game/offline-co-op.js` – Local co-op logic
- `css/offline-overrides.css` – Offline-specific styles (optional)

---

## Assumptions & Open Questions

1. **Co-op Implementation**: Assumed same-device turn-based for MVP. If real-time co-op is required, design needs Peer.js/WebRTC and significant changes.
2. **Login UI Removal**: Assumed all Firebase/login UI can be safely hidden without breaking the game. Verify no hard dependencies.
3. **Sound/Patch Download**: Offline mode may still need sounds. Design assumes sounds are cached from first online session, or downloaded separately in offline mode.
4. **Level/Mode Unlocking**: Assumed all levels and modes are unlocked by default in offline mode (simpler for MVP). If progression unlock is required, add logic to `offline-data-manager.js`.
5. **Market/Shop Items**: Assumed items can be pre-seeded or generated locally in offline mode (no server lookup needed).
6. **Networking for Co-op**: Assumed same-device only for MVP. If LAN/P2P is required, add Peer.js dependency and signaling server.

---

## Success Criteria

1. ✅ Buttons are visible after 100% download completes (no flicker, no race condition)
2. ✅ Users can adjust button size 10–150% in Settings
3. ✅ Offline mode has no login flow, full level access, local data persistence
4. ✅ Index menu shows two buttons, remembers last choice, auto-redirects
5. ✅ Button size setting persists across online/offline switches
6. ✅ Co-op session can be created with 2+ local players
7. ✅ No errors from missing Firebase in offline mode
8. ✅ Edit mode (button repositioning) works in offline mode
9. ✅ All UI elements (buttons, settings, menu) responsive on mobile and desktop
10. ✅ Game progress is saved to IndexedDB in offline mode (survives page reload)
