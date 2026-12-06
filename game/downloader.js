// --- ORDAL GAMES: INTERNAL DOWNLOADER ("DOWNLOAD DALEMAN") ---
// Mendeteksi file sound & patch di website, mendownload ke IndexedDB + Cache API + Blob URL,
// agar tidak download ulang di mobile maupun desktop setelah 100% terdownload.

(function () {
    const CACHE_NAME = 'ordal-daleman-v2';
    const IDB_NAME = 'ordal_daleman_idb';
    const IDB_STORE = 'files';
    const STATE_KEY = 'ordal_download_state_v2';

    window.allSoundsReady = false;
    window.ORDAL_SOUND_BLOBS = window.ORDAL_SOUND_BLOBS || {};

    const MANIFEST = [
        // --- BGM & EVENT AUDIO ---
        { url: 'sound/mountain.mp3', type: 'sound', label: 'BGM Default (Mountain)' },
        { url: 'event/sunset/audio/bgm.mp3', type: 'sound', label: 'BGM Login (Sunset)' },
        { url: 'event/sunset/audio/Bridge_of_Glass.mp3', type: 'sound', label: 'BGM Title (Bridge of Glass)' },
        { url: 'event/Ramdhan/audio/bgm.mp3', type: 'sound', label: 'BGM Event Ramadhan' },

        // --- UI & GACHA SOUNDS ---
        { url: 'assets/sound/bel.mp3', type: 'sound', label: 'SFX Bel' },
        { url: 'assets/sound/click.mp3', type: 'sound', label: 'SFX Click UI' },
        { url: 'assets/sound/gacha_result.mp3', type: 'sound', label: 'SFX Gacha Result' },
        { url: 'assets/sound/gacha_roll.mp3', type: 'sound', label: 'SFX Gacha Roll' },
        { url: 'assets/sound/kaching.mp3', type: 'sound', label: 'SFX Kaching' },

        // --- PLAYER SKILL SOUNDS ---
        { url: 'sound/player/fireball.mp3', type: 'sound', label: 'Skill Fireball' },
        { url: 'sound/player/freeze.mp3', type: 'sound', label: 'Skill Freeze' },
        { url: 'sound/player/chain.mp3', type: 'sound', label: 'Skill Chain Lightning' },
        { url: 'sound/player/confuse.mp3', type: 'sound', label: 'Skill Confuse' },
        { url: 'sound/player/shield.mp3', type: 'sound', label: 'Skill Shield' },
        { url: 'sound/player/teleport.mp3', type: 'sound', label: 'Skill Teleport' },
        { url: 'sound/player/speed.mp3', type: 'sound', label: 'Skill Speed' },
        { url: 'sound/player/dash.mp3', type: 'sound', label: 'Skill Dash' },
        { url: 'sound/player/kamikaze.mp3', type: 'sound', label: 'Skill Kamikaze' },
        { url: 'sound/player/phantom.mp3', type: 'sound', label: 'Skill Phantom' },
        { url: 'sound/player/miner.mp3', type: 'sound', label: 'Skill Miner' },
        { url: 'sound/player/magnet.mp3', type: 'sound', label: 'Skill Magnet' },
        { url: 'sound/player/timestop.mp3', type: 'sound', label: 'Skill Time Stop' },
        { url: 'sound/player/decoy.mp3', type: 'sound', label: 'Skill Decoy' },
        { url: 'sound/player/hack.mp3', type: 'sound', label: 'Skill Hack' },
        { url: 'sound/player/push.mp3', type: 'sound', label: 'Skill Push' },

        // --- ENEMY VOICES ---
        { url: 'sound/enemy/enemy_speed.mp3', type: 'sound', label: 'Enemy Voice Speed' },
        { url: 'sound/enemy/enemy_ghost.mp3', type: 'sound', label: 'Enemy Voice Ghost' },
        { url: 'sound/enemy/enemy_breaker.mp3', type: 'sound', label: 'Enemy Voice Breaker' },
        { url: 'sound/enemy/enemy_blink.mp3', type: 'sound', label: 'Enemy Voice Blink' },

        // --- PINK LADY & GAME EVENTS ---
        { url: 'sound/events/pink_freed.mp3', type: 'sound', label: 'Pink Lady Freed' },
        { url: 'sound/events/pink_die.mp3', type: 'sound', label: 'Pink Lady Die' },
        { url: 'sound/events/pink_win.mp3', type: 'sound', label: 'Pink Lady Win' },
        { url: 'sound/events/pink_skill.mp3', type: 'sound', label: 'Pink Lady Skill' },
        { url: 'sound/events/gameover.mp3', type: 'sound', label: 'Event Game Over' },
        { url: 'sound/events/levelup.mp3', type: 'sound', label: 'Event Level Up' },
        { url: 'sound/events/locked.mp3', type: 'sound', label: 'Event Locked' },

        // --- CORE SFX ---
        { url: 'sound/step.mp3', type: 'sound', label: 'SFX Step' },
        { url: 'sound/coin.mp3', type: 'sound', label: 'SFX Coin / Key' },
        { url: 'sound/die.mp3', type: 'sound', label: 'SFX Die' },
        { url: 'sound/door.mp3', type: 'sound', label: 'SFX Door' },
        { url: 'sound/win.mp3', type: 'sound', label: 'SFX Win' },
        { url: 'sound/powerup.mp3', type: 'sound', label: 'SFX Powerup' },
        { url: 'sound/laser.mp3', type: 'sound', label: 'SFX Laser' },
        { url: 'sound/gunshot.mp3', type: 'sound', label: 'SFX Gunshot' },
        { url: 'sound/eraser.mp3', type: 'sound', label: 'SFX Eraser' },
        { url: 'sound/card_flip.mp3', type: 'sound', label: 'SFX Card Flip' },
        { url: 'sound/clisk.mp3', type: 'sound', label: 'SFX Button Click' },

        // --- WAR SUPPORT SOUNDS ---
        { url: 'sound/war/jet_flyby.wav', type: 'sound', label: 'War Jet Flyby' },
        { url: 'sound/war/bomb_drop.wav', type: 'sound', label: 'War Bomb Explosion' },
        { url: 'sound/war/heli_drop.wav', type: 'sound', label: 'War Helicopter' },
        { url: 'sound/war/car_shoot.wav', type: 'sound', label: 'War Car Shoot' },
        { url: 'sound/war/tank_shoot.wav', type: 'sound', label: 'War Tank Cannon' },
        { url: 'sound/war/ally_deploy.wav', type: 'sound', label: 'War Ally Deploy' },
        { url: 'sound/war/ally_skill.wav', type: 'sound', label: 'War Ally Skill' },
        { url: 'sound/war/radar_scan.mp3', type: 'sound', label: 'War Radar Scan (MP3)' },
        { url: 'sound/war/tank_drop.mp3', type: 'sound', label: 'War Tank Parachute (MP3)' },
        { url: 'sound/war/car_drop.mp3', type: 'sound', label: 'War Car Parachute (MP3)' },

        // --- PATCH & SCRIPT FILES ---
        { url: 'game/patch.js', type: 'patch', label: 'Patch Engine (patch.js)' },
        { url: 'game/data.js', type: 'patch', label: 'Core Data & Auth (data.js)' },
        { url: 'js/flip.js', type: 'patch', label: 'Flipbook Patch (flip.js)' },
        { url: 'js/galllery.js', type: 'patch', label: 'Gallery Patch (galllery.js)' }
    ];

    const state = {
        isDownloading: false,
        isChecking: false,
        total: MANIFEST.length,
        completed: 0,
        bytesLoaded: 0,
        currentFile: '',
        items: MANIFEST.map(m => ({
            ...m,
            status: 'pending',
            size: 0
        })),
        pendingPlayCallback: null
    };

    function formatBytes(bytes) {
        if (!bytes || bytes <= 0) return '0 KB';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }

    // --- IndexedDB Helper (works on HTTP mobile LAN, localhost, and HTTPS) ---
    let _idbPromise = null;
    function openIDB() {
        if (_idbPromise) return _idbPromise;
        _idbPromise = new Promise((resolve) => {
            if (!('indexedDB' in window)) return resolve(null);
            try {
                const req = indexedDB.open(IDB_NAME, 1);
                req.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains(IDB_STORE)) {
                        db.createObjectStore(IDB_STORE);
                    }
                };
                req.onsuccess = (e) => resolve(e.target.result);
                req.onerror = () => resolve(null);
            } catch (e) {
                resolve(null);
            }
        });
        return _idbPromise;
    }

    async function idbGet(key) {
        const db = await openIDB();
        if (!db) return null;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(IDB_STORE, 'readonly');
                const req = tx.objectStore(IDB_STORE).get(key);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => resolve(null);
            } catch (e) {
                resolve(null);
            }
        });
    }

    async function idbPut(key, blob) {
        const db = await openIDB();
        if (!db) return false;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(IDB_STORE, 'readwrite');
                const req = tx.objectStore(IDB_STORE).put(blob, key);
                req.onsuccess = () => resolve(true);
                req.onerror = () => resolve(false);
            } catch (e) {
                resolve(false);
            }
        });
    }

    async function openCacheSafe() {
        if ('caches' in window) {
            try {
                return await caches.open(CACHE_NAME);
            } catch (e) {
                return null;
            }
        }
        return null;
    }

    function updateSoundVisibilityUI() {
        const btnSound = document.getElementById('btnSound');
        const dlBadge = document.getElementById('soundDownloadStatusBadge');
        const settingsDlStatus = document.getElementById('settingsDownloadStatus');

        if (btnSound) {
            if (!window.allSoundsReady) {
                btnSound.innerText = state.isDownloading ? 'DL...' : 'LOCKED';
                btnSound.disabled = true;
                btnSound.style.opacity = '0.55';
                btnSound.style.borderColor = '#ffaa00';
                btnSound.style.color = '#ffaa00';
            } else {
                btnSound.disabled = false;
                btnSound.style.opacity = '1';
                btnSound.style.borderColor = '';
                btnSound.style.color = '';
                btnSound.innerText = window.gameSoundEnabled ? 'ON' : 'OFF';
            }
        }

        if (settingsDlStatus) {
            if (window.allSoundsReady) {
                settingsDlStatus.innerText = `READY (${state.completed}/${state.total})`;
                settingsDlStatus.style.color = '#00ff88';
            } else if (state.isDownloading) {
                const pct = Math.round((state.completed / state.total) * 100);
                settingsDlStatus.innerText = `DOWNLOADING ${pct}%`;
                settingsDlStatus.style.color = '#00f3ff';
            } else {
                settingsDlStatus.innerText = `BELUM LENGKAP (${state.completed}/${state.total})`;
                settingsDlStatus.style.color = '#ffaa00';
            }
        }

        if (dlBadge) {
            if (state.isDownloading) {
                const pct = Math.round((state.completed / state.total) * 100);
                dlBadge.classList.remove('hidden');
                dlBadge.style.borderColor = '#00f3ff';
                dlBadge.style.color = '#00f3ff';
                dlBadge.innerHTML = `⬇ DOWNLOADING ${pct}% (${state.completed}/${state.total})`;
            } else if (!window.allSoundsReady) {
                dlBadge.classList.remove('hidden');
                dlBadge.style.borderColor = '#ffaa00';
                dlBadge.style.color = '#ffaa00';
                dlBadge.innerHTML = `⚠ SOUND BELUM SIAP (${state.completed}/${state.total})`;
            } else {
                dlBadge.classList.remove('hidden');
                dlBadge.style.borderColor = '#00ff88';
                dlBadge.style.color = '#00ff88';
                dlBadge.innerHTML = `✔ SOUND & PATCH SIAP (100%)`;
            }
        }
    }

    function renderDownloaderUI() {
        const pct = state.total > 0 ? Math.round((state.completed / state.total) * 100) : 0;
        const bar = document.getElementById('dlProgressBar');
        const pctText = document.getElementById('dlPercentText');
        const countText = document.getElementById('dlCountText');
        const statusText = document.getElementById('dlStatusText');
        const currentText = document.getElementById('dlCurrentFile');
        const listEl = document.getElementById('dlFileList');
        const btnStart = document.getElementById('btnStartDalemanDownload');
        const btnPlayNow = document.getElementById('btnDalemanPlayNow');

        if (bar) bar.style.width = pct + '%';
        if (pctText) pctText.innerText = pct + '%';
        if (countText) countText.innerText = `${state.completed} / ${state.total} FILE (${formatBytes(state.bytesLoaded)})`;

        if (statusText) {
            if (state.isChecking) {
                statusText.innerText = 'MENDETEKSI FILE SOUND & PATCH...';
                statusText.style.color = '#00f3ff';
            } else if (state.isDownloading) {
                statusText.innerText = 'SEDANG DOWNLOAD DALEMAN (SOUND & PATCH)...';
                statusText.style.color = '#00f3ff';
            } else if (window.allSoundsReady) {
                statusText.innerText = 'SEMUA SOUND & PATCH SUDAH TERDOWNLOAD! SUARA AKTIF.';
                statusText.style.color = '#00ff88';
            } else {
                statusText.innerText = 'FILE BELUM LENGKAP — SUARA AKTIF SETELAH DOWNLOAD 100%.';
                statusText.style.color = '#ffaa00';
            }
        }

        if (currentText) {
            currentText.innerText = state.currentFile ? `File: ${state.currentFile}` : (window.allSoundsReady ? 'Semua file tersimpan di perangkat (tanpa download ulang).' : 'Menunggu download...');
        }

        if (btnStart) {
            btnStart.disabled = state.isDownloading || state.isChecking;
            btnStart.innerText = state.isDownloading ? 'SEDANG DOWNLOAD...' : (window.allSoundsReady ? 'CEK & DOWNLOAD ULANG' : 'DOWNLOAD SEKARANG');
        }

        if (btnPlayNow) {
            if (window.allSoundsReady) {
                btnPlayNow.classList.remove('hidden');
            } else {
                btnPlayNow.classList.add('hidden');
            }
        }

        if (listEl) {
            listEl.innerHTML = state.items.map(item => {
                let badgeColor = '#94a3b8';
                let badgeText = 'WAIT';
                if (item.status === 'detected') { badgeColor = '#facc15'; badgeText = 'DETECTED'; }
                else if (item.status === 'downloading') { badgeColor = '#00f3ff'; badgeText = 'DL...'; }
                else if (item.status === 'done') { badgeColor = '#00ff88'; badgeText = 'OK'; }
                else if (item.status === 'error') { badgeColor = '#ff4444'; badgeText = 'GAGAL'; }

                const typeTag = item.type === 'sound' ? 'SOUND' : 'PATCH';
                const sizeStr = item.size > 0 ? formatBytes(item.size) : '';
                return `<div style="display:flex; justify-content:space-between; align-items:center; padding:6px 8px; border-bottom:1px solid rgba(255,255,255,0.08); font-size:9px; gap:8px;">
                    <div style="text-align:left; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-width:0;">
                        <span style="color:#a78bfa; margin-right:4px;">[${typeTag}]</span>
                        <span style="color:#e2e8f0;">${item.label}</span>
                        <div style="color:#64748b; font-size:8px; overflow:hidden; text-overflow:ellipsis;">${item.url} ${sizeStr ? '• ' + sizeStr : ''}</div>
                    </div>
                    <span style="color:${badgeColor}; border:1px solid ${badgeColor}; padding:2px 6px; border-radius:4px; font-size:8px; flex-shrink:0;">${badgeText}</span>
                </div>`;
            }).join('');
        }

        updateSoundVisibilityUI();
    }

    async function bindAudioBlob(url, blob) {
        if (!blob) return null;
        if (!window.ORDAL_SOUND_BLOBS[url]) {
            window.ORDAL_SOUND_BLOBS[url] = URL.createObjectURL(blob);
        }
        return window.ORDAL_SOUND_BLOBS[url];
    }

    function applyAllDownloadedSounds() {
        window.allSoundsReady = true;
        try {
            localStorage.setItem(STATE_KEY, 'complete');
        } catch (e) { }

        if (typeof window.AUDIO_FILES === 'object' && typeof window.preloadDownloadedAudioCache === 'function') {
            window.preloadDownloadedAudioCache();
        }

        const loginSound = document.getElementById('loginSound');
        if (loginSound && window.ORDAL_SOUND_BLOBS['event/sunset/audio/bgm.mp3']) {
            loginSound.src = window.ORDAL_SOUND_BLOBS['event/sunset/audio/bgm.mp3'];
            loginSound.load();
        }

        if (typeof window.onAllSoundsDownloaded === 'function') {
            window.onAllSoundsDownloaded();
        }

        updateSoundVisibilityUI();
        renderDownloaderUI();
    }

    async function detectCachedFiles() {
        state.isChecking = true;
        renderDownloaderUI();

        const cache = await openCacheSafe();
        let doneCount = 0;
        let totalBytes = 0;

        for (let i = 0; i < state.items.length; i++) {
            const item = state.items[i];
            let blob = await idbGet(item.url);

            if (!blob && cache) {
                try {
                    const match = await cache.match(item.url);
                    if (match && match.ok) {
                        blob = await match.clone().blob();
                        if (blob) await idbPut(item.url, blob);
                    }
                } catch (e) { }
            }

            if (blob && blob.size > 0) {
                item.size = blob.size;
                totalBytes += blob.size;
                if (item.type === 'sound') {
                    await bindAudioBlob(item.url, blob);
                }
                item.status = 'done';
                doneCount++;
            } else {
                item.status = 'detected';
            }
        }

        state.completed = doneCount;
        state.bytesLoaded = totalBytes;
        state.isChecking = false;

        if (doneCount === state.total) {
            applyAllDownloadedSounds();
        } else {
            window.allSoundsReady = false;
            updateSoundVisibilityUI();
        }
        renderDownloaderUI();
        return doneCount === state.total;
    }

    async function downloadSingleItem(item, cache) {
        item.status = 'downloading';
        state.currentFile = item.url;
        renderDownloaderUI();

        try {
            const resp = await fetch(item.url, { cache: 'no-store' });
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const respClone = resp.clone();
            const blob = await resp.blob();
            item.size = blob.size;
            state.bytesLoaded += blob.size;

            await idbPut(item.url, blob);

            if (cache) {
                try {
                    await cache.put(item.url, respClone);
                } catch (e) { }
            }
            if (item.type === 'sound') {
                await bindAudioBlob(item.url, blob);
            }
            item.status = 'done';
            state.completed++;
        } catch (err) {
            console.warn('Download failed for', item.url, err);
            item.status = 'error';
        }
        renderDownloaderUI();
    }

    async function startDownload(forceRedownload = false) {
        if (state.isDownloading) {
            openModal();
            return;
        }

        state.isDownloading = true;
        window.allSoundsReady = false;
        try {
            localStorage.setItem(STATE_KEY, 'downloading');
        } catch (e) { }

        if (forceRedownload) {
            state.completed = 0;
            state.bytesLoaded = 0;
            state.items.forEach(it => {
                it.status = 'detected';
                it.size = 0;
            });
        }

        renderDownloaderUI();

        const cache = await openCacheSafe();
        const queue = state.items.filter(it => it.status !== 'done');
        const concurrency = 4;

        async function worker() {
            while (queue.length > 0) {
                const item = queue.shift();
                if (!item) break;
                await downloadSingleItem(item, cache);
            }
        }

        const workers = [];
        for (let i = 0; i < Math.min(concurrency, queue.length); i++) {
            workers.push(worker());
        }
        await Promise.all(workers);

        state.isDownloading = false;
        state.currentFile = '';

        const allDone = state.items.every(it => it.status === 'done');
        if (allDone) {
            applyAllDownloadedSounds();
        } else {
            window.allSoundsReady = false;
            try {
                localStorage.setItem(STATE_KEY, 'incomplete');
            } catch (e) { }
            renderDownloaderUI();
        }
    }

    function openModal(pendingCallback = null) {
        if (typeof pendingCallback === 'function') {
            state.pendingPlayCallback = pendingCallback;
        }
        const modal = document.getElementById('dalemanDownloadScreen');
        if (modal) {
            modal.classList.remove('hidden');
            renderDownloaderUI();
        }
    }

    function closeModal() {
        const modal = document.getElementById('dalemanDownloadScreen');
        if (modal) modal.classList.add('hidden');
    }

    function playAfterDownload() {
        if (!window.allSoundsReady) return;
        closeModal();
        const cb = state.pendingPlayCallback;
        state.pendingPlayCallback = null;
        if (typeof cb === 'function') cb();
    }

    async function init() {
        updateSoundVisibilityUI();
        const allCached = await detectCachedFiles();
        // Jika sudah terdownload semua, JANGAN download ulang lagi!
        if (allCached) {
            return;
        }
        // Jika belum lengkap, otomatis buka modal & download yang kurang saja
        openModal();
        startDownload(false);
    }

    window.OrdalDownloader = {
        init,
        startDownload,
        detectCachedFiles,
        openModal,
        closeModal,
        playAfterDownload,
        isReady: () => window.allSoundsReady,
        isDownloading: () => state.isDownloading,
        getSoundUrl: (url) => (window.allSoundsReady && window.ORDAL_SOUND_BLOBS[url]) ? window.ORDAL_SOUND_BLOBS[url] : url,
        requireReady: (cb) => {
            if (window.allSoundsReady) {
                if (typeof cb === 'function') cb();
                return true;
            }
            openModal(cb);
            if (!state.isDownloading) {
                startDownload(false);
            }
            return false;
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
