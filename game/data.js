import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js";
import {
    getAuth,
    onAuthStateChanged,
    signOut as fbSignOut,
    updateProfile as fbUpdateProfile,
    updateEmail as fbUpdateEmail,
    updatePassword as fbUpdatePassword,
    GoogleAuthProvider,
    signInWithPopup,
    signInAnonymously,
    linkWithPopup,
    signInWithCredential
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {
    getFirestore,
    collection as fbCollection,
    addDoc as fbAddDoc,
    getDocs as fbGetDocs,
    doc as fbDoc,
    updateDoc as fbUpdateDoc,
    onSnapshot as fbOnSnapshot,
    query as fbQuery,
    orderBy as fbOrderBy,
    getDoc as fbGetDoc,
    getDocFromServer as fbGetDocFromServer,
    setDoc as fbSetDoc,
    deleteDoc as fbDeleteDoc,
    where as fbWhere,
    runTransaction as fbRunTransaction,
    limit as fbLimit
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const DEFAULT_BGM_URL = "sound/mountain.mp3";
let defaultAudio = new Audio(DEFAULT_BGM_URL);
defaultAudio.loop = true;
defaultAudio.volume = 0.8;

// --- SOUND FIX: AudioContext unlock untuk mobile/browser autoplay policy ---
let activeMusicSource = 'default';
window.gameSoundEnabled = true;

// Buat AudioContext untuk unlock audio di mobile
let audioContextUnlocked = false;
function unlockAudioContext() {
    if (audioContextUnlocked) return;
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
        ctx.resume().then(() => { audioContextUnlocked = true; });
    } catch (e) { }
}

// Fungsi helper untuk memutar audio dengan aman (hanya jalan setelah semua sound selesai didownload)
function safePlay(audio) {
    if (!audio || !window.gameSoundEnabled || !window.allSoundsReady) return;
    unlockAudioContext();
    const p = audio.play();
    if (p !== undefined) {
        p.catch(e => console.log("Audio play blocked:", e.message));
    }
}

window.onAllSoundsDownloaded = function () {
    const blobUrl = window.ORDAL_SOUND_BLOBS && window.ORDAL_SOUND_BLOBS[DEFAULT_BGM_URL];
    if (blobUrl && defaultAudio.src !== blobUrl) {
        const wasPlaying = !defaultAudio.paused;
        const curTime = defaultAudio.currentTime || 0;
        defaultAudio.pause();
        defaultAudio.src = blobUrl;
        defaultAudio.load();
        if (wasPlaying || (window.gameSoundEnabled && activeMusicSource === 'default' && audioContextUnlocked)) {
            defaultAudio.currentTime = curTime;
            safePlay(defaultAudio);
        }
    }
};

document.addEventListener('click', function unlockAudio() {
    unlockAudioContext();
    if (window.gameSoundEnabled && defaultAudio.paused && activeMusicSource === 'default') {
        safePlay(defaultAudio);
    }
    document.removeEventListener('click', unlockAudio);
}, { once: true });
window.showAlert = (title, msg) => {
    const m = document.getElementById('customModal');
    document.getElementById('cModalTitle').innerText = title;
    document.getElementById('cModalTitle').style.color = "#0f0";
    document.getElementById('cModalMsg').innerHTML = msg;
    const btns = document.getElementById('cModalBtns');
    btns.innerHTML = `<button class="modal-btn" onclick="document.getElementById('customModal').classList.add('hidden')">OK</button>`;
    m.classList.remove('hidden');
};
window.showConfirm = (title, msg, onYes) => {
    const m = document.getElementById('customModal');
    document.getElementById('cModalTitle').innerText = title;
    document.getElementById('cModalTitle').style.color = "#f00";
    document.getElementById('cModalMsg').innerText = msg;
    const btns = document.getElementById('cModalBtns');
    btns.innerHTML = ``;

    const btnYes = document.createElement('button');
    btnYes.className = 'modal-btn danger';
    btnYes.innerText = "CONFIRM";
    btnYes.onclick = () => { onYes(); m.classList.add('hidden'); };

    const btnNo = document.createElement('button');
    btnNo.className = 'modal-btn';
    btnNo.innerText = "CANCEL";
    btnNo.onclick = () => { m.classList.add('hidden'); };

    btns.appendChild(btnNo);
    btns.appendChild(btnYes);
    m.classList.remove('hidden');
};
window.openMediaPreview = (url, type) => {
    const overlay = document.getElementById('mediaPreviewOverlay');
    const contentBox = document.getElementById('mediaPreviewContent');
    contentBox.innerHTML = "";

    if (type === 'video') {
        contentBox.innerHTML = `<video src="${url}" controls autoplay class="media-content"></video>`;
    } else {
        contentBox.innerHTML = `<img src="${url}" class="media-content">`;
    }
    overlay.classList.remove('hidden');
};

window.closeMediaPreview = () => {
    const overlay = document.getElementById('mediaPreviewOverlay');
    const contentBox = document.getElementById('mediaPreviewContent');
    const vid = contentBox.querySelector('video');
    if (vid) vid.pause();

    overlay.classList.add('hidden');
    contentBox.innerHTML = "";
};
let app = null;
let auth = null;
let db = null;
let isGuestMode = false;
let firebaseReady = false;
let isLinkingGuestAccount = false;

// --- PER-DEVICE UNIQUE GUEST ACCOUNT HELPERS ---
const DEVICE_GUEST_ID_KEY = "ordal_device_guest_id";

function getOrCreateDeviceGuestId() {
    let id = "";
    try {
        id = localStorage.getItem(DEVICE_GUEST_ID_KEY) || "";
        if (!id) {
            const raw = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
                ? crypto.randomUUID().replace(/-/g, '')
                : (Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
            id = "dev_" + raw.slice(0, 16);
            localStorage.setItem(DEVICE_GUEST_ID_KEY, id);
        }
    } catch {
        id = "dev_session_" + Math.random().toString(36).slice(2, 10);
    }
    return id;
}

function isGuestUser(user) {
    return Boolean(user && (user.isGuest || user.isAnonymous));
}

function getDeviceGuestBackupKey(deviceId) {
    return `ordal_guest_backup_${deviceId || getOrCreateDeviceGuestId()}`;
}

function saveDeviceGuestBackup(deviceId, patch) {
    try {
        const key = getDeviceGuestBackupKey(deviceId);
        const existing = JSON.parse(localStorage.getItem(key) || "{}");
        const next = { ...existing, ...patch, updatedAt: Date.now() };
        localStorage.setItem(key, JSON.stringify(next));
    } catch { }
}

function loadDeviceGuestBackup(deviceId) {
    try {
        const raw = localStorage.getItem(getDeviceGuestBackupKey(deviceId));
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

// --- LOCAL IN-MEMORY / LOCALSTORAGE SHIM & FIRESTORE FALLBACK ---
const LOCAL_STORE_KEY = "ordal_local_db_v1";
const localListeners = new Map();
const queryMetaMap = new WeakMap();
const constraintMetaMap = new WeakMap();

const OperationType = {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write'
};

function handleFirestoreError(error, operationType, path) {
    const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        code: error?.code || '',
        operationType,
        path: path || '',
        authInfo: {
            userId: auth?.currentUser?.uid || currentUser?.uid || null,
            email: auth?.currentUser?.email || currentUser?.email || null,
            isAnonymous: Boolean(auth?.currentUser?.isAnonymous)
        }
    };
    console.warn('Firestore Notice:', JSON.stringify(errInfo));
    return errInfo;
}

function isFallbackableFirestoreError(err) {
    const code = err?.code || '';
    const msg = String(err?.message || '').toLowerCase();
    return code === 'permission-denied'
        || code === 'unavailable'
        || code === 'unauthenticated'
        || msg.includes('missing or insufficient permissions')
        || msg.includes('offline');
}

function loadLocalStore() {
    try {
        const raw = localStorage.getItem(LOCAL_STORE_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

function saveLocalStore(store) {
    try {
        localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
    } catch { }
}

function mirrorDocToLocal(docPath, data, merge = false) {
    if (!docPath) return;
    const store = loadLocalStore();
    store[docPath] = merge && store[docPath] ? { ...store[docPath], ...data } : { ...data };
    saveLocalStore(store);

    if (currentUser && isGuestUser(currentUser)) {
        const deviceId = getOrCreateDeviceGuestId();
        if (docPath === `users/${currentUser.uid}`) {
            saveDeviceGuestBackup(deviceId, { userDoc: store[docPath] });
        } else if (docPath === `userSaves/${currentUser.uid}`) {
            saveDeviceGuestBackup(deviceId, { saveDoc: store[docPath] });
        }
    }
}

function notifyLocalListeners(colPath) {
    const subs = localListeners.get(colPath);
    if (!subs) return;
    const store = loadLocalStore();
    const docs = Object.entries(store)
        .filter(([k]) => k.startsWith(colPath + "/") && k.slice(colPath.length + 1).indexOf("/") === -1)
        .map(([k, v]) => ({ id: k.slice(colPath.length + 1), data: () => ({ ...v }) }));
    const snap = {
        empty: docs.length === 0,
        size: docs.length,
        docs,
        forEach: (cb) => docs.forEach(cb)
    };
    subs.forEach(cb => {
        try { cb(snap); } catch (e) { console.error(e); }
    });
}

function getLocalDocsSnap(colPath, constraints = []) {
    const store = loadLocalStore();
    let items = Object.entries(store)
        .filter(([k]) => k.startsWith(colPath + "/") && k.slice(colPath.length + 1).indexOf("/") === -1)
        .map(([k, v]) => ({ id: k.slice(colPath.length + 1), data: () => ({ ...v }) }));

    if (constraints && constraints.length) {
        for (const rawC of constraints) {
            const c = constraintMetaMap.get(rawC) || rawC;
            if (c?.__type === 'where' && c.op === '==') {
                items = items.filter(it => it.data()[c.field] === c.value);
            } else if (c?.__type === 'orderBy') {
                items.sort((a, b) => {
                    const av = a.data()[c.field] ?? 0;
                    const bv = b.data()[c.field] ?? 0;
                    const an = typeof av === 'string' ? Date.parse(av) || av : Number(av);
                    const bn = typeof bv === 'string' ? Date.parse(bv) || bv : Number(bv);
                    return c.dir === 'desc' ? (bn > an ? 1 : -1) : (an > bn ? 1 : -1);
                });
            } else if (c?.__type === 'limit') {
                items = items.slice(0, c.n);
            }
        }
    }

    return {
        empty: items.length === 0,
        size: items.length,
        docs: items,
        forEach: (cb) => items.forEach(cb)
    };
}

function doc(...args) {
    if (!isGuestMode && db && typeof args[0] !== 'string' && args[0]?.__isMock !== true) {
        return fbDoc(...args);
    }
    const parts = args[0]?.__isMock ? args.slice(1) : args.slice(1);
    return { __isMock: true, path: parts.join("/") };
}

function collection(...args) {
    if (!isGuestMode && db && typeof args[0] !== 'string' && args[0]?.__isMock !== true) {
        const ref = fbCollection(...args);
        queryMetaMap.set(ref, { path: args.slice(1).join("/"), constraints: [] });
        return ref;
    }
    const parts = args.slice(1);
    return { __isMock: true, path: parts.join("/") };
}

function where(field, op, value) {
    if (!isGuestMode && db && !db.__isMock) {
        const c = fbWhere(field, op, value);
        constraintMetaMap.set(c, { __type: 'where', field, op, value });
        return c;
    }
    return { __type: 'where', field, op, value };
}

function orderBy(field, dir = 'asc') {
    if (!isGuestMode && db && !db.__isMock) {
        const c = fbOrderBy(field, dir);
        constraintMetaMap.set(c, { __type: 'orderBy', field, dir });
        return c;
    }
    return { __type: 'orderBy', field, dir };
}

function limit(n) {
    if (!isGuestMode && db && !db.__isMock) {
        const c = fbLimit(n);
        constraintMetaMap.set(c, { __type: 'limit', n });
        return c;
    }
    return { __type: 'limit', n };
}

function query(colRef, ...constraints) {
    if (!isGuestMode && db && !db.__isMock && !colRef?.__isMock) {
        const q = fbQuery(colRef, ...constraints);
        const colMeta = queryMetaMap.get(colRef);
        queryMetaMap.set(q, {
            path: colMeta?.path || colRef.path || '',
            constraints: constraints.map(c => constraintMetaMap.get(c) || c)
        });
        return q;
    }
    return { __isMock: true, path: colRef.path, constraints };
}

async function getDoc(docRef) {
    if (!isGuestMode && db && !db.__isMock && !docRef?.__isMock) {
        try {
            return await fbGetDoc(docRef);
        } catch (err) {
            if (!isFallbackableFirestoreError(err)) throw err;
            handleFirestoreError(err, OperationType.GET, docRef?.path);
        }
    }
    const store = loadLocalStore();
    const val = store[docRef.path];
    return {
        id: docRef.path.split('/').pop(),
        exists: () => val !== undefined,
        data: () => (val ? { ...val } : undefined)
    };
}

async function setDoc(docRef, data, opts = {}) {
    // Simpan langsung ke Firebase Firestore jika terhubung
    if (!isGuestMode && db && !db.__isMock && !docRef?.__isMock) {
        try {
            return await fbSetDoc(docRef, data, opts);
        } catch (err) {
            if (!isFallbackableFirestoreError(err)) throw err;
            handleFirestoreError(err, OperationType.WRITE, docRef?.path);
            mirrorDocToLocal(docRef?.path, data, Boolean(opts.merge));
        }
    } else {
        mirrorDocToLocal(docRef?.path, data, Boolean(opts.merge));
    }
    const colPath = docRef.path.split('/').slice(0, -1).join('/');
    notifyLocalListeners(colPath);
}

async function updateDoc(docRef, data) {
    // Simpan langsung ke Firebase Firestore jika terhubung
    if (!isGuestMode && db && !db.__isMock && !docRef?.__isMock) {
        try {
            return await fbUpdateDoc(docRef, data);
        } catch (err) {
            if (!isFallbackableFirestoreError(err)) throw err;
            handleFirestoreError(err, OperationType.UPDATE, docRef?.path);
            mirrorDocToLocal(docRef?.path, data, true);
        }
    } else {
        mirrorDocToLocal(docRef?.path, data, true);
    }
    const colPath = docRef.path.split('/').slice(0, -1).join('/');
    notifyLocalListeners(colPath);
}

async function addDoc(colRef, data) {
    if (!isGuestMode && db && !db.__isMock && !colRef?.__isMock) {
        try {
            return await fbAddDoc(colRef, data);
        } catch (err) {
            if (!isFallbackableFirestoreError(err)) throw err;
            handleFirestoreError(err, OperationType.CREATE, colRef?.path);
        }
    }
    const store = loadLocalStore();
    const colPath = colRef.path || queryMetaMap.get(colRef)?.path || '';
    const id = 'local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const fullPath = `${colPath}/${id}`;
    store[fullPath] = { ...data };
    saveLocalStore(store);
    notifyLocalListeners(colPath);
    return { id, path: fullPath };
}

async function deleteDoc(docRef) {
    if (!isGuestMode && db && !db.__isMock && !docRef?.__isMock) {
        try {
            return await fbDeleteDoc(docRef);
        } catch (err) {
            if (!isFallbackableFirestoreError(err)) throw err;
            handleFirestoreError(err, OperationType.DELETE, docRef?.path);
        }
    }
    const store = loadLocalStore();
    delete store[docRef.path];
    saveLocalStore(store);
    const colPath = docRef.path.split('/').slice(0, -1).join('/');
    notifyLocalListeners(colPath);
}

async function getDocs(qOrCol) {
    if (!isGuestMode && db && !db.__isMock && !qOrCol?.__isMock) {
        try {
            return await fbGetDocs(qOrCol);
        } catch (err) {
            if (!isFallbackableFirestoreError(err)) throw err;
            const meta = queryMetaMap.get(qOrCol);
            handleFirestoreError(err, OperationType.LIST, meta?.path || qOrCol?.path);
            return getLocalDocsSnap(meta?.path || qOrCol?.path || '', meta?.constraints || []);
        }
    }
    const colPath = qOrCol.path || queryMetaMap.get(qOrCol)?.path || '';
    return getLocalDocsSnap(colPath, qOrCol.constraints || []);
}

function onSnapshot(qOrCol, callback, onError) {
    if (!isGuestMode && db && !db.__isMock && !qOrCol?.__isMock) {
        const meta = queryMetaMap.get(qOrCol);
        return fbOnSnapshot(qOrCol, callback, (err) => {
            handleFirestoreError(err, OperationType.LIST, meta?.path || qOrCol?.path);
            if (isFallbackableFirestoreError(err) && meta?.path) {
                callback(getLocalDocsSnap(meta.path, meta.constraints || []));
            }
            if (typeof onError === 'function') onError(err);
        });
    }
    const colPath = qOrCol.path || queryMetaMap.get(qOrCol)?.path || '';
    if (!localListeners.has(colPath)) localListeners.set(colPath, new Set());
    localListeners.get(colPath).add(callback);
    getDocs(qOrCol).then(snap => callback(snap));
    return () => {
        const set = localListeners.get(colPath);
        if (set) set.delete(callback);
    };
}

async function runTransaction(dbArg, updateFn) {
    if (!isGuestMode && db && !db.__isMock && !dbArg?.__isMock) {
        try {
            return await fbRunTransaction(dbArg, updateFn);
        } catch (err) {
            if (!isFallbackableFirestoreError(err)) throw err;
            handleFirestoreError(err, OperationType.WRITE, 'transaction');
        }
    }
    const tx = {
        get: (ref) => getDoc(ref),
        set: (ref, data) => setDoc(ref, data),
        update: (ref, data) => updateDoc(ref, data)
    };
    return updateFn(tx);
}

async function updateProfile(user, profileData) {
    if (firebaseReady && auth && auth.currentUser && user && !user.isDeviceFallbackGuest) {
        return fbUpdateProfile(user, profileData);
    }
    if (user) Object.assign(user, profileData);
}

async function updateEmail(user, email) {
    if (firebaseReady && auth && auth.currentUser && user && !isGuestUser(user)) {
        return fbUpdateEmail(user, email);
    }
    if (user) user.email = email;
}

async function updatePassword(user, pw) {
    if (firebaseReady && auth && auth.currentUser && user && !isGuestUser(user)) {
        return fbUpdatePassword(user, pw);
    }
}

async function signOut(authArg) {
    if (firebaseReady && auth && auth.currentUser) {
        await fbSignOut(auth);
        return;
    }
    isGuestMode = false;
    sessionStorage.removeItem('ordal_active_guest_session');
    await handleAuthStateChange(null);
}

let currentUser = null;
let currentSkinData = null;
window.userSaveData = null;
let editingSkinId = null;

// Social Variables
let unsubscribeSocial = null;
let unsubscribePrivateChat = null;
let activeChatPartner = null;
let activeFriendTab = 'friends';

// --- GLOBAL EXPORTS ---
window.openEditor = openEditor;
window.openCodeEditor = openCodeEditor;
window.clearGrid = clearGrid;
window.publishSkin = publishSkin;
window.publishTheme = publishTheme;
window.saveDraft = saveDraft;
window.testCSS = testCSS;
window.resetCSS = resetCSS;
window.openGallery = openGallery;
window.closeDetail = closeDetail;
window.deleteCurrentSkin = deleteCurrentSkin;
window.useThisSkin = useThisSkin;
window.resetSkin = resetSkin;
window.toggleChat = toggleChat;
window.toggleChatSize = toggleChatSize;
window.sendChat = sendChat;
window.openSettings = openSettings;
window.toggleSound = toggleSound;
window.openControlEditor = openControlEditor;
window.closeControlEditor = closeControlEditor;
window.resetControlPositions = resetControlPositions;
window.saveControlPositions = saveControlPositions;
window.saveSettings = saveSettings;
window.initSoundPatchCheckboxes = initSoundPatchCheckboxes;
window.applySettingsAndLoad = applySettingsAndLoad;
window.saveUserProgress = saveUserProgress;
window.setGalleryFilter = setGalleryFilter;
window.filterGallery = filterGallery;
window.changeLanguage = changeLanguage;
window.handleImageUpload = handleImageUpload;
window.togglePause = togglePause;
window.startPainting = startPainting;
window.stopPainting = stopPainting;
window.submitRating = submitRating;
window.submitComment = submitComment;
window.handleMusicUpload = handleMusicUpload;
window.resetToDefaultMusic = resetToDefaultMusic;
window.shareSkinToChat = shareSkinToChat;
window.viewUserProfile = viewUserProfile;
window.searchUserForGrant = searchUserForGrant;
window.toggleUserAccess = toggleUserAccess;
window.editCurrentSkin = editCurrentSkin;
window.openMyProfile = openMyProfile;
window.saveMyProfile = saveMyProfile;
window.openGlobalUserSearch = openGlobalUserSearch;
window.performGlobalUserSearch = performGlobalUserSearch;
window.openMissions = openMissions;
window.claimMission = claimMission;
window.openGachaScreen = openGachaScreen;
window.closeGachaScreen = closeGachaScreen;
window.performGacha = performGacha;
window.openBadgeCollection = openBadgeCollection;
window.toggleEquipBadge = toggleEquipBadge;
window.renderMainMenuBadges = renderMainMenuBadges;
window.sendChat = sendChat;
window.updateMissionProgress = updateMissionProgress;
window.buyTicketWithCards = buyTicketWithCards;
window.exchangeCardsForBadge = exchangeCardsForBadge;
window.doGoogleLogin = doGoogleLogin;
window.doGuestLogin = doGuestLogin;
window.connectGuestToGoogle = connectGuestToGoogle;
window.doLogout = doLogout;
window.openEditor = openEditor;
window.saveDraft = saveDraft;

// [NEW] Social & Media Exports
window.openFriendsMenu = openFriendsMenu;
window.switchFriendTab = switchFriendTab;
window.sendFriendRequest = sendFriendRequest;
window.acceptFriendRequest = acceptFriendRequest;
window.rejectFriendRequest = rejectFriendRequest;
window.removeFriend = removeFriend;
window.openPrivateChat = openPrivateChat;
window.closePrivateChat = closePrivateChat;
window.sendPrivateMessage = sendPrivateMessage;
window.filterFriendsList = filterFriendsList;
window.triggerGlobalUpload = () => document.getElementById('globalFileInput').click();
window.handleGlobalFileSelect = handleGlobalFileSelect;
window.triggerPrivateUpload = () => document.getElementById('privateFileInput').click();
window.handlePrivateFileSelect = handlePrivateFileSelect;

function updateGuestBannerUI(user) {
    const banner = document.getElementById('guestConnectBanner');
    const label = document.getElementById('guestDeviceLabel');
    if (!banner) return;
    if (isGuestUser(user)) {
        banner.classList.remove('hidden');
        if (label) {
            const shortTag = getOrCreateDeviceGuestId().slice(-6).toUpperCase();
            label.innerText = `GUEST #${shortTag} (${firebaseReady ? 'FIREBASE SYNC' : 'LOCAL'})`;
        }
    } else {
        banner.classList.add('hidden');
    }
}

async function handleAuthStateChange(user) {
    if (isLinkingGuestAccount) return;
    if (user) {
        currentUser = user;
        document.getElementById('authScreen').classList.add('hidden');
        document.getElementById('menuScreen').classList.remove('hidden');
        const deviceId = getOrCreateDeviceGuestId();
        const fallbackName = isGuestUser(user)
            ? (localStorage.getItem(`ordal_guest_name_${deviceId}`) || `Guest-${deviceId.slice(-6).toUpperCase()}`)
            : "PLAYER";
        document.getElementById('welcomeUser').innerText = "COMMANDER " + (user.displayName || fallbackName).toUpperCase();
        document.getElementById('chatOverlay').classList.remove('hidden');
        updateGuestBannerUI(user);

        setTimeout(injectGlobalUploadBtn, 1000);

        updateMenuUI();

        await syncUserDatabase(user);
        listenForSocialUpdates();

        loadChat();
        await loadDraft();
        await loadUserSaveData();
        await loadSettings();
        changeLanguage(false);

        await initGachaSystem(user);
        updateMissionProgress('login', 1);
        
        // [NEW] Trigger tutorial after login if it hasn't been shown
        setTimeout(() => {
            console.log('[Tutorial] Tutorial trigger called from handleAuthStateChange');
            if (typeof triggerPostLoginTutorial === 'function') {
                triggerPostLoginTutorial();
            } else {
                console.warn('[Tutorial] triggerPostLoginTutorial function not available yet');
            }
        }, 1500);

        // [FIX] Logika Audio yang lebih aman
        const loginSound = document.getElementById('loginSound');
        if (loginSound) { loginSound.pause(); loginSound.currentTime = 0; }
        if (window.gameSoundEnabled) {
            if (activeMusicSource === 'default') {
                safePlay(defaultAudio);
            } else {
                // Jika user punya custom music (dari sesi sebelumnya jika disimpan)
                const customAudio = document.getElementById('bgmPlayer');
                if (customAudio && customAudio.src) {
                    safePlay(customAudio);
                }
            }
        }
    } else {
        currentUser = null;
        if (unsubscribeSocial) unsubscribeSocial();
        if (unsubscribePrivateChat) unsubscribePrivateChat();
        updateGuestBannerUI(null);

        document.getElementById('authScreen').classList.remove('hidden');
        document.getElementById('menuScreen').classList.add('hidden');
        document.getElementById('chatOverlay').classList.add('hidden');

        // Stop audio saat logout
        defaultAudio.pause();
        defaultAudio.currentTime = 0;
        const customAudio = document.getElementById('bgmPlayer');
        if (customAudio) {
            customAudio.pause();
            customAudio.src = '';
        }
        activeMusicSource = 'default';
    }
}

async function testFirebaseConnection() {
    if (!db || db.__isMock) return;
    try {
        await fbGetDocFromServer(fbDoc(db, 'test', 'connection'));
    } catch (error) {
        if (error instanceof Error && String(error.message || '').includes('the client is offline')) {
            console.warn("Firebase connection check: client is offline or Firestore unreachable.");
        }
    }
}

async function initFirebaseClient() {
    // --- FIREBASE CONFIG LANGSUNG (tidak perlu API server) ---
    const firebaseConfig = {
        apiKey: "AIzaSyBRcxgmxZJ-xQ4imY_MdyuHtDDhgbYR3W0",
        authDomain: "ordalgame-82e7e.firebaseapp.com",
        projectId: "ordalgame-82e7e",
        storageBucket: "ordalgame-82e7e.firebasestorage.app",
        messagingSenderId: "304510404941",
        appId: "1:304510404941:web:386a0719249860e0b58f04",
        measurementId: "G-GD27E63DW2"
    };

    try {
        app = initializeApp(firebaseConfig);
        try { getAnalytics(app); } catch (e) { }
        auth = getAuth(app);
        db = getFirestore(app);
        firebaseReady = true;
        isGuestMode = false;
        console.log("✅ Firebase terhubung langsung ke Firestore.");
        testFirebaseConnection();
        onAuthStateChanged(auth, async (user) => {
            if (user) {
                await handleAuthStateChange(user);
            } else if (sessionStorage.getItem('ordal_active_guest_session') === '1' && !isLinkingGuestAccount) {
                await doGuestLogin();
            } else {
                await handleAuthStateChange(null);
            }
        });
    } catch (err) {
        console.warn("Firebase init gagal — Guest / Offline mode aktif.", err);
        db = { __isMock: true };
        isGuestMode = true;
        // Fallback: tetap render auth screen tanpa Firebase
        await handleAuthStateChange(null);
    }
}

initFirebaseClient();

// --- FUNGSI UPLOAD GITHUB (PROXIED SERVER-SIDE) ---
async function uploadFileToGitHub(file) {
    if (!file) return null;
    if (file.size > 15 * 1024 * 1024) throw new Error("File terlalu besar (Max 15MB)");

    const fileName = `${Date.now()}_${file.name.replace(/\s/g, '_')}`;
    const reader = new FileReader();

    return new Promise((resolve, reject) => {
        reader.onload = async (e) => {
            const contentBase64 = e.target.result.split(',')[1];

            try {
                const response = await fetch('/api/github-upload', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        fileName,
                        contentBase64
                    })
                });

                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.error || "Upload Failed");
                }

                resolve(data.download_url);
            } catch (error) {
                reject(error);
            }
        };
        reader.onerror = (err) => reject(err);
        reader.readAsDataURL(file);
    });
}

function injectGlobalUploadBtn() {
    const chatInputArea = document.querySelector('.chat-input-area') || document.getElementById('chatInput')?.parentElement;
    if (chatInputArea && !document.getElementById('btnGlobalUpload')) {
        const btn = document.createElement('button');
        btn.id = 'btnGlobalUpload';
        btn.innerText = "📎";
        btn.className = "chat-send-btn";
        btn.style.marginRight = "5px";
        btn.style.backgroundColor = "#444";
        btn.style.padding = "0 10px";
        btn.onclick = window.triggerGlobalUpload;

        const inputField = document.getElementById('chatInput');
        if (inputField) chatInputArea.insertBefore(btn, inputField);
    }
}

async function handleGlobalFileSelect(input) {
    const file = input.files[0];
    if (!file) return;

    const chatInput = document.getElementById('chatInput');
    const originalPlaceholder = chatInput.placeholder;
    chatInput.value = "";
    chatInput.placeholder = "Uploading media... (Please wait)";
    chatInput.disabled = true;

    try {
        const url = await uploadFileToGitHub(file);
        const type = file.type.startsWith('video') ? 'video' : 'image';

        await addDoc(collection(db, "chat"), {
            user: currentUser.displayName,
            uid: currentUser.uid,
            type: 'media',
            mediaType: type,
            mediaUrl: url,
            text: "",
            timestamp: new Date()
        });

    } catch (e) {
        window.showAlert("Upload Error", e.message);
    } finally {
        chatInput.placeholder = originalPlaceholder;
        chatInput.disabled = false;
        input.value = "";
    }
}

async function handlePrivateFileSelect(input) {
    const file = input.files[0];
    if (!file || !activeChatPartner) return;

    const pcInput = document.getElementById('pcInput');
    pcInput.placeholder = "Uploading...";
    pcInput.disabled = true;

    const chatId = [currentUser.uid, activeChatPartner.uid].sort().join('_');

    try {
        const url = await uploadFileToGitHub(file);
        const type = file.type.startsWith('video') ? 'video' : 'image';

        await addDoc(collection(db, "privateChats", chatId, "messages"), {
            type: 'media',
            mediaType: type,
            mediaUrl: url,
            text: "",
            senderUid: currentUser.uid,
            timestamp: new Date()
        });

        // Set Unread Flag
        const recipientFriendRef = doc(db, "users", activeChatPartner.uid, "friends", currentUser.uid);
        await setDoc(recipientFriendRef, { unread: true }, { merge: true });

    } catch (e) {
        window.showAlert("Upload Error", e.message);
    } finally {
        pcInput.placeholder = "Type message...";
        pcInput.disabled = false;
        input.value = "";
    }
}

function updateMenuUI() {
    const menuContainer = document.querySelector('#menuScreen .menu-container');
    if (menuContainer && !document.getElementById('btnFriends')) {
        const btnGroup = document.createElement('div');
        btnGroup.style.display = "flex";
        btnGroup.style.gap = "5px";
        btnGroup.style.justifyContent = "center";
        btnGroup.style.marginTop = "5px";

        // Friends Button
        const btnFriends = document.createElement('button');
        btnFriends.id = 'btnFriends';
        btnFriends.className = 'btn-retro';
        btnFriends.style.borderColor = "#ff00ff";
        btnFriends.style.color = "#ff00ff";
        btnFriends.style.position = "relative";
        btnFriends.innerHTML = `FRIENDS <div id="socialBadge" class="notif-badge hidden">!</div>`;
        btnFriends.onclick = () => openFriendsMenu('friends');

        // Profile & Search Buttons
        const btnProfile = document.createElement('button');
        btnProfile.className = 'btn-retro';
        btnProfile.innerText = "PROFILE";
        btnProfile.style.borderColor = "#00ffff";
        btnProfile.style.color = "#00ffff";
        btnProfile.onclick = openMyProfile;

        const btnSearch = document.createElement('button');
        btnSearch.className = 'btn-retro';
        btnSearch.innerText = "SEARCH";
        btnSearch.style.borderColor = "#00ff00";
        btnSearch.style.color = "#00ff00";
        btnSearch.onclick = openGlobalUserSearch;

        btnGroup.appendChild(btnFriends);
        btnGroup.appendChild(btnProfile);
        btnGroup.appendChild(btnSearch);

        menuContainer.insertBefore(btnGroup, menuContainer.lastElementChild);
    }
}

async function syncUserDatabase(user) {
    if (!user) return;
    const userRef = doc(db, "users", user.uid);
    const deviceId = getOrCreateDeviceGuestId();
    const displayName = user.displayName || (isGuestUser(user) ? `Guest-${deviceId.slice(-6).toUpperCase()}` : "Unknown");
    const payload = {
        displayName,
        displayLower: displayName.toLowerCase(),
        uid: user.uid,
        email: user.email || "",
        isGuest: isGuestUser(user),
        lastLogin: new Date()
    };
    if (isGuestUser(user)) {
        payload.deviceGuestId = deviceId;
    }
    try {
        await setDoc(userRef, payload, { merge: true });
    } catch (e) {
        console.error("Sync Error:", e);
    }
}

function listenForSocialUpdates() {
    if (!currentUser) return;

    // Listener Request Pertemanan
    unsubscribeSocial = onSnapshot(collection(db, "users", currentUser.uid, "friendRequests"), (reqSnap) => {
        updateSocialBadge();
        if (!document.getElementById('customModal').classList.contains('hidden')) {
            openFriendsMenu(activeFriendTab);
        }
    });
    onSnapshot(collection(db, "users", currentUser.uid, "friends"), (friendSnap) => {
        updateSocialBadge(friendSnap);
        window.currentFriendSnap = friendSnap;
        if (!document.getElementById('customModal').classList.contains('hidden')) {
            renderFriendsList();
        }
    });
}

function updateSocialBadge(friendSnap) {
    const badge = document.getElementById('socialBadge');
    if (!badge) return;

    Promise.all([
        getDocs(query(collection(db, "users", currentUser.uid, "friendRequests"), where("status", "==", "pending"))),
        getDocs(query(collection(db, "users", currentUser.uid, "friends"), where("unread", "==", true)))
    ]).then(([reqs, unreads]) => {
        const total = reqs.size + unreads.size;
        if (total > 0) {
            badge.classList.remove('hidden');
            badge.innerText = total > 9 ? "9+" : total;
        } else {
            badge.classList.add('hidden');
        }
    });
}

// --- FRIEND LIST SYSTEM (UPDATED WITH TABS & INBOX) ---
async function openFriendsMenu(defaultTab = 'friends') {
    activeFriendTab = defaultTab;
    const m = document.getElementById('customModal');
    document.getElementById('cModalTitle').innerText = "SOCIAL MENU";
    document.getElementById('cModalTitle').style.color = "#ff00ff";

    document.getElementById('cModalMsg').innerHTML = "<div style='color:#777;'>Loading social data...</div>";
    document.getElementById('cModalBtns').innerHTML = `<button class="modal-btn" onclick="document.getElementById('customModal').classList.add('hidden')">CLOSE</button>`;
    m.classList.remove('hidden');

    try {
        // Fetch Data
        const reqRef = collection(db, "users", currentUser.uid, "friendRequests");
        const reqQ = query(reqRef, where("status", "==", "pending"));
        const reqSnap = await getDocs(reqQ);

        const friendsRef = collection(db, "users", currentUser.uid, "friends");
        const friendSnap = await getDocs(friendsRef);

        let html = "";

        // Friend Requests always shown at top if exist
        if (!reqSnap.empty) {
            html += `<div style="color:gold; border-bottom:1px solid #333; margin-bottom:5px; font-size:10px;">PENDING REQUESTS</div>`;
            reqSnap.forEach(doc => {
                const d = doc.data();
                html += `
                    <div class="friend-item">
                        <div style="text-align:left;">
                            <div style="color:#fff; font-weight:bold; font-size:10px;">${d.fromName}</div>
                            <div style="font-size:8px; color:#777;">Wants to be your friend</div>
                        </div>
                        <div style="display:flex; gap:2px;">
                            <button class="btn-retro equip" style="padding:2px 5px; font-size:8px;" onclick="acceptFriendRequest('${d.fromUid}', '${d.fromName}')">✓</button>
                            <button class="btn-retro danger" style="padding:2px 5px; font-size:8px;" onclick="rejectFriendRequest('${d.fromUid}')">X</button>
                        </div>
                    </div>
                `;
            });
            html += `<br>`;
        }

        // TABS FOR FRIENDS VS INBOX
        html += `
            <div class="tab-container">
                <div id="tabFriends" class="tab-btn ${activeFriendTab === 'friends' ? 'active' : ''}" onclick="switchFriendTab('friends')">MY FRIENDS</div>
                <div id="tabInbox" class="tab-btn ${activeFriendTab === 'inbox' ? 'active' : ''}" onclick="switchFriendTab('inbox')">INBOX / REQUESTS</div>
            </div>
            <input type="text" id="friendSearch" onkeyup="filterFriendsList()" class="search-bar" placeholder="Search name...">
            <div id="friendsListContainer" style="max-height:200px; overflow-y:auto;">
                </div>
        `;

        document.getElementById('cModalMsg').innerHTML = html;

        // Cache data globally for filtering
        window.currentFriendSnap = friendSnap;
        renderFriendsList();

    } catch (e) {
        document.getElementById('cModalMsg').innerText = "Error loading friends.";
        console.error(e);
    }
}

function switchFriendTab(tabName) {
    activeFriendTab = tabName;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    if (tabName === 'friends') document.getElementById('tabFriends').classList.add('active');
    else document.getElementById('tabInbox').classList.add('active');
    renderFriendsList();
}

function renderFriendsList() {
    const container = document.getElementById('friendsListContainer');
    if (!container || !window.currentFriendSnap) return;

    container.innerHTML = "";
    const friendSnap = window.currentFriendSnap;

    if (friendSnap.empty && activeFriendTab === 'friends') {
        container.innerHTML = `<div style="color:#555; font-size:9px;">No added friends yet.</div>`;
        return;
    }

    let hasItems = false;

    // Urutkan: Pesan Unread paling atas, lalu berdasarkan waktu pesan terakhir
    const sortedDocs = [];
    friendSnap.forEach(doc => sortedDocs.push({ id: doc.id, ...doc.data() }));

    sortedDocs.sort((a, b) => {
        // Unread priority
        if (a.unread !== b.unread) return a.unread ? -1 : 1;
        // Time priority (newest first)
        const timeA = a.lastMessage ? a.lastMessage.seconds : 0;
        const timeB = b.lastMessage ? b.lastMessage.seconds : 0;
        return timeB - timeA;
    });

    sortedDocs.forEach(d => {
        const isOfficialFriend = (d.status === 'friend'); // Cek status teman
        const hasUnreadMessage = d.unread === true;

        // --- LOGIKA FILTER TAB (PERBAIKAN UTAMA DISINI) ---

        // Tab FRIENDS: Hanya tampilkan yang sudah resmi teman
        if (activeFriendTab === 'friends') {
            if (!isOfficialFriend) return;
        }

        // Tab INBOX: Tampilkan jika BUKAN teman (pending request/unknown) ATAU Teman yang punya pesan UNREAD
        if (activeFriendTab === 'inbox') {
            // Jika dia teman resmi TAPI tidak ada pesan baru, jangan tampilkan di Inbox
            if (isOfficialFriend && !hasUnreadMessage) return;
        }

        hasItems = true;

        // Visual Badge Unread
        const unreadBadge = hasUnreadMessage ? `<span style="color:#0f0; font-weight:bold; font-size:9px; margin-right:5px; animation:pulse 1s infinite;">[NEW MSG]</span>` : ``;

        // Tentukan Tombol Aksi
        let actionButtons = "";

        if (activeFriendTab === 'friends') {
            // Tombol di Tab Friends
            actionButtons = `
                <button class="btn-retro" style="padding:2px 5px; font-size:8px; border-color:#0af; color:#0af;" onclick="document.getElementById('customModal').classList.add('hidden'); openPrivateChat('${d.id}', '${d.username}')">CHAT</button>
                <button class="btn-retro danger" style="padding:2px 5px; font-size:8px;" onclick="removeFriend('${d.id}', '${d.username}')">DEL</button>
            `;
        } else {
            // Tombol di Tab Inbox (Reply untuk pesan, Add untuk request)
            if (isOfficialFriend) {
                // Jika teman masuk inbox karena ada chat baru
                actionButtons = `
                    <button class="btn-retro" style="padding:2px 5px; font-size:8px; border-color:#0af; color:#0af;" onclick="document.getElementById('customModal').classList.add('hidden'); openPrivateChat('${d.id}', '${d.username}')">REPLY</button>
                `;
            } else {
                // Jika bukan teman (biasanya sisa data lama atau chat dari non-teman)
                actionButtons = `
                    <button class="btn-retro" style="padding:2px 5px; font-size:8px; border-color:#0af; color:#0af;" onclick="document.getElementById('customModal').classList.add('hidden'); openPrivateChat('${d.id}', '${d.username}')">REPLY</button>
                    <button class="btn-retro equip" style="padding:2px 5px; font-size:8px;" onclick="sendFriendRequest('${d.id}', '${d.username}')">ADD</button>
                `;
            }
        }

        const div = document.createElement('div');
        div.className = "friend-item friend-row";
        div.setAttribute('data-name', (d.username || "Unknown").toLowerCase());
        // Highlight background jika ada pesan baru
        div.style.backgroundColor = hasUnreadMessage ? "rgba(0, 255, 0, 0.1)" : "transparent";

        div.innerHTML = `
            <div style="text-align:left; display:flex; align-items:center; overflow:hidden;">
                ${unreadBadge}
                <div style="display:flex; flex-direction:column;">
                    <div style="color:#fff; font-size:10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:90px;">${d.username}</div>
                    ${hasUnreadMessage ? '<div style="font-size:7px; color:#aaa;">Check inbox</div>' : ''}
                </div>
            </div>
            <div style="display:flex; gap:2px;">
                ${actionButtons}
            </div>
        `;
        container.appendChild(div);
    });

    if (!hasItems) {
        if (activeFriendTab === 'friends') container.innerHTML = `<div style="color:#555; font-size:9px;">No friends found.</div>`;
        else container.innerHTML = `<div style="color:#555; font-size:9px;">Inbox is empty.</div>`;
    }
}

function filterFriendsList() {
    const input = document.getElementById('friendSearch');
    const filter = input.value.toLowerCase();
    const container = document.getElementById('friendsListContainer');
    const items = container.getElementsByClassName('friend-row');
    for (let i = 0; i < items.length; i++) {
        const name = items[i].getAttribute('data-name');
        items[i].style.display = (name.indexOf(filter) > -1) ? "flex" : "none";
    }
}

async function sendFriendRequest(targetUid, targetName) {
    if (!currentUser) return window.showAlert("Info", "Please Login.");
    if (targetUid === currentUser.uid) return window.showAlert("Info", "Cannot add yourself.");
    try {
        const friendRef = doc(db, "users", currentUser.uid, "friends", targetUid);
        const friendSnap = await getDoc(friendRef);
        if (friendSnap.exists() && friendSnap.data().status === 'friend') return window.showAlert("Info", "Already friends!");

        const reqRef = doc(db, "users", targetUid, "friendRequests", currentUser.uid);
        const reqSnap = await getDoc(reqRef);
        if (reqSnap.exists()) return window.showAlert("Info", "Request already sent.");

        await setDoc(reqRef, {
            fromUid: currentUser.uid,
            fromName: currentUser.displayName,
            status: "pending",
            timestamp: new Date()
        });
        window.showAlert("Success", `Friend request sent to ${targetName}!`);
        document.getElementById('customModal').classList.add('hidden');
        updateMissionProgress('friend', 1);

        window.showAlert("Success", `Friend request sent to ${targetName}!`);
    } catch (e) {
        window.showAlert("Error", e.message);
    }
}

async function acceptFriendRequest(requesterUid, requesterName) {
    if (!requesterUid) return;
    try {
        const now = new Date();

        // 1. Update di sisi SAYA (Current User)
        const myFriendRef = doc(db, "users", currentUser.uid, "friends", requesterUid);
        await setDoc(myFriendRef, {
            username: requesterName,
            since: now,
            unread: false,
            status: 'friend', // Pastikan status ini ada
            lastMessage: now
        }, { merge: true });

        // 2. Update di sisi MEREKA (Requester)
        const theirFriendRef = doc(db, "users", requesterUid, "friends", currentUser.uid);
        await setDoc(theirFriendRef, {
            username: currentUser.displayName,
            since: now,
            unread: false,
            status: 'friend', // Pastikan status ini ada
            lastMessage: now
        }, { merge: true });

        // 3. Hapus Request
        const reqRef = doc(db, "users", currentUser.uid, "friendRequests", requesterUid);
        await deleteDoc(reqRef);

        // 4. Refresh UI
        window.showAlert("Success", "You are now friends!");
        openFriendsMenu('friends');

    } catch (e) {
        console.error(e);
        window.showAlert("Error", "Failed to accept friend request.");
    }
}

async function rejectFriendRequest(requesterUid) {
    try {
        await deleteDoc(doc(db, "users", currentUser.uid, "friendRequests", requesterUid));
        openFriendsMenu('friends');
    } catch (e) { console.error(e); }
}

async function removeFriend(targetUid, targetName) {
    if (!confirm(`Are you sure you want to unfriend ${targetName}?`)) return;
    try {
        await deleteDoc(doc(db, "users", currentUser.uid, "friends", targetUid));
        await deleteDoc(doc(db, "users", targetUid, "friends", currentUser.uid));
        openFriendsMenu('friends');
    } catch (e) {
        window.showAlert("Error", "Failed to unfriend: " + e.message);
    }
}

// --- 6. Private Chat System (Updated with Media Preview) ---
function openPrivateChat(targetUid, targetName) {
    activeChatPartner = { uid: targetUid, name: targetName };
    const container = document.getElementById('privateChatContainer');
    container.classList.remove('hidden');

    // Clear Unread Status
    updateDoc(doc(db, "users", currentUser.uid, "friends", targetUid), { unread: false }).catch(e => { });

    const chatId = [currentUser.uid, targetUid].sort().join('_');

    container.innerHTML = `
        <div class="private-chat-overlay">
            <div class="pc-header">
                <span style="color:#00ffff; font-size:12px; font-weight:bold;">${targetName}</span>
                <button class="btn-retro danger" style="padding:2px 6px; font-size:10px;" onclick="closePrivateChat()">X</button>
            </div>
            <div id="pcMessages" class="pc-messages">Loading...</div>
            <div class="pc-input-area">
                <input type="file" id="privateFileInput" accept="image/*,video/*" style="display:none;" onchange="handlePrivateFileSelect(this)">
                <button class="btn-retro" style="padding:2px 5px; margin-right:5px; background:#444;" onclick="triggerPrivateUpload()">📎</button>
                <input type="text" id="pcInput" style="flex:1; background:#000; border:none; color:#fff; font-family:monospace; font-size:11px; padding:5px;" placeholder="Type message...">
                <button class="btn-retro" style="padding:2px 8px; font-size:10px;" onclick="sendPrivateMessage('${chatId}', '${targetUid}')">SEND</button>
            </div>
        </div>
    `;

    document.getElementById('pcInput').onkeydown = (e) => {
        if (e.key === 'Enter') sendPrivateMessage(chatId, targetUid);
    };

    if (unsubscribePrivateChat) unsubscribePrivateChat();

    const msgsRef = collection(db, "privateChats", chatId, "messages");
    const q = query(msgsRef, orderBy("timestamp", "asc"));

    unsubscribePrivateChat = onSnapshot(q, (snapshot) => {
        const box = document.getElementById('pcMessages');
        box.innerHTML = "";
        snapshot.forEach(doc => {
            const m = doc.data();
            const isMe = m.senderUid === currentUser.uid;
            const div = document.createElement('div');
            div.className = `pc-msg ${isMe ? 'me' : 'them'}`;
            let contentHTML = "";
            if (m.type === 'media') {
                if (m.mediaType === 'video') {
                    contentHTML = `<video src="${m.mediaUrl}" class="chat-video-preview" onclick="openMediaPreview('${m.mediaUrl}', 'video')"></video>`;
                } else {
                    contentHTML = `<img src="${m.mediaUrl}" class="chat-media-preview" onclick="openMediaPreview('${m.mediaUrl}', 'image')">`;
                }
            } else {
                contentHTML = m.text;
            }

            div.innerHTML = contentHTML;
            box.appendChild(div);
        });
        box.scrollTop = box.scrollHeight;
    });
}

function closePrivateChat() {
    document.getElementById('privateChatContainer').classList.add('hidden');
    if (unsubscribePrivateChat) unsubscribePrivateChat();
    activeChatPartner = null;
}

async function sendPrivateMessage(chatId, targetUid) {
    const input = document.getElementById('pcInput');
    const text = input.value.trim();
    if (!text) return;

    updateMissionProgress('pm', 1);
    input.value = "";

    try {
        // 1. Simpan Pesan ke Koleksi Chat
        await addDoc(collection(db, "privateChats", chatId, "messages"), {
            text: text,
            senderUid: currentUser.uid,
            timestamp: new Date()
        });

        // 2. Update Status Teman di sisi PENERIMA (Target)
        const recipientFriendRef = doc(db, "users", targetUid, "friends", currentUser.uid);

        // Kita gunakan setDoc dengan merge. 
        // PENTING: Jangan menimpa 'status'. Merge akan mempertahankan field lama yang tidak disebutkan.
        await setDoc(recipientFriendRef, {
            unread: true,
            username: currentUser.displayName,
            lastMessage: new Date()
            // Kita TIDAK menyertakan 'status' disini agar status lama ('friend') tidak tertimpa 
            // jika merge berjalan benar. 
        }, { merge: true });

    } catch (e) {
        console.error("Msg Error", e);
        window.showAlert("Error", "Message failed to send");
    }
}

function playLoginSound() {
    const loginSound = document.getElementById('loginSound');
    if (loginSound) {
        loginSound.currentTime = 0;
        safePlay(loginSound);
    }
}

async function restoreDeviceGuestBackupToUid(targetUser, oldUid, deviceId) {
    if (!targetUser || !db || db.__isMock) return;
    try {
        const targetUserRef = fbDoc(db, "users", targetUser.uid);
        const targetSnap = await fbGetDoc(targetUserRef);
        if (targetSnap.exists()) return;

        const backup = loadDeviceGuestBackup(deviceId);
        const store = loadLocalStore();
        const oldUserDoc = backup?.userDoc || store[`users/${oldUid}`];
        const oldSaveDoc = backup?.saveDoc || store[`userSaves/${oldUid}`];

        if (oldUserDoc) {
            await fbSetDoc(targetUserRef, {
                ...oldUserDoc,
                uid: targetUser.uid,
                displayName: oldUserDoc.displayName || targetUser.displayName || `Guest-${deviceId.slice(-6).toUpperCase()}`,
                displayLower: (oldUserDoc.displayName || targetUser.displayName || `Guest-${deviceId.slice(-6).toUpperCase()}`).toLowerCase(),
                isGuest: true,
                deviceGuestId: deviceId,
                lastLogin: new Date()
            }, { merge: true });
        }
        if (oldSaveDoc) {
            await fbSetDoc(fbDoc(db, "userSaves", targetUser.uid), {
                ...oldSaveDoc,
                lastSaved: new Date()
            }, { merge: true });
        }
    } catch (err) {
        console.warn("Guest backup restore skipped:", err?.code || err?.message);
    }
}

async function doGuestLogin() {
    const msgElement = document.getElementById('authMsg');
    if (msgElement) msgElement.innerText = "Menyiapkan akun Guest perangkat ini...";

    const deviceId = getOrCreateDeviceGuestId();
    const shortCode = deviceId.slice(-6).toUpperCase();
    const savedCustomName = localStorage.getItem(`ordal_guest_name_${deviceId}`);
    const defaultGuestName = savedCustomName || `Guest-${shortCode}`;
    const fallbackGuestUid = `guest_${deviceId}`;

    // Jika Firebase tersedia, coba login Anonymous agar akun Guest per-device langsung tersimpan di Firebase
    if (firebaseReady && auth) {
        try {
            if (auth.currentUser && auth.currentUser.isAnonymous) {
                isGuestMode = false;
                if (msgElement) msgElement.innerText = "";
                await handleAuthStateChange(auth.currentUser);
                
                // --- TUTORIAL TRIGGER FOR GUEST LOGIN (Firebase path) ---
                console.log('[Tutorial] Triggering tutorial after Guest login (Firebase)');
                setTimeout(() => {
                    if (typeof triggerPostLoginTutorial === 'function') {
                        triggerPostLoginTutorial();
                    } else {
                        console.warn('[Tutorial] triggerPostLoginTutorial not available at login');
                    }
                }, 1500);
                return;
            }

            const cred = await signInAnonymously(auth);
            isGuestMode = false;
            if (!cred.user.displayName) {
                await fbUpdateProfile(cred.user, { displayName: defaultGuestName }).catch(() => { });
            }
            const prevAnonUid = localStorage.getItem(`ordal_device_anon_uid_${deviceId}`);
            await restoreDeviceGuestBackupToUid(cred.user, prevAnonUid || fallbackGuestUid, deviceId);
            localStorage.setItem(`ordal_device_anon_uid_${deviceId}`, cred.user.uid);
            sessionStorage.removeItem('ordal_active_guest_session');
            if (msgElement) msgElement.innerText = "";
            return;
        } catch (err) {
            console.warn("Firebase Anonymous Auth fallback ke Device Guest ID:", err?.code || err?.message);
        }
    }

    // Fallback Device Guest (unik per perangkat & otomatis mencoba sync ke Firestore jika diizinkan)
    isGuestMode = !(firebaseReady && db && !db.__isMock);
    const guestUser = {
        uid: fallbackGuestUid,
        displayName: defaultGuestName,
        email: '',
        isGuest: true,
        isDeviceFallbackGuest: true,
        deviceId
    };
    sessionStorage.setItem('ordal_active_guest_session', '1');
    if (msgElement) msgElement.innerText = "";
    await handleAuthStateChange(guestUser);
    
    // --- TUTORIAL TRIGGER FOR GUEST LOGIN ---
    console.log('[Tutorial] Triggering tutorial after Guest login');
    setTimeout(() => {
        if (typeof triggerPostLoginTutorial === 'function') {
            triggerPostLoginTutorial();
        } else {
            console.warn('[Tutorial] triggerPostLoginTutorial not available at login');
        }
    }, 1500);
}

async function saveLinkedGoogleAccountData(googleUser, guestSnapshot, sameUid) {
    if (!googleUser || !db || db.__isMock) return;
    const targetUserRef = fbDoc(db, "users", googleUser.uid);
    const targetSaveRef = fbDoc(db, "userSaves", googleUser.uid);

    const [existingUserSnap, existingSaveSnap] = await Promise.all([
        fbGetDoc(targetUserRef).catch(() => null),
        fbGetDoc(targetSaveRef).catch(() => null)
    ]);

    const existingUser = existingUserSnap?.exists() ? existingUserSnap.data() : null;
    const existingSave = existingSaveSnap?.exists() ? existingSaveSnap.data() : null;
    const finalName = googleUser.displayName || existingUser?.displayName || guestSnapshot.displayName || "Commander";
    const migratedList = Array.isArray(existingUser?.migratedGuestUids) ? [...existingUser.migratedGuestUids] : [];
    const alreadyMigrated = migratedList.includes(guestSnapshot.uid);

    let mergedTickets = existingUser?.tickets ?? 0;
    let mergedCards = existingUser?.cards ?? 0;
    let mergedBadges = { ...(existingUser?.badges || {}) };
    let mergedEquipped = Array.isArray(existingUser?.equippedBadges) && existingUser.equippedBadges.length
        ? existingUser.equippedBadges
        : (guestSnapshot.equippedBadges || []);
    let mergedMissions = Array.isArray(existingUser?.dailyMissions) && existingUser.dailyMissions.length
        ? existingUser.dailyMissions
        : (guestSnapshot.dailyMissions || []);
    let mergedResetTime = existingUser?.lastResetTime || guestSnapshot.lastResetTime || 0;

    if (sameUid || !existingUser) {
        mergedTickets = guestSnapshot.tickets;
        mergedCards = guestSnapshot.cards;
        mergedBadges = { ...(guestSnapshot.badges || {}) };
        mergedEquipped = guestSnapshot.equippedBadges || [];
        mergedMissions = guestSnapshot.dailyMissions || [];
        mergedResetTime = guestSnapshot.lastResetTime || 0;
    } else if (!alreadyMigrated) {
        mergedTickets = Number(existingUser.tickets || 0) + Number(guestSnapshot.tickets || 0);
        mergedCards = Number(existingUser.cards || 0) + Number(guestSnapshot.cards || 0);
        for (const [bId, count] of Object.entries(guestSnapshot.badges || {})) {
            mergedBadges[bId] = Number(mergedBadges[bId] || 0) + Number(count || 0);
        }
    }

    if (!alreadyMigrated) {
        migratedList.push(guestSnapshot.uid);
    }

    await fbSetDoc(targetUserRef, {
        uid: googleUser.uid,
        displayName: finalName,
        displayLower: finalName.toLowerCase(),
        email: googleUser.email || existingUser?.email || "",
        isGuest: false,
        linkedToGoogle: true,
        deviceGuestId: guestSnapshot.deviceId,
        migratedGuestUids: migratedList,
        tickets: mergedTickets,
        cards: mergedCards,
        badges: mergedBadges,
        equippedBadges: mergedEquipped,
        dailyMissions: mergedMissions,
        lastResetTime: mergedResetTime,
        lastLogin: new Date()
    }, { merge: true });

    const guestLevel = Number(guestSnapshot.saveData?.level || 1);
    const existingLevel = Number(existingSave?.level || 1);
    const bestLevel = Math.max(existingLevel, guestLevel);
    await fbSetDoc(targetSaveRef, {
        level: bestLevel,
        passive: existingSave?.passive ?? guestSnapshot.saveData?.passive ?? null,
        passiveCooldown: existingSave?.passiveCooldown ?? guestSnapshot.saveData?.passiveCooldown ?? 0,
        lastSaved: new Date()
    }, { merge: true });

    try {
        localStorage.removeItem(getDeviceGuestBackupKey(guestSnapshot.deviceId));
    } catch { }
}

async function connectGuestToGoogle() {
    if (!currentUser) {
        return window.showAlert("Info", "Silakan masuk terlebih dahulu.");
    }
    if (!isGuestUser(currentUser)) {
        return window.showAlert("Info", `Akun ini sudah terhubung dengan Google (${currentUser.email || currentUser.displayName}).`);
    }
    if (!firebaseReady || !auth) {
        return window.showAlert("Firebase Error", "Konfigurasi Firebase belum tersedia.");
    }

    const deviceId = getOrCreateDeviceGuestId();
    const guestSnapshot = {
        uid: currentUser.uid,
        deviceId,
        displayName: currentUser.displayName || `Guest-${deviceId.slice(-6).toUpperCase()}`,
        tickets: Number(userTickets) || 0,
        cards: Number(userCards) || 0,
        badges: { ...(userBadges || {}) },
        equippedBadges: [...(equippedBadges || [])],
        dailyMissions: JSON.parse(JSON.stringify(dailyMissions || [])),
        lastResetTime: lastResetTime || 0,
        saveData: window.userSaveData ? { ...window.userSaveData } : { level: 1, passive: null, passiveCooldown: 0 }
    };

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    isLinkingGuestAccount = true;
    try {
        let linkedUser = null;
        let sameUid = false;

        if (auth.currentUser && auth.currentUser.isAnonymous) {
            try {
                const linkResult = await linkWithPopup(auth.currentUser, provider);
                linkedUser = linkResult.user;
                sameUid = true;
            } catch (linkErr) {
                if (linkErr?.code === 'auth/credential-already-in-use' || linkErr?.code === 'auth/email-already-in-use') {
                    const cred = GoogleAuthProvider.credentialFromError(linkErr);
                    const signInRes = cred
                        ? await signInWithCredential(auth, cred)
                        : await signInWithPopup(auth, provider);
                    linkedUser = signInRes.user;
                    sameUid = false;
                } else {
                    throw linkErr;
                }
            }
        } else {
            const signInRes = await signInWithPopup(auth, provider);
            linkedUser = signInRes.user;
            sameUid = false;
        }

        isGuestMode = false;
        sessionStorage.removeItem('ordal_active_guest_session');
        await saveLinkedGoogleAccountData(linkedUser, guestSnapshot, sameUid);

        isLinkingGuestAccount = false;
        await handleAuthStateChange(linkedUser);

        window.showAlert(
            "GOOGLE CONNECTED!",
            `Akun Guest berhasil terhubung ke <b>${linkedUser.email || linkedUser.displayName}</b> dan seluruh data tersimpan di Firebase!`
        );
    } catch (error) {
        console.error("Connect Google Error:", error);
        let errorMsg = error?.message || "Gagal menghubungkan akun Google.";
        if (error?.code === 'auth/popup-closed-by-user') {
            errorMsg = "Proses dibatalkan (Popup Google ditutup).";
        } else if (error?.code === 'auth/popup-blocked') {
            errorMsg = "Popup diblokir browser. Izinkan popup untuk menghubungkan ke Google.";
        } else if (error?.code === 'auth/unauthorized-domain') {
            errorMsg = "Domain ini belum ditambahkan di Firebase Console -> Authentication -> Settings -> Authorized domains.";
        }
        window.showAlert("Connect Error", errorMsg);
    } finally {
        isLinkingGuestAccount = false;
    }
}

async function doGoogleLogin() {
    console.log("Memulai login Google...");
    const msgElement = document.getElementById('authMsg');
    if (!firebaseReady || !auth) {
        if (msgElement) msgElement.innerText = "Firebase not configured — entering Guest Mode...";
        return doGuestLogin();
    }
    if (msgElement) msgElement.innerText = "Connecting to Google...";

    try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });

        const result = await signInWithPopup(auth, provider);
        const user = result.user;
        isGuestMode = false;
        sessionStorage.removeItem('ordal_active_guest_session');
        console.log("Login Sukses:", user.displayName);
        
        // --- TUTORIAL TRIGGER FOR GOOGLE LOGIN ---
        console.log('[Tutorial] Triggering tutorial after Google login');
        setTimeout(() => {
            if (typeof triggerPostLoginTutorial === 'function') {
                triggerPostLoginTutorial();
            } else {
                console.warn('[Tutorial] triggerPostLoginTutorial not available at login');
            }
        }, 1500);
    } catch (error) {
        console.error("Login Error:", error);

        let errorMsg = "Login Failed.";

        if (error.code === 'auth/popup-closed-by-user') {
            errorMsg = "Login dibatalkan (Popup ditutup).";
        } else if (error.code === 'auth/popup-blocked') {
            errorMsg = "Popup diblokir browser. Gunakan PLAY AS GUEST atau izinkan popup!";
        } else if (error.code === 'auth/unauthorized-domain') {
            errorMsg = "Domain ini belum diizinkan di Firebase Console (Authentication -> Authorized domains). Gunakan PLAY AS GUEST.";
        } else {
            errorMsg = error.message;
        }

        if (msgElement) msgElement.innerText = errorMsg;
        window.showAlert("Login Error", errorMsg);
    }
}

async function doLogout() {
    try {
        // Clear tutorial flag so it shows again on next login
        localStorage.removeItem('ordal_tutorial_shown');
        console.log('[Tutorial] Tutorial flag cleared on logout');
        
        await signOut(auth);
        console.log("User signed out.");
        window.location.reload();
    } catch (error) {
        console.error("Error signing out:", error);
        window.showAlert("Error", "Gagal Logout");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const btnGoogle = document.getElementById('btnLoginGoogle');
    if (btnGoogle) {
        btnGoogle.addEventListener('click', doGoogleLogin);
        playLoginSound();
        console.log("Tombol Login Google siap digunakan.");
    } else {
        setTimeout(() => {
            const btn = document.getElementById('btnLoginGoogle');
            if (btn) btn.addEventListener('click', doGoogleLogin);
            playLoginSound();
        }, 500);
    }
});


async function loadUserSaveData() {
    if (!currentUser) return;
    try {
        const saveRef = doc(db, "userSaves", currentUser.uid);
        const saveSnap = await getDoc(saveRef);
        if (saveSnap.exists()) window.userSaveData = saveSnap.data();
        else window.userSaveData = { level: 1, passive: null, passiveCooldown: 0 };
    } catch (e) { window.userSaveData = { level: 1, passive: null, passiveCooldown: 0 }; }
}

async function saveUserProgress(lvl, passive, cooldown) {
    if (!currentUser) return;
    window.userSaveData = { level: lvl, passive: passive, passiveCooldown: cooldown };
    try {
        const saveRef = doc(db, "userSaves", currentUser.uid);
        await setDoc(saveRef, {
            level: lvl, passive: passive, passiveCooldown: cooldown, lastSaved: new Date()
        }, { merge: true });
    } catch (e) { console.error(e); }
}

const translations = {
    en: {
        mainMenuTitle: "MAIN MENU",
        continue: "PLAY",
        newGame: "START",
        skinCreator: "DESIGN",
        skinGallery: "BROWSE",
        settings: "CONFIG",
        logout: "LOGOUT",
        pixelEditor: "PIXEL EDITOR",
        clear: "CLR",
        saveDraft: "SAVE",
        publish: "PUBLISH",
        onlineGallery: "ONLINE PUBLISHER",
        mission: "MISSION",
        gacha: "GACHA",
        collection: "COLLECTION",
        search: "SEARCH",
        profile: "PROFILE",
        pausedTitle: "PAUSED",
        resume: "RESUME",
        mainMenu: "MAIN MENU",
        gameOverTitle: "GAME OVER",
        caughtMsg: "You were caught!",
        tryAgain: "TRY AGAIN",
        settingsTitle: "SETTINGS",
        language: "LANGUAGE:",
        soundFx: "SOUND FX:",
        musicBgm: "MUSIC (BGM):",
        uploadBgm: "UPLOAD BGM",
        controls: "CONTROLS:",
        editBtn: "EDIT",
        usageGuide: "GUIDE & USAGE:",
        infoBtn: "INFO",
        saveExit: "SAVE & EXIT",
        multiplayerTitle: "MULTIPLAYER 2P",
        multiplayerBtn: "CO-OP",
        gameSpeed: "GAME SPEED:"
    },
    id: {
        mainMenuTitle: "MENU UTAMA",
        continue: "LANJUT",
        newGame: "MAIN BARU",
        skinCreator: "BUAT SKIN",
        skinGallery: "TERBITKAN",
        settings: "PENGATURAN",
        logout: "KELUAR",
        pixelEditor: "EDITOR PIXEL",
        clear: "HAPUS",
        saveDraft: "SIMPAN",
        publish: "TERBIT",
        onlineGallery: "PUBLISHER ONLINE",
        mission: "MISI",
        gacha: "GACHA",
        collection: "KOLEKSI",
        search: "CARI",
        profile: "PROFIL",
        pausedTitle: "JEDA",
        resume: "LANJUTKAN",
        mainMenu: "MENU UTAMA",
        gameOverTitle: "GAME OVER",
        caughtMsg: "Kamu tertangkap!",
        tryAgain: "COBA LAGI",
        settingsTitle: "PENGATURAN",
        language: "BAHASA:",
        soundFx: "EFEK SUARA:",
        musicBgm: "MUSIK (BGM):",
        uploadBgm: "UNGGAH BGM",
        controls: "KONTROL:",
        editBtn: "UBAH",
        usageGuide: "PANDUAN & PENGGUNAAN:",
        infoBtn: "INFO",
        saveExit: "SIMPAN & KELUAR",
        multiplayerTitle: "MULTIPLAYER 2P",
        multiplayerBtn: "MAIN BARENG",
        gameSpeed: "KECEPATAN:"
    },
    ja: {
        mainMenuTitle: "メインメニュー",
        continue: "つづきから",
        newGame: "ニューゲーム",
        skinCreator: "スキン作成",
        skinGallery: "ギャラリー",
        settings: "設定",
        logout: "ログアウト",
        pixelEditor: "ピクセルエディタ",
        clear: "消去",
        saveDraft: "保存",
        publish: "公開",
        onlineGallery: "オンライン公開",
        mission: "ミッション",
        gacha: "ガチャ",
        collection: "コレクション",
        search: "検索",
        profile: "プロフィール",
        pausedTitle: "一時停止",
        resume: "再開",
        mainMenu: "メインメニュー",
        gameOverTitle: "ゲームオーバー",
        caughtMsg: "捕まってしまった！",
        tryAgain: "もう一度",
        settingsTitle: "設定",
        language: "言語:",
        soundFx: "効果音:",
        musicBgm: "音楽 (BGM):",
        uploadBgm: "BGM変更",
        controls: "操作設定:",
        editBtn: "編集",
        usageGuide: "操作ガイド:",
        infoBtn: "詳細",
        saveExit: "保存して戻る",
        multiplayerTitle: "マルチプレイ 2P",
        multiplayerBtn: "協力プレイ",
        gameSpeed: "ゲーム速度:"
    }
};

async function changeLanguage(persist = true, explicitLang = null) {
    const langEl = document.getElementById('langSelect');
    const ingameEl = document.getElementById('ingameLangSelect');
    const hudBtn = document.getElementById('btnHudLang');

    const lang = explicitLang || (langEl ? langEl.value : 'en');
    if (langEl && langEl.value !== lang) langEl.value = lang;
    if (ingameEl && ingameEl.value !== lang) ingameEl.value = lang;
    if (hudBtn) hudBtn.innerText = lang.toUpperCase();

    const t = translations[lang] || translations.en;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (t[key]) el.innerText = t[key];
    });
    if (persist && currentUser) {
        try {
            await setDoc(doc(db, "users", currentUser.uid), {
                settings: { sound: window.gameSoundEnabled, lang }
            }, { merge: true });
        } catch (e) { console.error("Failed saving language to Firebase:", e); }
    }
}

window.toggleLanguage = function () {
    const order = ['en', 'id', 'ja'];
    const langEl = document.getElementById('langSelect');
    const current = langEl ? langEl.value : 'en';
    const next = order[(order.indexOf(current) + 1) % order.length];
    changeLanguage(true, next);
};

const GRID_SIZE = 12;
let pixelData = Array(GRID_SIZE * GRID_SIZE).fill('transparent');
let selectedColor = '#FFFFFF';
let isDrawing = false;
const paletteColors = ['#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#00FFFF', '#FF00FF', '#FFA500', '#808080', '#8B4513', 'transparent'];

function initEditor() {
    const grid = document.getElementById('pixelGrid');
    grid.innerHTML = '';
    pixelData.forEach((col, idx) => {
        const cell = document.createElement('div');
        cell.className = 'pixel-cell';
        cell.dataset.index = idx;
        cell.style.backgroundColor = col;
        cell.addEventListener('mouseover', () => { if (isDrawing) paintCell(cell, idx); });
        grid.appendChild(cell);
    });
    const pal = document.getElementById('palette');
    pal.innerHTML = '';
    paletteColors.forEach(c => {
        const swatch = document.createElement('div');
        swatch.style.width = '20px'; swatch.style.height = '20px'; swatch.style.border = '1px solid #555'; swatch.style.cursor = 'pointer';
        swatch.style.backgroundColor = c;
        if (c === 'transparent') swatch.style.background = 'repeating-linear-gradient(45deg, #ccc 0, #ccc 5px, #fff 5px, #fff 10px)';
        swatch.onclick = () => { selectedColor = c; };
        pal.appendChild(swatch);
    });

    const saveGroup = document.querySelector('.editor-controls');
    if (!document.getElementById('sellOptionContainer')) {
        const sellHTML = `
            <div id="sellOptionContainer" style="margin-top:10px; border-top:1px dashed #444; padding-top:10px; text-align:left;">
                <label style="display:flex; align-items:center; gap:5px; font-size:10px; cursor:pointer;">
                    <input type="checkbox" id="isForSaleCheckbox" onchange="document.getElementById('sellInputs').classList.toggle('hidden', !this.checked)">
                    SELL THIS SKIN?
                </label>
                <div id="sellInputs" class="hidden" style="margin-top:5px;">
                    <div style="font-size:8px; color:#aaa;">Price :</div>
                    <input type="text" id="priceInput" placeholder="Price..." style="width:100%; background:#222; border:1px solid #555; color:#fff; font-size:10px; padding:3px; margin-bottom:5px;">
                    
                    <div style="font-size:8px; color:#aaa;">WhatsApp Number (Start with 62 dll):</div>
                    <input type="text" id="phoneInput" placeholder="e.g. 62812345678" style="width:100%; background:#222; border:1px solid #555; color:#fff; font-size:10px; padding:3px; margin-bottom:5px;">

                    <div style="font-size:8px; color:#aaa;">Bank Name / E-Wallet :</div>
                    <input type="text" id="bankNameInput" placeholder="Bank Name..." style="width:100%; background:#222; border:1px solid #555; color:#fff; font-size:10px; padding:3px; margin-bottom:5px;">

                    <div style="font-size:8px; color:#aaa;">Account Number (No. Rekening):</div>
                    <input type="text" id="bankNumInput" placeholder="1234xxxx" style="width:100%; background:#222; border:1px solid #555; color:#fff; font-size:10px; padding:3px; margin-bottom:5px;">

                    <div style="font-size:8px; color:#aaa;">Seller Address (Domisili/Kota):</div>
                    <input type="text" id="addressInput" placeholder="e.g. Jakarta" style="width:100%; background:#222; border:1px solid #555; color:#fff; font-size:10px; padding:3px;">
                </div>
            </div>
        `;
        const nameInput = document.getElementById('skinNameInput');
        nameInput.insertAdjacentHTML('afterend', sellHTML);
    }
}

function paintCell(cell, idx) {
    pixelData[idx] = selectedColor;
    cell.style.backgroundColor = selectedColor;
}

function startPainting(e) {
    isDrawing = true;
    if (e.target.classList.contains('pixel-cell')) paintCell(e.target, e.target.dataset.index);
}

function stopPainting() { isDrawing = false; }

function handleImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (event) {
        const img = new Image();
        img.onload = function () {
            imageToPixelData(img);
        }
        img.src = event.target.result;
    }
    reader.readAsDataURL(file);
}

function imageToPixelData(img) {
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = GRID_SIZE; tempCanvas.height = GRID_SIZE;
    const tCtx = tempCanvas.getContext('2d');
    tCtx.drawImage(img, 0, 0, GRID_SIZE, GRID_SIZE);
    const pData = tCtx.getImageData(0, 0, GRID_SIZE, GRID_SIZE).data;
    for (let i = 0; i < pData.length; i += 4) {
        const r = pData[i], g = pData[i + 1], b = pData[i + 2], a = pData[i + 3];
        const pixelIndex = i / 4;
        pixelData[pixelIndex] = a < 128 ? 'transparent' : `rgb(${r},${g},${b})`;
    }
    initEditor();
}

function openEditor() {
    if (document.getElementById('menuScreen').classList.contains('hidden') === false) {
        editingSkinId = null;
        document.getElementById('skinNameInput').value = "";
        clearGrid();
        document.querySelector('[data-i18n="publish"]').innerText = "PUBLISH";
    }
    document.getElementById('menuScreen').classList.add('hidden');
    document.getElementById('editorScreen').classList.remove('hidden');
    initEditor();
}

function clearGrid() { pixelData.fill('transparent'); initEditor(); }

function generateSkinImage() {
    const c = document.createElement('canvas');
    c.width = GRID_SIZE; c.height = GRID_SIZE;
    const ctx = c.getContext('2d');
    pixelData.forEach((color, i) => {
        if (color !== 'transparent') {
            ctx.fillStyle = color;
            ctx.fillRect(i % GRID_SIZE, Math.floor(i / GRID_SIZE), 1, 1);
        }
    });
    return c.toDataURL();
}

async function saveDraft() {
    const skinName = document.getElementById('skinNameInput').value || "Untitled";
    if (currentUser) {
        try {
            await setDoc(doc(db, "users", currentUser.uid), {
                draft: {
                    name: skinName,
                    pixels: pixelData,
                    updatedAt: new Date()
                }
            }, { merge: true });
            updateMissionProgress('draft', 1);
            window.showAlert("System", "Draft Saved to Firebase!");
        } catch (e) {
            window.showAlert("Error", "Failed to save draft: " + e.message);
        }
    } else {
        window.showAlert("Info", "Please login to save draft to Firebase.");
    }
}

async function loadDraft() {
    if (!currentUser) return;
    try {
        const snap = await getDoc(doc(db, "users", currentUser.uid));
        if (snap.exists() && snap.data().draft) {
            const d = snap.data().draft;
            if (Array.isArray(d.pixels)) pixelData = d.pixels;
            if (d.name && document.getElementById('skinNameInput')) {
                document.getElementById('skinNameInput').value = d.name;
            }
        }
    } catch (e) { console.warn("Failed loading draft from Firebase:", e); }
}

async function publishSkin() {
    const name = document.getElementById('skinNameInput').value;
    const type = document.querySelector('input[name="skinType"]:checked').value;

    const isForSale = document.getElementById('isForSaleCheckbox').checked;
    const phoneNumber = document.getElementById('phoneInput').value.trim();
    const priceVal = document.getElementById('priceInput').value.trim();

    const bankName = document.getElementById('bankNameInput').value.trim();
    const bankNum = document.getElementById('bankNumInput').value.trim();
    const address = document.getElementById('addressInput').value.trim();

    if (!name) return window.showAlert("Error", "Name is required!");
    if (isForSale) {
        if (!phoneNumber) return window.showAlert("Error", "Phone number is required!");
        if (!priceVal) return window.showAlert("Error", "Price is required!");
        if (!bankName || !bankNum) return window.showAlert("Error", "Bank Name & Number required!");
    }

    const imgData = generateSkinImage();

    const skinData = {
        name: name,
        type: type,
        author: currentUser.displayName,
        authorId: currentUser.uid,
        imageData: imgData,
        isForSale: isForSale,
        phoneNumber: phoneNumber,
        price: priceVal,
        bankName: bankName,
        bankNum: bankNum,
        address: address
    };

    try {
        if (editingSkinId) {
            const skinRef = doc(db, "skins", editingSkinId);
            await updateDoc(skinRef, skinData);
            window.showAlert("Success", "Skin Updated Successfully!");
        } else {
            skinData.ratingTotal = 0;
            skinData.ratingCount = 0;
            skinData.createdAt = new Date();
            await addDoc(collection(db, "skins"), skinData);
            updateMissionProgress('publish', 1);
            window.showAlert("Success", "Skin Published!");
        }

        editingSkinId = null;
        document.querySelector('[data-i18n="publish"]').innerText = "PUBLISH";
        backToMenu();
    } catch (e) { window.showAlert("Error", e.message); }
}

function openCodeEditor() {
    document.getElementById('menuScreen').classList.add('hidden');
    document.getElementById('codeEditorScreen').classList.remove('hidden');
}

function testCSS() {
    document.getElementById('customTheme').innerHTML = document.getElementById('cssInput').value;
    updateMissionProgress('theme_test', 1);
}

function resetCSS() {
    document.getElementById('customTheme').innerHTML = "";
    document.getElementById('cssInput').value = "";
}

async function publishTheme() {
    const css = document.getElementById('cssInput').value;
    const name = document.getElementById('themeNameInput').value;
    if (!name || !css) return window.showAlert("Error", "Name & CSS required");
    await addDoc(collection(db, "skins"), {
        name: name, type: 'theme', author: currentUser.displayName, authorId: currentUser.uid,
        cssData: css, createdAt: new Date(), ratingTotal: 0, ratingCount: 0, isForSale: false
    });
    window.showAlert("Success", "Theme Published!"); backToMenu();
}
let viewedSkinId = null;
let viewedSkinData = null;
let allSkinsCache = [];
let currentFilter = 'all';
let unsubscribeComments = null;

async function openGallery() {
    document.getElementById('menuScreen').classList.add('hidden');
    document.getElementById('galleryScreen').classList.remove('hidden');
    document.getElementById('galleryList').innerHTML = "Loading...";

    const q = query(collection(db, "skins"), orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    allSkinsCache = [];
    snapshot.forEach(doc => { allSkinsCache.push({ id: doc.id, ...doc.data() }); });
    filterGallery();
}

function setGalleryFilter(type, btn) {
    currentFilter = type;
    document.querySelectorAll('#galleryScreen button').forEach(b => b.style.borderColor = "#555");
    if (btn) btn.style.borderColor = "var(--accent)";
    filterGallery();
}

function filterGallery() {
    const search = document.getElementById('gallerySearch').value.toLowerCase();
    const list = document.getElementById('galleryList');
    list.innerHTML = "";
    updateMissionProgress('search_skin', 1);

    const filtered = allSkinsCache.filter(skin => {
        let matchesType = true;
        if (currentFilter === 'player') matchesType = (skin.type === 'player');
        else if (currentFilter === 'theme') matchesType = (skin.type === 'theme');
        else if (currentFilter === 'enemy') matchesType = (skin.type === 'enemy');
        const matchesSearch = skin.name.toLowerCase().includes(search);
        return matchesType && matchesSearch;
    });

    filtered.forEach(d => {
        const card = document.createElement('div');
        card.style.cssText = "background:rgba(0,0,0,0.6); border:1px solid #444; margin:5px; padding:10px; width:140px; text-align:center; border-radius:4px; position:relative;";

        let displayHTML = d.type === 'theme' ? `<div style="height:60px; display:flex; align-items:center; justify-content:center; border:1px solid #555; margin-bottom:5px;">CSS</div>` : `<img src="${d.imageData}" style="width:60px; height:60px; image-rendering:pixelated; border:1px solid #555; margin-bottom:5px;">`;

        const avg = d.ratingCount > 0 ? (d.ratingTotal / d.ratingCount).toFixed(1) : "0.0";

        let saleBadge = "";
        if (d.isForSale) {
            saleBadge = `<div style="position:absolute; top:2px; right:2px; background:gold; color:black; font-size:7px; padding:2px; font-weight:bold;">$$$</div>`;
        }

        card.innerHTML = `
            ${saleBadge}
            ${displayHTML}
            <div style="font-size:8px;">
                <b style="color:var(--accent)">${d.name}</b><br>${d.type}<br>
                <span style="color:gold">★ ${avg}</span>
            </div>
            <button class="btn-retro" style="padding:5px; width:100%; margin:5px 0 0 0;" onclick="window.viewSkin('${d.id}')">VIEW</button>
        `;
        list.appendChild(card);
    });
}

window.viewSkin = async (id) => {
    viewedSkinId = id;
    document.getElementById('skinDetailScreen').classList.remove('hidden');

    let data = allSkinsCache.find(s => s.id === id);
    if (!data) {
        const docSnap = await getDoc(doc(db, "skins", id));
        if (docSnap.exists()) data = { id: id, ...docSnap.data() };
        else return window.showAlert("Error", "Skin not found");
    }
    viewedSkinData = data;

    document.getElementById('detailTitle').innerText = data.name;
    document.getElementById('detailType').innerText = data.type.toUpperCase();

    const authorEl = document.getElementById('detailAuthor');
    authorEl.innerText = data.author;
    authorEl.style.color = "#0af";
    authorEl.style.textDecoration = "underline";
    authorEl.style.cursor = "pointer";
    authorEl.onclick = () => viewUserProfile(data.authorId, data.author);

    const avg = data.ratingCount > 0 ? (data.ratingTotal / data.ratingCount).toFixed(1) : "0.0";
    document.getElementById('ratingValue').innerText = avg;
    document.getElementById('ratingCount').innerText = data.ratingCount || 0;
    document.querySelectorAll('#starContainer span').forEach(s => s.classList.remove('active'));

    const contentArea = document.getElementById('detailContentArea');

    let priceHTML = "";
    let bankInfoHTML = "";

    if (data.isForSale && data.price) {
        priceHTML = `<div style="color:gold; font-size:12px; margin-bottom:5px; font-weight:bold;">PRICE: ${data.price}</div>`;
        if (currentUser && data.authorId !== currentUser.uid) {
            bankInfoHTML = `
                <div style="background:#222; border:1px solid #555; padding:5px; margin-bottom:5px; font-size:8px; color:#ccc; text-align:left;">
                    <div style="color:gold; font-weight:bold; border-bottom:1px solid #444; margin-bottom:2px;">PAYMENT DETAILS:</div>
                    <div>BANK: <span style="color:#fff">${data.bankName || '-'}</span></div>
                    <div>NO.REK: <span style="color:#fff; font-family:monospace;">${data.bankNum || '-'}</span></div>
                    <div>ADDRESS: <span style="color:#fff">${data.address || '-'}</span></div>
                </div>
             `;
        }
    }

    if (data.type === 'theme') {
        contentArea.innerHTML = `${priceHTML}${bankInfoHTML}<textarea readonly style="width:100%; height:80px; font-size:6px; background:#111; color:#aaa; border:none;">${data.cssData}</textarea>`;
    } else {
        contentArea.innerHTML = `${priceHTML}${bankInfoHTML}<img src="${data.imageData}" style="width:100px; height:100px; border:2px solid #fff; image-rendering:pixelated;">`;
    }

    const deleteBtnOriginal = document.getElementById('btnDeleteSkin');
    const container = deleteBtnOriginal.parentElement;
    deleteBtnOriginal.classList.add('hidden');

    let actionGroup = document.getElementById('customActionGroup');
    if (!actionGroup) {
        actionGroup = document.createElement('div');
        actionGroup.id = 'customActionGroup';
        actionGroup.style.cssText = "display:flex; gap:5px; margin-top:10px; width:100%; flex-wrap:wrap;";
        container.appendChild(actionGroup);
    }
    actionGroup.innerHTML = "";

    const isOwner = currentUser && (data.authorId === currentUser.uid);
    let hasAccess = isOwner;

    if (!isOwner && currentUser && data.isForSale) {
        const permRef = doc(db, "skins", id, "buyers", currentUser.uid);
        const permSnap = await getDoc(permRef);
        if (permSnap.exists()) hasAccess = true;
    }
    else if (!data.isForSale) {
        hasAccess = true;
    }

    if (hasAccess) {
        const btnEquip = document.createElement('button');
        btnEquip.className = 'btn-retro equip';
        btnEquip.innerText = "EQUIP";
        btnEquip.style.flex = "1";
        btnEquip.onclick = useThisSkin;
        actionGroup.appendChild(btnEquip);
    } else {
        const btnBuy = document.createElement('button');
        btnBuy.className = 'btn-retro buy';
        btnBuy.innerText = "BUY (WHATSAPP)";
        btnBuy.style.flex = "1";
        btnBuy.onclick = () => {
            const msg = `Hello, I want to buy your skin: *${data.name}* (Price: ${data.price}).\n\nI will transfer to:\nBank: ${data.bankName}\nRek: ${data.bankNum}\n\nMy Username: *${currentUser.displayName}*\nMy ID: *${currentUser.uid}*\nPlease check and grant access.`;
            const url = `https://wa.me/${data.phoneNumber}?text=${encodeURIComponent(msg)}`;
            window.open(url, '_blank');
        };
        actionGroup.appendChild(btnBuy);
    }

    const btnShare = document.createElement('button');
    btnShare.className = 'btn-retro share';
    btnShare.innerText = "SHARE";
    btnShare.style.flex = "1";
    btnShare.onclick = () => shareSkinToChat(data);
    actionGroup.appendChild(btnShare);

    const oldPanel = document.getElementById('ownerPanel');
    if (oldPanel) oldPanel.remove();

    if (isOwner) {
        const btnEdit = document.createElement('button');
        btnEdit.className = 'btn-retro';
        btnEdit.innerText = "EDIT";
        btnEdit.style.flex = "1";
        btnEdit.style.borderColor = "#FFFF00";
        btnEdit.style.color = "#FFFF00";
        btnEdit.onclick = () => editCurrentSkin(id);
        actionGroup.appendChild(btnEdit);

        const btnDelete = document.createElement('button');
        btnDelete.className = 'btn-retro danger';
        btnDelete.innerText = "DELETE";
        btnDelete.style.flex = "1";
        btnDelete.onclick = deleteCurrentSkin;
        actionGroup.appendChild(btnDelete);

        if (data.isForSale) {
            const ownerPanel = document.createElement('div');
            ownerPanel.id = 'ownerPanel';
            ownerPanel.className = 'access-control-panel';
            ownerPanel.innerHTML = `
                <div style="color:gold; font-size:10px; margin-bottom:5px; border-bottom:1px solid #333; padding-bottom:3px;">
                    OWNER CONTROL: MANAGE ACCESS
                </div>
                
                <div style="display:flex; gap:5px; margin-bottom:5px;">
                    <input type="text" id="accessSearchInput" class="access-input" placeholder="Enter Username or ID..." style="width:70%;">
                    <button class="btn-retro" style="font-size:8px; padding:2px; flex:1;" onclick="searchUserForGrant()">SEARCH</button>
                </div>
                
                <div id="grantResultArea" style="min-height:30px; border:1px dashed #333; padding:5px; background:#000;">
                    <div style="color:#555; font-size:8px; text-align:center; padding-top:5px;">Search user to manage access</div>
                </div>
            `;
            container.appendChild(ownerPanel);
        }
    }

    loadComments(id);
    await checkUserRating(id);
};

function editCurrentSkin(id) {
    if (!viewedSkinData) return;
    editingSkinId = id;

    document.getElementById('skinNameInput').value = viewedSkinData.name;
    document.getElementById('isForSaleCheckbox').checked = viewedSkinData.isForSale || false;
    document.getElementById('sellInputs').classList.toggle('hidden', !viewedSkinData.isForSale);
    document.getElementById('priceInput').value = viewedSkinData.price || "";
    document.getElementById('phoneInput').value = viewedSkinData.phoneNumber || "";
    document.getElementById('bankNameInput').value = viewedSkinData.bankName || "";
    document.getElementById('bankNumInput').value = viewedSkinData.bankNum || "";
    document.getElementById('addressInput').value = viewedSkinData.address || "";

    const radios = document.getElementsByName('skinType');
    radios.forEach(r => {
        if (r.value === viewedSkinData.type) r.checked = true;
    });

    if (viewedSkinData.type !== 'theme') {
        const img = new Image();
        img.src = viewedSkinData.imageData;
        img.onload = () => {
            imageToPixelData(img);
            closeDetail();
            document.querySelector('[data-i18n="publish"]').innerText = "UPDATE";
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('editorScreen').classList.remove('hidden');
            document.getElementById('galleryScreen').classList.add('hidden');
        };
    } else {
        window.showAlert("Info", "CSS Theme update not fully visual yet.");
    }
}

async function searchUserForGrant() {
    const input = document.getElementById('accessSearchInput').value.trim();
    const resultArea = document.getElementById('grantResultArea');

    if (!input) {
        resultArea.innerHTML = "<div style='color:red; font-size:8px;'>Please enter a name or ID.</div>";
        return;
    }

    resultArea.innerHTML = "<div style='color:#aaa; font-size:8px; text-align:center;'>Searching Database...</div>";

    let targetUid = null;
    let targetName = null;

    try {
        const userDocRef = doc(db, "users", input);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
            const uData = userDocSnap.data();
            targetUid = uData.uid || userDocSnap.id;
            targetName = uData.displayName || uData.email || targetUid;
        } else {
            const usersRef = collection(db, "users");
            const q = query(usersRef, where("displayLower", "==", input.toLowerCase()));
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
                const d = querySnapshot.docs[0];
                targetUid = d.data().uid || d.id;
                targetName = d.data().displayName || d.data().email || targetUid;
            } else {
                // Fallback untuk akun lama yang belum memiliki displayLower
                const allSnap = await getDocs(query(usersRef, limit(100)));
                const lower = input.toLowerCase();
                for (const d of allSnap.docs) {
                    const ud = d.data();
                    const dn = String(ud.displayName || '').toLowerCase();
                    const em = String(ud.email || '').toLowerCase();
                    if (dn === lower || em === lower) {
                        targetUid = ud.uid || d.id;
                        targetName = ud.displayName || ud.email || targetUid;
                        break;
                    }
                }
            }
        }

        if (!targetUid) {
            resultArea.innerHTML = `<div style='color:#ff4444; font-size:8px; text-align:center;'>User "${input}" not found.</div>`;
            return;
        }

        const buyerRef = doc(db, "skins", viewedSkinId, "buyers", targetUid);
        const buyerSnap = await getDoc(buyerRef);
        const hasAccess = buyerSnap.exists();

        let statusColor = hasAccess ? "#00ff00" : "#555";
        let statusText = hasAccess ? "ACCESS GRANTED" : "NO ACCESS";
        let btnText = hasAccess ? "REVOKE (UNGRANT)" : "GRANT ACCESS";
        let btnClass = hasAccess ? "btn-retro danger" : "btn-retro equip";
        let actionFn = hasAccess ? "revoke" : "grant";

        const safeName = String(targetName).replace(/</g, '&lt;').replace(/>/g, '&gt;');
        resultArea.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                <div style="text-align:left;">
                    <div style="color:var(--accent); font-weight:bold; font-size:10px;">${safeName}</div>
                    <div style="color:#777; font-size:7px; font-family:monospace;">ID: ${targetUid}</div>
                </div>
                <div style="font-size:8px; color:${statusColor}; border:1px solid ${statusColor}; padding:2px 4px;">
                    ${statusText}
                </div>
            </div>
            <button id="btnToggleGrantAccess" class="${btnClass}" style="width:100%; font-size:9px; padding:5px;">
                ${btnText}
            </button>
        `;
        const toggleBtn = document.getElementById('btnToggleGrantAccess');
        if (toggleBtn) {
            toggleBtn.onclick = () => toggleUserAccess(targetUid, targetName, actionFn);
        }

    } catch (e) {
        console.error(e);
        resultArea.innerHTML = `<div style='color:red; font-size:8px;'>Error: ${e.message}</div>`;
    }
}

async function toggleUserAccess(targetUid, targetName, action) {
    if (!viewedSkinId) return;

    const confirmTitle = action === 'grant' ? "GRANT ACCESS" : "REVOKE ACCESS";
    const confirmMsg = action === 'grant'
        ? `Berikan akses skin ini ke ${targetName}?`
        : `Cabut (Revoke) akses skin ini dari ${targetName}?`;

    window.showConfirm(confirmTitle, confirmMsg, async () => {
        const resultArea = document.getElementById('grantResultArea');
        if (resultArea) resultArea.innerHTML = "<div style='color:#aaa; font-size:8px; text-align:center;'>Updating Access...</div>";

        try {
            const buyerRef = doc(db, "skins", viewedSkinId, "buyers", targetUid);

            if (action === 'grant') {
                await setDoc(buyerRef, {
                    grantedAt: new Date(),
                    grantedBy: currentUser.uid,
                    username: targetName
                });
                try {
                    await addDoc(collection(db, "users", targetUid, "inbox"), {
                        type: 'skin_access',
                        title: "🔑 Akses Skin Diberikan",
                        body: `Selamat! Kamu telah diberikan akses skin oleh pemilik (${currentUser.displayName || 'Admin'}).`,
                        tickets: 0,
                        claimed: true,
                        read: false,
                        createdAt: Date.now()
                    });
                } catch (e) { }
                window.showAlert("SUCCESS", `Access GRANTED to ${targetName}`);
            } else {
                await deleteDoc(buyerRef);
                try {
                    await addDoc(collection(db, "users", targetUid, "inbox"), {
                        type: 'skin_access',
                        title: "🔒 Akses Skin Dicabut",
                        body: `Akses skin kamu telah dicabut (Revoke) oleh pemilik (${currentUser.displayName || 'Admin'}).`,
                        tickets: 0,
                        claimed: true,
                        read: false,
                        createdAt: Date.now()
                    });
                } catch (e) { }
                window.showAlert("REVOKED", `Access REMOVED from ${targetName}`);
            }
            const searchIn = document.getElementById('accessSearchInput');
            if (searchIn) searchIn.value = targetName;
            await searchUserForGrant();
        } catch (e) {
            window.showAlert("ERROR", "Failed to update access: " + e.message);
            const searchIn = document.getElementById('accessSearchInput');
            if (searchIn) searchIn.value = targetName;
            searchUserForGrant();
        }
    });
}

async function checkUserRating(skinId) {
    if (!currentUser) return;
    const q = query(collection(db, "skins", skinId, "ratings"), where("uid", "==", currentUser.uid));
    await getDocs(q);
}

async function submitRating(score) {
    if (!currentUser) return window.showAlert("Info", "Login to rate!");
    if (!viewedSkinId) return;

    const skinRef = doc(db, "skins", viewedSkinId);
    const userRatingRef = doc(db, "skins", viewedSkinId, "ratings", currentUser.uid);

    try {
        await runTransaction(db, async (transaction) => {
            const skinDoc = await transaction.get(skinRef);
            if (!skinDoc.exists()) throw "Skin not found";

            const userRatingDoc = await transaction.get(userRatingRef);
            let newTotal = skinDoc.data().ratingTotal || 0;
            let newCount = skinDoc.data().ratingCount || 0;

            if (userRatingDoc.exists()) {
                const oldRating = userRatingDoc.data().rating;
                newTotal = newTotal - oldRating + score;
            } else {
                newTotal += score;
                newCount += 1;
            }

            transaction.set(userRatingRef, { rating: score, uid: currentUser.uid, timestamp: new Date() });
            transaction.update(skinRef, { ratingTotal: newTotal, ratingCount: newCount });
        });

        window.showAlert("Thanks", "Rating Submitted!");
        const updatedDoc = await getDoc(skinRef);
        const data = updatedDoc.data();
        const avg = (data.ratingTotal / data.ratingCount).toFixed(1);
        document.getElementById('ratingValue').innerText = avg;
        document.getElementById('ratingCount').innerText = data.ratingCount;
        updateMissionProgress('rate', 1);

        window.showAlert("Thanks", "Rating Submitted!");
        const cacheIndex = allSkinsCache.findIndex(s => s.id === viewedSkinId);
        if (cacheIndex !== -1) {
            allSkinsCache[cacheIndex].ratingTotal = data.ratingTotal;
            allSkinsCache[cacheIndex].ratingCount = data.ratingCount;
        }
    } catch (e) { window.showAlert("Error", "Error submitting rating"); }
}

function loadComments(skinId) {
    if (unsubscribeComments) unsubscribeComments();
    const list = document.getElementById('commentList');
    list.innerHTML = "Loading...";

    const q = query(collection(db, "skins", skinId, "comments"), orderBy("timestamp", "desc"));
    unsubscribeComments = onSnapshot(q, (snapshot) => {
        list.innerHTML = "";
        if (snapshot.empty) { list.innerHTML = "<div style='color:#777; font-size:8px;'>No comments yet.</div>"; return; }

        snapshot.forEach(doc => {
            const c = doc.data();
            const div = document.createElement('div');
            div.className = 'comment-item';
            div.innerHTML = `<span class="comment-author" style="cursor:pointer; color:#0af;" onclick="viewUserProfile('${c.uid}', '${c.author}')">${c.author}:</span> ${c.text}`;
            list.appendChild(div);
        });
    });
}

async function submitComment() {
    if (!currentUser) return window.showAlert("Info", "Login to comment!");
    const txt = document.getElementById('commentInput').value;
    updateMissionProgress('comment', 1);
    if (!txt.trim()) return;

    await addDoc(collection(db, "skins", viewedSkinId, "comments"), {
        text: txt, author: currentUser.displayName, uid: currentUser.uid, timestamp: new Date()
    });
    document.getElementById('commentInput').value = "";
}

async function deleteCurrentSkin() {
    window.showConfirm("DELETE SKIN", "Are you sure? This cannot be undone.", async () => {
        await deleteDoc(doc(db, "skins", viewedSkinId));
        window.showAlert("Deleted", "Skin has been removed.");
        closeDetail();
        openGallery();
    });
}

function useThisSkin() {
    if (!viewedSkinData) return;
    if (viewedSkinData.type === 'theme') {
        document.getElementById('customTheme').innerHTML = viewedSkinData.cssData;
        updateMissionProgress('equip', 1);

        window.showAlert("Equipped", "Skin applied to game!");
    } else {
        const img = new Image();
        img.src = viewedSkinData.imageData;
        img.onload = () => {
            if (viewedSkinData.type === 'player') window.gamePlayerImg = img;
            else if (viewedSkinData.type === 'floor') window.gameFloorImg = img;
            else if (viewedSkinData.type === 'enemy') window.gameEnemyImg = img;
            currentSkinData = viewedSkinData.imageData;
        };
    }
    window.showAlert("Equipped", "Skin applied to game!");
    closeDetail();
    backToMenu();
}

function resetSkin() {
    window.gamePlayerImg = null; window.gameFloorImg = null; window.gameEnemyImg = null;
    document.getElementById('customTheme').innerHTML = "";
    window.showAlert("Reset", "Default skin restored.");
    closeDetail();
}

function closeDetail() {
    if (unsubscribeComments) unsubscribeComments();
    document.getElementById('skinDetailScreen').classList.add('hidden');
}

let userControlPositions = {};

function openSettings() {
    document.getElementById('menuScreen').classList.add('hidden');
    document.getElementById('settingsScreen').classList.remove('hidden');

    const bgmNameEl = document.getElementById('bgmName');
    const musicContainer = bgmNameEl ? bgmNameEl.parentElement : document.getElementById('settingsScreen');
    if (musicContainer && !document.getElementById('btnResetMusic')) {
        const btnReset = document.createElement('button');
        btnReset.id = 'btnResetMusic';
        btnReset.className = 'btn-retro';
        btnReset.innerText = "USE DEFAULT MUSIC";
        btnReset.style.marginTop = "5px";
        btnReset.style.fontSize = "8px";
        btnReset.onclick = resetToDefaultMusic;
        musicContainer.appendChild(btnReset);
    }
    
    // Initialize sound/patch checkboxes from localStorage
    if (typeof initSoundPatchCheckboxes === 'function') {
        initSoundPatchCheckboxes();
    }
}

window.gameSpeedMultiplier = 1.0;
window.targetFps = 0; // 0 = Unlimited (native Hz, tidak mentok 60)
window.graphicsQuality = 'high'; // 'low' | 'medium' | 'high' | 'very_high'
window.antiAliasing = localStorage.getItem('ordal_aa') || 'on'; // 'on' | 'off'
window.gameDifficulty = localStorage.getItem('ordal_diff') || 'easy'; // 'easy' | 'normal' | 'hard'
window.visualPolish = localStorage.getItem('ordal_polish') || 'on'; // 'on' | 'off'
window.viewMode3D = localStorage.getItem('ordal_3d') || '2d'; // '2d' | '3d'
window.vfxEngine = localStorage.getItem('ordal_vfx') || 'both'; // 'both' | 'pixi' | 'three' | 'off'

window.applyViewMode3D = function () {
    const c = document.getElementById('canvasStage') || document.getElementById('gameCanvas');
    if (!c) return;
    c.style.transition = 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.45s ease';
    c.style.willChange = 'transform';
    if (window.viewMode3D === '3d') {
        c.style.transform = 'perspective(820px) rotateX(18deg) scale(1.03)';
        c.style.boxShadow = '0 18px 36px rgba(0, 243, 255, 0.22), 0 8px 16px rgba(0,0,0,0.75)';
    } else {
        c.style.transform = 'none';
        c.style.boxShadow = '';
    }
};

window.changeVfxEngine = async function (persist = true, explicitVal = null) {
    const el = document.getElementById('vfxSelect');
    const inEl = document.getElementById('ingameVfxSelect');
    const val = String(explicitVal !== null ? explicitVal : (el ? el.value : 'both'));
    window.vfxEngine = ['both', 'pixi', 'three', 'off'].includes(val) ? val : 'both';
    try { localStorage.setItem('ordal_vfx', window.vfxEngine); } catch (e) { }
    if (el && el.value !== window.vfxEngine) el.value = window.vfxEngine;
    if (inEl && inEl.value !== window.vfxEngine) inEl.value = window.vfxEngine;
    if (typeof window.initVfxEngines === 'function') window.initVfxEngines();
    if (persist && currentUser) await persistSettingsToFirebase();
};

window.changeVisualPolish = async function (persist = true, explicitVal = null) {
    const el = document.getElementById('polishSelect');
    const inEl = document.getElementById('ingamePolishSelect');
    const val = String(explicitVal !== null ? explicitVal : (el ? el.value : 'on'));
    window.visualPolish = (val === 'off') ? 'off' : 'on';
    try { localStorage.setItem('ordal_polish', window.visualPolish); } catch (e) { }
    if (el && el.value !== window.visualPolish) el.value = window.visualPolish;
    if (inEl && inEl.value !== window.visualPolish) inEl.value = window.visualPolish;
    if (persist && currentUser) await persistSettingsToFirebase();
};

window.changeViewMode3D = async function (persist = true, explicitVal = null) {
    const el = document.getElementById('view3dSelect');
    const inEl = document.getElementById('ingameView3dSelect');
    const val = String(explicitVal !== null ? explicitVal : (el ? el.value : '2d'));
    window.viewMode3D = (val === '3d') ? '3d' : '2d';
    try { localStorage.setItem('ordal_3d', window.viewMode3D); } catch (e) { }
    if (el && el.value !== window.viewMode3D) el.value = window.viewMode3D;
    if (inEl && inEl.value !== window.viewMode3D) inEl.value = window.viewMode3D;
    window.applyViewMode3D();
    if (persist && currentUser) await persistSettingsToFirebase();
};

window.changeDifficulty = async function (persist = true, explicitDiff = null) {
    const diffEl = document.getElementById('diffSelect');
    const ingameDiffEl = document.getElementById('ingameDiffSelect');
    const val = String(explicitDiff !== null ? explicitDiff : (diffEl ? diffEl.value : 'easy'));
    window.gameDifficulty = ['easy', 'normal', 'hard'].includes(val) ? val : 'easy';
    try { localStorage.setItem('ordal_diff', window.gameDifficulty); } catch (e) { }

    if (diffEl && diffEl.value !== window.gameDifficulty) diffEl.value = window.gameDifficulty;
    if (ingameDiffEl && ingameDiffEl.value !== window.gameDifficulty) ingameDiffEl.value = window.gameDifficulty;

    if (persist && currentUser) {
        await persistSettingsToFirebase();
    }
};

window.applyAntiAliasing = function () {
    const c = document.getElementById('gameCanvas');
    if (!c) return;
    const context = c.getContext('2d');
    const isOn = (window.antiAliasing !== 'off');
    if (context) {
        context.imageSmoothingEnabled = isOn;
        context.imageSmoothingQuality = isOn ? 'high' : 'low';
    }
    c.style.imageRendering = isOn ? 'auto' : 'pixelated';
};

window.changeAntiAliasing = async function (persist = true, explicitAa = null) {
    const aaEl = document.getElementById('aaSelect');
    const ingameAaEl = document.getElementById('ingameAaSelect');
    const val = String(explicitAa !== null ? explicitAa : (aaEl ? aaEl.value : 'on'));
    window.antiAliasing = (val === 'off') ? 'off' : 'on';
    try { localStorage.setItem('ordal_aa', window.antiAliasing); } catch (e) { }

    if (aaEl && aaEl.value !== window.antiAliasing) aaEl.value = window.antiAliasing;
    if (ingameAaEl && ingameAaEl.value !== window.antiAliasing) ingameAaEl.value = window.antiAliasing;
    window.applyAntiAliasing();

    if (persist && currentUser) {
        await persistSettingsToFirebase();
    }
};

window.changeGraphicsQuality = async function (persist = true, explicitQuality = null) {
    const gfxEl = document.getElementById('gfxSelect');
    const ingameGfxEl = document.getElementById('ingameGfxSelect');
    const val = String(explicitQuality !== null ? explicitQuality : (gfxEl ? gfxEl.value : 'high'));
    window.graphicsQuality = ['low', 'medium', 'high', 'very_high'].includes(val) ? val : 'high';

    if (gfxEl && gfxEl.value !== window.graphicsQuality) gfxEl.value = window.graphicsQuality;
    if (ingameGfxEl && ingameGfxEl.value !== window.graphicsQuality) ingameGfxEl.value = window.graphicsQuality;

    if (persist && currentUser) {
        await persistSettingsToFirebase();
    }
};

window.changeTargetFps = async function (persist = true, explicitFps = null) {
    const fpsEl = document.getElementById('fpsSelect');
    const ingameFpsEl = document.getElementById('ingameFpsSelect');
    const raw = explicitFps !== null ? explicitFps : (fpsEl ? fpsEl.value : 0);
    const val = isNaN(parseInt(raw, 10)) ? 0 : parseInt(raw, 10);
    window.targetFps = val;

    if (fpsEl && parseInt(fpsEl.value, 10) !== val) fpsEl.value = String(val);
    if (ingameFpsEl && parseInt(ingameFpsEl.value, 10) !== val) ingameFpsEl.value = String(val);

    if (persist && currentUser) {
        await persistSettingsToFirebase();
    }
};

window.changeGameSpeed = async function (persist = true, explicitSpeed = null) {
    const speedEl = document.getElementById('speedSelect');
    const ingameSpeedEl = document.getElementById('ingameSpeedSelect');
    const val = parseFloat(explicitSpeed !== null ? explicitSpeed : (speedEl ? speedEl.value : 1.0)) || 1.0;
    window.gameSpeedMultiplier = val;

    if (speedEl && parseFloat(speedEl.value) !== val) speedEl.value = String(val);
    if (ingameSpeedEl && parseFloat(ingameSpeedEl.value) !== val) ingameSpeedEl.value = String(val);

    if (persist && currentUser) {
        await persistSettingsToFirebase();
    }
};

async function persistSettingsToFirebase() {
    if (!currentUser) return;
    const lang = document.getElementById('langSelect')?.value || 'en';
    const gameSpeed = window.gameSpeedMultiplier || 1.0;
    const targetFps = typeof window.targetFps === 'number' ? window.targetFps : 0;
    const graphicsQuality = window.graphicsQuality || 'high';
    const antiAliasing = window.antiAliasing || 'on';
    const difficulty = window.gameDifficulty || 'easy';
    const visualPolish = window.visualPolish || 'on';
    const viewMode3D = window.viewMode3D || '2d';
    const vfxEngine = window.vfxEngine || 'both';
    try {
        await setDoc(doc(db, "users", currentUser.uid), {
            settings: {
                sound: window.gameSoundEnabled,
                lang: lang,
                gameSpeed: gameSpeed,
                targetFps: targetFps,
                graphicsQuality: graphicsQuality,
                antiAliasing: antiAliasing,
                difficulty: difficulty,
                visualPolish: visualPolish,
                viewMode3D: viewMode3D,
                vfxEngine: vfxEngine
            }
        }, { merge: true });
    } catch (e) {
        console.error("Failed saving settings to Firebase:", e);
    }
}

function toggleSound() {
    if (!window.allSoundsReady) {
        if (window.OrdalDownloader) window.OrdalDownloader.openModal();
        return;
    }
    window.gameSoundEnabled = !window.gameSoundEnabled;
    document.getElementById('btnSound').innerText = window.gameSoundEnabled ? "ON" : "OFF";

    const customAudio = document.getElementById('bgmPlayer');
    const loginSound = document.getElementById('loginSound');

    if (!window.gameSoundEnabled) {
        if (customAudio) customAudio.pause();
        if (loginSound) loginSound.pause();
        updateMissionProgress('sound', 1);
        defaultAudio.pause();
    }
    else {
        if (activeMusicSource === 'custom' && customAudio && customAudio.src) {
            safePlay(customAudio);
        } else {
            if (activeMusicSource === 'custom' && (!customAudio || !customAudio.src)) {
                activeMusicSource = 'default';
            }
            safePlay(defaultAudio);
        }
    }
    persistSettingsToFirebase();
}

function handleMusicUpload(e) {
    const file = e.target.files[0];
    if (file) {
        const url = URL.createObjectURL(file);
        const customAudio = document.getElementById('bgmPlayer');
        defaultAudio.pause();
        defaultAudio.currentTime = 0;
        customAudio.src = url;
        customAudio.loop = true;
        updateMissionProgress('music', 1);
        activeMusicSource = 'custom';
        document.getElementById('bgmName').innerText = file.name;
        if (window.gameSoundEnabled) {
            safePlay(customAudio);
        }
    }
}

function resetToDefaultMusic() {
    const customAudio = document.getElementById('bgmPlayer');
    customAudio.pause();
    customAudio.src = '';
    activeMusicSource = 'default';
    document.getElementById('bgmName').innerText = "Default BGM";
    if (window.gameSoundEnabled) {
        safePlay(defaultAudio);
    }
    const fileInput = document.querySelector('input[type="file"][accept="audio/*"]');
    if (fileInput) fileInput.value = "";
    window.showAlert("Audio", "Restored to Default Music");
}

async function saveSettings() {
    await persistSettingsToFirebase();
    updateMissionProgress('save', 1);
    backToMenu();
}

// --- FEAT-001: Sound & Patch Toggle Functions ---
function initSoundPatchCheckboxes() {
    const chkSound = document.getElementById('chkSoundEnabled');
    const chkPatch = document.getElementById('chkPatchEnabled');
    
    if (chkSound) {
        // Load persisted state
        chkSound.checked = localStorage.getItem('ordal_sound_enabled') === 'true';
        chkSound.addEventListener('change', (e) => {
            localStorage.setItem('ordal_sound_enabled', e.target.checked ? 'true' : 'false');
        });
    }
    
    if (chkPatch) {
        // Load persisted state
        chkPatch.checked = localStorage.getItem('ordal_patch_enabled') === 'true';
        chkPatch.addEventListener('change', (e) => {
            localStorage.setItem('ordal_patch_enabled', e.target.checked ? 'true' : 'false');
        });
    }
}

function applySettingsAndLoad() {
    const soundEnabled = localStorage.getItem('ordal_sound_enabled') === 'true';
    const patchEnabled = localStorage.getItem('ordal_patch_enabled') === 'true';
    
    if (soundEnabled && window.initDownloader) {
        window.initDownloader();
    }
    
    if (patchEnabled && typeof window.initVfxEngines === 'function') {
        window.initVfxEngines();
    }
    
    window.showAlert("SETTINGS", "Sound and Patch settings applied!");
}

async function loadSettings() {
    if (!currentUser) return;
    try {
        const snap = await getDoc(doc(db, "users", currentUser.uid));
        if (snap.exists()) {
            const data = snap.data();
            if (data.settings) {
                if (typeof data.settings.sound === 'boolean') {
                    window.gameSoundEnabled = data.settings.sound;
                    const btnSound = document.getElementById('btnSound');
                    if (btnSound) btnSound.innerText = window.gameSoundEnabled ? "ON" : "OFF";
                }
                if (data.settings.lang && document.getElementById('langSelect')) {
                    document.getElementById('langSelect').value = data.settings.lang;
                }
                if (data.settings.gameSpeed) {
                    window.changeGameSpeed(false, data.settings.gameSpeed);
                }
            }
            if (data.controlPositions) {
                userControlPositions = data.controlPositions;
            }
        }
    } catch (e) {
        console.warn("Failed loading settings from Firebase:", e);
    }
}

function openControlEditor() {
    document.getElementById('settingsScreen').classList.add('hidden');
    document.getElementById('controlEditorScreen').classList.remove('hidden');
    initControlEditor();
}

function closeControlEditor() {
    document.getElementById('controlEditorScreen').classList.add('hidden');
    document.getElementById('settingsScreen').classList.remove('hidden');
}

function initControlEditor() {
    const area = document.getElementById('controlEditorArea');
    area.innerHTML = '';
    const positions = userControlPositions || {};
    const controls = [
        { id: 'up', label: '▲', def: { x: 50, y: 0 } }, { id: 'left', label: '◀', def: { x: 0, y: 50 } },
        { id: 'down', label: '▼', def: { x: 50, y: 100 } }, { id: 'right', label: '▶', def: { x: 100, y: 50 } },
        { id: 'passive', label: '⚡', def: { x: 200, y: 20 } }
    ];
    controls.forEach(c => {
        const btn = document.createElement('div');
        btn.style.cssText = "position:absolute; width:40px; height:40px; border:1px solid white; display:flex; align-items:center; justify-content:center; cursor:move;";
        btn.textContent = c.label;
        btn.dataset.dir = c.id;
        const pos = positions[c.id] || c.def;
        btn.style.left = pos.x + 'px'; btn.style.top = pos.y + 'px';
        let isDragging = false;
        const move = (e) => {
            if (!isDragging) return;
            const rect = area.getBoundingClientRect();
            const cx = e.touches ? e.touches[0].clientX : e.clientX;
            const cy = e.touches ? e.touches[0].clientY : e.clientY;
            btn.style.left = (cx - rect.left - 20) + 'px'; btn.style.top = (cy - rect.top - 20) + 'px';
        };
        const start = () => isDragging = true;
        const end = () => isDragging = false;
        btn.onmousedown = start; window.addEventListener('mousemove', move); window.addEventListener('mouseup', end);
        btn.ontouchstart = start; window.addEventListener('touchmove', move); window.addEventListener('touchend', end);
        area.appendChild(btn);
    });
}

async function resetControlPositions() {
    userControlPositions = {};
    if (currentUser) {
        try {
            await setDoc(doc(db, "users", currentUser.uid), { controlPositions: {} }, { merge: true });
        } catch (e) { console.error("Failed resetting control positions:", e); }
    }
    initControlEditor();
}

async function saveControlPositions() {
    const positions = {};
    document.querySelectorAll('#controlEditorArea div').forEach(btn => {
        positions[btn.dataset.dir] = { x: parseInt(btn.style.left), y: parseInt(btn.style.top) };
    });
    userControlPositions = positions;
    if (currentUser) {
        try {
            await setDoc(doc(db, "users", currentUser.uid), { controlPositions: positions }, { merge: true });
        } catch (e) { console.error("Failed saving control positions:", e); }
    }
    closeControlEditor();
}

function toggleChat() { document.getElementById('chatOverlay').classList.toggle('hidden'); }
function toggleChatSize() { document.getElementById('chatOverlay').classList.toggle('collapsed'); }

async function sendChat() {
    const txt = document.getElementById('chatInput').value;
    if (!txt) return;

    try {
        await addDoc(collection(db, "chat"), {
            user: currentUser.displayName, uid: currentUser.uid,
            text: txt, type: 'text', timestamp: new Date()
        });
        document.getElementById('chatInput').value = "";
        updateMissionProgress('chat', 1);
    } catch (e) {
        console.error("Chat error:", e);
    }
}

async function shareSkinToChat(skinData) {
    if (!confirm("Share this skin to Global Chat?")) return;
    await addDoc(collection(db, "chat"), {
        user: currentUser.displayName, uid: currentUser.uid,
        type: 'share', skinId: skinData.id, skinName: skinData.name,
        skinImage: skinData.type === 'theme' ? null : skinData.imageData,
        skinType: skinData.type, timestamp: new Date()
    });
    updateMissionProgress('share', 1);
    window.showAlert("Shared", "Check Global Chat!");
}

// --- GLOBAL CHAT RENDER (Updated with Media Preview) ---
function loadChat() {
    const q = query(collection(db, "chat"), orderBy("timestamp", "desc"), limit(50));
    onSnapshot(q, (snapshot) => {
        const box = document.getElementById('chatMessages');
        box.innerHTML = "";
        const msgs = [];
        snapshot.forEach(doc => msgs.push(doc.data()));
        msgs.reverse().forEach(m => {
            const div = document.createElement('div');
            div.className = 'chat-msg';

            // Render Text, Share, or Media
            if (!m.type || m.type === 'text') {
                div.innerHTML = `<span class="chat-user" style="cursor:pointer; color:#0af;" onclick="viewUserProfile('${m.uid}', '${m.user}')">${m.user}:</span> ${m.text}`;
            }
            else if (m.type === 'share') {
                div.innerHTML = `
                    <span class="chat-user" style="cursor:pointer; color:#0af;" onclick="viewUserProfile('${m.uid}', '${m.user}')">${m.user}:</span> shared a skin:
                    <div class="chat-share-card">
                        ${m.skinType === 'theme' ? '<div style="width:40px;height:40px;border:1px solid #555;display:flex;align-items:center;justify-content:center;font-size:8px;">CSS</div>' : `<img src="${m.skinImage}" class="chat-share-img">`}
                        <div class="chat-share-info">
                            <div style="color:var(--accent); font-weight:bold; font-size:10px;">${m.skinName}</div>
                            <div style="font-size:8px; color:#aaa;">${m.skinType}</div>
                        </div>
                        <button class="chat-share-btn" onclick="window.viewSkin('${m.skinId}')">VIEW</button>
                    </div>
                `;
            }
            else if (m.type === 'media') {
                let mediaHTML = "";
                if (m.mediaType === 'video') {
                    mediaHTML = `<video src="${m.mediaUrl}" class="chat-video-preview" onclick="openMediaPreview('${m.mediaUrl}', 'video')"></video>`;
                } else {
                    mediaHTML = `<img src="${m.mediaUrl}" class="chat-media-preview" onclick="openMediaPreview('${m.mediaUrl}', 'image')">`;
                }
                div.innerHTML = `<span class="chat-user" style="cursor:pointer; color:#0af;" onclick="viewUserProfile('${m.uid}', '${m.user}')">${m.user}:</span> shared media:<br>${mediaHTML}`;
            }

            box.appendChild(div);
        });
        box.scrollTop = box.scrollHeight;
    });
}

// ... [PROFILE & USER SEARCH FUNCTIONS TETAP SAMA] ...
async function viewUserProfile(targetUid, targetName) {
    const m = document.getElementById('customModal');
    document.getElementById('cModalTitle').innerText = "COMMANDER PROFILE";
    document.getElementById('cModalTitle').style.color = "gold";

    // Check if it's me
    if (currentUser && targetUid === currentUser.uid) {
        return openMyProfile();
    }

    const copyId = `onclick="navigator.clipboard.writeText('${targetUid}'); this.innerText='COPIED!'"`;

    // Get Friend Count
    let isFriend = false;
    let isPending = false;

    if (currentUser) {
        const friendCheck = await getDoc(doc(db, "users", currentUser.uid, "friends", targetUid));
        const pendingCheck = await getDoc(doc(db, "users", targetUid, "friendRequests", currentUser.uid));
        isFriend = friendCheck.exists() && friendCheck.data().status === 'friend';
        isPending = pendingCheck.exists();
    }

    // Load friend count
    const countQ = await getDocs(collection(db, "users", targetUid, "friends"));
    const friendCount = countQ.size;

    // --- BUTTON LOGIC ---
    let msgBtn = `<button class="modal-btn" style="border-color:#0af; color:#0af;" onclick="document.getElementById('customModal').classList.add('hidden'); openPrivateChat('${targetUid}', '${targetName}')">MESSAGE</button>`;

    let addFriendBtn = "";
    if (currentUser && !isFriend) {
        if (isPending) {
            addFriendBtn = `<button class="modal-btn" style="border-color:#777; color:#777; cursor:not-allowed;">REQUEST SENT</button>`;
        } else {
            addFriendBtn = `<button class="modal-btn equip" onclick="sendFriendRequest('${targetUid}', '${targetName}')">ADD FRIEND</button>`;
        }
    }

    let content = `
        <div class="profile-header">
            <div class="profile-avatar">${targetName.charAt(0).toUpperCase()}</div>
            <div class="profile-info">
                <div class="profile-name">${targetName}</div>
                <div class="profile-id" title="Click to copy ID" ${copyId}>ID: ${targetUid}</div>
                <div style="font-size:9px; color:#0f0; margin-top:2px;">Friends: ${friendCount}</div>
            </div>
        </div>
        <div style="display:flex; justify-content:center; gap:5px; margin-bottom:10px;">
            ${msgBtn}
            ${addFriendBtn}
        </div>
        <div id="profileModalContent" class="scrollable-content">
            <div style="text-align:center; padding:20px; color:#777;">Scanning Database...</div>
        </div>
    `;

    document.getElementById('cModalMsg').innerHTML = content;
    document.getElementById('cModalBtns').innerHTML = `<button class="modal-btn" onclick="document.getElementById('customModal').classList.add('hidden')">CLOSE</button>`;
    m.classList.remove('hidden');

    // Load Projects
    try {
        const q = query(collection(db, "skins"), where("authorId", "==", targetUid), orderBy("createdAt", "desc"));
        const snapshot = await getDocs(q);

        const container = document.getElementById('profileModalContent');
        if (snapshot.empty) {
            container.innerHTML = "<div style='text-align:center; color:#555; margin-top:20px;'>No projects found for this commander.</div>";
        } else {
            let gridHTML = `<div class="profile-stat" style="color:#aaa; font-size:9px; margin-bottom:5px;">PROJECTS: ${snapshot.size}</div><div class="profile-skin-grid">`;
            snapshot.forEach(doc => {
                const d = doc.data();
                const imgHTML = d.type === 'theme' ?
                    `<div style="width:100%; aspect-ratio:1; display:flex; align-items:center; justify-content:center; background:#111; font-size:8px; color:#fff;">CSS</div>` :
                    `<img src="${d.imageData}">`;

                gridHTML += `
                    <div class="profile-skin-item" style="cursor:pointer;" onclick="window.viewSkin('${doc.id}'); document.getElementById('customModal').classList.add('hidden');">
                        ${imgHTML}
                        <div class="profile-skin-name">${d.name}</div>
                    </div>
                `;
            });
            gridHTML += `</div>`;
            container.innerHTML = gridHTML;
        }
    } catch (error) {
        console.error("Profile Error:", error);
        document.getElementById('profileModalContent').innerHTML = "<div style='color:red; font-size:9px;'>System Error: Index Missing or Network Error.</div>";
    }
}

function openMyProfile() {
    if (!currentUser) return window.showAlert("Info", "Please Login first.");

    const m = document.getElementById('customModal');
    const isGuest = isGuestUser(currentUser);
    document.getElementById('cModalTitle').innerText = isGuest ? "GUEST PROFILE" : "EDIT MY PROFILE";
    document.getElementById('cModalTitle').style.color = "#00ffff";

    const guestExtras = `
        <div style="margin-top:10px; padding:10px; background:rgba(66,133,244,0.12); border:1px solid #4285F4; border-radius:6px; text-align:center;">
            <div style="font-size:10px; color:#fff; margin-bottom:6px;">
                Akun ini menggunakan <b>Guest Mode Per-Device</b>. Hubungkan ke Google agar progress tersimpan permanen di akun Google &amp; Firebase!
            </div>
            <button class="modal-btn" style="background:#4285F4; color:#fff; border:1px solid #8ab4f8; width:100%;"
                onclick="document.getElementById('customModal').classList.add('hidden'); window.connectGuestToGoogle();">
                CONNECT TO GOOGLE
            </button>
        </div>
    `;

    const accountFields = isGuest ? guestExtras : `
        <label class="profile-label">EMAIL ADDRESS</label>
        <input type="email" id="editProfileEmail" class="edit-profile-input" value="${currentUser.email || ''}">
        
        <label class="profile-label">NEW PASSWORD (Leave blank to keep current)</label>
        <input type="password" id="editProfilePass" class="edit-profile-input" placeholder="********">
        
        <div style="font-size:9px; color:#555; margin-top:5px;">
            Note: Changing Email/Password might require re-login.
        </div>
    `;

    const content = `
        <div style="text-align:left; color:#ccc;">
            <label class="profile-label">DISPLAY NAME</label>
            <input type="text" id="editProfileName" class="edit-profile-input" value="${currentUser.displayName || ''}">

            <label class="profile-label">${isGuest ? 'GUEST DEVICE COMMANDER ID' : 'COMMANDER ID'}</label>
            <input type="text" class="edit-profile-input" value="${currentUser.uid}" disabled>
            
            ${accountFields}
        </div>
    `;

    document.getElementById('cModalMsg').innerHTML = content;

    const btns = document.getElementById('cModalBtns');
    btns.innerHTML = `
        <button class="modal-btn" onclick="document.getElementById('customModal').classList.add('hidden')">CANCEL</button>
        <button class="modal-btn equip" onclick="saveMyProfile()">SAVE CHANGES</button>
    `;
    m.classList.remove('hidden');
}

async function saveMyProfile() {
    const newName = document.getElementById('editProfileName').value.trim();
    const emailEl = document.getElementById('editProfileEmail');
    const passEl = document.getElementById('editProfilePass');
    const newEmail = emailEl ? emailEl.value.trim() : (currentUser.email || '');
    const newPass = passEl ? passEl.value : '';

    if (!newName) return window.showAlert("Error", "Name cannot be empty");

    const m = document.getElementById('customModal');
    document.getElementById('cModalMsg').innerHTML = "<div style='color:#0af; text-align:center;'>Updating Profile... Please wait.</div>";
    document.getElementById('cModalBtns').innerHTML = "";

    try {
        const promises = [];

        if (newName !== currentUser.displayName) {
            if (isGuestUser(currentUser)) {
                localStorage.setItem(`ordal_guest_name_${getOrCreateDeviceGuestId()}`, newName);
            }
            promises.push(updateProfile(currentUser, { displayName: newName }));
            promises.push(updateDoc(doc(db, "users", currentUser.uid), {
                displayName: newName,
                displayLower: newName.toLowerCase()
            }));
        }

        if (!isGuestUser(currentUser) && emailEl && newEmail !== currentUser.email) {
            promises.push(updateEmail(currentUser, newEmail));
        }

        if (!isGuestUser(currentUser) && newPass && newPass.length > 0) {
            promises.push(updatePassword(currentUser, newPass));
        }

        await Promise.all(promises);

        m.classList.add('hidden');
        window.showAlert("Success", "Profile Updated!");
        document.getElementById('welcomeUser').innerText = "COMMANDER " + newName.toUpperCase();

    } catch (e) {
        m.classList.add('hidden');
        if (e.code === 'auth/requires-recent-login') {
            window.showAlert("Security", "Please Logout and Login again to change Email/Password.");
        } else {
            window.showAlert("Error", e.message);
        }
    }
}

function openGlobalUserSearch() {
    const m = document.getElementById('customModal');
    document.getElementById('cModalTitle').innerText = "SEARCH COMMANDER";
    document.getElementById('cModalTitle').style.color = "#00ff00";

    const content = `
        <div style="text-align:center;">
            <input type="text" id="globalUserSearchInput" class="edit-profile-input" placeholder="Enter Username (Case Insensitive)...">
            <div id="globalUserSearchResults" style="max-height:150px; overflow-y:auto; margin-top:10px; text-align:left;">
                <div style="color:#555; font-size:9px;">Enter name and click Search.</div>
            </div>
        </div>
    `;

    document.getElementById('cModalMsg').innerHTML = content;

    const btns = document.getElementById('cModalBtns');
    btns.innerHTML = `
        <button class="modal-btn" onclick="document.getElementById('customModal').classList.add('hidden')">CLOSE</button>
        <button class="modal-btn share" onclick="performGlobalUserSearch()">SEARCH</button>
    `;
    m.classList.remove('hidden');
}

async function performGlobalUserSearch() {
    const input = document.getElementById('globalUserSearchInput').value.trim().toLowerCase();
    const resultArea = document.getElementById('globalUserSearchResults');

    if (!input) return;

    resultArea.innerHTML = "<div style='color:#aaa; font-size:9px; text-align:center;'>Searching...</div>";

    try {
        const usersRef = collection(db, "users");
        const q = query(usersRef, where("displayLower", "==", input));
        const snapshot = await getDocs(q);

        resultArea.innerHTML = "";

        if (snapshot.empty) {
            resultArea.innerHTML = "<div style='color:#ff4444; font-size:9px;'>User not found. Try exact name.</div>";
            updateMissionProgress('search_user', 1);
            return;
        }

        snapshot.forEach(doc => {
            const data = doc.data();
            const item = document.createElement('div');
            item.style.cssText = "background:#222; border:1px solid #444; padding:5px; margin-bottom:5px; display:flex; justify-content:space-between; align-items:center;";

            // Check status for quick action
            let actionBtn = `<button class="btn-retro" style="font-size:8px; padding:3px 6px;" onclick="viewUserProfile('${data.uid}', '${data.displayName}');">PROFILE</button>`;

            item.innerHTML = `
                <div>
                    <div style="color:#fff; font-weight:bold; font-size:10px;">${data.displayName}</div>
                    <div style="color:#666; font-size:8px;">ID: ${data.uid}</div>
                </div>
                ${actionBtn}
            `;
            resultArea.appendChild(item);
        });

    } catch (e) {
        resultArea.innerHTML = `<div style='color:red; font-size:9px;'>Error: ${e.message}</div>`;
    }
}
const BADGE_CONFIG = [
    // --- 8 UR BADGES (Ultra Rare) ---
    { id: 1, name: "Blue Ice", rarity: "UR", img: "assets/badges/ur_1.png" },
    { id: 2, name: "Green Ice", rarity: "UR", img: "assets/badges/ur_2.png" },
    { id: 3, name: "Amel", rarity: "UR", img: "assets/badges/ur_3.png" },
    { id: 4, name: "Calisa", rarity: "UR", img: "assets/badges/ur_4.png" },
    { id: 5, name: "Sasha Origin", rarity: "UR", img: "assets/badges/ur_5.png" },
    { id: 6, name: "Marine", rarity: "UR", img: "assets/badges/ur_6.png" },
    { id: 7, name: "Bled Leviathan", rarity: "UR", img: "assets/badges/ur_7.png" },
    { id: 8, name: "Crimelia Eye", rarity: "UR", img: "assets/badges/ur_8.png" },

    // --- 10 SSR BADGES (Super Super Rare) ---
    { id: 9, name: "Lisa", rarity: "SSR", img: "assets/badges/ssr_1.png" },
    { id: 10, name: "Mecha", rarity: "SSR", img: "assets/badges/ssr_2.png" },
    { id: 11, name: "Tech", rarity: "SSR", img: "assets/badges/ssr_3.png" },
    { id: 12, name: "Alexa Emperor", rarity: "SSR", img: "assets/badges/ssr_4.png" },
    { id: 13, name: "Machine", rarity: "SSR", img: "assets/badges/ssr_5.png" },
    { id: 14, name: "Camelia Weaver", rarity: "SSR", img: "assets/badges/ssr_6.png" },
    { id: 15, name: "Jeny", rarity: "SSR", img: "assets/badges/ssr_7.png" },
    { id: 16, name: "Corp", rarity: "SSR", img: "assets/badges/ssr_8.png" },
    { id: 17, name: "Liona", rarity: "SSR", img: "assets/badges/ssr_9.png" },
    { id: 18, name: "Flashkie", rarity: "SSR", img: "assets/badges/ssr_10.png" },

    // --- 10 SR BADGES (Super Rare - Jabatan Kopral) ---
    { id: 19, name: "Kopral Budha", rarity: "SR", img: "assets/badges/sr_1.png" },
    { id: 20, name: "Kopral Yahudi", rarity: "SR", img: "assets/badges/sr_2.png" },
    { id: 21, name: "Kopral Muslim", rarity: "SR", img: "assets/badges/sr_3.png" },
    { id: 22, name: "Kopral Hindu", rarity: "SR", img: "assets/badges/sr_4.png" },
    { id: 23, name: "Kopral Christian", rarity: "SR", img: "assets/badges/sr_5.png" },
    { id: 24, name: "Kopral Shinto", rarity: "SR", img: "assets/badges/sr_6.png" },
    { id: 25, name: "Kopral Jainisme", rarity: "SR", img: "assets/badges/sr_7.png" },
    { id: 26, name: "Kopral Konfusian", rarity: "SR", img: "assets/badges/sr_8.png" },
    { id: 27, name: "Kopral Taoisme", rarity: "SR", img: "assets/badges/sr_9.png" },
    { id: 28, name: "Kopral Sikhisme", rarity: "SR", img: "assets/badges/sr_10.png" },

    // --- 10 S BADGES (Special) ---
    { id: 29, name: "Sersan Akira", rarity: "S", img: "assets/badges/s_1.png" },
    { id: 30, name: "Sersan Ren", rarity: "S", img: "assets/badges/s_2.png" },
    { id: 31, name: "Sersan Hana", rarity: "S", img: "assets/badges/s_3.png" },
    { id: 32, name: "Sersan Ryo", rarity: "S", img: "assets/badges/s_4.png" },
    { id: 33, name: "Sersan Miko", rarity: "S", img: "assets/badges/s_5.png" },
    { id: 34, name: "Sersan Kenji", rarity: "S", img: "assets/badges/s_6.png" },
    { id: 35, name: "Sersan Yuna", rarity: "S", img: "assets/badges/s_7.png" },
    { id: 36, name: "Sersan Haru", rarity: "S", img: "assets/badges/s_8.png" },
    { id: 37, name: "Sersan Kaito", rarity: "S", img: "assets/badges/s_9.png" },
    { id: 38, name: "Sersan Natsuki", rarity: "S", img: "assets/badges/s_10.png" },

    // --- 10 R BADGES (Rare) ---
    { id: 39, name: "Prajurit Kai", rarity: "R", img: "assets/badges/r_1.png" },
    { id: 40, name: "Prajurit Sora", rarity: "R", img: "assets/badges/r_2.png" },
    { id: 41, name: "Prajurit Mei", rarity: "R", img: "assets/badges/r_3.png" },
    { id: 42, name: "Prajurit Taro", rarity: "R", img: "assets/badges/r_4.png" },
    { id: 43, name: "Prajurit Aoi", rarity: "R", img: "assets/badges/r_5.png" },
    { id: 44, name: "Prajurit Riku", rarity: "R", img: "assets/badges/r_6.png" },
    { id: 45, name: "Prajurit Yui", rarity: "R", img: "assets/badges/r_7.png" },
    { id: 46, name: "Prajurit Daichi", rarity: "R", img: "assets/badges/r_8.png" },
    { id: 47, name: "Prajurit Sakura", rarity: "R", img: "assets/badges/r_9.png" },
    { id: 48, name: "Prajurit Leo", rarity: "R", img: "assets/badges/r_10.png" },
];

const GACHA_SOUND = new Audio("assets/sound/gacha_roll.mp3");
const GACHA_RESULT_SOUND = new Audio("assets/sound/gacha_result.mp3");

// Preload gacha sounds
GACHA_SOUND.load();
GACHA_RESULT_SOUND.load();

let userTickets = 0;
let userCards = 0;
let userBadges = {};
let equippedBadges = [];
let dailyMissions = [];
let lastResetTime = 0;
const originalAuthListener = onAuthStateChanged;
async function initGachaSystem(user) {
    if (!user) return;

    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
        const data = snap.data();
        userTickets = data.tickets || 0;
        userCards = data.cards || 0;
        userBadges = data.badges || {};
        equippedBadges = data.equippedBadges || [];
        dailyMissions = data.dailyMissions || [];
        lastResetTime = data.lastResetTime || 0;
        if (isGuestUser(user) && data.tickets === undefined && data.cards === undefined) {
            userTickets = 10;
            userCards = 500;
            await setDoc(userRef, { tickets: 10, cards: 500, badges: userBadges, dailyMissions, lastResetTime }, { merge: true });
        }
    } else {
        // Data awal default
        const starterTickets = isGuestUser(user) ? 10 : 0;
        const starterCards = isGuestUser(user) ? 500 : 0;
        userTickets = starterTickets;
        userCards = starterCards;
        await setDoc(userRef, { tickets: starterTickets, cards: starterCards, badges: {}, dailyMissions: [], lastResetTime: 0 }, { merge: true });
    }

    await checkDailyReset();
    renderMainMenuBadges();
    initGlobalInboxAndLeaderboard(user);
    checkAndShowDailyLogin(user);
}

// --- SISTEM MISI (DAILY MISSION) ---
const MISSION_TEMPLATES = [
    { type: 'login', target: 1, desc: "Login Harian" },
    { type: 'chat', target: 1, desc: "Kirim 1 Chat Global" },
    { type: 'share', target: 1, desc: "Share Skin ke Chat" },
    { type: 'rate', target: 1, desc: "Beri Rating ke Skin Orang" },
    { type: 'visit', target: 3, desc: "Lihat 3 Profil User Lain" },
    { type: 'save', target: 1, desc: "Tekan Tombol Save Progress" },
    { type: 'gacha', target: 1, desc: "Lakukan 1x Gacha" },
    { type: 'friend', target: 1, desc: "Kirim 1 Request Teman" },
    { type: 'equip', target: 1, desc: "Pakai/Equip Skin Baru" },
    { type: 'music', target: 1, desc: "Ganti Lagu/Musik" },
    { type: 'comment', target: 1, desc: "Komentari Karya Orang Lain" },
    { type: 'draft', target: 1, desc: "Simpan 1 Draft Skin" },
    { type: 'publish', target: 1, desc: "Publish/Update Skin ke Gallery" },
    { type: 'pm', target: 1, desc: "Kirim Pesan Private (PM)" },
    { type: 'badge_equip', target: 1, desc: "Pasang Badge di Profil" },
    { type: 'search_user', target: 1, desc: "Cari User di Menu Search" },
    { type: 'search_skin', target: 1, desc: "Cari/Filter Skin di Gallery" },
    { type: 'sound', target: 1, desc: "Ubah Pengaturan Suara (ON/OFF)" },
    { type: 'theme_test', target: 1, desc: "Coba Test CSS Theme" },
    { type: 'collection', target: 1, desc: "Buka Menu Koleksi Badge" },
];

async function checkDailyReset() {
    if (!currentUser) return;
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;

    // Cek apakah sudah lewat 24 jam dari reset terakhir
    if (now - lastResetTime > oneDay) {
        // RESET & GENERATE MISI BARU
        const newMissions = [];
        const shuffled = [...MISSION_TEMPLATES].sort(() => 0.5 - Math.random());

        // Ambil 10 misi random unik
        for (let i = 0; i < 20; i++) {
            newMissions.push({
                id: `m_${Date.now()}_${i}`,
                ...shuffled[i],
                progress: 0,
                claimed: false
            });
        }

        dailyMissions = newMissions;
        lastResetTime = now;

        await updateDoc(doc(db, "users", currentUser.uid), {
            dailyMissions: dailyMissions,
            lastResetTime: lastResetTime
        });

        console.log("Misi Harian Direset!");
    }
}

function openMissions() {
    document.getElementById('missionScreen').classList.remove('hidden');
    renderMissions();
}

function renderMissions() {
    const list = document.getElementById('missionList');
    list.innerHTML = "";

    // Hitung waktu reset selanjutnya
    const now = Date.now();
    const nextReset = lastResetTime + (24 * 60 * 60 * 1000);
    const diff = nextReset - now;

    if (diff > 0) {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        document.getElementById('missionTimer').innerText = `Reset in: ${hours}h ${mins}m`;
    } else {
        document.getElementById('missionTimer').innerText = "Resetting...";
        checkDailyReset().then(() => renderMissions()); // Auto reset display
        return;
    }

    dailyMissions.forEach((m, index) => {
        const isCompleted = m.progress >= m.target;
        // Tombol logic
        let btnClass = "mission-btn";
        let btnText = `${m.progress}/${m.target}`;
        let isDisabled = true;
        let onClick = "";

        if (m.claimed) {
            btnText = "CLAIMED";
        } else if (isCompleted) {
            btnClass += " claimable";
            btnText = "CLAIM";
            isDisabled = false;
            onClick = `claimMission(${index})`;
        }

        const div = document.createElement('div');
        div.className = "mission-item";
        div.innerHTML = `
            <div style="text-align:left;">
                <div style="color:#fff; font-size:10px;">${m.desc}</div>
                <div style="color:#555; font-size:8px;">Reward: 1 Ticket</div>
            </div>
            <button class="${btnClass}" ${isDisabled ? 'disabled' : ''} onclick="${onClick}">${btnText}</button>
        `;
        list.appendChild(div);
    });

    // Update Notif Badge di Menu Utama
    const claimableCount = dailyMissions.filter(m => m.progress >= m.target && !m.claimed).length;
    const badge = document.getElementById('missionNotif');
    if (badge) {
        if (claimableCount > 0) {
            badge.classList.remove('hidden');
            badge.innerText = claimableCount;
        } else {
            badge.classList.add('hidden');
        }
    }
}

// PANGGIL FUNGSI INI SAAT USER MELAKUKAN AKSI TERTENTU DI GAME
// --- FUNGSI UPDATE PROGRESS MISI (FIXED) ---
async function updateMissionProgress(type, amount = 1) {
    if (!currentUser) return;

    // Pastikan data misi sudah ter-load
    if (dailyMissions.length === 0) {
        console.log("Misi belum loaded, skip update.");
        return;
    }

    let changed = false;

    dailyMissions.forEach(m => {
        // Cek tipe misi, pastikan belum diklaim, dan progress belum mentok
        if (m.type === type && !m.claimed && m.progress < m.target) {
            m.progress += amount;

            // Jangan sampai progress melebihi target (misal 3/3)
            if (m.progress > m.target) m.progress = m.target;

            changed = true;

            // Notifikasi kecil (Opsional)
            console.log(`Misi ${type} updated: ${m.progress}/${m.target}`);
        }
    });

    if (changed) {
        // Simpan ke Firebase
        try {
            await updateDoc(doc(db, "users", currentUser.uid), { dailyMissions: dailyMissions });

            // Jika layar misi sedang terbuka, refresh tampilannya
            if (!document.getElementById('missionScreen').classList.contains('hidden')) {
                renderMissions();
            }

            // Update notifikasi tanda seru (!) di menu utama
            const claimableCount = dailyMissions.filter(m => m.progress >= m.target && !m.claimed).length;
            const badge = document.getElementById('missionNotif');
            if (badge) {
                if (claimableCount > 0) {
                    badge.classList.remove('hidden');
                    badge.innerText = claimableCount;
                } else {
                    badge.classList.add('hidden');
                }
            }
        } catch (e) {
            console.error("Gagal update misi:", e);
        }
    }
}

async function claimMission(index) {
    if (dailyMissions[index].claimed) return; // Mencegah double claim

    dailyMissions[index].claimed = true;
    userTickets += 1; // 1 Tiket per misi

    // Save to DB (Transactional agar aman)
    const userRef = doc(db, "users", currentUser.uid);
    await updateDoc(userRef, {
        dailyMissions: dailyMissions,
        tickets: userTickets
    });

    renderMissions();
    document.getElementById('userTickets').innerText = userTickets; // Update UI Gacha jika terbuka
    window.showAlert("Reward", "Success! You got 1 Gacha Ticket! 🎟️");
}


// --- SISTEM GACHA ---
function openGachaScreen() {
    document.getElementById('gachaScreen').classList.remove('hidden');
    document.getElementById('userTickets').innerText = userTickets;
    document.getElementById('userCards').innerText = userCards;
    document.getElementById('gachaResults').classList.add('hidden');
    document.getElementById('gachaPlaceholder').classList.remove('hidden');
    const animStage = document.getElementById('gachaAnimStage');
    if (animStage) animStage.style.display = 'none';
    const revealOverlay = document.getElementById('gachaRarityReveal');
    if (revealOverlay) {
        revealOverlay.classList.add('hidden');
        revealOverlay.innerHTML = '';
    }
}

function closeGachaScreen() {
    document.getElementById('gachaScreen').classList.add('hidden');
    const revealOverlay = document.getElementById('gachaRarityReveal');
    if (revealOverlay) {
        revealOverlay.classList.add('hidden');
        revealOverlay.innerHTML = '';
    }
    // Stop sound jika tertutup
    GACHA_SOUND.pause();
    GACHA_SOUND.currentTime = 0;
    GACHA_RESULT_SOUND.pause();
    GACHA_RESULT_SOUND.currentTime = 0;
}

// --- NEW GACHA LOGIC WITH ANIMATION ---

async function performGacha(amount) {
    if (userTickets < amount) return window.showAlert("Error", "Not enough Tickets! Complete missions to get more.");

    // 1. Lock UI
    document.getElementById('btnPull1').disabled = true;
    document.getElementById('btnPull10').disabled = true;

    // 2. Deduct Ticket
    userTickets -= amount;
    document.getElementById('userTickets').innerText = userTickets;

    // 3. Calculate Results (Logic stays the same)
    const results = [];
    let earnedCards = 0;
    let maxRarityValue = 1; // 1=SR, 2=SSR, 3=UR
    let bestHighRarityItem = null;

    for (let i = 0; i < amount; i++) {
        const rand = Math.random() * 100;
        let rarity = 'R';

        if (rand <= 0.1) rarity = 'UR';          // 0.1%
        else if (rand <= 2.0) rarity = 'SSR';    // 1.9%
        else if (rand <= 20.0) rarity = 'SR';    // 18.0% (Kopral)
        else if (rand <= 50.0) rarity = 'S';     // 30.0%
        else rarity = 'R';                       // 50.0%

        // Track highest rarity for animation color
        if (rarity === 'SSR' && maxRarityValue < 2) maxRarityValue = 2;
        if (rarity === 'UR' && maxRarityValue < 3) maxRarityValue = 3;

        const pool = BADGE_CONFIG.filter(b => b.rarity === rarity);
        const badge = pool[Math.floor(Math.random() * pool.length)];

        let isDup = false;
        let convertValue = 0;

        if (userBadges[badge.id]) {
            isDup = true;
            userBadges[badge.id]++;
            if (rarity === 'UR') convertValue = 10000;
            else if (rarity === 'SSR') convertValue = 5000;
            else if (rarity === 'SR') convertValue = 250;
            else if (rarity === 'S') convertValue = 100;
            else convertValue = 50;
            earnedCards += convertValue;
        } else {
            userBadges[badge.id] = 1;
        }

        const entry = { ...badge, isDup: isDup, val: convertValue };
        results.push(entry);

        if (rarity === 'UR') {
            bestHighRarityItem = entry;
        } else if (rarity === 'SSR' && (!bestHighRarityItem || bestHighRarityItem.rarity !== 'UR')) {
            bestHighRarityItem = entry;
        }
    }

    userCards += earnedCards;

    // Save to DB
    await updateDoc(doc(db, "users", currentUser.uid), {
        tickets: userTickets,
        cards: userCards,
        badges: userBadges
    });
    updateMissionProgress('gacha', 1);

    // 4. PREPARE & PLAY ANIMATION
    let animColor = 'cyan'; // SR
    let maxRarityLabel = 'SR';
    if (maxRarityValue === 2) { animColor = 'gold'; maxRarityLabel = 'SSR'; }
    if (maxRarityValue === 3) { animColor = '#ff0055'; maxRarityLabel = 'UR'; }

    // Play the clash cinematic
    await playGachaAnimation(animColor, maxRarityLabel);

    // Play special SSR / UR spotlight reveal if pulled
    if (bestHighRarityItem) {
        try { GACHA_RESULT_SOUND.currentTime = 0; safePlay(GACHA_RESULT_SOUND); } catch (e) { }
        await playRarityRevealSpotlight(bestHighRarityItem);
    }

    // 5. SHOW RESULTS
    try {
        if (!bestHighRarityItem) {
            GACHA_RESULT_SOUND.currentTime = 0;
            safePlay(GACHA_RESULT_SOUND);
        }
    } catch (e) { }

    const resultsDiv = document.getElementById('gachaResults');

    // Hide Stage, Show Results
    document.getElementById('gachaAnimStage').style.display = 'none';
    resultsDiv.classList.remove('hidden');
    resultsDiv.classList.toggle('single-pull', results.length === 1);
    resultsDiv.innerHTML = "";

    results.forEach((r, idx) => {
        const el = document.createElement('div');
        const color = r.rarity === 'UR' ? '#ff0055' : (r.rarity === 'SSR' ? '#ffd700' : (r.rarity === 'SR' ? '#c084fc' : (r.rarity === 'S' ? '#00ffaa' : '#94a3b8')));
        el.className = `gacha-result-card rarity-card-${r.rarity}`;
        el.style.animationDelay = `${idx * 85}ms`;

        el.innerHTML = `
            <div class="gacha-card-img-wrap">
                <div class="gacha-card-aura"></div>
                <img src="${r.img}" alt="${r.name}" class="gacha-card-img">
            </div>
            <div class="gacha-card-name" title="${r.name}">${r.name}</div>
            <div class="gacha-card-rarity" style="color:${color};">${r.rarity}</div>
            ${r.isDup
                ? `<div class="gacha-card-tag is-dup">+${r.val} 🃏</div>`
                : `<div class="gacha-card-tag is-new">NEW!</div>`
            }
        `;
        resultsDiv.appendChild(el);
    });

    document.getElementById('userCards').innerText = userCards;
    document.getElementById('btnPull1').disabled = false;
    document.getElementById('btnPull10').disabled = false;

    if (earnedCards > 0) window.showAlert("Info", `Duplicates converted to ${earnedCards} Cards!`);
}

// --- SHOP & EXCHANGE LOGIC ---

// 1. Fungsi Beli Tiket
async function buyTicketWithCards() {
    const TICKET_PRICE = 250; // Harga 1 tiket dalam Cards

    if (userCards < TICKET_PRICE) {
        return window.showAlert("Shop", `Not enough Cards!<br>Need: ${TICKET_PRICE} 🃏`);
    }

    // Transaksi
    userCards -= TICKET_PRICE;
    userTickets += 1;

    // Save Database
    await updateDoc(doc(db, "users", currentUser.uid), {
        cards: userCards,
        tickets: userTickets
    });

    // Update UI
    document.getElementById('userTickets').innerText = userTickets;
    document.getElementById('userCards').innerText = userCards;

    window.showAlert("Shop", "Successfully bought 1 Ticket! 🎟️");
    try {
        const kaching = new Audio("assets/sound/kaching.mp3");
        safePlay(kaching);
    } catch (e) { } // Optional SFX
}

// 2. Fungsi Tukar Kartu untuk Badge Random (SR/SSR/UR)
async function exchangeCardsForBadge(rarity, price) {
    if (userCards < price) {
        return window.showAlert("Shop", `Not enough Cards!<br>Need: ${price} 🃏`);
    }

    window.showConfirm("CARD EXCHANGE", `Spend ${price} Cards for a random ${rarity} Badge?`, async () => {
        // 1. Kurangi Cards
        userCards -= price;

        // 2. Pilih Badge Random dari Rarity yang dipilih
        const pool = BADGE_CONFIG.filter(b => b.rarity === rarity);
        if (pool.length === 0) return window.showAlert("Error", "No badges found for this rarity.");

        const randomBadge = pool[Math.floor(Math.random() * pool.length)];

        // 3. Cek Duplikat
        let isDup = false;
        let refundValue = 0;

        if (rarity === 'UR') refundValue = 10000;
        else if (rarity === 'SSR') refundValue = 5000;
        else refundValue = 100; // SR

        if (userBadges[randomBadge.id]) {
            isDup = true;
            userBadges[randomBadge.id]++;
            userCards += refundValue;
        } else {
            userBadges[randomBadge.id] = 1;
        }

        // 4. Save Database
        await updateDoc(doc(db, "users", currentUser.uid), {
            cards: userCards,
            badges: userBadges
        });

        // 5. Update UI & Show Result
        document.getElementById('userCards').innerText = userCards;

        try { GACHA_RESULT_SOUND.currentTime = 0; safePlay(GACHA_RESULT_SOUND); } catch (e) { }

        if (rarity === 'SSR' || rarity === 'UR') {
            await playRarityRevealSpotlight({ ...randomBadge, isDup, val: refundValue });
        }

        const color = rarity === 'UR' ? '#ff0055' : (rarity === 'SSR' ? 'gold' : (rarity === 'SR' ? '#c084fc' : (rarity === 'S' ? '#00ffaa' : '#94a3b8')));

        let msg = "";
        if (isDup) {
            msg = `<div style="color:${color}; font-weight:bold; font-size:14px;">${randomBadge.name}</div>
                    <div style="margin:5px 0;"><img src="${randomBadge.img}" style="width:60px; filter:drop-shadow(0 0 5px ${color}); image-rendering:pixelated;"></div>
                    <div style="color:#aaa; font-size:10px;">(Duplicate converted to ${refundValue} Cards)</div>`;
        } else {
            msg = `<div style="color:${color}; font-weight:bold; font-size:14px; animation:pulse 0.5s infinite;">${randomBadge.name}</div>
                    <div style="margin:5px 0;"><img src="${randomBadge.img}" style="width:80px; filter:drop-shadow(0 0 10px ${color}); image-rendering:pixelated;"></div>
                    <div style="color:#0f0; font-weight:bold;">NEW BADGE ACQUIRED!</div>`;

            updateMissionProgress('collection', 1);
        }

        window.showAlert(`GACHA SHOP [${rarity}]`, msg);
    });
}

// --- ANIMATION CONTROLLER ---
function playGachaAnimation(color, rarityLabel = 'SR') {
    return new Promise(resolve => {
        // Setup Elements
        const placeholder = document.getElementById('gachaPlaceholder');
        const resultsDiv = document.getElementById('gachaResults');
        const stage = document.getElementById('gachaAnimStage');

        placeholder.classList.add('hidden');
        resultsDiv.classList.add('hidden');
        stage.style.display = 'flex'; // Show Stage

        // Reset Classes
        stage.className = `gacha-stage rarity-stage-${rarityLabel}`;
        stage.innerHTML = `
            <div class="g-box blue"><div class="g-eye"></div><div class="g-eye"></div></div>
            <div class="g-box red"><div class="g-eye"></div><div class="g-eye"></div></div>
            <div class="flash-overlay"></div>
        `;

        // Start Audio (gacha roll)
        try {
            GACHA_SOUND.currentTime = 0;
            safePlay(GACHA_SOUND);
        } catch (e) { }

        // 1. Entry (50ms)
        setTimeout(() => {
            stage.classList.add('anim-entry');
        }, 50);

        // 2. Anticipation (Pull Back) (600ms)
        setTimeout(() => {
            stage.classList.remove('anim-entry');
            stage.classList.add('anim-ant');
        }, 600);

        // 3. CLASH! (1100ms)
        setTimeout(() => {
            stage.classList.remove('anim-ant');
            stage.classList.add('anim-clash');
        }, 1100);

        // 4. IMPACT & EXPLOSION (1250ms)
        setTimeout(() => {
            stage.classList.add('stage-shake');

            const sparkCount = rarityLabel === 'UR' ? 75 : (rarityLabel === 'SSR' ? 50 : 30);
            createSparks(stage, color, sparkCount);

            if (rarityLabel === 'SSR' || rarityLabel === 'UR') {
                const wave = document.createElement('div');
                wave.className = 'stage-shockwave';
                wave.style.borderColor = color;
                stage.appendChild(wave);
            }
            if (rarityLabel === 'UR') {
                setTimeout(() => {
                    const wave2 = document.createElement('div');
                    wave2.className = 'stage-shockwave';
                    wave2.style.borderColor = '#00f3ff';
                    stage.appendChild(wave2);
                }, 140);
            }

            const flash = stage.querySelector('.flash-overlay');
            flash.style.background = rarityLabel === 'UR' ? '#ffd1e8' : (rarityLabel === 'SSR' ? '#fff7cc' : '#ffffff');
            flash.style.transition = "opacity 0.12s";
            flash.style.opacity = "0.95";
            setTimeout(() => {
                flash.style.transition = "opacity 0.45s";
                flash.style.opacity = "0";
            }, 140);
        }, 1250);

        // 5. Fade Out & End
        setTimeout(() => {
            resolve();
        }, rarityLabel === 'UR' ? 2450 : 2150);
    });
}

function playRarityRevealSpotlight(item) {
    return new Promise(resolve => {
        const overlay = document.getElementById('gachaRarityReveal');
        if (!overlay) return resolve();

        const isUR = item.rarity === 'UR';
        const tierLabel = isUR ? '⚡ ULTRA RARE ⚡' : '★ SUPER SUPER RARE ★';
        const sparkColor = isUR ? '#ff0055' : '#ffd700';

        overlay.innerHTML = `
            <div class="rarity-reveal-box is-${item.rarity}">
                <div class="reveal-rays"></div>
                <div class="reveal-ring"></div>
                <div class="reveal-content">
                    <div class="reveal-badge-tier">${tierLabel}</div>
                    <img src="${item.img}" alt="${item.name}" class="reveal-hero-img">
                    <div class="reveal-item-name">${item.name}</div>
                    <div style="font-size:10px; color:${isUR ? '#00f3ff' : '#fde68a'};">
                        ${item.isDup ? `Duplicate (+${item.val} Cards)` : 'NEW BADGE UNLOCKED!'}
                    </div>
                    <div class="reveal-hint">TAP ANYWHERE TO CONTINUE</div>
                </div>
            </div>
        `;
        overlay.classList.remove('hidden');

        const box = overlay.querySelector('.rarity-reveal-box');
        if (box) {
            createSparks(box, sparkColor, isUR ? 45 : 28);
            if (isUR) createSparks(box, '#00f3ff', 25);
        }

        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            overlay.classList.add('hidden');
            overlay.innerHTML = '';
            resolve();
        };

        overlay.onclick = finish;
        setTimeout(finish, isUR ? 3200 : 2500);
    });
}

function createSparks(container, color, count) {
    const rect = container.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    for (let i = 0; i < count; i++) {
        const p = document.createElement('div');
        p.className = 'g-particle';

        // Assign color class based on hex approximation or style directly
        p.style.background = color;
        p.style.boxShadow = `0 0 10px ${color}`;

        // Random Angle & Distance
        const angle = Math.random() * Math.PI * 2;
        const velocity = 50 + Math.random() * 150; // Distance to fly

        const tx = Math.cos(angle) * velocity + 'px';
        const ty = Math.sin(angle) * velocity + 'px';

        p.style.setProperty('--tx', tx);
        p.style.setProperty('--ty', ty);

        // Random animation duration
        p.style.animation = `particleFade ${0.5 + Math.random() * 0.5}s ease-out forwards`;

        container.appendChild(p);
    }
}


// --- KOLEKSI & EQUIP BADGE ---
function openBadgeCollection() {
    document.getElementById('collectionScreen').classList.remove('hidden');
    const grid = document.getElementById('collectionGrid');
    updateMissionProgress('collection', 1);
    grid.innerHTML = "";

    // Sort: Owned first, then Rarity (UR > SSR > SR)
    const allBadges = [...BADGE_CONFIG].sort((a, b) => {
        const ownedA = userBadges[a.id] ? 1 : 0;
        const ownedB = userBadges[b.id] ? 1 : 0;
        if (ownedA !== ownedB) return ownedB - ownedA; // Owned first

        // Rarity Priority
        const rMap = { 'UR': 5, 'SSR': 4, 'SR': 3, 'S': 2, 'R': 1 };
        return (rMap[b.rarity] || 0) - (rMap[a.rarity] || 0);
    });

    allBadges.forEach(b => {
        const count = userBadges[b.id] || 0;
        const isEquipped = equippedBadges.includes(b.id);
        const owned = count > 0;

        const el = document.createElement('div');
        el.className = `badge-card rarity-${b.rarity}`;
        el.style.opacity = owned ? "1" : "0.3";
        el.style.borderColor = owned ? "" : "#333";

        const color = b.rarity === 'UR' ? '#ff0055' : (b.rarity === 'SSR' ? 'gold' : (b.rarity === 'SR' ? '#a855f7' : (b.rarity === 'S' ? '#00ffaa' : '#94a3b8')));
        const auraCls = (owned && (b.rarity === 'UR' || b.rarity === 'SSR' || b.rarity === 'SR')) ? `badge-aura-${b.rarity}` : '';
        el.innerHTML = `
             <div style="background:${color}; width:100%; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; font-size:6px; color:#000; font-weight:bold; padding:2px;">
                 <img src="${b.img}" class="${auraCls}" style="width:60%; height:auto; margin-bottom:2px; image-rendering:pixelated;">
                 <div>${b.rarity}<br>${b.name}</div>
            </div>
            ${isEquipped ? '<div class="equipped-tag">EQP</div>' : ''}
            ${owned ? `<div class="badge-count">x${count}</div>` : ''}
        `;

        if (owned) {
            el.onclick = () => toggleEquipBadge(b.id);
        }

        grid.appendChild(el);
    });
}

async function toggleEquipBadge(id) {
    if (equippedBadges.includes(id)) {
        // Unequip
        equippedBadges = equippedBadges.filter(bId => bId !== id);
    } else {
        // Equip
        if (equippedBadges.length >= 5) return window.showAlert("Limit", "Max 5 Badges equipped!");
        updateMissionProgress('badge_equip', 1);
        equippedBadges.push(id);
    }

    // Save
    await updateDoc(doc(db, "users", currentUser.uid), { equippedBadges: equippedBadges });
    openBadgeCollection(); // Refresh tampilan koleksi
    renderMainMenuBadges(); // Refresh tampilan menu utama
}

function renderMainMenuBadges() {
    const area = document.getElementById('equippedBadgesArea');
    if (!area) return;
    area.innerHTML = "";

    equippedBadges.forEach(id => {
        const b = BADGE_CONFIG.find(x => x.id === id);
        if (b) {
            const img = document.createElement('img');
            const color = b.rarity === 'UR' ? '#ff0055' : (b.rarity === 'SSR' ? '#ffd700' : (b.rarity === 'SR' ? '#a855f7' : (b.rarity === 'S' ? '#00ffaa' : '#94a3b8')));
            if (b.rarity === 'UR' || b.rarity === 'SSR' || b.rarity === 'SR') {
                img.classList.add(`badge-aura-${b.rarity}`);
            }

            img.src = b.img;
            img.style.cssText = `
                width: 35px; 
                height: 35px; 
                image-rendering: pixelated;
                filter: drop-shadow(0 0 5px ${color});
                cursor: pointer;
                transition: transform 0.2s;
                margin: 0 2px;
            `;

            img.onmouseover = () => img.style.transform = "scale(1.2) rotate(5deg)";
            img.onmouseout = () => img.style.transform = "scale(1) rotate(0deg)";
            img.onclick = openBadgeCollection;

            area.appendChild(img);
        }
    });
}

// --- INTEGRASI KE PROFILE VIEWER (OVERRIDE) ---
// Kita override fungsi viewUserProfile yang ada untuk menampilkan badge orang lain
const _originalViewUserProfile = window.viewUserProfile;

window.viewUserProfile = async (uid, name) => {
    if (currentUser && uid !== currentUser.uid) {
        updateMissionProgress('visit', 1);
    }
    await _originalViewUserProfile(uid, name);

    const container = document.getElementById('profileModalContent');
    if (!container) return;

    try {
        const userSnap = await getDoc(doc(db, "users", uid));
        if (userSnap.exists()) {
            const data = userSnap.data();
            const eBadges = data.equippedBadges || []; // Tampilkan yang dipasang saja

            const badgeSec = document.createElement('div');
            badgeSec.style.cssText = "margin-bottom:15px; padding:10px 0; border-bottom:1px solid #333; text-align:center; width:100%;";
            badgeSec.innerHTML = `<div style="color:gold; font-size:9px; letter-spacing:2px; margin-bottom:8px;">ACHIEVEMENTS</div>`;

            const badgeFlex = document.createElement('div');
            badgeFlex.style.cssText = "display:flex; flex-wrap:wrap; gap:8px; justify-content:center;";

            eBadges.forEach(bid => {
                const b = BADGE_CONFIG.find(x => x.id == bid);
                if (b) {
                    const color = b.rarity === 'UR' ? '#ff0055' : (b.rarity === 'SSR' ? '#ffd700' : (b.rarity === 'SR' ? '#a855f7' : (b.rarity === 'S' ? '#00ffaa' : '#94a3b8')));
                    const img = document.createElement('img');
                    img.src = b.img;
                    img.title = `[${b.rarity}] ${b.name}`;
                    if (b.rarity === 'UR' || b.rarity === 'SSR' || b.rarity === 'SR') {
                        img.classList.add(`badge-aura-${b.rarity}`);
                    }
                    img.style.cssText = `
                        width: 30px; 
                        height: 30px; 
                        image-rendering: pixelated;
                        filter: drop-shadow(0 0 3px ${color});
                    `;
                    badgeFlex.appendChild(img);
                }
            });

            if (eBadges.length === 0) badgeFlex.innerHTML = "<div style='color:#444; font-size:8px;'>No badges equipped</div>";

            badgeSec.appendChild(badgeFlex);
            container.insertBefore(badgeSec, container.firstChild);
        }
    } catch (e) { console.error(e); }
};

// --- CO-OP ROUTER API (CREATE / JOIN ROOM VIA FIRESTORE) ---
window.coopRoomApi = {
    async createRoom(code, hostName) {
        const roomRef = doc(db, "coop_rooms", code);
        const payload = {
            code,
            status: "waiting",
            hostName: hostName || (currentUser?.displayName || "Player 1"),
            guestName: "",
            level: 1,
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        await setDoc(roomRef, payload);
        return payload;
    },
    async getRoom(code) {
        const snap = await getDoc(doc(db, "coop_rooms", code));
        return snap.exists() ? snap.data() : null;
    },
    async updateRoom(code, data) {
        await updateDoc(doc(db, "coop_rooms", code), { ...data, updatedAt: Date.now() });
    },
    listenRoom(code, cb, onErr) {
        return onSnapshot(doc(db, "coop_rooms", code), (snap) => {
            if (snap.exists()) cb(snap.data(), snap.metadata);
        }, (err) => {
            if (onErr) onErr(err);
        });
    },
    async deleteRoom(code) {
        try { await deleteDoc(doc(db, "coop_rooms", code)); } catch (e) { }
    }
};

// --- 2-DAY RESET LEADERBOARD & GLOBAL INBOX CLAIM SYSTEM ---
function pxIcon(name, size = 14) {
    return `<img src="img/icons/${name}.png" style="width:${size}px;height:${size}px;vertical-align:middle;image-rendering:pixelated;display:inline-block;margin-right:3px;" alt="">`;
}
const TWO_DAY_CYCLE_MS = 2 * 24 * 60 * 60 * 1000;
let _inboxUnsub = null;
let _inboxItems = [];
let _lbCountdownTimer = null;

function getCurrentLeaderboardCycle() {
    const now = Date.now();
    const cycleId = Math.floor(now / TWO_DAY_CYCLE_MS);
    const resetAt = (cycleId + 1) * TWO_DAY_CYCLE_MS;
    return { cycleId, resetAt, remainingMs: Math.max(0, resetAt - now) };
}

function getLeaderboardRewardForRank(rank) {
    if (rank === 1) return 50;
    if (rank === 2) return 30;
    if (rank === 3) return 10;
    if (rank >= 4 && rank <= 100) return 5;
    return 0;
}

function formatRemainingTime(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${String(hrs).padStart(2, '0')}j ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}d`;
}

function updateGlobalInboxBadgeUI() {
    const badge = document.getElementById('globalInboxNotif');
    if (!badge) return;
    const hasUnreadOrUnclaimed = _inboxItems.some(m => !m.read || (!m.claimed && ((m.tickets || 0) > 0 || (m.cards || 0) > 0)));
    if (hasUnreadOrUnclaimed) badge.classList.remove('hidden');
    else badge.classList.add('hidden');
}

async function initGlobalInboxAndLeaderboard(user) {
    if (!user) return;
    if (_inboxUnsub) {
        try { _inboxUnsub(); } catch (e) { }
        _inboxUnsub = null;
    }
    try {
        const inboxRef = collection(db, "users", user.uid, "inbox");
        _inboxUnsub = onSnapshot(inboxRef, (snap) => {
            _inboxItems = [];
            snap.forEach(d => _inboxItems.push({ id: d.id, ...d.data() }));
            _inboxItems.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            updateGlobalInboxBadgeUI();
            if (document.getElementById('globalInboxModal')) {
                renderGlobalInboxList();
            }
        });
    } catch (e) { console.error("Inbox listener error:", e); }

    await checkAndDeliverLeaderboardRewards(user);
}

async function checkAndDeliverLeaderboardRewards(user) {
    if (!user) return;
    try {
        const { cycleId } = getCurrentLeaderboardCycle();
        const prevCycleId = cycleId - 1;
        if (prevCycleId < 0) return;

        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);
        const userData = userSnap.exists() ? userSnap.data() : {};
        const lastRewarded = typeof userData.lastRewardedCycle === 'number' ? userData.lastRewardedCycle : -1;
        if (lastRewarded >= prevCycleId) return;

        const prevEntryRef = doc(db, "leaderboard_2d", `${prevCycleId}_${user.uid}`);
        const prevEntrySnap = await getDoc(prevEntryRef);
        if (!prevEntrySnap.exists()) {
            await setDoc(userRef, { lastRewardedCycle: prevCycleId }, { merge: true });
            return;
        }

        const q = query(collection(db, "leaderboard_2d"), where("cycleId", "==", prevCycleId));
        const snap = await getDocs(q);
        const list = [];
        snap.forEach(d => list.push(d.data()));
        list.sort((a, b) => (b.score || 0) - (a.score || 0) || (b.maxLevel || 0) - (a.maxLevel || 0));

        const rankIdx = list.findIndex(x => x.uid === user.uid);
        const rank = rankIdx >= 0 ? (rankIdx + 1) : 0;
        const rewardTickets = getLeaderboardRewardForRank(rank);

        if (rewardTickets > 0) {
            await addDoc(collection(db, "users", user.uid, "inbox"), {
                type: 'leaderboard_reward',
                title: `🏆 Hadiah Leaderboard (#${rank})`,
                body: `Selamat! Kamu meraih Peringkat #${rank} pada periode Leaderboard 2 hari sebelumnya dan berhak mengklaim ${rewardTickets} Tiket Gacha!`,
                tickets: rewardTickets,
                claimed: false,
                read: false,
                cycleId: prevCycleId,
                createdAt: Date.now()
            });
        }
        await setDoc(userRef, { lastRewardedCycle: prevCycleId }, { merge: true });
    } catch (e) { console.error("Leaderboard reward check error:", e); }
}

window.submitLeaderboardScore = async function (score, maxLevel, modeName = 'classic') {
    if (!currentUser || !score || score <= 0) return;
    try {
        const { cycleId } = getCurrentLeaderboardCycle();
        const docId = `${cycleId}_${currentUser.uid}`;
        const ref = doc(db, "leaderboard_2d", docId);
        const snap = await getDoc(ref);
        const prev = snap.exists() ? snap.data() : null;
        const bestScore = Math.max(Number(score) || 0, Number(prev?.score) || 0);
        const bestLevel = Math.max(Number(maxLevel) || 1, Number(prev?.maxLevel) || 1);
        await setDoc(ref, {
            cycleId,
            uid: currentUser.uid,
            name: currentUser.displayName || 'Player',
            score: bestScore,
            maxLevel: bestLevel,
            mode: modeName,
            updatedAt: Date.now()
        }, { merge: true });
    } catch (e) { console.error("Submit leaderboard error:", e); }
};

window.openLeaderboardModal = async function () {
    let modal = document.getElementById('leaderboardModal');
    if (modal) modal.remove();

    modal = document.createElement('div');
    modal.id = 'leaderboardModal';
    modal.className = 'custom-modal-overlay';
    modal.style.zIndex = '10020';
    modal.innerHTML = `
        <div class="custom-modal-box" style="max-width:460px;width:95%;max-height:88vh;display:flex;flex-direction:column;border-color:#ffd700;">
            <div class="custom-modal-title" style="color:#ffd700;font-size:13px;border-bottom:1px solid #333;padding-bottom:8px;margin-bottom:8px;">
                ${pxIcon('trophy', 16)} LEADERBOARD (RESET 2 HARI)
            </div>
            <div id="lbCountdownText" style="text-align:center;font-size:10px;color:var(--accent);margin-bottom:8px;">Memuat waktu reset...</div>
            <div style="background:#141004;border:1px solid #ffd700;border-radius:4px;padding:7px 10px;font-size:9px;color:#fde68a;margin-bottom:10px;line-height:1.45;">
                <b>Hadiah Tiket Gacha:</b> 🥇 #1 = <b>50</b> | 🥈 #2 = <b>30</b> | 🥉 #3 = <b>10</b> | 🎖️ #4–100 = <b>5</b> (Dikirim ke Inbox saat reset!)
            </div>
            <div id="lbListContainer" style="flex:1;overflow-y:auto;max-height:46vh;border:1px solid var(--ui-border);background:#050505;padding:8px;border-radius:4px;">
                <div style="color:#888;text-align:center;padding:20px;font-size:10px;">Memuat peringkat...</div>
            </div>
            <button class="btn-retro danger" style="margin-top:12px;width:100%;margin-left:0;margin-right:0;padding:10px;" onclick="if(window._stopLbTimer)window._stopLbTimer();document.getElementById('leaderboardModal').remove();">
                TUTUP
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    if (_lbCountdownTimer) clearInterval(_lbCountdownTimer);
    const updateCd = () => {
        const el = document.getElementById('lbCountdownText');
        if (!el) return;
        const { remainingMs } = getCurrentLeaderboardCycle();
        el.innerText = `⏳ Reset Berikutnya: ${formatRemainingTime(remainingMs)}`;
    };
    updateCd();
    _lbCountdownTimer = setInterval(updateCd, 1000);
    window._stopLbTimer = () => {
        if (_lbCountdownTimer) { clearInterval(_lbCountdownTimer); _lbCountdownTimer = null; }
    };

    try {
        if (currentUser) await checkAndDeliverLeaderboardRewards(currentUser);
        const { cycleId } = getCurrentLeaderboardCycle();
        const q = query(collection(db, "leaderboard_2d"), where("cycleId", "==", cycleId));
        const snap = await getDocs(q);
        const list = [];
        snap.forEach(d => list.push(d.data()));
        list.sort((a, b) => (b.score || 0) - (a.score || 0) || (b.maxLevel || 0) - (a.maxLevel || 0));

        const container = document.getElementById('lbListContainer');
        if (!container) return;
        if (list.length === 0) {
            container.innerHTML = `<div style="color:#888;text-align:center;padding:20px;font-size:11px;">Belum ada skor di periode ini. Ayo main sekarang!</div>`;
            return;
        }
        container.innerHTML = list.slice(0, 100).map((item, idx) => {
            const rank = idx + 1;
            const isMe = currentUser && item.uid === currentUser.uid;
            const reward = getLeaderboardRewardForRank(rank);
            const medal = rank === 1 ? '🥇' : (rank === 2 ? '🥈' : (rank === 3 ? '🥉' : `#${rank}`));
            return `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 8px;margin-bottom:5px;border-radius:4px;background:${isMe ? 'rgba(0,243,255,0.14)' : '#0f172a'};border:1px solid ${isMe ? '#00f3ff' : '#1e293b'};font-size:11px;">
                    <div style="display:flex;align-items:center;gap:8px;">
                        <span style="min-width:28px;font-weight:bold;color:#ffd700;">${medal}</span>
                        <div>
                            <div style="font-weight:bold;color:${isMe ? '#00f3ff' : '#fff'};">${item.name || 'Player'}${isMe ? ' (KAMU)' : ''}</div>
                            <div style="font-size:9px;color:#94a3b8;">Max Level: ${item.maxLevel || 1}</div>
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <div style="font-weight:bold;color:#00ffaa;">${item.score || 0} PTS</div>
                        <div style="font-size:9px;color:#fbbf24;">${pxIcon('ticket', 12)} +${reward}</div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (e) {
        const container = document.getElementById('lbListContainer');
        if (container) container.innerHTML = `<div style="color:#ff4444;text-align:center;padding:16px;font-size:11px;">Gagal memuat leaderboard: ${e.message}</div>`;
    }
};

function renderGlobalInboxList() {
    const container = document.getElementById('globalInboxList');
    if (!container) return;
    if (_inboxItems.length === 0) {
        container.innerHTML = `<div style="color:#888;text-align:center;padding:22px;font-size:11px;">Inbox pesan masih kosong.</div>`;
        return;
    }
    container.innerHTML = _inboxItems.map(m => {
        const hasTicket = (m.tickets || 0) > 0;
        const hasCards = (m.cards || 0) > 0;
        const hasReward = hasTicket || hasCards;
        const canClaim = hasReward && !m.claimed;
        const claimLabel = [
            hasTicket ? `+${m.tickets} ${pxIcon('ticket', 12)}` : '',
            hasCards ? `+${m.cards} ${pxIcon('cards', 12)}` : ''
        ].filter(Boolean).join(' ');
        const btnHtml = canClaim
            ? `<button class="btn-retro" style="background:#002b1f;color:#00ffaa;border-color:#00ffaa;padding:6px 12px;font-size:9px;margin:0;" onclick="claimInboxReward('${m.id}')">CLAIM ${claimLabel}</button>`
            : (hasReward
                ? `<span style="color:#22c55e;font-size:10px;font-weight:bold;">CLAIMED</span>`
                : (!m.read ? `<button class="btn-retro" style="padding:5px 10px;font-size:9px;margin:0;" onclick="claimInboxReward('${m.id}')">TANDAI DIBACA</button>` : `<span style="color:#64748b;font-size:9px;">DIBACA</span>`));
        const rewardDesc = [
            hasTicket ? `${pxIcon('ticket', 12)} ${m.tickets} Tiket` : '',
            hasCards ? `${pxIcon('cards', 12)} ${m.cards} Cards` : ''
        ].filter(Boolean).join(' • ');
        const timeStr = m.createdAt ? new Date(m.createdAt).toLocaleString() : '';
        return `
            <div style="padding:10px;margin-bottom:8px;border-radius:4px;background:#0f172a;border:1px solid ${canClaim ? '#ffd700' : '#1e293b'};text-align:left;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                    <b style="color:${canClaim ? '#ffd700' : '#00f3ff'};font-size:11px;">${m.title || 'Pesan Masuk'}</b>
                    <span style="font-size:9px;color:#64748b;">${timeStr}</span>
                </div>
                <div style="font-size:11px;color:#cbd5e1;line-height:1.4;margin-bottom:8px;">${m.body || ''}</div>
                <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span style="font-size:10px;color:#fbbf24;">${hasReward ? `Hadiah: ${rewardDesc}` : ''}</span>
                    ${btnHtml}
                </div>
            </div>
        `;
    }).join('');
}

window.openGlobalInboxModal = async function () {
    let modal = document.getElementById('globalInboxModal');
    if (modal) modal.remove();

    modal = document.createElement('div');
    modal.id = 'globalInboxModal';
    modal.className = 'custom-modal-overlay';
    modal.style.zIndex = '10020';
    modal.innerHTML = `
        <div class="custom-modal-box" style="max-width:450px;width:95%;max-height:86vh;display:flex;flex-direction:column;border-color:var(--ui-border);">
            <div class="custom-modal-title" style="color:var(--accent);font-size:13px;border-bottom:1px solid #333;padding-bottom:8px;margin-bottom:10px;">
                ${pxIcon('inbox', 16)} INBOX PESAN & HADIAH
            </div>
            <div id="globalInboxList" style="flex:1;overflow-y:auto;max-height:52vh;border:1px solid var(--ui-border);background:#050505;padding:8px;border-radius:4px;">
                <div style="color:#888;text-align:center;padding:20px;font-size:10px;">Memuat pesan...</div>
            </div>
            <button class="btn-retro danger" style="margin-top:12px;width:100%;margin-left:0;margin-right:0;padding:10px;" onclick="document.getElementById('globalInboxModal').remove();">
                TUTUP
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    if (currentUser) await checkAndDeliverLeaderboardRewards(currentUser);
    renderGlobalInboxList();
};

window.claimInboxReward = async function (msgId) {
    if (!currentUser || !msgId) return;
    const item = _inboxItems.find(x => x.id === msgId);
    if (!item) return;
    try {
        const msgRef = doc(db, "users", currentUser.uid, "inbox", msgId);
        const ticketsToAdd = (!item.claimed && (item.tickets || 0) > 0) ? Number(item.tickets) : 0;
        const cardsToAdd = (!item.claimed && (item.cards || 0) > 0) ? Number(item.cards) : 0;
        await updateDoc(msgRef, { claimed: true, read: true });
        if (ticketsToAdd > 0 || cardsToAdd > 0) {
            userTickets = (Number(userTickets) || 0) + ticketsToAdd;
            userCards = (Number(userCards) || 0) + cardsToAdd;
            await setDoc(doc(db, "users", currentUser.uid), { tickets: userTickets, cards: userCards }, { merge: true });
            const tEl = document.getElementById('userTickets');
            if (tEl) tEl.innerText = userTickets;
            const cEl = document.getElementById('userCards');
            if (cEl) cEl.innerText = userCards;
            if (typeof window.playSound === 'function') window.playSound('powerup');
            const msgParts = [];
            if (ticketsToAdd > 0) msgParts.push(`<b>+${ticketsToAdd} Tiket Gacha</b> ${pxIcon('ticket', 14)}`);
            if (cardsToAdd > 0) msgParts.push(`<b>+${cardsToAdd} Cards</b> ${pxIcon('cards', 14)}`);
            window.showAlert("CLAIM BERHASIL", `Berhasil claim ${msgParts.join(' & ')}!`);
        }
        renderGlobalInboxList();
        updateGlobalInboxBadgeUI();
    } catch (e) {
        window.showAlert("ERROR", "Gagal claim hadiah: " + e.message);
    }
};

// --- GOOGLE PLAY STORE BILLING (SHOP: TIKET, BADGE, ITEM & BUNDLE) ---
const PLAY_BILLING_PACKS = [
    // TIKET GACHA
    { sku: 'ordal_ticket_5', category: 'ticket', icon: 'ticket', tickets: 5, cards: 0, badges: [], title: '5x Tiket Gacha', desc: '5 Tiket Summon', fallbackPrice: 'Rp 8.000', tag: 'HEMAT', color: '#38bdf8' },
    { sku: 'ordal_ticket_10', category: 'ticket', icon: 'ticket', tickets: 10, cards: 0, badges: [], title: '10x Tiket Gacha', desc: '10 Tiket Summon', fallbackPrice: 'Rp 15.000', tag: 'STARTER', color: '#00f3ff' },
    { sku: 'ordal_ticket_30', category: 'ticket', icon: 'ticket', tickets: 30, cards: 0, badges: [], title: '30x Tiket Gacha', desc: '30 Tiket Summon', fallbackPrice: 'Rp 39.000', tag: 'POPULAR', color: '#00ffaa' },
    { sku: 'ordal_ticket_60', category: 'ticket', icon: 'ticket', tickets: 60, cards: 0, badges: [], title: '60x Tiket Gacha', desc: '60 Tiket Summon', fallbackPrice: 'Rp 75.000', tag: 'BEST VALUE', color: '#ffd700' },
    { sku: 'ordal_ticket_120', category: 'ticket', icon: 'crown', tickets: 120, cards: 0, badges: [], title: '120x Tiket Gacha', desc: '120 Tiket Summon', fallbackPrice: 'Rp 139.000', tag: 'MEGA PACK', color: '#f59e0b' },
    { sku: 'ordal_ticket_250', category: 'ticket', icon: 'gem', tickets: 250, cards: 0, badges: [], title: '250x Tiket Gacha', desc: '250 Tiket Summon', fallbackPrice: 'Rp 269.000', tag: 'SULTAN PACK', color: '#e879f9' },
    // PAKET BADGE
    { sku: 'ordal_badge_sr_pack', category: 'badge', icon: 'badge_sr', tickets: 0, cards: 0, badges: ['SR', 'SR', 'SR'], title: 'Paket 3x Badge SR', desc: '3 Random Badge SR', fallbackPrice: 'Rp 19.000', tag: 'BADGE SR', color: '#00f3ff' },
    { sku: 'ordal_badge_ssr_pack', category: 'badge', icon: 'badge_ssr', tickets: 5, cards: 0, badges: ['SSR'], title: 'Paket Badge SSR', desc: '1 Random SSR + 5 Tiket', fallbackPrice: 'Rp 49.000', tag: 'BADGE SSR', color: '#ffd700' },
    { sku: 'ordal_badge_ur_pack', category: 'badge', icon: 'badge_ur', tickets: 15, cards: 0, badges: ['UR'], title: 'Paket Badge UR', desc: '1 Random UR + 15 Tiket', fallbackPrice: 'Rp 149.000', tag: 'ULTRA RARE', color: '#ff0055' },
    // ITEM & BUNDLE LAINNYA
    { sku: 'ordal_cards_1000', category: 'item', icon: 'cards', tickets: 0, cards: 1000, badges: [], title: '1.000 Cards', desc: '1.000 Cards Currency', fallbackPrice: 'Rp 12.000', tag: 'CURRENCY', color: '#a855f7' },
    { sku: 'ordal_cards_5000', category: 'item', icon: 'cards', tickets: 0, cards: 5000, badges: [], title: '5.000 Cards', desc: '5.000 Cards Currency', fallbackPrice: 'Rp 45.000', tag: '5X CARDS', color: '#c084fc' },
    { sku: 'ordal_starter_bundle', category: 'item', icon: 'gift', tickets: 15, cards: 1000, badges: ['SR'], title: 'Starter Bundle', desc: '15 Tiket + 1K Cards + 1 SR', fallbackPrice: 'Rp 29.000', tag: 'PEMULA', color: '#22c55e' },
    { sku: 'ordal_vip_bundle', category: 'item', icon: 'trophy', tickets: 50, cards: 3000, badges: ['SSR'], title: 'VIP Sultan Bundle', desc: '50 Tiket + 3K Cards + 1 SSR', fallbackPrice: 'Rp 99.000', tag: 'VIP BUNDLE', color: '#ffd700' }
];
let _digitalGoodsService = null;
let _playShopCategory = 'all';
let _playShopLiveDetails = {};

async function getPlayDigitalGoodsService() {
    if (_digitalGoodsService) return _digitalGoodsService;
    if (typeof window.getDigitalGoodsService === 'function') {
        try {
            _digitalGoodsService = await window.getDigitalGoodsService('https://play.google.com/billing');
            return _digitalGoodsService;
        } catch (e) { return null; }
    }
    return null;
}

window.setPlayShopCategory = function (cat) {
    _playShopCategory = cat || 'all';
    renderPlayBillingItems();
};

function renderPlayBillingItems() {
    const listEl = document.getElementById('playBillingList');
    if (!listEl) return;
    document.querySelectorAll('.play-shop-tab').forEach(btn => {
        const active = btn.dataset.cat === _playShopCategory;
        btn.style.borderColor = active ? '#00ffaa' : '#334155';
        btn.style.color = active ? '#00ffaa' : '#94a3b8';
        btn.style.background = active ? 'rgba(0, 255, 170, 0.14)' : '#050814';
    });

    const filtered = _playShopCategory === 'all'
        ? PLAY_BILLING_PACKS
        : PLAY_BILLING_PACKS.filter(p => p.category === _playShopCategory);

    listEl.innerHTML = filtered.map(p => {
        const live = _playShopLiveDetails[p.sku];
        const priceText = live && live.price ? `${live.price.currency} ${live.price.value}` : p.fallbackPrice;
        return `
            <div style="background:#050814; border:1.5px solid ${p.color || 'var(--ui-border)'}; padding:10px 8px; border-radius:4px; text-align:center; display:flex; flex-direction:column; justify-content:space-between; gap:5px;">
                <div style="font-size:8px; color:${p.color || '#ffd700'}; letter-spacing:1px; font-weight:bold;">${p.tag}</div>
                <div style="margin:2px auto;">${pxIcon(p.icon, 26)}</div>
                <div style="font-size:10px; font-weight:bold; color:#fff;">${p.title}</div>
                <div style="font-size:8px; color:#94a3b8; line-height:1.3;">${p.desc}</div>
                <div style="font-size:10px; color:#00ffaa; font-weight:bold;">${priceText}</div>
                <button class="btn-retro" style="width:100%; margin:0; padding:6px; font-size:9px; border-color:${p.color || '#00ffaa'}; color:${p.color || '#00ffaa'};" onclick="purchasePlayTicketPack('${p.sku}')">
                    BELI
                </button>
            </div>
        `;
    }).join('');
}

window.openPlayBillingShop = async function () {
    let modal = document.getElementById('playBillingModal');
    if (modal) modal.remove();

    _playShopCategory = 'all';
    modal = document.createElement('div');
    modal.id = 'playBillingModal';
    modal.className = 'custom-modal-overlay';
    modal.style.zIndex = '10030';
    modal.innerHTML = `
        <div class="custom-modal-box" style="max-width:480px; width:95%; max-height:88vh; display:flex; flex-direction:column; border-color:var(--ui-border);">
            <div class="custom-modal-title" style="color:var(--accent); font-size:13px;">${pxIcon('shop', 16)} PLAY STORE SHOP</div>
            <div id="playBillingStatus" style="font-size:9px; color:#94a3b8; margin-bottom:8px;">
                Menghubungkan ke Google Play Billing...
            </div>
            <div style="display:flex; gap:5px; margin-bottom:10px; flex-wrap:wrap; justify-content:center;">
                <button class="play-shop-tab btn-retro" data-cat="all" style="font-size:8px; padding:5px 8px; margin:0;" onclick="setPlayShopCategory('all')">SEMUA</button>
                <button class="play-shop-tab btn-retro" data-cat="ticket" style="font-size:8px; padding:5px 8px; margin:0;" onclick="setPlayShopCategory('ticket')">${pxIcon('ticket', 12)} TIKET</button>
                <button class="play-shop-tab btn-retro" data-cat="badge" style="font-size:8px; padding:5px 8px; margin:0;" onclick="setPlayShopCategory('badge')">${pxIcon('badge_ssr', 12)} BADGE</button>
                <button class="play-shop-tab btn-retro" data-cat="item" style="font-size:8px; padding:5px 8px; margin:0;" onclick="setPlayShopCategory('item')">${pxIcon('gift', 12)} ITEM & PAKET</button>
            </div>
            <div id="playBillingList" style="flex:1; overflow-y:auto; max-height:52vh; display:grid; grid-template-columns:1fr 1fr; gap:8px; padding-right:2px; margin-bottom:12px;"></div>
            <button class="btn-retro danger" style="width:100%; margin:0; padding:10px;" onclick="document.getElementById('playBillingModal').remove();">
                TUTUP
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    const statusEl = document.getElementById('playBillingStatus');
    const dgs = await getPlayDigitalGoodsService();
    const hasNativeBridge = !!(window.AndroidBilling && typeof window.AndroidBilling.purchase === 'function');

    _playShopLiveDetails = {};
    if (dgs) {
        try {
            const details = await dgs.getDetails(PLAY_BILLING_PACKS.map(p => p.sku));
            for (const item of details) {
                _playShopLiveDetails[item.itemId] = item;
            }
            if (statusEl) statusEl.innerHTML = `<span style="color:#00ffaa;">✅ Google Play Billing Terhubung</span>`;
        } catch (e) {
            if (statusEl) statusEl.innerHTML = `<span style="color:#ffd700;">⚠️ Play Store siap (harga default)</span>`;
        }
    } else if (hasNativeBridge) {
        if (statusEl) statusEl.innerHTML = `<span style="color:#00ffaa;">✅ Android Play Billing Bridge Aktif</span>`;
    } else {
        if (statusEl) statusEl.innerHTML = `<span style="color:#facc15;">ℹ️ Buka lewat Aplikasi Play Store (TWA/Android) untuk transaksi resmi.</span>`;
    }

    renderPlayBillingItems();
};

async function creditPurchasedPlayTickets(sku, purchaseToken = '') {
    const pack = PLAY_BILLING_PACKS.find(p => p.sku === sku);
    if (!pack || !currentUser) return;

    const grantedNames = [];
    let extraCardsFromDup = 0;

    if (Array.isArray(pack.badges) && pack.badges.length > 0 && typeof BADGE_CONFIG !== 'undefined') {
        for (const rarity of pack.badges) {
            const pool = BADGE_CONFIG.filter(b => b.rarity === rarity);
            if (pool.length > 0) {
                const picked = pool[Math.floor(Math.random() * pool.length)];
                if (userBadges[picked.id]) {
                    const refund = rarity === 'UR' ? 1000 : (rarity === 'SSR' ? 250 : 50);
                    extraCardsFromDup += refund;
                    grantedNames.push(`${picked.name} [${rarity}] (Dup +${refund} Cards)`);
                } else {
                    userBadges[picked.id] = 1;
                    grantedNames.push(`${picked.name} [${rarity}]`);
                }
            }
        }
    }

    userTickets = (Number(userTickets) || 0) + (pack.tickets || 0);
    userCards = (Number(userCards) || 0) + (pack.cards || 0) + extraCardsFromDup;

    await setDoc(doc(db, "users", currentUser.uid), {
        tickets: userTickets,
        cards: userCards,
        badges: userBadges
    }, { merge: true });

    await addDoc(collection(db, "users", currentUser.uid, "billing_receipts"), {
        sku,
        title: pack.title,
        tickets: pack.tickets || 0,
        cards: (pack.cards || 0) + extraCardsFromDup,
        badges: grantedNames,
        purchaseToken,
        platform: 'google_play',
        purchasedAt: Date.now()
    });

    const tEl = document.getElementById('userTickets');
    if (tEl) tEl.innerText = userTickets;
    const cEl = document.getElementById('userCards');
    if (cEl) cEl.innerText = userCards;
    if (typeof window.playSound === 'function') window.playSound('powerup');

    const rewardSummary = [
        pack.tickets ? `+${pack.tickets} Tiket 🎟️` : '',
        (pack.cards || extraCardsFromDup) ? `+${(pack.cards || 0) + extraCardsFromDup} Cards 🃏` : '',
        grantedNames.length ? `Badge: ${grantedNames.join(', ')}` : ''
    ].filter(Boolean).join('<br>');

    window.showAlert("PEMBELIAN BERHASIL", `<b>${pack.title}</b> berhasil dibeli!<br>${rewardSummary}`);
}

window.onPlayBillingSuccess = async function (sku, purchaseToken = '') {
    try {
        await creditPurchasedPlayTickets(sku, purchaseToken);
    } catch (e) {
        window.showAlert("BILLING ERROR", "Gagal memproses tiket: " + e.message);
    }
};

window.onPlayBillingError = function (msg) {
    window.showAlert("PEMBELIAN GAGAL", msg || "Transaksi Google Play dibatalkan atau gagal.");
};

window.purchasePlayTicketPack = async function (sku) {
    if (!currentUser) {
        return window.showAlert("INFO", "Silakan login terlebih dahulu sebelum membeli tiket.");
    }
    const pack = PLAY_BILLING_PACKS.find(p => p.sku === sku);
    if (!pack) return;

    const dgs = await getPlayDigitalGoodsService();
    if (dgs && typeof window.PaymentRequest === 'function') {
        try {
            const request = new PaymentRequest(
                [{ supportedMethods: 'https://play.google.com/billing', data: { sku: pack.sku } }],
                { total: { label: pack.title, amount: { currency: 'IDR', value: '0' } } }
            );
            const response = await request.show();
            const token = response.details && response.details.purchaseToken ? response.details.purchaseToken : '';
            if (token && typeof dgs.consume === 'function') {
                try { await dgs.consume(token); } catch (e) { }
            }
            await response.complete('success');
            await creditPurchasedPlayTickets(pack.sku, token);
            return;
        } catch (err) {
            window.showAlert("TRANSAKSI DIBATALKAN", err.message || "Pembelian Play Store dibatalkan.");
            return;
        }
    }

    if (window.AndroidBilling && typeof window.AndroidBilling.purchase === 'function') {
        try {
            window.AndroidBilling.purchase(pack.sku, currentUser.uid);
            return;
        } catch (err) {
            window.showAlert("BILLING ERROR", err.message || "Gagal membuka Google Play Billing.");
            return;
        }
    }

    window.showAlert(
        "PLAY STORE BILLING",
        `Paket <b>${pack.title}</b> (${pack.fallbackPrice}) hanya dapat dibeli saat game dijalankan melalui aplikasi <b>Google Play Store (Android / TWA)</b>.`
    );
};

// --- 7-DAY DAILY LOGIN REWARD POP-UP (HARI 1-6 = 5 TIKET, HARI 7 = BADGE SSR) ---
let _dailyLoginState = { count: 0, lastDate: '', loaded: false };

function getLocalTodayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

async function checkAndShowDailyLogin(user) {
    if (!user) return;
    try {
        const snap = await getDoc(doc(db, "users", user.uid));
        const data = snap.exists() ? snap.data() : {};
        let count = Number(data.dailyLoginCount) || 0;
        const lastDate = String(data.lastDailyLoginDate || '');
        const today = getLocalTodayStr();

        if (lastDate !== today && count >= 7) {
            count = 0; // Reset ke hari 1 setelah hari ke-7 selesai
        }
        _dailyLoginState = { count, lastDate, loaded: true };

        if (lastDate !== today) {
            setTimeout(() => {
                if (!document.getElementById('dailyLoginModal')) {
                    window.openDailyLoginModal();
                }
            }, 600);
        }
    } catch (e) { console.error("Daily login check error:", e); }
}

window.openDailyLoginModal = async function () {
    if (currentUser && !_dailyLoginState.loaded) {
        await checkAndShowDailyLogin(currentUser);
    }
    let modal = document.getElementById('dailyLoginModal');
    if (modal) modal.remove();

    const today = getLocalTodayStr();
    const canClaimToday = _dailyLoginState.lastDate !== today;
    const activeDay = canClaimToday
        ? ((_dailyLoginState.count >= 7) ? 1 : (_dailyLoginState.count + 1))
        : _dailyLoginState.count;

    modal = document.createElement('div');
    modal.id = 'dailyLoginModal';
    modal.className = 'custom-modal-overlay';
    modal.style.zIndex = '10035';

    const daysHtml = [1, 2, 3, 4, 5, 6, 7].map(day => {
        const isDay7 = (day === 7);
        const claimed = canClaimToday ? (day < activeDay) : (day <= _dailyLoginState.count);
        const isToday = canClaimToday && (day === activeDay);
        const borderCol = isToday ? '#00ffaa' : (isDay7 ? '#ffd700' : (claimed ? '#22c55e' : '#334155'));
        const bgCol = isToday ? 'rgba(0, 255, 170, 0.14)' : (isDay7 ? 'rgba(255, 215, 0, 0.12)' : '#050814');
        const rewardIcon = isDay7 ? pxIcon('badge_ssr', 22) : pxIcon('ticket', 22);
        const rewardText = isDay7 ? 'BADGE SSR' : '+5 TIKET';
        const statusTxt = claimed ? 'CLAIMED' : (isToday ? 'HARI INI' : 'TERKUNCI');
        const fullWidthStyle = isDay7 ? 'grid-column: span 2;' : '';

        return `
            <div style="${fullWidthStyle} background:${bgCol}; border:1.5px solid ${borderCol}; border-radius:4px; padding:8px 6px; text-align:center;">
                <div style="font-size:8px; color:${isDay7 ? '#ffd700' : '#94a3b8'}; font-weight:bold;">HARI ${day}</div>
                <div style="margin:4px auto;">${rewardIcon}</div>
                <div style="font-size:10px; font-weight:bold; color:${isDay7 ? '#ffd700' : '#fff'};">${rewardText}</div>
                <div style="font-size:8px; margin-top:3px; color:${claimed ? '#22c55e' : (isToday ? '#00ffaa' : '#64748b')};">${statusTxt}</div>
            </div>
        `;
    }).join('');

    modal.innerHTML = `
        <div class="custom-modal-box" style="max-width:420px; width:94%; border-color:#ffd700;">
            <div class="custom-modal-title" style="color:#ffd700; font-size:13px;">${pxIcon('calendar', 16)} HADIAH LOGIN 7 HARI</div>
            <div style="font-size:9px; color:#cbd5e1; margin-bottom:10px;">
                Login tiap hari untuk <b>+5 Tiket</b> (Hari 1–6) & <b>1x Badge SSR</b> di Hari ke-7!
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px; margin-bottom:14px;">
                ${daysHtml}
            </div>
            ${canClaimToday
            ? `<button class="btn-retro" style="width:100%; margin:0 0 8px 0; padding:10px; border-color:#00ffaa; color:#00ffaa;" onclick="claimDailyLoginReward()">${pxIcon('gift', 14)} CLAIM HARI ${activeDay}</button>`
            : `<div style="font-size:10px; color:#22c55e; margin-bottom:10px; font-weight:bold;">Hadiah hari ini sudah di-claim! Kembali lagi besok.</div>`
        }
            <button class="btn-retro danger" style="width:100%; margin:0; padding:9px;" onclick="document.getElementById('dailyLoginModal').remove();">
                TUTUP
            </button>
        </div>
    `;
    document.body.appendChild(modal);
};

window.claimDailyLoginReward = async function () {
    if (!currentUser) {
        return window.showAlert("INFO", "Silakan login terlebih dahulu.");
    }
    const today = getLocalTodayStr();
    if (_dailyLoginState.lastDate === today) {
        return window.showAlert("INFO", "Hadiah login hari ini sudah kamu claim!");
    }

    const nextDay = (_dailyLoginState.count >= 7) ? 1 : (_dailyLoginState.count + 1);
    let rewardMsg = '';

    try {
        if (nextDay === 7) {
            const ssrPool = (typeof BADGE_CONFIG !== 'undefined') ? BADGE_CONFIG.filter(b => b.rarity === 'SSR') : [];
            let badgeText = 'Random Badge SSR';
            if (ssrPool.length > 0) {
                const picked = ssrPool[Math.floor(Math.random() * ssrPool.length)];
                if (userBadges[picked.id]) {
                    userCards = (Number(userCards) || 0) + 250;
                    badgeText = `${picked.name} [SSR] (Duplikat -> +250 Cards 🃏)`;
                } else {
                    userBadges[picked.id] = 1;
                    badgeText = `${picked.name} [SSR] ⚜️`;
                }
            }
            await setDoc(doc(db, "users", currentUser.uid), {
                dailyLoginCount: 7,
                lastDailyLoginDate: today,
                badges: userBadges,
                cards: userCards
            }, { merge: true });
            rewardMsg = `Selamat! Hadiah Hari ke-7:<br><b>${badgeText}</b>`;
        } else {
            userTickets = (Number(userTickets) || 0) + 5;
            await setDoc(doc(db, "users", currentUser.uid), {
                dailyLoginCount: nextDay,
                lastDailyLoginDate: today,
                tickets: userTickets
            }, { merge: true });
            rewardMsg = `Selamat! Hadiah Login Hari ke-${nextDay}:<br><b>+5 Tiket Gacha 🎟️</b><br>Total Tiket: <b>${userTickets}</b>`;
        }

        _dailyLoginState.count = nextDay;
        _dailyLoginState.lastDate = today;

        const tEl = document.getElementById('userTickets');
        if (tEl) tEl.innerText = userTickets;
        const cEl = document.getElementById('userCards');
        if (cEl) cEl.innerText = userCards;
        if (typeof window.playSound === 'function') window.playSound('powerup');

        const modal = document.getElementById('dailyLoginModal');
        if (modal) modal.remove();
        window.showAlert("CLAIM LOGIN BERHASIL", rewardMsg);
    } catch (e) {
        window.showAlert("ERROR", "Gagal claim hadiah login: " + e.message);
    }
};

// --- BADGE MARKETPLACE (JUAL & BELI BADGE DENGAN CARDS, PENJUAL CLAIM DI INBOX) ---
let _badgeMarketTab = 'buy';
let _badgeMarketRarityFilter = 'ALL';
let _badgeMarketBusy = false;

function getOwnedBadgeCount(badgeId) {
    if (!userBadges) return 0;
    const val = userBadges[badgeId];
    if (val === true) return 1;
    const n = Number(val);
    return (!isNaN(n) && n > 0) ? Math.floor(n) : 0;
}

function sanitizeUserBadgesMap() {
    if (!userBadges || typeof userBadges !== 'object') userBadges = {};
    Object.keys(userBadges).forEach(k => {
        const val = userBadges[k];
        if (val === true) {
            userBadges[k] = 1;
        } else {
            const n = Number(val);
            if (isNaN(n) || n <= 0) {
                delete userBadges[k];
            } else {
                userBadges[k] = Math.floor(n);
            }
        }
    });
}

function getSuggestedBadgePrice(rarity) {
    if (rarity === 'UR') return 12000;
    if (rarity === 'SSR') return 5000;
    if (rarity === 'SR') return 600;
    if (rarity === 'S') return 250;
    return 100;
}

window.openBadgeMarketModal = async function (tab = 'buy') {
    _badgeMarketTab = tab || 'buy';
    let modal = document.getElementById('badgeMarketModal');
    if (modal) modal.remove();

    modal = document.createElement('div');
    modal.id = 'badgeMarketModal';
    modal.className = 'custom-modal-overlay';
    modal.style.zIndex = '10030';
    modal.innerHTML = `
        <div class="custom-modal-box" style="max-width:740px; width:95%; max-height:88vh; display:flex; flex-direction:column; border-color:#c084fc;">
            <div class="custom-modal-title" style="color:#c084fc; font-size:13px;">${pxIcon('cards', 16)} BADGE MARKETPLACE</div>
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; margin-bottom:8px; padding:6px 10px; background:#090d1a; border:1px solid #334155; border-radius:4px;">
                <span style="color:#cbd5e1;">Cards Kamu:</span>
                <b id="bmUserCards" style="color:#ffd700;">${pxIcon('cards', 13)} ${userCards || 0}</b>
            </div>
            <div style="display:flex; gap:6px; margin-bottom:8px;">
                <button id="bmTabBuy" class="btn-retro" style="flex:1; margin:0; padding:7px; font-size:9px;" onclick="switchBadgeMarketTab('buy')">BELI BADGE</button>
                <button id="bmTabSell" class="btn-retro" style="flex:1; margin:0; padding:7px; font-size:9px;" onclick="switchBadgeMarketTab('sell')">JUAL BADGE</button>
            </div>
            <div id="bmFilterRow" style="display:flex; gap:4px; margin-bottom:8px; justify-content:center; flex-wrap:wrap;">
                ${['ALL', 'UR', 'SSR', 'SR', 'S', 'R'].map(r => `<button class="bm-rf-btn btn-retro" data-r="${r}" style="font-size:8px; padding:4px 7px; margin:0;" onclick="setBadgeMarketFilter('${r}')">${r}</button>`).join('')}
            </div>
            <div id="bmContentArea" style="flex:1; overflow-y:auto; max-height:54vh; border:1px solid #222; background:#050505; padding:10px; border-radius:4px;">
                <div style="color:#888; text-align:center; padding:20px; font-size:10px;">Memuat market...</div>
            </div>
            <button class="btn-retro danger" style="margin-top:10px; width:100%; margin-left:0; margin-right:0; padding:9px;" onclick="document.getElementById('badgeMarketModal').remove();">
                TUTUP
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    if (currentUser) {
        try {
            const uSnap = await getDocFromServer(doc(db, "users", currentUser.uid));
            if (uSnap.exists()) {
                const uData = uSnap.data();
                userBadges = { ...(uData.badges || {}) };
                equippedBadges = Array.isArray(uData.equippedBadges) ? [...uData.equippedBadges] : [];
                if (uData.cards !== undefined) userCards = Number(uData.cards) || 0;
            }
        } catch (e) { /* fallback to current in-memory state if offline */ }
    }
    sanitizeUserBadgesMap();
    await refreshBadgeMarketContent();
};

window.switchBadgeMarketTab = async function (tab) {
    _badgeMarketTab = tab || 'buy';
    await refreshBadgeMarketContent();
};

window.setBadgeMarketFilter = async function (rarity) {
    _badgeMarketRarityFilter = rarity || 'ALL';
    await refreshBadgeMarketContent();
};

window.adjustBadgeMarketQty = function (prefix, id, delta, maxVal) {
    const inp = document.getElementById(`${prefix}Qty_${id}`);
    if (!inp) return;
    const cur = parseInt(inp.value, 10) || 1;
    const next = Math.max(1, Math.min(maxVal, cur + delta));
    inp.value = next;
    updateBadgeMarketTotal(prefix, id);
};

window.setBadgeMarketMaxQty = function (prefix, id, maxVal) {
    const inp = document.getElementById(`${prefix}Qty_${id}`);
    if (!inp) return;
    inp.value = Math.max(1, maxVal);
    updateBadgeMarketTotal(prefix, id);
};

window.updateBadgeMarketTotal = function (prefix, id, unitPriceOverride) {
    const qtyEl = document.getElementById(`${prefix}Qty_${id}`);
    const totalEl = document.getElementById(`${prefix}Total_${id}`);
    if (!qtyEl || !totalEl) return;
    const maxVal = parseInt(qtyEl.max, 10) || 1;
    let qty = parseInt(qtyEl.value, 10);
    if (isNaN(qty) || qty < 1) qty = 1;
    if (qty > maxVal) {
        qty = maxVal;
        qtyEl.value = qty;
    }
    let unitPrice = unitPriceOverride;
    if (unitPrice === undefined) {
        const priceEl = document.getElementById(`sellPrice_${id}`);
        unitPrice = priceEl ? (parseInt(priceEl.value, 10) || 0) : (parseInt(totalEl.dataset.unitPrice, 10) || 0);
    }
    totalEl.textContent = `Total: ${qty * Math.max(0, unitPrice)} Cards`;
};

async function refreshBadgeMarketContent() {
    const cEl = document.getElementById('bmUserCards');
    if (cEl) cEl.innerHTML = `${pxIcon('cards', 13)} ${userCards || 0}`;

    const buyTab = document.getElementById('bmTabBuy');
    const sellTab = document.getElementById('bmTabSell');
    const filterRow = document.getElementById('bmFilterRow');
    if (buyTab) {
        buyTab.style.borderColor = _badgeMarketTab === 'buy' ? '#00ffaa' : '#334155';
        buyTab.style.color = _badgeMarketTab === 'buy' ? '#00ffaa' : '#94a3b8';
    }
    if (sellTab) {
        sellTab.style.borderColor = _badgeMarketTab === 'sell' ? '#c084fc' : '#334155';
        sellTab.style.color = _badgeMarketTab === 'sell' ? '#c084fc' : '#94a3b8';
    }
    if (filterRow) filterRow.style.display = 'flex';

    document.querySelectorAll('.bm-rf-btn').forEach(btn => {
        const active = btn.dataset.r === _badgeMarketRarityFilter;
        btn.style.borderColor = active ? '#ffd700' : '#334155';
        btn.style.color = active ? '#ffd700' : '#94a3b8';
    });

    const area = document.getElementById('bmContentArea');
    if (!area) return;

    const gridWrapStart = `<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(156px, 1fr)); gap:10px;">`;
    const gridWrapEnd = `</div>`;

    if (_badgeMarketTab === 'sell') {
        sanitizeUserBadgesMap();
        let ownedList = BADGE_CONFIG.filter(b => getOwnedBadgeCount(b.id) > 0);
        if (_badgeMarketRarityFilter !== 'ALL') {
            ownedList = ownedList.filter(b => b.rarity === _badgeMarketRarityFilter);
        }
        if (ownedList.length === 0) {
            area.innerHTML = `<div style="color:#888; text-align:center; padding:24px; font-size:10px;">Kamu belum punya badge untuk dijual di kategori ini.</div>`;
            return;
        }
        area.innerHTML = gridWrapStart + ownedList.map(b => {
            const color = b.rarity === 'UR' ? '#ff0055' : (b.rarity === 'SSR' ? '#ffd700' : (b.rarity === 'SR' ? '#c084fc' : (b.rarity === 'S' ? '#00ffaa' : '#94a3b8')));
            const auraCls = (b.rarity === 'UR' || b.rarity === 'SSR' || b.rarity === 'SR') ? `badge-aura-${b.rarity}` : '';
            const defPrice = getSuggestedBadgePrice(b.rarity);
            const ownedCount = getOwnedBadgeCount(b.id);
            return `
                <div style="display:flex; flex-direction:column; align-items:center; justify-content:space-between; gap:6px; padding:10px 8px; background:#0f172a; border:1px solid ${color}; border-radius:6px; text-align:center; position:relative;">
                    <div style="position:absolute; top:5px; left:6px; font-size:8px; font-weight:bold; color:${color}; background:#020617; padding:2px 5px; border:1px solid ${color}; border-radius:3px;">${b.rarity}</div>
                    <div style="position:absolute; top:5px; right:6px; font-size:8px; color:#e2e8f0; background:#1e293b; padding:2px 5px; border-radius:3px;">x${ownedCount}</div>
                    <img src="${b.img}" class="${auraCls}" style="width:52px; height:52px; object-fit:contain; margin-top:14px;">
                    <div style="font-size:10px; font-weight:bold; color:#fff; line-height:1.2; min-height:24px; display:flex; align-items:center; justify-content:center;">${b.name}</div>
                    <div style="width:100%; display:flex; flex-direction:column; gap:5px; background:#020617; padding:6px; border-radius:4px; border:1px solid #1e293b;">
                        <div style="font-size:8px; color:#94a3b8; display:flex; justify-content:space-between; align-items:center;">
                            <span>Qty Jual</span>
                            <button type="button" onclick="setBadgeMarketMaxQty('sell', ${b.id}, ${ownedCount})" style="background:#1e293b; color:#00ffaa; border:1px solid #00ffaa; border-radius:3px; font-size:7px; padding:1px 5px; cursor:pointer;">MAX</button>
                        </div>
                        <div style="display:flex; align-items:center; gap:3px;">
                            <button type="button" onclick="adjustBadgeMarketQty('sell', ${b.id}, -1, ${ownedCount})" style="width:22px; height:22px; background:#1e293b; color:#fff; border:1px solid #475569; border-radius:3px; font-size:10px; cursor:pointer;">-</button>
                            <input id="sellQty_${b.id}" type="number" min="1" max="${ownedCount}" value="1" oninput="updateBadgeMarketTotal('sell', ${b.id})" style="flex:1; min-width:0; height:22px; background:#000; border:1px solid #c084fc; color:#fff; font-size:9px; text-align:center; border-radius:3px;">
                            <button type="button" onclick="adjustBadgeMarketQty('sell', ${b.id}, 1, ${ownedCount})" style="width:22px; height:22px; background:#1e293b; color:#fff; border:1px solid #475569; border-radius:3px; font-size:10px; cursor:pointer;">+</button>
                        </div>
                        <div style="font-size:8px; color:#94a3b8; text-align:left;">Harga / pcs (Cards)</div>
                        <input id="sellPrice_${b.id}" type="number" min="10" max="999999" value="${defPrice}" oninput="updateBadgeMarketTotal('sell', ${b.id})" style="width:100%; box-sizing:border-box; height:22px; background:#000; border:1px solid #ffd700; color:#ffd700; padding:2px 4px; font-size:9px; text-align:center; border-radius:3px;">
                        <div id="sellTotal_${b.id}" data-unit-price="${defPrice}" style="font-size:8px; color:#ffd700; font-weight:bold;">Total: ${defPrice} Cards</div>
                    </div>
                    <button class="btn-retro" style="width:100%; margin:0; padding:6px 4px; font-size:9px; border-color:#c084fc; color:#c084fc;" onclick="sellBadgeOnMarket(${b.id})">JUAL</button>
                </div>
            `;
        }).join('') + gridWrapEnd;
        return;
    }

    // BUY TAB
    area.innerHTML = `<div style="color:#888; text-align:center; padding:20px; font-size:10px;">Mengambil daftar badge...</div>`;
    try {
        const q = query(collection(db, "badge_market"), where("status", "==", "active"));
        const snap = await getDocs(q);
        let items = [];
        snap.forEach(d => items.push({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        if (_badgeMarketRarityFilter !== 'ALL') {
            items = items.filter(x => x.rarity === _badgeMarketRarityFilter);
        }
        if (items.length === 0) {
            area.innerHTML = `<div style="color:#888; text-align:center; padding:24px; font-size:10px;">Belum ada badge dijual di kategori ini.</div>`;
            return;
        }
        area.innerHTML = gridWrapStart + items.map(item => {
            const color = item.rarity === 'UR' ? '#ff0055' : (item.rarity === 'SSR' ? '#ffd700' : (item.rarity === 'SR' ? '#c084fc' : (item.rarity === 'S' ? '#00ffaa' : '#94a3b8')));
            const auraCls = (item.rarity === 'UR' || item.rarity === 'SSR' || item.rarity === 'SR') ? `badge-aura-${item.rarity}` : '';
            const isMine = currentUser && item.sellerUid === currentUser.uid;
            const availQty = Math.max(1, Number(item.qty || 1));
            const unitPrice = Number(item.price) || 0;

            const qtyControlHtml = (!isMine && availQty > 1) ? `
                <div style="width:100%; display:flex; flex-direction:column; gap:4px; background:#020617; padding:5px; border-radius:4px; border:1px solid #1e293b;">
                    <div style="display:flex; align-items:center; gap:3px;">
                        <button type="button" onclick="adjustBadgeMarketQty('buy', '${item.id}', -1, ${availQty})" style="width:20px; height:20px; background:#1e293b; color:#fff; border:1px solid #475569; border-radius:3px; font-size:9px; cursor:pointer;">-</button>
                        <input id="buyQty_${item.id}" type="number" min="1" max="${availQty}" value="1" oninput="updateBadgeMarketTotal('buy', '${item.id}', ${unitPrice})" style="flex:1; min-width:0; height:20px; background:#000; border:1px solid #00ffaa; color:#fff; font-size:9px; text-align:center; border-radius:3px;">
                        <button type="button" onclick="adjustBadgeMarketQty('buy', '${item.id}', 1, ${availQty})" style="width:20px; height:20px; background:#1e293b; color:#fff; border:1px solid #475569; border-radius:3px; font-size:9px; cursor:pointer;">+</button>
                    </div>
                    <div id="buyTotal_${item.id}" data-unit-price="${unitPrice}" style="font-size:8px; color:#ffd700; font-weight:bold;">Total: ${unitPrice} Cards</div>
                </div>
            ` : '';

            const actionBtn = isMine
                ? `<button class="btn-retro danger" style="width:100%; margin:0; padding:6px 4px; font-size:8px;" onclick="cancelBadgeMarketListing('${item.id}')">BATALKAN</button>`
                : `<button class="btn-retro" style="width:100%; margin:0; padding:6px 4px; font-size:8px; border-color:#00ffaa; color:#00ffaa;" onclick="buyBadgeFromMarket('${item.id}')">BELI</button>`;
            return `
                <div style="display:flex; flex-direction:column; align-items:center; justify-content:space-between; gap:6px; padding:10px 8px; background:#0f172a; border:1px solid ${color}; border-radius:6px; text-align:center; position:relative;">
                    <div style="position:absolute; top:5px; left:6px; font-size:8px; font-weight:bold; color:${color}; background:#020617; padding:2px 5px; border:1px solid ${color}; border-radius:3px;">${item.rarity}</div>
                    <div style="position:absolute; top:5px; right:6px; font-size:8px; color:#e2e8f0; background:#1e293b; padding:2px 5px; border-radius:3px;">Stok: x${availQty}</div>
                    <img src="${item.img}" class="${auraCls}" style="width:52px; height:52px; object-fit:contain; margin-top:14px;">
                    <div style="font-size:10px; font-weight:bold; color:#fff; line-height:1.2; min-height:24px; display:flex; align-items:center; justify-content:center;">${item.name}</div>
                    <div style="font-size:8px; color:#94a3b8; width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Penjual: ${item.sellerName || 'Player'}</div>
                    <div style="font-size:9px; color:#ffd700; font-weight:bold;">${pxIcon('cards', 11)} ${unitPrice} / pcs</div>
                    ${qtyControlHtml}
                    ${actionBtn}
                </div>
            `;
        }).join('') + gridWrapEnd;
    } catch (e) {
        area.innerHTML = `<div style="color:#ff4444; text-align:center; padding:16px; font-size:10px;">Gagal memuat market: ${e.message}</div>`;
    }
}

window.sellBadgeOnMarket = async function (badgeId) {
    if (_badgeMarketBusy) return;
    if (!currentUser) return window.showAlert("INFO", "Silakan login terlebih dahulu.");
    sanitizeUserBadgesMap();
    const owned = getOwnedBadgeCount(badgeId);
    if (owned <= 0) return window.showAlert("INFO", "Badge tidak tersedia.");
    const badge = BADGE_CONFIG.find(b => b.id === badgeId);
    if (!badge) return;

    const qtyIn = document.getElementById(`sellQty_${badgeId}`);
    const sellQty = qtyIn ? parseInt(qtyIn.value, 10) : 1;
    if (isNaN(sellQty) || sellQty < 1 || sellQty > owned) {
        return window.showAlert("ERROR", `Jumlah jual harus antara 1 sampai ${owned}.`);
    }

    const priceIn = document.getElementById(`sellPrice_${badgeId}`);
    const price = parseInt(priceIn ? priceIn.value : getSuggestedBadgePrice(badge.rarity), 10);
    if (isNaN(price) || price < 10) return window.showAlert("ERROR", "Harga minimal 10 Cards per pcs.");

    _badgeMarketBusy = true;
    const prevBadges = { ...userBadges };
    const prevEquipped = [...equippedBadges];
    try {
        const rem = owned - sellQty;
        if (rem <= 0) {
            delete userBadges[badgeId];
            equippedBadges = equippedBadges.filter(id => id !== badgeId);
        } else {
            userBadges[badgeId] = rem;
        }
        sanitizeUserBadgesMap();

        // Gunakan updateDoc agar map `badges` di Firestore terganti penuh (key yang dihapus benar-benar hilang)
        await updateDoc(doc(db, "users", currentUser.uid), {
            badges: userBadges,
            equippedBadges: equippedBadges
        });

        try {
            await addDoc(collection(db, "badge_market"), {
                badgeId: badge.id,
                name: badge.name,
                rarity: badge.rarity,
                img: badge.img,
                price,
                qty: sellQty,
                sellerUid: currentUser.uid,
                sellerName: currentUser.displayName || 'Player',
                status: 'active',
                createdAt: Date.now()
            });
        } catch (addErr) {
            userBadges = prevBadges;
            equippedBadges = prevEquipped;
            await updateDoc(doc(db, "users", currentUser.uid), {
                badges: userBadges,
                equippedBadges: equippedBadges
            }).catch(() => { });
            throw addErr;
        }

        renderMainMenuBadges();
        if (typeof window.playSound === 'function') window.playSound('powerup');
        window.showAlert("DIJUAL", `<b>${badge.name} [${badge.rarity}] x${sellQty}</b> dipasang di Market seharga <b>${price} Cards/pcs</b> (Total: <b>${price * sellQty} Cards</b>)!<br>Badge telah dihapus dari koleksimu dan hanya kembali jika dibatalkan atau summon ulang.`);
        await refreshBadgeMarketContent();
    } catch (e) {
        window.showAlert("ERROR", "Gagal menjual badge: " + e.message);
    } finally {
        _badgeMarketBusy = false;
    }
};

window.buyBadgeFromMarket = async function (listingId) {
    if (_badgeMarketBusy) return;
    if (!currentUser) return window.showAlert("INFO", "Silakan login terlebih dahulu.");
    const qtyIn = document.getElementById(`buyQty_${listingId}`);
    const requestedQty = qtyIn ? parseInt(qtyIn.value, 10) : 1;
    if (isNaN(requestedQty) || requestedQty < 1) {
        return window.showAlert("ERROR", "Jumlah beli minimal 1.");
    }

    _badgeMarketBusy = true;
    try {
        const listingRef = doc(db, "badge_market", listingId);
        let boughtData = null;
        let boughtQty = requestedQty;
        let totalCost = 0;

        await runTransaction(db, async (tx) => {
            const snap = await tx.get(listingRef);
            if (!snap.exists()) throw new Error("Listing tidak ditemukan.");
            const data = snap.data();
            if (data.status !== 'active') throw new Error("Badge ini sudah terjual.");
            if (data.sellerUid === currentUser.uid) throw new Error("Tidak bisa membeli badge milik sendiri.");

            const availQty = Math.max(1, Number(data.qty || 1));
            if (boughtQty > availQty) throw new Error(`Stok hanya tersisa x${availQty}.`);

            totalCost = boughtQty * Number(data.price);
            if ((Number(userCards) || 0) < totalCost) throw new Error(`Cards kamu tidak cukup! Butuh ${totalCost} Cards.`);

            const remQty = availQty - boughtQty;
            if (remQty <= 0) {
                tx.update(listingRef, { status: 'sold', qty: 0, buyerUid: currentUser.uid, soldAt: Date.now() });
            } else {
                tx.update(listingRef, { qty: remQty });
            }
            boughtData = data;
        });

        if (!boughtData) return;
        sanitizeUserBadgesMap();
        userCards = (Number(userCards) || 0) - totalCost;
        userBadges[boughtData.badgeId] = getOwnedBadgeCount(boughtData.badgeId) + boughtQty;

        await updateDoc(doc(db, "users", currentUser.uid), {
            cards: userCards,
            badges: userBadges
        });

        // Kirim hasil penjualan (Cards) ke Inbox penjual untuk di-claim!
        await addDoc(collection(db, "users", boughtData.sellerUid, "inbox"), {
            type: 'market_sale',
            title: `Badge Terjual: ${boughtData.name} x${boughtQty}`,
            body: `Selamat! Badge <b>${boughtData.name} [${boughtData.rarity}] x${boughtQty}</b> dibeli oleh <b>${currentUser.displayName || 'Player'}</b>. Claim hasil penjualan <b>${totalCost} Cards</b> kamu di bawah!`,
            tickets: 0,
            cards: totalCost,
            claimed: false,
            read: false,
            createdAt: Date.now()
        });

        const cEl = document.getElementById('userCards');
        if (cEl) cEl.innerText = userCards;
        if (typeof window.playSound === 'function') window.playSound('powerup');
        window.showAlert("PEMBELIAN BERHASIL", `Berhasil membeli <b>${boughtData.name} [${boughtData.rarity}] x${boughtQty}</b> seharga <b>${totalCost} Cards</b>!`);
        await refreshBadgeMarketContent();
    } catch (e) {
        window.showAlert("GAGAL MEMBELI", e.message);
        await refreshBadgeMarketContent();
    } finally {
        _badgeMarketBusy = false;
    }
};

window.cancelBadgeMarketListing = async function (listingId) {
    if (_badgeMarketBusy) return;
    if (!currentUser) return;
    _badgeMarketBusy = true;
    try {
        const listingRef = doc(db, "badge_market", listingId);
        let cancelled = null;
        let returnQty = 1;
        await runTransaction(db, async (tx) => {
            const snap = await tx.get(listingRef);
            if (!snap.exists()) throw new Error("Listing tidak ditemukan.");
            const data = snap.data();
            if (data.status !== 'active' || data.sellerUid !== currentUser.uid) throw new Error("Tidak dapat membatalkan listing ini.");
            returnQty = Math.max(1, Number(data.qty || 1));
            tx.update(listingRef, { status: 'cancelled', cancelledAt: Date.now() });
            cancelled = data;
        });
        if (cancelled) {
            sanitizeUserBadgesMap();
            userBadges[cancelled.badgeId] = getOwnedBadgeCount(cancelled.badgeId) + returnQty;
            await updateDoc(doc(db, "users", currentUser.uid), { badges: userBadges });
            renderMainMenuBadges();
            window.showAlert("DIBATALKAN", `Badge <b>${cancelled.name} x${returnQty}</b> dikembalikan ke koleksimu.`);
            await refreshBadgeMarketContent();
        }
    } catch (e) {
        window.showAlert("ERROR", e.message);
    } finally {
        _badgeMarketBusy = false;
    }
};