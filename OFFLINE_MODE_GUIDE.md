# Ordal Games - Online/Offline Mode Guide

## Overview

Ordal Games sekarang mendukung **dua mode** yang terpisah:

1. **ONLINE MODE** - Dengan login, market, ranking, akun management
2. **OFFLINE MODE** - Tanpa login, hanya solo & co-op, guest account

## File Structure

### Entry Points
- **`index.html`** - Menu utama (splash screen + mode detection)
  - Shows download progress
  - Auto-detects online/offline
  - Redirects ke ordal.html (online) atau index-offline.html (offline)

- **`index-offline.html`** - Menu offline mode
  - Shows offline features
  - "Playing as GUEST" badge
  - Buttons: Start Game, Settings, Back to Mode Select

### Game Files
- **`ordal.html`** - Main game (online mode)
  - Full features with login, market, ranking
  - Loads `game/offline-mode-manager.js` untuk check mode

- **`ordal-offline.html`** - Offline mode wrapper
  - Sets `window.OFFLINE_MODE = true` flags
  - Loads ordal.html dengan offline restrictions

### Game Modules
- **`game/offline-mode-manager.js`** - Manages offline vs online features
  - Hides: Market, Logout, Ranking, Account buttons
  - Shows only: Solo, Co-op, Settings
  - Manages local data persistence
  - Guest badge & warnings

- **`game/offline-co-op.js`** - Local co-op for 2 players
  - Turn-based input validation
  - Input block feedback notifications
  - Score & health tracking

- **`game/offline-data-manager.js`** - Local storage management
  - Stores progress in localStorage + IndexedDB
  - Export/import game data
  - Data persistence warnings

## User Flow

### Online Mode
```
index.html
  ↓ (download progress)
  ↓ (auto-detect: online)
  ↓
ordal.html (login screen)
  ↓
Main Menu (Solo, Co-op, Market, Ranking, Account)
  ↓
Game Play
```

### Offline Mode
```
index.html
  ↓ (download progress)
  ↓ (auto-detect: offline)
  ↓
index-offline.html (offline menu)
  ↓ (START GAME button)
  ↓
ordal-offline.html (sets flags)
  ↓
ordal.html (but with offline restrictions)
  ↓
Main Menu (Solo, Co-op, Settings only)
  ↓
Game Play (as Guest)
```

## Features by Mode

### ONLINE MODE
✓ Login dengan Google Account
✓ Account Management
✓ Badge Market
✓ Online Ranking / Leaderboard
✓ Cloud save (future)
✓ Multiplayer Online (future)

### OFFLINE MODE
✓ Play as Guest (tanpa login)
✓ Solo Mode - Main sendirian
✓ Co-op Mode - Main berdua (local)
✓ All Levels Unlocked
✓ All Game Modes (Easy, Normal, Hard)
✓ Settings (button size, sound, effects)
✓ Local data persistence (localStorage)

✗ No Market
✗ No Ranking
✗ No Account Management
✗ No Logout button
✗ No Cloud features

## Settings in Offline Mode

In Settings panel, offline mode shows:

1. **Button Size Slider** (10-150%)
   - Adjust button size on-the-fly
   - Persists to localStorage

2. **Sound Toggle**
   - Enable/disable sound effects

3. **Patch Effects Toggle**
   - Enable/disable visual effects

4. **Guest Account Info**
   - Shows "Playing as Guest"
   - Local data storage warning
   - Export/Import game data options

## Data Persistence

### Offline Mode Data Storage
```javascript
localStorage: {
  'ordal_offline_mode': 'true',
  'ordal_is_guest': 'true',
  'ordal_offline_progress': '{"level": X, ...}',
  'ordal_offline_stats': '{"score": X, ...}',
  'ordal_coop_sessions': '[{...}, {...}]'
}
```

### Warning
⚠️ Game data in offline mode is stored **locally on device**
- If you clear browser data → Progress LOST
- If you delete cookies → Progress LOST
- Export data regularly via Settings → Export Game Data

### Export/Import
Players can:
- Export: Settings → Export Game Data (downloads JSON file)
- Import: Settings → Import Game Data (upload JSON file)

## Auto-Detection

When user clicks "Press Start" in `index.html`:

1. **Show download progress** (simulated)
2. **Check online connection**
   - Attempts to fetch from `api/auth/check`
   - Timeout: 3 seconds
   - If success → redirect to `ordal.html` (online)
   - If fail → redirect to `index-offline.html` (offline)

3. **Save detection result**
   - `localStorage['ordal_mode_detected']` = 'online' or 'offline'
   - `localStorage['ordal_last_detection']` = ISO timestamp

### Fallback
If detection fails: defaults to **OFFLINE MODE** (safe fallback)

## Browser Console Logs

### Online Mode
```
🌐 Online Mode Activated
```

### Offline Mode
```
🔌 Offline Mode Activated - Guest Player
✓ Hidden: btnMarket
✓ Hidden: btnLogout
✓ Hidden: btnRanking
✓ Hidden: btnAccount
✓ Offline data persistence initialized
✓ Local co-op enabled for offline mode
✓ Guest badge added to menu
```

## Testing Checklist

- [ ] index.html shows splash screen
- [ ] Download progress bar animates
- [ ] Mode detection works (online/offline)
- [ ] Online mode redirects to ordal.html
- [ ] Offline mode redirects to index-offline.html
- [ ] index-offline.html shows "Playing as GUEST" badge
- [ ] START GAME button works
- [ ] Settings button opens settings
- [ ] BACK button returns to mode select
- [ ] Offline game loads with only Solo/Co-op buttons
- [ ] No Market/Ranking/Logout buttons visible in offline
- [ ] Guest badge visible in menu
- [ ] Button size slider works in Settings
- [ ] Data persists to localStorage
- [ ] Export/Import works
- [ ] Mobile buttons scale correctly
- [ ] Co-op mode works with 2 players
- [ ] Data warning shows on first offline play

## Troubleshooting

### "Cannot load offline game"
- Check browser console for errors
- Verify `ordal.html` exists and loads
- Clear browser cache and reload

### Offline mode shows online features
- Clear localStorage: `localStorage.clear()`
- Reload page
- Check that `offline-mode-manager.js` loads after `ordal.html`

### Data not persisting
- Check if browser allows localStorage
- Verify not in private/incognito mode
- Check localStorage quota (5-10MB limit)

### Co-op not working
- Requires 2 players on same device (local co-op)
- Both must be in same game session
- If input blocked, check console for `inputLocked` logs

## Future Enhancements

- [ ] Cloud save sync when online
- [ ] Session resume after crash
- [ ] Remote co-op (network-based)
- [ ] Offline achievements
- [ ] Data import from online to offline
