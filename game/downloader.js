// --- ORDAL GAMES: INTERNAL DOWNLOADER ("DOWNLOAD DALEMAN") ---
// Mendeteksi file sound & patch di website, mendownload ke Cache API + Blob URL,
// dan hanya mengaktifkan/menampilkan suara setelah 100% file selesai didownload.

(function () {
    const CACHE_NAME = 'ordal-daleman-v1';
    const STATE_KEY = 'ordal_download_state';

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
            status: 'pending', // 'pending' | 'detected' | 'downloading' | 'done' | 'error'
            size: 0
        })),
        pendingPlayCallback: null
    };

    function formatBytes(bytes) {
        if (!bytes || bytes <= 0) return '0 KB';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function updateSoundVisibilityUI() {
        // Update controls visibility based on download state
        const controls = document.getElementById('controls');
        if (controls) {
            if (!window.allSoundsReady) {
                controls.classList.add('controls-hidden');
            } else {
                controls.classList.remove('controls-hidden');
            }
        }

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
                dlBadge.innerHTML = `⬇ DOWNLOADING DALEMAN ${pct}% (${state.completed}/${state.total})`;
            } else if (!window.allSoundsReady) {
                dlBadge.classList.remove('hidden');
                dlBadge.style.borderColor = '#ffaa00';
                dlBadge.style.color = '#ffaa00';
                dlBadge.innerHTML = `⚠ SOUND BELUM SIAP (${state.completed}/${state.total}) - KLIK DOWNLOAD`;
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
                statusText.innerText = 'MENDETEKSI FILE SOUND & PATCH DI WEBSITE...';
                statusText.style.color = '#00f3ff';
            } else if (state.isDownloading) {
                statusText.innerText = 'POSISI LAGI DOWNLOAD: MENGUNDUH SOUND & PATCH...';
                statusText.style.color = '#00f3ff';
            } else if (window.allSoundsReady) {
                statusText.innerText = 'SEMUA SOUND & PATCH TERDOWNLOAD! SUARA AKTIF & SIAP DIMAINKAN.';
                statusText.style.color = '#00ff88';
            } else {
                statusText.innerText = 'FILE BELUM LENGKAP — SUARA BELUM NAMPIL SAMPAI DOWNLOAD 100%.';
                statusText.style.color = '#ffaa00';
            }
        }

        if (currentText) {
            currentText.innerText = state.currentFile ? `File: ${state.currentFile}` : (window.allSoundsReady ? 'Semua file terverifikasi.' : 'Menunggu download...');
        }

        if (btnStart) {
            btnStart.disabled = state.isDownloading || state.isChecking;
            btnStart.innerText = state.isDownloading ? 'SEDANG DOWNLOAD...' : (window.allSoundsReady ? 'CEK & DOWNLOAD ULANG' : 'DOWNLOAD DALEMAN SEKARANG');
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
                else if (item.status === 'downloading') { badgeColor = '#00f3ff'; badgeText = 'DOWNLOADING...'; }
                else if (item.status === 'done') { badgeColor = '#00ff88'; badgeText = 'TERDOWNLOAD'; }
                else if (item.status === 'error') { badgeColor = '#ff4444'; badgeText = 'GAGAL'; }

                const typeTag = item.type === 'sound' ? '🔊 SOUND' : '🧩 PATCH';
                const sizeStr = item.size > 0 ? formatBytes(item.size) : '';
                return `<div style="display:flex; justify-content:space-between; align-items:center; padding:6px 8px; border-bottom:1px solid rgba(255,255,255,0.08); font-size:9px; gap:8px;">
                    <div style="text-align:left; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                        <span style="color:#a78bfa; margin-right:4px;">${typeTag}</span>
                        <span style="color:#e2e8f0;">${item.label}</span>
                        <div style="color:#64748b; font-size:8px;">${item.url} ${sizeStr ? '• ' + sizeStr : ''}</div>
                    </div>
                    <span style="color:${badgeColor}; border:1px solid ${badgeColor}; padding:2px 6px; border-radius:4px; font-size:8px; flex-shrink:0;">${badgeText}</span>
                </div>`;
            }).join('');
        }

        updateSoundVisibilityUI();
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

        // Preload AUDIO_FILES into patch.js audioCache using Blob URLs
        if (typeof window.AUDIO_FILES === 'object' && typeof window.preloadDownloadedAudioCache === 'function') {
            window.preloadDownloadedAudioCache();
        }

        // Update loginSound element if present
        const loginSound = document.getElementById('loginSound');
        if (loginSound && window.ORDAL_SOUND_BLOBS['event/sunset/audio/bgm.mp3']) {
            loginSound.src = window.ORDAL_SOUND_BLOBS['event/sunset/audio/bgm.mp3'];
            loginSound.load();
        }

        // Notify data.js defaultAudio to switch to downloaded blob URL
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
            if (cache) {
                try {
                    const match = await cache.match(item.url);
                    if (match && match.ok) {
                        const blob = await match.clone().blob();
                        item.size = blob.size;
                        totalBytes += blob.size;
                        if (item.type === 'sound') {
                            await bindAudioBlob(item.url, blob);
                        }
                        item.status = 'done';
                        doneCount++;
                        continue;
                    }
                } catch (e) { }
            }
            item.status = 'detected';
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
        let prevState = '';
        try {
            prevState = localStorage.getItem(STATE_KEY) || '';
        } catch (e) { }

        // Otomatis detect & jalankan download jika belum lengkap atau sebelumnya lagi posisi download
        if (!allCached || prevState === 'downloading') {
            openModal();
            startDownload(false);
        }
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

    // Export init function to be called manually from Settings panel
    window.initDownloader = function() {
        return init();
    };

    // Do NOT auto-initialize on page load; only initialize when explicitly called
    // This allows users to defer sound/patch downloads until needed
})();
