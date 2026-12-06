// --- PATCH INSTALLATION CHECK: Prevent re-running patches on login ---
(function () {
    const PATCH_VERSION = '1.0.0';
    const PATCH_INSTALLED_KEY = 'ordal_patch_installed_' + PATCH_VERSION;

    // Check if this patch version has already been installed
    const patchAlreadyInstalled = localStorage.getItem(PATCH_INSTALLED_KEY) === 'true';

    if (patchAlreadyInstalled) {
        console.log('[PATCH] Version ' + PATCH_VERSION + ' already installed, skipping patch initialization');
    } else {
        // Mark this patch version as installed
        try {
            localStorage.setItem(PATCH_INSTALLED_KEY, 'true');
        } catch (e) {
            console.warn('[PATCH] Unable to mark patch as installed in localStorage:', e);
        }
        // Additional patch initialization code can be added here
    }

    // Store patch installation status globally for other scripts
    window.ordal_patch_installed = patchAlreadyInstalled;
    window.ordal_patch_version = PATCH_VERSION;
})();

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
if (typeof window.applyAntiAliasing === 'function') {
    window.applyAntiAliasing();
} else {
    const aa = localStorage.getItem('ordal_aa') || 'on';
    ctx.imageSmoothingEnabled = (aa !== 'off');
    ctx.imageSmoothingQuality = (aa !== 'off') ? 'high' : 'low';
    canvas.style.imageRendering = (aa !== 'off') ? 'auto' : 'pixelated';
}
if (typeof window.changeAntiAliasing === 'function') {
    window.changeAntiAliasing(false, localStorage.getItem('ordal_aa') || 'on');
}
if (typeof window.changeDifficulty === 'function') {
    window.changeDifficulty(false, localStorage.getItem('ordal_diff') || 'easy');
}
if (typeof window.changeVisualPolish === 'function') {
    window.changeVisualPolish(false, localStorage.getItem('ordal_polish') || 'on');
}
if (typeof window.changeViewMode3D === 'function') {
    window.changeViewMode3D(false, localStorage.getItem('ordal_3d') || '2d');
}
// Only initialize VFX engine if patch is enabled (default: false to defer loading)
// Initialize VFX engine & Ray Tracing & Arena Texture
if (typeof window.changeVfxEngine === 'function') {
    window.changeVfxEngine(false, localStorage.getItem('ordal_vfx') || 'both');
} else {
    window.vfxEngine = localStorage.getItem('ordal_vfx') || 'both';
}
window.rayTracingEnabled = (localStorage.getItem('ordal_raytracing') !== 'off');
window.changeRayTracing = function (save, val) {
    window.rayTracingEnabled = (val !== 'off');
    if (save) {
        try { localStorage.setItem('ordal_raytracing', window.rayTracingEnabled ? 'on' : 'off'); } catch (e) { }
    }
    const sel = document.getElementById('rayTracingSelect');
    if (sel) sel.value = window.rayTracingEnabled ? 'on' : 'off';
};
window.arenaTexture = localStorage.getItem('ordal_arena_texture') || 'off';
window.changeArenaTexture = function (save, val) {
    window.arenaTexture = (val === 'on') ? 'on' : 'off';
    if (save) {
        try { localStorage.setItem('ordal_arena_texture', window.arenaTexture); } catch (e) { }
    }
    const sel = document.getElementById('arenaTextureSelect');
    if (sel) sel.value = window.arenaTexture;
};
window.changeArenaTexture(false, window.arenaTexture);

// --- REALISTIC WAR ARENA PROCEDURAL TEXTURES (RANDOM BIOME PER LEVEL) ---
const WAR_ARENA_BIOMES = [
    { id: 'pantai', name: 'PANTAI D-DAY', floorBg: '#c8b07a', floorAlt: '#b0965d', floorDetail: '#38bdf8', wallBg: '#6b705c', wallPlate: '#8b9079', wallAccent: '#d97706' },
    { id: 'hutan', name: 'HUTAN RIMBA', floorBg: '#2b3d22', floorAlt: '#1e2c18', floorDetail: '#4d7c0f', wallBg: '#3f2e21', wallPlate: '#4a5d23', wallAccent: '#65a30d' },
    { id: 'gurun', name: 'GURUN PASIR', floorBg: '#b8945a', floorAlt: '#9c7840', floorDetail: '#d9a05b', wallBg: '#8c6d46', wallPlate: '#a68559', wallAccent: '#f59e0b' },
    { id: 'kota', name: 'KOTA HANCUR', floorBg: '#252629', floorAlt: '#1d1e21', floorDetail: '#4b5563', wallBg: '#3b3d38', wallPlate: '#4a4d45', wallAccent: '#eab308' },
    { id: 'salju', name: 'MEDAN SALJU', floorBg: '#cbd5e1', floorAlt: '#94a3b8', floorDetail: '#e0f2fe', wallBg: '#475569', wallPlate: '#64748b', wallAccent: '#38bdf8' },
    { id: 'vulkanik', name: 'ZONA VULKANIK', floorBg: '#1c1917', floorAlt: '#292524', floorDetail: '#ea580c', wallBg: '#27201e', wallPlate: '#44261e', wallAccent: '#ef4444' }
];
window.currentWarBiome = WAR_ARENA_BIOMES[3]; // default kota
let _warFloorCanvas = null;
let _warWallCanvas = null;
let _warTextureBiomeId = '';

function pickRandomWarBiome() {
    const prevId = window.currentWarBiome ? window.currentWarBiome.id : '';
    const pool = WAR_ARENA_BIOMES.filter(b => b.id !== prevId);
    window.currentWarBiome = pool[Math.floor(Math.random() * pool.length)] || WAR_ARENA_BIOMES[0];
    _warTextureBiomeId = '';
    ensureWarTextures();
}

function ensureWarTextures() {
    const b = window.currentWarBiome || WAR_ARENA_BIOMES[0];
    if (_warFloorCanvas && _warWallCanvas && _warTextureBiomeId === b.id) return;
    _warTextureBiomeId = b.id;

    _warFloorCanvas = document.createElement('canvas');
    _warFloorCanvas.width = 30;
    _warFloorCanvas.height = 30;
    const fctx = _warFloorCanvas.getContext('2d');
    fctx.fillStyle = b.floorBg;
    fctx.fillRect(0, 0, 30, 30);
    fctx.fillStyle = b.floorAlt;
    fctx.fillRect(2, 4, 8, 6);
    fctx.fillRect(16, 15, 10, 9);
    fctx.fillStyle = b.floorDetail;
    fctx.globalAlpha = b.id === 'pantai' ? 0.35 : 0.45;
    fctx.fillRect(12, 3, 7, 4);
    fctx.fillRect(4, 20, 8, 4);
    fctx.globalAlpha = 1.0;
    const specks = [[3, 2], [9, 8], [14, 12], [22, 5], [26, 18], [7, 24], [19, 26], [25, 25], [11, 17]];
    specks.forEach(([sx, sy], idx) => {
        fctx.fillStyle = idx % 2 === 0 ? b.floorAlt : b.floorDetail;
        fctx.fillRect(sx, sy, 2, 2);
    });
    fctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    fctx.lineWidth = 1;
    fctx.beginPath();
    fctx.moveTo(4, 12);
    fctx.lineTo(11, 15);
    fctx.lineTo(15, 22);
    fctx.stroke();
    fctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    fctx.strokeRect(0.5, 0.5, 29, 29);

    _warWallCanvas = document.createElement('canvas');
    _warWallCanvas.width = 30;
    _warWallCanvas.height = 30;
    const wctx = _warWallCanvas.getContext('2d');
    wctx.fillStyle = b.wallBg;
    wctx.fillRect(0, 0, 30, 30);

    if (b.id === 'pantai') {
        // Bunker beton pantai + penghalang kayu / kawat duri
        wctx.fillStyle = b.wallPlate;
        wctx.fillRect(2, 2, 26, 14);
        wctx.fillStyle = '#5c4033';
        wctx.fillRect(4, 18, 22, 4);
        wctx.fillRect(6, 22, 4, 6);
        wctx.fillRect(20, 22, 4, 6);
        wctx.strokeStyle = '#94a3b8';
        wctx.lineWidth = 1;
        wctx.beginPath(); wctx.moveTo(2, 16); wctx.lineTo(28, 12); wctx.stroke();
    } else if (b.id === 'hutan') {
        // Barikade kayu hutan + lumut hijau
        wctx.fillStyle = '#4a3525';
        wctx.fillRect(2, 2, 26, 7);
        wctx.fillRect(2, 11, 26, 7);
        wctx.fillRect(2, 20, 26, 8);
        wctx.fillStyle = '#4d7c0f';
        wctx.fillRect(4, 1, 9, 4);
        wctx.fillRect(16, 10, 10, 4);
        wctx.fillRect(6, 19, 8, 4);
    } else if (b.id === 'gurun') {
        // Tumpukan karung pasir gurun
        wctx.fillStyle = b.wallPlate;
        for (let row = 0; row < 3; row++) {
            const y0 = 2 + row * 9;
            const offset = (row % 2) * 5;
            wctx.fillRect(2 + offset, y0, 11, 7);
            wctx.fillRect(15 + (offset ? -13 : 0), y0, 11, 7);
        }
        wctx.fillStyle = 'rgba(0,0,0,0.22)';
        wctx.fillRect(0, 10, 30, 1);
        wctx.fillRect(0, 19, 30, 1);
    } else if (b.id === 'salju') {
        // Bunker baja beku + lapisan salju & es di atas
        wctx.fillStyle = b.wallPlate;
        wctx.fillRect(2, 6, 26, 22);
        wctx.fillStyle = '#e0f2fe';
        wctx.fillRect(1, 1, 28, 6);
        wctx.fillStyle = '#bae6fd';
        wctx.fillRect(5, 7, 3, 4);
        wctx.fillRect(14, 7, 3, 5);
        wctx.fillRect(22, 7, 3, 3);
    } else if (b.id === 'vulkanik') {
        // Benteng obsidian + retakan lava menyala
        wctx.fillStyle = b.wallPlate;
        wctx.fillRect(2, 2, 12, 12);
        wctx.fillRect(16, 2, 12, 12);
        wctx.fillRect(2, 16, 26, 12);
        wctx.strokeStyle = '#f97316';
        wctx.lineWidth = 1.5;
        wctx.beginPath();
        wctx.moveTo(4, 14); wctx.lineTo(15, 16); wctx.lineTo(25, 11);
        wctx.stroke();
    } else {
        // Kota hancur: plat beton & bata + garis bahaya
        wctx.fillStyle = b.wallPlate;
        wctx.fillRect(2, 2, 12, 8);
        wctx.fillRect(16, 2, 12, 8);
        wctx.fillRect(2, 12, 26, 7);
        wctx.fillRect(2, 21, 12, 7);
        wctx.fillRect(16, 21, 12, 7);
        wctx.fillStyle = b.wallAccent;
        wctx.globalAlpha = 0.55;
        wctx.fillRect(0, 19, 30, 2);
        wctx.globalAlpha = 1.0;
    }
    wctx.strokeStyle = 'rgba(0,0,0,0.65)';
    wctx.strokeRect(0.5, 0.5, 29, 29);
}

// --- PIXIJS + THREE.JS VFX ENGINE ---
const _vfxState = {
    threeInit: false,
    threeRenderer: null,
    threeScene: null,
    threeCamera: null,
    threeAmbientPts: null,
    threeAmbientPts2: null,
    threeObjs: [],
    pixiInit: false,
    pixiApp: null,
    pixiTex: null,
    pixiSprites: [],
    pixiRings: [],
    canvasRings: [],
    canvasParticles: [],
    canvasShards: [],
    canvasPillars: []
};

function parseVfxColor(hex) {
    if (typeof hex === 'number') return hex;
    if (typeof hex === 'string' && hex.startsWith('#')) {
        const n = parseInt(hex.slice(1), 16);
        return isNaN(n) ? 0x00f3ff : n;
    }
    return 0x00f3ff;
}

window.initVfxEngines = function () {
    // Samakan 100% efek VFX antara PC dan Mobile melalui Unified Canvas VFX Layer
    const threeCanvas = document.getElementById('vfxThreeCanvas');
    const pixiCanvas = document.getElementById('vfxPixiCanvas');
    if (threeCanvas) threeCanvas.style.display = 'none';
    if (pixiCanvas) pixiCanvas.style.display = 'none';
};

window.triggerVfxEffect = function (kind, gx, gy, hexColor = '#00f3ff') {
    const mode = window.vfxEngine || 'both';
    if (mode === 'off') return;
    try {
        if (!_vfxState.threeInit && !_vfxState.pixiInit) window.initVfxEngines();
    } catch (e) { }

    const colNum = parseVfxColor(hexColor);
    const px = gx * TILE + TILE / 2;
    const py = gy * TILE + TILE / 2;
    const wx = ((px / 360) - 0.5) * 7.2;
    const wy = -((py / 360) - 0.5) * 7.2;

    // 0. Unified 2D Canvas VFX Layer (identik & pekat di mobile & desktop)
    const cCountTable = {
        death: 48, levelup: 56, skill: 38, key: 26, gun: 28,
        bullet_hit: 32, enemy_spawn: 34, obstacle_hit: 22, turret_fire: 22, saw_trail: 10, enemy_skill: 26, step: 5
    };
    const cCount = cCountTable[kind] || 12;
    for (let i = 0; i < cCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (kind === 'bullet_hit' || kind === 'gun') ? (2.0 + Math.random() * 4.4) : (1.1 + Math.random() * 3.2);
        _vfxState.canvasParticles.push({
            x: px, y: py,
            vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
            r: (kind === 'step') ? 1.8 : ((kind === 'gun' || kind === 'bullet_hit') ? (2.4 + Math.random() * 2.8) : (2.2 + Math.random() * 3.0)),
            color: hexColor || '#00f3ff',
            life: (kind === 'step') ? 14 : (24 + Math.floor(Math.random() * 16)),
            maxLife: (kind === 'step') ? 14 : 40
        });
    }
    if (['skill', 'death', 'key', 'levelup', 'gun', 'bullet_hit', 'turret_fire', 'enemy_spawn', 'enemy_skill', 'obstacle_hit'].includes(kind)) {
        _vfxState.canvasRings.push({
            x: px, y: py,
            r: 5,
            grow: (kind === 'bullet_hit' || kind === 'gun') ? 3.2 : 2.6,
            color: hexColor || '#00f3ff',
            life: 22,
            maxLife: 22
        });
        if (['death', 'levelup', 'skill', 'enemy_spawn', 'bullet_hit'].includes(kind)) {
            _vfxState.canvasRings.push({
                x: px, y: py,
                r: 10,
                grow: 1.9,
                color: '#ffffff',
                life: 26,
                maxLife: 26
            });
        }
    }
    if (['skill', 'death', 'levelup', 'key', 'gun', 'bullet_hit', 'enemy_spawn'].includes(kind)) {
        const sCount = (kind === 'death' || kind === 'levelup') ? 14 : 8;
        for (let i = 0; i < sCount; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.4 + Math.random() * 2.8;
            _vfxState.canvasShards.push({
                x: px, y: py,
                vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
                rot: Math.random() * Math.PI * 2,
                vRot: (Math.random() - 0.5) * 0.35,
                size: 3.5 + Math.random() * 3.5,
                color: hexColor || '#00f3ff',
                life: 28,
                maxLife: 28
            });
        }
    }
    if (['key', 'levelup', 'skill', 'enemy_spawn', 'death'].includes(kind)) {
        _vfxState.canvasPillars.push({
            x: px, y: py,
            w: (kind === 'levelup' || kind === 'death') ? 16 : 11,
            h: 56,
            color: hexColor || '#00f3ff',
            life: 24,
            maxLife: 24
        });
    }
    if (_vfxState.canvasParticles.length > 220) _vfxState.canvasParticles.splice(0, _vfxState.canvasParticles.length - 220);
    if (_vfxState.canvasRings.length > 28) _vfxState.canvasRings.splice(0, _vfxState.canvasRings.length - 28);
    if (_vfxState.canvasShards.length > 60) _vfxState.canvasShards.splice(0, _vfxState.canvasShards.length - 60);
    if (_vfxState.canvasPillars.length > 14) _vfxState.canvasPillars.splice(0, _vfxState.canvasPillars.length - 14);

    // 1. Three.js 3D VFX
    if ((mode === 'three' || mode === 'both') && _vfxState.threeInit && typeof window.THREE !== 'undefined') {
        const THREE = window.THREE;
        const scene = _vfxState.threeScene;

        // Ring torus - more rings for bigger events
        const ringKinds = ['skill', 'death', 'levelup', 'gun', 'bullet_hit', 'enemy_spawn', 'obstacle_hit', 'turret_fire'];
        if (ringKinds.includes(kind)) {
            const ringGeo = new THREE.TorusGeometry(0.32, 0.045, 8, 24);
            const ringMat = new THREE.MeshBasicMaterial({ color: colNum, transparent: true, opacity: 0.95 });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.position.set(wx, wy, 0.3);
            scene.add(ring);
            const grow = kind === 'levelup' ? 0.18 : (kind === 'bullet_hit' ? 0.14 : 0.08);
            _vfxState.threeObjs.push({ mesh: ring, kind: 'ring', life: kind === 'bullet_hit' ? 18 : 28, maxLife: kind === 'bullet_hit' ? 18 : 28, grow });
        }
        // Double ring for death/levelup
        if (kind === 'death' || kind === 'levelup' || kind === 'enemy_spawn') {
            const ring2Geo = new THREE.TorusGeometry(0.55, 0.03, 8, 24);
            const ring2Mat = new THREE.MeshBasicMaterial({ color: colNum, transparent: true, opacity: 0.6 });
            const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
            ring2.position.set(wx, wy, 0.2);
            ring2.rotation.x = 0.4;
            scene.add(ring2);
            _vfxState.threeObjs.push({ mesh: ring2, kind: 'ring', life: 36, maxLife: 36, grow: 0.11 });
        }

        // Pillar beam for key/levelup/skill/enemy_spawn
        if (['key', 'levelup', 'skill', 'enemy_spawn'].includes(kind)) {
            const pilGeo = new THREE.CylinderGeometry(0.08, 0.22, 1.8, 10, 1, true);
            const pilMat = new THREE.MeshBasicMaterial({ color: colNum, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
            const pil = new THREE.Mesh(pilGeo, pilMat);
            pil.position.set(wx, wy + 0.5, 0.2);
            scene.add(pil);
            _vfxState.threeObjs.push({ mesh: pil, kind: 'pillar', life: 26, maxLife: 26 });
        }

        // Shards - scaled per effect type
        const shardTable = {
            death: 20, levelup: 24, skill: 16, key: 12, gun: 12,
            bullet_hit: 14, enemy_spawn: 18, obstacle_hit: 10, turret_fire: 10, saw_trail: 5, enemy_skill: 12
        };
        const shardCount = shardTable[kind] || 0;
        for (let i = 0; i < shardCount; i++) {
            const geo = (i % 3 === 0) ? new THREE.OctahedronGeometry(0.13) : (i % 3 === 1 ? new THREE.TetrahedronGeometry(0.1) : new THREE.SphereGeometry(0.07, 4, 4));
            const mat = new THREE.MeshStandardMaterial({ color: colNum, emissive: colNum, emissiveIntensity: 0.9, transparent: true, opacity: 0.95 });
            const shard = new THREE.Mesh(geo, mat);
            shard.position.set(wx, wy, 0.25);
            const ang = Math.random() * Math.PI * 2;
            const spd = kind === 'bullet_hit' ? (0.07 + Math.random() * 0.14) : (0.04 + Math.random() * 0.11);
            scene.add(shard);
            _vfxState.threeObjs.push({
                mesh: shard, kind: 'shard',
                vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
                vz: (Math.random() - 0.2) * 0.09,
                life: kind === 'bullet_hit' ? 22 : 36,
                maxLife: kind === 'bullet_hit' ? 22 : 36
            });
        }

        // Spinning disk for obstacles
        if (kind === 'obstacle_hit' || kind === 'saw_trail') {
            const diskGeo = new THREE.CircleGeometry(0.28, 12);
            const diskMat = new THREE.MeshBasicMaterial({ color: colNum, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
            const disk = new THREE.Mesh(diskGeo, diskMat);
            disk.position.set(wx, wy, 0.1);
            scene.add(disk);
            _vfxState.threeObjs.push({ mesh: disk, kind: 'ring', life: 20, maxLife: 20, grow: 0.06 });
        }
    }

    // 2. PixiJS 2D GPU VFX
    if ((mode === 'pixi' || mode === 'both') && _vfxState.pixiInit && typeof window.PIXI !== 'undefined') {
        const PIXI = window.PIXI;
        const app = _vfxState.pixiApp;

        // Particle count per kind
        const pCountTable = {
            death: 32, levelup: 40, skill: 26, key: 16, gun: 14,
            bullet_hit: 20, enemy_spawn: 28, obstacle_hit: 14, turret_fire: 12, saw_trail: 6, step: 4
        };
        const pCount = pCountTable[kind] || 4;
        for (let i = 0; i < pCount; i++) {
            const sp = new PIXI.Sprite(_vfxState.pixiTex);
            sp.anchor.set(0.5);
            sp.x = px;
            sp.y = py;
            sp.tint = colNum;
            sp.blendMode = PIXI.BLEND_MODES ? PIXI.BLEND_MODES.ADD : 'add';
            const sc = kind === 'step' ? 0.18 : (kind === 'saw_trail' ? 0.2 : (0.22 + Math.random() * 0.5));
            sp.scale.set(sc);
            const ang = Math.random() * Math.PI * 2;
            const baseSpd = kind === 'step' ? 0.5 : (kind === 'bullet_hit' ? 2.8 : (kind === 'saw_trail' ? 1.2 : 1.6));
            const spd = baseSpd + Math.random() * (kind === 'bullet_hit' ? 3.5 : 2.8);
            const life = kind === 'step' ? 14 : (kind === 'saw_trail' ? 16 : (kind === 'bullet_hit' ? 22 : 32));
            app.stage.addChild(sp);
            _vfxState.pixiSprites.push({
                sp, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
                life, maxLife: life
            });
        }

        // Rings for important events
        const ringKinds2 = ['skill', 'death', 'key', 'levelup', 'bullet_hit', 'enemy_spawn', 'gun', 'turret_fire'];
        if (ringKinds2.includes(kind)) {
            const ring = new PIXI.Graphics();
            ring.x = px;
            ring.y = py;
            ring.blendMode = PIXI.BLEND_MODES ? PIXI.BLEND_MODES.ADD : 'add';
            app.stage.addChild(ring);
            const grow = kind === 'death' ? 3.8 : (kind === 'bullet_hit' ? 4.2 : (kind === 'levelup' ? 4.0 : (kind === 'enemy_spawn' ? 3.5 : 2.8)));
            const life = kind === 'bullet_hit' ? 16 : (kind === 'enemy_spawn' ? 28 : 22);
            _vfxState.pixiRings.push({ g: ring, color: colNum, r: 5, grow, life, maxLife: life });
        }
        // Second ring for big events
        if (kind === 'death' || kind === 'levelup' || kind === 'enemy_spawn') {
            const ring2 = new PIXI.Graphics();
            ring2.x = px;
            ring2.y = py;
            ring2.blendMode = PIXI.BLEND_MODES ? PIXI.BLEND_MODES.ADD : 'add';
            app.stage.addChild(ring2);
            _vfxState.pixiRings.push({ g: ring2, color: colNum, r: 12, grow: 2.2, life: 28, maxLife: 28 });
        }
    }
};

function renderVfxFrame() {
    const mode = window.vfxEngine || 'both';
    if (mode === 'off') return;

    // FIX (level 5+ VFX): Initialize if not already done, with proper error handling
    try {
        if (!_vfxState.threeInit && !_vfxState.pixiInit) window.initVfxEngines();
    } catch (e) {
        console.error('VFX initialization error:', e);
        return;
    }

    // Update Unified 2D Canvas VFX Layer (smooth 60fps tanpa shadowBlur berat)
    if (_vfxState.canvasParticles.length > 0 || _vfxState.canvasRings.length > 0 || _vfxState.canvasShards.length > 0 || _vfxState.canvasPillars.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = _vfxState.canvasPillars.length - 1; i >= 0; i--) {
            const pl = _vfxState.canvasPillars[i];
            pl.life--;
            const a = Math.max(0, pl.life / pl.maxLife);
            const curW = pl.w * (0.6 + (1 - a) * 0.7);
            ctx.globalAlpha = a * 0.55;
            ctx.fillStyle = pl.color;
            ctx.fillRect(pl.x - curW / 2, pl.y - pl.h, curW, pl.h + 8);
            if (pl.life <= 0) _vfxState.canvasPillars.splice(i, 1);
        }
        for (let i = _vfxState.canvasRings.length - 1; i >= 0; i--) {
            const cr = _vfxState.canvasRings[i];
            cr.life--;
            cr.r += cr.grow;
            const a = Math.max(0, cr.life / cr.maxLife);
            ctx.globalAlpha = a * 0.85;
            ctx.strokeStyle = cr.color;
            ctx.lineWidth = 3.0;
            ctx.beginPath();
            ctx.arc(cr.x, cr.y, cr.r, 0, Math.PI * 2);
            ctx.stroke();
            if (cr.life <= 0) _vfxState.canvasRings.splice(i, 1);
        }
        for (let i = _vfxState.canvasShards.length - 1; i >= 0; i--) {
            const sh = _vfxState.canvasShards[i];
            sh.life--;
            sh.x += sh.vx;
            sh.y += sh.vy;
            sh.vx *= 0.93;
            sh.vy *= 0.93;
            sh.rot += sh.vRot;
            const a = Math.max(0, sh.life / sh.maxLife);
            ctx.save();
            ctx.translate(sh.x, sh.y);
            ctx.rotate(sh.rot);
            ctx.globalAlpha = a;
            ctx.fillStyle = sh.color;
            ctx.beginPath();
            ctx.moveTo(0, -sh.size);
            ctx.lineTo(sh.size * 0.65, 0);
            ctx.lineTo(0, sh.size);
            ctx.lineTo(-sh.size * 0.65, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            if (sh.life <= 0) _vfxState.canvasShards.splice(i, 1);
        }
        for (let i = _vfxState.canvasParticles.length - 1; i >= 0; i--) {
            const cp = _vfxState.canvasParticles[i];
            cp.life--;
            cp.x += cp.vx;
            cp.y += cp.vy;
            cp.vx *= 0.92;
            cp.vy *= 0.92;
            const a = Math.max(0, cp.life / cp.maxLife);
            ctx.globalAlpha = a * 0.45;
            ctx.fillStyle = cp.color;
            ctx.beginPath();
            ctx.arc(cp.x, cp.y, cp.r * 1.75, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = a * 0.9;
            ctx.beginPath();
            ctx.arc(cp.x, cp.y, cp.r * 0.55, 0, Math.PI * 2);
            ctx.fill();
            if (cp.life <= 0) _vfxState.canvasParticles.splice(i, 1);
        }
        ctx.restore();
    }

    // Update Three.js 3D VFX
    if ((mode === 'three' || mode === 'both') && _vfxState.threeInit && _vfxState.threeRenderer) {
        try {
            if (_vfxState.threeAmbientPts) {
                _vfxState.threeAmbientPts.rotation.z += 0.002;
                _vfxState.threeAmbientPts.rotation.y += 0.0014;
                _vfxState.threeAmbientPts.rotation.x += 0.0005;
            }
            if (_vfxState.threeAmbientPts2) {
                _vfxState.threeAmbientPts2.rotation.z -= 0.0025;
                _vfxState.threeAmbientPts2.rotation.x += 0.0018;
            }
            for (let i = _vfxState.threeObjs.length - 1; i >= 0; i--) {
                const o = _vfxState.threeObjs[i];
                o.life--;
                const ratio = Math.max(0, o.life / o.maxLife);
                if (o.kind === 'ring') {
                    o.mesh.scale.addScalar(o.grow);
                    o.mesh.rotation.x += 0.08;
                    o.mesh.rotation.y += 0.06;
                    o.mesh.material.opacity = ratio;
                } else if (o.kind === 'pillar') {
                    o.mesh.scale.y += 0.06;
                    o.mesh.rotation.y += 0.12;
                    o.mesh.material.opacity = ratio * 0.7;
                } else if (o.kind === 'shard') {
                    o.mesh.position.x += o.vx;
                    o.mesh.position.y += o.vy;
                    o.mesh.position.z += o.vz;
                    o.mesh.rotation.x += 0.15;
                    o.mesh.rotation.y += 0.18;
                    o.mesh.material.opacity = ratio;
                }
                if (o.life <= 0) {
                    _vfxState.threeScene.remove(o.mesh);
                    if (o.mesh.geometry) o.mesh.geometry.dispose();
                    if (o.mesh.material) o.mesh.material.dispose();
                    _vfxState.threeObjs.splice(i, 1);
                }
            }
            _vfxState.threeRenderer.render(_vfxState.threeScene, _vfxState.threeCamera);
        } catch (e) {
            console.error('Three.js rendering error:', e);
        }
    }

    // Update PixiJS 2D GPU VFX
    if ((mode === 'pixi' || mode === 'both') && _vfxState.pixiInit && _vfxState.pixiApp) {
        try {
            for (let i = _vfxState.pixiSprites.length - 1; i >= 0; i--) {
                const p = _vfxState.pixiSprites[i];
                p.life--;
                p.sp.x += p.vx;
                p.sp.y += p.vy;
                p.vx *= 0.94;
                p.vy *= 0.94;
                p.sp.alpha = Math.max(0, p.life / p.maxLife);
                if (p.life <= 0) {
                    _vfxState.pixiApp.stage.removeChild(p.sp);
                    p.sp.destroy();
                    _vfxState.pixiSprites.splice(i, 1);
                }
            }
            for (let i = _vfxState.pixiRings.length - 1; i >= 0; i--) {
                const r = _vfxState.pixiRings[i];
                r.life--;
                r.r += r.grow;
                const alpha = Math.max(0, r.life / r.maxLife);
                r.g.clear();
                // Outer thick ring
                r.g.lineStyle(3.5, r.color, alpha * 0.6);
                r.g.drawCircle(0, 0, r.r + 2);
                // Inner crisp ring
                r.g.lineStyle(2.5, r.color, alpha);
                r.g.drawCircle(0, 0, r.r);
                if (r.life <= 0) {
                    _vfxState.pixiApp.stage.removeChild(r.g);
                    r.g.destroy();
                    _vfxState.pixiRings.splice(i, 1);
                }
            }
        } catch (e) {
            console.error('Pixi.js rendering error:', e);
        }
    }
}

let _screenShakeTimer = 0;
let _screenShakeIntensity = 0;
function triggerScreenShake(intensity = 4, frames = 10) {
    if (window.visualPolish === 'off') return;
    _screenShakeIntensity = Math.max(_screenShakeIntensity, intensity);
    _screenShakeTimer = Math.max(_screenShakeTimer, frames);
}

const _ambientMotes = Array.from({ length: 42 }, (_, idx) => ({
    x: Math.random() * 360,
    y: Math.random() * 360,
    vx: (Math.random() - 0.5) * 0.45,
    vy: -0.2 - Math.random() * 0.35,
    r: 1.2 + Math.random() * 2.0,
    phase: Math.random() * Math.PI * 2,
    hue: idx % 3 === 0 ? '120, 240, 255' : (idx % 3 === 1 ? '212, 100, 255' : '255, 215, 80')
}));

function renderPolishAmbientAndVignette() {
    if (window.visualPolish === 'off') return;
    ctx.save();
    for (let i = 0; i < _ambientMotes.length; i++) {
        const m = _ambientMotes[i];
        m.x += m.vx + Math.sin(frameCount * 0.03 + m.phase) * 0.2;
        m.y += m.vy;
        if (m.y < -4) { m.y = canvas.height + 4; m.x = Math.random() * canvas.width; }
        if (m.x < -4) m.x = canvas.width + 4;
        if (m.x > canvas.width + 4) m.x = -4;
        const alpha = 0.42 + Math.sin(frameCount * 0.07 + m.phase) * 0.28;
        ctx.fillStyle = `rgba(${m.hue}, ${Math.max(0.15, alpha).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
    }
    const vig = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, canvas.width * 0.32,
        canvas.width / 2, canvas.height / 2, canvas.width * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,10,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
}
if (typeof window.gameSoundEnabled === 'undefined') {
    window.gameSoundEnabled = true;
}

let TILE = 30;
let COLS = 12;
let ROWS = 12;
let level = 1;
let map = [];
let enemies = [];
let spikes = [];
let decoys = [];
let floatingTexts = [];
let particles = [];
let footprints = [];
let saws = [];
let fires = [];
let lasers = [];
let turrets = [];
let enemyBullets = [];
let shockTiles = [];
let plasmaOrbs = [];
let activeJets = [];
let activeBombs = [];
let activeHelis = [];
let allySoldiers = [];
let allyVehicles = [];

// --- PINK LADY VARS ---
let pinkLady = {
    x: 1, y: 1,
    visualX: 1, visualY: 1,
    active: false,
    freed: false,
    dead: false,
    exited: false,
    moveTimer: 0,
    skillCooldown: 0
};

// --- NEW SYSTEMS VARS ---
let playerBullets = [];
let ammo = 0;
let ammo2 = 0;
let rampageTimer = 0;
let orbCounterTimer = 0;
let facingDir = { x: 0, y: 1 };
let cardState = {
    active: false,
    timer: 0,
    frontImg: new Image(),
    backImg: new Image(),
    charImg: new Image(),
    charName: '',
    skillIcon: '',
    cardColor: 'gold',
    scaleX: 1,
    scale: 0,
    alpha: 0,
    source: '',
    skillName: '',
    callback: null
};
cardState.backImg.src = 'img/cards/back.png';

const CHARACTER_IMG_CACHE = {};
function preloadCharacterImage(src) {
    if (!src) return null;
    if (!CHARACTER_IMG_CACHE[src]) {
        const img = new Image();
        img.src = src;
        CHARACTER_IMG_CACHE[src] = img;
    }
    return CHARACTER_IMG_CACHE[src];
}

// GAME STATE MANAGEMENT
let gameState = 'PLAYING';
let transitionTimer = 0;
let levelTextTimer = 0;
let doorUnlockTimer = 0;

// PLAYER OBJECT
let player = {
    x: 1,
    y: 1,
    visualX: 1,
    visualY: 1,
    isMoving: false,
    scale: 1.0,
    alpha: 1.0,
    isSliding: false,
    stuckTimer: 0,
    alive: true
};

// MULTIPLAYER (PLAYER 2 - YELLOW & VS SWAP MODE)
let soloMode = 'classic'; // 'classic' | 'time_attack' | 'survival_rush' | 'solo_swap' | 'phantom_stealth' | 'blitz_rampage' | 'hardcore'
let soloTimeFrames = 0;
let soloSwapIsEnemy = false;
let soloSwapTimer = 0;
let soloPhantomTimer = 0;
let soloRunScore = 0;
let isMultiplayer = false;
let multiplayerMode = 'coop'; // 'coop' | 'vs'
let enemyRolePlayer = 2; // 1 = P1 adalah Enemy, 2 = P2 adalah Enemy
let roleSwapTimer = 0;
let hunterSkillType = null;
let hunterSkillTimer = 0;
let hunterSkillCooldown = 0;
let _rafId = null;
let player2 = {
    x: 1,
    y: 1,
    visualX: 1,
    visualY: 1,
    isMoving: false,
    scale: 1.0,
    alpha: 1.0,
    isSliding: false,
    stuckTimer: 0,
    alive: false
};
let facingDir2 = { x: 0, y: 1 };
let passiveAbility2 = null;
let passiveSlots2 = [];

let keys = 0;
let totalKeys = 1;
let isGameRunning = false;
let isPaused = false;
let frameCount = 0;
let spikeState = false;

let lastTime = performance.now();
let fps = 0;

// SYSTEMS
let skillAnimations = [];
let activeEffectIcon = '';
let passiveAbility = null;
let passiveSlots = [];
let activeEffectType = null;
let activeEffectTimer = 0;
let soloSpawnShieldTimer = 0;

// --- SOLO-ONLY USER LEVEL UPGRADE SYSTEM (KHUSUS SOLO, NONAKTIF DI CO-OP) ---
const SOLO_UPGRADE_KEY = 'ordal_solo_upgrade_v2';
window.SoloUpgrade = (function () {
    function load() {
        try {
            const raw = localStorage.getItem(SOLO_UPGRADE_KEY) || localStorage.getItem('ordal_solo_upgrade_v1');
            if (raw) {
                const parsed = JSON.parse(raw);
                const shLv = typeof parsed.shieldLevel === 'number'
                    ? parsed.shieldLevel
                    : (parsed.spawnShieldUnlocked ? 1 : 0);
                return {
                    level: Math.max(1, Number(parsed.level) || 1),
                    xp: Math.max(0, Number(parsed.xp) || 0),
                    cardSlotsLevel: Math.min(3, Math.max(0, Number(parsed.cardSlotsLevel) || 0)),
                    shieldLevel: Math.min(4, Math.max(0, shLv)),
                    skillPowerLevel: Math.min(5, Math.max(0, Number(parsed.skillPowerLevel) || 0)),
                    customSkill: parsed.customSkill || 'random'
                };
            }
        } catch (e) { }
        return { level: 1, xp: 0, cardSlotsLevel: 0, shieldLevel: 0, skillPowerLevel: 0, customSkill: 'random' };
    }
    let data = load();
    function save() {
        try { localStorage.setItem(SOLO_UPGRADE_KEY, JSON.stringify(data)); } catch (e) { }
    }
    function xpNeeded(lvl) {
        return lvl * 250 + (lvl - 1) * 100;
    }
    const SLOT_REQS = [
        { reqLvl: 2, reqXp: 200 },
        { reqLvl: 5, reqXp: 450 },
        { reqLvl: 8, reqXp: 800 }
    ];
    const SHIELD_REQS = [
        { reqLvl: 3, reqXp: 250, sec: 2 },
        { reqLvl: 6, reqXp: 500, sec: 3 },
        { reqLvl: 9, reqXp: 850, sec: 4 },
        { reqLvl: 12, reqXp: 1200, sec: 5 }
    ];
    function getPowerReq(lv) {
        return { reqLvl: 2 + lv * 2, reqXp: 150 + lv * 200 };
    }
    return {
        getState: () => {
            const nextSlotReq = data.cardSlotsLevel < 3 ? SLOT_REQS[data.cardSlotsLevel] : null;
            const nextShieldReq = data.shieldLevel < 4 ? SHIELD_REQS[data.shieldLevel] : null;
            const nextPowerReq = data.skillPowerLevel < 5 ? getPowerReq(data.skillPowerLevel) : null;
            return {
                ...data,
                xpNeeded: xpNeeded(data.level),
                maxSlots: 2 + data.cardSlotsLevel,
                shieldSeconds: data.shieldLevel > 0 ? (1 + data.shieldLevel) : 0,
                spawnShieldUnlocked: data.shieldLevel > 0,
                powerBonusPct: data.skillPowerLevel * 20,
                nextSlotReq,
                nextShieldReq,
                nextPowerReq
            };
        },
        addXp: (amount) => {
            data.xp += Math.max(0, amount || 0);
            while (data.xp >= xpNeeded(data.level)) {
                data.xp -= xpNeeded(data.level);
                data.level++;
            }
            save();
        },
        upgradeCardSlot: () => {
            if (data.cardSlotsLevel >= 3) return { ok: false, msg: 'Slot kartu sudah maksimal (5 slot)!' };
            const req = SLOT_REQS[data.cardSlotsLevel];
            if (data.level < req.reqLvl || data.xp < req.reqXp) {
                return { ok: false, msg: `Syarat belum terpenuhi: Butuh Lv.${req.reqLvl} & ${req.reqXp} XP!` };
            }
            data.xp -= req.reqXp;
            data.cardSlotsLevel++;
            save();
            return { ok: true, msg: `Slot Kartu Solo naik menjadi ${2 + data.cardSlotsLevel} slot!` };
        },
        unlockSpawnShield: () => {
            if (data.shieldLevel >= 4) return { ok: false, msg: 'Shield Awal Solo sudah level maksimal (5 detik)!' };
            const req = SHIELD_REQS[data.shieldLevel];
            if (data.level < req.reqLvl || data.xp < req.reqXp) {
                return { ok: false, msg: `Syarat belum terpenuhi: Butuh Lv.${req.reqLvl} & ${req.reqXp} XP!` };
            }
            data.xp -= req.reqXp;
            data.shieldLevel++;
            save();
            return { ok: true, msg: `Shield Awal Solo Lv.${data.shieldLevel} (${req.sec} detik setiap game) aktif!` };
        },
        upgradeSkillPower: () => {
            if (data.skillPowerLevel >= 5) return { ok: false, msg: 'Mastery Skill Solo sudah maksimal (+100%)!' };
            const req = getPowerReq(data.skillPowerLevel);
            if (data.level < req.reqLvl || data.xp < req.reqXp) {
                return { ok: false, msg: `Syarat belum terpenuhi: Butuh Lv.${req.reqLvl} & ${req.reqXp} XP!` };
            }
            data.xp -= req.reqXp;
            data.skillPowerLevel++;
            save();
            return { ok: true, msg: `Mastery Skill Solo naik ke Lv.${data.skillPowerLevel} (+${data.skillPowerLevel * 20}% durasi)!` };
        },
        setCustomSkill: (effect) => {
            data.customSkill = effect || 'random';
            save();
            return { ok: true };
        }
    };
})();

function isSoloModeActive() {
    const hasCoop = (typeof coopRouter !== 'undefined' && coopRouter && coopRouter.active);
    return !isMultiplayer && !hasCoop;
}

function getMaxPassiveSlots(isP2 = false) {
    if (!isP2 && isSoloModeActive() && window.SoloUpgrade) {
        return window.SoloUpgrade.getState().maxSlots;
    }
    return 2;
}

function addPassiveSlot(skillObj, isP2 = false) {
    if (!skillObj) return;
    const copy = { ...skillObj };
    const slots = isP2 ? passiveSlots2 : passiveSlots;
    const maxSlots = getMaxPassiveSlots(isP2);
    if (slots.length < maxSlots) {
        slots.push(copy);
    } else {
        slots.shift();
        slots.push(copy);
    }
    if (isP2) {
        passiveAbility2 = slots[0] || null;
        updatePassiveIndicator();
    } else {
        passiveAbility = slots[0] || null;
        updatePassiveIndicator();
    }
}

const ENEMY_SKILLS = ['speed', 'ghost', 'smart', 'breaker', 'blink'];

// --- AUDIO FILE MAPPING (MP3 CONFIGURATION) ---
const AUDIO_FILES = {
    // --- SKILL PLAYERS ---
    'fireball': 'sound/player/fireball.mp3',
    'freeze': 'sound/player/freeze.mp3',
    'chain': 'sound/player/chain.mp3',
    'confuse': 'sound/player/confuse.mp3',
    'shield': 'sound/player/shield.mp3',
    'teleport': 'sound/player/teleport.mp3',
    'speed': 'sound/player/speed.mp3',
    'dash': 'sound/player/dash.mp3',
    'kamikaze': 'sound/player/kamikaze.mp3',
    'phantom': 'sound/player/phantom.mp3',
    'miner': 'sound/player/miner.mp3',
    'magnet': 'sound/player/magnet.mp3',
    'timestop': 'sound/player/timestop.mp3',
    'decoy': 'sound/player/decoy.mp3',
    'hack': 'sound/player/hack.mp3',
    'push': 'sound/player/push.mp3',
    'nova': 'sound/player/kamikaze.mp3',
    'overdrive': 'sound/player/dash.mp3',
    'vortex': 'sound/player/teleport.mp3',
    'prism': 'sound/player/shield.mp3',

    // --- ENEMY VOICES ---
    'enemy_speed': 'sound/enemy/enemy_speed.mp3',
    'enemy_ghost': 'sound/enemy/enemy_ghost.mp3',
    'enemy_smart': 'sound/player/hack.mp3',
    'enemy_breaker': 'sound/enemy/enemy_breaker.mp3',
    'enemy_blink': 'sound/enemy/enemy_blink.mp3',

    // --- PINK LADY VOICES (NEW & UPDATED) ---
    'pink_freed': 'sound/events/pink_freed.mp3',
    'pink_die': 'sound/events/pink_die.mp3',
    'pink_win': 'sound/events/pink_win.mp3',
    'pink_skill': 'sound/events/pink_skill.mp3',

    // --- GAME EVENTS ---
    'gameover': 'sound/events/gameover.mp3',
    'levelup': 'sound/events/levelup.mp3',
    'locked': 'sound/events/locked.mp3',

    // --- SFX ---
    'step': 'sound/step.mp3',
    'coin': 'sound/coin.mp3',
    'die': 'sound/die.mp3',
    'door': 'sound/door.mp3',
    'win': 'sound/win.mp3',
    'powerup': 'sound/powerup.mp3',
    'laser': 'sound/laser.mp3',
    'gunshot': 'sound/gunshot.mp3',
    'eraser': 'sound/eraser.mp3',
    'card_flip': 'sound/card_flip.mp3',
    'clisk': 'sound/clisk.mp3',

    // --- WAR SUPPORT CUSTOM SOUNDS ---
    'war_jet': 'sound/war/jet_flyby.wav',
    'war_bomb': 'sound/war/bomb_drop.wav',
    'war_heli': 'sound/war/heli_drop.wav',
    'war_car_shoot': 'sound/war/car_shoot.wav',
    'war_tank_shoot': 'sound/war/tank_shoot.wav',
    'war_ally_deploy': 'sound/war/ally_deploy.wav',
    'war_ally_skill': 'sound/war/ally_skill.wav',
    'war_radar': 'sound/war/radar_scan.mp3',
    'war_tank_drop': 'sound/war/tank_drop.mp3',
    'war_car_drop': 'sound/war/car_drop.mp3',
};

const PASSIVE_TYPES = [
    { name: 'FIREBALL', icon: '🔥', iconImg: 'img/skills/fireball.png', effect: 'fireball', color: '#ff4500', charName: 'Amel', charImg: 'assets/chat/amel/amel.png' },
    { name: 'FREEZE', icon: '❄️', iconImg: 'img/skills/freeze.png', effect: 'freeze', color: '#00ffff', charName: 'Blue Ice', charImg: 'assets/chat/blue_ice/blueice.png' },
    { name: 'CHAIN L.', icon: '⚡', iconImg: 'img/skills/chain.png', effect: 'chain', color: '#ffd700', charName: 'Flash Kie', charImg: 'assets/chat/flash_kie/flashkie.png' },
    { name: 'CONFUSE', icon: '💫', iconImg: 'img/skills/confuse.png', effect: 'confuse', color: '#ff00ff', charName: 'Calisa', charImg: 'assets/chat/calisa/calisa.png' },
    { name: 'SHIELD', icon: '🛡️', iconImg: 'img/skills/shield.png', effect: 'shield', color: '#00ff00', charName: 'Sasha Origin', charImg: 'assets/chat/sasha_origin/sasha.png' },
    { name: 'TELEPORT', icon: '🌀', iconImg: 'img/skills/teleport.png', effect: 'teleport', color: '#8a2be2', charName: 'Camelia Waver', charImg: 'assets/chat/camelia_waver/camelia.png' },
    { name: 'SPEED', icon: '👟', iconImg: 'img/skills/speed.png', effect: 'speed', color: '#ffffff', charName: 'Liona', charImg: 'assets/chat/liona/liona.png' },
    { name: 'DASH', icon: '⏩', iconImg: 'img/skills/dash.png', effect: 'dash', color: '#00bfff', charName: 'Lisa', charImg: 'assets/chat/lisa/lisa.png' },
    { name: 'KAMIKAZE', icon: '💣', iconImg: 'img/skills/kamikaze.png', effect: 'kamikaze', color: '#ff0000', charName: 'Alexa Emperor', charImg: 'assets/chat/alexa_emperor/alexa.png' },
    { name: 'PHANTOM', icon: '👻', iconImg: 'img/skills/phantom.png', effect: 'phantom', color: '#aaaaaa', charName: 'Nalisa', charImg: 'assets/chat/nalisa/nalisa.png' },
    { name: 'MINER', icon: '⛏️', iconImg: 'img/skills/miner.png', effect: 'miner', color: '#8b4513', charName: 'Machine', charImg: 'assets/chat/machine/machine.png' },
    { name: 'MAGNET', icon: '🧲', iconImg: 'img/skills/magnet.png', effect: 'magnet', color: '#ff69b4', charName: 'Jeny', charImg: 'assets/chat/jeny/jeny.png' },
    { name: 'TIME STOP', icon: '⏳', iconImg: 'img/skills/timestop.png', effect: 'timestop', color: '#ffff00', charName: 'Marine', charImg: 'assets/chat/marine/marine.png' },
    { name: 'DECOY', icon: '🧸', iconImg: 'img/skills/decoy.png', effect: 'decoy', color: '#ffa500', charName: 'Pinkie', charImg: 'assets/chat/pinkie/pinkie1.png' },
    { name: 'HACK', icon: '💻', iconImg: 'img/skills/hack.png', effect: 'hack', color: '#00ff00', charName: 'Tech', charImg: 'assets/chat/tech/tech.png' },
    { name: 'PUSH', icon: '✋', iconImg: 'img/skills/push.png', effect: 'push', color: '#ff8800', charName: 'Corp', charImg: 'assets/chat/corp/corp.png' },
    { name: 'NOVA', icon: '🌟', iconImg: 'img/skills/nova.png', effect: 'nova', color: '#ff33aa', charName: 'Crimellia Eye', charImg: 'assets/chat/crimellia_eye/crimellia.png' },
    { name: 'OVERDRIVE', icon: '🔋', iconImg: 'img/skills/overdrive.png', effect: 'overdrive', color: '#00ffcc', charName: 'Mecha', charImg: 'assets/chat/mecha/mecha.png' },
    { name: 'VORTEX', icon: '🕳️', iconImg: 'img/skills/vortex.png', effect: 'vortex', color: '#a855f7', charName: 'Beld Leviathan', charImg: 'assets/chat/beld_leviathan/bled.png' },
    { name: 'PRISM', icon: '💎', iconImg: 'img/skills/prism.png', effect: 'prism', color: '#38bdf8', charName: 'Green Ice', charImg: 'assets/chat/green_ice/greenice.png' }
];

const ENEMY_SKILL_PROFILES = {
    speed: { name: 'SPEED SURGE', icon: '⚡', iconImg: 'img/skills/speedster.png', color: '#facc15', charName: 'Flash Kie', charImg: 'assets/chat/flash_kie/flashkie.png' },
    ghost: { name: 'PHANTOM WALK', icon: '👻', iconImg: 'img/skills/ghost.png', color: '#c084fc', charName: 'Nalisa', charImg: 'assets/chat/nalisa/nalisa.png' },
    smart: { name: 'TACTIC LOCK', icon: '🧠', iconImg: 'img/skills/hack.png', color: '#38bdf8', charName: 'Tech', charImg: 'assets/chat/tech/tech.png' },
    breaker: { name: 'WALL BREAKER', icon: '🔨', iconImg: 'img/skills/breaker.png', color: '#fb923c', charName: 'Machine', charImg: 'assets/chat/machine/machine2.png' },
    blink: { name: 'VOID BLINK', icon: '🌌', iconImg: 'img/skills/blinker.png', color: '#f43f5e', charName: 'Beld Leviathan', charImg: 'assets/chat/beld_leviathan/bled.png' }
};

const SKILL_ICON_CACHE = {};
function preloadSkillIconImage(src) {
    if (!src) return null;
    if (!SKILL_ICON_CACHE[src]) {
        const img = new Image();
        img.src = src;
        SKILL_ICON_CACHE[src] = img;
    }
    return SKILL_ICON_CACHE[src];
}

PASSIVE_TYPES.forEach(p => { preloadCharacterImage(p.charImg); preloadSkillIconImage(p.iconImg); });
Object.values(ENEMY_SKILL_PROFILES).forEach(p => { preloadCharacterImage(p.charImg); preloadSkillIconImage(p.iconImg); });

const AudioContext = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContext();
const audioCache = {};
window.AUDIO_FILES = AUDIO_FILES;
window.preloadDownloadedAudioCache = function () {
    Object.keys(AUDIO_FILES).forEach((key) => {
        const rawUrl = AUDIO_FILES[key];
        const finalUrl = (window.ORDAL_SOUND_BLOBS && window.ORDAL_SOUND_BLOBS[rawUrl]) ? window.ORDAL_SOUND_BLOBS[rawUrl] : rawUrl;
        const base = new Audio(finalUrl);
        base.preload = 'auto';
        base.volume = 1.0;
        try { base.load(); } catch (e) { }
        audioCache[key] = base;
    });
};

function unlockPatchAudio() {
    if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => { });
    }
}
document.addEventListener('click', unlockPatchAudio, { once: true });
document.addEventListener('touchstart', unlockPatchAudio, { once: true });
document.addEventListener('keydown', unlockPatchAudio, { once: true });

// Global button click SFX (sound/clisk.mp3)
document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest('button, .btn-retro, .modal-btn, .menu-nav-btn, .btn-passive-action, .dpad-btn, [role="button"]');
    if (btn) playSound('clisk');
}, true);

const _lastSoundTime = {};
function playSound(key) {
    // Suara tidak nampil/bunyi sampai semua sound & patch selesai didownload
    if (!window.allSoundsReady) return;

    const nowMs = performance.now();
    const minGap = (key === 'gameover') ? 3000 : ((key === 'die') ? 500 : ((key === 'step') ? 65 : 150));
    if (_lastSoundTime[key] && (nowMs - _lastSoundTime[key]) < minGap) return;
    _lastSoundTime[key] = nowMs;

    const hasCoopRouter = (typeof coopRouter !== 'undefined' && coopRouter);
    if (hasCoopRouter && coopRouter.active && coopRouter.role === 'guest' && key === 'gameover') {
        if (coopRouter.gameoverSoundPlayed) return;
        coopRouter.gameoverSoundPlayed = true;
    }

    if (hasCoopRouter && coopRouter.active && coopRouter.role === 'host' && key !== 'step' && key !== 'clisk' && key !== 'card_flip') {
        coopRouter.localSoundSeq = (coopRouter.localSoundSeq || 0) + 1;
        coopRouter.soundEvents.push({ seq: coopRouter.localSoundSeq, key });
        if (coopRouter.soundEvents.length > 8) coopRouter.soundEvents.shift();
        if (key === 'gameover') coopRouter.lastGameoverSoundAt = nowMs;
    }
    if (typeof window.gameSoundEnabled !== 'undefined' && !window.gameSoundEnabled) return;

    unlockPatchAudio();

    if (window.arenaTexture === 'on') {
        if (key === 'gameover') {
            playWarCombatSFX('player_dead');
        } else if (key === 'die') {
            playWarCombatSFX('enemy_kill');
        } else if (key === 'card_flip') {
            playWarCombatSFX('user_card');
        } else if (key.startsWith('enemy_')) {
            playWarCombatSFX('enemy_card');
        } else if (PASSIVE_TYPES.some(p => p.effect === key)) {
            playWarCombatSFX('user_card');
        }
    }

    if (AUDIO_FILES[key]) {
        let fallbackUsed = false;
        const runFallback = () => {
            if (fallbackUsed) return;
            fallbackUsed = true;
            playOscillatorFallback(key);
        };
        try {
            if (!audioCache[key]) {
                const rawUrl = AUDIO_FILES[key];
                const finalUrl = (window.ORDAL_SOUND_BLOBS && window.ORDAL_SOUND_BLOBS[rawUrl]) ? window.ORDAL_SOUND_BLOBS[rawUrl] : rawUrl;
                const base = new Audio(finalUrl);
                base.preload = 'auto';
                base.volume = 1.0;
                audioCache[key] = base;
            }
            const audio = audioCache[key].cloneNode(true);
            audio.volume = 1.0;
            audio.onerror = runFallback;

            const playPromise = audio.play();
            if (playPromise !== undefined) {
                playPromise.catch(runFallback);
            }
        } catch (e) {
            runFallback();
        }
    } else {
        playOscillatorFallback(key);
    }
}

        function playWarSupportSFX(type) {
    if (typeof window.gameSoundEnabled !== 'undefined' && !window.gameSoundEnabled) return;
    if (!window.allSoundsReady) return;
    try {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const now = audioCtx.currentTime;
        const emitNoise = (dur, freq, q, vol, delay = 0) => {
            const bufSize = Math.floor(audioCtx.sampleRate * dur);
            const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
            const src = audioCtx.createBufferSource();
            src.buffer = buf;
            const filter = audioCtx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(freq, now + delay);
            filter.Q.setValueAtTime(q, now + delay);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(vol, now + delay);
            g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
            src.connect(filter); filter.connect(g); g.connect(audioCtx.destination);
            src.start(now + delay);
        };
        if (type === 'jet') {
            emitNoise(0.75, 900, 0.7, 0.45, 0);
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1100, now + 0.15);
            osc.frequency.exponentialRampToValueAtTime(220, now + 0.75);
            g.gain.setValueAtTime(0.22, now + 0.15);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
            osc.connect(g); g.connect(audioCtx.destination);
            osc.start(now + 0.15); osc.stop(now + 0.8);
        } else if (type === 'heli') {
            for (let k = 0; k < 7; k++) {
                emitNoise(0.08, 220, 1.4, 0.4, k * 0.11);
            }
        } else if (type === 'explosion') {
            emitNoise(0.45, 130, 0.8, 0.6, 0);
            emitNoise(0.22, 650, 1.2, 0.35, 0.03);
        } else if (type === 'tank_shot') {
            emitNoise(0.25, 160, 1.0, 0.5, 0);
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(140, now);
            osc.frequency.exponentialRampToValueAtTime(35, now + 0.22);
            g.gain.setValueAtTime(0.35, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            osc.connect(g); g.connect(audioCtx.destination);
            osc.start(now); osc.stop(now + 0.25);
        }
    } catch (e) { }
}

function callPixelJetSupport(callerX, callerY) {
    playSound('war_jet');
    const baseRow = Math.max(2, Math.min(ROWS - 3, callerY || Math.floor(ROWS / 2)));
    const jetRows = [Math.max(1, baseRow - 2), baseRow, Math.min(ROWS - 2, baseRow + 2)];

    // 3 Pesawat Jet Pixel -> masing-masing menjatuhkan 1 bom (total 3 bom)
    jetRows.forEach((jy, idx) => {
        let tx = Math.max(1, Math.min(COLS - 2, Math.floor(Math.random() * (COLS - 2)) + 1));
        if (enemies[idx]) {
            tx = enemies[idx].x;
        } else {
            for (let t = 0; t < 20; t++) {
                const rx = Math.floor(Math.random() * (COLS - 2)) + 1;
                if (map[jy] && map[jy][rx] !== 1) { tx = rx; break; }
            }
        }
        activeJets.push({
            x: -1.5 - idx * 1.4,
            y: jy,
            vx: 0.24,
            dropX: tx,
            dropped: false,
            life: 110
        });
    });
}

function callPixelHeliSupport(callerX, callerY) {
    playSound('war_heli');
    let dx = callerX, dy = callerY;
    for (let t = 0; t < 30; t++) {
        const tx = Math.max(1, Math.min(COLS - 2, callerX + Math.floor(Math.random() * 5) - 2));
        const ty = Math.max(1, Math.min(ROWS - 2, callerY + Math.floor(Math.random() * 5) - 2));
        if (map[ty] && map[ty][tx] === 0) { dx = tx; dy = ty; break; }
    }
    const roll = Math.random();
    const dropType = roll < 0.45 ? 'soldiers' : (roll < 0.72 ? 'car' : 'tank');
    activeHelis.push({
        x: -1.5, y: dy, vx: 0.16,
        dropX: dx, dropY: dy,
        dropType, dropped: false, life: 130
    });
}

function triggerFullPowerVfx(gx, gy, color = '#ff5500') {
    const cx = gx * TILE + TILE / 2;
    const cy = gy * TILE + TILE / 2;
    createParticles(cx, cy, color, 42, 'explosion');
    createParticles(cx, cy, '#ffffff', 20, 'spark');
    createSkillAnimation(gx, gy, color, 'starburst', { maxRadius: TILE * 3.5, life: 32, rays: 12 });
    createSkillAnimation(gx, gy, '#ffffff', 'ring', { maxRadius: TILE * 3.0, life: 28, lineWidth: 4 });
    addLightFlash(cx, cy, TILE * 4.5, 'rgba(255,140,40,0.75)', 'rgba(255,40,0,0.28)', 26);
    if (typeof window.triggerVfxEffect === 'function') {
        window.triggerVfxEffect('death', gx, gy, color);
        window.triggerVfxEffect('obstacle_hit', gx, gy, '#facc15');
        window.triggerVfxEffect('skill', Math.max(0, gx - 1), gy, color);
        window.triggerVfxEffect('skill', Math.min(COLS - 1, gx + 1), gy, color);
    }
}

function isTileHazardousForAlly(tx, ty) {
    if (spikeState && spikes.some(s => s.x === tx && s.y === ty)) return true;
    if (fires.some(f => f.state && f.x === tx && f.y === ty)) return true;
    if (lasers.some(l => l.active && l.x === tx && l.y === ty)) return true;
    if (saws.some(s => Math.round(s.x) === tx && Math.round(s.y) === ty)) return true;
    if (shockTiles.some(st => st.active && st.x === tx && st.y === ty)) return true;
    if (plasmaOrbs.some(p => p.x === tx && p.y === ty)) return true;
    if (enemyBullets.some(b => b.x === tx && b.y === ty)) return true;
    return false;
}

function updateAndDrawWarSupport(moveDtSec) {
    const isGuest = (coopRouter && coopRouter.active && coopRouter.role === 'guest');
    const spd = window.gameSpeedMultiplier || 1;
    const lerpSpd = 1 - Math.exp(-15 * moveDtSec);

    // 1. Update & Draw Bombs
    for (let i = activeBombs.length - 1; i >= 0; i--) {
        const b = activeBombs[i];
        const cx = b.x * TILE + TILE / 2;
        const cy = b.y * TILE + TILE / 2;
        if (!isGuest) b.timer--;

        // Target reticle
        const ratio = Math.max(0, b.timer / Math.max(1, b.maxTimer));
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 4 + ratio * 12, 0, Math.PI * 2);
        ctx.stroke();
        // Falling pixel bomb
        const dropY = cy - ratio * 45;
        ctx.fillStyle = '#18181b';
        ctx.fillRect(cx - 4, dropY - 6, 8, 12);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(cx - 2, dropY - 9, 4, 3);
        ctx.restore();

        if (!isGuest && b.timer <= 0) {
            playSound('war_bomb');
            triggerScreenShake(5, 12);
            createParticles(cx, cy, '#ff5500', 34, 'explosion');
            createParticles(cx, cy, '#facc15', 18, 'spark');
            createSkillAnimation(b.x, b.y, '#ff5500', 'starburst', { maxRadius: TILE * 2.8, life: 26, rays: 10 });
            addLightFlash(cx, cy, TILE * 4.0, 'rgba(255,120,20,0.7)', 'rgba(255,40,0,0.25)', 22);
            if (typeof window.triggerVfxEffect === 'function') {
                window.triggerVfxEffect('death', b.x, b.y, '#ff5500');
                window.triggerVfxEffect('obstacle_hit', b.x, b.y, '#facc15');
            }
            // Kena bom pesawat: Enemy dan User mati (terkecuali bala bantuan)
            for (let j = enemies.length - 1; j >= 0; j--) {
                if (Math.abs(enemies[j].x - b.x) <= 1 && Math.abs(enemies[j].y - b.y) <= 1) {
                    enemies.splice(j, 1);
                    if (isSoloModeActive() && window.SoloUpgrade) window.SoloUpgrade.addXp(15);
                    playSound('die');
                }
            }
            if (Math.abs(player.x - b.x) <= 1 && Math.abs(player.y - b.y) <= 1 && activeEffectType !== 'shield' && soloSpawnShieldTimer <= 0) {
                gameOver('bomb');
            }
            if (isMultiplayer && player2.alive && Math.abs(player2.x - b.x) <= 1 && Math.abs(player2.y - b.y) <= 1 && activeEffectType !== 'shield') {
                p2Eliminate('bomb');
            }
            activeBombs.splice(i, 1);
        }
    }

    // 2. Update & Draw 3 Pixel Jets (Multi-Frame Pixel Art + Drop 1 Bom per Jet)
    for (let i = activeJets.length - 1; i >= 0; i--) {
        const j = activeJets[i];
        if (!isGuest) {
            j.x += j.vx * spd;
            j.life--;
            if (!j.dropped && j.x >= j.dropX) {
                j.dropped = true;
                activeBombs.push({ x: j.dropX, y: j.y, timer: 34, maxTimer: 34 });
            }
            if (frameCount % 4 === 0 && typeof window.triggerVfxEffect === 'function' && j.x >= 0 && j.x < COLS) {
                window.triggerVfxEffect('saw_trail', j.x, j.y, '#38bdf8');
            }
        }
        const jx = j.x * TILE;
        const jy = j.y * TILE;
        const jetFrame = Math.floor(frameCount / 3) % 2;
        const jetImg = getCustomIconImg('img/war/jet_' + jetFrame + '.png');
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(jx + 4, jy + 22, 24, 6);
        if (jetImg && jetImg.complete && jetImg.naturalWidth > 0) {
            ctx.drawImage(jetImg, jx - 2, jy - 2, TILE + 4, TILE + 4);
        }
        ctx.restore();
        if (!isGuest && (j.x > COLS + 3 || j.life <= 0)) activeJets.splice(i, 1);
    }

    // 3. Update & Draw Pixel Helicopters (4-Frame Spinning Rotor + Drop VFX)
    for (let i = activeHelis.length - 1; i >= 0; i--) {
        const h = activeHelis[i];
        if (!isGuest) {
            h.x += h.vx * spd;
            h.life--;
            if (!h.dropped && h.x >= h.dropX) {
                h.dropped = true;
                playSound('war_ally_deploy');
                triggerScreenShake(3, 6);
                createParticles(h.dropX * TILE + TILE / 2, h.dropY * TILE + TILE / 2, '#a3e635', 24, 'spark');
                if (typeof window.triggerVfxEffect === 'function') {
                    window.triggerVfxEffect('enemy_spawn', h.dropX, h.dropY, '#84cc16');
                    window.triggerVfxEffect('skill', h.dropX, h.dropY, '#a855f7');
                }
                if (h.dropType === 'soldiers') {
                    const sk1 = ENEMY_SKILLS[Math.floor(Math.random() * ENEMY_SKILLS.length)];
                    const sk2 = ENEMY_SKILLS[Math.floor(Math.random() * ENEMY_SKILLS.length)];
                    const pickRandomFloor = () => {
                        for (let t = 0; t < 40; t++) {
                            const rx = Math.floor(Math.random() * (COLS - 2)) + 1;
                            const ry = Math.floor(Math.random() * (ROWS - 2)) + 1;
                            if (map[ry] && map[ry][rx] === 0) return { x: rx, y: ry };
                        }
                        return { x: h.dropX, y: h.dropY };
                    };
                    const p1 = pickRandomFloor();
                    let p2 = pickRandomFloor();
                    if (p2.x === p1.x && p2.y === p1.y) p2 = pickRandomFloor();
                    allySoldiers.push({ x: p1.x, y: p1.y, visualX: p1.x, visualY: p1.y, colorType: 'green', fireTimer: 30, moveTimer: 0, skillType: sk1, skillTimer: 0, skillCooldown: 90, hasUsedSkill: false, parachuteTimer: 120, readyTimer: 120, radarLocked: false, targetEnemyIdx: -1, retryReposition: false });
                    allySoldiers.push({ x: p2.x, y: p2.y, visualX: p2.x, visualY: p2.y, colorType: 'purple', fireTimer: 25, moveTimer: 8, skillType: sk2, skillTimer: 0, skillCooldown: 120, hasUsedSkill: false, parachuteTimer: 120, readyTimer: 60, radarLocked: false, targetEnemyIdx: -1, retryReposition: false });
                    spawnFloatingText(h.dropX, h.dropY, 'PARASUT BALA BANTUAN (2 DETIK)!', '#a855f7');
                } else if (h.dropType === 'car') {
                    // Mobil turun pakai parasut 3 detik (180 frame), lalu jeda 3 detik (180 frame) baru jalan & nembak
                    allyVehicles.push({ x: h.dropX, y: h.dropY, visualX: h.dropX, visualY: h.dropY, kind: 'car', dirX: 1, dirY: 0, fireTimer: 30, moveTimer: 0, parachuteTimer: 180, readyTimer: 180 });
                    playSound('war_car_drop');
                    spawnFloatingText(h.dropX, h.dropY, 'MOBIL PARASUT (3 DETIK)!', '#84cc16');
                } else {
                    // Tank turun pakai parasut 4 detik (240 frame), lalu jeda 5 detik (300 frame) baru jalan & nembak
                    allyVehicles.push({ x: h.dropX, y: h.dropY, visualX: h.dropX, visualY: h.dropY, kind: 'tank', dirX: 1, dirY: 0, fireTimer: 30, moveTimer: 0, parachuteTimer: 240, readyTimer: 300 });
                    playSound('war_tank_drop');
                    spawnFloatingText(h.dropX, h.dropY, 'TANK PARASUT (4 DETIK)!', '#fbbf24');
                }
                createSkillAnimation(h.dropX, h.dropY, '#84cc16', 'ring', { maxRadius: TILE * 3.0, life: 28, lineWidth: 3.5 });
            }
        }
        const hx = h.x * TILE;
        const hy = h.y * TILE;
        const heliFrame = Math.floor(frameCount / 2) % 2;
        const heliImg = getCustomIconImg('img/war/heli_' + heliFrame + '.png');
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(hx + 3, hy + 22, 24, 6);
        if (heliImg && heliImg.complete && heliImg.naturalWidth > 0) {
            ctx.drawImage(heliImg, hx - 2, hy - 2, TILE + 4, TILE + 4);
        }
        ctx.restore();
        if (!isGuest && (h.x > COLS + 3 || h.life <= 0)) activeHelis.splice(i, 1);
    }

    // 4. Update & Draw 2 Ally Soldiers (Hijau & Ungu + Skill Enemy + Bisa Mati Kena Rintangan)
    for (let i = allySoldiers.length - 1; i >= 0; i--) {
        const s = allySoldiers[i];
        if (typeof s.visualX !== 'number') { s.visualX = s.x; s.visualY = s.y; }
        s.visualX += (s.x - s.visualX) * lerpSpd;
        s.visualY += (s.y - s.visualY) * lerpSpd;

        if (!isGuest) {
            // Jeda turun pakai parasut selama 2 detik (120 frame)
            if (s.parachuteTimer && s.parachuteTimer > 0) {
                s.parachuteTimer--;
                if (s.parachuteTimer === 0) {
                    playSound('war_ally_deploy');
                    triggerFullPowerVfx(s.x, s.y, s.colorType === 'purple' ? '#a855f7' : '#84cc16');
                }
            } else if (s.readyTimer && s.readyTimer > 0) {
                // Bala bantuan 1 (hijau) jeda 2 detik, Bala bantuan 2 (ungu) jeda 1 detik sebelum jalan & tembak
                s.readyTimer--;
                if (s.readyTimer === 30 && enemies.length > 0 && !s.radarLocked) {
                    s.radarLocked = true;
                    playSound('war_radar');
                    createSkillAnimation(s.x, s.y, '#00f3ff', 'ring', { maxRadius: TILE * 3.5, life: 24, lineWidth: 2 });
                }
            } else {
                // Cek kena rintangan atau enemy -> mati!
                if (isTileHazardousForAlly(s.x, s.y) || enemies.some(e => e.x === s.x && e.y === s.y)) {
                    triggerFullPowerVfx(s.x, s.y, '#ef4444');
                    spawnFloatingText(s.x, s.y, 'BALA BANTUAN GUGUR!', '#ef4444');
                    playSound('die');
                    allySoldiers.splice(i, 1);
                    continue;
                }

                // Skill enemy pada bala bantuan (kartu hanya nampil SEKALI saja)
                if (s.skillTimer > 0) {
                    s.skillTimer--;
                } else {
                    s.skillCooldown--;
                    if (s.skillCooldown <= 0) {
                        s.skillCooldown = 240;
                        if (!s.hasUsedSkill) {
                            s.hasUsedSkill = true;
                            triggerCardAnimation('Ally', s.skillType, () => {
                                s.skillTimer = 110;
                                playSound('war_ally_skill');
                                triggerFullPowerVfx(s.x, s.y, s.colorType === 'purple' ? '#a855f7' : '#84cc16');
                            });
                        } else {
                            s.skillTimer = 110;
                            playSound('war_ally_skill');
                            if (typeof window.triggerVfxEffect === 'function') window.triggerVfxEffect('enemy_skill', s.x, s.y, s.colorType === 'purple' ? '#a855f7' : '#84cc16');
                        }
                    }
                }

                // Analisa Radar: kunci target enemy terdekat & beri suara radar saat ketemu musuh
                let lockedTarget = null;
                if (enemies.length > 0) {
                    lockedTarget = enemies[0];
                    let bestD = Math.abs(lockedTarget.x - s.x) + Math.abs(lockedTarget.y - s.y);
                    for (let k = 1; k < enemies.length; k++) {
                        const d = Math.abs(enemies[k].x - s.x) + Math.abs(enemies[k].y - s.y);
                        if (d < bestD) { bestD = d; lockedTarget = enemies[k]; }
                    }
                    if (!s.radarLocked) {
                        s.radarLocked = true;
                        playSound('war_radar');
                        createSkillAnimation(s.x, s.y, '#00f3ff', 'ring', { maxRadius: TILE * 3.5, life: 24, lineWidth: 2 });
                    }
                    s.targetEnemyPos = { x: lockedTarget.x, y: lockedTarget.y };
                } else {
                    s.radarLocked = false;
                    s.targetEnemyPos = null;
                }

                // Gerak jaga jarak jauh (dist > 2) atau geser jika sebelumnya meleset kena tembok
                s.moveTimer++;
                const moveStep = (s.skillTimer > 0 && s.skillType === 'speed') ? 14 : 26;
                if (s.moveTimer >= Math.max(6, Math.round(moveStep / spd))) {
                    s.moveTimer = 0;
                    if (lockedTarget) {
                        const dist = Math.abs(lockedTarget.x - s.x) + Math.abs(lockedTarget.y - s.y);
                        let dx = 0, dy = 0;
                        if (s.retryReposition) {
                            s.retryReposition = false;
                            // Geser tegak lurus agar tidak terhalang tembok saat coba tembak lagi dari jarak jauh
                            if (Math.abs(lockedTarget.x - s.x) >= Math.abs(lockedTarget.y - s.y)) {
                                dy = Math.sign(lockedTarget.y - s.y) || (Math.random() < 0.5 ? 1 : -1);
                            } else {
                                dx = Math.sign(lockedTarget.x - s.x) || (Math.random() < 0.5 ? 1 : -1);
                            }
                        } else if (dist > 4) {
                            dx = Math.sign(lockedTarget.x - s.x);
                            dy = Math.sign(lockedTarget.y - s.y);
                            if (Math.random() < 0.5 && dx !== 0) dy = 0; else if (dy !== 0) dx = 0;
                        }
                        if (dx !== 0 || dy !== 0) {
                            const nx = s.x + dx, ny = s.y + dy;
                            const isGhost = (s.skillTimer > 0 && s.skillType === 'ghost');
                            if (nx >= 1 && nx < COLS - 1 && ny >= 1 && ny < ROWS - 1 && (isGhost || (map[ny] && map[ny][nx] !== 1))) {
                                s.x = nx; s.y = ny;
                            }
                        }
                    } else {
                        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
                        const d = dirs[Math.floor(Math.random() * dirs.length)];
                        const nx = s.x + d[0], ny = s.y + d[1];
                        if (nx >= 1 && nx < COLS - 1 && ny >= 1 && ny < ROWS - 1 && map[ny] && map[ny][nx] !== 1 && !isTileHazardousForAlly(nx, ny)) {
                            s.x = nx; s.y = ny;
                        }
                    }
                }

                // Menembak jarak jauh ke target yang ditandai radar (jika kena tembok -> retry!)
                s.fireTimer--;
                if (s.fireTimer <= 0 && lockedTarget) {
                    s.fireTimer = 48;
                    const adx = lockedTarget.x - s.x, ady = lockedTarget.y - s.y;
                    const vx = Math.abs(adx) >= Math.abs(ady) ? Math.sign(adx) : 0;
                    const vy = vx === 0 ? Math.sign(ady) : 0;
                    if (vx !== 0 || vy !== 0) {
                        playerBullets.push({ x: s.x, y: s.y, vx, vy, source: 'ally', breakWall: false, age: 0, ownerAllyIdx: i });
                        playSound('gunshot');
                    }
                }
            }
        }

        // Draw Ally Soldier (Gambar Pixel Jendral Hijau / Ungu + Parasut saat turun)
        const sx = s.visualX * TILE;
        const dropOffsetY = (s.parachuteTimer && s.parachuteTimer > 0) ? -(s.parachuteTimer / 120) * 42 : 0;
        const sy = s.visualY * TILE + dropOffsetY;
        const isPurple = (s.colorType === 'purple');
        const allyImg = getCustomIconImg(isPurple ? 'img/war/ally_purple.png' : 'img/war/ally_green.png');
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (s.parachuteTimer && s.parachuteTimer > 0) {
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath(); ctx.ellipse(sx + TILE / 2, s.visualY * TILE + TILE - 4, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(sx + 4, sy - 10); ctx.lineTo(sx + TILE / 2, sy + 4);
            ctx.moveTo(sx + TILE - 4, sy - 10); ctx.lineTo(sx + TILE / 2, sy + 4);
            ctx.stroke();
            ctx.fillStyle = isPurple ? '#a855f7' : '#84cc16';
            ctx.fillRect(sx + 2, sy - 18, TILE - 4, 8);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(sx + 10, sy - 18, TILE - 20, 8);
        }
        if (allyImg && allyImg.complete && allyImg.naturalWidth > 0) {
            ctx.drawImage(allyImg, sx, sy, TILE, TILE);
        } else {
            ctx.fillStyle = isPurple ? '#7e22ce' : '#4d7c0f';
            ctx.fillRect(sx + 4, sy + 6, TILE - 8, TILE - 8);
        }
        if (s.skillTimer > 0) {
            ctx.strokeStyle = isPurple ? '#e879f9' : '#a3e635';
            ctx.lineWidth = 2;
            ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
        }
        ctx.restore();

        // Gambar tanda Target Lock-On Radar di atas enemy yang dibidik!
        if (s.targetEnemyPos && enemies.length > 0) {
            const tx = s.targetEnemyPos.x * TILE + TILE / 2;
            const ty = s.targetEnemyPos.y * TILE + TILE / 2;
            ctx.save();
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(tx, ty, TILE * 0.48, 0, Math.PI * 2);
            ctx.moveTo(tx - 10, ty); ctx.lineTo(tx + 10, ty);
            ctx.moveTo(tx, ty - 10); ctx.lineTo(tx, ty + 10);
            ctx.stroke();
            ctx.restore();
        }
    }

    // 5. Update & Draw Ally Vehicles (Mobil & Tank)
    for (let i = allyVehicles.length - 1; i >= 0; i--) {
        const v = allyVehicles[i];
        if (typeof v.visualX !== 'number') { v.visualX = v.x; v.visualY = v.y; }
        v.visualX += (v.x - v.visualX) * lerpSpd;
        v.visualY += (v.y - v.visualY) * lerpSpd;

        if (!isGuest) {
            // Turun pakai parasut: Tank 4 detik (240 frame), Mobil 3 detik (180 frame)
            if (v.parachuteTimer && v.parachuteTimer > 0) {
                v.parachuteTimer--;
                if (v.parachuteTimer === 0) {
                    if (v.kind === 'tank') {
                        playSound('war_bomb');
                        triggerScreenShake(6, 14);
                        triggerFullPowerVfx(v.x, v.y, '#fbbf24');
                        for (let j = enemies.length - 1; j >= 0; j--) {
                            if (Math.abs(enemies[j].x - v.x) <= 1 && Math.abs(enemies[j].y - v.y) <= 1) {
                                enemies.splice(j, 1);
                                if (isSoloModeActive() && window.SoloUpgrade) window.SoloUpgrade.addXp(15);
                                playSound('die');
                            }
                        }
                    } else {
                        playSound('war_ally_deploy');
                        triggerFullPowerVfx(v.x, v.y, '#84cc16');
                    }
                }
            } else if (v.readyTimer && v.readyTimer > 0) {
                // Jeda siap tempur setelah mendarat: Tank 5 detik (300 frame), Mobil 3 detik (180 frame)
                v.readyTimer--;
            } else {
                // Jika kena rintangan -> meledak full power VFX, User & Enemy di radius ledakan ikut mati!
                if (isTileHazardousForAlly(v.x, v.y)) {
                    playSound('war_bomb');
                    triggerScreenShake(6, 14);
                    triggerFullPowerVfx(v.x, v.y, v.kind === 'tank' ? '#fbbf24' : '#ff5500');
                    spawnFloatingText(v.x, v.y, v.kind === 'tank' ? 'TANK MELEDAK!' : 'MOBIL MELEDAK!', '#ff4444');
                    for (let j = enemies.length - 1; j >= 0; j--) {
                        if (Math.abs(enemies[j].x - v.x) <= 1 && Math.abs(enemies[j].y - v.y) <= 1) {
                            enemies.splice(j, 1);
                            if (isSoloModeActive() && window.SoloUpgrade) window.SoloUpgrade.addXp(15);
                            playSound('die');
                        }
                    }
                    if (Math.abs(player.x - v.x) <= 1 && Math.abs(player.y - v.y) <= 1 && activeEffectType !== 'shield' && soloSpawnShieldTimer <= 0) {
                        gameOver('explosion');
                    }
                    if (isMultiplayer && player2.alive && Math.abs(player2.x - v.x) <= 1 && Math.abs(player2.y - v.y) <= 1 && activeEffectType !== 'shield') {
                        p2Eliminate('explosion');
                    }
                    allyVehicles.splice(i, 1);
                    continue;
                }

                // Tank melindas enemy di petak yang sama -> enemy mati!
                if (v.kind === 'tank') {
                    for (let j = enemies.length - 1; j >= 0; j--) {
                        if (enemies[j].x === v.x && enemies[j].y === v.y) {
                            enemies.splice(j, 1);
                            triggerFullPowerVfx(v.x, v.y, '#fbbf24');
                            if (isSoloModeActive() && window.SoloUpgrade) window.SoloUpgrade.addXp(15);
                            playSound('die');
                        }
                    }
                }

                // Gerak lebih lambat (Tank: 44 frame, Mobil: 34 frame)
                v.moveTimer++;
                const moveThreshold = v.kind === 'tank' ? 44 : 34;
                if (v.moveTimer >= Math.max(10, Math.round(moveThreshold / spd))) {
                    v.moveTimer = 0;
                    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
                    let distToEnemy = 99;
                    if (enemies.length > 0) {
                        let t = enemies[0];
                        let bestD = Math.abs(t.x - v.x) + Math.abs(t.y - v.y);
                        for (let k = 1; k < enemies.length; k++) {
                            const d = Math.abs(enemies[k].x - v.x) + Math.abs(enemies[k].y - v.y);
                            if (d < bestD) { bestD = d; t = enemies[k]; }
                        }
                        distToEnemy = bestD;
                        const dx = Math.abs(t.x - v.x) >= Math.abs(t.y - v.y) ? Math.sign(t.x - v.x) : 0;
                        const dy = dx === 0 ? Math.sign(t.y - v.y) : 0;
                        if (dx !== 0 || dy !== 0) { v.dirX = dx; v.dirY = dy; }
                    }
                    if (distToEnemy > 2) {
                        const nx = v.x + v.dirX, ny = v.y + v.dirY;
                        if (nx >= 1 && nx < COLS - 1 && ny >= 1 && ny < ROWS - 1 && map[ny] && map[ny][nx] !== 1) {
                            v.x = nx; v.y = ny;
                            if (typeof window.triggerVfxEffect === 'function') {
                                window.triggerVfxEffect('saw_trail', v.x, v.y, v.kind === 'tank' ? '#fbbf24' : '#84cc16');
                            }
                        } else {
                            const d = dirs[Math.floor(Math.random() * dirs.length)];
                            v.dirX = d[0]; v.dirY = d[1];
                        }
                    }
                }

                // Berhenti menembak jika semua enemy sudah mati!
                v.fireTimer--;
                if (v.fireTimer <= 0 && enemies.length > 0) {
                    v.fireTimer = v.kind === 'tank' ? 110 : 85;
                    if (v.dirX !== 0 || v.dirY !== 0) {
                        if (v.kind === 'tank') {
                            playerBullets.push({ x: v.x, y: v.y, vx: v.dirX, vy: v.dirY, source: 'tank', breakWall: true, age: 0 });
                            playSound('war_tank_shoot');
                            triggerFullPowerVfx(v.x, v.y, '#fbbf24');
                        } else {
                            playerBullets.push({ x: v.x, y: v.y, vx: v.dirX, vy: v.dirY, source: 'vehicle_car', breakWall: false, age: 0 });
                            playSound('war_car_shoot');
                            triggerFullPowerVfx(v.x, v.y, '#ef4444');
                        }
                    }
                }
            }
        }

        const vx = v.visualX * TILE;
        const vDropY = (v.parachuteTimer && v.parachuteTimer > 0) ? -(v.parachuteTimer / (v.kind === 'tank' ? 240 : 180)) * 48 : 0;
        const vy = v.visualY * TILE + vDropY;
        const vFrame = Math.floor(frameCount / 4) % 2;
        const vImg = getCustomIconImg((v.kind === 'tank' ? 'img/war/tank_' : 'img/war/car_') + vFrame + '.png');
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (v.parachuteTimer && v.parachuteTimer > 0) {
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath(); ctx.ellipse(vx + TILE / 2, v.visualY * TILE + TILE - 3, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(vx + 2, vy - 12); ctx.lineTo(vx + TILE / 2, vy + 4);
            ctx.moveTo(vx + TILE - 2, vy - 12); ctx.lineTo(vx + TILE / 2, vy + 4);
            ctx.stroke();
            ctx.fillStyle = v.kind === 'tank' ? '#d97706' : '#65a30d';
            ctx.fillRect(vx - 2, vy - 22, TILE + 4, 10);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(vx + 9, vy - 22, TILE - 18, 10);
        }
        if (vImg && vImg.complete && vImg.naturalWidth > 0) {
            ctx.translate(vx + TILE / 2, vy + TILE / 2);
            if (v.dirX === -1) ctx.scale(-1, 1);
            else if (v.dirY === 1) ctx.rotate(Math.PI / 2);
            else if (v.dirY === -1) ctx.rotate(-Math.PI / 2);
            ctx.drawImage(vImg, -TILE / 2, -TILE / 2, TILE, TILE);
        } else {
            ctx.fillStyle = v.kind === 'tank' ? '#3f6212' : '#4d7c0f';
            ctx.fillRect(vx + 3, vy + 7, TILE - 6, TILE - 14);
        }
        ctx.restore();
    }
}

function playWarCombatSFX(kind) {
            try {
                if (audioCtx.state === 'suspended') audioCtx.resume();
                const now = audioCtx.currentTime;

                // Helper noise burst untuk ledakan / tembakan / radio perang
                const emitNoise = (dur, freq, q, vol, delay = 0) => {
                    const bufSize = Math.floor(audioCtx.sampleRate * dur);
                    const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
                    const data = buf.getChannelData(0);
                    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
                    const src = audioCtx.createBufferSource();
                    src.buffer = buf;
                    const filter = audioCtx.createBiquadFilter();
                    filter.type = 'bandpass';
                    filter.frequency.setValueAtTime(freq, now + delay);
                    filter.Q.setValueAtTime(q, now + delay);
                    const g = audioCtx.createGain();
                    g.gain.setValueAtTime(vol, now + delay);
                    g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
                    src.connect(filter);
                    filter.connect(g);
                    g.connect(audioCtx.destination);
                    src.start(now + delay);
                };

                if (kind === 'user_card') {
                    // Radio taktis militer + terompet komando singkat
                    emitNoise(0.08, 2400, 3.0, 0.25, 0);
                    const osc = audioCtx.createOscillator();
                    const g = audioCtx.createGain();
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(220, now + 0.04);
                    osc.frequency.exponentialRampToValueAtTime(440, now + 0.22);
                    g.gain.setValueAtTime(0.18, now + 0.04);
                    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
                    osc.connect(g); g.connect(audioCtx.destination);
                    osc.start(now + 0.04); osc.stop(now + 0.3);
                } else if (kind === 'enemy_card') {
                    // Sirine perang + dentuman artileri musuh
                    emitNoise(0.28, 180, 1.2, 0.45, 0);
                    const osc = audioCtx.createOscillator();
                    const g = audioCtx.createGain();
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(140, now);
                    osc.frequency.linearRampToValueAtTime(90, now + 0.35);
                    g.gain.setValueAtTime(0.22, now);
                    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
                    osc.connect(g); g.connect(audioCtx.destination);
                    osc.start(now); osc.stop(now + 0.4);
                } else if (kind === 'enemy_kill') {
                    // Tembakan berat + ledakan tumbangnya enemy
                    emitNoise(0.14, 1200, 1.5, 0.4, 0);
                    emitNoise(0.32, 140, 0.9, 0.5, 0.05);
                } else if (kind === 'player_dead') {
                    // Ledakan perang + radio terputus saat pemain terbunuh
                    emitNoise(0.45, 130, 0.8, 0.55, 0);
                    emitNoise(0.18, 2600, 4.0, 0.22, 0.12);
                }
            } catch (e) { }
        }


        function playOscillatorFallback(type) {
            if (audioCtx.state === 'suspended') audioCtx.resume();

            const osc = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();

            osc.connect(gainNode);
            gainNode.connect(audioCtx.destination);

            const now = audioCtx.currentTime;

            if (type === 'step') {
                osc.type = 'square';
                osc.frequency.setValueAtTime(100, now);
                osc.frequency.exponentialRampToValueAtTime(10, now + 0.1);
                gainNode.gain.setValueAtTime(0.5, now);
                gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
                osc.start(now); osc.stop(now + 0.1);
            }
            // --- PINK LADY SOUNDS (LOUD) ---
            else if (type === 'pink_skill') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(800, now);
                osc.frequency.linearRampToValueAtTime(1500, now + 0.2);
                osc.frequency.linearRampToValueAtTime(800, now + 0.4);

                // Volume: 1.0
                gainNode.gain.setValueAtTime(1.0, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.4);
                osc.start(now); osc.stop(now + 0.4);
            }
            else if (type === 'pink_freed' || type === 'pink_win') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(880, now);
                osc.frequency.setValueAtTime(1108, now + 0.1);
                osc.frequency.linearRampToValueAtTime(1318, now + 0.3);

                // Volume: 1.0
                gainNode.gain.setValueAtTime(1.0, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.6);
                osc.start(now); osc.stop(now + 0.6);
            }
            else if (type === 'pink_die') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.exponentialRampToValueAtTime(50, now + 0.6);

                // Volume: 0.8 (Sawtooth sangat tajam)
                gainNode.gain.setValueAtTime(0.8, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.6);
                osc.start(now); osc.stop(now + 0.6);
            }
            // --- OTHER SOUNDS ---
            else if (type === 'coin') {
                osc.type = 'sine'; osc.frequency.setValueAtTime(1000, now); osc.frequency.setValueAtTime(1500, now + 0.1);

                gainNode.gain.setValueAtTime(0.8, now);
                gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
                osc.start(now); osc.stop(now + 0.3);
            } else if (type === 'die') {
                osc.type = 'sawtooth'; osc.frequency.setValueAtTime(200, now); osc.frequency.exponentialRampToValueAtTime(10, now + 0.5);

                gainNode.gain.setValueAtTime(1.0, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.5);
                osc.start(now); osc.stop(now + 0.5);
            } else if (type === 'door') {
                osc.type = 'sine'; osc.frequency.setValueAtTime(200, now); osc.frequency.linearRampToValueAtTime(600, now + 0.5);

                gainNode.gain.setValueAtTime(1.0, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.5);
                osc.start(now); osc.stop(now + 0.5);
            } else if (type === 'win') {
                osc.type = 'triangle'; osc.frequency.setValueAtTime(400, now); osc.frequency.setValueAtTime(1000, now + 0.4);

                gainNode.gain.setValueAtTime(1.0, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 1);
                osc.start(now); osc.stop(now + 1);
            } else if (type === 'powerup') {
                osc.type = 'sine'; osc.frequency.setValueAtTime(200, now); osc.frequency.setValueAtTime(800, now + 0.2);

                gainNode.gain.setValueAtTime(1.0, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.3);
                osc.start(now); osc.stop(now + 0.3);
            } else if (type === 'laser' || type === 'gunshot') {
                osc.type = 'sawtooth'; osc.frequency.setValueAtTime(800, now); osc.frequency.exponentialRampToValueAtTime(100, now + 0.2);

                gainNode.gain.setValueAtTime(0.5, now); // 0.5 cukup untuk laser karena tajam
                gainNode.gain.linearRampToValueAtTime(0, now + 0.2);
                osc.start(now); osc.stop(now + 0.2);
            } else if (type === 'eraser') {
                osc.type = 'square'; osc.frequency.setValueAtTime(50, now); osc.frequency.linearRampToValueAtTime(800, now + 0.5);

                gainNode.gain.setValueAtTime(0.6, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.5);
                osc.start(now); osc.stop(now + 0.5);
            } else if (type === 'clisk') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(920, now);
                osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
                gainNode.gain.setValueAtTime(0.28, now);
                gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
                osc.start(now); osc.stop(now + 0.05);
            } else if (type === 'card_flip') {
                osc.type = 'sine'; osc.frequency.setValueAtTime(200, now); osc.frequency.linearRampToValueAtTime(400, now + 0.2);

                gainNode.gain.setValueAtTime(1.0, now);
                gainNode.gain.linearRampToValueAtTime(0, now + 0.2);
                osc.start(now); osc.stop(now + 0.2);
            } else {
                osc.type = 'sine'; osc.frequency.setValueAtTime(440, now);
                gainNode.gain.setValueAtTime(1.0, now);
                gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
                osc.start(now); osc.stop(now + 0.1);
            }
        }

        function toggleLanguage() {
            playSound('powerup');
            activeEffectIcon = "Audio: MP3";
            activeEffectTimer = 60;
            activeEffectType = 'system_msg';
        }

        function triggerMobileAction() {
            if (!isGameRunning || isPaused) return;
            if (coopRouter.active && coopRouter.connectionLost) return;
            if (coopRouter.active && coopRouter.role === 'guest') {
                syncCoopRouterGuest(true);
                return;
            }
            if (ammo > 0) {
                shootGun();
            } else {
                activatePassive();
            }
        }

        let cardQueue = [];

        // --- CARD ANIMATION TRIGGER WITH CALLBACK & QUEUE ---
        function triggerCardAnimation(source, effectName, callback) {
            if (cardState.active) {
                if (cardQueue.length < 4) {
                    cardQueue.push({ source, effectName, callback });
                }
                return;
            }

            gameState = 'CARD_ANIMATION';

            const profile = (source === 'Enemy' && ENEMY_SKILL_PROFILES[effectName])
                ? ENEMY_SKILL_PROFILES[effectName]
                : (PASSIVE_TYPES.find(p => p.effect === effectName) || ENEMY_SKILL_PROFILES[effectName] || {
                    name: (effectName || 'SKILL').toUpperCase(),
                    icon: '⚡',
                    color: source === 'Enemy' ? '#ff2a2a' : '#ffd700',
                    charName: source === 'Enemy' ? 'Shadow' : 'Commander',
                    charImg: 'assets/chat/amel/amel.png'
                });

            cardState.active = true;
            cardState.timer = 120;
            cardState.scale = 0;
            cardState.alpha = 0;
            cardState.scaleX = 1;
            cardState.effectTriggered = false;
            cardState.source = source;
            cardState.skillEffect = effectName;
            cardState.skillName = profile.name || (effectName || 'SKILL').toUpperCase();
            cardState.skillIcon = profile.icon || '';
            cardState.skillIconImg = preloadSkillIconImage(profile.iconImg || ('img/skills/' + effectName + '.png'));
            cardState.cardColor = profile.color || (source === 'Enemy' ? '#ff2a2a' : '#ffd700');
            cardState.charName = profile.charName || 'Commander';
            cardState.charImg = preloadCharacterImage(profile.charImg) || cardState.frontImg;
            cardState.callback = callback;

            cardState.frontImg.src = 'img/cards/' + effectName + '.png';
            playSound('card_flip');

            if (coopRouter && coopRouter.active && coopRouter.role === 'host') {
                coopRouter.localCardSeq = (coopRouter.localCardSeq || 0) + 1;
                coopRouter.cardEvents.push({ seq: coopRouter.localCardSeq, source, effectName });
                if (coopRouter.cardEvents.length > 4) coopRouter.cardEvents.shift();
                syncCoopRouterHost(true);
            }
        }

        function createFootprint(x, y) {
            footprints.push({
                x: x * TILE + TILE / 2,
                y: y * TILE + TILE / 2,
                life: 120,
                maxLife: 120,
                rotation: Math.random() * 0.2 - 0.1
            });
        }

        function drawFootprints() {
            for (let i = footprints.length - 1; i >= 0; i--) {
                let fp = footprints[i];
                ctx.globalAlpha = fp.life / fp.maxLife * 0.5;

                ctx.save();
                ctx.translate(fp.x, fp.y);
                ctx.rotate(fp.rotation);

                ctx.fillStyle = "#000000";

                ctx.beginPath();
                ctx.ellipse(-6, 8, 4, 2, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.beginPath();
                ctx.ellipse(6, 8, 4, 2, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.restore();

                fp.life--;
                if (fp.life <= 0) footprints.splice(i, 1);
            }
            ctx.globalAlpha = 1.0;
        }

        function createParticles(x, y, color, count, type = 'explosion') {
            const q = window.graphicsQuality || 'high';
            const mult = q === 'very_high' ? 2.2 : (q === 'medium' ? 0.7 : (q === 'low' ? 0.35 : 1.0));
            const finalCount = Math.max(1, Math.round(count * mult));
            for (let i = 0; i < finalCount; i++) {
                let vx, vy, life, size;

                if (type === 'step') {
                    vx = (Math.random() - 0.5) * 4;
                    vy = (Math.random() * -1) - 0.5;
                    life = 20 + Math.random() * 10;
                    size = (Math.random() * 4 + 2) * (q === 'very_high' ? 1.25 : 1);
                } else {
                    vx = (Math.random() - 0.5) * (q === 'very_high' ? 7.5 : 6);
                    vy = (Math.random() - 0.5) * (q === 'very_high' ? 7.5 : 6);
                    life = (30 + Math.random() * 20) * (q === 'very_high' ? 1.2 : 1);
                    size = (Math.random() * 4 + 2) * (q === 'very_high' ? 1.3 : 1);
                }

                particles.push({
                    x: x, y: y, vx: vx, vy: vy,
                    life: life, color: color, size: size, type: type
                });
            }
        }

        function drawParticles() {
            const isUltra = (window.graphicsQuality === 'very_high');
            if (isUltra) {
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
            }
            for (let i = particles.length - 1; i >= 0; i--) {
                let p = particles[i];
                ctx.fillStyle = p.color;
                if (isUltra) {
                    ctx.shadowColor = p.color;
                    ctx.shadowBlur = 10;
                }

                if (p.type === 'step') {
                    ctx.globalAlpha = p.life / 30;
                    let currentSize = p.size + (30 - p.life) * 0.1;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, currentSize, 0, Math.PI * 2);
                    ctx.fill();

                    p.x += p.vx;
                    p.y += p.vy;
                    p.vx *= 0.9;
                    p.vy *= 0.9;
                }
                else if (p.type === 'sparkle') {
                    ctx.globalAlpha = p.life / 30;
                    ctx.fillRect(p.x, p.y, p.size, p.size);
                    p.y -= 1;
                } else {
                    ctx.globalAlpha = p.life / 50;
                    ctx.fillRect(p.x, p.y, p.size, p.size);
                    p.x += p.vx; p.y += p.vy;
                    p.vx *= 0.95; p.vy *= 0.95;
                }

                p.life--;
                if (p.life <= 0) particles.splice(i, 1);
            }
            ctx.globalAlpha = 1.0;
            if (isUltra) ctx.restore();
        }

        function createSkillAnimation(x, y, color, style = 'ring', extra = {}) {
            if (coopRouter && coopRouter.active && coopRouter.role === 'host') {
                coopRouter.localFxSeq = (coopRouter.localFxSeq || 0) + 1;
                coopRouter.fxEvents.push({ seq: coopRouter.localFxSeq, kind: 'skill', x, y, color, style, extra });
                if (coopRouter.fxEvents.length > 10) coopRouter.fxEvents.shift();
            }
            const q = window.graphicsQuality || 'high';
            const maxRadius = (extra.maxRadius || TILE * 2.2) * (q === 'low' ? 0.75 : (q === 'very_high' ? 1.15 : 1.0));
            skillAnimations.push({
                x: x * TILE + TILE / 2,
                y: y * TILE + TILE / 2,
                radius: 4,
                maxRadius: maxRadius,
                alpha: 1.0,
                color: color,
                style: style,
                extra: extra,
                life: extra.life || 32,
                maxLife: extra.life || 32
            });
        }

        const _activeLightFlashes = [];
        function addLightFlash(px, py, radius, inner, mid, life = 24) {
            const q = window.graphicsQuality || 'high';
            if (q === 'low') return;
            const radScale = q === 'very_high' ? 1.45 : (q === 'medium' ? 0.8 : 1.0);
            const lifeScale = q === 'very_high' ? 1.25 : 1.0;
            const finalLife = Math.round(life * lifeScale);
            _activeLightFlashes.push({
                x: px,
                y: py,
                radius: radius * radScale,
                inner,
                mid,
                life: finalLife,
                maxLife: finalLife
            });
        }

        function spawnFloatingText(x, y, text, color) {
            if (coopRouter && coopRouter.active && coopRouter.role === 'host') {
                coopRouter.localFxSeq = (coopRouter.localFxSeq || 0) + 1;
                coopRouter.fxEvents.push({ seq: coopRouter.localFxSeq, kind: 'text', x, y, text, color });
                if (coopRouter.fxEvents.length > 10) coopRouter.fxEvents.shift();
            }
            floatingTexts.push({
                px: x * TILE + TILE / 2,
                py: y * TILE,
                text: text,
                color: color || "#fff",
                life: 60,
                maxLife: 60
            });
        }

        function drawFloatingTexts() {
            for (let i = floatingTexts.length - 1; i >= 0; i--) {
                let t = floatingTexts[i];
                ctx.save();
                ctx.globalAlpha = t.life / 30;
                if (ctx.globalAlpha > 1) ctx.globalAlpha = 1;
                ctx.font = "bold 14px Arial";
                ctx.textAlign = "center";
                ctx.fillStyle = t.color;
                ctx.strokeStyle = "black";
                ctx.lineWidth = 3;
                ctx.strokeText(t.text, t.px, t.py);
                ctx.fillText(t.text, t.px, t.py);
                ctx.restore();
                t.py -= 0.5;
                t.life--;
                if (t.life <= 0) floatingTexts.splice(i, 1);
            }
        }

        function drawAnimations() {
            for (let i = skillAnimations.length - 1; i >= 0; i--) {
                const anim = skillAnimations[i];
                const progress = 1 - (anim.life / (anim.maxLife || 32));
                ctx.save();
                ctx.globalAlpha = Math.max(0, anim.alpha);
                ctx.strokeStyle = anim.color;
                ctx.fillStyle = anim.color;

                if (anim.style === 'lightning' && anim.extra && anim.extra.tx !== undefined) {
                    // Jagged electric bolt from (anim.x, anim.y) to (tx, ty)
                    const tx = anim.extra.tx;
                    const ty = anim.extra.ty;
                    ctx.lineWidth = 3;
                    ctx.shadowColor = anim.color;
                    ctx.shadowBlur = 10;
                    ctx.beginPath();
                    ctx.moveTo(anim.x, anim.y);
                    const segments = 6;
                    for (let s = 1; s < segments; s++) {
                        const t = s / segments;
                        const jx = anim.x + (tx - anim.x) * t + (Math.random() - 0.5) * 14;
                        const jy = anim.y + (ty - anim.y) * t + (Math.random() - 0.5) * 14;
                        ctx.lineTo(jx, jy);
                    }
                    ctx.lineTo(tx, ty);
                    ctx.stroke();
                } else if (anim.style === 'starburst') {
                    // Golden/Neon starburst rays (key collect, unlock)
                    const rays = anim.extra.rays || 8;
                    ctx.lineWidth = 2.5;
                    ctx.shadowColor = anim.color;
                    ctx.shadowBlur = 8;
                    for (let r = 0; r < rays; r++) {
                        const ang = (r / rays) * Math.PI * 2 + progress * 1.4;
                        const rIn = anim.radius * 0.35;
                        const rOut = anim.radius;
                        ctx.beginPath();
                        ctx.moveTo(anim.x + Math.cos(ang) * rIn, anim.y + Math.sin(ang) * rIn);
                        ctx.lineTo(anim.x + Math.cos(ang) * rOut, anim.y + Math.sin(ang) * rOut);
                        ctx.stroke();
                    }
                    ctx.beginPath();
                    ctx.arc(anim.x, anim.y, anim.radius * 0.75, 0, Math.PI * 2);
                    ctx.stroke();
                } else if (anim.style === 'spiral') {
                    // Hypnotic spiral (confuse / portal)
                    ctx.lineWidth = 2.5;
                    ctx.beginPath();
                    for (let a = 0; a < Math.PI * 4; a += 0.35) {
                        const sr = (a / (Math.PI * 4)) * anim.radius;
                        const ang = a + progress * 6;
                        const sx = anim.x + Math.cos(ang) * sr;
                        const sy = anim.y + Math.sin(ang) * sr;
                        if (a === 0) ctx.moveTo(sx, sy);
                        else ctx.lineTo(sx, sy);
                    }
                    ctx.stroke();
                } else if (anim.style === 'frost') {
                    // 6-pointed frost crystal + ring
                    ctx.lineWidth = 2;
                    ctx.shadowColor = '#00ffff';
                    ctx.shadowBlur = 8;
                    for (let k = 0; k < 6; k++) {
                        const ang = (k / 6) * Math.PI * 2 + progress * 0.6;
                        ctx.beginPath();
                        ctx.moveTo(anim.x, anim.y);
                        ctx.lineTo(anim.x + Math.cos(ang) * anim.radius, anim.y + Math.sin(ang) * anim.radius);
                        ctx.stroke();
                    }
                    ctx.beginPath();
                    ctx.arc(anim.x, anim.y, anim.radius * 0.8, 0, Math.PI * 2);
                    ctx.stroke();
                } else if (anim.style === 'inward') {
                    // Magnetic / inward pull ring
                    const r = Math.max(4, anim.maxRadius * (1 - progress));
                    ctx.lineWidth = 2.5;
                    ctx.setLineDash([5, 4]);
                    ctx.beginPath();
                    ctx.arc(anim.x, anim.y, r, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.setLineDash([]);
                } else if (anim.style === 'matrix') {
                    // Digital expanding square grid (hack)
                    const half = anim.radius * 0.9;
                    ctx.lineWidth = 2;
                    ctx.strokeRect(anim.x - half, anim.y - half, half * 2, half * 2);
                    ctx.strokeRect(anim.x - half * 0.5, anim.y - half * 0.5, half, half);
                } else if (anim.style === 'clock') {
                    // Time-stop clockwork wave
                    ctx.lineWidth = 2.5;
                    ctx.beginPath();
                    ctx.arc(anim.x, anim.y, anim.radius, 0, Math.PI * 2);
                    ctx.stroke();
                    const handAng = progress * Math.PI * 4;
                    ctx.beginPath();
                    ctx.moveTo(anim.x, anim.y);
                    ctx.lineTo(anim.x + Math.cos(handAng) * anim.radius * 0.8, anim.y + Math.sin(handAng) * anim.radius * 0.8);
                    ctx.stroke();
                } else {
                    // Default expanding shockwave ring
                    ctx.lineWidth = anim.extra?.lineWidth || 3;
                    ctx.shadowColor = anim.color;
                    ctx.shadowBlur = 6;
                    ctx.beginPath();
                    ctx.arc(anim.x, anim.y, anim.radius, 0, Math.PI * 2);
                    ctx.stroke();
                }

                ctx.restore();
                const speed = (anim.maxRadius - 4) / (anim.maxLife || 32);
                anim.radius += Math.max(1.5, speed);
                anim.alpha = anim.life / (anim.maxLife || 32);
                anim.life--;
                if (anim.life <= 0) skillAnimations.splice(i, 1);
            }
            ctx.globalAlpha = 1.0;
        }

        // --- CARD ANIMATION DRAW (Original Card + Character Unleashing Skill & Effects, Non-Cropped) ---
        let _lastCardAnimTs = 0;
        function drawCardAnimation() {
            if (!cardState.active) return;

            let t = 120 - cardState.timer;
            let showFront = false;
            let revealProgress = 0;

            if (t < 20) {
                let progress = t / 20;
                cardState.scale = progress;
                cardState.alpha = progress;
                cardState.scaleX = 1;
            }
            else if (t < 50) {
                cardState.scale = 1.0;
                cardState.alpha = 1.0;
                let flipProgress = (t - 20) / 30;
                cardState.scaleX = Math.abs(Math.cos(flipProgress * Math.PI));
                if (flipProgress > 0.5) {
                    showFront = true;
                    revealProgress = (flipProgress - 0.5) * 2;
                }
            }
            else if (t < 100) {
                showFront = true;
                revealProgress = 1;
                cardState.scaleX = 1;
                cardState.scale = 1.0 + (Math.sin(t * 0.12) * 0.02);
            }
            else {
                let fadeOut = (120 - t) / 20;
                showFront = true;
                revealProgress = 1;
                cardState.scaleX = 1;
                cardState.scale = 1.0 + (1 - fadeOut) * 0.10;
                cardState.alpha = fadeOut;
            }

            const cx = canvas.width / 2;
            const cy = canvas.height / 2 + 4;
            const isEnemy = cardState.source === 'Enemy';
            const accent = isEnemy ? '#ff3b5c' : (cardState.cardColor || '#ffd700');

            // Langsung keluarkan suara & efek tepat saat kartu terbuka
            if (showFront && !cardState.effectTriggered) {
                cardState.effectTriggered = true;
                if (cardState.skillEffect) {
                    playSound(isEnemy ? ('enemy_' + cardState.skillEffect) : cardState.skillEffect);
                }
                createParticles(cx + 35, cy, accent, 24, 'spark');
                createParticles(cx, cy, '#ffffff', 12, 'spark');
                addLightFlash(cx, cy, TILE * 6.0, accent, 'rgba(255,255,255,0.2)', 32);
            }

            // Safe dimensions inside 360x360 canvas for both laptop & mobile
            const cardW = Math.min(148, canvas.width * 0.42);
            const cardH = Math.min(206, canvas.height * 0.58);
            const halfW = cardW / 2;
            const halfH = cardH / 2;

            ctx.save();
            ctx.fillStyle = `rgba(0, 0, 12, ${(0.52 * cardState.alpha).toFixed(3)})`;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.translate(cx, cy);
            ctx.scale(cardState.scale * cardState.scaleX, cardState.scale);
            ctx.globalAlpha = cardState.alpha;

            if (!showFront) {
                ctx.shadowColor = accent;
                ctx.shadowBlur = 24;
                try {
                    if (cardState.backImg.complete && cardState.backImg.naturalHeight !== 0) {
                        ctx.drawImage(cardState.backImg, -halfW, -halfH, cardW, cardH);
                    } else {
                        ctx.fillStyle = isEnemy ? '#300' : '#120824';
                        ctx.fillRect(-halfW, -halfH, cardW, cardH);
                    }
                } catch (e) { }
                ctx.strokeStyle = accent;
                ctx.lineWidth = 3;
                ctx.strokeRect(-halfW, -halfH, cardW, cardH);
            } else {
                // 1. Skill energy aura & rays behind the card + character
                ctx.save();
                const auraGrad = ctx.createRadialGradient(18, 0, 10, 18, 0, 130);
                auraGrad.addColorStop(0, accent);
                auraGrad.addColorStop(0.45, 'rgba(255,255,255,0.12)');
                auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.globalAlpha = cardState.alpha * 0.55;
                ctx.fillStyle = auraGrad;
                ctx.beginPath();
                ctx.arc(18, 0, 130, 0, Math.PI * 2);
                ctx.fill();

                // Rotating skill rays
                ctx.strokeStyle = accent;
                ctx.lineWidth = 2;
                for (let r = 0; r < 8; r++) {
                    const ang = (r / 8) * Math.PI * 2 + t * 0.05;
                    ctx.beginPath();
                    ctx.moveTo(18 + Math.cos(ang) * 32, Math.sin(ang) * 32);
                    ctx.lineTo(18 + Math.cos(ang) * (92 + Math.sin(t * 0.2 + r) * 14), Math.sin(ang) * (92 + Math.sin(t * 0.2 + r) * 14));
                    ctx.stroke();
                }
                ctx.restore();

                // 2. Original Card Artwork (img/cards/<effect>.png) positioned cleanly on the left
                const cardOffsetX = -38;
                ctx.save();
                ctx.translate(cardOffsetX, 0);
                ctx.shadowColor = accent;
                ctx.shadowBlur = 20;
                if (cardState.frontImg.complete && cardState.frontImg.naturalWidth > 0 && cardState.frontImg.naturalHeight > 0) {
                    const ratio = Math.min(cardW / cardState.frontImg.naturalWidth, cardH / cardState.frontImg.naturalHeight);
                    const dw = cardState.frontImg.naturalWidth * ratio;
                    const dh = cardState.frontImg.naturalHeight * ratio;
                    ctx.drawImage(cardState.frontImg, -dw / 2, -dh / 2, dw, dh);
                    ctx.strokeStyle = accent;
                    ctx.lineWidth = 2.5;
                    ctx.strokeRect(-dw / 2, -dh / 2, dw, dh);
                } else {
                    ctx.fillStyle = isEnemy ? '#300' : '#1a1a2e';
                    ctx.fillRect(-halfW, -halfH, cardW, cardH);
                    ctx.strokeStyle = accent;
                    ctx.lineWidth = 3;
                    ctx.strokeRect(-halfW, -halfH, cardW, cardH);
                    ctx.fillStyle = '#fff';
                    ctx.textAlign = 'center';
                    ctx.font = 'bold 16px Arial';
                    ctx.fillText(cardState.skillName, 0, 0, cardW - 12);
                }
                ctx.restore();

                // 3. Character from assets/chat emerging to unleash the skill (right/front, contain-fit, never cropped)
                const charImg = cardState.charImg;
                const charSlideX = 48 + (1 - revealProgress) * 28;
                const charBoxW = Math.min(130, canvas.width * 0.36);
                const charBoxH = Math.min(175, canvas.height * 0.49);

                if (charImg && charImg.complete && charImg.naturalWidth > 0 && charImg.naturalHeight > 0) {
                    const cRatio = Math.min(charBoxW / charImg.naturalWidth, charBoxH / charImg.naturalHeight);
                    const cw = charImg.naturalWidth * cRatio;
                    const ch = charImg.naturalHeight * cRatio;
                    ctx.save();
                    ctx.shadowColor = accent;
                    ctx.shadowBlur = 18;
                    ctx.drawImage(charImg, charSlideX - cw / 2, -ch / 2 + 6, cw, ch);
                    ctx.restore();
                }

                // 4. Skill casting burst ring & orbiting orbs around character
                ctx.save();
                ctx.strokeStyle = accent;
                ctx.lineWidth = 2.5;
                const ringR = 26 + ((t * 2.2) % 44);
                ctx.globalAlpha = cardState.alpha * Math.max(0, 1 - (ringR - 26) / 44);
                ctx.beginPath();
                ctx.arc(charSlideX, 0, ringR, 0, Math.PI * 2);
                ctx.stroke();

                ctx.globalAlpha = cardState.alpha;
                for (let o = 0; o < 4; o++) {
                    const oa = t * 0.16 + o * (Math.PI / 2);
                    ctx.fillStyle = o % 2 === 0 ? accent : '#ffffff';
                    ctx.beginPath();
                    ctx.arc(charSlideX + Math.cos(oa) * 38, Math.sin(oa) * 38, 4, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();

                // 5. Bottom Character & Skill Nameplate (guaranteed inside 360x360 canvas)
                ctx.save();
                ctx.shadowBlur = 0;
                // Clamp nameplate box agar tidak keluar canvas bawah
                const nameplateY = Math.min(canvas.height / 2 - 50, halfH + 10);
                ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
                ctx.fillRect(-150, nameplateY, 300, 42);
                ctx.strokeStyle = accent;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(-150, nameplateY, 300, 42);

                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = isEnemy ? '#ff99aa' : '#00f3ff';
                ctx.font = 'bold 12px Arial';
                // Clamp nameplate agar tidak keluar canvas bawah
                const nameY1 = nameplateY + 12;
                const nameY2 = nameplateY + 28;
                ctx.fillText(cardState.charName.toUpperCase(), 0, nameY1, 286);

                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 13px Arial';
                const sImg = cardState.skillIconImg;
                if (sImg && sImg.complete && sImg.naturalWidth > 0) {
                    const tw = Math.min(220, ctx.measureText(cardState.skillName).width);
                    const iconSize = 18;
                    const totalW = iconSize + 6 + tw;
                    const startX = -totalW / 2;
                    ctx.drawImage(sImg, startX, nameY2 - iconSize / 2, iconSize, iconSize);
                    ctx.textAlign = 'left';
                    ctx.fillText(cardState.skillName, startX + iconSize + 6, nameY2, 240);
                    ctx.textAlign = 'center';
                } else {
                    ctx.fillText(cardState.skillName, 0, nameY2, 286);
                }
                ctx.restore();
            }

            // Top Header Banner (always inside canvas bounds)
            ctx.shadowBlur = 0;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = isEnemy ? '#ff4d6d' : '#ffd700';
            ctx.font = 'bold 17px Arial';
            ctx.strokeStyle = 'black';
            ctx.lineWidth = 4;
            const headerText = cardState.source.toUpperCase() + ' SKILL';
            // Pastikan header tidak keluar dari canvas atas (koordinat relatif dari cx,cy = canvas center)
            const headerY = -halfH - 22;
            ctx.strokeText(headerText, 0, headerY);
            ctx.fillText(headerText, 0, headerY);

            ctx.restore();

            const nowCardTs = performance.now();
            const cardDt = _lastCardAnimTs > 0 ? Math.min(2.5, Math.max(0.4, (nowCardTs - _lastCardAnimTs) / 16.667)) : 1;
            _lastCardAnimTs = nowCardTs;
            cardState.timer -= cardDt;

            if (cardState.timer <= 0) {
                _lastCardAnimTs = 0;
                const cb = cardState.callback;
                cardState.active = false;
                cardState.callback = null;
                // Hanya reset ke PLAYING jika masih dalam CARD_ANIMATION state
                if (gameState === 'CARD_ANIMATION') {
                    gameState = 'PLAYING';
                }

                if (cb) {
                    try {
                        cb();
                    } catch (err) {
                        console.error('Card skill callback error:', err);
                    }
                }

                if (cardQueue.length > 0 && isGameRunning) {
                    const next = cardQueue.shift();
                    triggerCardAnimation(next.source, next.effectName, next.callback);
                }
            }
        }

        function backToMenu() {
            leaveCoopRouter();
            if (typeof updateGameOverTryAgainUI === 'function') updateGameOverTryAgainUI();
            isGameRunning = false;
            isPaused = false;
            gameState = 'PLAYING';
            cardQueue = [];
            cardState.active = false;
            cardState.callback = null;
            document.getElementById('menuScreen').classList.remove('hidden');
            document.getElementById('editorScreen').classList.add('hidden');
            document.getElementById('codeEditorScreen').classList.add('hidden');
            document.getElementById('galleryScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            document.getElementById('settingsScreen').classList.add('hidden');
            document.getElementById('controlEditorScreen').classList.add('hidden');
            document.getElementById('pauseScreen').classList.add('hidden');
            document.getElementById('skinDetailScreen').classList.add('hidden');

            // HIDE MOBILE GUN BTN
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "none";
        }

        function togglePause() {
            if (!isGameRunning && !isPaused) return;
            if (isPaused) {
                isPaused = false;
                isGameRunning = true;
                document.getElementById('pauseScreen').classList.add('hidden');
                gameLoop();
            } else {
                isPaused = true;
                isGameRunning = false;
                document.getElementById('pauseScreen').classList.remove('hidden');
            }
        }

        function newGame() {
            soloMode = 'classic';
            passiveAbility = null;
            passiveSlots = [];
            passiveAbility2 = null;
            passiveSlots2 = [];
            activeEffectType = null;
            activeEffectTimer = 0;
            if (window.saveUserProgress) window.saveUserProgress(1, null, 0);
            startGame();
        }

        function startTimeAttackGame() {
            leaveCoopRouter();
            soloMode = 'time_attack';
            soloTimeFrames = 3600; // 60 detik
            isMultiplayer = false;
            multiplayerMode = 'coop';
            passiveAbility = null;
            passiveSlots = [];
            passiveAbility2 = null;
            passiveSlots2 = [];
            level = 1;
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            startLevel();
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
        }

        function startSurvivalRushGame() {
            leaveCoopRouter();
            soloMode = 'survival_rush';
            soloRunScore = 0;
            isMultiplayer = false;
            multiplayerMode = 'coop';
            passiveAbility = null;
            passiveSlots = [];
            passiveAbility2 = null;
            passiveSlots2 = [];
            level = 1;
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            startLevel();
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
        }

        function startSoloSwapGame() {
            leaveCoopRouter();
            soloMode = 'solo_swap';
            soloSwapIsEnemy = false;
            soloSwapTimer = 600 + Math.floor(Math.random() * 300);
            hunterSkillType = null;
            hunterSkillTimer = 0;
            hunterSkillCooldown = 0;
            soloRunScore = 0;
            isMultiplayer = false;
            multiplayerMode = 'coop';
            passiveAbility = null;
            passiveSlots = [];
            passiveAbility2 = null;
            passiveSlots2 = [];
            level = 1;
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            startLevel();
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
        }

        function startPhantomStealthGame() {
            leaveCoopRouter();
            soloMode = 'phantom_stealth';
            soloPhantomTimer = 240;
            soloRunScore = 0;
            isMultiplayer = false;
            multiplayerMode = 'coop';
            passiveAbility = null;
            passiveSlots = [];
            passiveAbility2 = null;
            passiveSlots2 = [];
            level = 1;
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            startLevel();
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
        }

        function startBlitzRampageGame() {
            leaveCoopRouter();
            soloMode = 'blitz_rampage';
            soloRunScore = 0;
            isMultiplayer = false;
            multiplayerMode = 'coop';
            passiveAbility = null;
            passiveSlots = [];
            passiveAbility2 = null;
            passiveSlots2 = [];
            level = 1;
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            startLevel();
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
        }

        function startHardcoreLabyrinthGame() {
            leaveCoopRouter();
            soloMode = 'hardcore';
            soloRunScore = 0;
            isMultiplayer = false;
            multiplayerMode = 'coop';
            passiveAbility = null;
            passiveSlots = [];
            passiveAbility2 = null;
            passiveSlots2 = [];
            level = 1;
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            startLevel();
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
        }

        function continueGame() {
            if (!coopRouter.active && !isMultiplayer) {
                if (soloMode === 'time_attack') { startTimeAttackGame(); return; }
                if (soloMode === 'survival_rush') { startSurvivalRushGame(); return; }
                if (soloMode === 'solo_swap') { startSoloSwapGame(); return; }
                if (soloMode === 'phantom_stealth') { startPhantomStealthGame(); return; }
                if (soloMode === 'blitz_rampage') { startBlitzRampageGame(); return; }
                if (soloMode === 'hardcore') { startHardcoreLabyrinthGame(); return; }
            }
            if (coopRouter.active) {
                if (coopRouter.role === 'guest') return;
                if (coopRouter.role === 'host') {
                    isMultiplayer = true;
                    multiplayerMode = 'coop';
                    passiveAbility = null;
                    passiveSlots = [];
                    passiveAbility2 = null;
                    passiveSlots2 = [];
                    activeEffectType = null;
                    activeEffectTimer = 0;
                    activeEffectIcon = '';
                    rampageTimer = 0;
                    orbCounterTimer = 0;
                    player.alive = true;
                    player.alpha = 1.0;
                    player.scale = 1.0;
                    player2.alive = true;
                    player2.alpha = 1.0;
                    player2.scale = 1.0;
                    coopRouter.restartSeq = (coopRouter.restartSeq || 0) + 1;
                    coopRouter.lastSentMapJson = '';
                    document.getElementById('menuScreen').classList.add('hidden');
                    document.getElementById('msgScreen').classList.add('hidden');
                    if (typeof updateGameOverTryAgainUI === 'function') updateGameOverTryAgainUI();
                    startLevel(true);
                    return;
                }
            }
            if (window.userSaveData && window.userSaveData.level > 1) {
                level = window.userSaveData.level;
                passiveAbility = window.userSaveData.passive;
                passiveSlots = passiveAbility ? [{ ...passiveAbility }] : [];
                passiveAbility2 = null;
                passiveSlots2 = [];
                activeEffectType = null;
                activeEffectTimer = 0;
                document.getElementById('menuScreen').classList.add('hidden');
                document.getElementById('msgScreen').classList.add('hidden');
                startLevel(true);
            } else { startGame(); }
        }

        function generateMap(lvl) {
            if (window.arenaTexture === 'on') {
                pickRandomWarBiome();
            }
            map = [];
            for (let y = 0; y < ROWS; y++) {
                let row = [];
                for (let x = 0; x < COLS; x++) row.push(1);
                map.push(row);
            }

            let digger = { x: 1, y: 1 };
            let floors = 0;
            let targetFloors = (COLS * ROWS) * 0.45;
            map[1][1] = 0;

            while (floors < targetFloors) {
                let dir = Math.floor(Math.random() * 4);
                if (dir === 0 && digger.y > 1) digger.y--;
                else if (dir === 1 && digger.y < ROWS - 2) digger.y++;
                else if (dir === 2 && digger.x > 1) digger.x--;
                else if (dir === 3 && digger.x < COLS - 2) digger.x++;

                if (map[digger.y][digger.x] === 1) {
                    map[digger.y][digger.x] = 0;
                    floors++;
                }
            }

            player.x = 1; player.y = 1;
            player.visualX = 1; player.visualY = 1;
            player.isMoving = false; player.scale = 1.0; player.alpha = 1.0;
            player.isSliding = false; player.stuckTimer = 0; player.alive = true;
            facingDir = { x: 0, y: 1 };
            map[1][1] = 0;

            if (isMultiplayer) {
                let p2x = 1, p2y = 1;
                for (let r = 1; r < ROWS - 1; r++) {
                    for (let c = 1; c < COLS - 1; c++) {
                        if (map[r][c] === 0 && !(c === 1 && r === 1)) {
                            p2x = c; p2y = r;
                            if (c + r >= 4) break;
                        }
                    }
                    if (p2x + p2y >= 4) break;
                }
                player2.x = p2x; player2.y = p2y;
                player2.visualX = p2x; player2.visualY = p2y;
                player2.isMoving = false; player2.scale = 1.0; player2.alpha = 1.0;
                player2.isSliding = false; player2.stuckTimer = 0; player2.alive = true;
                facingDir2 = { x: 0, y: 1 };
            } else {
                player2.alive = false;
            }

            let exitPlaced = false;
            let exitPos = { x: 0, y: 0 };
            while (!exitPlaced) {
                let rx = Math.floor(Math.random() * COLS);
                let ry = Math.floor(Math.random() * ROWS);
                if (map[ry][rx] === 0 && (Math.abs(rx - player.x) + Math.abs(ry - player.y) > 8)) {
                    map[ry][rx] = 5;
                    exitPos = { x: rx, y: ry };
                    exitPlaced = true;
                }
            }

            totalKeys = 1 + Math.floor(lvl / 3);
            keys = 0;
            let keysPlaced = 0;
            while (keysPlaced < totalKeys) {
                let rx = Math.floor(Math.random() * COLS);
                let ry = Math.floor(Math.random() * ROWS);
                if (map[ry][rx] === 0) { map[ry][rx] = 3; keysPlaced++; }
            }

            // --- SPAWN PINK LADY ---
            let pinkPlaced = false;
            while (!pinkPlaced) {
                let rx = Math.floor(Math.random() * COLS);
                let ry = Math.floor(Math.random() * ROWS);
                if (map[ry][rx] === 0 && !(rx === player.x && ry === player.y) && map[ry][rx] !== 5 && map[ry][rx] !== 3) {
                    pinkLady.x = rx;
                    pinkLady.y = ry;
                    pinkLady.visualX = rx;
                    pinkLady.visualY = ry;
                    pinkLady.active = true;
                    pinkLady.freed = false;
                    pinkLady.dead = false;
                    pinkLady.exited = false;
                    pinkLady.moveTimer = 0;
                    pinkLady.skillCooldown = 0; // RESET COOLDOWN
                    pinkPlaced = true;
                }
            }

            // Selalu munculkan minimal 1 kartu skill di setiap game/level (+ peluang kartu ke-2)
            const diff = window.gameDifficulty || 'easy';
            const extraCardChance = diff === 'easy' ? 0.55 : (diff === 'hard' ? 0.30 : 0.40);
            const cardSpawns = 1 + (Math.random() < extraCardChance ? 1 : 0);
            for (let cs = 0; cs < cardSpawns; cs++) {
                let placed = false;
                let tries = 0;
                while (!placed && tries < 60) {
                    tries++;
                    let rx = Math.floor(Math.random() * COLS);
                    let ry = Math.floor(Math.random() * ROWS);
                    if (map[ry][rx] === 0 && (Math.abs(rx - player.x) + Math.abs(ry - player.y) > 2)) {
                        map[ry][rx] = 6; placed = true;
                    }
                }
            }

            enemies = []; spikes = []; decoys = [];
            saws = []; fires = []; lasers = []; turrets = []; enemyBullets = [];
            shockTiles = []; plasmaOrbs = [];
            activeJets = []; activeBombs = []; activeHelis = []; allySoldiers = []; allyVehicles = [];

            // FIX (level 5+ memory): Clean up all particles and animations to prevent memory leaks
            particles = []; floatingTexts = []; footprints = [];
            skillAnimations = []; cardQueue = [];

            if (!(isMultiplayer && multiplayerMode === 'vs')) {
                spawnEntity('enemy');
                if (!isMultiplayer && (soloMode === 'survival_rush' || soloMode === 'blitz_rampage' || soloMode === 'hardcore')) {
                    spawnEntity('enemy');
                    if (lvl >= 3 || soloMode === 'blitz_rampage') spawnEntity('enemy');
                } else if (diff === 'hard' && lvl >= 4) {
                    spawnEntity('enemy');
                }
            }

            const effectiveDiff = (!isMultiplayer && soloMode === 'hardcore') ? 'hard' : diff;
            const spikeCount = effectiveDiff === 'easy'
                ? Math.max(0, Math.floor(lvl / 3))
                : (effectiveDiff === 'hard' ? Math.floor(lvl / 1.5) : Math.floor(lvl / 2));
            for (let i = 0; i < spikeCount; i++) spawnEntity('spike');

            if (effectiveDiff === 'easy') {
                if (lvl >= 3) { spawnEntity('fire'); spawnEntity('shock'); }
                if (lvl >= 4) spawnEntity('mud');
                if (lvl >= 5) spawnEntity('saw');
                if (lvl >= 7) { spawnEntity('ice'); spawnEntity('plasma'); }
                if (lvl >= 8) spawnEntity('turret');
                if (lvl >= 9) spawnEntity('laser');
                if (lvl >= 10) spawnEntity('crumble');
            } else if (effectiveDiff === 'normal') {
                if (lvl >= 2) { spawnEntity('fire'); spawnEntity('shock'); }
                if (lvl >= 3) spawnEntity('mud');
                if (lvl >= 4) spawnEntity('saw');
                if (lvl >= 6) { spawnEntity('ice'); spawnEntity('plasma'); }
                if (lvl >= 7) spawnEntity('turret');
                if (lvl >= 8) spawnEntity('laser');
                if (lvl >= 9) spawnEntity('crumble');
            } else {
                if (lvl >= 2) { spawnEntity('fire'); spawnEntity('shock'); }
                if (lvl >= 3) spawnEntity('mud');
                if (lvl >= 4) spawnEntity('saw');
                if (lvl >= 5) { spawnEntity('ice'); spawnEntity('plasma'); }
                if (lvl >= 6) spawnEntity('turret');
                if (lvl >= 7) spawnEntity('laser');
                if (lvl >= 8) spawnEntity('crumble');
            }

            const itemBonus = (diff === 'easy' || (!isMultiplayer && soloMode === 'survival_rush')) ? 0.15 : 0;
            if (Math.random() < 0.2 + itemBonus) spawnEntity('eraser');
            if (Math.random() < 0.2 + itemBonus) spawnEntity('rampage');
            if (Math.random() < 0.25 + itemBonus) spawnEntity('gun');
            if (Math.random() < 0.45) spawnEntity('jet_caller');
            if (Math.random() < 0.45) spawnEntity('heli_caller');
        }

        function spawnEntity(type) {
            let placed = false;
            let attempts = 0;
            while (!placed && attempts < 100) {
                attempts++;
                let rx = Math.floor(Math.random() * COLS);
                let ry = Math.floor(Math.random() * ROWS);
                if (map[ry][rx] === 0 && (Math.abs(rx - player.x) + Math.abs(ry - player.y) > 2) && !(rx === pinkLady.x && ry === pinkLady.y)) {
                    if (type === 'enemy') {
                        let skill = 'none';
                        if (level > 1) {
                            skill = ENEMY_SKILLS[Math.floor(Math.random() * ENEMY_SKILLS.length)];
                        }
                        enemies.push({
                            x: rx, y: ry,
                            skillType: skill, skillActive: false,
                            hasUsedSkill: false, skillTimer: 0,
                            activationDelay: Math.floor(Math.random() * 360) + 120
                        });
                        // Enemy spawn VFX
                        if (typeof window.triggerVfxEffect === 'function') window.triggerVfxEffect('enemy_spawn', rx, ry, '#ff2a2a');
                        addLightFlash(rx * TILE + TILE / 2, ry * TILE + TILE / 2, TILE * 2.5, 'rgba(255,30,30,0.5)', 'rgba(255,80,0,0.15)', 20);
                        createParticles(rx * TILE + TILE / 2, ry * TILE + TILE / 2, '#ff2a2a', 12, 'explosion');
                    }
                    else if (type === 'spike') spikes.push({ x: rx, y: ry });
                    else if (type === 'saw') saws.push({ x: rx, y: ry, visualX: rx, visualY: ry, dx: 1, dy: 0, vertical: Math.random() > 0.5 });
                    else if (type === 'fire') fires.push({ x: rx, y: ry, state: false, timer: Math.random() * 100 });
                    else if (type === 'laser') lasers.push({ x: rx, y: ry, vertical: Math.random() > 0.5, active: true, timer: 0 });
                    else if (type === 'turret') {
                        turrets.push({ x: rx, y: ry, dir: Math.floor(Math.random() * 4), fireTimer: 0 });
                        map[ry][rx] = 1;
                    }
                    else if (type === 'shock') {
                        shockTiles.push({ x: rx, y: ry, active: false, timer: Math.floor(Math.random() * 80) });
                    }
                    else if (type === 'plasma') {
                        const vx = Math.random() > 0.5 ? 1 : -1;
                        const vy = Math.random() > 0.5 ? 1 : -1;
                        plasmaOrbs.push({ x: rx, y: ry, vx, vy });
                        spawnCounterForPlasma(rx, ry);
                    }
                    else if (type === 'ice') { map[ry][rx] = 8; }
                    else if (type === 'mud') { map[ry][rx] = 9; }
                    else if (type === 'crumble') { map[ry][rx] = 7; }

                    else if (type === 'eraser') { map[ry][rx] = 10; }
                    else if (type === 'rampage') { map[ry][rx] = 11; }
                    else if (type === 'gun') { map[ry][rx] = 12; }
                    else if (type === 'jet_caller') { map[ry][rx] = 14; }
                    else if (type === 'heli_caller') { map[ry][rx] = 15; }

                    placed = true;
                }
            }
        }

        function spawnCounterForPlasma(orbX, orbY) {
            let hasCounter = false;
            for (let y = 0; y < ROWS; y++) {
                for (let x = 0; x < COLS; x++) {
                    if (map[y][x] === 13) { hasCounter = true; break; }
                }
                if (hasCounter) break;
            }
            if (!hasCounter) {
                for (let tries = 0; tries < 100; tries++) {
                    const cx = Math.floor(Math.random() * COLS);
                    const cy = Math.floor(Math.random() * ROWS);
                    if (map[cy][cx] === 0 && !(cx === player.x && cy === player.y)) {
                        map[cy][cx] = 13;
                        createSkillAnimation(cx, cy, '#e879f9', 'ring', { maxRadius: TILE * 2.2, life: 30, lineWidth: 3 });
                        createParticles(cx * TILE + TILE / 2, cy * TILE + TILE / 2, '#ffd700', 14, 'spark');
                        spawnFloatingText(cx, cy, "⚡ COUNTER ITEM!", "#e879f9");
                        break;
                    }
                }
            }
            spawnFloatingText(orbX, orbY, "🟣 BOLA UNGU! AMBIL COUNTER ⚡", "#f0abfc");
            addLightFlash(orbX * TILE + TILE / 2, orbY * TILE + TILE / 2, TILE * 3.5, 'rgba(232, 121, 249, 0.5)', 'rgba(255, 215, 0, 0.2)', 26);
        }

        function openMultiplayerMenu() {
            let modal = document.getElementById('multiplayerModal');
            if (modal) modal.remove();

            modal = document.createElement('div');
            modal.id = 'multiplayerModal';
            modal.className = 'custom-modal-overlay';
            modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:16px;';
            modal.innerHTML = `
        <div style="background:#0d0d0d;border:2px solid #ffffff;padding:24px 22px;max-width:430px;width:94%;text-align:center;color:#fff;font-family:inherit;box-sizing:border-box;">
            <div style="color:#00f3ff;font-size:1.2em;font-weight:bold;letter-spacing:3px;text-transform:uppercase;border-bottom:1px solid #333;padding-bottom:12px;margin-bottom:16px;">
                MULTIPLAYER 2P
            </div>

            <div style="text-align:left;margin-bottom:12px;">
                <span style="display:block;font-size:9px;color:#888;letter-spacing:1px;text-transform:uppercase;margin-bottom:5px;">
                    PLAYER 1 (BIRU)
                </span>
                <div style="border:1.5px solid #00f3ff;border-radius:4px;background:#070c10;padding:9px 12px;font-size:11.5px;color:#e2e8f0;">
                    GERAK: <b style="color:#00f3ff;">ARROW KEYS</b> &nbsp;|&nbsp; SKILL / GUN: <b style="color:#00f3ff;">SHIFT</b>
                </div>
            </div>

            <div style="text-align:left;margin-bottom:12px;">
                <span style="display:block;font-size:9px;color:#888;letter-spacing:1px;text-transform:uppercase;margin-bottom:5px;">
                    PLAYER 2 (KUNING / ENEMY)
                </span>
                <div style="border:1.5px solid #00f3ff;border-radius:4px;background:#070c10;padding:9px 12px;font-size:11.5px;color:#e2e8f0;">
                    GERAK: <b style="color:#ffd700;">W A S D</b> &nbsp;|&nbsp; SKILL / GUN: <b style="color:#ffd700;">TAB</b>
                </div>
            </div>

            <div style="text-align:left;margin-bottom:16px;">
                <span style="display:block;font-size:9px;color:#888;letter-spacing:1px;text-transform:uppercase;margin-bottom:5px;">
                    PILIH MODE BERMAIN
                </span>
                <div style="border:1.5px solid #00f3ff;border-radius:4px;background:#070c10;padding:9px 12px;font-size:11px;color:#cbd5e1;line-height:1.45;">
                    <div>• <b style="color:#00f3ff;">CO-OP:</b> Berdua menjadi User, kerjasama mengambil kunci & kabur.</div>
                    <div style="margin-top:4px;">• <b style="color:#ff3b5c;">VS SWAP:</b> P1 jadi User & P2 jadi Enemy, peran bisa <b>ACAK TUKERAN</b> saat main!</div>
                    <div style="margin-top:4px;">• <b style="color:#00ffaa;">CO-OP ROUTER:</b> Main berdua beda HP/PC via Wi-Fi dengan <b>Create / Join Room</b>!</div>
                    <div style="margin-top:4px;">• <b style="color:#38bdf8;">CO-OP BLUETOOTH:</b> Hubungkan perangkat lewat <b>Bluetooth</b> untuk bermain berdua!</div>
                </div>
            </div>

            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
                <button class="modal-btn" style="background:#000;color:#fff;border:1px solid #fff;padding:11px 12px;font-weight:bold;letter-spacing:1px;cursor:pointer;flex:1;min-width:90px;text-transform:uppercase;" onclick="document.getElementById('multiplayerModal').classList.add('hidden')">
                    CANCEL
                </button>
                <button class="modal-btn" style="background:#000;color:#00f3ff;border:1px solid #00f3ff;padding:11px 12px;font-weight:bold;letter-spacing:1px;cursor:pointer;flex:1;min-width:110px;text-transform:uppercase;" onclick="startCoopGame()">
                    CO-OP 2P
                </button>
                <button class="modal-btn" style="background:#000;color:#ff3b5c;border:1px solid #ff3b5c;padding:11px 12px;font-weight:bold;letter-spacing:1px;cursor:pointer;flex:1;min-width:110px;text-transform:uppercase;" onclick="startVsSwapGame()">
                    VS SWAP
                </button>
                <button class="modal-btn" style="background:#000;color:#00ffaa;border:1px solid #00ffaa;padding:10px 12px;font-weight:bold;letter-spacing:1px;cursor:pointer;flex:1;min-width:150px;text-transform:uppercase;" onclick="openCoopRouterModal()">
                    CO-OP ROUTER (WIFI)
                </button>
                <button class="modal-btn" style="background:#000;color:#38bdf8;border:1px solid #38bdf8;padding:10px 12px;font-weight:bold;letter-spacing:1px;cursor:pointer;flex:1;min-width:150px;text-transform:uppercase;" onclick="openCoopBluetoothModal()">
                    CO-OP BLUETOOTH
                </button>
            </div>
        </div>
    `;
            document.body.appendChild(modal);
        }

        // --- CO-OP ROUTER & BLUETOOTH ---
        let coopBluetooth = {
            connected: false,
            device: null,
            deviceName: '',
            txChar: null,
            rxChar: null,
            writing: false,
            txQueue: [],
            rxBuffer: ''
        };

        let coopRouter = {
            active: false,
            transport: 'wifi', // 'wifi' | 'bluetooth'
            role: null, // 'host' | 'guest'
            roomCode: '',
            unsub: null,
            lastSync: 0,
            lastP2ActionSeq: 0,
            lastP2MoveSeq: 0,
            localActionSeq: 0,
            localMoveSeq: 0,
            pendingMoves: [],
            lastSentMapJson: '',
            lastAppliedMapJson: '',
            restartSeq: 0,
            lastAppliedRestartSeq: 0,
            peerJoined: false,
            connectionLost: false,
            lastPeerHeardAt: 0,
            lastSeenPeerPing: 0,
            heartbeatTimer: null,
            btReconnectTimer: null,
            guestSyncTimer: null,
            pendingHostState: null,
            gameoverShown: false,
            gameoverSoundPlayed: false,
            localSoundSeq: 0,
            soundEvents: [],
            lastAppliedSoundSeq: 0,
            localCardSeq: 0,
            cardEvents: [],
            lastAppliedCardSeq: 0,
            localFxSeq: 0,
            fxEvents: [],
            lastAppliedFxSeq: 0
        };

        function updateGameOverTryAgainUI() {
            const btn = document.querySelector('#msgScreen button[onclick="continueGame()"]');
            if (!btn) return;
            if (coopRouter.active && coopRouter.role === 'guest') {
                btn.disabled = true;
                btn.style.opacity = '0.45';
                btn.style.cursor = 'not-allowed';
                btn.style.pointerEvents = 'none';
                btn.innerText = 'MENUNGGU HOST...';
            } else {
                btn.disabled = false;
                btn.style.opacity = '1';
                btn.style.cursor = 'pointer';
                btn.style.pointerEvents = 'auto';
                const lang = (typeof currentLang !== 'undefined' && typeof translations !== 'undefined' && translations[currentLang]) ? translations[currentLang] : null;
                btn.innerText = (lang && lang.tryAgain) ? lang.tryAgain : 'TRY AGAIN';
            }
        }

        function showCoopDisconnectOverlay(reason) {
            if (!coopRouter.active) return;
            coopRouter.connectionLost = true;
            let ov = document.getElementById('coopDisconnectOverlay');
            if (!ov) {
                ov = document.createElement('div');
                ov.id = 'coopDisconnectOverlay';
                ov.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,0.86);display:flex;align-items:center;justify-content:center;padding:16px;';
                ov.innerHTML = `
            <div style="background:#0d0d0d;border:2px solid #ff3b5c;padding:24px 20px;max-width:360px;width:92%;text-align:center;color:#fff;font-family:inherit;box-sizing:border-box;box-shadow:0 0 28px rgba(255,59,92,0.35);">
                <div style="color:#ff3b5c;font-size:1.25em;font-weight:bold;letter-spacing:2px;text-transform:uppercase;margin-bottom:8px;">
                    <img src="img/icons/warning.png" class="px-ico" style="width:18px;height:18px;" alt="!"> DISCONNECT
                </div>
                <div id="coopDisconnectReason" style="font-size:12px;color:#cbd5e1;line-height:1.5;margin-bottom:14px;">
                    Jaringan terganggu. Menunggu terhubung kembali...
                </div>
                <div style="font-size:10px;color:#38bdf8;letter-spacing:1px;margin-bottom:16px;">
                    ● OTOMATIS MENYAMBUNGKAN ULANG...
                </div>
                <button class="modal-btn" style="width:100%;background:#1a060a;color:#ff3b5c;border:1px solid #ff3b5c;padding:10px;font-weight:bold;cursor:pointer;text-transform:uppercase;" onclick="hideCoopDisconnectOverlay();backToMenu();">
                    KELUAR KE MENU
                </button>
            </div>
        `;
                document.body.appendChild(ov);
            }
            const reasonEl = document.getElementById('coopDisconnectReason');
            if (reasonEl && reason) reasonEl.innerText = reason;
            ov.style.display = 'flex';
        }

        function hideCoopDisconnectOverlay() {
            coopRouter.connectionLost = false;
            const ov = document.getElementById('coopDisconnectOverlay');
            if (ov) ov.style.display = 'none';
        }

        function stopCoopHeartbeat() {
            if (coopRouter.heartbeatTimer) {
                clearInterval(coopRouter.heartbeatTimer);
                coopRouter.heartbeatTimer = null;
            }
            if (coopRouter.btReconnectTimer) {
                clearInterval(coopRouter.btReconnectTimer);
                coopRouter.btReconnectTimer = null;
            }
            if (coopRouter.guestSyncTimer) {
                clearTimeout(coopRouter.guestSyncTimer);
                coopRouter.guestSyncTimer = null;
            }
            hideCoopDisconnectOverlay();
        }

        function startCoopHeartbeat() {
            stopCoopHeartbeat();
            coopRouter.lastPeerHeardAt = Date.now();
            coopRouter.heartbeatTimer = setInterval(() => {
                if (!coopRouter.active) {
                    stopCoopHeartbeat();
                    return;
                }
                const now = Date.now();
                if (!navigator.onLine) {
                    showCoopDisconnectOverlay('Jaringan internet/Wi-Fi terputus. Menunggu terhubung kembali...');
                    return;
                }
                if (coopRouter.transport === 'bluetooth' && coopBluetooth.device && !coopBluetooth.connected) {
                    showCoopDisconnectOverlay('Koneksi Bluetooth terputus. Mencoba menghubungkan kembali...');
                } else if (coopRouter.peerJoined && coopRouter.lastPeerHeardAt > 0 && (now - coopRouter.lastPeerHeardAt > 5500)) {
                    const peerLabel = coopRouter.role === 'host' ? 'Player 2' : 'Host';
                    showCoopDisconnectOverlay(`Koneksi ke ${peerLabel} terganggu. Menunggu terhubung kembali...`);
                } else if (coopRouter.connectionLost && navigator.onLine && (!coopRouter.peerJoined || (now - coopRouter.lastPeerHeardAt <= 5500))) {
                    hideCoopDisconnectOverlay();
                }

                if (window.coopRoomApi && coopRouter.roomCode) {
                    const pingPayload = coopRouter.role === 'host'
                        ? { hostPing: now }
                        : { guestPing: now };
                    window.coopRoomApi.updateRoom(coopRouter.roomCode, pingPayload).catch(() => { });
                }
                if (coopRouter.transport === 'bluetooth' && coopBluetooth.connected) {
                    sendBluetoothPacket({ type: 'ping', role: coopRouter.role, ts: now });
                }
            }, 1200);
        }

        window.addEventListener('offline', () => {
            if (coopRouter.active) {
                showCoopDisconnectOverlay('Jaringan terputus (Offline). Menunggu terhubung kembali...');
            }
        });

        window.addEventListener('online', () => {
            if (coopRouter.active) {
                coopRouter.lastPeerHeardAt = Date.now();
                if (coopRouter.role === 'host') syncCoopRouterHost(true);
                else syncCoopRouterGuest(false);
            }
        });

        function disconnectBluetoothDevice() {
            try {
                if (coopBluetooth.device && coopBluetooth.device.gatt && coopBluetooth.device.gatt.connected) {
                    coopBluetooth.device.gatt.disconnect();
                }
            } catch (e) { }
            coopBluetooth.connected = false;
            coopBluetooth.device = null;
            coopBluetooth.deviceName = '';
            coopBluetooth.txChar = null;
            coopBluetooth.rxChar = null;
            coopBluetooth.writing = false;
            coopBluetooth.txQueue = [];
            coopBluetooth.rxBuffer = '';
        }

        function handleBluetoothPacket(pkt) {
            if (!pkt || typeof pkt !== 'object') return;
            coopRouter.lastPeerHeardAt = Date.now();
            if (coopRouter.connectionLost && navigator.onLine) {
                hideCoopDisconnectOverlay();
            }
            if (pkt.type === 'p2' && coopRouter.active && coopRouter.role === 'host') {
                coopRouter.peerJoined = true;
                if (pkt.p2Input) {
                    executeHostP2Moves(pkt.p2Input);
                } else if (typeof pkt.x === 'number' && typeof pkt.y === 'number' && isGameRunning) {
                    player2.x = pkt.x;
                    player2.y = pkt.y;
                    player2.isMoving = true;
                    if (pkt.action) triggerP2Action();
                }
            } else if (pkt.type === 'state' && coopRouter.active && coopRouter.role === 'guest') {
                coopRouter.peerJoined = true;
                if (pkt.state) applyCoopHostState(pkt.state, { fromCache: false });
            }
        }

        async function subscribeBluetoothCharacteristics(server) {
            let service = null;
            try { service = await server.getPrimaryService('6e400001-b5a3-f393-e0a9-e50e24dcca9e'); } catch (e) { }
            if (!service) {
                try { service = await server.getPrimaryService('0000ffe0-0000-1000-8000-00805f9b34fb'); } catch (e) { }
            }
            if (!service) return;
            const chars = await service.getCharacteristics();
            for (const ch of chars) {
                if (ch.properties.write || ch.properties.writeWithoutResponse) coopBluetooth.txChar = ch;
                if (ch.properties.notify) {
                    coopBluetooth.rxChar = ch;
                    await ch.startNotifications();
                    ch.addEventListener('characteristicvaluechanged', (ev) => {
                        try {
                            const txt = new TextDecoder().decode(ev.target.value);
                            coopBluetooth.rxBuffer += txt;
                            let idx;
                            while ((idx = coopBluetooth.rxBuffer.indexOf('\n')) !== -1) {
                                const line = coopBluetooth.rxBuffer.slice(0, idx).trim();
                                coopBluetooth.rxBuffer = coopBluetooth.rxBuffer.slice(idx + 1);
                                if (line) {
                                    try { handleBluetoothPacket(JSON.parse(line)); } catch (e) { }
                                }
                            }
                            if (coopBluetooth.rxBuffer.length > 16384) coopBluetooth.rxBuffer = '';
                        } catch (e) { }
                    });
                }
            }
        }

        async function pairBluetoothDevice() {
            const statusEl = document.getElementById('coopBtPairStatus');
            if (!navigator.bluetooth) {
                if (statusEl) {
                    statusEl.innerHTML = '<span style="color:#facc15;">Browser ini tidak mendukung Web Bluetooth. Pastikan pakai Chrome/Edge HTTPS atau gunakan Room Code Bluetooth di bawah!</span>';
                }
                return;
            }
            if (statusEl) statusEl.innerHTML = '<span style="color:#38bdf8;">Mencari perangkat Bluetooth...</span>';
            try {
                const device = await navigator.bluetooth.requestDevice({
                    acceptAllDevices: true,
                    optionalServices: [
                        '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
                        '0000ffe0-0000-1000-8000-00805f9b34fb'
                    ]
                });
                const server = await device.gatt.connect();
                coopBluetooth.connected = true;
                coopBluetooth.device = device;
                coopBluetooth.deviceName = device.name || 'Bluetooth Device';
                coopBluetooth.rxBuffer = '';

                device.addEventListener('gattserverdisconnected', () => {
                    coopBluetooth.connected = false;
                    coopBluetooth.txChar = null;
                    coopBluetooth.rxChar = null;
                    coopBluetooth.writing = false;
                    coopBluetooth.txQueue = [];
                    if (coopRouter.active && coopRouter.transport === 'bluetooth') {
                        showCoopDisconnectOverlay('Koneksi Bluetooth terputus. Mencoba menghubungkan kembali...');
                        if (!coopRouter.btReconnectTimer && coopBluetooth.device) {
                            coopRouter.btReconnectTimer = setInterval(async () => {
                                if (!coopRouter.active || coopRouter.transport !== 'bluetooth' || !coopBluetooth.device) {
                                    clearInterval(coopRouter.btReconnectTimer);
                                    coopRouter.btReconnectTimer = null;
                                    return;
                                }
                                try {
                                    const srv = await coopBluetooth.device.gatt.connect();
                                    await subscribeBluetoothCharacteristics(srv);
                                    coopBluetooth.connected = true;
                                    coopRouter.lastPeerHeardAt = Date.now();
                                    clearInterval(coopRouter.btReconnectTimer);
                                    coopRouter.btReconnectTimer = null;
                                    if (navigator.onLine) hideCoopDisconnectOverlay();
                                } catch (e) { }
                            }, 2200);
                        }
                    }
                });

                try {
                    await subscribeBluetoothCharacteristics(server);
                } catch (e) { }

                if (statusEl) {
                    statusEl.innerHTML = `<span style="color:#00ffaa;">✅ Terhubung ke Bluetooth: <b>${coopBluetooth.deviceName}</b></span>`;
                }
            } catch (err) {
                if (statusEl) {
                    statusEl.innerHTML = `<span style="color:#fca5a5;">Koneksi Bluetooth dibatalkan / gagal: ${err.message}</span>`;
                }
            }
        }

        async function flushBluetoothQueue() {
            if (coopBluetooth.writing || !coopBluetooth.connected || !coopBluetooth.txChar) return;
            coopBluetooth.writing = true;
            try {
                while (coopBluetooth.txQueue.length > 0 && coopBluetooth.connected && coopBluetooth.txChar) {
                    const chunk = coopBluetooth.txQueue.shift();
                    if (coopBluetooth.txChar.properties.writeWithoutResponse && typeof coopBluetooth.txChar.writeValueWithoutResponse === 'function') {
                        await coopBluetooth.txChar.writeValueWithoutResponse(chunk);
                    } else {
                        await coopBluetooth.txChar.writeValue(chunk);
                    }
                }
            } catch (e) {
                coopBluetooth.txQueue = [];
            } finally {
                coopBluetooth.writing = false;
            }
        }

        function sendBluetoothPacket(obj) {
            if (!coopBluetooth.connected || !coopBluetooth.txChar) return;
            try {
                const bytes = new TextEncoder().encode(JSON.stringify(obj) + '\n');
                const CHUNK_SIZE = 180;
                if (coopBluetooth.txQueue.length > 24) coopBluetooth.txQueue = [];
                for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
                    coopBluetooth.txQueue.push(bytes.slice(i, i + CHUNK_SIZE));
                }
                flushBluetoothQueue();
            } catch (e) { }
        }

        function openCoopBluetoothModal() {
            const oldMp = document.getElementById('multiplayerModal');
            if (oldMp) oldMp.classList.add('hidden');

            let modal = document.getElementById('coopRouterModal');
            if (modal) modal.remove();

            coopRouter.transport = 'bluetooth';
            modal = document.createElement('div');
            modal.id = 'coopRouterModal';
            modal.className = 'custom-modal-overlay';
            modal.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.88);display:flex;align-items:center;justify-content:center;padding:16px;';
            const btBadge = coopBluetooth.connected
                ? `<span style="color:#00ffaa;">✅ Terhubung: <b>${coopBluetooth.deviceName}</b></span>`
                : `<span style="color:#94a3b8;">Belum terhubung ke perangkat Bluetooth</span>`;

            modal.innerHTML = `
        <div style="background:#0d0d0d;border:2px solid #38bdf8;padding:22px 20px;max-width:420px;width:94%;text-align:center;color:#fff;font-family:inherit;box-sizing:border-box;">
            <div style="color:#38bdf8;font-size:1.15em;font-weight:bold;letter-spacing:2px;text-transform:uppercase;border-bottom:1px solid #333;padding-bottom:10px;margin-bottom:14px;">
                CO-OP BLUETOOTH
            </div>

            <div style="text-align:left;margin-bottom:12px;border:1.5px solid #38bdf8;border-radius:4px;background:#07111a;padding:11px;">
                <div style="font-size:9px;color:#38bdf8;letter-spacing:1px;margin-bottom:6px;">1. HUBUNGKAN PERANGKAT BLUETOOTH</div>
                <button class="modal-btn" style="width:100%;background:#082238;color:#38bdf8;border:1px solid #38bdf8;padding:9px;font-weight:bold;cursor:pointer;text-transform:uppercase;" onclick="pairBluetoothDevice()">
                    🔵 SCAN & HUBUNGKAN BLUETOOTH
                </button>
                <div id="coopBtPairStatus" style="margin-top:7px;font-size:11px;">${btBadge}</div>
            </div>

            <div style="text-align:left;margin-bottom:12px;border:1.5px solid #00f3ff;border-radius:4px;background:#070c10;padding:11px;">
                <div style="font-size:9px;color:#00f3ff;letter-spacing:1px;margin-bottom:6px;">2. BUAT ROOM BLUETOOTH (HOST - P1)</div>
                <button class="modal-btn" style="width:100%;background:#001a22;color:#00f3ff;border:1px solid #00f3ff;padding:9px;font-weight:bold;cursor:pointer;text-transform:uppercase;" onclick="createCoopRoom('bluetooth')">
                    + CREATE BLUETOOTH ROOM
                </button>
                <div id="coopHostStatus" style="margin-top:7px;font-size:11px;color:#cbd5e1;display:none;"></div>
            </div>

            <div style="text-align:left;margin-bottom:14px;border:1.5px solid #ffd700;border-radius:4px;background:#121006;padding:11px;">
                <div style="font-size:9px;color:#ffd700;letter-spacing:1px;margin-bottom:6px;">3. GABUNG ROOM BLUETOOTH (JOIN - P2)</div>
                <div style="display:flex;gap:8px;">
                    <input id="coopJoinCodeInput" type="text" maxlength="8" placeholder="KODE ROOM (cth: 4821)" style="flex:1;background:#000;border:1px solid #ffd700;color:#fff;padding:9px 10px;font-size:12px;text-transform:uppercase;outline:none;">
                    <button class="modal-btn" style="background:#241d00;color:#ffd700;border:1px solid #ffd700;padding:9px 14px;font-weight:bold;cursor:pointer;text-transform:uppercase;" onclick="joinCoopRoom('bluetooth')">
                        JOIN
                    </button>
                </div>
                <div id="coopJoinStatus" style="margin-top:7px;font-size:11px;color:#fca5a5;"></div>
            </div>

            <button class="modal-btn" style="width:100%;background:#000;color:#fff;border:1px solid #fff;padding:10px;font-weight:bold;cursor:pointer;text-transform:uppercase;" onclick="leaveCoopRouter();document.getElementById('coopRouterModal').remove();">
                CANCEL
            </button>
        </div>
    `;
            document.body.appendChild(modal);
        }

        function leaveCoopRouter() {
            stopCoopHeartbeat();
            if (coopRouter.unsub) {
                try { coopRouter.unsub(); } catch (e) { }
                coopRouter.unsub = null;
            }
            if (coopRouter.active && coopRouter.role === 'host' && coopRouter.roomCode && window.coopRoomApi) {
                window.coopRoomApi.deleteRoom(coopRouter.roomCode);
            }
            disconnectBluetoothDevice();
            coopRouter.active = false;
            coopRouter.transport = 'wifi';
            coopRouter.role = null;
            coopRouter.roomCode = '';
            coopRouter.lastP2ActionSeq = 0;
            coopRouter.lastP2MoveSeq = 0;
            coopRouter.localActionSeq = 0;
            coopRouter.localMoveSeq = 0;
            coopRouter.pendingMoves = [];
            coopRouter.lastSentMapJson = '';
            coopRouter.lastAppliedMapJson = '';
            coopRouter.restartSeq = 0;
            coopRouter.lastAppliedRestartSeq = 0;
            coopRouter.peerJoined = false;
            coopRouter.connectionLost = false;
            coopRouter.lastPeerHeardAt = 0;
            coopRouter.lastSeenPeerPing = 0;
            coopRouter.pendingHostState = null;
            coopRouter.gameoverShown = false;
            coopRouter.gameoverSoundPlayed = false;
            coopRouter.localSoundSeq = 0;
            coopRouter.soundEvents = [];
            coopRouter.lastAppliedSoundSeq = 0;
            coopRouter.localCardSeq = 0;
            coopRouter.cardEvents = [];
            coopRouter.lastAppliedCardSeq = 0;
            coopRouter.localFxSeq = 0;
            coopRouter.fxEvents = [];
            coopRouter.lastAppliedFxSeq = 0;
            updateGameOverTryAgainUI();
        }

        function openCoopRouterModal() {
            const oldMp = document.getElementById('multiplayerModal');
            if (oldMp) oldMp.classList.add('hidden');

            let modal = document.getElementById('coopRouterModal');
            if (modal) modal.remove();

            modal = document.createElement('div');
            modal.id = 'coopRouterModal';
            modal.className = 'custom-modal-overlay';
            modal.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.88);display:flex;align-items:center;justify-content:center;padding:16px;';
            modal.innerHTML = `
        <div style="background:#0d0d0d;border:2px solid #00ffaa;padding:22px 20px;max-width:420px;width:94%;text-align:center;color:#fff;font-family:inherit;box-sizing:border-box;">
            <div style="color:#00ffaa;font-size:1.15em;font-weight:bold;letter-spacing:2px;text-transform:uppercase;border-bottom:1px solid #333;padding-bottom:10px;margin-bottom:14px;">
                CO-OP ROUTER (WIFI ROOM)
            </div>

            <div style="text-align:left;margin-bottom:14px;border:1.5px solid #00f3ff;border-radius:4px;background:#070c10;padding:12px;">
                <div style="font-size:9px;color:#00f3ff;letter-spacing:1px;margin-bottom:6px;">BUAT ROOM BARU (HOST - P1)</div>
                <button class="modal-btn" style="width:100%;background:#001a22;color:#00f3ff;border:1px solid #00f3ff;padding:10px;font-weight:bold;cursor:pointer;text-transform:uppercase;" onclick="createCoopRoom()">
                    + CREATE ROOM
                </button>
                <div id="coopHostStatus" style="margin-top:8px;font-size:11px;color:#cbd5e1;display:none;"></div>
            </div>

            <div style="text-align:left;margin-bottom:16px;border:1.5px solid #ffd700;border-radius:4px;background:#121006;padding:12px;">
                <div style="font-size:9px;color:#ffd700;letter-spacing:1px;margin-bottom:6px;">GABUNG ROOM TEMAN (JOIN - P2)</div>
                <div style="display:flex;gap:8px;">
                    <input id="coopJoinCodeInput" type="text" maxlength="8" placeholder="KODE ROOM (cth: 4821)" style="flex:1;background:#000;border:1px solid #ffd700;color:#fff;padding:9px 10px;font-size:12px;text-transform:uppercase;outline:none;">
                    <button class="modal-btn" style="background:#241d00;color:#ffd700;border:1px solid #ffd700;padding:9px 14px;font-weight:bold;cursor:pointer;text-transform:uppercase;" onclick="joinCoopRoom()">
                        JOIN
                    </button>
                </div>
                <div id="coopJoinStatus" style="margin-top:8px;font-size:11px;color:#fca5a5;"></div>
            </div>

            <button class="modal-btn" style="width:100%;background:#000;color:#fff;border:1px solid #fff;padding:10px;font-weight:bold;cursor:pointer;text-transform:uppercase;" onclick="leaveCoopRouter();document.getElementById('coopRouterModal').remove();">
                CANCEL
            </button>
        </div>
    `;
            document.body.appendChild(modal);
        }

        function executeHostP2Moves(p2Input) {
            if (!p2Input || !coopRouter.active || coopRouter.role !== 'host') return;
            let changed = false;
            if (Array.isArray(p2Input.moves) && isGameRunning && gameState === 'PLAYING') {
                const freshMoves = p2Input.moves
                    .filter(m => m && typeof m.seq === 'number' && m.seq > coopRouter.lastP2MoveSeq && m.dir)
                    .sort((a, b) => a.seq - b.seq);
                for (const m of freshMoves) {
                    coopRouter.lastP2MoveSeq = m.seq;
                    input2(m.dir, true);
                    changed = true;
                }
            }
            if (p2Input.facingDir && typeof p2Input.facingDir.x === 'number') {
                facingDir2 = p2Input.facingDir;
            }
            if (typeof p2Input.actionSeq === 'number' && p2Input.actionSeq > coopRouter.lastP2ActionSeq) {
                coopRouter.lastP2ActionSeq = p2Input.actionSeq;
                if (isGameRunning) {
                    if (p2Input.actionType === 'passive') {
                        activatePassive2(p2Input.actionSlot || 0, true);
                    } else {
                        triggerP2Action(p2Input.actionSlot || 0);
                    }
                    changed = true;
                }
            }
            if (changed) {
                syncCoopRouterHost(true);
            }
        }

        async function createCoopRoom(transportMode = 'wifi') {
            if (!window.coopRoomApi) {
                if (window.showAlert) window.showAlert('ROOM API', 'Room API belum siap. Coba refresh halaman.');
                return;
            }
            const prevBtDevice = coopBluetooth.device;
            const prevBtConnected = coopBluetooth.connected;
            const prevBtName = coopBluetooth.deviceName;
            const prevTx = coopBluetooth.txChar;
            const prevRx = coopBluetooth.rxChar;

            if (coopRouter.unsub) { try { coopRouter.unsub(); } catch (e) { } coopRouter.unsub = null; }
            const code = String(Math.floor(1000 + Math.random() * 9000));
            const statusEl = document.getElementById('coopHostStatus');
            if (statusEl) {
                statusEl.style.display = 'block';
                statusEl.innerHTML = 'Membuat room...';
            }
            try {
                await window.coopRoomApi.createRoom(code);
                coopRouter.active = true;
                coopRouter.transport = transportMode;
                coopRouter.role = 'host';
                coopRouter.roomCode = code;
                coopRouter.lastP2ActionSeq = 0;
                coopRouter.lastP2MoveSeq = 0;
                coopRouter.lastSentMapJson = '';
                coopRouter.restartSeq = 0;
                coopRouter.peerJoined = false;
                coopRouter.connectionLost = false;
                coopRouter.lastSeenPeerPing = 0;
                coopRouter.lastPeerHeardAt = Date.now();
                coopRouter.localSoundSeq = 0;
                coopRouter.soundEvents = [];
                coopRouter.localCardSeq = 0;
                coopRouter.cardEvents = [];
                coopRouter.localFxSeq = 0;
                coopRouter.fxEvents = [];
                if (prevBtConnected) {
                    coopBluetooth.connected = prevBtConnected;
                    coopBluetooth.device = prevBtDevice;
                    coopBluetooth.deviceName = prevBtName;
                    coopBluetooth.txChar = prevTx;
                    coopBluetooth.rxChar = prevRx;
                }

                startCoopHeartbeat();

                if (statusEl) {
                    statusEl.innerHTML = `
                <div>KODE ROOM: <b style="color:#00ffaa;font-size:16px;letter-spacing:3px;">${code}</b></div>
                <div style="margin-top:4px;color:#94a3b8;">Menunggu Player 2 join di ${transportMode === 'bluetooth' ? 'Bluetooth / Room' : 'Wi-Fi / Room'} ini...</div>
                <button class="modal-btn" style="margin-top:8px;width:100%;background:#002b1f;color:#00ffaa;border:1px solid #00ffaa;padding:8px;font-weight:bold;cursor:pointer;" onclick="startCoopRouterHostGame()">
                    MULAI GAME SEKARANG
                </button>
            `;
                }

                coopRouter.unsub = window.coopRoomApi.listenRoom(code, (data, metadata) => {
                    if (!coopRouter.active || coopRouter.role !== 'host') return;
                    const fromServer = !metadata || !metadata.fromCache;
                    if (data.guestPing && data.guestPing !== coopRouter.lastSeenPeerPing) {
                        coopRouter.lastSeenPeerPing = data.guestPing;
                        coopRouter.lastPeerHeardAt = Date.now();
                        coopRouter.peerJoined = true;
                        if (coopRouter.connectionLost && navigator.onLine) hideCoopDisconnectOverlay();
                    } else if (fromServer && coopRouter.peerJoined) {
                        coopRouter.lastPeerHeardAt = Date.now();
                    }

                    if (data.status === 'joined') {
                        coopRouter.peerJoined = true;
                        coopRouter.lastPeerHeardAt = Date.now();
                        if (document.getElementById('coopRouterModal')) {
                            startCoopRouterHostGame();
                        } else {
                            syncCoopRouterHost(true);
                        }
                    }
                    if (data.p2Input) {
                        coopRouter.peerJoined = true;
                        coopRouter.lastPeerHeardAt = Date.now();
                        executeHostP2Moves(data.p2Input);
                    }
                }, () => {
                    if (coopRouter.active) {
                        showCoopDisconnectOverlay('Koneksi ke server room terganggu. Mencoba menyambungkan ulang...');
                    }
                });
            } catch (err) {
                if (statusEl) statusEl.innerHTML = `<span style="color:#ff4444;">Gagal membuat room: ${err.message}</span>`;
            }
        }

        function startCoopRouterHostGame() {
            soloMode = 'classic';
            const modal = document.getElementById('coopRouterModal');
            if (modal) modal.remove();
            isMultiplayer = true;
            multiplayerMode = 'coop';
            passiveAbility = null;
            passiveSlots = [];
            passiveAbility2 = null;
            passiveSlots2 = [];
            activeEffectType = null;
            activeEffectTimer = 0;
            activeEffectIcon = '';
            rampageTimer = 0;
            orbCounterTimer = 0;
            level = 1;
            coopRouter.lastSentMapJson = '';
            coopRouter.gameoverShown = false;
            updateGameOverTryAgainUI();
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            startLevel();
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
            if (window.coopRoomApi && coopRouter.roomCode) {
                window.coopRoomApi.updateRoom(coopRouter.roomCode, { status: 'playing', hostPing: Date.now() }).catch(() => { });
            }
        }

        function applyCoopHostState(data, metadata) {
            if (!coopRouter.active || coopRouter.role !== 'guest' || !data) return;
            isMultiplayer = true;
            multiplayerMode = 'coop';
            coopRouter.pendingHostState = null;
            const fromServer = !metadata || !metadata.fromCache;
            if (data.hostPing && data.hostPing !== coopRouter.lastSeenPeerPing) {
                coopRouter.lastSeenPeerPing = data.hostPing;
                coopRouter.lastPeerHeardAt = Date.now();
                coopRouter.peerJoined = true;
                if (coopRouter.connectionLost && navigator.onLine) hideCoopDisconnectOverlay();
            } else if (fromServer) {
                coopRouter.lastPeerHeardAt = Date.now();
                if (coopRouter.connectionLost && navigator.onLine) hideCoopDisconnectOverlay();
            }

            if (typeof data.restartSeq === 'number' && data.restartSeq > coopRouter.lastAppliedRestartSeq) {
                coopRouter.lastAppliedRestartSeq = data.restartSeq;
                coopRouter.gameoverShown = false;
                coopRouter.gameoverSoundPlayed = false;
                coopRouter.lastAppliedMapJson = '';
                coopRouter.pendingMoves = [];
                document.getElementById('msgScreen').classList.add('hidden');
                document.getElementById('menuScreen').classList.add('hidden');
                updateGameOverTryAgainUI();
                player.alive = true;
                player.alpha = 1.0;
                player.scale = 1.0;
                player2.alive = true;
                player2.alpha = 1.0;
                player2.scale = 1.0;
                gameState = 'PLAYING';
                isGameRunning = true;
                if (_rafId) { cancelAnimationFrame(_rafId); _rafId = null; }
                _rafId = requestAnimationFrame(gameLoop);
            }

            if (data.level && data.level !== level) {
                level = data.level;
                const lvlEl = document.getElementById('levelVal');
                if (lvlEl) lvlEl.innerText = level;
                levelTextTimer = 90;
                coopRouter.lastAppliedMapJson = '';
            }

            if (data.mapJson && data.mapJson !== coopRouter.lastAppliedMapJson) {
                try {
                    map = JSON.parse(data.mapJson);
                    coopRouter.lastAppliedMapJson = data.mapJson;
                } catch (e) { }
            }
            if (Array.isArray(data.spikes)) spikes = data.spikes;
            if (Array.isArray(data.turrets)) turrets = data.turrets;
            if (typeof data.spikeState === 'boolean') spikeState = data.spikeState;
            if (Array.isArray(data.fires)) fires = data.fires;
            if (Array.isArray(data.lasers)) lasers = data.lasers;
            if (Array.isArray(data.shockTiles)) shockTiles = data.shockTiles;
            if (Array.isArray(data.plasmaOrbs)) plasmaOrbs = data.plasmaOrbs;
            if (Array.isArray(data.saws)) saws = data.saws;
            if (Array.isArray(data.enemyBullets)) enemyBullets = data.enemyBullets;
            if (Array.isArray(data.playerBullets)) playerBullets = data.playerBullets;
            if (Array.isArray(data.decoys)) decoys = data.decoys;
            if (Array.isArray(data.activeJets)) activeJets = data.activeJets;
            if (Array.isArray(data.activeBombs)) activeBombs = data.activeBombs;
            if (Array.isArray(data.activeHelis)) activeHelis = data.activeHelis;
            if (Array.isArray(data.allySoldiers)) allySoldiers = data.allySoldiers;
            if (Array.isArray(data.allyVehicles)) allyVehicles = data.allyVehicles;

            if (Array.isArray(data.soundEvents)) {
                for (const ev of data.soundEvents) {
                    if (ev && typeof ev.seq === 'number' && ev.seq > coopRouter.lastAppliedSoundSeq && ev.key) {
                        coopRouter.lastAppliedSoundSeq = ev.seq;
                        if (ev.key === 'gameover') coopRouter.lastGameoverSoundAt = performance.now();
                        playSound(ev.key);
                    }
                }
            }
            if (Array.isArray(data.cardEvents)) {
                for (const ev of data.cardEvents) {
                    if (ev && typeof ev.seq === 'number' && ev.seq > coopRouter.lastAppliedCardSeq && ev.effectName) {
                        coopRouter.lastAppliedCardSeq = ev.seq;
                        // Pastikan guest masuk CARD_ANIMATION state saat menerima card event dari host
                        triggerCardAnimation(ev.source || 'Player', ev.effectName, () => {
                            // Setelah animasi selesai di guest, kembali ke PLAYING
                            if (coopRouter.active && coopRouter.role === 'guest') {
                                gameState = 'PLAYING';
                                isGameRunning = true;
                            }
                        });
                    }
                }
            }
            if (Array.isArray(data.fxEvents)) {
                for (const ev of data.fxEvents) {
                    if (ev && typeof ev.seq === 'number' && ev.seq > coopRouter.lastAppliedFxSeq) {
                        coopRouter.lastAppliedFxSeq = ev.seq;
                        if (ev.kind === 'skillFx') {
                            triggerSkillVisualEffect(ev.effect, ev.oldX, ev.oldY, ev.color, ev.actorIsP2 ? player2 : player);
                        } else if (ev.kind === 'deathFx') {
                            triggerDeathEffect(ev.x, ev.y, ev.color, ev.cause, ev.isP2);
                        } else if (ev.kind === 'skill') {
                            createSkillAnimation(ev.x, ev.y, ev.color, ev.style || 'ring', ev.extra || {});
                            createParticles(ev.x * TILE + TILE / 2, ev.y * TILE + TILE / 2, ev.color || '#ffd700', 14, 'spark');
                        } else if (ev.kind === 'text') {
                            spawnFloatingText(ev.x, ev.y, ev.text, ev.color);
                        }
                    }
                }
            }

            if (typeof data.totalKeys === 'number') totalKeys = data.totalKeys;
            if (typeof data.keys === 'number') keys = data.keys;
            if (typeof data.ammo === 'number') ammo = data.ammo;
            if (typeof data.ammo2 === 'number') ammo2 = data.ammo2;
            if (Array.isArray(data.passiveSlots)) {
                passiveSlots = data.passiveSlots;
                passiveAbility = passiveSlots[0] || null;
            }
            if (Array.isArray(data.passiveSlots2)) {
                passiveSlots2 = data.passiveSlots2;
                passiveAbility2 = passiveSlots2[0] || null;
            }
            if (data.activeEffectType !== undefined) activeEffectType = data.activeEffectType;
            if (typeof data.activeEffectTimer === 'number') activeEffectTimer = data.activeEffectTimer;
            if (typeof data.activeEffectIcon === 'string') activeEffectIcon = data.activeEffectIcon;
            if (typeof data.rampageTimer === 'number') rampageTimer = data.rampageTimer;
            if (typeof data.orbCounterTimer === 'number') orbCounterTimer = data.orbCounterTimer;

            updateUI();
            if (typeof updatePassiveIndicator === 'function') updatePassiveIndicator();

            if (data.p1) {
                if (player.x !== data.p1.x || player.y !== data.p1.y) {
                    player.x = data.p1.x;
                    player.y = data.p1.y;
                    player.isMoving = true;
                }
                player.alive = data.p1.alive !== false;
                player.alpha = player.alive ? 1.0 : 0;
                if (data.p1.facingDir) facingDir = data.p1.facingDir;
            }
            if (data.p2) {
                const acked = (typeof data.p2AckSeq === 'number') ? data.p2AckSeq : 0;
                if (acked > 0) {
                    coopRouter.pendingMoves = coopRouter.pendingMoves.filter(m => m.seq > acked);
                }
                const isLocalEcho = !!(metadata && metadata.hasPendingWrites);
                const hasUnackedMoves = (acked < coopRouter.localMoveSeq);
                if (!isLocalEcho && (!hasUnackedMoves || data.p2.alive === false)) {
                    if (player2.x !== data.p2.x || player2.y !== data.p2.y) {
                        player2.x = data.p2.x;
                        player2.y = data.p2.y;
                        player2.isMoving = true;
                    }
                    if (data.p2.facingDir) facingDir2 = data.p2.facingDir;
                }
                player2.alive = data.p2.alive !== false;
                player2.alpha = player2.alive ? 1.0 : 0;
                if (player2.alive && gameState !== 'TRANSITION') {
                    player2.scale = 1.0;
                }
                if (typeof player2.visualX !== 'number' || isNaN(player2.visualX)) player2.visualX = player2.x;
                if (typeof player2.visualY !== 'number' || isNaN(player2.visualY)) player2.visualY = player2.y;
            }
            if (Array.isArray(data.enemies)) {
                enemies = data.enemies;
            }
            if (data.pinkLady) {
                Object.assign(pinkLady, data.pinkLady);
            }

            if (data.gameState === 'GAMEOVER') {
                isGameRunning = false;
                gameState = 'GAMEOVER';
                if (!coopRouter.gameoverShown) {
                    coopRouter.gameoverShown = true;
                    if (!coopRouter.gameoverSoundPlayed) {
                        playSound('gameover');
                    }
                }
                document.getElementById('msgScreen').classList.remove('hidden');
                document.getElementById('finalScore').innerText = data.gameOverText || ('Died at Level ' + level);
                updateGameOverTryAgainUI();
            } else if (data.gameState === 'DYING') {
                gameState = 'DYING';
            } else if (data.gameState === 'TRANSITION') {
                gameState = 'TRANSITION';
            } else if (data.gameState === 'CARD_ANIMATION') {
                // Host sedang animasi kartu skill - guest tetap isGameRunning dan lanjut render
                if (coopRouter.gameoverShown) {
                    coopRouter.gameoverShown = false;
                    document.getElementById('msgScreen').classList.add('hidden');
                    updateGameOverTryAgainUI();
                }
                // Jangan paksa CARD_ANIMATION ke guest jika sudah dihandle via cardEvents
                // Biarkan gameState tetap apapun kondisi guest (PLAYING atau CARD_ANIMATION)
                if (gameState !== 'CARD_ANIMATION') gameState = 'PLAYING';
                isGameRunning = true;
            } else if (data.gameState === 'PLAYING' || data.gameState === 'SPECTATOR') {
                if (coopRouter.gameoverShown) {
                    coopRouter.gameoverShown = false;
                    document.getElementById('msgScreen').classList.add('hidden');
                    updateGameOverTryAgainUI();
                }
                // Jangan override jika guest sedang CARD_ANIMATION
                if (gameState !== 'CARD_ANIMATION') {
                    gameState = data.gameState;
                }
                isGameRunning = true;
            }
        }

        async function joinCoopRoom(transportMode = 'wifi') {
            if (!window.coopRoomApi) return;
            const inputEl = document.getElementById('coopJoinCodeInput');
            const statusEl = document.getElementById('coopJoinStatus');
            const code = (inputEl ? inputEl.value.trim().toUpperCase() : '');
            if (!code) {
                if (statusEl) statusEl.innerText = 'Masukkan kode room terlebih dahulu!';
                return;
            }
            if (statusEl) statusEl.innerText = 'Menghubungkan ke room ' + code + '...';
            try {
                const room = await window.coopRoomApi.getRoom(code);
                if (!room) {
                    if (statusEl) statusEl.innerText = 'Room "' + code + '" tidak ditemukan!';
                    return;
                }
                if (coopRouter.unsub) { try { coopRouter.unsub(); } catch (e) { } coopRouter.unsub = null; }
                coopRouter.active = true;
                coopRouter.transport = transportMode;
                coopRouter.role = 'guest';
                coopRouter.roomCode = code;
                coopRouter.localMoveSeq = 0;
                coopRouter.localActionSeq = 0;
                coopRouter.pendingMoves = [];
                coopRouter.lastAppliedMapJson = '';
                coopRouter.lastAppliedRestartSeq = room.restartSeq || 0;
                coopRouter.peerJoined = true;
                coopRouter.connectionLost = false;
                coopRouter.lastSeenPeerPing = room.hostPing || 0;
                coopRouter.lastPeerHeardAt = Date.now();
                coopRouter.pendingHostState = (room.mapJson || room.p1 || room.p2) ? room : null;
                coopRouter.gameoverShown = false;
                coopRouter.lastAppliedSoundSeq = Array.isArray(room.soundEvents) && room.soundEvents.length ? room.soundEvents[room.soundEvents.length - 1].seq : 0;
                coopRouter.lastAppliedCardSeq = Array.isArray(room.cardEvents) && room.cardEvents.length ? room.cardEvents[room.cardEvents.length - 1].seq : 0;
                coopRouter.lastAppliedFxSeq = Array.isArray(room.fxEvents) && room.fxEvents.length ? room.fxEvents[room.fxEvents.length - 1].seq : 0;

                await window.coopRoomApi.updateRoom(code, { status: 'joined', guestPing: Date.now() });

                const modal = document.getElementById('coopRouterModal');
                if (modal) modal.remove();

                isMultiplayer = true;
                multiplayerMode = 'coop';
                passiveAbility = null;
                passiveSlots = [];
                passiveAbility2 = null;
                passiveSlots2 = [];
                activeEffectType = null;
                activeEffectTimer = 0;
                activeEffectIcon = '';
                rampageTimer = 0;
                orbCounterTimer = 0;
                level = room.level || 1;
                updateGameOverTryAgainUI();
                document.getElementById('menuScreen').classList.add('hidden');
                document.getElementById('msgScreen').classList.add('hidden');
                startCoopHeartbeat();
                startLevel();
                const btn = document.getElementById("mobileGunBtn");
                if (btn) btn.style.display = "block";

                coopRouter.unsub = window.coopRoomApi.listenRoom(code, (data, metadata) => {
                    if (!coopRouter.active || coopRouter.role !== 'guest') return;
                    applyCoopHostState(data, metadata);
                }, () => {
                    if (coopRouter.active) {
                        showCoopDisconnectOverlay('Koneksi ke server room terganggu. Mencoba menyambungkan ulang...');
                    }
                });
            } catch (err) {
                if (statusEl) statusEl.innerText = 'Gagal join room: ' + err.message;
            }
        }

        function syncCoopRouterHost(force = false) {
            if (!coopRouter.active || coopRouter.role !== 'host' || !coopRouter.roomCode || !window.coopRoomApi) return;
            const now = performance.now();
            // Kurangi throttle saat CARD_ANIMATION agar guest cepat tahu
            const minInterval = gameState === 'CARD_ANIMATION' ? 50 : 85;
            if (!force && now - coopRouter.lastSync < minInterval) return;
            coopRouter.lastSync = now;

            const currentMapJson = JSON.stringify(map);
            const mapChanged = force || (currentMapJson !== coopRouter.lastSentMapJson);
            if (mapChanged) coopRouter.lastSentMapJson = currentMapJson;

            const payload = {
                status: gameState === 'GAMEOVER' ? 'gameover' : 'playing',
                gameState,
                gameOverText: gameState === 'GAMEOVER' ? (document.getElementById('finalScore')?.innerText || ('Died at Level ' + level)) : '',
                restartSeq: coopRouter.restartSeq || 0,
                level,
                totalKeys,
                keys,
                ammo,
                ammo2,
                passiveSlots,
                passiveSlots2,
                activeEffectType,
                activeEffectTimer,
                activeEffectIcon,
                rampageTimer,
                orbCounterTimer,
                spikeState,
                p1: { x: player.x, y: player.y, alive: player.alive !== false, facingDir },
                p2: { x: player2.x, y: player2.y, alive: player2.alive !== false, facingDir: facingDir2 },
                p2AckSeq: coopRouter.lastP2MoveSeq || 0,
                enemies: enemies.map(e => ({ x: e.x, y: e.y, skillType: e.skillType, skillActive: e.skillActive, hasUsedSkill: e.hasUsedSkill })),
                pinkLady: { x: pinkLady.x, y: pinkLady.y, freed: pinkLady.freed, dead: pinkLady.dead, active: pinkLady.active, exited: pinkLady.exited },
                fires: fires.map(f => ({ x: f.x, y: f.y, state: f.state })),
                lasers: lasers.map(l => ({ x: l.x, y: l.y, active: l.active })),
                shockTiles: shockTiles.map(s => ({ x: s.x, y: s.y, active: s.active })),
                plasmaOrbs: plasmaOrbs.map(p => ({ x: p.x, y: p.y })),
                saws: saws.map(s => ({ x: s.x, y: s.y, vertical: s.vertical })),
                enemyBullets: enemyBullets.map(b => ({ x: b.x, y: b.y })),
                playerBullets: playerBullets.map(b => ({ x: b.x, y: b.y, source: b.source || 'player' })),
                decoys: decoys.map(d => ({ x: d.x, y: d.y })),
                activeJets: activeJets.map(j => ({ x: j.x, y: j.y })),
                activeBombs: activeBombs.map(b => ({ x: b.x, y: b.y, timer: b.timer, maxTimer: b.maxTimer })),
                activeHelis: activeHelis.map(h => ({ x: h.x, y: h.y, dropped: h.dropped })),
                allySoldiers: allySoldiers.map(s => ({ x: s.x, y: s.y, visualX: s.visualX, visualY: s.visualY, colorType: s.colorType, skillType: s.skillType, skillTimer: s.skillTimer, parachuteTimer: s.parachuteTimer || 0, targetEnemyPos: s.targetEnemyPos || null })),
                allyVehicles: allyVehicles.map(v => ({ x: v.x, y: v.y, visualX: v.visualX, visualY: v.visualY, kind: v.kind, dirX: v.dirX, dirY: v.dirY, parachuteTimer: v.parachuteTimer || 0 })),
                soundEvents: coopRouter.soundEvents.slice(-8),
                cardEvents: coopRouter.cardEvents.slice(-4),
                fxEvents: coopRouter.fxEvents.slice(-10),
                hostPing: Date.now()
            };
            if (mapChanged) {
                payload.mapJson = currentMapJson;
                payload.spikes = spikes.map(s => ({ x: s.x, y: s.y }));
                payload.turrets = turrets.map(t => ({ x: t.x, y: t.y, dir: t.dir }));
            }

            if (coopRouter.transport === 'bluetooth' && coopBluetooth.connected) {
                sendBluetoothPacket({ type: 'state', state: payload });
            }
            window.coopRoomApi.updateRoom(coopRouter.roomCode, payload).catch(() => { });
        }

        function coopGuestSendMove(dir) {
            if (!coopRouter.active || coopRouter.role !== 'guest') return;
            if (!isGameRunning || isPaused || (gameState !== 'PLAYING' && gameState !== 'CARD_ANIMATION') || coopRouter.connectionLost) return;
            if (!player2.alive || player2.stuckTimer > 0) return;
            const now = performance.now();
            if (coopRouter.lastMoveSentAt && (now - coopRouter.lastMoveSentAt < 75)) return;
            coopRouter.lastMoveSentAt = now;

            if (dir === 'up') facingDir2 = { x: 0, y: -1 };
            if (dir === 'down') facingDir2 = { x: 0, y: 1 };
            if (dir === 'left') facingDir2 = { x: -1, y: 0 };
            if (dir === 'right') facingDir2 = { x: 1, y: 0 };

            // Lightweight local prediction for snappy feel
            let dx = 0, dy = 0;
            if (dir === 'up') dy = -1; if (dir === 'down') dy = 1;
            if (dir === 'left') dx = -1; if (dir === 'right') dx = 1;
            const nx = player2.x + dx;
            const ny = player2.y + dy;
            const isPhantom = (activeEffectType === 'phantom' && activeEffectTimer > 0);
            if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && map[ny] && (isPhantom || map[ny][nx] !== 1)) {
                // Pastikan visualX/Y terinisialisasi sebelum gerak
                if (typeof player2.visualX !== 'number' || isNaN(player2.visualX)) player2.visualX = player2.x;
                if (typeof player2.visualY !== 'number' || isNaN(player2.visualY)) player2.visualY = player2.y;
                player2.x = nx;
                player2.y = ny;
                player2.isMoving = true;
                playSound('step');
            }

            coopRouter.localMoveSeq++;
            coopRouter.pendingMoves.push({ seq: coopRouter.localMoveSeq, dir });
            if (coopRouter.pendingMoves.length > 8) coopRouter.pendingMoves.shift();
            syncCoopRouterGuest(false, 0, true);
        }

        function syncCoopRouterGuest(withAction = false, slotIndex = 0, immediate = false, actionType = 'auto') {
            if (!coopRouter.active || coopRouter.role !== 'guest' || !coopRouter.roomCode || !window.coopRoomApi) return;
            if (withAction) {
                const now = performance.now();
                if (coopRouter.lastActionSentAt && (now - coopRouter.lastActionSentAt < 250)) return;
                coopRouter.lastActionSentAt = now;
                coopRouter.localActionSeq++;
            }
            const p2Input = {
                moves: coopRouter.pendingMoves.slice(-8),
                facingDir: facingDir2,
                actionSeq: coopRouter.localActionSeq,
                actionSlot: slotIndex || 0,
                actionType: actionType || 'auto'
            };
            if (coopRouter.transport === 'bluetooth' && coopBluetooth.connected) {
                sendBluetoothPacket({ type: 'p2', p2Input });
            }
            if (coopRouter.guestSyncTimer) clearTimeout(coopRouter.guestSyncTimer);
            const sendNow = () => {
                window.coopRoomApi.updateRoom(coopRouter.roomCode, {
                    p2Input,
                    guestPing: Date.now()
                }).catch(() => { });
            };
            if (withAction || immediate) {
                sendNow();
            } else {
                coopRouter.guestSyncTimer = setTimeout(sendNow, 25);
            }
        }

        function startCoopGame() {
            soloMode = 'classic';
            leaveCoopRouter();
            const modal = document.getElementById('multiplayerModal');
            if (modal) modal.classList.add('hidden');
            isMultiplayer = true;
            multiplayerMode = 'coop';
            passiveAbility = null;
            passiveSlots = [];
            passiveAbility2 = null;
            passiveSlots2 = [];
            level = 1;
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            startLevel();
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
        }

        function startVsSwapGame() {
            soloMode = 'classic';
            leaveCoopRouter();
            const modal = document.getElementById('multiplayerModal');
            if (modal) modal.classList.add('hidden');
            isMultiplayer = true;
            multiplayerMode = 'vs';
            enemyRolePlayer = 2; // Awal: P1 = User, P2 = Enemy
            roleSwapTimer = 600 + Math.floor(Math.random() * 360); // Acak 10-16 detik pertama
            hunterSkillType = null;
            hunterSkillTimer = 0;
            hunterSkillCooldown = 0;
            passiveAbility = null;
            passiveSlots = [];
            passiveAbility2 = null;
            passiveSlots2 = [];
            level = 1;
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            startLevel();
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
        }

        function startGame() {
            soloMode = 'classic';
            leaveCoopRouter();
            isMultiplayer = false;
            multiplayerMode = 'coop';
            passiveAbility2 = null;
            passiveSlots2 = [];
            level = 1;
            document.getElementById('menuScreen').classList.add('hidden');
            document.getElementById('msgScreen').classList.add('hidden');
            startLevel();

            // SHOW MOBILE GUN BTN
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
        }

        function startLevel(isContinue) {
            if (window.OrdalDownloader && !window.OrdalDownloader.isReady()) {
                window.OrdalDownloader.requireReady(() => startLevel(isContinue));
                return;
            }

            // FIX (level 5+ VFX): Clear VFX objects from previous level to prevent memory buildup
            if (_vfxState.threeInit && _vfxState.threeScene) {
                _vfxState.threeObjs.forEach(obj => {
                    try {
                        _vfxState.threeScene.remove(obj.mesh);
                        if (obj.mesh && obj.mesh.geometry) obj.mesh.geometry.dispose();
                        if (obj.mesh && obj.mesh.material) obj.mesh.material.dispose();
                    } catch (e) { }
                });
                _vfxState.threeObjs = [];
            }
            if (_vfxState.pixiInit && _vfxState.pixiApp) {
                _vfxState.pixiSprites.forEach(p => {
                    try {
                        _vfxState.pixiApp.stage.removeChild(p.sp);
                        p.sp.destroy();
                    } catch (e) { }
                });
                _vfxState.pixiSprites = [];
                _vfxState.pixiRings.forEach(r => {
                    try {
                        _vfxState.pixiApp.stage.removeChild(r.g);
                        r.g.destroy();
                    } catch (e) { }
                });
                _vfxState.pixiRings = [];
            }

            isGameRunning = false;
            isPaused = false;
            gameState = 'PLAYING';
            cardQueue = [];
            cardState.active = false;
            cardState.callback = null;
            activeEffectType = null;
            activeEffectTimer = 0;
            activeEffectIcon = '';
            skillAnimations = [];
            floatingTexts = [];
            particles = [];
            enemyBullets = [];
            playerBullets = [];
            activeJets = []; activeBombs = []; activeHelis = []; allySoldiers = []; allyVehicles = [];
            ammo = 0;
            ammo2 = 0;
            rampageTimer = 0;
            orbCounterTimer = 0;
            player.alpha = 1.0; player.scale = 1.0;
            player2.alpha = 1.0; player2.scale = 1.0;
            if (isMultiplayer) player2.alive = true;

            // VS Swap: reset hunter state tiap level baru, acak ulang siapa hunter
            if (isMultiplayer && multiplayerMode === 'vs') {
                hunterSkillType = null;
                hunterSkillTimer = 0;
                hunterSkillCooldown = 0;
                roleSwapTimer = Math.round((660 + Math.random() * 420) / (window.gameSpeedMultiplier || 1));
                // Acak ulang siapa jadi enemy hunter tiap level
                enemyRolePlayer = (Math.random() > 0.5) ? 1 : 2;
            }

            levelTextTimer = 90;
            doorUnlockTimer = 0;

            setTimeout(() => {
                if (_rafId) { cancelAnimationFrame(_rafId); _rafId = null; }
                if (coopRouter.active && coopRouter.role === 'guest') {
                    if (!Array.isArray(map) || map.length === 0) {
                        generateMap(level);
                    }
                    if (coopRouter.pendingHostState) {
                        applyCoopHostState(coopRouter.pendingHostState, { fromCache: false });
                        coopRouter.pendingHostState = null;
                    }
                } else {
                    generateMap(level);
                    if (!isMultiplayer && soloMode === 'survival_rush') {
                        ammo += 5;
                        if (passiveSlots.length < 2) {
                            const rushCard = { ...PASSIVE_TYPES[Math.floor(Math.random() * PASSIVE_TYPES.length)] };
                            addPassiveSlot(rushCard, false);
                        }
                    } else if (!isMultiplayer && soloMode === 'blitz_rampage') {
                        ammo += 8;
                        rampageTimer = 300;
                    } else if (!isMultiplayer && soloMode === 'phantom_stealth') {
                        activeEffectType = 'phantom';
                        activeEffectTimer = 240;
                        activeEffectIcon = '👻';
                    } else if (!isMultiplayer && soloMode === 'solo_swap') {
                        if (passiveSlots.length < 1) {
                            const swapCard = { ...PASSIVE_TYPES[Math.floor(Math.random() * PASSIVE_TYPES.length)] };
                            addPassiveSlot(swapCard, false);
                        }
                    }
                    // --- SOLO-ONLY UPGRADE BONUSES (NONAKTIF DI CO-OP) ---
                    if (window.arenaTexture === 'on' && window.currentWarBiome) {
                        spawnFloatingText(player.x, Math.max(1, player.y - 1), `ARENA: ${window.currentWarBiome.name}`, '#fbbf24');
                    }
                    soloSpawnShieldTimer = 0;
                    if (isSoloModeActive() && window.SoloUpgrade) {
                        const su = window.SoloUpgrade.getState();
                        if (su.shieldSeconds > 0) {
                            soloSpawnShieldTimer = su.shieldSeconds * 60;
                            spawnFloatingText(player.x, player.y, `SOLO SHIELD ${su.shieldSeconds}s!`, '#00f3ff');
                            if (typeof window.triggerVfxEffect === 'function') {
                                window.triggerVfxEffect('skill', player.x, player.y, '#00f3ff');
                            }
                        }
                        if (su.customSkill && su.customSkill !== 'random' && passiveSlots.length === 0) {
                            const customObj = PASSIVE_TYPES.find(p => p.effect === su.customSkill);
                            if (customObj) {
                                addPassiveSlot({ ...customObj }, false);
                            }
                        }
                    }
                    if (coopRouter.active && coopRouter.role === 'host') {
                        coopRouter.lastSentMapJson = '';
                        syncCoopRouterHost(true);
                    }
                }
                document.getElementById('levelVal').innerText = level;
                updateUI();
                updatePassiveIndicator();
                isGameRunning = true;
                _rafId = requestAnimationFrame(gameLoop);
            }, 300);

            // Ensure button is visible if starting level directly
            const btn = document.getElementById("mobileGunBtn");
            if (btn) btn.style.display = "block";
        }

        function updateUI() {
            let keyHtml = `<img src="img/icons/key.png" class="px-ico" alt="K">${keys}/${totalKeys}`;
            let ammoHtml = "";
            if (ammo > 0) ammoHtml += ` <img src="img/icons/gun.png" class="px-ico" alt="G">${ammo}`;
            if (isMultiplayer && ammo2 > 0) ammoHtml += ` P2<img src="img/icons/gun.png" class="px-ico" alt="G">${ammo2}`;
            document.getElementById('keyVal').innerHTML = keyHtml + ammoHtml;
        }

        const _customIconCache = {};
        function getCustomIconImg(src) {
            if (_customIconCache[src]) return _customIconCache[src];
            const img = new Image();
            img.src = src;
            _customIconCache[src] = img;
            return img;
        }

        // --- MILITARY GENERAL & WAR UNIFORM OVERLAY FOR PLAYER, PINKY & ENEMY ---
        function drawMilitaryUniform(px, py, variant) {
            ctx.save();
            if (variant === 'enemy') {
                // Baju militer musuh: armor tempur gelap + pangkat merah-emas + topi komandan
                ctx.fillStyle = '#232528';
                ctx.fillRect(px + 2, py + 15, TILE - 4, 13);
                ctx.fillStyle = '#5c1919';
                ctx.fillRect(px + 4, py + 16, 10, 6);
                ctx.fillRect(px + 16, py + 16, 10, 6);
                // Epaulet bahu musuh
                ctx.fillStyle = '#dc2626';
                ctx.fillRect(px + 1, py + 14, 6, 3);
                ctx.fillRect(px + TILE - 7, py + 14, 6, 3);
                // Sabuk
                ctx.fillStyle = '#18181b';
                ctx.fillRect(px + 2, py + 24, TILE - 4, 3);
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(px + 12, py + 24, 6, 3);
                // Topi / Helm tempur musuh
                ctx.fillStyle = '#2d3033';
                ctx.fillRect(px + 1, py - 3, TILE - 2, 9);
                ctx.fillStyle = '#dc2626';
                ctx.fillRect(px + 13, py - 1, 4, 4);
                ctx.fillStyle = '#ef4444';
                ctx.fillRect(px + 5, py + 4, TILE - 10, 2);
            } else if (variant === 'pink') {
                // Baju perang militer Pinky (terkurung maupun bebas)
                ctx.fillStyle = '#4b572a';
                ctx.fillRect(px + 4, py + 16, TILE - 8, 10);
                ctx.fillStyle = '#65733b';
                ctx.fillRect(px + 6, py + 17, 7, 5);
                ctx.fillRect(px + 17, py + 17, 7, 5);
                // Sabuk tempur
                ctx.fillStyle = '#1c1917';
                ctx.fillRect(px + 4, py + 23, TILE - 8, 3);
                ctx.fillStyle = '#f472b6';
                ctx.fillRect(px + 13, py + 23, 4, 3);
                // Helm perang militer + pita pink
                ctx.fillStyle = '#3b4620';
                ctx.fillRect(px + 3, py, TILE - 6, 7);
                ctx.fillStyle = '#f472b6';
                ctx.fillRect(px + 12, py - 2, 6, 3);
            } else {
                // Baju Jendral Militer (Player 1 / Player 2)
                const isP2 = (variant === 'player2');
                const coatColor = isP2 ? '#5c4d2c' : '#2e3a1f';
                const lapelColor = isP2 ? '#78653b' : '#40502c';
                const capColor = isP2 ? '#4d4024' : '#263019';
                // Jas Jendral
                ctx.fillStyle = coatColor;
                ctx.fillRect(px + 1, py + 15, TILE - 2, 13);
                ctx.fillStyle = lapelColor;
                ctx.fillRect(px + 5, py + 16, 8, 7);
                ctx.fillRect(px + 17, py + 16, 8, 7);
                // Epaulet Emas Bintang Jendral di kedua bahu
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(px, py + 14, 7, 3);
                ctx.fillRect(px + TILE - 7, py + 14, 7, 3);
                // Pita Medali Dada Jendral
                ctx.fillStyle = '#ef4444'; ctx.fillRect(px + 6, py + 18, 3, 2);
                ctx.fillStyle = '#3b82f6'; ctx.fillRect(px + 9, py + 18, 3, 2);
                ctx.fillStyle = '#facc15'; ctx.fillRect(px + 18, py + 18, 5, 2);
                // Sabuk & Gesper Emas Jendral
                ctx.fillStyle = '#1c1917';
                ctx.fillRect(px + 1, py + 24, TILE - 2, 3);
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(px + 12, py + 24, 6, 3);
                // Topi Pet Perwira / Jendral dengan Bintang Emas
                ctx.fillStyle = capColor;
                ctx.fillRect(px, py - 4, TILE, 8);
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(px + 2, py + 2, TILE - 4, 2); // Lis emas topi
                ctx.fillRect(px + 13, py - 3, 4, 4);     // Bintang Jendral
            }
            ctx.restore();
        }

        function updatePassiveIndicator() {
            const indicator = document.getElementById('passiveIndicator');
            if (!indicator) return;
            const slots1 = passiveSlots.length > 0 ? passiveSlots : (passiveAbility ? [passiveAbility] : []);
            const slots2 = (isMultiplayer && multiplayerMode === 'coop')
                ? (passiveSlots2.length > 0 ? passiveSlots2 : (passiveAbility2 ? [passiveAbility2] : []))
                : [];
            if (slots1.length > 0 || slots2.length > 0) {
                indicator.classList.remove('hidden');
                const html1 = slots1.map((s, idx) => `
            <div onclick="activatePassive(${idx})" title="P1: ${s.name || s.effect} (SHIFT)" style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:42px;height:42px;border:1.5px solid #00f3ff;border-radius:6px;background:rgba(10,15,28,0.92);cursor:pointer;position:relative;padding:2px 4px;">
                <img src="img/cards/${s.effect}.png" style="width:22px;height:22px;object-fit:contain;image-rendering:pixelated;" alt="${s.name || s.effect}">
                <span style="font-size:7px;color:#00f3ff;font-weight:bold;margin-top:2px;">P1#${idx + 1}</span>
            </div>
        `).join('');
                const html2 = slots2.map((s, idx) => `
            <div onclick="activatePassive2(${idx})" title="P2: ${s.name || s.effect} (TAB)" style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:42px;height:42px;border:1.5px solid #ffd700;border-radius:6px;background:rgba(28,22,8,0.92);cursor:pointer;position:relative;padding:2px 4px;">
                <img src="img/cards/${s.effect}.png" style="width:22px;height:22px;object-fit:contain;image-rendering:pixelated;" alt="${s.name || s.effect}">
                <span style="font-size:7px;color:#ffd700;font-weight:bold;margin-top:2px;">P2#${idx + 1}</span>
            </div>
        `).join('');
                indicator.innerHTML = html1 + html2;
            } else {
                indicator.classList.add('hidden');
                indicator.innerHTML = '<img src="img/icons/bolt.png" class="px-ico" alt="">';
            }
        }

        function drawSprite(x, y, type, extraData) {
            let px = x * TILE;
            let py = y * TILE;

            if (type === 'player') {
                px = player.visualX * TILE;
                py = player.visualY * TILE;
            }
            else if (type === 'player2') {
                px = player2.visualX * TILE;
                py = player2.visualY * TILE;
            }
            else if (type === 'pink_lady') {
                px = pinkLady.visualX * TILE;
                py = pinkLady.visualY * TILE;
            }

            if ((window.visualPolish !== 'off' || window.viewMode3D === '3d') &&
                ['player', 'player2', 'pink_lady', 'enemy', 'key', 'powerup'].includes(type)) {
                const shouldDrawShadow = !(type === 'player2' && (!isMultiplayer || !player2.alive || player2.alpha <= 0)) &&
                    !(type === 'player' && (gameState === 'DYING' || player.alpha <= 0));
                if (shouldDrawShadow) {
                    ctx.save();
                    ctx.fillStyle = window.viewMode3D === '3d' ? 'rgba(0,0,0,0.48)' : 'rgba(0,0,0,0.3)';
                    ctx.beginPath();
                    ctx.ellipse(px + TILE / 2, py + TILE - 2, TILE * 0.36, TILE * 0.14, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                    if (window.visualPolish !== 'off' && gameState === 'PLAYING') {
                        const phase = (type === 'key' || type === 'powerup') ? (x + y) * 0.8 : (type === 'player2' ? 1.5 : 0);
                        py += Math.sin(frameCount * 0.12 + phase) * 1.4;
                    }
                }
            }

            if (type === 'player2') {
                if (!isMultiplayer || !player2.alive || player2.alpha <= 0) return;

                const isP2Enemy = (multiplayerMode === 'vs' && enemyRolePlayer === 2);

                // VS mode: P2 memakai sprite enemy penuh (dengan skill glow)
                if (isP2Enemy) {
                    // Gambar sprite enemy di posisi P2
                    if (window.gameEnemyImg) ctx.drawImage(window.gameEnemyImg, px, py, TILE, TILE);
                    else {
                        ctx.fillStyle = "#ff2a2a"; ctx.fillRect(px, py, TILE, TILE);
                        ctx.fillStyle = "#ff8800"; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 5, py - 5); ctx.lineTo(px + 10, py); ctx.moveTo(px + 20, py); ctx.lineTo(px + 25, py - 5); ctx.lineTo(px + 30, py); ctx.fill();
                        ctx.fillStyle = "#ffd700"; ctx.beginPath(); ctx.moveTo(px + 5, py + 10); ctx.lineTo(px + 12, py + 14); ctx.lineTo(px + 5, py + 14); ctx.moveTo(px + 25, py + 10); ctx.lineTo(px + 18, py + 14); ctx.lineTo(px + 25, py + 14); ctx.fill();
                        ctx.fillStyle = "black"; ctx.fillRect(px + 8, py + 20, 14, 4);
                        ctx.fillStyle = "white"; ctx.fillRect(px + 9, py + 20, 3, 2); ctx.fillRect(px + 18, py + 20, 3, 2);
                    }
                    // Skill glow saat skill aktif
                    if (hunterSkillTimer > 0 && hunterSkillType) {
                        ctx.save();
                        if (hunterSkillType === 'ghost') {
                            ctx.globalAlpha = 0.45 + Math.sin(frameCount * 0.25) * 0.15;
                            ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2;
                            ctx.strokeRect(px - 2, py - 2, TILE + 4, TILE + 4);
                        } else if (hunterSkillType === 'speed') {
                            ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.5;
                            ctx.strokeRect(px - 2, py - 2, TILE + 4, TILE + 4);
                            ctx.beginPath(); ctx.moveTo(px - 5, py + 8); ctx.lineTo(px + TILE + 5, py + 8);
                            ctx.moveTo(px - 5, py + TILE - 8); ctx.lineTo(px + TILE + 5, py + TILE - 8); ctx.stroke();
                        } else if (hunterSkillType === 'breaker') {
                            ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.5;
                            ctx.strokeRect(px - 1, py - 1, TILE + 2, TILE + 2);
                        } else if (hunterSkillType === 'blink') {
                            ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2;
                            ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.6, -frameCount * 0.15, -frameCount * 0.15 + Math.PI * 1.4); ctx.stroke();
                        } else if (hunterSkillType === 'smart') {
                            ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 2;
                            ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.65, frameCount * 0.12, frameCount * 0.12 + Math.PI * 1.3); ctx.stroke();
                        }
                        ctx.restore();
                        // Skill icon
                        let icon2 = '';
                        if (hunterSkillType === 'ghost') icon2 = '👻';
                        else if (hunterSkillType === 'speed') icon2 = '⚡';
                        else if (hunterSkillType === 'smart') icon2 = '🧠';
                        else if (hunterSkillType === 'breaker') icon2 = '🔨';
                        else if (hunterSkillType === 'blink') icon2 = '🌌';
                        ctx.font = "13px Arial"; ctx.textAlign = "center";
                        ctx.fillText(icon2, px + TILE / 2, py - 8);
                    }
                    // Label P2
                    ctx.font = "bold 7px Arial"; ctx.fillStyle = "#ffd700"; ctx.textAlign = "center";
                    ctx.fillText("P2▲", px + TILE / 2, py - (hunterSkillTimer > 0 ? 20 : 4));
                    // Cooldown bar
                    if (hunterSkillCooldown > 0) {
                        const barW = TILE - 4;
                        const ratio = 1 - hunterSkillCooldown / 240;
                        ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(px + 2, py - 5, barW, 3);
                        ctx.fillStyle = "#ff3b5c"; ctx.fillRect(px + 2, py - 5, barW * ratio, 3);
                    }
                    return;
                }

                // CO-OP: sprite kuning
                ctx.save();
                if (gameState === 'TRANSITION') {
                    const cx = px + TILE / 2;
                    const cy = py + TILE / 2;
                    ctx.translate(cx, cy);
                    ctx.scale(player2.scale, player2.scale);
                    ctx.globalAlpha = player2.alpha;
                    ctx.translate(-cx, -cy);
                }
                if (player2.stuckTimer > 0) {
                    ctx.fillStyle = "#5c4033";
                    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE - 2, 10, 0, Math.PI); ctx.fill();
                }
                ctx.fillStyle = "#ffd700"; ctx.fillRect(px, py, TILE, TILE);
                ctx.fillStyle = "#cc9900"; ctx.fillRect(px, py + TILE - 4, TILE, 4);
                ctx.fillStyle = "white"; ctx.fillRect(px + 6, py + 8, 5, 5); ctx.fillRect(px + 19, py + 8, 5, 5);
                ctx.fillStyle = "black"; ctx.fillRect(px + 8, py + 10, 2, 2); ctx.fillRect(px + 21, py + 10, 2, 2);
                ctx.fillStyle = "#996600"; ctx.fillRect(px + 10, py + 18, 10, 4);
                if (window.arenaTexture === 'on') drawMilitaryUniform(px, py, 'player2');
                if (rampageTimer > 0) {
                    ctx.strokeStyle = `hsl(${frameCount * 10}, 100%, 50%)`;
                    ctx.lineWidth = 3; ctx.strokeRect(px - 2, py - 2, TILE + 4, TILE + 4);
                }
                if (activeEffectType === 'shield' || soloSpawnShieldTimer > 0) {
                    ctx.strokeStyle = "#ffd700"; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE / 2 + 3, frameCount * 0.08, frameCount * 0.08 + Math.PI * 1.4); ctx.stroke();
                }
                ctx.restore();
                return;
            }

            if (type === 'player') {
                if (gameState === 'DYING' || player.alpha <= 0) return;

                const isP1Enemy = (isMultiplayer && multiplayerMode === 'vs' && enemyRolePlayer === 1) || (!isMultiplayer && soloMode === 'solo_swap' && soloSwapIsEnemy);

                // VS mode P1 menjadi enemy hunter — render seperti P2 enemy (tanpa ctx.save/restore mismatch)
                if (isP1Enemy) {
                    if (window.gameEnemyImg) ctx.drawImage(window.gameEnemyImg, px, py, TILE, TILE);
                    else {
                        ctx.fillStyle = "#ff2a2a"; ctx.fillRect(px, py, TILE, TILE);
                        ctx.fillStyle = "#ff8800"; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 5, py - 5); ctx.lineTo(px + 10, py); ctx.moveTo(px + 20, py); ctx.lineTo(px + 25, py - 5); ctx.lineTo(px + 30, py); ctx.fill();
                        ctx.fillStyle = "#ffd700"; ctx.beginPath(); ctx.moveTo(px + 5, py + 10); ctx.lineTo(px + 12, py + 14); ctx.lineTo(px + 5, py + 14); ctx.moveTo(px + 25, py + 10); ctx.lineTo(px + 18, py + 14); ctx.lineTo(px + 25, py + 14); ctx.fill();
                        ctx.fillStyle = "black"; ctx.fillRect(px + 8, py + 20, 14, 4);
                        ctx.fillStyle = "white"; ctx.fillRect(px + 9, py + 20, 3, 2); ctx.fillRect(px + 18, py + 20, 3, 2);
                    }
                    // Skill glow saat skill aktif
                    if (hunterSkillTimer > 0 && hunterSkillType) {
                        ctx.save();
                        if (hunterSkillType === 'ghost') {
                            ctx.globalAlpha = 0.45 + Math.sin(frameCount * 0.25) * 0.15;
                            ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2;
                            ctx.strokeRect(px - 2, py - 2, TILE + 4, TILE + 4);
                        } else if (hunterSkillType === 'speed') {
                            ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.5;
                            ctx.strokeRect(px - 2, py - 2, TILE + 4, TILE + 4);
                            ctx.beginPath(); ctx.moveTo(px - 5, py + 8); ctx.lineTo(px + TILE + 5, py + 8);
                            ctx.moveTo(px - 5, py + TILE - 8); ctx.lineTo(px + TILE + 5, py + TILE - 8); ctx.stroke();
                        } else if (hunterSkillType === 'breaker') {
                            ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.5;
                            ctx.strokeRect(px - 1, py - 1, TILE + 2, TILE + 2);
                        } else if (hunterSkillType === 'blink') {
                            ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2;
                            ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.6, -frameCount * 0.15, -frameCount * 0.15 + Math.PI * 1.4); ctx.stroke();
                        } else if (hunterSkillType === 'smart') {
                            ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 2;
                            ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.65, frameCount * 0.12, frameCount * 0.12 + Math.PI * 1.3); ctx.stroke();
                        }
                        ctx.restore();
                        let icon1 = '';
                        if (hunterSkillType === 'ghost') icon1 = '👻';
                        else if (hunterSkillType === 'speed') icon1 = '⚡';
                        else if (hunterSkillType === 'smart') icon1 = '🧠';
                        else if (hunterSkillType === 'breaker') icon1 = '🔨';
                        else if (hunterSkillType === 'blink') icon1 = '🌌';
                        ctx.font = "13px Arial"; ctx.textAlign = "center";
                        ctx.fillText(icon1, px + TILE / 2, py - 8);
                    }
                    // Label P1 (cyan — ini si hunter)
                    ctx.font = "bold 7px Arial"; ctx.fillStyle = "#00f3ff"; ctx.textAlign = "center";
                    ctx.fillText("P1▲", px + TILE / 2, py - (hunterSkillTimer > 0 ? 20 : 4));
                    // Cooldown bar
                    if (hunterSkillCooldown > 0) {
                        const barW = TILE - 4;
                        const ratio = 1 - hunterSkillCooldown / 240;
                        ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(px + 2, py - 5, barW, 3);
                        ctx.fillStyle = "#ff3b5c"; ctx.fillRect(px + 2, py - 5, barW * ratio, 3);
                    }
                    return;
                }

                ctx.save();

                if (gameState === 'TRANSITION') {
                    const cx = px + TILE / 2;
                    const cy = py + TILE / 2;
                    ctx.translate(cx, cy);
                    ctx.scale(player.scale, player.scale);
                    ctx.globalAlpha = player.alpha;
                    ctx.translate(-cx, -cy);
                }

                if (player.stuckTimer > 0) {
                    ctx.fillStyle = "#5c4033";
                    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE - 2, 10, 0, Math.PI); ctx.fill();
                }

                if (window.gamePlayerImg) ctx.drawImage(window.gamePlayerImg, px, py, TILE, TILE);
                else {
                    ctx.fillStyle = "#00c3ff"; ctx.fillRect(px, py, TILE, TILE);
                    ctx.fillStyle = "#008acb"; ctx.fillRect(px, py + TILE - 4, TILE, 4);
                    ctx.fillStyle = "white"; ctx.fillRect(px + 6, py + 8, 5, 5); ctx.fillRect(px + 19, py + 8, 5, 5);
                    ctx.fillStyle = "black"; ctx.fillRect(px + 8, py + 10, 2, 2); ctx.fillRect(px + 21, py + 10, 2, 2);
                    ctx.fillStyle = "#005f8c"; ctx.fillRect(px + 10, py + 18, 10, 4);
                }
                if (window.arenaTexture === 'on') drawMilitaryUniform(px, py, 'player');

                if (rampageTimer > 0) {
                    ctx.strokeStyle = `hsl(${frameCount * 10}, 100%, 50%)`;
                    ctx.lineWidth = 3;
                    ctx.strokeRect(px - 2, py - 2, TILE + 4, TILE + 4);
                    ctx.font = "10px Arial"; ctx.fillStyle = "white"; ctx.textAlign = "center";
                    ctx.fillText(Math.ceil(rampageTimer / 60) + "s", px + TILE / 2, py - 10);
                }

                if (activeEffectType === 'shield' || soloSpawnShieldTimer > 0) {
                    ctx.save();
                    ctx.strokeStyle = "#00ffaa"; ctx.lineWidth = 2.5;
                    ctx.shadowColor = "#00ffaa"; ctx.shadowBlur = 8;
                    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE / 2 + 3, frameCount * 0.08, frameCount * 0.08 + Math.PI * 1.4); ctx.stroke();
                    ctx.strokeStyle = "gold";
                    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE / 2 + 1, -frameCount * 0.1, -frameCount * 0.1 + Math.PI * 1.2); ctx.stroke();
                    ctx.restore();
                }
                if (activeEffectType === 'fireball' && activeEffectTimer > 0) {
                    for (let i = 0; i < 3; i++) {
                        const ang = frameCount * 0.14 + (i * Math.PI * 2 / 3);
                        const fx = px + TILE / 2 + Math.cos(ang) * (TILE * 0.65);
                        const fy = py + TILE / 2 + Math.sin(ang) * (TILE * 0.65);
                        ctx.fillStyle = i % 2 === 0 ? "#ff5500" : "#ffcc00";
                        ctx.beginPath(); ctx.arc(fx, fy, 3.5, 0, Math.PI * 2); ctx.fill();
                    }
                }
                if (activeEffectType === 'freeze' && activeEffectTimer > 0) {
                    ctx.strokeStyle = "rgba(0, 255, 255, 0.85)"; ctx.lineWidth = 2;
                    ctx.strokeRect(px - 2, py - 2, TILE + 4, TILE + 4);
                }
                if (activeEffectType === 'confuse' && activeEffectTimer > 0) {
                    for (let i = 0; i < 2; i++) {
                        const ang = frameCount * 0.15 + i * Math.PI;
                        ctx.fillStyle = "#ff00ff";
                        ctx.beginPath();
                        ctx.arc(px + TILE / 2 + Math.cos(ang) * 12, py - 2 + Math.sin(ang * 2) * 3, 2.5, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                if ((activeEffectType === 'speed' || activeEffectType === 'dash') && activeEffectTimer > 0) {
                    ctx.strokeStyle = "rgba(0, 220, 255, 0.7)"; ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(px - 4, py + 6); ctx.lineTo(px + TILE + 4, py + 6);
                    ctx.moveTo(px - 6, py + TILE - 6); ctx.lineTo(px + TILE + 2, py + TILE - 6);
                    ctx.stroke();
                }
                if (activeEffectType === 'phantom') {
                    ctx.globalAlpha = 0.45 + Math.sin(frameCount * 0.2) * 0.15;
                    ctx.strokeStyle = "rgba(200, 220, 255, 0.7)"; ctx.lineWidth = 1.5;
                    ctx.strokeRect(px - 1, py - 1, TILE + 2, TILE + 2);
                }
                if (activeEffectType === 'kamikaze') {
                    ctx.fillStyle = "rgba(255, 40, 0, 0.42)"; ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 3, 0, Math.PI * 2); ctx.fill();
                }
                if (activeEffectType === 'overdrive' && activeEffectTimer > 0) {
                    ctx.strokeStyle = "#00ffcc"; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE / 2 + 4, frameCount * 0.16, frameCount * 0.16 + Math.PI * 1.5); ctx.stroke();
                }
                if (activeEffectType === 'prism' && activeEffectTimer > 0) {
                    ctx.strokeStyle = `hsl(${(frameCount * 8) % 360}, 100%, 65%)`;
                    ctx.lineWidth = 2.5;
                    ctx.strokeRect(px - 3, py - 3, TILE + 6, TILE + 6);
                }

                if (activeEffectType && activeEffectTimer > 0) {
                    ctx.globalAlpha = 1.0;
                    ctx.font = "14px Arial";
                    ctx.textAlign = "center";
                    ctx.shadowColor = "black"; ctx.shadowBlur = 4;
                    ctx.fillStyle = "white";

                    let secondsLeft = Math.ceil(activeEffectTimer / 60);
                    let displayText = activeEffectIcon;
                    if (activeEffectType !== 'system_msg') displayText += " " + secondsLeft + "s";

                    ctx.fillText(displayText, px + TILE / 2, py - 8);
                    ctx.shadowBlur = 0;
                }

                ctx.restore();

            } else if (type === 'pink_lady') {
                if (pinkLady.dead || !pinkLady.active || pinkLady.exited) return;

                // Draw CAGE if not freed
                if (!pinkLady.freed) {
                    ctx.fillStyle = "#333";
                    ctx.fillRect(px, py, TILE, TILE);
                    ctx.strokeStyle = "pink";
                    ctx.lineWidth = 2;
                    ctx.strokeRect(px, py, TILE, TILE);
                    // Bars
                    ctx.beginPath();
                    ctx.moveTo(px + 10, py); ctx.lineTo(px + 10, py + TILE);
                    ctx.moveTo(px + 20, py); ctx.lineTo(px + 20, py + TILE);
                    ctx.stroke();
                }

                // DRAW PINK CHARACTER
                ctx.fillStyle = "#ff69b4"; // Hot Pink
                ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
                ctx.fillStyle = "white";
                ctx.fillRect(px + 8, py + 8, 4, 4); ctx.fillRect(px + 18, py + 8, 4, 4);
                ctx.fillStyle = "black";
                ctx.fillRect(px + 10, py + 10, 2, 2); ctx.fillRect(px + 20, py + 10, 2, 2);

                // Ribbon
                ctx.fillStyle = "red";
                ctx.fillRect(px + 12, py - 2, 6, 6);
                if (window.arenaTexture === 'on') drawMilitaryUniform(px, py, 'pink');

                // SKILL EFFECTS ON PINK (She mimics player)
                if (activeEffectType === 'shield' || soloSpawnShieldTimer > 0) {
                    ctx.strokeStyle = "gold"; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE / 2, 0, Math.PI * 2); ctx.stroke();
                }
                if (activeEffectType === 'phantom') ctx.globalAlpha = 0.5;

                // Help text if trapped
                if (!pinkLady.freed) {
                    ctx.fillStyle = "white";
                    ctx.font = "10px Arial";
                    ctx.textAlign = "center";
                    ctx.fillText("HELP!", px + TILE / 2, py - 5);
                } else {
                    ctx.fillStyle = "lightpink";
                    ctx.font = "10px Arial";
                    ctx.textAlign = "center";
                    const heartImg = getCustomIconImg('img/icons/heart.png');
                    if (heartImg.complete && heartImg.naturalWidth > 0) {
                        ctx.drawImage(heartImg, px + TILE / 2 - 6, py - 14, 12, 12);
                    }
                }
                ctx.globalAlpha = 1.0;

            } else if (type === 'enemy') {
                if (window.gameEnemyImg) ctx.drawImage(window.gameEnemyImg, px, py, TILE, TILE);
                else {
                    ctx.fillStyle = "#ff2a2a"; ctx.fillRect(px, py, TILE, TILE);
                    ctx.fillStyle = "#ff8800"; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 5, py - 5); ctx.lineTo(px + 10, py); ctx.moveTo(px + 20, py); ctx.lineTo(px + 25, py - 5); ctx.lineTo(px + 30, py); ctx.fill();
                    ctx.fillStyle = "#ffd700"; ctx.beginPath(); ctx.moveTo(px + 5, py + 10); ctx.lineTo(px + 12, py + 14); ctx.lineTo(px + 5, py + 14); ctx.moveTo(px + 25, py + 10); ctx.lineTo(px + 18, py + 14); ctx.lineTo(px + 25, py + 14); ctx.fill();
                    ctx.fillStyle = "black"; ctx.fillRect(px + 8, py + 20, 14, 4);
                    ctx.fillStyle = "white"; ctx.fillRect(px + 9, py + 20, 3, 2); ctx.fillRect(px + 18, py + 20, 3, 2);
                }
                if (window.arenaTexture === 'on') drawMilitaryUniform(px, py, 'enemy');

                if (extraData && extraData.skillActive) {
                    ctx.save();
                    if (extraData.skillType === 'ghost') {
                        ctx.globalAlpha = 0.45 + Math.sin(frameCount * 0.25) * 0.15;
                        ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2;
                        ctx.strokeRect(px - 2, py - 2, TILE + 4, TILE + 4);
                    }
                    if (extraData.skillType === 'speed') {
                        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.5;
                        ctx.strokeRect(px - 2, py - 2, TILE + 4, TILE + 4);
                        ctx.beginPath();
                        ctx.moveTo(px - 5, py + 8); ctx.lineTo(px + TILE + 5, py + 8);
                        ctx.moveTo(px - 5, py + TILE - 8); ctx.lineTo(px + TILE + 5, py + TILE - 8);
                        ctx.stroke();
                    }
                    if (extraData.skillType === 'smart') {
                        ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.65, frameCount * 0.12, frameCount * 0.12 + Math.PI * 1.3);
                        ctx.stroke();
                    }
                    if (extraData.skillType === 'breaker') {
                        ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.5;
                        ctx.strokeRect(px - 1, py - 1, TILE + 2, TILE + 2);
                    }
                    if (extraData.skillType === 'blink') {
                        ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.6, -frameCount * 0.15, -frameCount * 0.15 + Math.PI * 1.4);
                        ctx.stroke();
                    }
                    ctx.restore();

                    ctx.globalAlpha = 1.0;
                    ctx.font = "14px Arial";
                    ctx.textAlign = "center";
                    let icon = '';
                    if (extraData.skillType === 'ghost') icon = '👻';
                    else if (extraData.skillType === 'speed') icon = '⚡';
                    else if (extraData.skillType === 'smart') icon = '🧠';
                    else if (extraData.skillType === 'breaker') icon = '🔨';
                    else if (extraData.skillType === 'blink') icon = '🌌';
                    ctx.fillText(icon, px + TILE / 2, py - 8);
                }

                if (activeEffectType === 'freeze' || activeEffectType === 'timestop') {
                    ctx.save();
                    ctx.fillStyle = "rgba(0, 255, 255, 0.5)"; ctx.fillRect(px, py, TILE, TILE);
                    // Ice crystal pattern overlay
                    ctx.strokeStyle = 'rgba(180,255,255,0.75)'; ctx.lineWidth = 1.3;
                    ctx.beginPath();
                    ctx.moveTo(px + TILE / 2, py); ctx.lineTo(px + TILE / 2, py + TILE);
                    ctx.moveTo(px, py + TILE / 2); ctx.lineTo(px + TILE, py + TILE / 2);
                    ctx.moveTo(px + 4, py + 4); ctx.lineTo(px + TILE - 4, py + TILE - 4);
                    ctx.moveTo(px + TILE - 4, py + 4); ctx.lineTo(px + 4, py + TILE - 4);
                    ctx.stroke();
                    ctx.restore();
                }
                // Ambient enemy threat glow (always rendered when polish is on)
                if (window.visualPolish !== 'off') {
                    const threatPulse = 0.42 + Math.sin(frameCount * 0.14 + (x + y) * 0.7) * 0.26;
                    ctx.save();
                    ctx.globalAlpha = threatPulse * 0.5;
                    ctx.strokeStyle = '#ff2200'; ctx.lineWidth = 1.8;
                    ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 14;
                    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.62, 0, Math.PI * 2); ctx.stroke();
                    ctx.globalAlpha = (0.4 + Math.sin(frameCount * 0.19 + x * 0.5) * 0.2) * 0.6;
                    ctx.strokeStyle = '#ff6600'; ctx.lineWidth = 1.4; ctx.shadowBlur = 8;
                    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.5, frameCount * -0.09, frameCount * -0.09 + Math.PI * 1.2); ctx.stroke();
                    ctx.restore();
                }
                ctx.globalAlpha = 1.0;
            } else if (type === 'decoy') {
                const decImg = getCustomIconImg('img/icons/gift.png');
                if (decImg.complete && decImg.naturalWidth > 0) {
                    ctx.drawImage(decImg, px + 3, py + 3, TILE - 6, TILE - 6);
                } else {
                    ctx.fillStyle = "#ffa500"; ctx.fillRect(px + 6, py + 6, TILE - 12, TILE - 12);
                }
            } else if (type === 'key') {
                const keyImg = getCustomIconImg('img/icons/key.png');
                if (keyImg.complete && keyImg.naturalWidth > 0) {
                    ctx.drawImage(keyImg, px + 2, py + 2, TILE - 4, TILE - 4);
                } else {
                    ctx.fillStyle = "#ffd700"; ctx.fillRect(px + 10, py + 5, 10, 10); ctx.fillRect(px + 13, py + 15, 4, 10);
                }
            } else if (type === 'door_locked') {
                ctx.fillStyle = "#4b0082"; ctx.fillRect(px, py, TILE, TILE); ctx.strokeStyle = "#d400ff"; ctx.lineWidth = 2; ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10); ctx.fillStyle = "#d400ff"; ctx.fillRect(px + 12, py + 12, 6, 6);
            } else if (type === 'door_open') {
                ctx.fillStyle = "#00ff41"; ctx.fillRect(px, py, TILE, TILE);
                ctx.fillStyle = "black"; ctx.fillRect(px + 5, py + 5, TILE - 10, TILE - 10);

                if (doorUnlockTimer > 0) {
                    ctx.save();
                    let progress = doorUnlockTimer / 45;
                    ctx.globalAlpha = progress;
                    let shakeX = (Math.random() - 0.5) * 4;
                    ctx.translate(px + shakeX, py);
                    ctx.fillStyle = "#4b0082"; ctx.fillRect(0, 0, TILE, TILE);
                    ctx.strokeStyle = "#d400ff"; ctx.lineWidth = 2; ctx.strokeRect(5, 5, TILE - 10, TILE - 10);
                    ctx.fillStyle = "#d400ff"; ctx.fillRect(12, 12, 6, 6);
                    ctx.restore();
                }

            } else if (type === 'spike') {
                const spikeCx = px + TILE / 2, spikeCy = py + TILE / 2;
                if (window.arenaTexture === 'on') {
                    ctx.fillStyle = '#262724';
                    ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
                    ctx.fillStyle = 'rgba(217, 119, 6, 0.45)';
                    ctx.fillRect(px + 2, py + TILE - 5, TILE - 4, 3);
                    ctx.strokeStyle = '#111';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
                }
                if (spikeState) {
                    // Active spikes: glowing metallic with blood-red glow
                    ctx.save();
                    ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 10;
                    ctx.fillStyle = "#e2e8f0";
                    ctx.beginPath(); ctx.moveTo(spikeCx, py + 1); ctx.lineTo(px + TILE - 1, py + TILE - 1); ctx.lineTo(px + 1, py + TILE - 1); ctx.closePath(); ctx.fill();
                    ctx.strokeStyle = "#ff2222"; ctx.lineWidth = 1.8; ctx.stroke();
                    // Smaller inner spike
                    ctx.fillStyle = "#ffffff";
                    ctx.beginPath(); ctx.moveTo(spikeCx, py + 7); ctx.lineTo(px + TILE - 8, py + TILE - 7); ctx.lineTo(px + 8, py + TILE - 7); ctx.closePath(); ctx.fill();
                    // Danger pulse ring
                    const spPulse = 0.5 + Math.sin(frameCount * 0.28) * 0.4;
                    ctx.globalAlpha = spPulse;
                    ctx.strokeStyle = '#ff0000'; ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.arc(spikeCx, py + TILE - 5, TILE * 0.35, 0, Math.PI * 2); ctx.stroke();
                    ctx.restore();
                } else {
                    // Dormant spikes: warning pulse
                    ctx.fillStyle = "#2a2a2a"; ctx.beginPath(); ctx.arc(spikeCx, spikeCy, 6, 0, Math.PI * 2); ctx.fill();
                    const warnPhase = (frameCount % 60) / 60;
                    if (warnPhase > 0.65) {
                        ctx.save();
                        ctx.globalAlpha = (warnPhase - 0.65) / 0.35;
                        ctx.strokeStyle = "rgba(255, 60, 60, 0.9)"; ctx.lineWidth = 1.8;
                        ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 8;
                        ctx.beginPath(); ctx.arc(spikeCx, spikeCy, 9, 0, Math.PI * 2); ctx.stroke();
                        ctx.restore();
                    }
                    // Static tiny spike tips
                    ctx.fillStyle = "#777";
                    ctx.beginPath(); ctx.moveTo(spikeCx, spikeCy - 10); ctx.lineTo(spikeCx - 3, spikeCy - 3); ctx.lineTo(spikeCx + 3, spikeCy - 3); ctx.closePath(); ctx.fill();
                }
            } else if (type === 'powerup') {
                ctx.fillStyle = "cyan"; ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE / 3, 0, Math.PI * 2); ctx.fill();
                ctx.shadowBlur = 10; ctx.shadowColor = "cyan"; ctx.fillStyle = "white"; ctx.font = "12px Press Start 2P"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("?", px + TILE / 2, py + TILE / 2); ctx.shadowBlur = 0;

            } else if (type === 'eraser') {
                // Custom pixel-art eraser block
                ctx.fillStyle = "#f472b6"; ctx.fillRect(px + 5, py + 8, TILE - 10, TILE - 16);
                ctx.fillStyle = "#ffffff"; ctx.fillRect(px + 15, py + 8, TILE - 20, TILE - 16);
                ctx.strokeStyle = "#fdf2f8"; ctx.lineWidth = 1.5; ctx.strokeRect(px + 5, py + 8, TILE - 10, TILE - 16);
            } else if (type === 'rampage') {
                const fireImg = getCustomIconImg('img/icons/fire.png');
                if (fireImg.complete && fireImg.naturalWidth > 0) {
                    ctx.drawImage(fireImg, px + 2, py + 2, TILE - 4, TILE - 4);
                } else {
                    ctx.fillStyle = "#ff3b5c"; ctx.fillRect(px + 6, py + 6, TILE - 12, TILE - 12);
                }
            } else if (type === 'gun') {
                const gunImg = getCustomIconImg('img/icons/gun.png');
                if (gunImg.complete && gunImg.naturalWidth > 0) {
                    ctx.drawImage(gunImg, px + 2, py + 2, TILE - 4, TILE - 4);
                } else {
                    ctx.fillStyle = "#00f3ff"; ctx.fillRect(px + 6, py + 10, TILE - 12, 8);
                }
            } else if (type === 'jet_caller') {
                const jetItemImg = getCustomIconImg('img/war/jet_0.png');
                ctx.save();
                ctx.imageSmoothingEnabled = false;
                ctx.fillStyle = 'rgba(0, 243, 255, 0.22)';
                ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.45, 0, Math.PI * 2); ctx.fill();
                if (jetItemImg && jetItemImg.complete && jetItemImg.naturalWidth > 0) {
                    ctx.drawImage(jetItemImg, px + 2, py + 2, TILE - 4, TILE - 4);
                }
                ctx.restore();
            } else if (type === 'heli_caller') {
                const heliItemImg = getCustomIconImg('img/war/heli_0.png');
                ctx.save();
                ctx.imageSmoothingEnabled = false;
                ctx.fillStyle = 'rgba(132, 204, 22, 0.22)';
                ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.45, 0, Math.PI * 2); ctx.fill();
                if (heliItemImg && heliItemImg.complete && heliItemImg.naturalWidth > 0) {
                    ctx.drawImage(heliItemImg, px + 2, py + 2, TILE - 4, TILE - 4);
                }
                ctx.restore();

            } else if (type === 'saw') {
                const isHacked = (activeEffectType === 'hack' && activeEffectTimer > 0);
                // Smooth interpolation: use visualX/visualY if available
                const sawVx = (typeof extraData !== 'undefined' && extraData && typeof extraData.visualX === 'number') ? extraData.visualX : x;
                const sawVy = (typeof extraData !== 'undefined' && extraData && typeof extraData.visualY === 'number') ? extraData.visualY : y;
                const sawPx = sawVx * TILE;
                const sawPy = sawVy * TILE;
                ctx.save();
                ctx.translate(sawPx + TILE / 2, sawPy + TILE / 2);

                if (!isHacked) {
                    // Motion trail effect
                    ctx.save();
                    const trailAlpha = 0.22 + Math.sin(frameCount * 0.3) * 0.1;
                    ctx.globalAlpha = trailAlpha;
                    ctx.fillStyle = '#00f3ff';
                    ctx.beginPath(); ctx.arc(0, 0, TILE * 0.55, 0, Math.PI * 2); ctx.fill();
                    ctx.restore();

                    // Electric lightning arcs
                    ctx.strokeStyle = "#00f3ff";
                    ctx.lineWidth = 1.8;
                    ctx.shadowColor = "#00f3ff";
                    ctx.shadowBlur = 10;
                    for (let arc = 0; arc < 4; arc++) {
                        const startAng = (arc / 4) * Math.PI * 2 + frameCount * 0.08;
                        ctx.beginPath();
                        ctx.moveTo(Math.cos(startAng) * (TILE * 0.42), Math.sin(startAng) * (TILE * 0.42));
                        const midAng = startAng + (Math.random() - 0.5) * 0.9;
                        ctx.lineTo(Math.cos(midAng) * (TILE * 0.68), Math.sin(midAng) * (TILE * 0.68));
                        const endAng = midAng + (Math.random() - 0.5) * 0.6;
                        ctx.lineTo(Math.cos(endAng) * (TILE * 0.5), Math.sin(endAng) * (TILE * 0.5));
                        ctx.stroke();
                    }
                    ctx.shadowBlur = 0;

                    // Outer danger ring (pulsing)
                    const dangerPulse = 0.5 + Math.sin(frameCount * 0.22) * 0.3;
                    ctx.strokeStyle = `rgba(0, 243, 255, ${dangerPulse})`;
                    ctx.lineWidth = 2.2;
                    ctx.beginPath(); ctx.arc(0, 0, TILE * 0.6, 0, Math.PI * 2); ctx.stroke();

                    ctx.rotate(frameCount * 0.28);
                } else {
                    // Hacked: green stopped
                    ctx.strokeStyle = "#00ff41"; ctx.lineWidth = 2.5;
                    ctx.shadowColor = '#00ff41'; ctx.shadowBlur = 8;
                    ctx.beginPath(); ctx.arc(0, 0, TILE * 0.56, 0, Math.PI * 2); ctx.stroke();
                    ctx.shadowBlur = 0;
                }

                // Metallic body
                const sawGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, TILE / 2);
                sawGrad.addColorStop(0, isHacked ? '#4a5568' : '#cbd5e1');
                sawGrad.addColorStop(1, isHacked ? '#1e293b' : '#475569');
                ctx.fillStyle = sawGrad;
                ctx.beginPath(); ctx.arc(0, 0, TILE / 2, 0, Math.PI * 2); ctx.fill();
                // Teeth
                ctx.strokeStyle = isHacked ? "#00ff41" : "#f8fafc"; ctx.lineWidth = 3;
                ctx.beginPath();
                for (let i = 0; i < 8; i++) {
                    ctx.rotate(Math.PI / 4);
                    ctx.moveTo(TILE / 2, 0); ctx.lineTo(TILE / 1.4, 0);
                }
                ctx.stroke();
                // Center rivet
                ctx.fillStyle = isHacked ? "#00ff41" : "#38bdf8";
                ctx.shadowColor = isHacked ? '#00ff41' : '#00f3ff'; ctx.shadowBlur = 6;
                ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
                ctx.shadowBlur = 0;
                ctx.restore();

            } else if (type === 'shock') {
                const isHacked = (activeEffectType === 'hack' && activeEffectTimer > 0);
                const shCx = px + TILE / 2, shCy = py + TILE / 2;
                ctx.save();
                ctx.fillStyle = "#050a16";
                ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
                if (isHacked) {
                    ctx.strokeStyle = "#00ff41"; ctx.lineWidth = 2; ctx.shadowColor = '#00ff41'; ctx.shadowBlur = 6;
                    ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
                    ctx.shadowBlur = 0;
                } else if (extraData && extraData.active) {
                    // Active shock: electric grid + multiple arcs
                    ctx.strokeStyle = "#00f3ff";
                    ctx.lineWidth = 2.5;
                    ctx.shadowColor = "#00f3ff";
                    ctx.shadowBlur = 14;
                    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
                    // Multiple crackling arcs
                    for (let arc = 0; arc < 3; arc++) {
                        const sx1 = px + 3 + Math.random() * (TILE - 6);
                        const sy1 = py + 3 + Math.random() * (TILE - 6);
                        const sx2 = px + 3 + Math.random() * (TILE - 6);
                        const sy2 = py + 3 + Math.random() * (TILE - 6);
                        ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.lineTo(shCx + (Math.random() - 0.5) * 6, shCy + (Math.random() - 0.5) * 6); ctx.lineTo(sx2, sy2); ctx.stroke();
                    }
                    // Core bright dot
                    ctx.fillStyle = '#ffffff'; ctx.shadowBlur = 8;
                    ctx.beginPath(); ctx.arc(shCx, shCy, 3.5, 0, Math.PI * 2); ctx.fill();
                    ctx.shadowBlur = 0;
                    // Pulsing outer ring
                    const shPulse = 0.5 + Math.sin(frameCount * 0.3) * 0.4;
                    ctx.globalAlpha = shPulse;
                    ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.arc(shCx, shCy, TILE * 0.5, 0, Math.PI * 2); ctx.stroke();
                    ctx.globalAlpha = 1.0;
                } else {
                    // Dormant: warning charge-up
                    const warnColor = (extraData && extraData.timer > 60) ? "rgba(255, 220, 0, 0.9)" : "rgba(0, 243, 255, 0.4)";
                    ctx.strokeStyle = warnColor;
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
                    if (extraData && extraData.timer > 70) {
                        // Warning pulse
                        const wp = (extraData.timer - 70) / 30;
                        ctx.globalAlpha = wp * 0.5;
                        ctx.fillStyle = '#ffdd00';
                        ctx.beginPath(); ctx.arc(shCx, shCy, 5, 0, Math.PI * 2); ctx.fill();
                        ctx.globalAlpha = 1.0;
                    }
                }
                ctx.restore();

            } else if (type === 'plasma') {
                const isHacked = (activeEffectType === 'hack' && activeEffectTimer > 0);
                const isCountered = (orbCounterTimer > 0);
                const cx = px + TILE / 2;
                const cy = py + TILE / 2;
                ctx.save();
                const col = isCountered ? "#ffd700" : (isHacked ? "#00ff41" : "#e879f9");
                ctx.shadowColor = col;
                ctx.shadowBlur = isCountered ? 18 : 12;
                ctx.fillStyle = isCountered ? "rgba(255, 215, 0, 0.35)" : (isHacked ? "rgba(0, 255, 65, 0.25)" : "rgba(217, 70, 239, 0.35)");
                ctx.beginPath(); ctx.arc(cx, cy, TILE * (isCountered ? 0.48 : 0.42), 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = isCountered ? "#e879f9" : (isHacked ? "#00ff41" : "#ffffff");
                ctx.beginPath(); ctx.arc(cx, cy, 5 + Math.sin(frameCount * 0.3) * 1.5, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = col; ctx.lineWidth = isCountered ? 2.5 : 2;
                ctx.beginPath(); ctx.arc(cx, cy, TILE * 0.38, frameCount * 0.15, frameCount * 0.15 + Math.PI * 1.4); ctx.stroke();
                if (isCountered) {
                    ctx.font = "10px Arial"; ctx.textAlign = "center";
                    ctx.fillText("⚔️", cx, py - 2);
                }
                ctx.restore();

            } else if (type === 'counter') {
                const cx = px + TILE / 2;
                const cy = py + TILE / 2;
                ctx.save();
                const pulse = 1 + Math.sin(frameCount * 0.18) * 0.12;
                ctx.shadowColor = '#e879f9';
                ctx.shadowBlur = 12;
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(cx, cy, 10 * pulse, frameCount * 0.08, frameCount * 0.08 + Math.PI * 1.5); ctx.stroke();
                ctx.fillStyle = '#d946ef';
                ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
                const boltImg = getCustomIconImg('img/icons/bolt.png');
                if (boltImg.complete && boltImg.naturalWidth > 0) {
                    ctx.drawImage(boltImg, cx - 7, cy - 7, 14, 14);
                }
                ctx.restore();

            } else if (type === 'fire') {
                const fireCx = px + TILE / 2;
                if (extraData.state) {
                    ctx.save();
                    // Floor scorch base
                    ctx.fillStyle = "rgba(80,20,0,0.7)";
                    ctx.fillRect(px + 3, py + TILE - 7, TILE - 6, 7);
                    // Outer flame (orange-red, wavy)
                    const fh1 = py + 3 + Math.sin(frameCount * 0.4 + x) * 5;
                    ctx.fillStyle = `rgb(255, ${50 + Math.floor(Math.sin(frameCount * 0.3) * 40 + 60)}, 0)`;
                    ctx.beginPath(); ctx.moveTo(px + 2, py + TILE); ctx.lineTo(fireCx - 4 + Math.sin(frameCount * 0.35) * 3, fh1); ctx.lineTo(fireCx + 4 + Math.sin(frameCount * 0.28) * 3, fh1 + 4); ctx.lineTo(px + TILE - 2, py + TILE); ctx.closePath(); ctx.fill();
                    // Middle flame (yellow-orange)
                    const fh2 = py + 9 + Math.sin(frameCount * 0.5 + y) * 4;
                    ctx.fillStyle = "rgba(255, 200, 30, 0.9)";
                    ctx.beginPath(); ctx.moveTo(px + 7, py + TILE); ctx.lineTo(fireCx + Math.sin(frameCount * 0.45) * 4, fh2); ctx.lineTo(px + TILE - 7, py + TILE); ctx.closePath(); ctx.fill();
                    // Inner core (white-yellow)
                    ctx.fillStyle = "rgba(255, 255, 180, 0.95)";
                    ctx.beginPath(); ctx.arc(fireCx, py + TILE - 8, 4 + Math.sin(frameCount * 0.6) * 1.5, 0, Math.PI * 2); ctx.fill();
                    // Glow
                    ctx.shadowColor = '#ff6600'; ctx.shadowBlur = 14;
                    ctx.strokeStyle = 'rgba(255,100,0,0.4)'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(fireCx, py + TILE / 2, TILE * 0.4, 0, Math.PI * 2); ctx.stroke();
                    ctx.restore();
                } else {
                    // Dormant: ember glow
                    ctx.save();
                    ctx.fillStyle = "#200800";
                    ctx.beginPath(); ctx.arc(fireCx, py + TILE / 2, 11, 0, Math.PI * 2); ctx.fill();
                    const warnUp = extraData.timer > 70;
                    if (warnUp) {
                        const warnAlpha = (extraData.timer - 70) / 30;
                        ctx.globalAlpha = Math.min(1, warnAlpha);
                        ctx.shadowColor = '#ff6600'; ctx.shadowBlur = 10;
                        ctx.fillStyle = `rgba(255, 100, 0, ${0.3 + Math.sin(frameCount * 0.5) * 0.2})`;
                        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
                        // Ember sparks rising
                        for (let em = 0; em < 2; em++) {
                            ctx.fillStyle = '#ffaa00';
                            ctx.beginPath();
                            ctx.arc(px + 6 + Math.random() * (TILE - 12), py + TILE - 5 - Math.random() * 10, 1.5, 0, Math.PI * 2);
                            ctx.fill();
                        }
                    } else {
                        ctx.globalAlpha = 0.5;
                        ctx.fillStyle = '#ff4400';
                        ctx.beginPath(); ctx.arc(fireCx, py + TILE / 2 + 5, 4, 0, Math.PI * 2); ctx.fill();
                    }
                    ctx.restore();
                }

            } else if (type === 'laser') {
                const lCx = px + TILE / 2, lCy = py + TILE / 2;
                // Emitter base
                ctx.save();
                const lGrad = ctx.createRadialGradient(lCx, lCy, 1, lCx, lCy, TILE / 2 - 4);
                lGrad.addColorStop(0, '#7f1d1d'); lGrad.addColorStop(1, '#3b0a0a');
                ctx.fillStyle = lGrad;
                ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
                ctx.restore();

                if (extraData.active) {
                    ctx.save();
                    // Outer glow beam (wide, faint)
                    ctx.strokeStyle = "rgba(255, 30, 60, 0.35)"; ctx.lineWidth = 10 + Math.sin(frameCount * 0.4) * 2;
                    ctx.shadowColor = "red"; ctx.shadowBlur = 18;
                    ctx.beginPath();
                    if (extraData.vertical) { ctx.moveTo(lCx, py); ctx.lineTo(lCx, py + TILE); }
                    else { ctx.moveTo(px, lCy); ctx.lineTo(px + TILE, lCy); }
                    ctx.stroke();
                    // Main laser beam
                    ctx.strokeStyle = "#ff1a40"; ctx.lineWidth = 4 + Math.sin(frameCount * 0.5) * 1.5;
                    ctx.shadowColor = "red"; ctx.shadowBlur = 14;
                    ctx.beginPath();
                    if (extraData.vertical) { ctx.moveTo(lCx, py); ctx.lineTo(lCx, py + TILE); }
                    else { ctx.moveTo(px, lCy); ctx.lineTo(px + TILE, lCy); }
                    ctx.stroke();
                    // White-hot inner core
                    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.shadowBlur = 6;
                    ctx.beginPath();
                    if (extraData.vertical) { ctx.moveTo(lCx, py); ctx.lineTo(lCx, py + TILE); }
                    else { ctx.moveTo(px, lCy); ctx.lineTo(px + TILE, lCy); }
                    ctx.stroke();
                    // Emitter glow
                    ctx.fillStyle = '#ff4444'; ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 12;
                    ctx.beginPath(); ctx.arc(lCx, lCy, 5, 0, Math.PI * 2); ctx.fill();
                    ctx.restore();
                } else {
                    // Dormant: red charging dot
                    ctx.save();
                    const chargeAmt = Math.sin(frameCount * 0.08 + x + y) * 0.4 + 0.5;
                    ctx.fillStyle = `rgba(180,0,0,${chargeAmt})`;
                    ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 6;
                    ctx.beginPath(); ctx.arc(lCx, lCy, 4, 0, Math.PI * 2); ctx.fill();
                    ctx.restore();
                }

            } else if (type === 'turret') {
                const tCx = px + TILE / 2, tCy = py + TILE / 2;
                const isAboutToFire = (extraData.fireTimer > 90);
                ctx.save();
                if (window.arenaTexture === 'on') {
                    ensureWarTextures();
                    ctx.drawImage(_warWallCanvas, px, py, TILE, TILE);
                    ctx.fillStyle = 'rgba(20, 22, 18, 0.65)';
                    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
                }
                // Base glow when about to fire
                if (isAboutToFire && window.visualPolish !== 'off') {
                    const chargePulse = (extraData.fireTimer - 90) / 20;
                    ctx.globalAlpha = chargePulse * 0.6;
                    ctx.shadowColor = '#ff1a40'; ctx.shadowBlur = 16;
                    ctx.fillStyle = '#ff1a40';
                    ctx.beginPath(); ctx.arc(tCx, tCy, TILE * 0.65, 0, Math.PI * 2); ctx.fill();
                    ctx.globalAlpha = 1.0; ctx.shadowBlur = 0;
                }
                // Turret body
                const tGrad = ctx.createRadialGradient(tCx - 3, tCy - 3, 2, tCx, tCy, TILE / 2);
                tGrad.addColorStop(0, '#6b7280');
                tGrad.addColorStop(1, '#1f2937');
                ctx.fillStyle = tGrad;
                ctx.beginPath(); ctx.arc(tCx, tCy, TILE / 2 - 2, 0, Math.PI * 2); ctx.fill();
                // Armor rings
                ctx.strokeStyle = '#374151'; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.arc(tCx, tCy, TILE / 2 - 5, 0, Math.PI * 2); ctx.stroke();
                ctx.translate(tCx, tCy);
                if (extraData.dir === 0) ctx.rotate(0);
                else if (extraData.dir === 1) ctx.rotate(Math.PI);
                else if (extraData.dir === 2) ctx.rotate(-Math.PI / 2);
                else if (extraData.dir === 3) ctx.rotate(Math.PI / 2);
                // Barrel
                ctx.fillStyle = "#0f172a"; ctx.fillRect(-4, -16, 8, 16);
                ctx.fillStyle = "#1e293b"; ctx.fillRect(-2, -18, 4, 4);
                // Barrel glow when charging
                if (isAboutToFire) {
                    ctx.shadowColor = '#ff1a40'; ctx.shadowBlur = 10;
                    ctx.strokeStyle = '#ff4444'; ctx.lineWidth = 1;
                    ctx.strokeRect(-4, -16, 8, 16);
                    ctx.shadowBlur = 0;
                }
                // Status LED
                const ledColor = extraData.fireTimer < 0 ? "#00ff41" : (isAboutToFire ? "#ff6600" : "#ff2244");
                ctx.fillStyle = ledColor;
                ctx.shadowColor = ledColor; ctx.shadowBlur = isAboutToFire ? 10 : 5;
                ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
                ctx.shadowBlur = 0;
                ctx.restore();

            } else if (type === 'enemy_bullet') {
                const ebCx = px + TILE / 2, ebCy = py + TILE / 2;
                ctx.save();
                // Trail glow
                ctx.shadowColor = '#ffdd00'; ctx.shadowBlur = 14;
                // Outer glow
                ctx.globalAlpha = 0.35;
                ctx.fillStyle = '#ffaa00';
                ctx.beginPath(); ctx.arc(ebCx, ebCy, 8, 0, Math.PI * 2); ctx.fill();
                // Core
                ctx.globalAlpha = 1.0;
                ctx.fillStyle = '#ffe600';
                ctx.beginPath(); ctx.arc(ebCx, ebCy, 4.5, 0, Math.PI * 2); ctx.fill();
                // Hot center
                ctx.fillStyle = '#ffffff';
                ctx.beginPath(); ctx.arc(ebCx, ebCy, 2, 0, Math.PI * 2); ctx.fill();
                ctx.restore();

            } else if (type === 'player_bullet') {
                const pbCx = px + TILE / 2, pbCy = py + TILE / 2;
                ctx.save();
                // Trail glow
                ctx.shadowColor = '#00ffff'; ctx.shadowBlur = 16;
                // Outer energy ring
                ctx.globalAlpha = 0.3;
                ctx.fillStyle = '#00aaff';
                ctx.beginPath(); ctx.arc(pbCx, pbCy, 9, 0, Math.PI * 2); ctx.fill();
                // Mid glow
                ctx.globalAlpha = 0.65;
                ctx.fillStyle = '#00ffff';
                ctx.beginPath(); ctx.arc(pbCx, pbCy, 5.5, 0, Math.PI * 2); ctx.fill();
                // Core
                ctx.globalAlpha = 1.0;
                ctx.fillStyle = '#ffffff';
                ctx.beginPath(); ctx.arc(pbCx, pbCy, 2.5, 0, Math.PI * 2); ctx.fill();
                // Energy cross flare
                ctx.globalAlpha = 0.7;
                ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(pbCx - 7, pbCy); ctx.lineTo(pbCx + 7, pbCy);
                ctx.moveTo(pbCx, pbCy - 7); ctx.lineTo(pbCx, pbCy + 7);
                ctx.stroke();
                ctx.restore();
            }

            ctx.globalAlpha = 1.0;
        }

        let _lastRenderTs = 0;
        let _fpsAccumFrames = 0;
        let _fpsLastSample = performance.now();

        let _lastMoveTickTs = 0;
        function gameLoop(nowTs) {
            if (!isGameRunning || isPaused) {
                _rafId = null;
                return;
            }

            const ts = nowTs || performance.now();
            const maxFps = typeof window.targetFps === 'number' ? window.targetFps : 0;
            if (maxFps > 0 && _lastRenderTs > 0 && (ts - _lastRenderTs) < (1000 / maxFps - 1.5)) {
                _rafId = requestAnimationFrame(gameLoop);
                return;
            }
            _lastRenderTs = ts;

            // FIX (crash level 5+): delta-time gerak dihitung sekali per frame di scope gameLoop.
            // Sebelumnya `moveDtSec` hanya dideklarasikan di dalam blok player-logic,
            // sehingga blok saws (muncul mulai level 5 di mode easy) melempar
            // ReferenceError: moveDtSec is not defined -> gameLoop berhenti total.
            let moveDtSec = 1 / 60;
            {
                const _moveNow = performance.now();
                if (_lastMoveTickTs > 0) {
                    moveDtSec = Math.min(0.06, Math.max(0.004, (_moveNow - _lastMoveTickTs) / 1000));
                }
                _lastMoveTickTs = _moveNow;
            }

            _fpsAccumFrames++;
            if (ts - _fpsLastSample >= 1000) {
                fps = _fpsAccumFrames;
                _fpsAccumFrames = 0;
                _fpsLastSample = ts;
            }

            if (gameState === 'CARD_ANIMATION') {
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                for (let y = 0; y < ROWS; y++) {
                    for (let x = 0; x < COLS; x++) {
                        let tile = map[y][x];
                        let px = x * TILE, py = y * TILE;
                        if (tile === 1) {
                            let isTurret = false;
                            turrets.forEach(t => { if (t.x === x && t.y === y) isTurret = true; });
                            if (!isTurret) {
                                if (window.arenaTexture === 'on') {
                                    ensureWarTextures();
                                    ctx.drawImage(_warWallCanvas, px, py, TILE, TILE);
                                } else {
                                    ctx.fillStyle = "#0a0a1a"; ctx.fillRect(px, py, TILE, TILE);
                                    ctx.strokeStyle = "rgba(160, 32, 240, 0.4)"; ctx.lineWidth = 1; ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
                                }
                            }
                        } else {
                            if (window.arenaTexture === 'on') {
                                ensureWarTextures();
                                ctx.drawImage(_warFloorCanvas, px, py, TILE, TILE);
                            } else {
                                ctx.fillStyle = "#050010"; ctx.fillRect(px, py, TILE, TILE);
                                ctx.strokeStyle = "rgba(0, 243, 255, 0.1)"; ctx.strokeRect(px, py, TILE, TILE);
                            }
                            if (tile === 3) drawSprite(x, y, 'key');
                            if (tile === 5) { if (keys >= totalKeys) drawSprite(x, y, 'door_open'); else drawSprite(x, y, 'door_locked'); }
                            if (tile === 6) drawSprite(x, y, 'powerup');
                            if (tile === 10) drawSprite(x, y, 'eraser');
                            if (tile === 11) drawSprite(x, y, 'rampage');
                            if (tile === 12) drawSprite(x, y, 'gun');
                        }
                    }
                }
                spikes.forEach(s => drawSprite(s.x, s.y, 'spike'));
                fires.forEach(f => drawSprite(f.x, f.y, 'fire', f));
                turrets.forEach(t => drawSprite(t.x, t.y, 'turret', t));
                enemies.forEach(e => drawSprite(e.x, e.y, 'enemy', e));
                // Gunakan visualX/visualY agar smooth saat CARD_ANIMATION
                drawSprite(typeof player.visualX === 'number' && !isNaN(player.visualX) ? player.visualX : player.x,
                    typeof player.visualY === 'number' && !isNaN(player.visualY) ? player.visualY : player.y, 'player');
                if (isMultiplayer && player2.alive) {
                    drawSprite(typeof player2.visualX === 'number' && !isNaN(player2.visualX) ? player2.visualX : player2.x,
                        typeof player2.visualY === 'number' && !isNaN(player2.visualY) ? player2.visualY : player2.y, 'player2');
                }
                if (pinkLady.active) drawSprite(pinkLady.x, pinkLady.y, 'pink_lady'); // Draw Pink Lady Static

                if (typeof renderRayTracingLighting === 'function') renderRayTracingLighting();

                // Render skill animations dan particles di bawah card
                if (typeof drawAnimations === 'function') drawAnimations();
                if (typeof drawParticles === 'function') drawParticles();
                if (typeof drawFloatingTexts === 'function') drawFloatingTexts();

                drawCardAnimation();

                if (coopRouter.active && (gameState === 'PLAYING' || gameState === 'TRANSITION' || gameState === 'CARD_ANIMATION')) {
                    ctx.save();
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
                    ctx.fillRect(4, 4, canvas.width - 8, 18);
                    ctx.strokeStyle = '#00ffaa';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(4, 4, canvas.width - 8, 18);
                    ctx.font = 'bold 10px Arial';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillStyle = '#00ffaa';
                    const roleLabel = coopRouter.role === 'host' ? 'HOST (P1 BIRU)' : 'JOIN (P2 KUNING)';
                    ctx.fillText(`WIFI ROOM: ${coopRouter.roomCode}  |  ${roleLabel}`, canvas.width / 2, 13);
                    ctx.restore();
                }

                // Host tetap sync heartbeat saat CARD_ANIMATION
                if (coopRouter.active && coopRouter.role === 'host') {
                    syncCoopRouterHost(false);
                }

                _rafId = requestAnimationFrame(gameLoop);
                return;
            }


            const now = performance.now();
            const delta = now - lastTime;
            if (delta >= 1000) {
                fps = frameCount;
                frameCount = 0;
                lastTime = now;
            }

            ctx.clearRect(0, 0, canvas.width, canvas.height);

            ctx.save();
            if (_screenShakeTimer > 0 && window.visualPolish !== 'off') {
                const sx = (Math.random() - 0.5) * _screenShakeIntensity * 2;
                const sy = (Math.random() - 0.5) * _screenShakeIntensity * 2;
                ctx.translate(sx, sy);
                _screenShakeTimer--;
                if (_screenShakeTimer <= 0) _screenShakeIntensity = 0;
            }

            const is3DView = (window.viewMode3D === '3d');

            for (let y = 0; y < ROWS; y++) {
                for (let x = 0; x < COLS; x++) {
                    let tile = map[y][x];
                    let px = x * TILE, py = y * TILE;

                    if (tile === 1) { // WALL
                        let isTurret = false;
                        turrets.forEach(t => { if (t.x === x && t.y === y) isTurret = true; });
                        if (!isTurret) {
                            if (is3DView) {
                                if (window.arenaTexture === 'on') {
                                    ensureWarTextures();
                                    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
                                    ctx.fillRect(px + 2, py + 4, TILE, TILE);
                                    ctx.fillStyle = "#1c1d1a";
                                    ctx.fillRect(px, py + TILE - 7, TILE, 7);
                                    ctx.drawImage(_warWallCanvas, px, py - 5, TILE, TILE - 2);
                                    ctx.strokeStyle = "rgba(0, 0, 0, 0.65)";
                                    ctx.lineWidth = 1;
                                    ctx.strokeRect(px, py - 5, TILE, TILE - 2);
                                } else {
                                    // 3D Extruded Wall Block
                                    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
                                    ctx.fillRect(px + 2, py + 4, TILE, TILE);
                                    // Front wall bevel
                                    ctx.fillStyle = "#11102a";
                                    ctx.fillRect(px, py + TILE - 7, TILE, 7);
                                    ctx.strokeStyle = "rgba(168, 85, 247, 0.35)";
                                    ctx.lineWidth = 1;
                                    ctx.strokeRect(px, py + TILE - 7, TILE, 7);
                                    // Top raised face
                                    ctx.fillStyle = "#1d1b42";
                                    ctx.fillRect(px, py - 5, TILE, TILE - 2);
                                    ctx.strokeStyle = "rgba(192, 132, 252, 0.65)";
                                    ctx.strokeRect(px + 2, py - 3, TILE - 4, TILE - 6);
                                }
                            } else if (window.arenaTexture === 'on') {
                                ensureWarTextures();
                                ctx.drawImage(_warWallCanvas, px, py, TILE, TILE);
                            } else {
                                ctx.fillStyle = "#0a0a1a"; ctx.fillRect(px, py, TILE, TILE);
                                ctx.strokeStyle = "rgba(160, 32, 240, 0.4)"; ctx.lineWidth = 1; ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
                            }
                        }
                    } else {
                        // FLOOR
                        if (window.arenaTexture === 'on') {
                            ensureWarTextures();
                            ctx.drawImage(_warFloorCanvas, px, py, TILE, TILE);
                        } else {
                            ctx.fillStyle = "#050010"; ctx.fillRect(px, py, TILE, TILE);
                            ctx.strokeStyle = "rgba(0, 243, 255, 0.1)"; ctx.strokeRect(px, py, TILE, TILE);
                        }
                        if (is3DView && y > 0 && map[y - 1] && map[y - 1][x] === 1) {
                            ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
                            ctx.fillRect(px, py, TILE, 6);
                        }

                        if (tile === 7) {
                            ctx.fillStyle = "#553311"; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
                            if (Math.random() > 0.9) ctx.clearRect(px + Math.random() * 20, py + Math.random() * 20, 2, 2);
                        }
                        if (tile === 8) {
                            ctx.fillStyle = "rgba(100, 200, 255, 0.6)"; ctx.fillRect(px, py, TILE, TILE);
                            ctx.strokeStyle = "white"; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 10, py + 10); ctx.stroke();
                        }
                        if (tile === 9) {
                            ctx.fillStyle = "#3d2b1f"; ctx.fillRect(px, py, TILE, TILE);
                            ctx.strokeStyle = "#888"; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(px + 15, py + 15, 10, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
                        }

                        if (tile === 3) drawSprite(x, y, 'key');
                        if (tile === 5) {
                            if (keys >= totalKeys) drawSprite(x, y, 'door_open');
                            else drawSprite(x, y, 'door_locked');
                        }
                        if (tile === 6) drawSprite(x, y, 'powerup');

                        if (tile === 10) drawSprite(x, y, 'eraser');
                        if (tile === 11) drawSprite(x, y, 'rampage');
                        if (tile === 12) drawSprite(x, y, 'gun');
                        if (tile === 13) drawSprite(x, y, 'counter');
                        if (tile === 14) drawSprite(x, y, 'jet_caller');
                        if (tile === 15) drawSprite(x, y, 'heli_caller');
                    }
                }
            }

            spikes.forEach(s => drawSprite(s.x, s.y, 'spike'));
            shockTiles.forEach(st => drawSprite(st.x, st.y, 'shock', st));
            decoys.forEach(d => drawSprite(d.x, d.y, 'decoy'));

            fires.forEach(f => drawSprite(f.x, f.y, 'fire', f));
            saws.forEach(s => drawSprite(s.x, s.y, 'saw', s));
            lasers.forEach(l => drawSprite(l.x, l.y, 'laser', l));
            turrets.forEach(t => drawSprite(t.x, t.y, 'turret', t));
            plasmaOrbs.forEach(p => drawSprite(p.x, p.y, 'plasma', p));
            enemyBullets.forEach(b => drawSprite(b.x, b.y, 'enemy_bullet'));

            // Draw Player Bullets (Check Source for Color)
            playerBullets.forEach(b => {
                if (b.source === 'pink') {
                    const pbpx = b.x * TILE + TILE / 2, pbpy = b.y * TILE + TILE / 2;
                    ctx.save();
                    ctx.shadowColor = '#ff69b4'; ctx.shadowBlur = 14;
                    ctx.globalAlpha = 0.35; ctx.fillStyle = '#ff69b4';
                    ctx.beginPath(); ctx.arc(pbpx, pbpy, 10, 0, Math.PI * 2); ctx.fill();
                    ctx.globalAlpha = 1.0; ctx.fillStyle = "hotpink";
                    ctx.beginPath(); ctx.arc(pbpx, pbpy, 5.5, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#ffffff'; ctx.shadowBlur = 5;
                    ctx.beginPath(); ctx.arc(pbpx, pbpy, 2, 0, Math.PI * 2); ctx.fill();
                    ctx.restore();
                } else {
                    drawSprite(b.x, b.y, 'player_bullet');
                }
            });

            if (pinkLady.active) drawSprite(pinkLady.x, pinkLady.y, 'pink_lady');

            // --- UPDATE PLAYER LOGIC ---
            // Update logic for Spectator mode too
            if (gameState === 'PLAYING' || gameState === 'TRANSITION' || gameState === 'SPECTATOR' || gameState === 'CARD_ANIMATION') {
                // Delta-time exponential lerp: kecepatan konstan & cepat di 30Hz/60Hz (baterai) maupun 120Hz (cas)
                const speed = 1 - Math.exp(-26 * moveDtSec);
                if (player.isMoving) {
                    let dx = player.x - player.visualX;
                    let dy = player.y - player.visualY;
                    player.visualX += dx * speed;
                    player.visualY += dy * speed;
                    if (Math.abs(dx) < 0.04 && Math.abs(dy) < 0.04) {
                        player.visualX = player.x;
                        player.visualY = player.y;
                        player.isMoving = false;

                        if (gameState !== 'CARD_ANIMATION') {
                            let tile = map[player.y][player.x];
                            if (tile === 8 && !player.isSliding) {
                                player.isSliding = true;
                            } else {
                                player.isSliding = false;
                            }
                        }
                    }
                } else {
                    player.visualX = player.x;
                    player.visualY = player.y;
                }
                drawSprite(player.x, player.y, 'player');
                if (isMultiplayer && player2.alive) {
                    const p2Speed = (coopRouter.active && coopRouter.role === 'guest')
                        ? (1 - Math.exp(-32 * moveDtSec))
                        : speed;
                    if (player2.isMoving) {
                        let dx2 = player2.x - player2.visualX;
                        let dy2 = player2.y - player2.visualY;
                        player2.visualX += dx2 * p2Speed;
                        player2.visualY += dy2 * p2Speed;
                        if (Math.abs(dx2) < 0.04 && Math.abs(dy2) < 0.04) {
                            player2.visualX = player2.x;
                            player2.visualY = player2.y;
                            player2.isMoving = false;
                        }
                    } else {
                        player2.visualX = player2.x;
                        player2.visualY = player2.y;
                    }
                    drawSprite(player2.x, player2.y, 'player2');
                }
                if (pinkLady.active && !pinkLady.dead) {
                    let pdx = pinkLady.x - pinkLady.visualX;
                    let pdy = pinkLady.y - pinkLady.visualY;
                    pinkLady.visualX += pdx * speed;
                    pinkLady.visualY += pdy * speed;
                    if (Math.abs(pdx) < 0.04 && Math.abs(pdy) < 0.04) {
                        pinkLady.visualX = pinkLady.x;
                        pinkLady.visualY = pinkLady.y;
                    }
                }
            }

            if (gameState === 'TRANSITION') {
                player.scale -= 0.05;
                player.alpha -= 0.05;
                if (player.scale < 0) player.scale = 0;
                if (isMultiplayer && player2.alive) {
                    player2.scale -= 0.05;
                    player2.alpha -= 0.05;
                    if (player2.scale < 0) player2.scale = 0;
                }

                if (!(coopRouter.active && (coopRouter.role === 'guest' || coopRouter.connectionLost))) {
                    transitionTimer++;
                    ctx.fillStyle = `rgba(0, 0, 0, ${transitionTimer / 30})`;
                    ctx.fillRect(0, 0, canvas.width, canvas.height);

                    if (transitionTimer > 40) {
                        levelUp();
                    }
                } else {
                    ctx.fillStyle = `rgba(0, 0, 0, 0.45)`;
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                }
            }

            enemies.forEach(e => {
                drawSprite(e.x, e.y, 'enemy', e);

                if (e.skillType !== 'none' && gameState === 'PLAYING' && !(coopRouter.active && (coopRouter.role === 'guest' || coopRouter.connectionLost))) {
                    if (e.skillActive) {
                        if (frameCount % 12 === 0 && typeof window.triggerVfxEffect === 'function') {
                            const eColors = { speed: '#facc15', ghost: '#c084fc', smart: '#38bdf8', breaker: '#fb923c', blink: '#f43f5e' };
                            window.triggerVfxEffect('enemy_skill', e.x, e.y, eColors[e.skillType] || '#ff2a2a');
                        }
                        e.skillTimer--;
                        if (e.skillTimer <= 0) {
                            e.skillActive = false;
                        }
                    } else if (!e.hasUsedSkill) {
                        e.activationDelay--;
                        if (e.activationDelay <= 0) {
                            triggerCardAnimation('Enemy', e.skillType, () => {
                                e.skillActive = true;
                                e.hasUsedSkill = true;
                                e.skillTimer = 120;
                                if (typeof window.triggerVfxEffect === 'function') {
                                    const eColors = { speed: '#facc15', ghost: '#c084fc', smart: '#38bdf8', breaker: '#fb923c', blink: '#f43f5e' };
                                    window.triggerVfxEffect('enemy_skill', e.x, e.y, eColors[e.skillType] || '#ff2a2a');
                                }
                                const ex = e.x * TILE + TILE / 2;
                                const ey = e.y * TILE + TILE / 2;
                                if (e.skillType === 'speed') {
                                    createSkillAnimation(e.x, e.y, '#facc15', 'starburst', { maxRadius: TILE * 2.2, life: 26, rays: 8 });
                                    createParticles(ex, ey, '#facc15', 18, 'spark');
                                    addLightFlash(ex, ey, TILE * 3.5, 'rgba(250, 204, 21, 0.5)', 'rgba(255, 150, 0, 0.16)', 24);
                                } else if (e.skillType === 'ghost') {
                                    createSkillAnimation(e.x, e.y, '#c084fc', 'spiral', { maxRadius: TILE * 2.2, life: 28 });
                                    createParticles(ex, ey, '#c084fc', 18, 'spark');
                                    addLightFlash(ex, ey, TILE * 3.5, 'rgba(192, 132, 252, 0.5)', 'rgba(120, 40, 220, 0.16)', 26);
                                } else if (e.skillType === 'smart') {
                                    createSkillAnimation(e.x, e.y, '#38bdf8', 'matrix', { maxRadius: TILE * 2.4, life: 28 });
                                    createParticles(ex, ey, '#38bdf8', 16, 'spark');
                                    addLightFlash(ex, ey, TILE * 3.5, 'rgba(56, 189, 248, 0.5)', 'rgba(14, 165, 233, 0.16)', 24);
                                } else if (e.skillType === 'breaker') {
                                    createSkillAnimation(e.x, e.y, '#fb923c', 'ring', { maxRadius: TILE * 2.5, life: 26, lineWidth: 4 });
                                    createParticles(ex, ey, '#fb923c', 22, 'debris');
                                    addLightFlash(ex, ey, TILE * 3.8, 'rgba(251, 146, 60, 0.55)', 'rgba(234, 88, 12, 0.18)', 26);
                                } else if (e.skillType === 'blink') {
                                    createSkillAnimation(e.x, e.y, '#f43f5e', 'starburst', { maxRadius: TILE * 2.6, life: 26, rays: 10 });
                                    createParticles(ex, ey, '#f43f5e', 20, 'spark');
                                    addLightFlash(ex, ey, TILE * 4.0, 'rgba(244, 63, 94, 0.55)', 'rgba(190, 18, 60, 0.18)', 26);
                                } else {
                                    createSkillAnimation(e.x, e.y, "#ff0000");
                                }
                            });
                        }
                    }
                }
            });

            drawAnimations();
            drawParticles();
            if (typeof renderRayTracingLighting === 'function') renderRayTracingLighting();
            updateAndDrawWarSupport(moveDtSec);
            renderPolishAmbientAndVignette();
            if (typeof renderVfxFrame === 'function') renderVfxFrame();
            drawFloatingTexts();
            ctx.restore();

            if (activeEffectType === 'timestop') {
                ctx.fillStyle = "rgba(255, 215, 0, 0.3)";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }

            if (levelTextTimer > 0) {
                ctx.save();
                ctx.fillStyle = "#ffd700";
                ctx.strokeStyle = "black";
                ctx.lineWidth = 6;
                ctx.font = "bold 60px Arial";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.shadowColor = "rgba(0,0,0,0.5)";
                ctx.shadowBlur = 10;

                let alpha = levelTextTimer > 30 ? 1.0 : levelTextTimer / 30;
                ctx.globalAlpha = alpha;

                let scale = 1.0;
                if (levelTextTimer > 60) scale = 1 + (90 - levelTextTimer) * 0.01;

                const cx = canvas.width / 2;
                const cy = canvas.height / 2;

                ctx.translate(cx, cy);
                ctx.scale(scale, scale);
                ctx.strokeText("LEVEL " + level, 0, 0);
                ctx.fillText("LEVEL " + level, 0, 0);

                ctx.restore();
                levelTextTimer--;
            }

            ctx.fillStyle = "lime";
            ctx.font = "12px monospace";
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillText("FPS: " + (fps > 0 ? fps : 60), 5, 5);

            frameCount++;

            if (doorUnlockTimer > 0) {
                doorUnlockTimer--;
            }
            if (!(coopRouter.active && (coopRouter.role === 'guest' || coopRouter.connectionLost))) {
                if (rampageTimer > 0) rampageTimer--;
                if (soloSpawnShieldTimer > 0) soloSpawnShieldTimer--;

                if (activeEffectTimer > 0) {
                    if (activeEffectType && frameCount % 14 === 0 && typeof window.triggerVfxEffect === 'function') {
                        const pSkill = PASSIVE_TYPES.find(p => p.effect === activeEffectType);
                        window.triggerVfxEffect('skill', player.x, player.y, (pSkill && pSkill.color) ? pSkill.color : '#00f3ff');
                    }
                    activeEffectTimer--;
                    if (activeEffectTimer <= 0) {
                        activeEffectType = null;
                        activeEffectIcon = '';
                    }
                }
            }

            if ((gameState === 'PLAYING' || gameState === 'SPECTATOR') && !(coopRouter.active && (coopRouter.role === 'guest' || coopRouter.connectionLost))) {
                if (player.stuckTimer > 0) player.stuckTimer--;
                if (isMultiplayer && player2.alive && player2.stuckTimer > 0) player2.stuckTimer--;

                const spd = window.gameSpeedMultiplier || 1;
                const isHacked = (activeEffectType === 'hack' && activeEffectTimer > 0);
                if (isHacked) {
                    spikeState = false;
                    fires.forEach(f => { f.state = false; });
                    lasers.forEach(l => { l.active = false; });
                    shockTiles.forEach(st => { st.active = false; });
                } else {
                    if (frameCount % Math.max(1, Math.round(60 / spd)) === 0) { spikeState = !spikeState; checkTrapHit(); }
                }

                // --- UPDATE PINK LADY LOGIC ---
                if (pinkLady.active && pinkLady.freed && !pinkLady.dead && !pinkLady.exited) {
                    // Jika Mode Spectator (Player mati), Pink bergerak lebih cepat (tiap 15 frame)
                    // Jika Normal, Pink bergerak santai (tiap 30 frame)
                    let speed = (gameState === 'SPECTATOR') ? 15 : 30;
                    if (frameCount % Math.max(1, Math.round(speed / spd)) === 0) movePinkLady();
                }

                if (!isHacked) {
                    const diffMult = (window.gameDifficulty === 'easy') ? 0.72 : ((window.gameDifficulty === 'hard') ? 1.25 : 1.0);
                    const spd = (window.gameSpeedMultiplier || 1) * diffMult;
                    fires.forEach(f => {
                        f.timer++;
                        if (f.timer > Math.round(100 / spd)) { f.state = !f.state; f.timer = 0; }
                        if (f.state && frameCount % 20 === 0 && typeof window.triggerVfxEffect === 'function') {
                            window.triggerVfxEffect('obstacle_hit', f.x, f.y, '#ff6600');
                        }
                    });

                    lasers.forEach(l => {
                        l.timer++;
                        if (l.timer > Math.round(120 / spd)) { l.active = !l.active; l.timer = 0; }
                        if (l.active && frameCount % 18 === 0 && typeof window.triggerVfxEffect === 'function') {
                            window.triggerVfxEffect('obstacle_hit', l.x, l.y, '#ff1a40');
                        }
                    });

                    shockTiles.forEach(st => {
                        st.timer++;
                        if (st.timer > Math.round(90 / spd)) { st.active = !st.active; st.timer = 0; }
                        if (st.active && frameCount % 16 === 0 && typeof window.triggerVfxEffect === 'function') {
                            window.triggerVfxEffect('obstacle_hit', st.x, st.y, '#00f3ff');
                        }
                        if (st.active && st.x === player.x && st.y === player.y && activeEffectType !== 'shield' && soloSpawnShieldTimer <= 0) {
                            gameOver('trap');
                        }
                        if (isMultiplayer && player2.alive && st.active && st.x === player2.x && st.y === player2.y && activeEffectType !== 'shield') {
                            p2Eliminate('shock');
                        }
                    });

                    if (orbCounterTimer > 0) orbCounterTimer--;
                    plasmaOrbs.forEach(p => {
                        if (frameCount % 14 === 0 && typeof window.triggerVfxEffect === 'function') {
                            window.triggerVfxEffect('obstacle_hit', p.x, p.y, '#e879f9');
                        }
                        if (orbCounterTimer > 0) {
                            // Counter aktif: bola ungu mengejar & menyerang enemy!
                            if (frameCount % Math.max(1, Math.round(7 / spd)) === 0) {
                                if (enemies.length > 0) {
                                    let nearest = enemies[0];
                                    let bestD = Math.abs(nearest.x - p.x) + Math.abs(nearest.y - p.y);
                                    for (let k = 1; k < enemies.length; k++) {
                                        const d = Math.abs(enemies[k].x - p.x) + Math.abs(enemies[k].y - p.y);
                                        if (d < bestD) { bestD = d; nearest = enemies[k]; }
                                    }
                                    if (p.x < nearest.x) p.x++;
                                    else if (p.x > nearest.x) p.x--;
                                    if (p.y < nearest.y) p.y++;
                                    else if (p.y > nearest.y) p.y--;
                                } else {
                                    const nx = p.x + p.vx;
                                    const ny = p.y + p.vy;
                                    if (nx < 0 || nx >= COLS || map[p.y][nx] === 1) p.vx *= -1;
                                    else p.x = nx;
                                    if (ny < 0 || ny >= ROWS || map[ny][p.x] === 1) p.vy *= -1;
                                    else p.y = ny;
                                }
                            }
                            for (let j = enemies.length - 1; j >= 0; j--) {
                                if (enemies[j].x === p.x && enemies[j].y === p.y) {
                                    const ex = enemies[j].x, ey = enemies[j].y;
                                    enemies.splice(j, 1);
                                    createSkillAnimation(ex, ey, '#e879f9', 'starburst', { maxRadius: TILE * 2.6, life: 24, rays: 10 });
                                    createParticles(ex * TILE + TILE / 2, ey * TILE + TILE / 2, '#ffd700', 22, 'explosion');
                                    spawnFloatingText(ex, ey, "💥 COUNTER HIT!", "#ffd700");
                                    if (typeof window.triggerVfxEffect === 'function') window.triggerVfxEffect('bullet_hit', ex, ey, '#ffd700');
                                    addLightFlash(ex * TILE + TILE / 2, ey * TILE + TILE / 2, TILE * 3.2, 'rgba(255,215,0,0.6)', 'rgba(255,80,0,0.2)', 18);
                                    createParticles(ex * TILE + TILE / 2, ey * TILE + TILE / 2, '#ff4400', 10, 'explosion');
                                    triggerScreenShake(3.5, 8);
                                    playSound('die');
                                }
                            }
                        } else {
                            if (frameCount % Math.max(1, Math.round(12 / spd)) === 0) {
                                const nx = p.x + p.vx;
                                const ny = p.y + p.vy;
                                if (nx < 0 || nx >= COLS || map[p.y][nx] === 1) p.vx *= -1;
                                else p.x = nx;
                                if (ny < 0 || ny >= ROWS || map[ny][p.x] === 1) p.vy *= -1;
                                else p.y = ny;
                            }
                            if (p.x === player.x && p.y === player.y && activeEffectType !== 'shield' && soloSpawnShieldTimer <= 0) {
                                gameOver('trap');
                            }
                            if (isMultiplayer && player2.alive && p.x === player2.x && p.y === player2.y) {
                                p2Eliminate('plasma');
                            }
                            if (pinkLady.active && !pinkLady.dead && p.x === pinkLady.x && p.y === pinkLady.y) {
                                killPinkLady('plasma');
                            }
                        }
                    });

                    saws.forEach(s => {
                        // Smooth visual interpolation
                        if (typeof s.visualX !== 'number') { s.visualX = s.x; s.visualY = s.y; }
                        const sawLerpSpd = 1 - Math.exp(-18 * moveDtSec);
                        s.visualX += (s.x - s.visualX) * sawLerpSpd;
                        s.visualY += (s.y - s.visualY) * sawLerpSpd;
                        if (frameCount % 10 === 0 && typeof window.triggerVfxEffect === 'function') {
                            window.triggerVfxEffect('saw_trail', s.visualX, s.visualY, '#00f3ff');
                        }

                        if (frameCount % Math.max(1, Math.round(10 / spd)) === 0) {
                            if (s.vertical) {
                                s.y += s.dx;
                                if (s.y <= 0 || s.y >= ROWS - 1 || map[s.y][s.x] === 1) s.dx *= -1;
                            } else {
                                s.x += s.dx;
                                if (s.x <= 0 || s.x >= COLS - 1 || map[s.y][s.x] === 1) s.dx *= -1;
                            }
                        }
                        if (Math.abs(s.x - player.x) < 1 && Math.abs(s.y - player.y) < 1 && activeEffectType !== 'shield') gameOver('trap');
                        if (isMultiplayer && player2.alive && Math.abs(s.x - player2.x) < 1 && Math.abs(s.y - player2.y) < 1) p2Eliminate('saw');

                        // Check Pink Hit
                        if (pinkLady.active && !pinkLady.dead && pinkLady.x === s.x && pinkLady.y === s.y) killPinkLady('saw');

                        if (rampageTimer > 0) {
                            enemies.forEach((e, i) => {
                                if (e.x === s.x && e.y === s.y) {
                                    enemies.splice(i, 1);
                                    createParticles(e.x * TILE, e.y * TILE, "red", 20);
                                    playSound('die');
                                }
                            });
                        }
                    });

                    turrets.forEach(t => {
                        t.fireTimer++;
                        if (t.fireTimer > Math.round(100 / spd)) {
                            t.fireTimer = 0;
                            let vx = 0, vy = 0;
                            if (t.dir === 0) vy = -1;
                            else if (t.dir === 1) vy = 1;
                            else if (t.dir === 2) vx = -1;
                            else if (t.dir === 3) vx = 1;
                            enemyBullets.push({ x: t.x + vx, y: t.y + vy, vx: vx, vy: vy });
                            if (typeof window.triggerVfxEffect === 'function') window.triggerVfxEffect('turret_fire', t.x, t.y, '#ff1a40');
                            addLightFlash(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, TILE * 2.2, 'rgba(255,30,60,0.55)', 'rgba(255,100,0,0.1)', 12);
                            triggerScreenShake(1.5, 4);
                            playSound('laser');
                        }
                    });

                    if (frameCount % Math.max(1, Math.round(5 / spd)) === 0) {
                        for (let i = enemyBullets.length - 1; i >= 0; i--) {
                            let b = enemyBullets[i];
                            b.x += b.vx; b.y += b.vy;
                            if (b.x < 0 || b.x >= COLS || b.y < 0 || b.y >= ROWS || map[b.y][b.x] === 1) {
                                enemyBullets.splice(i, 1);
                            } else {
                                if (b.x === player.x && b.y === player.y && activeEffectType !== 'shield' && soloSpawnShieldTimer <= 0) {
                                    gameOver('trap');
                                }
                                if (isMultiplayer && player2.alive && b.x === player2.x && b.y === player2.y && activeEffectType !== 'shield') {
                                    p2Eliminate('trap');
                                }
                                // Check Pink Hit
                                if (pinkLady.active && !pinkLady.dead && b.x === pinkLady.x && b.y === pinkLady.y) {
                                    killPinkLady('shot');
                                    enemyBullets.splice(i, 1);
                                }
                            }
                        }
                    }
                }

                if (frameCount % 2 === 0) {
                    for (let i = playerBullets.length - 1; i >= 0; i--) {
                        let b = playerBullets[i];
                    }
                }
                if (frameCount % 4 === 0) {
                    for (let i = playerBullets.length - 1; i >= 0; i--) {
                        let b = playerBullets[i];
                        b.x += b.vx; b.y += b.vy;
                        b.age = (b.age || 0) + 1;
                        if ((b.source === 'tank' || b.source === 'vehicle_car') && typeof window.triggerVfxEffect === 'function' && b.x >= 0 && b.x < COLS && b.y >= 0 && b.y < ROWS) {
                            window.triggerVfxEffect('saw_trail', b.x, b.y, b.source === 'tank' ? '#fbbf24' : '#ef4444');
                        }

                        let hit = false;
                        if (b.x < 0 || b.x >= COLS || b.y < 0 || b.y >= ROWS || (map[b.y] && map[b.y][b.x] === 1)) {
                            hit = true;
                            if (b.breakWall && b.x > 0 && b.x < COLS - 1 && b.y > 0 && b.y < ROWS - 1 && map[b.y] && map[b.y][b.x] === 1 && !turrets.some(t => t.x === b.x && t.y === b.y)) {
                                map[b.y][b.x] = 0;
                                playSound('war_bomb');
                                triggerScreenShake(3, 6);
                            } else if (b.source === 'ally' && typeof b.ownerAllyIdx === 'number' && allySoldiers[b.ownerAllyIdx]) {
                                // Tembakan kena tembok -> meleset! Tandai untuk geser posisi & coba lagi dari jarak jauh
                                allySoldiers[b.ownerAllyIdx].retryReposition = true;
                            }
                            createParticles(b.x * TILE + TILE / 2, b.y * TILE + TILE / 2, "#fbbf24", 12, 'spark');
                            if (typeof window.triggerVfxEffect === 'function') {
                                window.triggerVfxEffect('bullet_hit', b.x, b.y, '#fbbf24');
                            }
                        }

                        if (!hit) {
                            for (let j = enemies.length - 1; j >= 0; j--) {
                                if (enemies[j].x === b.x && enemies[j].y === b.y) {
                                    enemies.splice(j, 1);
                                    createParticles(b.x * TILE + TILE / 2, b.y * TILE + TILE / 2, "red", 30);
                                    if (typeof window.triggerVfxEffect === 'function') {
                                        window.triggerVfxEffect('bullet_hit', b.x, b.y, '#ff3b5c');
                                        window.triggerVfxEffect('death', b.x, b.y, '#ff5500');
                                    }
                                    if (isSoloModeActive() && window.SoloUpgrade) window.SoloUpgrade.addXp(15);
                                    playSound('die');
                                    hit = true;
                                    break;
                                }
                            }
                        }

                        // Tembakan Mobil, Tank & Bala Bantuan (jika salah tembak) bisa mengenai User P1 & P2
                        if (!hit && (b.source === 'vehicle_car' || b.source === 'tank' || b.source === 'ally') && b.age >= 1) {
                            if (b.x === player.x && b.y === player.y && activeEffectType !== 'shield' && soloSpawnShieldTimer <= 0) {
                                hit = true;
                                gameOver('shot');
                            } else if (isMultiplayer && player2.alive && b.x === player2.x && b.y === player2.y && activeEffectType !== 'shield') {
                                hit = true;
                                p2Eliminate('shot');
                            }
                        }

                        if (hit) playerBullets.splice(i, 1);
                    }
                }

                checkTrapHit();
                if (!(coopRouter.active && coopRouter.role === 'guest')) {
                    if (frameCount % Math.max(1, Math.round(40 / (window.gameSpeedMultiplier || 1))) === 0) moveEnemies();
                }
                if (coopRouter.active && coopRouter.role === 'host') {
                    syncCoopRouterHost(false);
                }

                // --- SOLO MODES: TIME ATTACK, SOLO SWAP, PHANTOM STEALTH ---
                if (!isMultiplayer && soloMode === 'time_attack' && gameState === 'PLAYING') {
                    soloTimeFrames--;
                    if (soloTimeFrames <= 0) {
                        soloTimeFrames = 0;
                        gameOver('time');
                    }
                } else if (!isMultiplayer && soloMode === 'solo_swap' && gameState === 'PLAYING') {
                    if (hunterSkillCooldown > 0) hunterSkillCooldown--;
                    if (hunterSkillTimer > 0) {
                        hunterSkillTimer--;
                        if (hunterSkillTimer <= 0) hunterSkillType = null;
                    }
                    soloSwapTimer--;
                    if (soloSwapTimer <= 0) {
                        soloSwapIsEnemy = !soloSwapIsEnemy;
                        soloSwapTimer = Math.round((600 + Math.random() * 360) / (window.gameSpeedMultiplier || 1));
                        hunterSkillType = null;
                        hunterSkillTimer = 0;
                        playSound('powerup');
                        spawnFloatingText(player.x, player.y, soloSwapIsEnemy ? 'SWAP: ENEMY!' : 'SWAP: PLAYER!', soloSwapIsEnemy ? '#ff3b5c' : '#00f3ff');
                        createParticles(player.x * TILE + TILE / 2, player.y * TILE + TILE / 2, soloSwapIsEnemy ? '#ff3b5c' : '#00f3ff', 20, 'spark');
                    }
                } else if (!isMultiplayer && soloMode === 'phantom_stealth' && gameState === 'PLAYING') {
                    soloPhantomTimer--;
                    if (soloPhantomTimer <= 0) {
                        soloPhantomTimer = 540;
                        activeEffectType = 'phantom';
                        activeEffectTimer = 240;
                        activeEffectIcon = '👻';
                        spawnFloatingText(player.x, player.y, '👻 PHASE AKTIF!', '#c084fc');
                        playSound('powerup');
                    }
                }

                // --- VS SWAP MODE: ROLE SWAP TIMER & HUNTER COLLISION ---
                if (isMultiplayer && multiplayerMode === 'vs' && gameState === 'PLAYING') {
                    if (hunterSkillCooldown > 0) hunterSkillCooldown--;
                    if (hunterSkillTimer > 0) {
                        hunterSkillTimer--;
                        if (hunterSkillTimer <= 0) hunterSkillType = null;
                    }

                    roleSwapTimer--;
                    if (roleSwapTimer <= 0) {
                        enemyRolePlayer = (enemyRolePlayer === 1) ? 2 : 1;
                        roleSwapTimer = Math.round((660 + Math.random() * 480) / (window.gameSpeedMultiplier || 1));
                        hunterSkillType = null;
                        hunterSkillTimer = 0;
                        playSound('powerup');
                        const p1Role = (enemyRolePlayer === 1) ? 'ENEMY' : 'USER';
                        const p2Role = (enemyRolePlayer === 2) ? 'ENEMY' : 'USER';
                        spawnFloatingText(player.x, player.y, `SWAP! P1:${p1Role}`, enemyRolePlayer === 1 ? '#ff3b5c' : '#00f3ff');
                        spawnFloatingText(player2.x, player2.y, `SWAP! P2:${p2Role}`, enemyRolePlayer === 2 ? '#ff3b5c' : '#ffd700');
                        createParticles(player.x * TILE + TILE / 2, player.y * TILE + TILE / 2, '#ff00ff', 18, 'spark');
                        createParticles(player2.x * TILE + TILE / 2, player2.y * TILE + TILE / 2, '#ff00ff', 18, 'spark');
                    }

                    // Jika Hunter (Enemy) menyentuh User saat tidak shield/rampage
                    if (player.alive && player2.alive && player.x === player2.x && player.y === player2.y) {
                        if (activeEffectType !== 'shield' && rampageTimer <= 0) {
                            if (enemyRolePlayer === 2) {
                                gameOver('enemy');
                            } else {
                                p2Eliminate('enemy');
                            }
                        }
                    }
                }
            }

            if (isMultiplayer && multiplayerMode === 'vs' && (gameState === 'PLAYING' || gameState === 'TRANSITION')) {
                ctx.save();
                ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
                ctx.fillRect(4, 4, canvas.width - 8, 18);
                ctx.strokeStyle = '#ff3b5c';
                ctx.lineWidth = 1;
                ctx.strokeRect(4, 4, canvas.width - 8, 18);
                ctx.font = 'bold 10px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const p1Txt = enemyRolePlayer === 1 ? 'P1:ENEMY' : 'P1:USER';
                const p2Txt = enemyRolePlayer === 2 ? 'P2:ENEMY' : 'P2:USER';
                const secLeft = Math.max(0, Math.ceil(roleSwapTimer / 60));
                ctx.fillStyle = '#fff';
                ctx.fillText(`${p1Txt}  |  ${p2Txt}  |  SWAP: ${secLeft}s`, canvas.width / 2, 13);
                ctx.restore();
            }

            if (coopRouter.active && (gameState === 'PLAYING' || gameState === 'TRANSITION')) {
                ctx.save();
                ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
                ctx.fillRect(4, 4, canvas.width - 8, 18);
                ctx.strokeStyle = coopRouter.transport === 'bluetooth' ? '#38bdf8' : '#00ffaa';
                ctx.lineWidth = 1;
                ctx.strokeRect(4, 4, canvas.width - 8, 18);
                ctx.font = 'bold 10px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = coopRouter.transport === 'bluetooth' ? '#38bdf8' : '#00ffaa';
                const roleLabel = coopRouter.role === 'host' ? 'HOST (P1 BIRU)' : 'JOIN (P2 KUNING)';
                const modeTag = coopRouter.transport === 'bluetooth'
                    ? ('BT' + (coopBluetooth.deviceName ? ` [${coopBluetooth.deviceName}]` : '') + ` ROOM: ${coopRouter.roomCode}`)
                    : `WIFI ROOM: ${coopRouter.roomCode}`;
                ctx.fillText(`${modeTag}  |  ${roleLabel}`, canvas.width / 2, 13);
                ctx.restore();
            } else if (!isMultiplayer && soloMode !== 'classic' && (gameState === 'PLAYING' || gameState === 'TRANSITION')) {
                ctx.save();
                const modeColors = {
                    time_attack: '#38bdf8',
                    survival_rush: '#ff3b5c',
                    solo_swap: soloSwapIsEnemy ? '#ff3b5c' : '#f43f5e',
                    phantom_stealth: '#c084fc',
                    blitz_rampage: '#fb923c',
                    hardcore: '#00ffaa'
                };
                const col = modeColors[soloMode] || '#00f3ff';
                ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
                ctx.fillRect(4, 4, canvas.width - 8, 18);
                ctx.strokeStyle = col;
                ctx.lineWidth = 1;
                ctx.strokeRect(4, 4, canvas.width - 8, 18);
                ctx.font = 'bold 10px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = col;
                let hudTxt = '';
                if (soloMode === 'time_attack') {
                    hudTxt = `TIME ATTACK: ${Math.max(0, Math.ceil(soloTimeFrames / 60))}s  |  LVL ${level}  |  ${soloRunScore} PTS`;
                } else if (soloMode === 'survival_rush') {
                    hudTxt = `SURVIVAL RUSH  |  LVL ${level}  |  AMMO ${ammo}  |  ${soloRunScore} PTS`;
                } else if (soloMode === 'solo_swap') {
                    const roleTxt = soloSwapIsEnemy ? 'ENEMY (HUNTER)' : 'PLAYER (USER)';
                    hudTxt = `SWAP: ${roleTxt}  |  ${Math.max(0, Math.ceil(soloSwapTimer / 60))}s  |  ${soloRunScore} PTS`;
                } else if (soloMode === 'phantom_stealth') {
                    hudTxt = `PHANTOM STEALTH  |  LVL ${level}  |  ${soloRunScore} PTS`;
                } else if (soloMode === 'blitz_rampage') {
                    hudTxt = `BLITZ RAMPAGE  |  LVL ${level}  |  AMMO ${ammo}  |  ${soloRunScore} PTS`;
                } else if (soloMode === 'hardcore') {
                    hudTxt = `HARDCORE (2X PTS)  |  LVL ${level}  |  ${soloRunScore} PTS`;
                }
                ctx.fillText(hudTxt, canvas.width / 2, 13);
                ctx.restore();
            }

            // Live FPS & Orb Counter timer HUD on canvas
            if (gameState === 'PLAYING' || gameState === 'TRANSITION') {
                if (window.graphicsQuality === 'very_high') {
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    const px1 = player.visualX * TILE + TILE / 2;
                    const py1 = player.visualY * TILE + TILE / 2;
                    const g1 = ctx.createRadialGradient(px1, py1, 4, px1, py1, TILE * 3.2);
                    g1.addColorStop(0, 'rgba(0, 243, 255, 0.22)');
                    g1.addColorStop(1, 'rgba(0, 243, 255, 0)');
                    ctx.fillStyle = g1;
                    ctx.beginPath(); ctx.arc(px1, py1, TILE * 3.2, 0, Math.PI * 2); ctx.fill();
                    if (isMultiplayer && player2.alive) {
                        const px2 = player2.visualX * TILE + TILE / 2;
                        const py2 = player2.visualY * TILE + TILE / 2;
                        const g2 = ctx.createRadialGradient(px2, py2, 4, px2, py2, TILE * 3.0);
                        g2.addColorStop(0, 'rgba(255, 215, 0, 0.22)');
                        g2.addColorStop(1, 'rgba(255, 215, 0, 0)');
                        ctx.fillStyle = g2;
                        ctx.beginPath(); ctx.arc(px2, py2, TILE * 3.0, 0, Math.PI * 2); ctx.fill();
                    }
                    ctx.restore();
                    if (frameCount % 6 === 0) {
                        createParticles(Math.random() * canvas.width, Math.random() * canvas.height, '#7dd3fc', 1, 'sparkle');
                    }
                }
                ctx.save();
                ctx.font = 'bold 9px Arial';
                ctx.textAlign = 'right';
                ctx.fillStyle = 'rgba(0, 255, 170, 0.85)';
                ctx.fillText(`FPS: ${fps || '--'}`, canvas.width - 6, canvas.height - 6);
                if (orbCounterTimer > 0) {
                    ctx.textAlign = 'left';
                    ctx.fillStyle = '#e879f9';
                    ctx.fillText(`⚡ ORB COUNTER: ${Math.ceil(orbCounterTimer / 60)}s`, 6, canvas.height - 6);
                }
                ctx.restore();
            }

            _rafId = requestAnimationFrame(gameLoop);
        }

        function triggerKeyCollectEffect(gx, gy, keysLeft) {
            const cx = gx * TILE + TILE / 2;
            const cy = gy * TILE + TILE / 2;
            createSkillAnimation(gx, gy, '#ffd700', 'starburst', { maxRadius: TILE * 2.4, life: 28, rays: 10 });
            createSkillAnimation(gx, gy, '#ffffff', 'ring', { maxRadius: TILE * 1.8, life: 20, lineWidth: 2 });
            createParticles(cx, cy, '#ffd700', 18, 'spark');
            createParticles(cx, cy, '#ffffff', 10, 'spark');
            addLightFlash(cx, cy, TILE * 4.2, 'rgba(255, 225, 80, 0.55)', 'rgba(255, 180, 0, 0.18)', 26);
            if (typeof window.triggerVfxEffect === 'function') {
                window.triggerVfxEffect('key', gx, gy, '#ffd700');
            }

            if (keysLeft <= 0) {
                for (let y = 0; y < ROWS; y++) {
                    for (let x = 0; x < COLS; x++) {
                        if (map[y][x] === 5) {
                            const dx = x * TILE + TILE / 2;
                            const dy = y * TILE + TILE / 2;
                            createSkillAnimation(x, y, '#00ff88', 'starburst', { maxRadius: TILE * 3.0, life: 38, rays: 12 });
                            createParticles(dx, dy, '#00ffaa', 22, 'spark');
                            addLightFlash(dx, dy, TILE * 5.0, 'rgba(0, 255, 170, 0.55)', 'rgba(0, 200, 255, 0.2)', 38);
                        }
                    }
                }
            }
        }

        function triggerSkillVisualEffect(effect, oldX, oldY, color, actor) {
            const targetActor = actor || player;
            if (coopRouter && coopRouter.active && coopRouter.role === 'host') {
                coopRouter.localFxSeq = (coopRouter.localFxSeq || 0) + 1;
                coopRouter.fxEvents.push({
                    seq: coopRouter.localFxSeq,
                    kind: 'skillFx',
                    effect,
                    oldX,
                    oldY,
                    color,
                    actorIsP2: (targetActor === player2)
                });
                if (coopRouter.fxEvents.length > 10) coopRouter.fxEvents.shift();
            }
            const ax = targetActor.x;
            const ay = targetActor.y;
            const px = ax * TILE + TILE / 2;
            const py = ay * TILE + TILE / 2;
            const ox = oldX * TILE + TILE / 2;
            const oy = oldY * TILE + TILE / 2;
            if (typeof window.triggerVfxEffect === 'function') {
                const fxCol = color || '#00f3ff';
                window.triggerVfxEffect('skill', ax, ay, fxCol);
                window.triggerVfxEffect('skill', Math.max(0, ax - 1), ay, fxCol);
                window.triggerVfxEffect('skill', Math.min(COLS - 1, ax + 1), ay, fxCol);
                window.triggerVfxEffect('skill', ax, Math.max(0, ay - 1), fxCol);
                window.triggerVfxEffect('skill', ax, Math.min(ROWS - 1, ay + 1), fxCol);
            }
            createSkillAnimation(ax, ay, color || '#00f3ff', 'ring', { maxRadius: TILE * 3.4, life: 30, lineWidth: 4 });
            createParticles(px, py, color || '#00f3ff', 28, 'spark');
            createParticles(px, py, '#ffffff', 16, 'spark');
            triggerScreenShake(3.5, 8);

            switch (effect) {
                case 'fireball':
                    createSkillAnimation(ax, ay, '#ff4500', 'starburst', { maxRadius: TILE * 2.8, life: 30, rays: 8 });
                    createParticles(px, py, '#ff5500', 25, 'explosion');
                    createParticles(px, py, '#ffcc00', 15, 'spark');
                    addLightFlash(px, py, TILE * 4.8, 'rgba(255, 110, 20, 0.55)', 'rgba(255, 40, 0, 0.2)', 32);
                    break;
                case 'freeze':
                    createSkillAnimation(ax, ay, '#00ffff', 'frost', { maxRadius: TILE * 3.5, life: 36 });
                    createParticles(px, py, '#aaffff', 24, 'spark');
                    addLightFlash(px, py, TILE * 5.0, 'rgba(120, 250, 255, 0.5)', 'rgba(0, 180, 255, 0.18)', 34);
                    enemies.forEach(e => {
                        createSkillAnimation(e.x, e.y, '#00ffff', 'frost', { maxRadius: TILE * 1.3, life: 28 });
                    });
                    break;
                case 'chain':
                    createSkillAnimation(ax, ay, '#ffd700', 'starburst', { maxRadius: TILE * 2.5, life: 22, rays: 8 });
                    addLightFlash(px, py, TILE * 5.2, 'rgba(255, 240, 100, 0.65)', 'rgba(100, 200, 255, 0.22)', 22);
                    enemies.forEach(e => {
                        if (Math.abs(ax - e.x) + Math.abs(ay - e.y) <= 3) {
                            const ex = e.x * TILE + TILE / 2;
                            const ey = e.y * TILE + TILE / 2;
                            createSkillAnimation(ax, ay, '#ffe600', 'lightning', { tx: ex, ty: ey, life: 20 });
                            createSkillAnimation(ax, ay, '#ffffff', 'lightning', { tx: ex, ty: ey, life: 14 });
                            createParticles(ex, ey, '#ffd700', 18, 'spark');
                        }
                    });
                    break;
                case 'confuse':
                    createSkillAnimation(ax, ay, '#ff00ff', 'spiral', { maxRadius: TILE * 3.0, life: 36 });
                    createParticles(px, py, '#ff66ff', 20, 'spark');
                    addLightFlash(px, py, TILE * 4.0, 'rgba(255, 50, 255, 0.45)', 'rgba(170, 0, 255, 0.16)', 30);
                    enemies.forEach(e => {
                        createSkillAnimation(e.x, e.y, '#ff00ff', 'spiral', { maxRadius: TILE * 1.2, life: 30 });
                    });
                    break;
                case 'shield':
                    createSkillAnimation(ax, ay, '#00ff88', 'ring', { maxRadius: TILE * 2.2, life: 30, lineWidth: 4 });
                    createSkillAnimation(ax, ay, '#ffd700', 'ring', { maxRadius: TILE * 1.6, life: 24, lineWidth: 2 });
                    createParticles(px, py, '#00ff88', 18, 'spark');
                    addLightFlash(px, py, TILE * 3.8, 'rgba(0, 255, 140, 0.45)', 'rgba(255, 215, 0, 0.15)', 28);
                    break;
                case 'teleport':
                    createSkillAnimation(oldX, oldY, '#a855f7', 'spiral', { maxRadius: TILE * 2.2, life: 26 });
                    createParticles(ox, oy, '#c084fc', 18, 'spark');
                    createSkillAnimation(ax, ay, '#00f3ff', 'starburst', { maxRadius: TILE * 2.6, life: 28, rays: 10 });
                    createParticles(px, py, '#d946ef', 24, 'spark');
                    addLightFlash(px, py, TILE * 4.5, 'rgba(190, 80, 255, 0.6)', 'rgba(0, 243, 255, 0.2)', 28);
                    break;
                case 'speed':
                    createSkillAnimation(ax, ay, '#ffffff', 'ring', { maxRadius: TILE * 2.2, life: 22, lineWidth: 3 });
                    createParticles(px, py, '#00f3ff', 20, 'spark');
                    addLightFlash(px, py, TILE * 3.6, 'rgba(180, 255, 255, 0.48)', 'rgba(0, 200, 255, 0.15)', 24);
                    break;
                case 'dash':
                    createSkillAnimation(ax, ay, '#00bfff', 'starburst', { maxRadius: TILE * 2.4, life: 22, rays: 6 });
                    createParticles(px, py, '#00bfff', 22, 'spark');
                    addLightFlash(px, py, TILE * 3.8, 'rgba(0, 191, 255, 0.5)', 'rgba(255, 255, 255, 0.15)', 22);
                    break;
                case 'kamikaze':
                    createSkillAnimation(ax, ay, '#ff2200', 'ring', { maxRadius: TILE * 3.8, life: 32, lineWidth: 5 });
                    createSkillAnimation(ax, ay, '#ffaa00', 'starburst', { maxRadius: TILE * 3.2, life: 26, rays: 12 });
                    createParticles(px, py, '#ff2200', 36, 'explosion');
                    createParticles(px, py, '#ffaa00', 22, 'explosion');
                    addLightFlash(px, py, TILE * 6.5, 'rgba(255, 80, 20, 0.75)', 'rgba(255, 0, 0, 0.25)', 32);
                    break;
                case 'phantom':
                    createSkillAnimation(ax, ay, '#cbd5e1', 'spiral', { maxRadius: TILE * 2.3, life: 32 });
                    createParticles(px, py, '#e2e8f0', 20, 'spark');
                    addLightFlash(px, py, TILE * 3.8, 'rgba(200, 220, 255, 0.45)', 'rgba(130, 100, 255, 0.16)', 30);
                    break;
                case 'miner':
                    createSkillAnimation(ax, ay, '#d97706', 'starburst', { maxRadius: TILE * 2.4, life: 26, rays: 8 });
                    createParticles(px, py, '#92400e', 24, 'debris');
                    createParticles(px, py, '#fbbf24', 14, 'spark');
                    addLightFlash(px, py, TILE * 4.0, 'rgba(255, 190, 60, 0.5)', 'rgba(180, 90, 20, 0.18)', 24);
                    break;
                case 'magnet':
                    createSkillAnimation(ax, ay, '#ff69b4', 'inward', { maxRadius: TILE * 3.4, life: 28 });
                    createSkillAnimation(ax, ay, '#ffd700', 'inward', { maxRadius: TILE * 2.2, life: 22 });
                    createParticles(px, py, '#ff69b4', 20, 'spark');
                    addLightFlash(px, py, TILE * 4.2, 'rgba(255, 105, 180, 0.5)', 'rgba(255, 215, 0, 0.16)', 26);
                    break;
                case 'timestop':
                    createSkillAnimation(ax, ay, '#ffff00', 'clock', { maxRadius: TILE * 4.2, life: 40 });
                    createParticles(px, py, '#fde047', 24, 'spark');
                    addLightFlash(px, py, TILE * 6.0, 'rgba(255, 235, 60, 0.55)', 'rgba(255, 180, 0, 0.18)', 38);
                    break;
                case 'decoy':
                    createSkillAnimation(ax, ay, '#ffa500', 'ring', { maxRadius: TILE * 2.0, life: 26, lineWidth: 3 });
                    createParticles(px, py, '#ffa500', 18, 'spark');
                    addLightFlash(px, py, TILE * 3.2, 'rgba(255, 165, 0, 0.45)', 'rgba(255, 120, 0, 0.15)', 24);
                    break;
                case 'hack':
                    createSkillAnimation(ax, ay, '#00ff41', 'matrix', { maxRadius: TILE * 3.2, life: 32 });
                    createParticles(px, py, '#00ff41', 22, 'spark');
                    addLightFlash(px, py, TILE * 4.5, 'rgba(0, 255, 80, 0.5)', 'rgba(0, 180, 60, 0.18)', 30);
                    turrets.forEach(t => {
                        createSkillAnimation(t.x, t.y, '#00ff41', 'matrix', { maxRadius: TILE * 1.4, life: 28 });
                    });
                    break;
                case 'push':
                    createSkillAnimation(ax, ay, '#ff8800', 'ring', { maxRadius: TILE * 3.0, life: 24, lineWidth: 4 });
                    createSkillAnimation(ax, ay, '#ffffff', 'starburst', { maxRadius: TILE * 2.2, life: 18, rays: 8 });
                    createParticles(px, py, '#ff8800', 22, 'spark');
                    addLightFlash(px, py, TILE * 4.0, 'rgba(255, 140, 0, 0.55)', 'rgba(255, 80, 0, 0.18)', 24);
                    break;
                case 'nova':
                    createSkillAnimation(ax, ay, '#ff33aa', 'starburst', { maxRadius: TILE * 3.6, life: 32, rays: 12 });
                    createSkillAnimation(ax, ay, '#ffd700', 'ring', { maxRadius: TILE * 3.2, life: 26, lineWidth: 4 });
                    createParticles(px, py, '#ff33aa', 28, 'explosion');
                    addLightFlash(px, py, TILE * 5.8, 'rgba(255, 60, 180, 0.65)', 'rgba(255, 200, 80, 0.22)', 32);
                    break;
                case 'overdrive':
                    createSkillAnimation(ax, ay, '#00ffcc', 'matrix', { maxRadius: TILE * 2.6, life: 28 });
                    createSkillAnimation(ax, ay, '#ffd700', 'ring', { maxRadius: TILE * 2.0, life: 22, lineWidth: 3 });
                    createParticles(px, py, '#00ffcc', 24, 'spark');
                    addLightFlash(px, py, TILE * 4.4, 'rgba(0, 255, 200, 0.55)', 'rgba(255, 215, 0, 0.18)', 28);
                    break;
                case 'vortex':
                    createSkillAnimation(ax, ay, '#a855f7', 'inward', { maxRadius: TILE * 3.8, life: 34 });
                    createSkillAnimation(ax, ay, '#6366f1', 'spiral', { maxRadius: TILE * 3.0, life: 32 });
                    createParticles(px, py, '#a855f7', 26, 'spark');
                    addLightFlash(px, py, TILE * 5.0, 'rgba(168, 85, 247, 0.6)', 'rgba(79, 70, 229, 0.2)', 32);
                    break;
                case 'prism':
                    createSkillAnimation(ax, ay, '#38bdf8', 'starburst', { maxRadius: TILE * 4.5, life: 36, rays: 12 });
                    createSkillAnimation(ax, ay, '#ffffff', 'frost', { maxRadius: TILE * 3.4, life: 30 });
                    createParticles(px, py, '#7dd3fc', 26, 'spark');
                    addLightFlash(px, py, TILE * 8.0, 'rgba(125, 211, 252, 0.65)', 'rgba(255, 255, 255, 0.24)', 42);
                    break;
                default:
                    createSkillAnimation(ax, ay, color || '#ffffff', 'ring');
                    break;
            }
        }

        function executeSkillAbility(actor, usedAbility) {
            if (!usedAbility || !actor) return;
            const effect = usedAbility.effect;
            const skillColor = usedAbility.color || '#ffd700';

            // Suara skill sudah diputar 1x saat kartu terbuka di triggerCardAnimation()
            activeEffectType = effect;
            activeEffectIcon = usedAbility.icon || '⚡';
            const oldX = actor.x;
            const oldY = actor.y;

            if (activeEffectType === 'speed') activeEffectTimer = 120;
            else activeEffectTimer = 180;

            if (activeEffectType === 'teleport') {
                let floorTiles = [];
                for (let y = 0; y < ROWS; y++) {
                    for (let x = 0; x < COLS; x++) {
                        if (map[y][x] === 0 && !(x === actor.x && y === actor.y)) floorTiles.push({ x, y });
                    }
                }
                if (floorTiles.length > 0) {
                    const target = floorTiles[Math.floor(Math.random() * floorTiles.length)];
                    actor.x = target.x; actor.y = target.y;
                    actor.visualX = target.x; actor.visualY = target.y;
                    activeEffectTimer = 0;
                }
            }
            else if (activeEffectType === 'kamikaze') {
                enemies = enemies.filter(e => {
                    let dist = Math.abs(actor.x - e.x) + Math.abs(actor.y - e.y);
                    if (dist <= 3) {
                        createParticles(e.x * TILE + TILE / 2, e.y * TILE + TILE / 2, '#ff4500', 20, 'explosion');
                    }
                    return dist > 3;
                });
                activeEffectTimer = 20; playSound('die');
            }
            else if (activeEffectType === 'chain') {
                triggerSkillVisualEffect('chain', oldX, oldY, skillColor, actor);
                let toKill = [];
                enemies.forEach((e, idx) => {
                    if (Math.abs(actor.x - e.x) + Math.abs(actor.y - e.y) <= 3) toKill.push(idx);
                });
                toKill.sort((a, b) => b - a);
                toKill.forEach(idx => enemies.splice(idx, 1));
                activeEffectTimer = 20; playSound('die');
            }
            else if (activeEffectType === 'miner') {
                for (let y = actor.y - 1; y <= actor.y + 1; y++) {
                    for (let x = actor.x - 1; x <= actor.x + 1; x++) {
                        if (y >= 0 && y < ROWS && x >= 0 && x < COLS) {
                            if (map[y][x] === 1) {
                                map[y][x] = 0;
                                createParticles(x * TILE + TILE / 2, y * TILE + TILE / 2, '#a855f7', 10, 'debris');
                            }
                        }
                    }
                }
                activeEffectTimer = 30;
            }
            else if (activeEffectType === 'magnet') {
                for (let y = actor.y - 3; y <= actor.y + 3; y++) {
                    for (let x = actor.x - 3; x <= actor.x + 3; x++) {
                        if (y >= 0 && y < ROWS && x >= 0 && x < COLS) {
                            if (map[y][x] === 3) {
                                map[y][x] = 0; keys++; playSound('coin'); updateUI();
                                createSkillAnimation(x, y, '#ff69b4', 'lightning', { tx: actor.x * TILE + TILE / 2, ty: actor.y * TILE + TILE / 2, life: 18 });
                                triggerKeyCollectEffect(x, y, totalKeys - keys);
                            }
                        }
                    }
                }
                activeEffectTimer = 30;
            }
            else if (activeEffectType === 'timestop') {
                activeEffectTimer = 300;
            }
            else if (activeEffectType === 'decoy') {
                decoys.push({ x: actor.x, y: actor.y });
                activeEffectTimer = 10;
                if (decoys.length > 3) decoys.shift();
            }
            else if (activeEffectType === 'hack') {
                turrets.forEach(t => t.fireTimer = -240);
                fires.forEach(f => f.state = false);
                lasers.forEach(l => l.active = false);
                shockTiles.forEach(st => st.active = false);
                spikeState = false;
                spawnFloatingText(actor.x, actor.y, "ALL TRAPS HACKED!", "#00ff41");
                activeEffectTimer = 240;
            }
            else if (activeEffectType === 'push') {
                enemies.forEach(e => {
                    let dx = e.x - actor.x;
                    let dy = e.y - actor.y;
                    let dist = Math.abs(dx) + Math.abs(dy);
                    if (dist <= 2) {
                        let pushX = e.x + (dx > 0 ? 2 : -2);
                        let pushY = e.y + (dy > 0 ? 2 : -2);
                        if (pushX > 0 && pushX < COLS - 1 && map[e.y][pushX] !== 1) e.x = pushX;
                        if (pushY > 0 && pushY < ROWS - 1 && map[pushY][e.x] !== 1) e.y = pushY;
                        spawnFloatingText(e.x, e.y, "PUSH!", "#ff8800");
                        createParticles(e.x * TILE + TILE / 2, e.y * TILE + TILE / 2, '#ff8800', 12, 'spark');
                    }
                });
                activeEffectTimer = 20;
            }
            else if (activeEffectType === 'nova') {
                spikes = spikes.filter(s => Math.abs(actor.x - s.x) + Math.abs(actor.y - s.y) > 3);
                enemies.forEach(e => {
                    const dx = e.x - actor.x;
                    const dy = e.y - actor.y;
                    if (Math.abs(dx) + Math.abs(dy) <= 3) {
                        const nx = e.x + (dx === 0 ? 0 : (dx > 0 ? 2 : -2));
                        const ny = e.y + (dy === 0 ? 0 : (dy > 0 ? 2 : -2));
                        if (nx > 0 && nx < COLS - 1 && map[e.y][nx] !== 1) e.x = nx;
                        if (ny > 0 && ny < ROWS - 1 && map[ny][e.x] !== 1) e.y = ny;
                    }
                });
                spawnFloatingText(actor.x, actor.y, "NOVA BLAST!", "#ff33aa");
                activeEffectTimer = 35;
            }
            else if (activeEffectType === 'overdrive') {
                if (actor === player2) ammo2 += 3;
                else ammo += 3;
                updateUI();
                spawnFloatingText(actor.x, actor.y, "+3 AMMO!", "#00ffcc");
                activeEffectTimer = 180;
            }
            else if (activeEffectType === 'vortex') {
                const floorTiles = [];
                for (let y = 0; y < ROWS; y++) {
                    for (let x = 0; x < COLS; x++) {
                        if (map[y][x] === 0 && (Math.abs(x - actor.x) + Math.abs(y - actor.y) >= 4)) {
                            floorTiles.push({ x, y });
                        }
                    }
                }
                if (floorTiles.length > 0) {
                    enemies.forEach(e => {
                        const t = floorTiles[Math.floor(Math.random() * floorTiles.length)];
                        e.x = t.x; e.y = t.y;
                    });
                }
                spawnFloatingText(actor.x, actor.y, "VORTEX!", "#a855f7");
                activeEffectTimer = 30;
            }
            else if (activeEffectType === 'prism') {
                spawnFloatingText(actor.x, actor.y, "PRISM LIGHT!", "#38bdf8");
                activeEffectTimer = 240;
            }

            if (activeEffectType !== 'chain') {
                triggerSkillVisualEffect(activeEffectType, oldX, oldY, skillColor, actor);
            }
            triggerScreenShake(3.5, 8);
            if (coopRouter && coopRouter.active && coopRouter.role === 'host') {
                syncCoopRouterHost(true);
            }
        }

        function activateHunterSkill(actor) {
            const isSoloSwapHunter = (!isMultiplayer && soloMode === 'solo_swap' && soloSwapIsEnemy);
            if ((!isMultiplayer || multiplayerMode !== 'vs') && !isSoloSwapHunter) return false;
            if (!actor) return false;
            if (hunterSkillCooldown > 0) {
                spawnFloatingText(actor.x, actor.y, `CD ${Math.ceil(hunterSkillCooldown / 60)}s`, '#ff3b5c');
                return false;
            }
            const chosenSkill = ENEMY_SKILLS[Math.floor(Math.random() * ENEMY_SKILLS.length)];
            hunterSkillCooldown = 240;

            triggerCardAnimation('Enemy', chosenSkill, () => {
                if (!isGameRunning) return;
                hunterSkillType = chosenSkill;
                hunterSkillTimer = 180;

                if (chosenSkill === 'blink') {
                    const targetUser = isSoloSwapHunter ? (enemies[0] || { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) }) : ((enemyRolePlayer === 1) ? player2 : player);
                    const candidates = [
                        { x: targetUser.x + 1, y: targetUser.y },
                        { x: targetUser.x - 1, y: targetUser.y },
                        { x: targetUser.x, y: targetUser.y + 1 },
                        { x: targetUser.x, y: targetUser.y - 1 }
                    ].filter(c => c.x > 0 && c.x < COLS - 1 && c.y > 0 && c.y < ROWS - 1 && map[c.y][c.x] === 0);
                    if (candidates.length > 0) {
                        const pick = candidates[Math.floor(Math.random() * candidates.length)];
                        actor.x = pick.x; actor.y = pick.y;
                        actor.visualX = pick.x; actor.visualY = pick.y;
                    }
                }
                spawnFloatingText(actor.x, actor.y, `ENEMY: ${chosenSkill.toUpperCase()}!`, '#ff3b5c');
                createParticles(actor.x * TILE + TILE / 2, actor.y * TILE + TILE / 2, '#ff1e3c', 24, 'spark');
            });
            return true;
        }

        function activatePassive(slotIndex = 0) {
            if (coopRouter.active && coopRouter.connectionLost) return false;
            if (coopRouter.active && coopRouter.role === 'guest') {
                if (!isGameRunning || isPaused || !player2.alive) return false;
                syncCoopRouterGuest(true, slotIndex, true, 'passive');
                return true;
            }
            if ((isMultiplayer && multiplayerMode === 'vs' && enemyRolePlayer === 1) || (!isMultiplayer && soloMode === 'solo_swap' && soloSwapIsEnemy)) {
                return activateHunterSkill(player);
            }
            if (gameState !== 'PLAYING' && gameState !== 'CARD_ANIMATION') return false;

            let usedAbility = null;
            if (passiveSlots.length > 0) {
                const idx = (slotIndex >= 0 && slotIndex < passiveSlots.length) ? slotIndex : 0;
                usedAbility = { ...passiveSlots.splice(idx, 1)[0] };
                passiveAbility = passiveSlots[0] || null;
            } else if (passiveAbility) {
                usedAbility = { ...passiveAbility };
                passiveAbility = null;
            } else {
                return false;
            }
            updatePassiveIndicator();

            triggerCardAnimation('Player', usedAbility.effect, () => {
                executeSkillAbility(player, usedAbility);
            });

            return true;
        }

        function shootGun() {
            if (ammo > 0) {
                playerBullets.push({
                    x: player.x,
                    y: player.y,
                    vx: facingDir.x,
                    vy: facingDir.y
                });
                ammo--;
                playSound('gunshot');
                triggerScreenShake(3, 7);
                if (typeof window.triggerVfxEffect === 'function') {
                    window.triggerVfxEffect('gun', player.x, player.y, '#00ffff');
                }
                // Muzzle flash particles
                createParticles(player.x * TILE + TILE / 2 + facingDir.x * TILE * 0.5,
                    player.y * TILE + TILE / 2 + facingDir.y * TILE * 0.5,
                    '#00ffff', 8, 'explosion');
                addLightFlash(player.x * TILE + TILE / 2, player.y * TILE + TILE / 2, TILE * 2, 'rgba(0,255,255,0.5)', 'rgba(0,100,255,0.1)', 10);
                updateUI();
            }
        }

        function shootGun2() {
            if (ammo2 > 0) {
                playerBullets.push({
                    x: player2.x,
                    y: player2.y,
                    vx: facingDir2.x,
                    vy: facingDir2.y
                });
                ammo2--;
                playSound('gunshot');
                triggerScreenShake(3, 7);
                if (typeof window.triggerVfxEffect === 'function') {
                    window.triggerVfxEffect('gun', player2.x, player2.y, '#ffd700');
                }
                createParticles(player2.x * TILE + TILE / 2 + facingDir2.x * TILE * 0.5,
                    player2.y * TILE + TILE / 2 + facingDir2.y * TILE * 0.5,
                    '#ffd700', 8, 'explosion');
                addLightFlash(player2.x * TILE + TILE / 2, player2.y * TILE + TILE / 2, TILE * 2, 'rgba(255,215,0,0.5)', 'rgba(255,100,0,0.1)', 10);
                updateUI();
            }
        }

        function triggerP2Action(slotIndex = 0) {
            if (!isGameRunning || isPaused || !isMultiplayer || !player2.alive) return;
            if (multiplayerMode === 'vs' && enemyRolePlayer === 2) {
                activateHunterSkill(player2);
                return;
            }
            if (ammo2 > 0) {
                shootGun2();
            } else {
                activatePassive2(slotIndex, true);
            }
        }

        // --- AI PATHFINDING: AGAR PINK PEKA RINTANGAN ---
        function findNextSafeStep(startX, startY, targetX, targetY) {
            let queue = [{ x: startX, y: startY, path: [] }];
            let visited = new Set();
            visited.add(startX + "," + startY);
            let iterations = 0;

            while (queue.length > 0 && iterations < 200) {
                iterations++;
                let current = queue.shift();
                let cx = current.x;
                let cy = current.y;
                if (cx === targetX && cy === targetY) {
                    return current.path[0];
                }
                const directions = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
                for (let dir of directions) {
                    let nx = cx + dir.x;
                    let ny = cy + dir.y;
                    let key = nx + "," + ny;

                    if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && !visited.has(key)) {
                        let safe = true;
                        if (map[ny][nx] === 1) safe = false;
                        if (spikeState) {
                            spikes.forEach(s => { if (s.x === nx && s.y === ny) safe = false; });
                        }
                        fires.forEach(f => { if (f.x === nx && f.y === ny && f.state) safe = false; });
                        lasers.forEach(l => { if (l.active && l.x === nx && l.y === ny) safe = false; });
                        if (map[ny][nx] === 5) safe = true;

                        if (safe) {
                            visited.add(key);
                            let newPath = [...current.path, { x: nx, y: ny }];
                            queue.push({ x: nx, y: ny, path: newPath });
                        }
                    }
                }
            }
            return null;
        }
        function movePinkLady() {
            if (!pinkLady.active || pinkLady.dead || pinkLady.exited || !pinkLady.freed) return;

            if (pinkLady.skillCooldown > 0) pinkLady.skillCooldown--;
            let nearestEnemy = null;
            let minDist = 6;
            enemies.forEach(e => {
                let d = Math.abs(e.x - pinkLady.x) + Math.abs(e.y - pinkLady.y);
                if (d < minDist) { minDist = d; nearestEnemy = e; }
            });
            if (nearestEnemy && frameCount % 60 === 0) {
                if (pinkLady.skillCooldown <= 0 && Math.random() < 0.3) {
                    pinkLady.skillCooldown = 180;
                    playSound('pink_skill');
                    spawnFloatingText(pinkLady.x, pinkLady.y, "LOVE STUN!", "hotpink");
                    createSkillAnimation(pinkLady.x, pinkLady.y, "hotpink");
                    createParticles(pinkLady.x * TILE + TILE / 2, pinkLady.y * TILE + TILE / 2, "hotpink", 20, 'sparkle');
                    enemies.forEach(e => {
                        let dist = Math.abs(e.x - pinkLady.x) + Math.abs(e.y - pinkLady.y);
                        if (dist <= 3) {
                            e.skillActive = true;
                            e.skillType = 'smart';
                            activeEffectType = 'freeze';
                            e.skillTimer = 120;
                            spawnFloatingText(e.x, e.y, "❤️", "pink");
                        }
                    });
                    return;
                }
                let vx = 0, vy = 0;
                if (nearestEnemy.x > pinkLady.x) vx = 1; else if (nearestEnemy.x < pinkLady.x) vx = -1;
                else if (nearestEnemy.y > pinkLady.y) vy = 1; else if (nearestEnemy.y < pinkLady.y) vy = -1;

                playerBullets.push({
                    x: pinkLady.x, y: pinkLady.y, vx: vx, vy: vy,
                    source: 'pink'
                });
                playSound('gunshot');
                createParticles(pinkLady.x * TILE + TILE / 2, pinkLady.y * TILE + TILE / 2, "hotpink", 5, 'sparkle');
                return;
            }
            let targetPos = null;
            let doorPos = null;
            for (let y = 0; y < ROWS; y++) {
                for (let x = 0; x < COLS; x++) { if (map[y][x] === 5) doorPos = { x, y }; }
            }
            if (keys >= totalKeys && doorPos) {
                targetPos = doorPos;
            } else if (nearestEnemy) {
                targetPos = { x: nearestEnemy.x, y: nearestEnemy.y };
            } else {
                targetPos = { x: player.x, y: player.y };
            }

            if (targetPos) {
                let nextStep = findNextSafeStep(pinkLady.x, pinkLady.y, targetPos.x, targetPos.y);

                if (nextStep) {
                    pinkLady.x = nextStep.x;
                    pinkLady.y = nextStep.y;
                    createFootprint(pinkLady.x, pinkLady.y);

                    // Pinky bisa mengambil item Pesawat Jet (14) atau Helikopter (15)
                    if (map[pinkLady.y] && map[pinkLady.y][pinkLady.x] === 14) {
                        map[pinkLady.y][pinkLady.x] = 0;
                        callPixelJetSupport(pinkLady.x, pinkLady.y);
                        spawnFloatingText(pinkLady.x, pinkLady.y, 'PINKY PANGGIL JET!', '#38bdf8');
                    } else if (map[pinkLady.y] && map[pinkLady.y][pinkLady.x] === 15) {
                        map[pinkLady.y][pinkLady.x] = 0;
                        callPixelHeliSupport(pinkLady.x, pinkLady.y);
                        spawnFloatingText(pinkLady.x, pinkLady.y, 'PINKY PANGGIL HELI!', '#84cc16');
                    }

                    // Cek jika Masuk Pintu
                    if (doorPos && pinkLady.x === doorPos.x && pinkLady.y === doorPos.y) {
                        pinkLady.exited = true;
                        pinkLady.dead = false;
                        playSound('pink_win');
                        spawnFloatingText(pinkLady.x, pinkLady.y, "I MADE IT!", "pink");
                        setTimeout(() => {
                            spawnFloatingText(pinkLady.x, pinkLady.y, "LEVEL COMPLETE!", "gold");
                            levelUp();
                        }, 800);
                    }
                }
            }
            let dead = false;
            if (spikeState) { spikes.forEach(s => { if (s.x === pinkLady.x && s.y === pinkLady.y) dead = true; }); }
            fires.forEach(f => { if (f.x === pinkLady.x && f.y === pinkLady.y && f.state) dead = true; });

            enemies.forEach(e => { if (e.x === pinkLady.x && e.y === pinkLady.y) dead = true; });

            if (dead) killPinkLady('trap');
        }

        function killPinkLady(cause) {
            if (coopRouter.active && coopRouter.role === 'guest') return;
            if (pinkLady.dead || pinkLady.exited) return;
            if (activeEffectType === 'shield') return;

            pinkLady.dead = true;
            pinkLady.active = false;
            playSound('pink_die');
            spawnFloatingText(pinkLady.x, pinkLady.y, "NOOO!", "red");
            createParticles(pinkLady.visualX * TILE + TILE / 2, pinkLady.visualY * TILE + TILE / 2, "pink", 30, 'explosion');
            if (gameState === 'SPECTATOR') {
                spawnFloatingText(pinkLady.x, pinkLady.y, "HOPE LOST...", "#000");
                setTimeout(() => {
                    gameState = 'DYING';
                    playSound('die');
                    setTimeout(() => playSound('gameover'), 350);
                    if (coopRouter.active && coopRouter.role === 'host') syncCoopRouterHost(true);

                    setTimeout(() => {
                        isGameRunning = false;
                        gameState = 'GAMEOVER';
                        document.getElementById('msgScreen').classList.remove('hidden');
                        document.getElementById('finalScore').innerText = "All Heroes Fallen (Level " + level + ")";
                        updateGameOverTryAgainUI();
                        if (coopRouter.active && coopRouter.role === 'host') syncCoopRouterHost(true);
                    }, 1000);
                }, 500);
            }
        }

        function input(dir) {
            if (coopRouter.active && coopRouter.connectionLost) return;
            if (coopRouter.active && coopRouter.role === 'guest') {
                return coopGuestSendMove(dir);
            }
            if (!isGameRunning || isPaused || gameState !== 'PLAYING') return;
            if (player.alive === false) return;
            if (player.isMoving && (Math.abs(player.x - player.visualX) > 0.22 || Math.abs(player.y - player.visualY) > 0.22)) return;
            if (player.stuckTimer > 0) return;

            const isP1Hunter = (isMultiplayer && multiplayerMode === 'vs' && enemyRolePlayer === 1) || (!isMultiplayer && soloMode === 'solo_swap' && soloSwapIsEnemy);

            if (dir === 'up') facingDir = { x: 0, y: -1 };
            if (dir === 'down') facingDir = { x: 0, y: 1 };
            if (dir === 'left') facingDir = { x: -1, y: 0 };
            if (dir === 'right') facingDir = { x: 1, y: 0 };

            let moves = 1;
            if (isP1Hunter && hunterSkillTimer > 0 && hunterSkillType === 'speed') moves = 2;
            else {
                if (activeEffectType === 'speed' && activeEffectTimer > 0) moves = 2;
                if (activeEffectType === 'dash') moves = 2;
            }
            if (map[player.y] && map[player.y][player.x] === 8) moves++;

            for (let i = 0; i < moves; i++) {
                let dx = 0, dy = 0;
                if (dir === 'up') dy = -1; if (dir === 'down') dy = 1;
                if (dir === 'left') dx = -1; if (dir === 'right') dx = 1;

                let nx = player.x + dx; let ny = player.y + dy;
                if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;

                let isPhantom = (activeEffectType === 'phantom' && activeEffectTimer > 0) || (isP1Hunter && hunterSkillTimer > 0 && hunterSkillType === 'ghost');
                if (!isPhantom && map[ny][nx] === 1) continue;
                if (allyVehicles.some(v => v.x === nx && v.y === ny)) continue;

                if (map[player.y][player.x] === 7) {
                    map[player.y][player.x] = 0;
                    createParticles(player.x * TILE + TILE / 2, player.y * TILE + TILE / 2, "#531", 10, 'debris');
                    spikes.push({ x: player.x, y: player.y });
                }

                player.x = nx; player.y = ny;
                player.isMoving = true;
                playSound('step');

                createParticles(
                    player.x * TILE + TILE / 2,
                    player.y * TILE + TILE,
                    isP1Hunter ? "#ff3b5c" : "#aaaaaa",
                    4,
                    'step'
                );

                if (isP1Hunter) {
                    continue;
                }

                if (map[ny][nx] === 9) {
                    player.stuckTimer = 40;
                    spawnFloatingText(player.x, player.y, "STUCK!", "#8b4513");
                }

                let tile = map[ny][nx];

                if (tile === 3) {
                    map[ny][nx] = 0;
                    keys++;
                    playSound('coin');
                    updateUI();

                    let keysLeft = totalKeys - keys;
                    let popupMsg = (keysLeft <= 0) ? "PINK FREED!" : keysLeft + " Keys";
                    spawnFloatingText(player.x, player.y, popupMsg, "#ffff00");
                    soloRunScore += (!isMultiplayer && soloMode === 'hardcore') ? 50 : 25;
                    if (!isMultiplayer && soloMode === 'time_attack') {
                        soloTimeFrames += 180;
                        spawnFloatingText(player.x, player.y - 0.5, "+3s!", "#38bdf8");
                    }
                    triggerKeyCollectEffect(nx, ny, keysLeft);

                    if (keysLeft <= 0) {
                        doorUnlockTimer = 45;
                        playSound('door');
                        if (pinkLady.active && !pinkLady.dead) {
                            pinkLady.freed = true;
                            playSound('pink_freed');
                            spawnFloatingText(pinkLady.x, pinkLady.y, "I'LL HELP!", "pink");
                            createParticles(pinkLady.x * TILE + TILE / 2, pinkLady.y * TILE + TILE / 2, "pink", 30, 'explosion');
                            const gifted = { ...PASSIVE_TYPES[Math.floor(Math.random() * PASSIVE_TYPES.length)] };
                            addPassiveSlot(gifted, false);
                            spawnFloatingText(player.x, player.y, `🎁 P1 +${gifted.icon} (${passiveSlots.length}/2)`, "#ff69b4");
                            if (isMultiplayer && multiplayerMode === 'coop' && player2.alive) {
                                const gifted2 = { ...PASSIVE_TYPES[Math.floor(Math.random() * PASSIVE_TYPES.length)] };
                                addPassiveSlot(gifted2, true);
                                spawnFloatingText(player2.x, player2.y, `🎁 P2 +${gifted2.icon} (${passiveSlots2.length}/2)`, "#ffd700");
                            }
                            playSound('powerup');
                        }
                        for (let y = 0; y < ROWS; y++) {
                            for (let x = 0; x < COLS; x++) {
                                if (map[y][x] === 5) {
                                    createParticles(x * TILE + TILE / 2, y * TILE + TILE / 2, '#ffd700', 30, 'sparkle');
                                }
                            }
                        }
                    }
                }
                else if (tile === 5) {
                    if (keys >= totalKeys) {
                        gameState = 'TRANSITION';
                        transitionTimer = 0;
                        playSound('step');
                        enemies.forEach(e => {
                            createParticles(e.x * TILE + TILE / 2, e.y * TILE + TILE / 2, '#ff0000', 30, 'explosion');
                            createParticles(e.x * TILE + TILE / 2, e.y * TILE + TILE / 2, '#000000', 10, 'explosion');
                        });
                        enemies = [];
                        player.visualX = nx;
                        player.visualY = ny;
                        player.isMoving = false;
                        return;
                    } else {
                        playSound('locked');
                        playSound('step');
                    }
                }
                else if (tile === 6) {
                    map[ny][nx] = 0;
                    let pickedSkill = null;
                    if (isSoloModeActive() && window.SoloUpgrade) {
                        const su = window.SoloUpgrade.getState();
                        if (su.customSkill && su.customSkill !== 'random' && Math.random() < 0.5) {
                            pickedSkill = PASSIVE_TYPES.find(p => p.effect === su.customSkill) || null;
                        }
                        window.SoloUpgrade.addXp(20);
                    }
                    if (!pickedSkill) {
                        pickedSkill = { ...PASSIVE_TYPES[Math.floor(Math.random() * PASSIVE_TYPES.length)] };
                    } else {
                        pickedSkill = { ...pickedSkill };
                    }
                    addPassiveSlot(pickedSkill, false);
                    const maxSlots = getMaxPassiveSlots(false);
                    spawnFloatingText(player.x, player.y, `+CARD ${pickedSkill.name} (${passiveSlots.length}/${maxSlots})`, "#00f3ff");
                    if (typeof window.triggerVfxEffect === 'function') {
                        window.triggerVfxEffect('skill', nx, ny, pickedSkill.color || '#00f3ff');
                    }
                    playSound('powerup');
                }
                else if (tile === 10) {
                    map[ny][nx] = 0;
                    spikes = []; saws = []; fires = []; lasers = []; turrets = []; enemyBullets = [];
                    spawnFloatingText(player.x, player.y, "CLEARED!", "#ffffff");
                    playSound('eraser');
                }
                else if (tile === 11) {
                    map[ny][nx] = 0;
                    rampageTimer = 600;
                    spawnFloatingText(player.x, player.y, "RAMPAGE!", "#ff0000");
                    playSound('powerup');
                }
                else if (tile === 12) {
                    map[ny][nx] = 0;
                    ammo = 5;
                    spawnFloatingText(player.x, player.y, "+GUN", "#00ffff");
                    updateUI();
                    playSound('powerup');
                }
                else if (tile === 13) {
                    map[ny][nx] = 0;
                    orbCounterTimer = 420;
                    spawnFloatingText(player.x, player.y, "⚡ COUNTER AKTIF! SERANG ENEMY!", "#e879f9");
                    createSkillAnimation(player.x, player.y, '#e879f9', 'starburst', { maxRadius: TILE * 3.0, life: 28, rays: 10 });
                    createParticles(player.x * TILE + TILE / 2, player.y * TILE + TILE / 2, '#ffd700', 22, 'spark');
                    playSound('powerup');
                }
                else if (tile === 14) {
                    map[ny][nx] = 0;
                    callPixelJetSupport(nx, ny);
                    spawnFloatingText(player.x, player.y, "JET SUPPORT! BOM DIJATUHKAN!", "#38bdf8");
                }
                else if (tile === 15) {
                    map[ny][nx] = 0;
                    callPixelHeliSupport(nx, ny);
                    spawnFloatingText(player.x, player.y, "HELIKOPTER! BALA BANTUAN!", "#84cc16");
                }

                checkTrapHit();

                enemies.forEach((e, idx) => {
                    if (e.x === player.x && e.y === player.y) {
                        if (!isMultiplayer && soloMode === 'solo_swap' && soloSwapIsEnemy) {
                            enemies.splice(idx, 1);
                            soloRunScore += 50;
                            createParticles(e.x * TILE + TILE / 2, e.y * TILE + TILE / 2, '#ff3b5c', 22, 'explosion');
                            spawnFloatingText(e.x, e.y, 'HUNTED +50!', '#ff3b5c');
                            playSound('die');
                        } else if (activeEffectType !== 'shield' && !isP1Hunter) {
                            gameOver('enemy');
                        }
                    }
                });
            }
            if (activeEffectType === 'dash') { activeEffectTimer = 0; activeEffectType = null; activeEffectIcon = ''; }
        }

        function checkTrapHit() {
            if (activeEffectType === 'shield') return;

            if (rampageTimer > 0) {
                enemies.forEach((e, i) => {
                    let hit = false;
                    spikes.forEach(s => { if (s.x === e.x && s.y === e.y && spikeState) hit = true; });
                    fires.forEach(f => { if (f.x === e.x && f.y === e.y && f.state) hit = true; });
                    lasers.forEach(l => { if (l.x === e.x && l.y === e.y && l.active) hit = true; });
                    if (hit) {
                        enemies.splice(i, 1);
                        createParticles(e.x * TILE + TILE / 2, e.y * TILE + TILE / 2, "red", 20);
                        playSound('die');
                    }
                });
                return;
            }

            const p1IsHunter = (isMultiplayer && multiplayerMode === 'vs' && enemyRolePlayer === 1) || (!isMultiplayer && soloMode === 'solo_swap' && soloSwapIsEnemy);
            const p2IsHunter = (isMultiplayer && multiplayerMode === 'vs' && enemyRolePlayer === 2);

            if (spikeState) {
                spikes.forEach(s => {
                    if (!p1IsHunter && s.x === player.x && s.y === player.y) gameOver('trap');
                    if (!p2IsHunter && isMultiplayer && player2.alive && s.x === player2.x && s.y === player2.y) p2Eliminate('trap');
                });
            }
            fires.forEach(f => {
                if (!p1IsHunter && f.x === player.x && f.y === player.y && f.state) gameOver('trap');
                if (!p2IsHunter && isMultiplayer && player2.alive && f.x === player2.x && f.y === player2.y && f.state) p2Eliminate('trap');
            });
            lasers.forEach(l => {
                if (l.active) {
                    if (!p1IsHunter && l.x === player.x && l.y === player.y) gameOver('trap');
                    if (!p2IsHunter && isMultiplayer && player2.alive && l.x === player2.x && l.y === player2.y) p2Eliminate('trap');
                }
            });
        }

        function triggerDeathEffect(tx, ty, color = '#ff0000', cause = 'enemy', isP2 = false) {
            if (coopRouter && coopRouter.active && coopRouter.role === 'host') {
                coopRouter.localFxSeq = (coopRouter.localFxSeq || 0) + 1;
                coopRouter.fxEvents.push({ seq: coopRouter.localFxSeq, kind: 'deathFx', x: tx, y: ty, color, cause, isP2 });
                if (coopRouter.fxEvents.length > 10) coopRouter.fxEvents.shift();
            }
            const px = tx * TILE + TILE / 2;
            const py = ty * TILE + TILE / 2;
            if (cause === 'trap') {
                createParticles(px, py, '#94a3b8', 28, 'debris');
                createParticles(px, py, color, 18, 'spark');
            } else {
                createParticles(px, py, color, 35, 'explosion');
                createParticles(px, py, '#ffffff', 12, 'spark');
            }
            createSkillAnimation(tx, ty, color, 'ring', { maxRadius: TILE * 2.4, life: 24, lineWidth: 3 });
            addLightFlash(px, py, TILE * 4.2, color, 'rgba(0,0,0,0)', 26);
            triggerScreenShake(5, 12);
            if (typeof window.triggerVfxEffect === 'function') {
                window.triggerVfxEffect('death', tx, ty, color || '#ff0000');
            }
        }

        function p2Eliminate(cause) {
            if (coopRouter.active && coopRouter.role === 'guest') return;
            if (!isMultiplayer || !player2.alive) return;
            if (multiplayerMode === 'vs' && enemyRolePlayer === 2 && cause !== 'enemy') return;
            if (activeEffectType === 'shield' || rampageTimer > 0) return;
            player2.alive = false;
            player2.alpha = 0;
            playSound('die');
            triggerDeathEffect(player2.x, player2.y, '#ffd700', cause, true);
            spawnFloatingText(player2.x, player2.y, multiplayerMode === 'vs' ? 'P1 HUNTER WIN!' : 'P2 ELIMINATED!', '#ffd700');

            if (multiplayerMode === 'vs' || !player.alive || player.alpha <= 0 || gameState === 'SPECTATOR') {
                gameOver(cause);
            } else if (coopRouter.active && coopRouter.role === 'host') {
                syncCoopRouterHost(true);
            }
        }

        function activatePassive2(slotIndex = 0, fromRemote = false) {
            if (coopRouter.active && coopRouter.connectionLost) return false;
            if (coopRouter.active && coopRouter.role === 'guest') {
                if (!isGameRunning || isPaused || !player2.alive) return false;
                syncCoopRouterGuest(true, slotIndex, true, 'passive');
                return true;
            }
            if (coopRouter.active && coopRouter.role === 'host' && !fromRemote) return false;
            if (!isMultiplayer || !player2.alive || (gameState !== 'PLAYING' && gameState !== 'CARD_ANIMATION')) return false;
            if (multiplayerMode === 'vs' && enemyRolePlayer === 2) {
                activateHunterSkill(player2);
                return true;
            }
            let usedAbility = null;
            if (passiveSlots2.length > 0) {
                const idx = (slotIndex >= 0 && slotIndex < passiveSlots2.length) ? slotIndex : 0;
                usedAbility = { ...passiveSlots2.splice(idx, 1)[0] };
                passiveAbility2 = passiveSlots2[0] || null;
            } else if (passiveAbility2) {
                usedAbility = { ...passiveAbility2 };
                passiveAbility2 = null;
            }
            if (!usedAbility) return false;
            updatePassiveIndicator();

            triggerCardAnimation('Player 2', usedAbility.effect, () => {
                executeSkillAbility(player2, usedAbility);
                if (coopRouter.active && coopRouter.role === 'host') syncCoopRouterHost(true);
            });
            if (coopRouter.active && coopRouter.role === 'host') syncCoopRouterHost(true);
            return true;
        }

        function input2(dir, fromRemote = false) {
            if (coopRouter.active && coopRouter.connectionLost) return;
            if (coopRouter.active && coopRouter.role === 'guest') {
                return coopGuestSendMove(dir);
            }
            if (coopRouter.active && coopRouter.role === 'host' && !fromRemote) return;
            if (!isMultiplayer || !player2.alive) return;
            if (!isGameRunning || isPaused || gameState !== 'PLAYING') return;
            if ((!fromRemote && player2.isMoving && (Math.abs(player2.x - player2.visualX) > 0.22 || Math.abs(player2.y - player2.visualY) > 0.22)) || player2.stuckTimer > 0) return;

            const isP2Hunter = (multiplayerMode === 'vs' && enemyRolePlayer === 2);

            if (dir === 'up') facingDir2 = { x: 0, y: -1 };
            if (dir === 'down') facingDir2 = { x: 0, y: 1 };
            if (dir === 'left') facingDir2 = { x: -1, y: 0 };
            if (dir === 'right') facingDir2 = { x: 1, y: 0 };

            let moves = 1;
            if (isP2Hunter && hunterSkillTimer > 0 && hunterSkillType === 'speed') moves = 2;
            else {
                if (activeEffectType === 'speed' && activeEffectTimer > 0) moves = 2;
                if (activeEffectType === 'dash') moves = 2;
            }
            if (map[player2.y] && map[player2.y][player2.x] === 8) moves++;

            for (let i = 0; i < moves; i++) {
                let dx = 0, dy = 0;
                if (dir === 'up') dy = -1; if (dir === 'down') dy = 1;
                if (dir === 'left') dx = -1; if (dir === 'right') dx = 1;

                let nx = player2.x + dx; let ny = player2.y + dy;
                if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
                let isPhantom = (activeEffectType === 'phantom' && activeEffectTimer > 0) || (isP2Hunter && hunterSkillTimer > 0 && hunterSkillType === 'ghost');
                if (!isPhantom && map[ny][nx] === 1) continue;
                if (allyVehicles.some(v => v.x === nx && v.y === ny)) continue;

                if (map[player2.y][player2.x] === 7) {
                    map[player2.y][player2.x] = 0;
                    createParticles(player2.x * TILE + TILE / 2, player2.y * TILE + TILE / 2, "#531", 10, 'debris');
                    spikes.push({ x: player2.x, y: player2.y });
                }

                player2.x = nx; player2.y = ny;
                player2.isMoving = true;
                playSound('step');
                createParticles(player2.x * TILE + TILE / 2, player2.y * TILE + TILE, isP2Hunter ? "#ff3b5c" : "#ffd700", 4, 'step');

                if (isP2Hunter) {
                    continue;
                }

                if (map[ny][nx] === 9) {
                    player2.stuckTimer = 40;
                    spawnFloatingText(player2.x, player2.y, "STUCK!", "#8b4513");
                }

                let tile = map[ny][nx];
                if (tile === 3) {
                    map[ny][nx] = 0;
                    keys++;
                    playSound('coin');
                    updateUI();
                    let keysLeft = totalKeys - keys;
                    let popupMsg = (keysLeft <= 0) ? "PINK FREED!" : keysLeft + " Keys";
                    spawnFloatingText(player2.x, player2.y, popupMsg, "#ffd700");
                    triggerKeyCollectEffect(nx, ny, keysLeft);
                    if (keysLeft <= 0) {
                        doorUnlockTimer = 45;
                        playSound('door');
                        if (pinkLady.active && !pinkLady.dead) {
                            pinkLady.freed = true;
                            playSound('pink_freed');
                            spawnFloatingText(pinkLady.x, pinkLady.y, "I'LL HELP!", "pink");
                            createParticles(pinkLady.x * TILE + TILE / 2, pinkLady.y * TILE / 2, "pink", 30, 'explosion');
                            const gifted1 = { ...PASSIVE_TYPES[Math.floor(Math.random() * PASSIVE_TYPES.length)] };
                            addPassiveSlot(gifted1, false);
                            spawnFloatingText(player.x, player.y, `🎁 P1 +${gifted1.icon} (${passiveSlots.length}/2)`, "#00f3ff");
                            const gifted2 = { ...PASSIVE_TYPES[Math.floor(Math.random() * PASSIVE_TYPES.length)] };
                            addPassiveSlot(gifted2, true);
                            spawnFloatingText(player2.x, player2.y, `🎁 P2 +${gifted2.icon} (${passiveSlots2.length}/2)`, "#ff69b4");
                            playSound('powerup');
                        }
                    }
                } else if (tile === 5) {
                    if (keys >= totalKeys) {
                        gameState = 'TRANSITION';
                        transitionTimer = 0;
                        playSound('step');
                        enemies.forEach(e => {
                            createParticles(e.x * TILE + TILE / 2, e.y * TILE + TILE / 2, '#ff0000', 30, 'explosion');
                        });
                        enemies = [];
                        player2.visualX = nx;
                        player2.visualY = ny;
                        player2.isMoving = false;
                        return;
                    } else {
                        playSound('locked');
                        playSound('step');
                    }
                } else if (tile === 6) {
                    map[ny][nx] = 0;
                    const pickedSkill2 = { ...PASSIVE_TYPES[Math.floor(Math.random() * PASSIVE_TYPES.length)] };
                    addPassiveSlot(pickedSkill2, true);
                    spawnFloatingText(player2.x, player2.y, `+CARD ${pickedSkill2.icon} (${passiveSlots2.length}/2)`, "#ffd700");
                    playSound('powerup');
                } else if (tile === 10) {
                    map[ny][nx] = 0;
                    spikes = []; saws = []; fires = []; lasers = []; turrets = []; enemyBullets = []; shockTiles = []; plasmaOrbs = [];
                    spawnFloatingText(player2.x, player2.y, "CLEARED!", "#ffffff");
                    playSound('eraser');
                } else if (tile === 11) {
                    map[ny][nx] = 0;
                    rampageTimer = 600;
                    spawnFloatingText(player2.x, player2.y, "RAMPAGE!", "#ff0000");
                    playSound('powerup');
                } else if (tile === 12) {
                    map[ny][nx] = 0;
                    ammo2 += 5;
                    spawnFloatingText(player2.x, player2.y, "P2 +GUN", "#ffd700");
                    updateUI();
                    playSound('powerup');
                } else if (tile === 13) {
                    map[ny][nx] = 0;
                    orbCounterTimer = 420;
                    spawnFloatingText(player2.x, player2.y, "⚡ COUNTER AKTIF! SERANG ENEMY!", "#e879f9");
                    createSkillAnimation(player2.x, player2.y, '#e879f9', 'starburst', { maxRadius: TILE * 3.0, life: 28, rays: 10 });
                    createParticles(player2.x * TILE + TILE / 2, player2.y * TILE + TILE / 2, '#ffd700', 22, 'spark');
                    playSound('powerup');
                } else if (tile === 14) {
                    map[ny][nx] = 0;
                    callPixelJetSupport(nx, ny);
                    spawnFloatingText(player2.x, player2.y, "P2 JET SUPPORT!", "#38bdf8");
                } else if (tile === 15) {
                    map[ny][nx] = 0;
                    callPixelHeliSupport(nx, ny);
                    spawnFloatingText(player2.x, player2.y, "P2 HELIKOPTER!", "#84cc16");
                }

                checkTrapHit();
                enemies.forEach(e => {
                    if (e.x === player2.x && e.y === player2.y && activeEffectType !== 'shield' && rampageTimer <= 0) {
                        p2Eliminate('enemy');
                    }
                });
            }
            if (coopRouter.active && coopRouter.role === 'guest') {
                syncCoopRouterGuest(false);
            }
        }

        function moveEnemies() {
            if (activeEffectType === 'freeze' && activeEffectTimer > 0) return;
            if (activeEffectType === 'timestop' && activeEffectTimer > 0) return;
            if (activeEffectType === 'phantom' && activeEffectTimer > 0) return;

            enemies.forEach(e => {
                let dx = 0, dy = 0;
                let target = (player.alive !== false && player.alpha > 0) ? player : (isMultiplayer && player2.alive ? player2 : player);
                if (isMultiplayer && player2.alive) {
                    const d1 = (player.alive !== false && player.alpha > 0) ? (Math.abs(player.x - e.x) + Math.abs(player.y - e.y)) : 9999;
                    const d2 = Math.abs(player2.x - e.x) + Math.abs(player2.y - e.y);
                    target = (d2 < d1) ? player2 : player;
                }

                if (decoys.length > 0) {
                    let minD = 999;
                    decoys.forEach(d => {
                        let dist = Math.abs(d.x - e.x) + Math.abs(d.y - e.y);
                        if (dist < minD) { minD = dist; target = d; }
                    });
                    if (player.alive !== false && Math.abs(player.x - e.x) + Math.abs(player.y - e.y) < minD) target = player;
                }

                if (target.x > e.x) dx = 1; else if (target.x < e.x) dx = -1;
                if (target.y > e.y) dy = 1; else if (target.y < e.y) dy = -1;

                if (activeEffectType === 'confuse' && activeEffectTimer > 0) {
                    dx = -dx; dy = -dy;
                }
                if (activeEffectType === 'fireball' && activeEffectTimer > 0) { dx = -dx; dy = -dy; }

                let moves = 1;
                let isGhost = false;
                let isBreaker = false;
                let isBlink = false;

                if (e.skillActive) {
                    if (e.skillType === 'speed') moves = 2;
                    if (e.skillType === 'ghost') isGhost = true;
                    if (e.skillType === 'breaker') isBreaker = true;
                    if (e.skillType === 'blink') isBlink = true;
                }

                if (isBlink && Math.random() < 0.3) {
                    let bx = player.x + (Math.random() > 0.5 ? 1 : -1);
                    let by = player.y + (Math.random() > 0.5 ? 1 : -1);
                    if (bx > 0 && bx < COLS - 1 && by > 0 && by < ROWS - 1 && map[by][bx] === 0) {
                        createParticles(e.x * TILE + TILE / 2, e.y * TILE + TILE / 2, "purple", 10, 'sparkle');

                        e.x = bx; e.y = by;

                        createFootprint(e.x, e.y);
                        return;
                    }
                }

                for (let m = 0; m < moves; m++) {
                    let moveX = Math.abs(target.x - e.x) > Math.abs(target.y - e.y);
                    let nx = e.x, ny = e.y;

                    const canMoveTo = (tx, ty) => {
                        if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return false;

                        if (isBreaker && map[ty][tx] === 1) {
                            map[ty][tx] = 0;
                            createParticles(tx * TILE + TILE / 2, ty * TILE + TILE / 2, "#553311", 5, 'debris');
                            playSound('step');
                            return true;
                        }

                        if (!isGhost && (map[ty][tx] === 1 || map[ty][tx] === 5)) return false;
                        return true;
                    };

                    if (m > 0) {
                        if (target.x > e.x) dx = 1; else if (target.x < e.x) dx = -1; else dx = 0;
                        if (target.y > e.y) dy = 1; else if (target.y < e.y) dy = -1; else dy = 0;
                        if (activeEffectType === 'confuse' && activeEffectTimer > 0) { dx = -dx; dy = -dy; }
                        moveX = Math.abs(target.x - e.x) > Math.abs(target.y - e.y);
                    }

                    if (moveX && dx !== 0) {
                        if (canMoveTo(e.x + dx, e.y)) nx += dx;
                        else if (dy !== 0 && canMoveTo(e.x, e.y + dy)) ny += dy;
                    }
                    else if (dy !== 0) {
                        if (canMoveTo(e.x, e.y + dy)) ny += dy;
                        else if (dx !== 0 && canMoveTo(e.x + dx, e.y)) nx += dx;
                    }
                    let oldX = e.x;
                    let oldY = e.y;
                    e.x = nx; e.y = ny;
                    if (e.x !== oldX || e.y !== oldY) {
                        createFootprint(oldX, oldY);
                        createParticles(
                            e.x * TILE + TILE / 2,
                            e.y * TILE + TILE,
                            "#d46a6a",
                            4,
                            'step'
                        );
                    }
                    if (e.x === player.x && e.y === player.y && player.alive !== false) {
                        if (!(isMultiplayer && multiplayerMode === 'vs' && enemyRolePlayer === 1) && activeEffectType !== 'shield' && rampageTimer <= 0) gameOver('enemy');
                    }
                    if (isMultiplayer && player2.alive && e.x === player2.x && e.y === player2.y) {
                        if (!(multiplayerMode === 'vs' && enemyRolePlayer === 2) && activeEffectType !== 'shield' && rampageTimer <= 0) p2Eliminate('enemy');
                    }
                    if (pinkLady.active && !pinkLady.dead && e.x === pinkLady.x && e.y === pinkLady.y) {
                        if (activeEffectType !== 'shield') killPinkLady('enemy');
                    }

                    for (let i = 0; i < decoys.length; i++) {
                        if (e.x === decoys[i].x && e.y === decoys[i].y) {
                            decoys.splice(i, 1); break;
                        }
                    }
                }
            });
        }

        function levelUp() {
            isGameRunning = false; playSound('win');
            playSound('levelup');
            soloRunScore += (!isMultiplayer && soloMode === 'hardcore') ? 200 : 100;
            if (typeof window.submitLeaderboardScore === 'function') {
                window.submitLeaderboardScore(soloRunScore, level, soloMode);
            }
            level++;
            if (isSoloModeActive() && window.SoloUpgrade) {
                window.SoloUpgrade.addXp(50);
            }
            if (!isMultiplayer && soloMode === 'time_attack') {
                soloTimeFrames += 900; // +15 detik tiap naik level
            }
            if (typeof window.triggerVfxEffect === 'function') {
                window.triggerVfxEffect('levelup', Math.floor(COLS / 2), Math.floor(ROWS / 2), '#ffd700');
            }
            activeEffectType = null; activeEffectTimer = 0; activeEffectIcon = '';
            skillAnimations = [];
            decoys = [];
            floatingTexts = [];
            setTimeout(() => {
                if (window.saveUserProgress) window.saveUserProgress(level, passiveAbility, 0);
                startLevel(false);
            }, 500);
        }

        function gameOver(cause) {
            if (coopRouter.active && coopRouter.role === 'guest') return;
            if (activeEffectType === 'shield' || soloSpawnShieldTimer > 0) return;
            if (rampageTimer > 0) return;
            if (gameState === 'DYING' || gameState === 'GAMEOVER' || gameState === 'SPECTATOR') return;
            if (isMultiplayer && multiplayerMode === 'vs' && enemyRolePlayer === 1 && cause !== 'enemy') return;
            if (!isMultiplayer && soloMode === 'solo_swap' && soloSwapIsEnemy) return;

            if (isMultiplayer && multiplayerMode === 'coop' && player2.alive && player.alive !== false) {
                player.alive = false;
                player.alpha = 0;
                playSound('die');
                triggerDeathEffect(player.x, player.y, '#00c3ff', cause, false);
                spawnFloatingText(player.x, player.y, 'P1 ELIMINATED!', '#00c3ff');
                if (coopRouter.active && coopRouter.role === 'host') syncCoopRouterHost(true);
                return;
            }

            if (keys >= totalKeys && pinkLady.active && !pinkLady.dead && pinkLady.freed) {
                gameState = 'SPECTATOR';
                playSound('die');
                triggerDeathEffect(player.x, player.y, '#ff0000', cause, false);
                player.alpha = 0;

                spawnFloatingText(player.x, player.y, "GO PINK!", "pink");
                if (coopRouter.active && coopRouter.role === 'host') syncCoopRouterHost(true);
                return;
            }

            gameState = 'DYING';
            playSound('die');
            setTimeout(() => playSound('gameover'), 350);
            triggerDeathEffect(player.x, player.y, '#ff0000', cause, false);
            if (coopRouter.active && coopRouter.role === 'host') syncCoopRouterHost(true);

            setTimeout(() => {
                isGameRunning = false;
                gameState = 'GAMEOVER';
                document.getElementById('msgScreen').classList.remove('hidden');
                document.getElementById('finalScore').innerText = (cause === 'time' ? "Time's Up at Level " : "Died at Level ") + level + (soloRunScore > 0 ? ` (${soloRunScore} PTS)` : '');
                if (typeof window.submitLeaderboardScore === 'function' && soloRunScore > 0) {
                    window.submitLeaderboardScore(soloRunScore, level, soloMode);
                }
                updateGameOverTryAgainUI();
                if (coopRouter.active && coopRouter.role === 'host') syncCoopRouterHost(true);
            }, 1000);
        }

        let lastTapTime = 0;
        window.addEventListener('keydown', (e) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
                e.preventDefault(); input(e.key.replace('Arrow', '').toLowerCase());
            } else if (e.key === 'w' || e.key === 'W') {
                if (isMultiplayer) { e.preventDefault(); input2('up'); }
            } else if (e.key === 's' || e.key === 'S') {
                if (isMultiplayer) { e.preventDefault(); input2('down'); }
            } else if (e.key === 'a' || e.key === 'A') {
                if (isMultiplayer) { e.preventDefault(); input2('left'); }
            } else if (e.key === 'd' || e.key === 'D') {
                if (isMultiplayer) { e.preventDefault(); input2('right'); }
            } else if (e.key === 'Tab') {
                if (isMultiplayer) {
                    e.preventDefault();
                    if (coopRouter.active && coopRouter.role === 'guest') { if (!coopRouter.connectionLost) syncCoopRouterGuest(true); }
                    else if (!coopRouter.active) triggerP2Action();
                }
            } else if (e.key === 'q' || e.key === 'Q') {
                if (isMultiplayer) {
                    e.preventDefault();
                    if (coopRouter.active && coopRouter.role === 'guest') { if (!coopRouter.connectionLost) syncCoopRouterGuest(true); }
                    else if (!coopRouter.active) triggerP2Action();
                }
            } else if (e.key === 'Shift') {
                triggerMobileAction();
            } else if (e.key === 'l' || e.key === 'L') {
                toggleLanguage();
            } else if (e.key === ' ' || e.key === 'Enter') {
                const currentTime = new Date().getTime();
                if (currentTime - lastTapTime < 300) {
                    triggerMobileAction();
                }
                lastTapTime = currentTime;
            }
        });
        function createMobileGunButton() {
            const actionContainer = document.querySelector("#controls .action-container");
            if (!actionContainer || document.getElementById("mobileGunBtn")) return;
            const btn = document.createElement("div");
            btn.id = "mobileGunBtn";
            btn.className = "btn-passive-action";

            btn.innerHTML = `<img src="img/icons/gun.png" alt="Gun" style="width:30px;height:30px;image-rendering:pixelated;pointer-events:none;">`;
            const handleAction = (e) => {
                if (e.cancelable) e.preventDefault();
                if (typeof triggerMobileAction === "function") triggerMobileAction();
            };

            btn.addEventListener("touchstart", handleAction, { passive: false });
            btn.addEventListener("mousedown", handleAction);
            actionContainer.prepend(btn);
        }

        createMobileGunButton();

        // ============================================================================
        // 2D REAL-TIME RAY TRACING & LIGHT REFLECTION ENGINE
        // ============================================================================
        window.rayTracingEnabled = true;
        window.toggleRayTracing = function () {
            window.rayTracingEnabled = !window.rayTracingEnabled;
            return window.rayTracingEnabled;
        };

        const _lightCanvas = document.createElement('canvas');
        const _lightCtx = _lightCanvas.getContext('2d');

        function isWallTileForRay(gx, gy) {
            if (gx < 0 || gy < 0 || gx >= COLS || gy >= ROWS) return true;
            return map[gy] && map[gy][gx] === 1;
        }

        // Amanatides-Woo 2D Grid DDA Raycaster: returns exact hit point + surface normal
        function castRay2D(ox, oy, angle, maxDist) {
            const dx = Math.cos(angle);
            const dy = Math.sin(angle);

            let gx = Math.floor(ox / TILE);
            let gy = Math.floor(oy / TILE);

            const stepX = dx >= 0 ? 1 : -1;
            const stepY = dy >= 0 ? 1 : -1;

            const tDeltaX = dx === 0 ? 1e9 : Math.abs(TILE / dx);
            const tDeltaY = dy === 0 ? 1e9 : Math.abs(TILE / dy);

            let tMaxX = dx === 0 ? 1e9 : ((stepX > 0 ? (gx + 1) * TILE - ox : ox - gx * TILE) / Math.abs(dx));
            let tMaxY = dy === 0 ? 1e9 : ((stepY > 0 ? (gy + 1) * TILE - oy : oy - gy * TILE) / Math.abs(dy));

            let dist = 0;
            let nx = 0;
            let ny = 0;
            let hitWall = false;

            for (let i = 0; i < 32; i++) {
                if (tMaxX < tMaxY) {
                    dist = tMaxX;
                    tMaxX += tDeltaX;
                    gx += stepX;
                    nx = -stepX;
                    ny = 0;
                } else {
                    dist = tMaxY;
                    tMaxY += tDeltaY;
                    gy += stepY;
                    nx = 0;
                    ny = -stepY;
                }

                if (dist >= maxDist) {
                    dist = maxDist;
                    break;
                }

                if (isWallTileForRay(gx, gy)) {
                    hitWall = true;
                    break;
                }
            }

            return {
                x: ox + dx * dist,
                y: oy + dy * dist,
                dx,
                dy,
                dist,
                hitWall,
                gx,
                gy,
                nx,
                ny
            };
        }

        function drawAdditiveLight(targetCtx, x, y, radius, colorInner, colorMid) {
            const grad = targetCtx.createRadialGradient(x, y, 1, x, y, radius);
            grad.addColorStop(0, colorInner);
            grad.addColorStop(0.45, colorMid);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            targetCtx.fillStyle = grad;
            targetCtx.beginPath();
            targetCtx.arc(x, y, radius, 0, Math.PI * 2);
            targetCtx.fill();
        }

        function drawFloorSpecularReflection(x, y, radiusX, radiusY, color) {
            const grad = ctx.createRadialGradient(x, y, 1, x, y, Math.max(radiusX, radiusY));
            grad.addColorStop(0, color);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(1, radiusY / Math.max(1, radiusX));
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, radiusX, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        function renderRayTracingLighting() {
            if (!window.rayTracingEnabled || !map || !map.length) return;

            if (_lightCanvas.width !== canvas.width || _lightCanvas.height !== canvas.height) {
                _lightCanvas.width = canvas.width;
                _lightCanvas.height = canvas.height;
            }

            const px = (player.visualX ?? player.x) * TILE + TILE / 2;
            const py = (player.visualY ?? player.y) * TILE + TILE / 2;
            const flicker = 0.94 + Math.sin(frameCount * 0.17) * 0.04 + Math.cos(frameCount * 0.31) * 0.02;

            // 1. Raycast visibility polygon from Player
            const RAY_COUNT = 96;
            const isPrismActive = (activeEffectType === 'prism' && activeEffectTimer > 0);
            const MAX_RAY_DIST = isPrismActive ? TILE * 13.0 : TILE * 7.2;
            const rayHits = [];
            for (let i = 0; i < RAY_COUNT; i++) {
                const angle = (i / RAY_COUNT) * Math.PI * 2;
                rayHits.push(castRay2D(px, py, angle, MAX_RAY_DIST));
            }

            // 2. Gather dynamic light sources in the dungeon
            const dynamicLights = [];
            fires.forEach(f => {
                if (f.state) {
                    dynamicLights.push({
                        x: f.x * TILE + TILE / 2,
                        y: f.y * TILE + TILE / 2,
                        radius: TILE * 3.0 * flicker,
                        inner: 'rgba(255, 160, 50, 0.32)',
                        mid: 'rgba(255, 70, 0, 0.14)',
                        reflect: 'rgba(255, 120, 30, 0.22)'
                    });
                }
            });

            lasers.forEach(l => {
                dynamicLights.push({
                    x: l.x * TILE + TILE / 2,
                    y: l.y * TILE + TILE / 2,
                    radius: TILE * 2.2,
                    inner: 'rgba(255, 40, 80, 0.28)',
                    mid: 'rgba(255, 0, 50, 0.10)',
                    reflect: 'rgba(255, 40, 80, 0.20)'
                });
            });

            saws.forEach(s => {
                dynamicLights.push({
                    x: s.x * TILE + TILE / 2,
                    y: s.y * TILE + TILE / 2,
                    radius: TILE * 2.1,
                    inner: 'rgba(0, 243, 255, 0.28)',
                    mid: 'rgba(0, 150, 255, 0.10)',
                    reflect: 'rgba(0, 243, 255, 0.22)'
                });
            });

            shockTiles.forEach(st => {
                if (st.active) {
                    dynamicLights.push({
                        x: st.x * TILE + TILE / 2,
                        y: st.y * TILE + TILE / 2,
                        radius: TILE * 2.3,
                        inner: 'rgba(0, 243, 255, 0.34)',
                        mid: 'rgba(56, 189, 248, 0.12)',
                        reflect: 'rgba(0, 243, 255, 0.26)'
                    });
                }
            });

            plasmaOrbs.forEach(p => {
                dynamicLights.push({
                    x: p.x * TILE + TILE / 2,
                    y: p.y * TILE + TILE / 2,
                    radius: TILE * 2.4,
                    inner: 'rgba(232, 121, 249, 0.34)',
                    mid: 'rgba(168, 85, 247, 0.12)',
                    reflect: 'rgba(232, 121, 249, 0.25)'
                });
            });

            for (let y = 0; y < ROWS; y++) {
                for (let x = 0; x < COLS; x++) {
                    const tile = map[y][x];
                    const cx = x * TILE + TILE / 2;
                    const cy = y * TILE + TILE / 2;
                    if (tile === 3) {
                        dynamicLights.push({
                            x: cx, y: cy, radius: TILE * 2.0,
                            inner: 'rgba(255, 225, 90, 0.26)',
                            mid: 'rgba(255, 190, 0, 0.08)',
                            reflect: 'rgba(255, 215, 0, 0.22)'
                        });
                    } else if (tile === 5) {
                        const open = keys >= totalKeys;
                        dynamicLights.push({
                            x: cx, y: cy, radius: TILE * (open ? 2.8 : 1.9),
                            inner: open ? 'rgba(0, 255, 170, 0.30)' : 'rgba(170, 70, 255, 0.22)',
                            mid: open ? 'rgba(0, 220, 255, 0.10)' : 'rgba(130, 40, 255, 0.07)',
                            reflect: open ? 'rgba(0, 255, 170, 0.24)' : 'rgba(170, 70, 255, 0.16)'
                        });
                    } else if (tile === 6 || tile === 10 || tile === 11 || tile === 12) {
                        dynamicLights.push({
                            x: cx, y: cy, radius: TILE * 1.7,
                            inner: 'rgba(0, 235, 255, 0.20)',
                            mid: 'rgba(180, 0, 255, 0.07)',
                            reflect: 'rgba(0, 235, 255, 0.16)'
                        });
                    }
                }
            }

            if (pinkLady.active && !pinkLady.dead) {
                dynamicLights.push({
                    x: (pinkLady.visualX ?? pinkLady.x) * TILE + TILE / 2,
                    y: (pinkLady.visualY ?? pinkLady.y) * TILE + TILE / 2,
                    radius: TILE * 2.4,
                    inner: 'rgba(255, 105, 180, 0.26)',
                    mid: 'rgba(255, 50, 150, 0.09)',
                    reflect: 'rgba(255, 105, 180, 0.22)'
                });
            }

            playerBullets.forEach(b => {
                dynamicLights.push({
                    x: b.x * TILE + TILE / 2,
                    y: b.y * TILE + TILE / 2,
                    radius: TILE * 1.6,
                    inner: b.source === 'pink' ? 'rgba(255, 105, 180, 0.34)' : 'rgba(0, 255, 255, 0.34)',
                    mid: 'rgba(0, 180, 255, 0.10)',
                    reflect: 'rgba(0, 255, 255, 0.20)'
                });
            });

            enemyBullets.forEach(b => {
                dynamicLights.push({
                    x: b.x * TILE + TILE / 2,
                    y: b.y * TILE + TILE / 2,
                    radius: TILE * 1.4,
                    inner: 'rgba(255, 60, 60, 0.30)',
                    mid: 'rgba(255, 0, 0, 0.08)',
                    reflect: 'rgba(255, 50, 50, 0.18)'
                });
            });

            // Temporary flashes from skills & key pickups
            for (let i = _activeLightFlashes.length - 1; i >= 0; i--) {
                const fl = _activeLightFlashes[i];
                const ratio = fl.life / fl.maxLife;
                dynamicLights.push({
                    x: fl.x,
                    y: fl.y,
                    radius: fl.radius * (0.75 + 0.25 * ratio),
                    inner: fl.inner,
                    mid: fl.mid,
                    reflect: fl.inner
                });
                fl.life--;
                if (fl.life <= 0) _activeLightFlashes.splice(i, 1);
            }

            // 3. Build Shadow / Darkness Mask on offscreen canvas
            _lightCtx.globalCompositeOperation = 'source-over';
            _lightCtx.clearRect(0, 0, _lightCanvas.width, _lightCanvas.height);
            _lightCtx.fillStyle = 'rgba(2, 2, 12, 0.56)';
            _lightCtx.fillRect(0, 0, _lightCanvas.width, _lightCanvas.height);

            // Cut out ray-traced visibility polygon around player
            _lightCtx.globalCompositeOperation = 'destination-out';
            _lightCtx.save();
            _lightCtx.beginPath();
            rayHits.forEach((h, idx) => {
                if (idx === 0) _lightCtx.moveTo(h.x, h.y);
                else _lightCtx.lineTo(h.x, h.y);
            });
            _lightCtx.closePath();
            _lightCtx.clip();

            const playerLightGrad = _lightCtx.createRadialGradient(px, py, TILE * 0.4, px, py, MAX_RAY_DIST);
            playerLightGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
            playerLightGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.85)');
            playerLightGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            _lightCtx.fillStyle = playerLightGrad;
            _lightCtx.fillRect(px - MAX_RAY_DIST, py - MAX_RAY_DIST, MAX_RAY_DIST * 2, MAX_RAY_DIST * 2);
            _lightCtx.restore();

            // Cut out secondary light sources
            dynamicLights.forEach(l => {
                const g = _lightCtx.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.radius);
                g.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
                g.addColorStop(0.6, 'rgba(0, 0, 0, 0.45)');
                g.addColorStop(1, 'rgba(0, 0, 0, 0)');
                _lightCtx.fillStyle = g;
                _lightCtx.beginPath();
                _lightCtx.arc(l.x, l.y, l.radius, 0, Math.PI * 2);
                _lightCtx.fill();
            });

            // Composite ray-traced shadow map onto main canvas
            ctx.save();
            ctx.drawImage(_lightCanvas, 0, 0);

            // 4. Additive Realistic Light Bloom + Surface Reflections (Pantulan Cahaya)
            ctx.globalCompositeOperation = 'lighter';

            // Player torch/neon aura clipped to ray-traced polygon
            ctx.save();
            ctx.beginPath();
            rayHits.forEach((h, idx) => {
                if (idx === 0) ctx.moveTo(h.x, h.y);
                else ctx.lineTo(h.x, h.y);
            });
            ctx.closePath();
            ctx.clip();

            drawAdditiveLight(ctx, px, py, TILE * 4.5 * flicker, 'rgba(0, 243, 255, 0.14)', 'rgba(120, 60, 255, 0.05)');

            // 5. Ray-traced Wall Bounce & Specular Rim Reflections
            for (let i = 0; i < rayHits.length; i += 2) {
                const h = rayHits[i];
                if (!h.hitWall) continue;

                const falloff = Math.max(0, 1 - h.dist / MAX_RAY_DIST);
                if (falloff <= 0.08) continue;

                // Specular rim highlight on wall face hit by ray
                ctx.fillStyle = `rgba(0, 243, 255, ${(falloff * 0.22).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(h.x + h.nx * 1.5, h.y + h.ny * 1.5, 2.2, 0, Math.PI * 2);
                ctx.fill();

                // Bounce reflection ray off wall normal onto adjacent floor
                if (i % 6 === 0 && falloff > 0.22) {
                    const dot = h.dx * h.nx + h.dy * h.ny;
                    const rdx = h.dx - 2 * dot * h.nx;
                    const rdy = h.dy - 2 * dot * h.ny;
                    const bounceLen = TILE * 1.15 * falloff;
                    const bx = h.x + rdx * bounceLen;
                    const by = h.y + rdy * bounceLen;

                    const bounceGrad = ctx.createLinearGradient(h.x, h.y, bx, by);
                    bounceGrad.addColorStop(0, `rgba(140, 220, 255, ${(falloff * 0.13).toFixed(3)})`);
                    bounceGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                    ctx.strokeStyle = bounceGrad;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(h.x, h.y);
                    ctx.lineTo(bx, by);
                    ctx.stroke();
                }
            }
            ctx.restore();

            // Dynamic light blooms & glossy floor reflections (extra strong on ice tiles)
            const playerTileX = Math.floor(px / TILE);
            const playerTileY = Math.floor(py / TILE);
            const onIce = map[playerTileY] && map[playerTileY][playerTileX] === 8;
            drawFloorSpecularReflection(px, py + TILE * 0.35, TILE * 0.85, TILE * 0.35, onIce ? 'rgba(120, 245, 255, 0.30)' : 'rgba(0, 220, 255, 0.14)');

            dynamicLights.forEach(l => {
                drawAdditiveLight(ctx, l.x, l.y, l.radius, l.inner, l.mid);
                const gx = Math.floor(l.x / TILE);
                const gy = Math.floor(l.y / TILE);
                const isIceTile = map[gy] && map[gy][gx] === 8;
                const boost = isIceTile ? 1.5 : 1.0;
                drawFloorSpecularReflection(l.x, l.y + TILE * 0.32, TILE * 0.7 * boost, TILE * 0.28 * boost, l.reflect);
            });

            // Subtle red glow around enemies
            enemies.forEach(e => {
                const ex = e.x * TILE + TILE / 2;
                const ey = e.y * TILE + TILE / 2;
                drawAdditiveLight(ctx, ex, ey, TILE * 1.3, 'rgba(255, 30, 60, 0.14)', 'rgba(255, 0, 40, 0.04)');
            });

            // 6. Player Character Light Reflection (Pantulan cahaya pada user saat terkena lampu/sumber cahaya)
            const litPlayers = [];
            if (gameState !== 'DYING' && player.alpha > 0) litPlayers.push({ cx: px, cy: py });
            if (isMultiplayer && player2.alive && player2.alpha > 0) {
                litPlayers.push({
                    cx: (player2.visualX !== undefined ? player2.visualX : player2.x) * TILE + TILE / 2,
                    cy: (player2.visualY !== undefined ? player2.visualY : player2.y) * TILE + TILE / 2
                });
            }

            litPlayers.forEach(lp => {
                const pLeft = lp.cx - TILE / 2;
                const pTop = lp.cy - TILE / 2;

                dynamicLights.forEach(l => {
                    const dx = l.x - lp.cx;
                    const dy = l.y - lp.cy;
                    const dist = Math.hypot(dx, dy);
                    const maxRange = l.radius * 1.15;
                    if (dist < 2 || dist > maxRange) return;

                    // Check line-of-sight from player to light source so walls block lamp reflections
                    const ang = Math.atan2(dy, dx);
                    const los = castRay2D(lp.cx, lp.cy, ang, dist);
                    if (los.hitWall && los.dist < dist - TILE * 0.4) return;

                    const intensity = Math.pow(1 - dist / maxRange, 1.3);
                    if (intensity <= 0.05) return;

                    const nx = dx / dist;
                    const ny = dy / dist;

                    // Directional specular reflection gradient across the player's body facing the light
                    const hitX = lp.cx + nx * (TILE * 0.55);
                    const hitY = lp.cy + ny * (TILE * 0.55);
                    const oppX = lp.cx - nx * (TILE * 0.55);
                    const oppY = lp.cy - ny * (TILE * 0.55);

                    const bodyGrad = ctx.createLinearGradient(hitX, hitY, oppX, oppY);
                    bodyGrad.addColorStop(0, l.reflect || l.inner);
                    bodyGrad.addColorStop(0.55, l.mid || 'rgba(255,255,255,0.06)');
                    bodyGrad.addColorStop(1, 'rgba(0,0,0,0)');

                    ctx.save();
                    ctx.globalAlpha = Math.min(0.85, intensity * 0.9);
                    ctx.fillStyle = bodyGrad;
                    ctx.fillRect(pLeft, pTop, TILE, TILE);

                    // Crisp rim-light edge on the player sprite facing the light source
                    ctx.strokeStyle = l.reflect || l.inner;
                    ctx.lineWidth = 2.2;
                    ctx.beginPath();
                    if (Math.abs(nx) >= Math.abs(ny)) {
                        const edgeX = nx > 0 ? pLeft + TILE - 1 : pLeft + 1;
                        ctx.moveTo(edgeX, pTop + 2);
                        ctx.lineTo(edgeX, pTop + TILE - 2);
                    } else {
                        const edgeY = ny > 0 ? pTop + TILE - 1 : pTop + 1;
                        ctx.moveTo(pLeft + 2, edgeY);
                        ctx.lineTo(pLeft + TILE - 2, edgeY);
                    }
                    ctx.stroke();
                    ctx.restore();
                });
            });

            ctx.restore();
        }




















