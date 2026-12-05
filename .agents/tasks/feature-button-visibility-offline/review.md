# Button visibility, button sizing, offline mode with co-op, and index menu

Buttons now remain visible after 100% load on mobile and desktop through a `.controls-hidden` state managed by the downloader. A new button sizer module lets users scale buttons 10–150% via a Settings slider, persisting choices in localStorage. Offline mode is implemented as a parallel entry point (ordal-offline.html) that sets `window.OFFLINE_MODE = true` before script load, which gates online features, enables co-op, and uses IndexedDB for local progress. An index menu (index.html) detects the last-used mode and auto-redirects, with fallback validation to handle missing files. All changes maintain backward compatibility with online mode.

**Watch for:** Button visibility state coordination between downloader and edit mode; potential race conditions in scale restoration during slow page load; IndexedDB quota limits for offline data; unhandled localStorage failures on private/incognito browsers.

**Verdict**: NEEDS_CHANGES

## High-level view

The button visibility fix centralizes state management in downloader.js, which applies a `.controls-hidden` class when sounds aren't ready and removes it at 100%. The edit mode system in ordal.html respects this state: in production, it only shows controls for editing if sounds are ready, but DEV_MODE bypasses this guard for testing. The coordination is documented but not enforced by observers or callbacks, leaving a potential gap if one state changes without notifying the other.

Button sizing works by polling for the DOM-ready buttons, capturing their responsive dimensions, and scaling them relative to that baseline. On device rotation or window resize, cached dimensions clear to recalculate the scale for the new breakpoint. The polling approach (up to 10 seconds, 500ms intervals) is robust for slow devices but adds latency at startup. Scale preference persists in localStorage and applies on page load.

Offline mode is structurally cleanest at the entry point: ordal-offline.html sets OFFLINE_MODE before any game scripts load, then loads mode-aware modules (mode-manager, offline-data-manager, offline-co-op) that check that flag on initialization. This avoids split initialization logic scattered across the codebase. mode-manager hides login/marketplace UI by ID and shows an offline co-op button. Data persists to IndexedDB with fallback to localStorage. Co-op is local turn-based: players on the same device take turns with input locking and action queues to prevent simultaneous input.

The index.html menu validates target files exist before redirecting (using async HEAD fetch), remembers the user's last choice in localStorage, and clears invalid saved modes gracefully. This prevents 404 loops if game files are missing or misdeployed.

<details>
<summary>Issues (6)</summary>

1. **Button visibility race: downloader vs edit mode** — downloader.js and ordal.html manage `.controls-hidden` independently. If edit mode is toggled while sounds download completes, the state could become inconsistent. Neither module observes the other's changes.

2. **Scale restore polling timeout race** — button-sizer polls for buttons up to 10 seconds. If buttons are added after that window closes (e.g., slow async game initialization), they won't be scaled. Buttons added dynamically during gameplay via mutation observer are captured, but the initial grace period is fixed.

3. **Co-op session recovery data schema mismatch** — offline-co-op.js creates sessions with `players`, `currentPlayerIndex`, `sessionId`; offline-data-manager stores with `sessionId, players, createdAt, state, updatedAt`. The schema is compatible but not identical. If recovery code runs before all updates sync, stale state could persist.

4. **IndexedDB quota and silent failure** — offline-data-manager catches init errors and sets `window.USE_LOCALSTORAGE_ONLY = true`, but no code path actually checks this flag. If IndexedDB init fails, data silently falls back to localStorage (which is not set up for it), causing data loss on page reload. No warning to the user.

5. **Incognito/private browser mode not detected** — localStorage.setItem() will throw in private mode. Code wraps this in try/catch, so it doesn't error, but users won't get persistence or mode-remember. No feedback that their data/choices won't persist.

6. **MutationObserver auto-disconnect heuristic** — button-sizer observer disconnects after 1 hour of continuous gameplay. If the game is still running (e.g., a long co-op session), the observer stops tracking new buttons. This is documented but could be surprising in edge cases.

</details>

<details>
<summary>Details</summary>

### Button visibility state coordination (confirmed)

Downloader.js and toggleEditMode in ordal.html independently manage the `.controls-hidden` class on the same element. If a user exits edit mode while downloader completes sound download at the same frame, the two modules race to set class state. No event or observer links them (lines 3797–3820 in ordal.html show no coordination). The race is likely benign either way, but it's a maintenance risk if either implementation changes.

### Scale restoration on slow page load (confirmed)

button-sizer.js polls for buttons up to 10 seconds at 500ms intervals. If game initialization is slower (e.g., large assets on slow networks), buttons added after the polling window won't be scaled. The user sees buttons stuck at 100% despite having saved 120%. MutationObserver captures buttons added during gameplay, but only until the observer auto-disconnects after 1 hour. A retry mechanism on first button interaction would handle the timeout gap.

### IndexedDB failure fallback not implemented (confirmed)

offline-data-manager.js sets `window.USE_LOCALSTORAGE_ONLY = true` if IndexedDB init fails, but savePlayerState and other methods don't check this flag—they just return if `window._offlineDB` is null. Data is silently discarded instead of falling back to localStorage. This causes data loss on devices where IndexedDB is disabled or quota-limited. No warning to the user.

### Co-op session consistency during recovery (likely)

offline-data-manager's `updateCoopSession()` merges updates into a stored session, but if a co-op session is mid-update (player score incremented, turn advanced) and recovery is triggered before updateCoopSession flushes to IndexedDB, the restored session sees the old state. A stricter flush model (e.g., write on every player action, not arbitrary updates) would reduce confusion.

</details>

<details>
<summary>File map</summary>

- **index.html** — New mode selection menu. Two buttons (online/offline) with async file validation, localStorage mode remember, and auto-redirect.
- **ordal-offline.html** — New offline mode entry point. Sets OFFLINE_MODE flag before scripts load, loads offline modules, then reuses main game scripts.
- **js/button-sizer.js** — New module. Scales buttons 10–150%, polls for DOM readiness, persists to localStorage, recalculates on resize/rotation, starts MutationObserver for dynamic buttons.
- **js/mode-manager.js** — New module. Checks OFFLINE_MODE flag, hides online UI elements by ID, updates page title, logs what was hidden.
- **js/offline-data-manager.js** — New module. Opens IndexedDB, stores player progress and co-op sessions, exports/imports player data as JSON, shows dismissible data persistence warning.
- **game/offline-co-op.js** — New module. Manages local co-op players, enforces turn order, locks input during turns, queues conflicting actions, displays turn notifications, provides session recovery.
- **game/downloader.js** — Modified. Added `.controls-hidden` class management in updateSoundVisibilityUI(): adds class when sounds not ready, removes when ready.
- **ordal.html** — Modified. toggleEditMode() now checks download state: in production, shows controls for editing only if allSoundsReady or DEV_MODE; on exit, restores hidden state if download incomplete. Added script tags for new modules in HTML head.

[Full diff available in git](https://github.com/ordal-games/ordal-games).

</details>

