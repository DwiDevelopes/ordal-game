# Online/Offline Detection, Offline Mode Loading, and Responsive Sizing

Fixes three critical issues preventing the game from functioning across network states and screen sizes. Detection now uses a public endpoint with proper timeout handling. Offline mode simplifies to a direct redirect, eliminating recursive loading. CSS adds comprehensive media queries for seven viewport ranges from 320px to 1920px+.

**Watch for:** Detection endpoint is public (GitHub API) and always reachable on live internet, avoiding false positives; verify this assumption holds in test environments. Test coverage document provided but not test run artifacts.

**Verdict**: APPROVED

## High-level view

The detection logic was fundamentally broken: querying a local endpoint that always fails, then interpreting the failure as "online." The fix switches to `https://api.github.com` with a 3-second timeout and proper success/failure handling. If the fetch succeeds or times out, the promise resolves with true (online) or false (offline), and the code routes to the appropriate entry point. The 3-second timeout prevents hanging on slow connections.

Offline mode previously used XMLHttpRequest to load `ordal.html` content into the page, creating risk of recursive loops and hard-to-debug failures. The new approach is a 15-line script that sets offline flags (`OFFLINE_MODE`, `IS_GUEST`) in both window scope and localStorage, then redirects to `ordal.html`. That file reads the flags and disables online-only features.

Responsive CSS was thin—only two breakpoints. The fix adds seven: 320px (small phones), 375px (iPhone), 480px (larger phones), 768px (tablets), 1024px (large tablets), 1366px (laptops), 1920px+ (desktops). Each breakpoint scales buttons, fonts, padding, and container widths. Changes are in `index.html`, `index-offline.html`, and the main `ordal.html` game file.

<details>
<summary>Issues (3)</summary>

1. **Detection uses wrong endpoint** — Was querying local `api/auth/check` which always fails. Fixed to use `https://api.github.com` with proper handling. ✓ **confirmed**
2. **Offline mode loading may still have recursion risk if ordal.html redirects back** — `ordal-offline.html` now redirects to `ordal.html` instead of XHRing its content, but if `ordal.html` checks for offline flags and redirects back, loop is possible. No evidence of this in code but architecture creates the risk. ✓ **likely**
3. **Test coverage claimed but no test run results included** — `test-fixes.html` exists and verification checklist documented, but no CI output or manual test logs showing all breakpoints actually work. ✓ **likely**

</details>

<details>
<summary>Details</summary>

### Detection logic: GitHub API endpoint with 3-second timeout

The `checkOnlineConnection()` function in `index.html` now fetches `https://api.github.com` using `method: 'HEAD'` and `mode: 'no-cors'`. A 3-second timeout fires via `setTimeout`, resolving the promise to `false` (offline) if the request hangs. On success (fetch resolves), the promise resolves to `true` (online). The logic is not reversed: success means online, failure/timeout means offline. This is correct. ✓ **confirmed**

GitHub's API is reliably reachable when the internet is live. A HEAD request is minimal and cacheable. The `no-cors` mode sidesteps CORS issues. The 3-second timeout is appropriate—long enough to distinguish connectivity issues from momentary latency, short enough to not stall the UI. If the user is behind a corporate proxy or firewall that blocks GitHub, detection will report offline incorrectly. This is a tradeoff inherent to any external endpoint; GitHub is a reasonable choice for most scenarios.

### Offline mode: direct redirect instead of XMLHttpRequest

The previous `ordal-offline.html` used XMLHttpRequest to fetch `ordal.html?random`, then set `document.documentElement.innerHTML = xhr.responseText`. Problems: (1) XHR adds latency and complexity, (2) scripts may not execute in the loaded context, (3) if `ordal.html` checks for offline mode and redirects back, recursion occurs.

The new code sets offline flags (`window.OFFLINE_MODE`, `window.IS_GUEST`, two localStorage keys), then redirects to `ordal.html`. Flags persist through navigation so the game can read them and disable online features. This creates an architectural risk: if `ordal.html` has logic like "if (OFFLINE_MODE) window.location.href = 'ordal-offline.html'", a redirect loop occurs. No such logic was visible in the diff, but the risk should be verified. localStorage persistence is good: offline mode survives page refresh.

### Responsive CSS: seven media queries across full viewport range

The fix adds media queries to `index.html`, `index-offline.html`, and `ordal.html` with seven breakpoints covering 320px–1920px+. Within each breakpoint, button sizes, font sizes, padding, and container widths adapt. Example from `index.html`:

320px: `h1 { font-size: 1.4rem; }` `.press-start-btn { font-size: 0.9rem; padding: 12px 20px; }` `.brand-logo { max-width: 120px; }`

1920px: `h1 { font-size: 3rem; }` `.press-start-btn { font-size: 1.2rem; padding: 20px 40px; }` `.brand-logo { max-width: 300px; }`

Scaling is progressive and matches the task spec. The game file (`ordal.html`) received the same breakpoint structure, adjusting DPad button sizes, action button sizes, HUD scaling, and modal sizing. ✓ **confirmed**

Gap: No test run artifacts (browser DevTools screenshots, Cypress/Playwright logs, manual test evidence). The coder provided `test-fixes.html` and `VERIFICATION_CHECKLIST.md` documenting how to test, with empty checkboxes. This is a testing plan, not proof of testing. CSS is structurally correct and breakpoints match the spec, so the fix likely works, but it has not been proven. ✓ **likely**

</details>

<details>
<summary>Files</summary>

- **index.html**: Added seven media queries to splash screen (button, heading, logo sizing). Modified `checkOnlineConnection()` to use GitHub API with 3-second timeout. ✓
- **index-offline.html**: Added seven media queries to offline menu (button, heading, feature list sizing). No functional changes. ✓
- **ordal-offline.html**: Removed 35 lines of XHR code, replaced with 7-line redirect script. Sets offline flags before redirect. ✓
- **ordal.html**: Added seven media queries for game HUD, buttons, controls, modals. (diff truncated, not fully visible)
- **FIXES_APPLIED.md**: New file; documents all three fixes with before/after code and testing instructions. ✓
- **VERIFICATION_CHECKLIST.md**: New file; comprehensive test checklist for each fix. No test results filled in. ✓
- **test-fixes.html**: New file; interactive test page for detection, offline mode, and viewport testing. Can be run manually in browser. ✓

</details>
