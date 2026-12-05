/* ==========================================================================
   meSticker
   A tiny, local-first sticker studio. No build step, no framework, no backend.
   Sections: 01 state · 02 db · 03 assets · 04 render · 05 layers · 06 input
             07 inspector · 08 history · 09 photo · 10 tray · 11 discover
             12 mine · 13 cutout · 14 text · 15 export · 16 settings
             17 dialogs · 18 boot
   ========================================================================== */

(() => {
  "use strict";

  /* ── 01 · state & helpers ─────────────────────────────────────────────── */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const uid = () => "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const prefGet = (k, d) => {
    try {
      const v = localStorage.getItem("mst." + k);
      return v === null ? d : v;
    } catch (_) {
      return d;
    }
  };
  const prefSet = (k, v) => {
    try { localStorage.setItem("mst." + k, v); } catch (_) {}
  };

  const DB_NAME = "mesticker";
  const DB_STORE = "stickers";
  const MAX_PHOTO = 25 * 1024 * 1024;
  const MAX_LAYERS = 40;
  const SHARE_CACHE = "mst-share";
  const SHARE_KEY = "incoming";
  const VERSION = "1.8.4";
  // Feedback has no backend: the Send button hands a prefilled message to the
  // user's mail app. Change this one constant to point somewhere else.
  const FEEDBACK_EMAIL = "maira.workinout@gmail.com";
  const AI_URLS = [
    "https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm",
    "https://esm.sh/@imgly/background-removal@1.7.0"
  ];

  const state = {
    view: "studio",
    photo: null,
    layers: [],
    selectedId: null,
    history: [],
    future: [],
    cw: 0,
    ch: 0,
    viewport: { x: 0, y: 0, w: 0, h: 0 },
    trayCat: "starter",
    discoverFilter: "all",
    search: "",
    userStickers: [],
    likes: {},
    promo: prefGet("promo", "1") !== "0",
    haptics: prefGet("haptics", "1") !== "0",
    pending: null,
    previewItem: null,
    exportBlob: null,
    exportUrl: null,
    installPrompt: null,
    exporting: false,
    editingTextId: null,
    exportCanvas: null,
    exportMax: 0,
    exportAspect: 0,
    account: null,
    controlsHidden: false,
    brush: { on: false, pending: null }
  };

  try { state.likes = JSON.parse(prefGet("likes", "{}")) || {}; } catch (_) { state.likes = {}; }

  const el = {
    stage: $("#stage"),
    canvas: $("#canvas"),
    stageEmpty: $("#stageEmpty"),
    stageBusy: $("#stageBusy"),
    stageHint: $("#stageHint"),
    undoBtn: $("#undoBtn"),
    redoBtn: $("#redoBtn"),
    exportBtn: $("#exportBtn"),
    pickPhotoBtn: $("#pickPhotoBtn"),
    changePhotoBtn: $("#changePhotoBtn"),
    photoMeta: $("#photoMeta"),
    photoInput: $("#photoInput"),
    trayCats: $("#trayCats"),
    stickerTray: $("#stickerTray"),
    inspector: $("#inspector"),
    inspectorEmpty: $("#inspectorEmpty"),
    inspectorBody: $("#inspectorBody"),
    inspectorClose: $("#inspectorClose"),
    selThumb: $("#selThumb"),
    selGlyph: $("#selGlyph"),
    selName: $("#selName"),
    lockNote: $("#lockNote"),
    lockNoteIcon: $("#lockNoteIcon"),
    lockNoteText: $("#lockNoteText"),
    borderRow: $("#borderRow"),
    borderToggle: $("#borderToggle"),
    layersPanel: $("#layersPanel"),
    layerList: $("#layerList"),
    layerCount: $("#layerCount"),
    textControls: $("#textControls"),
    editTextBtn: $("#editTextBtn"),
    textSwatches: $("#textSwatches"),
    sizeRange: $("#sizeRange"),
    sizeOut: $("#sizeOut"),
    rotRange: $("#rotRange"),
    rotOut: $("#rotOut"),
    opRange: $("#opRange"),
    opOut: $("#opOut"),
    dupBtn: $("#dupBtn"),
    flipBtn: $("#flipBtn"),
    frontBtn: $("#frontBtn"),
    backBtn: $("#backBtn"),
    delBtn: $("#delBtn"),
    makeBtns: ["#makeBtn", "#makeBtn2", "#makeBtn3", "#makeBtn4", "#makeBtn5", "#makeBtn6"].map((s) => $(s)),
    accountBtn: $("#accountBtn"),
    accountAvatar: $("#accountAvatar"),
    accountPanel: $("#accountPanel"),
    accountAvatarLg: $("#accountAvatarLg"),
    accountDisplayName: $("#accountDisplayName"),
    accountHandle: $("#accountHandle"),
    accountJoined: $("#accountJoined"),
    accountStickerCount: $("#accountStickerCount"),
    accName: $("#accName"),
    accUsername: $("#accUsername"),
    accBio: $("#accBio"),
    accAvatarBtn: $("#accAvatarBtn"),
    accAvatarInput: $("#accAvatarInput"),
    accSave: $("#accSave"),
    accSignOut: $("#accSignOut"),
    onboardDialog: $("#onboardDialog"),
    onboardAvatar: $("#onboardAvatar"),
    onboardAvatarBtn: $("#onboardAvatarBtn"),
    onboardAvatarInput: $("#onboardAvatarInput"),
    onboardUsername: $("#onboardUsername"),
    onboardName: $("#onboardName"),
    onboardBio: $("#onboardBio"),
    onboardError: $("#onboardError"),
    onboardGateNote: $("#accountGateNote"),
    onboardCreate: $("#onboardCreate"),
    tutorialBtn: $("#tutorialBtn"),
    tutorialDialog: $("#tutorialDialog"),
    tutBody: $("#tutBody"),
    tutShotWrap: $("#tutShotWrap"),
    tutShot: $("#tutShot"),
    tutMark: $("#tutMark"),
    tutCallout: $("#tutCallout"),
    tutArrow: $("#tutArrow"),
    tutStep: $("#tutStep"),
    tutStepTitle: $("#tutStepTitle"),
    tutStepBody: $("#tutStepBody"),
    tutDots: $("#tutDots"),
    tutActions: $("#tutActions"),
    tutBack: $("#tutBack"),
    tutNext: $("#tutNext"),
    shareAppBtn: $("#shareAppBtn"),
    copyLinkBtn: $("#copyLinkBtn"),
    shareUrl: $("#shareUrl"),
    installBtn: $("#installBtn"),
    installBtn2: $("#installBtn2"),
    installState: $("#installState"),
    discoverGrid: $("#discoverGrid"),
    discoverEmpty: $("#discoverEmpty"),
    searchInput: $("#searchInput"),
    discoverFilters: $("#discoverFilters"),
    mineGrid: $("#mineGrid"),
    mineEmpty: $("#mineEmpty"),
    mineStats: $("#mineStats"),
    langGrid: $("#langGrid"),
    promoToggle: $("#promoToggle"),
    hapticsToggle: $("#hapticsToggle"),
    clearMineBtn: $("#clearMineBtn"),
    clearAllBtn: $("#clearAllBtn"),
    storageUsed: $("#storageUsed"),
    stickerCount: $("#stickerCount"),
    appVersion: $("#appVersion"),
    cutoutDialog: $("#cutoutDialog"),
    cutInput: $("#cutInput"),
    cutPickBtn: $("#cutPickBtn"),
    cutChecker: $("#cutChecker"),
    cutPreview: $("#cutPreview"),
    cutCrop: $("#cutCrop"),
    cutCropBox: $("#cutCropBox"),
    cutCropImg: $("#cutCropImg"),
    cutCropFrame: $("#cutCropFrame"),
    cutPlaceholder: $("#cutPlaceholder"),
    cutBusy: $("#cutBusy"),
    cutBusyText: $("#cutBusyText"),
    cutStyles: $("#cutStyles"),
    cutStyleOpts: $("#cutStyleOpts"),
    cutStyleHint: $("#cutStyleHint"),
    cutRatios: $("#cutRatios"),
    cutRatioOpts: $("#cutRatioOpts"),
    cutSliders: $("#cutSliders"),
    brushCustomBtn: $("#brushCustomBtn"),
    brushCustomInput: $("#brushCustomInput"),
    textCustomInput: $("#textCustomInput"),
    brushBtn: $("#brushBtn"),
    stageRail: $("#stageRail"),
    brushBar: $("#brushBar"),
    brushColorBtn: $("#brushColorBtn"),
    brushDot: $("#brushDot"),
    brushClose: $("#brushClose"),
    brushTips: $("#brushTips"),
    brushColors: $("#brushColors"),
    brushSize: $("#brushSize"),
    brushSizeOut: $("#brushSizeOut"),
    brushErase: $("#brushErase"),
    brushClear: $("#brushClear"),
    brushDone: $("#brushDone"),
    tolRange: $("#tolRange"),
    tolOut: $("#tolOut"),
    featherRange: $("#featherRange"),
    featherOut: $("#featherOut"),
    cutNote: $("#cutNote"),
    cutName: $("#cutName"),
    cutFandom: $("#cutFandom"),
    cutCredit: $("#cutCredit"),
    cutTags: $("#cutTags"),
    cutPublish: $("#cutPublish"),
    cutResetBtn: $("#cutResetBtn"),
    cutSaveBtn: $("#cutSaveBtn"),
    exportDialog: $("#exportDialog"),
    exportPreview: $("#exportPreview"),
    exportSize: $("#exportSize"),
    exportStickerCount: $("#exportStickerCount"),
    exportSizes: $("#exportSizes"),
    exportAspects: $("#exportAspects"),
    downloadBtn: $("#downloadBtn"),
    shareBtn: $("#shareBtn"),
    promoCard: $("#promoCard"),
    promoOpt: $("#promoOpt"),
    promoDismiss: $("#promoDismiss"),
    promoCta: $("#promoCta"),
    previewDialog: $("#previewDialog"),
    previewImg: $("#previewImg"),
    previewName: $("#previewName"),
    previewMeta: $("#previewMeta"),
    previewCredit: $("#previewCredit"),
    previewUse: $("#previewUse"),
    confirmDialog: $("#confirmDialog"),
    confirmTitle: $("#confirmTitle"),
    confirmBody: $("#confirmBody"),
    confirmYes: $("#confirmYes"),
    confirmNo: $("#confirmNo"),
    textDialog: $("#textDialog"),
    textContent: $("#textContent"),
    textCount: $("#textCount"),
    fontPicker: $("#fontPicker"),
    colorPicker: $("#colorPicker"),
    textOutline: $("#textOutline"),
    textPreview: $("#textPreview"),
    textSaveBtn: $("#textSaveBtn"),
    textDialogTitle: $("#textDialogTitle"),
    feedbackDialog: $("#feedbackDialog"),
    feedbackBtn: $("#feedbackBtn"),
    feedbackBtn2: $("#feedbackBtn2"),
    feedbackStars: $("#feedbackStars"),
    feedbackRatingOut: $("#feedbackRatingOut"),
    feedbackTypes: $("#feedbackTypes"),
    feedbackMessage: $("#feedbackMessage"),
    feedbackCount: $("#feedbackCount"),
    feedbackContact: $("#feedbackContact"),
    feedbackSend: $("#feedbackSend"),
    feedbackHint: $("#feedbackHint"),
    feedbackTo: $("#feedbackTo"),
    toasts: $("#toasts")
  };

  const ctx = el.canvas.getContext("2d");
  const measureCtx = document.createElement("canvas").getContext("2d");

  /* ── 02 · local database ──────────────────────────────────────────────── */

  let db = null;
  const memoryStickers = [];

  function openDB() {
    return new Promise((resolve) => {
      if (!("indexedDB" in window)) return resolve(null);
      let req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (_) { return resolve(null); }
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(DB_STORE)) {
          const store = d.createObjectStore(DB_STORE, { keyPath: "id" });
          store.createIndex("createdAt", "createdAt");
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    });
  }

  function store(mode) {
    return db.transaction(DB_STORE, mode).objectStore(DB_STORE);
  }

  function dbAll() {
    if (!db) return Promise.resolve(memoryStickers.slice());
    return new Promise((resolve) => {
      const req = store("readonly").getAll();
      req.onsuccess = () => resolve((req.result || []).sort((a, b) => b.createdAt - a.createdAt));
      req.onerror = () => resolve(memoryStickers.slice());
    });
  }

  function dbPut(record) {
    if (!db) {
      const i = memoryStickers.findIndex((s) => s.id === record.id);
      if (i >= 0) memoryStickers[i] = record; else memoryStickers.push(record);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const req = store("readwrite").put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  }

  function dbDel(id) {
    const i = memoryStickers.findIndex((s) => s.id === id);
    if (i >= 0) memoryStickers.splice(i, 1);
    if (!db) return Promise.resolve();
    return new Promise((resolve) => {
      const req = store("readwrite").delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  }

  function dbClear() {
    memoryStickers.length = 0;
    if (!db) return Promise.resolve();
    return new Promise((resolve) => {
      const req = store("readwrite").clear();
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  }

  /* ── 03 · starter art & caches ────────────────────────────────────────── */

  const V = (svg) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

  const ART = {
    note: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="240" viewBox="0 0 200 240">
      <g transform="rotate(-5 100 120)">
        <rect x="25" y="17" width="150" height="206" rx="10" fill="#0b0b0e" stroke="#f7f3ea" stroke-width="7"/>
        <rect x="39" y="31" width="122" height="178" rx="5" fill="#17171d" stroke="#3b3b47" stroke-width="3"/>
        <text x="100" y="104" font-family="Georgia, serif" font-size="22" font-weight="700" letter-spacing="1.5" fill="#f7f3ea" text-anchor="middle">DEATH</text>
        <text x="100" y="131" font-family="Georgia, serif" font-size="22" font-weight="700" letter-spacing="1.5" fill="#f7f3ea" text-anchor="middle">NOTE</text>
        <path d="M66 156h68" stroke="#ff7ab8" stroke-width="4" stroke-linecap="round"/>
        <path d="M66 170h44" stroke="#ffd447" stroke-width="3" stroke-linecap="round"/>
        <circle cx="100" cy="195" r="5" fill="#ff7ab8"/>
      </g>
    </svg>`,
    apple: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
      <path d="M100 57c-9-19-30-23-43-8-15 17-8 51 5 74 9 16 22 30 38 30s29-14 38-30c13-23 20-57 5-74-13-15-34-11-43 8z" fill="#e63946" stroke="#190d10" stroke-width="7" stroke-linejoin="round"/>
      <path d="M100 56c-1-14 3-25 11-31" stroke="#3a2a1a" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M112 31c17-15 36-8 42 5-13 12-32 14-42-5z" fill="#7ee787" stroke="#173a1d" stroke-width="4" stroke-linejoin="round"/>
      <ellipse cx="74" cy="94" rx="11" ry="21" fill="#ff8fa3" opacity=".55" transform="rotate(-20 74 94)"/>
      <path d="M66 139c8 19 22 30 39 32" stroke="#a3202c" stroke-width="5" fill="none" stroke-linecap="round" opacity=".55"/>
    </svg>`,
    eye: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
      <path d="M18 80c31-46 71-66 102-66s71 20 102 66c-31 46-71 66-102 66S49 126 18 80z" fill="#f7f3ea" stroke="#0a0a0c" stroke-width="9"/>
      <circle cx="120" cy="80" r="38" fill="#e63946" stroke="#0a0a0c" stroke-width="7"/>
      <circle cx="120" cy="80" r="16" fill="#0a0a0c"/>
      <circle cx="132" cy="67" r="6" fill="#fff"/>
      <path d="M41 51 29 32M199 51l12-19M44 109l-13 18M196 109l13 18" stroke="#0a0a0c" stroke-width="5" stroke-linecap="round"/>
      <path d="M76 40c13-9 29-14 44-14" stroke="#ff7ab8" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>
    </svg>`,
    sparkle: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
      <path d="M100 14l11 55 47-27-29 46 57 12-57 12 29 46-47-27-11 55-11-55-47 27 29-46-57-12 57-12-29-46 47 27z" fill="#ffd447" stroke="#0a0a0c" stroke-width="6" stroke-linejoin="round"/>
      <circle cx="100" cy="100" r="19" fill="#ff7ab8" stroke="#0a0a0c" stroke-width="5"/>
      <circle cx="42" cy="44" r="8" fill="#ff7ab8"/>
      <circle cx="160" cy="152" r="6" fill="#f7f3ea"/>
    </svg>`,
    kira: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
      <circle cx="100" cy="100" r="88" fill="#0b0b0e" stroke="#ffd447" stroke-width="7"/>
      <circle cx="100" cy="100" r="69" fill="none" stroke="#ff7ab8" stroke-width="3"/>
      <text x="100" y="132" font-family="Impact, 'Arial Black', sans-serif" font-size="92" fill="#f7f3ea" text-anchor="middle" letter-spacing="2">K</text>
      <path d="M52 150h96" stroke="#ff7ab8" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
    l: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
      <rect x="18" y="18" width="164" height="164" rx="26" fill="#0b0b0e" stroke="#f7f3ea" stroke-width="7"/>
      <text x="100" y="139" font-family="Georgia, serif" font-size="112" font-weight="700" fill="#f7f3ea" text-anchor="middle">L</text>
      <text x="100" y="166" font-family="'Courier New', monospace" font-size="12" letter-spacing="4" fill="#ff7ab8" text-anchor="middle">LAWLIET</text>
    </svg>`,
    burst: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
      <path d="M100 8l13 44 39-25-17 42 45 8-37 28 32 32-44-3 12 43-40-24-16 45-17-44-39 23 14-43-45 1 34-31-34-31 44 2-14-43 40 24 16-44 14 44z" fill="#ffd447" stroke="#0a0a0c" stroke-width="6" stroke-linejoin="round"/>
      <text x="100" y="134" font-family="Impact, 'Arial Black', sans-serif" font-size="98" fill="#0a0a0c" text-anchor="middle">!</text>
    </svg>`,
    heart: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
      <path d="M100 172C73 151 30 122 30 82c0-24 18-42 41-42 14 0 24 7 29 17 5-10 15-17 29-17 23 0 41 18 41 42 0 40-43 69-70 90z" fill="#ff7ab8" stroke="#0a0a0c" stroke-width="7" stroke-linejoin="round"/>
      <ellipse cx="69" cy="72" rx="13" ry="9" fill="#ffd1e3" transform="rotate(-32 69 72)"/>
    </svg>`
  };

  const BUILTINS = [
    {
      id: "official-light-head", name: "Smug Light", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/light-head.webp", thumb: "assets/stickers/light-head-thumb.webp",
      aspect: 420 / 444, base: 0.3, likes: 184, official: true, tags: ["light", "chibi", "death note", "smug"], pack: "starter"
    },
    {
      id: "official-light-bust", name: "Egg Light", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/light-bust.webp", thumb: "assets/stickers/light-bust-thumb.webp",
      aspect: 685 / 700, base: 0.33, likes: 152, official: true, tags: ["light", "chibi", "death note", "soft"], pack: "starter"
    },
    {
      id: "official-light-full", name: "Death Note Buddy", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/light-full.webp", thumb: "assets/stickers/light-full-thumb.webp",
      aspect: 386 / 420, base: 0.3, likes: 221, official: true, tags: ["light", "chibi", "death note", "apple"], pack: "starter"
    },
    {
      id: "official-light-portrait", name: "Kira Portrait", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/light-portrait.webp", thumb: "assets/stickers/light-portrait-thumb.webp",
      aspect: 561 / 700, base: 0.32, likes: 97, official: true, tags: ["light", "kira", "death note", "portrait"], pack: "starter"
    },
    {
      id: "official-misa-strawberry", name: "Strawberry Misa", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/misa-strawberry.webp", thumb: "assets/stickers/misa-strawberry-thumb.webp",
      aspect: 548 / 700, base: 0.34, likes: 231, official: true, tags: ["misa", "strawberry", "chibi", "death note", "cute"], pack: "starter"
    },
    {
      id: "official-misa-face", name: "Misa Close-up", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/misa-face.webp", thumb: "assets/stickers/misa-face-thumb.webp",
      aspect: 700 / 665, base: 0.34, likes: 189, official: true, tags: ["misa", "portrait", "blonde", "death note", "face"], pack: "starter"
    },
    {
      id: "official-misa-full", name: "Goth Misa", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/misa-full.webp", thumb: "assets/stickers/misa-full-thumb.webp",
      aspect: 490 / 660, base: 0.3, likes: 256, official: true, tags: ["misa", "gothic", "nendoroid", "death note", "figure"], pack: "starter"
    },
    {
      id: "official-near-figure", name: "Near Nendoroid", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/near-figure.webp", thumb: "assets/stickers/near-figure-thumb.webp",
      aspect: 348 / 506, base: 0.3, likes: 173, official: true, tags: ["near", "nendoroid", "white hair", "death note", "figure"], pack: "starter"
    },
    {
      id: "official-near-face", name: "Near Close-up", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/near-face.webp", thumb: "assets/stickers/near-face-thumb.webp",
      aspect: 700 / 682, base: 0.34, likes: 148, official: true, tags: ["near", "portrait", "white hair", "death note", "face"], pack: "starter"
    },
    {
      id: "official-mello", name: "Mello", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/mello.webp", thumb: "assets/stickers/mello-thumb.webp",
      aspect: 681 / 700, base: 0.34, likes: 205, official: true, tags: ["mello", "blonde", "bob", "death note", "choker"], pack: "starter"
    },
    {
      id: "official-glasses-chibi", name: "Glasses Chibi", fandom: "Anime", credit: "fan art",
      src: "assets/stickers/glasses-chibi.webp", thumb: "assets/stickers/glasses-chibi-thumb.webp",
      aspect: 700 / 674, base: 0.33, likes: 96, official: true, tags: ["chibi", "glasses", "stripes", "portrait"], pack: "starter"
    },
    {
      id: "official-l-laptop", name: "Laptop L", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/l-laptop.webp", thumb: "assets/stickers/l-laptop-thumb.webp",
      aspect: 700 / 640, base: 0.36, likes: 268, official: true, tags: ["l", "laptop", "death note", "chibi", "detective"], pack: "starter"
    },
    {
      id: "official-l-thinking", name: "Thinking L", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/l-thinking.webp", thumb: "assets/stickers/l-thinking-thumb.webp",
      aspect: 410 / 595, base: 0.3, likes: 214, official: true, tags: ["l", "nendoroid", "death note", "thinking", "figure"], pack: "starter"
    },
    {
      id: "official-l-cherry-cat", name: "Cherry Cat L", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/l-cherry-cat.webp", thumb: "assets/stickers/l-cherry-cat-thumb.webp",
      aspect: 603 / 689, base: 0.33, likes: 289, official: true, tags: ["l", "cherry", "cat", "death note", "chibi"], pack: "starter"
    },
    {
      id: "official-l-lollipop", name: "Lollipop L", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/l-lollipop.webp", thumb: "assets/stickers/l-lollipop-thumb.webp",
      aspect: 453 / 489, base: 0.3, likes: 197, official: true, tags: ["l", "lollipop", "death note", "chibi", "sweet"], pack: "starter"
    },
    {
      id: "official-l-face", name: "L Close-up", fandom: "Death Note", credit: "fan art",
      src: "assets/stickers/l-face.webp", thumb: "assets/stickers/l-face-thumb.webp",
      aspect: 690 / 700, base: 0.34, likes: 241, official: true, tags: ["l", "portrait", "death note", "face", "chibi"], pack: "starter"
    },
    {
      id: "official-note", name: "Death Note", fandom: "Death Note", credit: "meSticker",
      src: V(ART.note), thumb: V(ART.note), aspect: 200 / 240, base: 0.23, likes: 143,
      official: true, tags: ["note", "book", "death note"], pack: "icons"
    },
    {
      id: "official-apple", name: "Shinigami Apple", fandom: "Death Note", credit: "meSticker",
      src: V(ART.apple), thumb: V(ART.apple), aspect: 1, base: 0.22, likes: 118,
      official: true, tags: ["apple", "red", "death note"], pack: "icons"
    },
    {
      id: "official-eye", name: "Shinigami Eye", fandom: "Death Note", credit: "meSticker",
      src: V(ART.eye), thumb: V(ART.eye), aspect: 240 / 160, base: 0.27, likes: 131,
      official: true, tags: ["eye", "red", "death note"], pack: "icons"
    },
    {
      id: "official-sparkle", name: "Sparkle", fandom: "Anime", credit: "meSticker",
      src: V(ART.sparkle), thumb: V(ART.sparkle), aspect: 1, base: 0.18, likes: 76,
      official: true, tags: ["sparkle", "star", "yellow"], pack: "icons"
    },
    {
      id: "official-kira", name: "Kira Mark", fandom: "Death Note", credit: "meSticker",
      src: V(ART.kira), thumb: V(ART.kira), aspect: 1, base: 0.2, likes: 109,
      official: true, tags: ["kira", "death note", "stamp"], pack: "icons"
    },
    {
      id: "official-l", name: "L Stamp", fandom: "Death Note", credit: "meSticker",
      src: V(ART.l), thumb: V(ART.l), aspect: 1, base: 0.2, likes: 88,
      official: true, tags: ["l", "lawliet", "death note", "stamp"], pack: "icons"
    },
    {
      id: "official-burst", name: "Manga Burst", fandom: "Anime", credit: "meSticker",
      src: V(ART.burst), thumb: V(ART.burst), aspect: 1, base: 0.24, likes: 164,
      official: true, tags: ["burst", "manga", "reaction", "yellow"], pack: "icons"
    },
    {
      id: "official-heart", name: "Pink Heart", fandom: "Anime", credit: "meSticker",
      src: V(ART.heart), thumb: V(ART.heart), aspect: 1, base: 0.18, likes: 93,
      official: true, tags: ["heart", "pink", "reaction"], pack: "icons"
    }
  ];

  const imageCache = new Map();

  function loadImage(src) {
    if (imageCache.has(src)) return imageCache.get(src);
    const p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image failed: " + src.slice(0, 60)));
      img.src = src;
    });
    imageCache.set(src, p);
    return p;
  }

  async function preloadBuiltins() {
    await Promise.allSettled(BUILTINS.map((b) => loadImage(b.src)));
  }

  /* ── shared UI helpers ────────────────────────────────────────────────── */

  function toast(message, kind, icon) {
    if (!message) return;
    const node = document.createElement("div");
    node.className = "toast" + (kind ? " " + kind : "");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ico");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#i-" + (icon || (kind === "error" ? "info" : "check")));
    svg.appendChild(use);
    const span = document.createElement("span");
    span.textContent = message;
    node.append(svg, span);
    el.toasts.appendChild(node);
    while (el.toasts.children.length > 3) el.toasts.firstElementChild.remove();
    setTimeout(() => {
      node.classList.add("is-out");
      setTimeout(() => node.remove(), 220);
    }, 2600);
  }
  window.mstToast = toast;

  function buzz(ms) {
    if (state.haptics && navigator.vibrate) {
      try { navigator.vibrate(ms || 8); } catch (_) {}
    }
  }

  function showBusy(on, text) {
    el.stageBusy.hidden = !on;
    if (text) {
      const span = el.stageBusy.querySelector("[data-i18n]") || el.stageBusy.lastElementChild;
      if (span) span.textContent = text;
    }
  }

  function safeText(value, max) {
    return String(value || "").replace(/\s+/g, " ").trim().slice(0, max || 80);
  }

  function slug(value) {
    return safeText(value, 48).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sticker";
  }

  function bytesLabel(n) {
    if (!n) return "0 KB";
    if (n > 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + " MB";
    return Math.round(n / 1024) + " KB";
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve) => canvas.toBlob(resolve, type || "image/png", quality));
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /* ── 04 · render ─────────────────────────────────────────────────────── */

  const FONTS = {
    display: { family: '"Rock Salt", "Comic Sans MS", cursive', weight: 400 },
    sub: { family: '"Baloo 2", "Trebuchet MS", sans-serif', weight: 800 },
    body: { family: '"Space Grotesk", system-ui, sans-serif', weight: 700 },
    pixel: { family: '"Silkscreen", "Courier New", monospace', weight: 400 },
    curl: { family: '"Meow Script", "Comic Sans MS", cursive', weight: 400 },
    crumb: { family: '"Henny Penny", Georgia, serif', weight: 400 },
    fat: { family: '"Bagel Fat One", "Baloo 2", sans-serif', weight: 400 },
    chic: { family: '"Bodoni Moda", "Times New Roman", serif', weight: 700 }
  };

  // Canvas keeps the fallback until the face lands, and then never repaints
  // itself, so ask for it explicitly when it is picked.
  function loadFontFace(key) {
    const f = FONTS[key];
    if (!f || !document.fonts || !document.fonts.load) return Promise.resolve();
    return document.fonts.load(f.weight + " 24px " + f.family).catch(() => {});
  }

  function fontSpec(layer, size) {
    const f = FONTS[layer.font] || FONTS.display;
    return f.weight + " " + Math.max(1, size) + "px " + f.family;
  }

  function textLines(layer) {
    const lines = String(layer.text || "").split("\n").slice(0, 4);
    return lines.length ? lines : [""];
  }

  function measureTextLayer(layer, size) {
    const lines = textLines(layer);
    measureCtx.font = fontSpec(layer, size);
    let w = 0;
    for (const line of lines) w = Math.max(w, measureCtx.measureText(line).width);
    const lh = size * 1.12;
    return { w: Math.max(8, w), h: Math.max(size * 0.7, lines.length * lh), lines, size, lineHeight: lh };
  }

  function layerBox(layer) {
    const v = state.viewport;
    if (layer.kind === "ink") {
      return { w: v.w * (layer.scale || 1), h: v.h * (layer.scale || 1) };
    }
    if (layer.kind === "sticker") {
      const w = (layer.base || 0.3) * v.w * layer.scale;
      const pad = layer.border ? 1.08 : 1;
      return { w: w * pad, h: (w / (layer.aspect || 1)) * pad };
    }
    const size = (layer.base || 0.16) * v.w * layer.scale;
    const m = measureTextLayer(layer, size);
    return { w: m.w, h: m.h, size: size, metrics: m };
  }

  function layerPoint(layer) {
    const v = state.viewport;
    return { x: v.x + layer.x * v.w, y: v.y + layer.y * v.h };
  }

  function layerLocalToScreen(layer, lx, ly) {
    const c = layerPoint(layer);
    const a = (layer.rot || 0) * Math.PI / 180;
    const sx = lx * (layer.flip || 1);
    return {
      x: c.x + sx * Math.cos(a) - ly * Math.sin(a),
      y: c.y + sx * Math.sin(a) + ly * Math.cos(a)
    };
  }

  function layerAt(px, py) {
    for (let i = state.layers.length - 1; i >= 0; i--) {
      const layer = state.layers[i];
      if (layer.hidden) continue;
      const c = layerPoint(layer);
      const box = layerBox(layer);
      const a = -(layer.rot || 0) * Math.PI / 180;
      const dx = px - c.x;
      const dy = py - c.y;
      const lx = (dx * Math.cos(a) - dy * Math.sin(a)) / (layer.flip || 1);
      const ly = dx * Math.sin(a) + dy * Math.cos(a);
      const pad = 8;
      if (Math.abs(lx) > box.w / 2 + pad || Math.abs(ly) > box.h / 2 + pad) continue;
      // A doodle spans the whole frame, so hit-test its alpha instead of its box:
      // tapping empty photo must still reach the sticker underneath.
      if (layer.kind === "ink") {
        const cache = inkCache(layer);
        const nx = clamp(lx / box.w + 0.5, 0, 0.999);
        const ny = clamp(ly / box.h + 0.5, 0, 0.999);
        const g = cache.getContext("2d", { willReadFrequently: true });
        if (g.getImageData((nx * cache.width) | 0, (ny * cache.height) | 0, 1, 1).data[3] < 12) continue;
      }
      return layer;
    }
    return null;
  }

  function handlesFor(layer) {
    const box = layerBox(layer);
    const raw = [
      ["nw", -box.w / 2, -box.h / 2],
      ["ne", box.w / 2, -box.h / 2],
      ["sw", -box.w / 2, box.h / 2],
      ["se", box.w / 2, box.h / 2],
      ["rot", 0, -box.h / 2 - 30]
    ];
    return raw.map(([id, lx, ly]) => ({ id: id, ...layerLocalToScreen(layer, lx, ly) }));
  }

  function handleAt(layer, px, py) {
    for (const h of handlesFor(layer)) {
      if (Math.hypot(px - h.x, py - h.y) <= 15) return h.id;
    }
    return null;
  }

  function roundRectPath(c, x, y, w, h, r, begin) {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    if (begin !== false) c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rr);
    c.lineTo(x + w, y + h - rr);
    c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    c.lineTo(x + rr, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rr);
    c.lineTo(x, y + rr);
    c.quadraticCurveTo(x, y, x + rr, y);
    c.closePath();
  }

  function drawTextLayer(c, layer, viewW) {
    const size = (layer.base || 0.16) * viewW * layer.scale;
    if (size < 1) return;
    const m = measureTextLayer(layer, size);
    c.font = fontSpec(layer, size);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.miterLimit = 2;
    c.shadowColor = "rgba(0,0,0,.42)";
    c.shadowBlur = size * 0.14;
    c.shadowOffsetY = size * 0.06;

    const start = -(m.lines.length - 1) * m.lineHeight / 2;
    if (layer.outline !== false) {
      c.lineWidth = Math.max(2, size * 0.1);
      c.strokeStyle = layer.color === "#08080a" ? "#f7f3ea" : "#08080a";
      for (let i = 0; i < m.lines.length; i++) c.strokeText(m.lines[i], 0, start + i * m.lineHeight);
    }
    c.fillStyle = layer.color || "#f7f3ea";
    for (let i = 0; i < m.lines.length; i++) c.fillText(m.lines[i], 0, start + i * m.lineHeight);
  }

  const silhouetteCache = new WeakMap();

  // A white, alpha-only copy of the sticker, cached once per image. Drawing it
  // in a circle behind the sticker gives a die-cut border without re-tinting
  // the artwork or allocating a canvas on every frame.
  function silhouette(img) {
    const nw = img.naturalWidth || img.width || 1;
    const nh = img.naturalHeight || img.height || 1;
    const k = Math.min(1, 640 / Math.max(nw, nh));
    const w = Math.max(1, Math.round(nw * k));
    const h = Math.max(1, Math.round(nh * k));
    let c = silhouetteCache.get(img);
    if (c && c.width === w && c.height === h) return c;
    c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0, w, h);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    silhouetteCache.set(img, c);
    return c;
  }

  function drawLayer(c, layer, view) {
    if (layer.kind === "sticker" && !layer.img) return;
    const center = { x: view.x + layer.x * view.w, y: view.y + layer.y * view.h };
    c.save();
    c.globalAlpha = layer.opacity == null ? 1 : layer.opacity;
    c.translate(center.x, center.y);
    c.rotate((layer.rot || 0) * Math.PI / 180);
    c.scale(layer.flip || 1, 1);
    if (layer.kind === "sticker") {
      const w = (layer.base || 0.3) * view.w * layer.scale;
      const h = w / (layer.aspect || 1);
      if (layer.border) {
        const sil = silhouette(layer.img);
        const edge = Math.max(1.5, w * 0.04);
        const steps = 14;
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          c.drawImage(sil, -w / 2 + Math.cos(a) * edge, -h / 2 + Math.sin(a) * edge, w, h);
        }
      }
      c.drawImage(layer.img, -w / 2, -h / 2, w, h);
    } else if (layer.kind === "ink") {
      const w = view.w * (layer.scale || 1);
      const h = view.h * (layer.scale || 1);
      const pending = state.brush.pending && state.brush.pending.layerId === layer.id
        ? state.brush.pending.stroke
        : null;
      let src;
      // Big targets (export) replay the strokes instead of upscaling the cache.
      if (Math.max(w, h) > INK_CACHE_SIDE * 1.4) {
        src = paintInkCanvas(layer.strokes, Math.round(w), Math.round(h));
        if (pending) paintInkStroke(src.getContext("2d"), pending, src.width, src.height);
      } else {
        src = inkCache(layer);
        // The eraser must eat the doodle only. Compositing it straight onto the
        // scene with destination-out punched a hole through the photo.
        if (pending) src = inkPendingCanvas(src, pending);
      }
      c.drawImage(src, -w / 2, -h / 2, w, h);
    } else {
      drawTextLayer(c, layer, view.w);
    }
    c.restore();
  }

  function computeViewport() {
    if (!state.photo || !state.cw || !state.ch) {
      state.viewport = { x: 0, y: 0, w: 0, h: 0 };
      return;
    }
    const pad = Math.min(28, Math.min(state.cw, state.ch) * 0.05);
    const scale = Math.min((state.cw - pad * 2) / state.photo.w, (state.ch - pad * 2) / state.photo.h);
    const w = state.photo.w * scale;
    const h = state.photo.h * scale;
    state.viewport = { x: (state.cw - w) / 2, y: (state.ch - h) / 2, w: w, h: h };
  }

  function draw() {
    const c = ctx;
    c.clearRect(0, 0, state.cw, state.ch);
    if (!state.photo) return;
    const v = state.viewport;
    if (!v.w) return;

    c.save();
    c.shadowColor = "rgba(0,0,0,.62)";
    c.shadowBlur = 34;
    c.shadowOffsetY = 16;
    c.fillStyle = "#f7f3ea";
    roundRectPath(c, v.x - 8, v.y - 8, v.w + 16, v.h + 16, 8);
    c.fill();
    c.restore();

    c.save();
    roundRectPath(c, v.x, v.y, v.w, v.h, 4);
    c.clip();
    c.drawImage(state.photo.img, v.x, v.y, v.w, v.h);
    c.restore();

    for (const layer of state.layers) if (!layer.hidden) drawLayer(c, layer, v);

    c.save();
    c.beginPath();
    c.rect(0, 0, state.cw, state.ch);
    roundRectPath(c, v.x, v.y, v.w, v.h, 4, false);
    c.fillStyle = "rgba(5,5,8,.64)";
    c.fill("evenodd");
    c.restore();

    c.save();
    c.strokeStyle = "rgba(255,255,255,.22)";
    c.lineWidth = 1;
    roundRectPath(c, v.x - 0.5, v.y - 0.5, v.w + 1, v.h + 1, 4);
    c.stroke();
    c.restore();

    const sel = selectedLayer();
    if (sel && !sel.hidden && !state.controlsHidden) drawSelection(c, sel);
    if (guideX || guideY) drawGuides(c);
  }

  function drawGuides(c) {
    const v = state.viewport;
    c.save();
    c.strokeStyle = "rgba(255,122,184,.9)";
    c.lineWidth = 1.2;
    c.setLineDash([6, 5]);
    c.beginPath();
    if (guideX) {
      c.moveTo(v.x + v.w / 2, v.y);
      c.lineTo(v.x + v.w / 2, v.y + v.h);
    }
    if (guideY) {
      c.moveTo(v.x, v.y + v.h / 2);
      c.lineTo(v.x + v.w, v.y + v.h / 2);
    }
    c.stroke();
    c.restore();
  }

  function drawSelection(c, layer) {
    if (layer.hidden) return;
    const box = layerBox(layer);
    const ctr = layerPoint(layer);
    c.save();
    c.translate(ctr.x, ctr.y);
    c.rotate((layer.rot || 0) * Math.PI / 180);
    c.strokeStyle = "#ffd447";
    c.lineWidth = 1.5;
    c.setLineDash([5, 4]);
    c.strokeRect(-box.w / 2, -box.h / 2, box.w, box.h);
    c.setLineDash([]);
    c.restore();

    if (layer.locked) return;

    const handles = handlesFor(layer);
    const top = layerLocalToScreen(layer, 0, -box.h / 2);
    const knob = handles.find((h) => h.id === "rot");
    if (knob) {
      c.save();
      c.strokeStyle = "rgba(255,212,71,.85)";
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(top.x, top.y);
      c.lineTo(knob.x, knob.y);
      c.stroke();
      c.beginPath();
      c.arc(knob.x, knob.y, 6.5, 0, Math.PI * 2);
      c.fillStyle = "#ff7ab8";
      c.fill();
      c.strokeStyle = "#08080a";
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }
    for (const h of handles) {
      if (h.id === "rot") continue;
      c.beginPath();
      c.arc(h.x, h.y, 5.2, 0, Math.PI * 2);
      c.fillStyle = "#f7f3ea";
      c.fill();
      c.strokeStyle = "#08080a";
      c.lineWidth = 2;
      c.stroke();
    }
  }

  function resizeCanvas() {
    const rect = el.stage.getBoundingClientRect();
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (el.canvas.width !== pw || el.canvas.height !== ph) {
      el.canvas.width = pw;
      el.canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state.cw = w;
    state.ch = h;
    computeViewport();
    draw();
  }

  function syncInspectorValues() {
    const layer = selectedLayer();
    if (!layer) return;
    el.sizeRange.value = String(Math.round(clamp(layer.scale * 100, 20, 320)));
    el.rotRange.value = String(Math.round(layer.rot || 0));
    el.opRange.value = String(Math.round((layer.opacity == null ? 1 : layer.opacity) * 100));
    el.sizeOut.textContent = el.sizeRange.value + "%";
    el.rotOut.textContent = el.rotRange.value + "°";
    el.opOut.textContent = el.opRange.value + "%";
  }

  /* ── 05 · layers, selection, history ──────────────────────────────────── */

  function selectedLayer() {
    return state.layers.find((l) => l.id === state.selectedId) || null;
  }

  function editBlocked(layer) {
    if (!layer) return false;
    if (layer.locked) {
      hint(t("studio.layerLocked"));
      return true;
    }
    if (layer.hidden) {
      hint(t("studio.layerHidden"));
      return true;
    }
    return false;
  }

  function updateHistoryButtons() {
    el.undoBtn.disabled = state.history.length === 0;
    el.redoBtn.disabled = state.future.length === 0;
  }

  function cloneLayers() {
    return state.layers.map((l) => {
      const copy = { ...l };
      // Strokes are immutable once committed, so a shallow array copy is a full
      // snapshot. The screen cache must not travel with it.
      if (copy.strokes) copy.strokes = copy.strokes.slice();
      delete copy._ink;
      return copy;
    });
  }

  function pushHistory() {
    state.history.push(cloneLayers());
    if (state.history.length > 40) state.history.shift();
    state.future.length = 0;
    updateHistoryButtons();
  }

  function restoreLayers(snapshot) {
    state.layers = snapshot.map((l) => ({ ...l }));
    if (!state.layers.some((l) => l.id === state.selectedId)) state.selectedId = null;
    draw();
    updateInspector();
    updateHistoryButtons();
  }

  function undo() {
    if (!state.history.length) return;
    state.future.push(cloneLayers());
    restoreLayers(state.history.pop());
  }

  function redo() {
    if (!state.future.length) return;
    state.history.push(cloneLayers());
    restoreLayers(state.future.pop());
  }

  function selectLayer(id, opts) {
    const o = opts || {};
    state.selectedId = id;
    state.controlsHidden = !!o.hideControls;
    updateInspector();
    draw();
    if (!o.silent && window.innerWidth <= 960) el.inspector.classList.add("is-mobile-open");
  }

  function deselect() {
    state.selectedId = null;
    state.controlsHidden = false;
    updateInspector();
    draw();
    el.inspector.classList.remove("is-mobile-open");
  }

  function layerLabel(layer) {
    if (layer.kind === "ink") return t("brush.layer");
    if (layer.kind === "text") {
      return (layer.text || "").replace(/\n/g, " ").slice(0, 28) || t("text.title");
    }
    return layer.name || t("studio.photo");
  }

  function renderLayerList() {
    if (!el.layerList) return;
    const layers = state.layers;
    el.layersPanel.hidden = !state.photo || layers.length === 0;
    el.layerCount.textContent = layers.length === 1
      ? t("export.layerOne")
      : t("export.layerMany", { n: layers.length });
    if (el.layersPanel.hidden) {
      el.layerList.replaceChildren();
      return;
    }
    const frag = document.createDocumentFragment();
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i];
      const row = document.createElement("div");
      row.className = "layer-row"
        + (layer.id === state.selectedId ? " is-active" : "")
        + (layer.locked ? " is-locked" : "")
        + (layer.hidden ? " is-hidden" : "");
      row.dataset.layer = layer.id;
      row.setAttribute("role", "button");
      row.setAttribute("aria-pressed", layer.id === state.selectedId ? "true" : "false");
      row.tabIndex = 0;

      const grip = document.createElement("span");
      grip.className = "layer-grip";
      grip.dataset.grip = layer.id;
      grip.title = t("studio.reorder");
      grip.setAttribute("aria-label", t("studio.reorder"));
      const gsvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      gsvg.setAttribute("class", "ico");
      const guse = document.createElementNS("http://www.w3.org/2000/svg", "use");
      guse.setAttribute("href", "#i-grip");
      gsvg.appendChild(guse);
      grip.appendChild(gsvg);
      grip.addEventListener("pointerdown", (e) => startLayerDrag(e, layer.id, row));
      grip.addEventListener("click", (e) => e.stopPropagation());

      const thumb = document.createElement("span");
      thumb.className = "layer-thumb";
      if (layer.kind === "sticker" && (layer.thumb || layer.src)) {
        const img = document.createElement("img");
        img.src = layer.thumb || layer.src;
        img.alt = "";
        img.draggable = false;
        thumb.appendChild(img);
      } else {
        thumb.classList.add("layer-vg");
        thumb.textContent = layer.kind === "ink" ? "✎" : ((layer.text || "T").trim().slice(0, 1) || "T");
        thumb.style.color = layer.kind === "ink" ? "#ffd447" : (layer.color || "#ffd447");
      }

      const name = document.createElement("span");
      name.className = "layer-name";
      name.textContent = layerLabel(layer);

      const eye = document.createElement("button");
      eye.type = "button";
      eye.className = "layer-lock layer-eye";
      eye.dataset.visibility = layer.id;
      eye.title = layer.hidden ? t("studio.show") : t("studio.hide");
      eye.setAttribute("aria-label", eye.title);
      const esvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      esvg.setAttribute("class", "ico");
      const euse = document.createElementNS("http://www.w3.org/2000/svg", "use");
      euse.setAttribute("href", layer.hidden ? "#i-eye-off" : "#i-eye");
      esvg.appendChild(euse);
      eye.appendChild(esvg);

      const lock = document.createElement("button");
      lock.type = "button";
      lock.className = "layer-lock";
      lock.dataset.lock = layer.id;
      lock.title = layer.locked ? t("studio.unlock") : t("studio.lock");
      lock.setAttribute("aria-label", lock.title);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "ico");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", layer.locked ? "#i-lock" : "#i-unlock");
      svg.appendChild(use);
      lock.appendChild(svg);

      row.append(grip, thumb, name, eye, lock);
      frag.appendChild(row);
    }
    el.layerList.replaceChildren(frag);
  }

  function toggleLayerLock(id) {
    const layer = state.layers.find((l) => l.id === id);
    if (!layer) return;
    pushHistory();
    layer.locked = !layer.locked;
    if (layer.locked) {
      gesture = null;
      guideX = guideY = false;
    }
    draw();
    updateInspector();
    buzz(6);
  }

  function toggleLayerVisibility(id) {
    const layer = state.layers.find((l) => l.id === id);
    if (!layer) return;
    pushHistory();
    layer.hidden = !layer.hidden;
    if (layer.hidden) {
      gesture = null;
      guideX = guideY = false;
    }
    draw();
    updateInspector();
    buzz(6);
  }

  let layerDrag = null;

  function startLayerDrag(e, id, row) {
    if (layerDrag || (e.button !== undefined && e.button > 0)) return;
    if (state.layers.length < 2) return;
    e.preventDefault();
    e.stopPropagation();
    layerDrag = { id: id, row: row, pointerId: e.pointerId, startY: e.clientY, active: false, pushed: false };
    window.addEventListener("pointermove", onLayerDragMove, { passive: false });
    window.addEventListener("pointerup", endLayerDrag);
    window.addEventListener("pointercancel", endLayerDrag);
  }

  function onLayerDragMove(e) {
    const drag = layerDrag;
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.active) {
      if (Math.abs(e.clientY - drag.startY) < 5) return;
      drag.active = true;
      drag.row.classList.add("is-dragging");
      state.selectedId = drag.id;
      $$(".layer-row", el.layerList).forEach((n) => n.classList.toggle("is-active", n === drag.row));
      draw();
    }
    if (!drag.pushed) {
      pushHistory();
      drag.pushed = true;
    }
    moveLayerRow(drag.id, drag.row, e.clientY);
    e.preventDefault();
  }

  function moveLayerRow(id, row, clientY) {
    const rows = Array.from(el.layerList.children);
    const before = rows.map((n) => n.dataset.layer).join("|");
    const from = rows.indexOf(row);
    if (from < 0) return;
    let target = rows.length;
    for (let i = 0; i < rows.length; i++) {
      const rect = rows[i].getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        target = i;
        break;
      }
    }
    const ids = rows.map((n) => n.dataset.layer);
    ids.splice(from, 1);
    let to = target > from ? target - 1 : target;
    to = Math.max(0, Math.min(ids.length, to));
    ids.splice(to, 0, id);
    if (ids.join("|") === before) return;
    const byId = new Map(state.layers.map((layer) => [layer.id, layer]));
    // appendChild moves the existing nodes, so pointer listeners and capture
    // survive the reorder. Rebuilding the list here would drop the drag.
    for (const lid of ids) {
      const node = rows.find((n) => n.dataset.layer === lid);
      if (node) el.layerList.appendChild(node);
    }
    state.layers = ids.slice().reverse().map((lid) => byId.get(lid)).filter(Boolean);
    draw();
  }

  function endLayerDrag(e) {
    const drag = layerDrag;
    if (!drag || (e && e.pointerId !== drag.pointerId)) return;
    window.removeEventListener("pointermove", onLayerDragMove);
    window.removeEventListener("pointerup", endLayerDrag);
    window.removeEventListener("pointercancel", endLayerDrag);
    drag.row.classList.remove("is-dragging");
    layerDrag = null;
    if (drag.active) {
      updateInspector();
      draw();
    }
  }

  function updateInspector() {
    renderLayerList();
    const layer = selectedLayer();
    if (!layer) {
      el.inspectorEmpty.hidden = false;
      el.inspectorBody.hidden = true;
      return;
    }
    el.inspectorEmpty.hidden = true;
    el.inspectorBody.hidden = false;
    if (layer.kind === "sticker") {
      el.selThumb.hidden = false;
      el.selThumb.src = layer.thumb || layer.src;
      el.selGlyph.hidden = true;
      el.selName.textContent = layer.name || t("studio.photo");
      el.textControls.hidden = true;
      el.borderRow.hidden = false;
      el.borderToggle.checked = !!layer.border;
    } else if (layer.kind === "ink") {
      el.selThumb.hidden = true;
      el.selGlyph.hidden = false;
      el.selGlyph.textContent = "✎";
      el.selGlyph.style.color = "#ffd447";
      el.selName.textContent = t("brush.layer");
      el.textControls.hidden = true;
      el.borderRow.hidden = true;
    } else {
      el.selThumb.hidden = true;
      el.selGlyph.hidden = false;
      el.selGlyph.textContent = (layer.text || "T").trim().slice(0, 1) || "T";
      el.selGlyph.style.color = layer.color || "#ffd447";
      el.selName.textContent = (layer.text || "").replace(/\n/g, " ").slice(0, 28) || t("text.title");
      el.textControls.hidden = false;
      el.borderRow.hidden = true;
      let textPreset = false;
      $$(".swatch", el.textSwatches).forEach((b) => {
        const hit = (b.dataset.color || "").toLowerCase() === (layer.color || "").toLowerCase();
        if (hit) textPreset = true;
        b.classList.toggle("is-active", hit);
      });
      const chip = el.textSwatches.querySelector(".swatch-custom");
      if (chip) {
        chip.classList.toggle("is-active", !textPreset);
        chip.style.setProperty("--sw", textPreset ? RAINBOW : (layer.color || RAINBOW));
      }
    }
    const locked = !!layer.locked;
    const hidden = !!layer.hidden;
    const blocked = locked || hidden;
    el.inspectorBody.classList.toggle("is-locked", blocked);
    el.lockNote.hidden = !blocked;
    if (blocked) {
      el.lockNoteText.textContent = t(locked ? "studio.layerLocked" : "studio.layerHidden");
      el.lockNoteIcon.setAttribute("href", locked ? "#i-lock" : "#i-eye-off");
    }
    el.sizeRange.disabled = blocked;
    el.rotRange.disabled = blocked;
    el.opRange.disabled = blocked;
    el.borderToggle.disabled = blocked;
    el.dupBtn.disabled = blocked;
    el.flipBtn.disabled = blocked;
    el.delBtn.disabled = blocked;
    el.editTextBtn.disabled = blocked;
    $$(".swatch", el.textSwatches).forEach((b) => { b.disabled = blocked; });
    syncInspectorValues();
  }

  function deleteSelected() {
    const layer = selectedLayer();
    if (!layer) return;
    if (editBlocked(layer)) return;
    pushHistory();
    state.layers = state.layers.filter((l) => l.id !== layer.id);
    state.selectedId = null;
    draw();
    updateInspector();
    toast(t("studio.stickerDeleted"));
    buzz(10);
  }

  function duplicateSelected() {
    const layer = selectedLayer();
    if (!layer) return;
    if (editBlocked(layer)) return;
    if (state.layers.length >= MAX_LAYERS) return toast(t("studio.limitReached"), "error");
    pushHistory();
    const copy = { ...layer, id: uid(), x: clamp(layer.x + 0.04, 0, 1), y: clamp(layer.y + 0.04, 0, 1) };
    if (copy.kind === "text") copy.text = layer.text;
    if (copy.strokes) copy.strokes = layer.strokes.slice();
    delete copy._ink;
    state.layers.push(copy);
    state.selectedId = copy.id;
    state.controlsHidden = false;
    draw();
    updateInspector();
  }

  function addStickerLayer(item, options) {
    if (!state.photo) {
      state.pending = item;
      showView("studio");
      toast(t("studio.selectFirst"));
      el.photoInput.click();
      return false;
    }
    if (state.layers.length >= MAX_LAYERS) {
      toast(t("studio.limitReached"), "error");
      return false;
    }
    const src = item.blob ? fullUrl(item) : item.src;
    const img = imageCache.get(src);
    if (!img) {
      loadImage(src).then(() => addStickerLayer(item, options)).catch(() => toast(t("common.error"), "error"));
      return false;
    }
    return Promise.resolve(img).then((resolved) => {
      finalizeStickerLayer(item, resolved, options);
      return true;
    });
  }

  function finalizeStickerLayer(item, img, options) {
    if (state.layers.length >= MAX_LAYERS) return;
    pushHistory();
    const layer = {
      id: uid(),
      kind: "sticker",
      name: item.name || "Sticker",
      src: item.blob ? img.src : item.src,
      thumb: item.thumb || item.src,
      img: img,
      aspect: item.aspect || (img.naturalWidth / img.naturalHeight) || 1,
      base: item.base || 0.3,
      scale: 1,
      rot: (Math.random() * 10 - 5),
      flip: 1,
      opacity: 1,
      x: options && options.x != null ? options.x : clamp(0.5 + (Math.random() * 0.08 - 0.04), 0.1, 0.9),
      y: options && options.y != null ? options.y : clamp(0.5 + (Math.random() * 0.08 - 0.04), 0.1, 0.9)
    };
    state.layers.push(layer);
    state.selectedId = layer.id;
    state.controlsHidden = false;
    draw();
    updateInspector();
    buzz(8);
    hint(t("studio.stickerAdded"));
    return layer;
  }

  function hint(message) {
    el.stageHint.textContent = message;
    el.stageHint.hidden = false;
    clearTimeout(hint.timer);
    hint.timer = setTimeout(() => { el.stageHint.hidden = true; }, 2400);
  }

  /* ── 06 · pointer, pinch, wheel, keyboard ─────────────────────────────── */

  const pointers = new Map();
  let gesture = null;
  let wheelSnap = false;
  let wheelTimer = 0;
  let guideX = false;
  let guideY = false;

  function snapRotation(deg) {
    const near = Math.round(deg / 90) * 90;
    return Math.abs(deg - near) <= 4 ? near : deg;
  }

  function pointerPos(e) {
    const rect = el.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function angleBetween(a, b) {
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  function distBetween(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  el.canvas.addEventListener("pointerdown", (e) => {
    if (!state.photo) return;
    const p = pointerPos(e);
    pointers.set(e.pointerId, p);
    try { el.canvas.setPointerCapture(e.pointerId); } catch (_) {}

    if (state.brush.on) {
      if (pointers.size === 1) {
        gesture = null;
        brushBegin(p);
      }
      return;
    }

    if (pointers.size === 1) {
      const sel = selectedLayer();
      if (sel && !sel.locked && !sel.hidden && !state.controlsHidden) {
        const handle = handleAt(sel, p.x, p.y);
        if (handle) {
          const c = layerPoint(sel);
          gesture = {
            type: "handle",
            id: sel.id,
            mode: handle,
            pushed: false,
            startScale: sel.scale,
            startRot: sel.rot || 0,
            startAngle: Math.atan2(p.y - c.y, p.x - c.x),
            startDist: Math.max(8, Math.hypot(p.x - c.x, p.y - c.y))
          };
          return;
        }
      }
      const hit = layerAt(p.x, p.y);
      if (hit) {
        // A press always reveals the box, but selecting never opens the
        // inspector on mobile until the finger lifts without dragging.
        state.controlsHidden = false;
        if (hit.id !== state.selectedId) selectLayer(hit.id, { silent: true });
        else { updateInspector(); draw(); }
        if (hit.locked) {
          gesture = null;
          hint(t("studio.layerLocked"));
          return;
        }
        const c = layerPoint(hit);
        gesture = {
          type: "drag",
          id: hit.id,
          pushed: false,
          moved: false,
          startX: p.x,
          startY: p.y,
          dx: c.x - p.x,
          dy: c.y - p.y
        };
      } else {
        deselect();
        gesture = null;
      }
      return;
    }

    if (pointers.size === 2) {
      const layer = selectedLayer();
      if (!layer || layer.locked || layer.hidden) return;
      const pts = Array.from(pointers.values());
      gesture = {
        type: "pinch",
        id: layer.id,
        pushed: false,
        startDist: Math.max(8, distBetween(pts[0], pts[1])),
        startAngle: angleBetween(pts[0], pts[1]),
        startScale: layer.scale,
        startRot: layer.rot || 0
      };
    }
  });

  el.canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    const p = pointerPos(e);
    pointers.set(e.pointerId, p);
    if (state.brush.on) {
      if (state.brush.pending) {
        brushMove(p);
        e.preventDefault();
      }
      return;
    }
    const layer = selectedLayer();
    if (!layer || !gesture || gesture.id !== layer.id) return;

    if (gesture.type === "drag" && !gesture.moved) {
      const travelled = Math.hypot(p.x - gesture.startX, p.y - gesture.startY);
      if (travelled < 4) return;
      gesture.moved = true;
      // Controls get out of the way while the sticker is under the finger.
      state.controlsHidden = true;
      guideX = guideY = false;
    }
    if (!gesture.pushed) {
      pushHistory();
      gesture.pushed = true;
    }
    const v = state.viewport;

    if (gesture.type === "drag") {
      const cx = p.x + gesture.dx;
      const cy = p.y + gesture.dy;
      let nx = clamp((cx - v.x) / v.w, -0.2, 1.2);
      let ny = clamp((cy - v.y) / v.h, -0.2, 1.2);
      guideX = Math.abs(nx - 0.5) < 0.012;
      guideY = Math.abs(ny - 0.5) < 0.012;
      if (guideX) nx = 0.5;
      if (guideY) ny = 0.5;
      layer.x = nx;
      layer.y = ny;
    } else if (gesture.type === "handle") {
      const c = layerPoint(layer);
      if (gesture.mode === "rot") {
        const a = Math.atan2(p.y - c.y, p.x - c.x);
        layer.rot = snapRotation(gesture.startRot + normalizeAngle(a - gesture.startAngle) * 180 / Math.PI);
      } else {
        const d = Math.hypot(p.x - c.x, p.y - c.y);
        layer.scale = clamp(gesture.startScale * (d / gesture.startDist), 0.1, 8);
      }
    } else if (gesture.type === "pinch" && pointers.size >= 2) {
      const pts = Array.from(pointers.values());
      const d = Math.max(8, distBetween(pts[0], pts[1]));
      const a = angleBetween(pts[0], pts[1]);
      layer.scale = clamp(gesture.startScale * (d / gesture.startDist), 0.1, 8);
      layer.rot = snapRotation(gesture.startRot + normalizeAngle(a - gesture.startAngle) * 180 / Math.PI);
    }

    syncInspectorValues();
    draw();
    e.preventDefault();
  }, { passive: false });

  function endPointer(e) {
    const g = gesture;
    pointers.delete(e.pointerId);
    if (state.brush.pending) brushCommit();
    if (pointers.size < 2) gesture = null;
    if (guideX || guideY) {
      guideX = guideY = false;
    }
    // A tap (not a drag) is the moment the controls come back: the inspector
    // opens on mobile, while a drag leaves the canvas clean.
    if (g && g.type === "drag" && !g.moved && pointers.size === 0) {
      state.controlsHidden = false;
      syncInspectorValues();
      if (window.innerWidth <= 960) el.inspector.classList.add("is-mobile-open");
    }
    draw();
    syncInspectorValues();
    updateHistoryButtons();
  }

  el.canvas.addEventListener("pointerup", endPointer);
  el.canvas.addEventListener("pointercancel", endPointer);

  el.canvas.addEventListener("wheel", (e) => {
    if (!state.photo || state.brush.on) return;
    const p = pointerPos(e);
    const layer = layerAt(p.x, p.y) || selectedLayer();
    if (!layer) return;
    e.preventDefault();
    if (layer.id !== state.selectedId) selectLayer(layer.id);
    if (layer.locked || layer.hidden) return;
    if (!wheelSnap) {
      pushHistory();
      wheelSnap = true;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { wheelSnap = false; }, 350);
    }
    layer.scale = clamp(layer.scale * Math.exp(-e.deltaY * 0.0014), 0.1, 8);
    if (e.shiftKey) layer.rot = (layer.rot || 0) - e.deltaY * 0.05;
    syncInspectorValues();
    draw();
  }, { passive: false });

  el.canvas.addEventListener("dblclick", (e) => {
    const p = pointerPos(e);
    const layer = layerAt(p.x, p.y);
    if (layer && layer.kind === "text") {
      selectLayer(layer.id);
      if (layer.locked) {
        hint(t("studio.layerLocked"));
        return;
      }
      openTextDialog(layer);
    }
  });

  window.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable) return;
    if (document.querySelector("dialog[open]")) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && state.selectedId) {
      e.preventDefault();
      const sel = selectedLayer();
      if (editBlocked(sel)) return;
      deleteSelected();
      return;
    }
    if (e.key === "Escape" && state.selectedId) {
      deselect();
      return;
    }
    const layer = selectedLayer();
    if (!layer) return;
    const step = e.shiftKey ? 0.02 : 0.005;
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      if (layer.locked || layer.hidden) {
        editBlocked(layer);
        return;
      }
      if (e.key === "ArrowLeft") layer.x = clamp(layer.x - step, -0.2, 1.2);
      if (e.key === "ArrowRight") layer.x = clamp(layer.x + step, -0.2, 1.2);
      if (e.key === "ArrowUp") layer.y = clamp(layer.y - step, -0.2, 1.2);
      if (e.key === "ArrowDown") layer.y = clamp(layer.y + step, -0.2, 1.2);
      draw();
      return;
    }
    if (e.key === "[" || e.key === "]") {
      e.preventDefault();
      pushHistory();
      const i = state.layers.findIndex((l) => l.id === layer.id);
      state.layers.splice(i, 1);
      state.layers.splice(e.key === "]" ? state.layers.length : 0, 0, layer);
      draw();
      renderLayerList();
    }
  });

  /* ── 07 · inspector controls ──────────────────────────────────────────── */

  function bindSlider(input, out, apply, format) {
    input.addEventListener("pointerdown", () => {
      const layer = selectedLayer();
      if (layer && !layer.locked && !layer.hidden) pushHistory();
    });
    input.addEventListener("input", () => {
      const layer = selectedLayer();
      if (!layer || layer.locked || layer.hidden) return;
      const value = Number(input.value);
      apply(layer, value);
      out.textContent = format ? format(value) : value;
      draw();
    });
  }

  bindSlider(el.sizeRange, el.sizeOut, (l, v) => { l.scale = v / 100; }, (v) => v + "%");
  bindSlider(el.rotRange, el.rotOut, (l, v) => { l.rot = v; }, (v) => v + "°");
  bindSlider(el.opRange, el.opOut, (l, v) => { l.opacity = v / 100; }, (v) => v + "%");

  el.borderToggle.addEventListener("change", () => {
    const layer = selectedLayer();
    if (!layer || layer.kind !== "sticker") return;
    if (editBlocked(layer)) {
      el.borderToggle.checked = !!layer.border;
      return;
    }
    pushHistory();
    layer.border = el.borderToggle.checked;
    draw();
    buzz(6);
  });

  el.dupBtn.addEventListener("click", duplicateSelected);
  el.delBtn.addEventListener("click", deleteSelected);
  el.flipBtn.addEventListener("click", () => {
    const layer = selectedLayer();
    if (!layer) return;
    if (editBlocked(layer)) return;
    pushHistory();
    layer.flip = (layer.flip || 1) * -1;
    draw();
  });
  el.frontBtn.addEventListener("click", () => {
    const layer = selectedLayer();
    if (!layer) return;
    pushHistory();
    state.layers = state.layers.filter((l) => l.id !== layer.id);
    state.layers.push(layer);
    draw();
    renderLayerList();
  });
  el.backBtn.addEventListener("click", () => {
    const layer = selectedLayer();
    if (!layer) return;
    pushHistory();
    state.layers = state.layers.filter((l) => l.id !== layer.id);
    state.layers.unshift(layer);
    draw();
    renderLayerList();
  });
  el.undoBtn.addEventListener("click", undo);
  el.redoBtn.addEventListener("click", redo);
  el.inspectorClose.addEventListener("click", () => el.inspector.classList.remove("is-mobile-open"));

  el.layerList.addEventListener("click", (e) => {
    const eye = e.target.closest("[data-visibility]");
    if (eye) {
      toggleLayerVisibility(eye.dataset.visibility);
      return;
    }
    const lock = e.target.closest("[data-lock]");
    if (lock) {
      toggleLayerLock(lock.dataset.lock);
      return;
    }
    const row = e.target.closest("[data-layer]");
    if (row) selectLayer(row.dataset.layer);
  });

  el.layerList.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const row = e.target.closest("[data-layer]");
    if (!row || e.target.closest("[data-lock]") || e.target.closest("[data-visibility]")) return;
    e.preventDefault();
    selectLayer(row.dataset.layer);
  });

  el.textSwatches.addEventListener("click", (e) => {
    const swatch = e.target.closest(".swatch");
    const layer = selectedLayer();
    if (!swatch || !layer || layer.kind !== "text") return;
    if (editBlocked(layer)) return;
    if (swatch.dataset.custom) {
      // Snapshot before the picker opens: every live tweak belongs to this edit.
      pushHistory();
      openTextCustom("layer", layer.color);
      return;
    }
    pushHistory();
    layer.color = swatch.dataset.color;
    draw();
    updateInspector();
  });

  /* ── 08 · photo input ─────────────────────────────────────────────────── */

  function updatePhotoUI() {
    const has = !!state.photo;
    el.stageEmpty.hidden = has;
    el.changePhotoBtn.hidden = !has;
    if (el.brushBtn) el.brushBtn.hidden = !has;
    if (el.stageRail) el.stageRail.hidden = !has;
    el.photoMeta.hidden = !has;
    el.exportBtn.disabled = !has;
    el.photoMeta.textContent = has ? state.photo.w + " × " + state.photo.h + " px" : "";
    if (has) {
      el.stageEmpty.style.opacity = "0";
      el.stageEmpty.style.pointerEvents = "none";
    } else {
      el.stageEmpty.style.opacity = "";
      el.stageEmpty.style.pointerEvents = "";
    }
  }

  function resetEditorLayers() {
    setBrush(false);
    state.layers = [];
    state.selectedId = null;
    state.history = [];
    state.future = [];
    updateHistoryButtons();
    updateInspector();
    draw();
  }

  async function loadSourceImage(file, cap) {
    let source = null;
    let objectUrl = "";
    if ("createImageBitmap" in window) {
      try {
        source = await createImageBitmap(file, { imageOrientation: "from-image" });
      } catch (_) {
        try { source = await createImageBitmap(file); } catch (_) { source = null; }
      }
    }
    if (!source) {
      objectUrl = URL.createObjectURL(file);
      source = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("decode"));
        img.src = objectUrl;
      });
    }
    const sw = source.width || source.naturalWidth;
    const sh = source.height || source.naturalHeight;
    const maxSide = cap || 3200;
    const k = Math.min(1, maxSide / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sw * k));
    canvas.height = Math.max(1, Math.round(sh * k));
    canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (source.close) source.close();
    return canvas;
  }

  async function handlePhotoFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      toast(t("studio.notImage"), "error");
      return;
    }
    if (file.size > MAX_PHOTO) {
      toast(t("studio.photoTooBig"), "error");
      return;
    }
    showBusy(true, t("common.loading"));
    try {
      const canvas = await loadSourceImage(file);
      state.photo = { img: canvas, w: canvas.width, h: canvas.height, name: file.name };
      resetEditorLayers();
      updatePhotoUI();
      await nextFrame();
      resizeCanvas();
      toast(t("studio.photoLoaded"), "", "image");
      if (state.pending) {
        const item = state.pending;
        state.pending = null;
        addStickerLayer(item, { x: 0.5, y: 0.5 });
      }
    } catch (err) {
      console.warn(err);
      toast(t("studio.notImage"), "error");
    } finally {
      showBusy(false);
      el.photoInput.value = "";
    }
  }

  el.pickPhotoBtn.addEventListener("click", () => el.photoInput.click());
  el.changePhotoBtn.addEventListener("click", () => el.photoInput.click());
  el.photoInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) handlePhotoFile(file);
  });

  document.addEventListener("dragover", (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
      e.preventDefault();
      el.stage.classList.add("is-drop");
    }
  });
  document.addEventListener("dragleave", () => el.stage.classList.remove("is-drop"));
  document.addEventListener("drop", (e) => {
    if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
    e.preventDefault();
    el.stage.classList.remove("is-drop");
    const file = e.dataTransfer.files[0];
    if (el.cutoutDialog.open) loadCutImage(file);
    else handlePhotoFile(file);
  });

  /* ── 08a · brush ──────────────────────────────────────────────────────── */

  const INK_CACHE_SIDE = 1280;
  const brushDraft = { color: "#ffd447", width: 0.012, erase: false, tip: "round" };

  function inkLayer() {
    return state.layers.find((l) => l.kind === "ink") || null;
  }

  // Stable pseudo-random in [0,1): glitter must land in the same spot on the
  // screen cache, after undo and in the full-size export.
  function inkNoise(seed, a, b) {
    const x = Math.sin((seed || 1) * 0.618 + a * 12.9898 + b * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function paintGlitter(g, stroke, w, h, lw, pts) {
    const seed = stroke.seed || 1;
    const step = Math.max(5, lw * 1.9);
    g.globalCompositeOperation = "source-over";
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i].x * w;
      const ay = pts[i].y * h;
      const bx = pts[i + 1].x * w;
      const by = pts[i + 1].y * h;
      const dist = Math.hypot(bx - ax, by - ay);
      const count = Math.max(1, Math.round(dist / step));
      for (let k = 0; k < count; k++) {
        const t = (k + inkNoise(seed, i, k)) / count;
        const px = ax + (bx - ax) * t;
        const py = ay + (by - ay) * t;
        const jx = (inkNoise(seed, i + 71, k) - 0.5) * lw * 1.5;
        const jy = (inkNoise(seed, i + 137, k) - 0.5) * lw * 1.5;
        const r = lw * (0.09 + inkNoise(seed, i + 211, k) * 0.13);
        g.fillStyle = inkNoise(seed, i + 307, k) > 0.55 ? stroke.color : "#fffdf6";
        g.beginPath();
        g.arc(px + jx, py + jy, Math.max(0.6, r), 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function paintInkStroke(g, stroke, w, h) {
    const base = (stroke.width || 0.012) * Math.min(w, h);
    const tip = stroke.tip || "round";
    // A marker is a felt-tip: wider, square ends, no taper.
    const lw = Math.max(1, tip === "marker" ? base * 1.35 : base);
    g.lineCap = tip === "marker" ? "square" : "round";
    g.lineJoin = tip === "marker" ? "miter" : "round";
    g.globalCompositeOperation = stroke.erase ? "destination-out" : "source-over";
    g.strokeStyle = stroke.color || "#ffd447";
    g.fillStyle = stroke.color || "#ffd447";
    g.lineWidth = lw;
    const pts = stroke.points;
    if (!pts || !pts.length) return;
    if (pts.length === 1) {
      g.beginPath();
      if (tip === "marker") g.rect(pts[0].x * w - lw / 2, pts[0].y * h - lw / 2, lw, lw);
      else g.arc(pts[0].x * w, pts[0].y * h, lw / 2, 0, Math.PI * 2);
      g.fill();
    } else {
      g.beginPath();
      g.moveTo(pts[0].x * w, pts[0].y * h);
      for (let i = 1; i < pts.length - 1; i++) {
        g.quadraticCurveTo(
          pts[i].x * w, pts[i].y * h,
          ((pts[i].x + pts[i + 1].x) / 2) * w, ((pts[i].y + pts[i + 1].y) / 2) * h
        );
      }
      const last = pts[pts.length - 1];
      g.lineTo(last.x * w, last.y * h);
      g.stroke();
      if (tip === "glitter" && !stroke.erase) paintGlitter(g, stroke, w, h, lw, pts);
    }
    g.globalCompositeOperation = "source-over";
  }

  function paintInkCanvas(strokes, w, h) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, w);
    canvas.height = Math.max(1, h);
    const g = canvas.getContext("2d");
    for (const stroke of strokes) paintInkStroke(g, stroke, canvas.width, canvas.height);
    return canvas;
  }

  let inkScratch = null;
  // Cache + the stroke still under the finger, so an erasing stroke is clipped
  // to the doodle instead of cutting into the photo behind it.
  function inkPendingCanvas(cache, stroke) {
    if (!inkScratch) inkScratch = document.createElement("canvas");
    if (inkScratch.width !== cache.width || inkScratch.height !== cache.height) {
      inkScratch.width = cache.width;
      inkScratch.height = cache.height;
    }
    const g = inkScratch.getContext("2d");
    g.clearRect(0, 0, inkScratch.width, inkScratch.height);
    g.drawImage(cache, 0, 0);
    paintInkStroke(g, stroke, inkScratch.width, inkScratch.height);
    return inkScratch;
  }

  // Screen cache: replay finished strokes at a capped size, then append new ones
  // as they land. Undo swaps in a fresh layer object, so the cache rebuilds.
  function inkCache(layer) {
    const photo = state.photo;
    const k = Math.min(1, INK_CACHE_SIDE / Math.max(photo.w, photo.h));
    const w = Math.max(1, Math.round(photo.w * k));
    const h = Math.max(1, Math.round(photo.h * k));
    const strokes = layer.strokes || [];
    let cache = layer._ink;
    if (cache && cache.width === w && cache.height === h && cache._count <= strokes.length) {
      if (cache._count === strokes.length) return cache;
      const g = cache.getContext("2d");
      for (let i = cache._count; i < strokes.length; i++) paintInkStroke(g, strokes[i], w, h);
      cache._count = strokes.length;
      return cache;
    }
    cache = paintInkCanvas(strokes, w, h);
    cache._count = strokes.length;
    layer._ink = cache;
    return cache;
  }

  function ensureInkLayer() {
    let layer = inkLayer();
    if (layer) return layer;
    if (!state.photo) return null;
    layer = {
      id: uid(),
      kind: "ink",
      name: t("brush.layer"),
      strokes: [],
      x: 0.5,
      y: 0.5,
      scale: 1,
      rot: 0,
      flip: 1,
      opacity: 1
    };
    state.layers.push(layer);
    state.selectedId = layer.id;
    state.controlsHidden = true;
    updateInspector();
    return layer;
  }

  function brushLocal(layer, p) {
    const c = layerPoint(layer);
    const a = -(layer.rot || 0) * Math.PI / 180;
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const lx = (dx * Math.cos(a) - dy * Math.sin(a)) / (layer.flip || 1);
    const ly = dx * Math.sin(a) + dy * Math.cos(a);
    const box = layerBox(layer);
    return {
      x: clamp(lx / box.w + 0.5, 0, 1),
      y: clamp(ly / box.h + 0.5, 0, 1)
    };
  }

  function brushBegin(p) {
    if (!state.photo) return;
    const existing = inkLayer();
    // Never paint into a layer the user locked or hid — the stroke would either
    // bypass the lock or vanish.
    if (existing && existing.locked) { hint(t("studio.layerLocked")); return; }
    if (existing && existing.hidden) { hint(t("studio.layerHidden")); return; }
    pushHistory();
    const layer = ensureInkLayer();
    if (!layer) return;
    state.brush.pending = {
      layerId: layer.id,
      stroke: {
        color: brushDraft.color,
        width: brushDraft.width,
        erase: brushDraft.erase,
        tip: brushDraft.tip,
        seed: (Math.random() * 100000) | 0,
        points: [brushLocal(layer, p)]
      }
    };
    draw();
  }

  function brushMove(p) {
    const pending = state.brush.pending;
    if (!pending) return;
    const layer = state.layers.find((l) => l.id === pending.layerId);
    if (!layer) return;
    const pts = pending.stroke.points;
    const pt = brushLocal(layer, p);
    const last = pts[pts.length - 1];
    const box = layerBox(layer);
    if (Math.hypot((pt.x - last.x) * box.w, (pt.y - last.y) * box.h) < 1.6) return;
    if (pts.length > 900) return;
    pts.push(pt);
    draw();
  }

  function brushCommit() {
    const pending = state.brush.pending;
    state.brush.pending = null;
    if (!pending) return;
    const layer = state.layers.find((l) => l.id === pending.layerId);
    if (!layer) return;
    layer.strokes.push(pending.stroke);
    renderLayerList();
    updateHistoryButtons();
    draw();
  }

  const RAINBOW = "conic-gradient(from 0deg, #ffd447, #ff7ab8, #b78bff, #6cc7ff, #3ed6c4, #7ee787, #ffd447)";

  // A colour that is not one of the presets lights the custom chip instead.
  function markCustom(btn, hex) {
    if (!btn) return;
    btn.style.setProperty("--sw", hex);
    btn.classList.add("is-active");
  }

  function paintBrushButtons() {
    let preset = false;
    if (el.brushColors) {
      $$(".brush-swatch", el.brushColors).forEach((b) => {
        const hit = (b.dataset.color || "").toLowerCase() === brushDraft.color.toLowerCase();
        if (hit) preset = true;
        b.classList.toggle("is-active", hit);
      });
    }
    if (el.brushCustomBtn) {
      el.brushCustomBtn.classList.toggle("is-active", !preset);
      el.brushCustomBtn.style.setProperty("--sw", preset ? RAINBOW : brushDraft.color);
    }
    if (el.brushDot) el.brushDot.style.background = brushDraft.erase ? "#3a3a44" : brushDraft.color;
    if (el.brushErase) {
      el.brushErase.setAttribute("aria-pressed", brushDraft.erase ? "true" : "false");
      el.brushErase.classList.toggle("is-active", brushDraft.erase);
    }
    if (el.brushTips) {
      $$(".tip-chip", el.brushTips).forEach((b) => {
        b.classList.toggle("is-active", b.dataset.tip === brushDraft.tip);
      });
    }
    if (el.brushSizeOut && el.brushSize) el.brushSizeOut.textContent = el.brushSize.value;
  }

  function showPalette(on) {
    if (el.brushBar) el.brushBar.hidden = !on;
    if (el.brushColorBtn) el.brushColorBtn.classList.toggle("is-active", !!on);
  }

  function setBrush(on, opts) {
    const next = !!on && !!state.photo;
    state.brush.on = next;
    state.brush.pending = null;
    // The palette rides along when brush mode starts, but closing it (X or the
    // colour chip) keeps the brush usable with the current colour.
    const wantPalette = opts && opts.palette !== undefined ? opts.palette : next;
    showPalette(next && !!wantPalette);
    if (el.brushBtn) {
      el.brushBtn.classList.toggle("is-active", next);
      el.brushBtn.setAttribute("aria-pressed", next ? "true" : "false");
    }
    el.stage.classList.toggle("is-brush", next);
    if (next) {
      deselect();
      const layer = inkLayer();
      if (layer) {
        state.selectedId = layer.id;
        state.controlsHidden = true;
        updateInspector();
      }
      hint(t("brush.hint"));
    }
    draw();
  }

  function clearInk() {
    const layer = inkLayer();
    if (!layer || !(layer.strokes || []).length) return;
    pushHistory();
    layer.strokes = [];
    layer._ink = null;
    renderLayerList();
    draw();
    updateInspector();
    toast(t("brush.cleared"));
    buzz(8);
  }

  if (el.brushBtn) el.brushBtn.addEventListener("click", () => setBrush(!state.brush.on));
  if (el.brushDone) el.brushDone.addEventListener("click", () => setBrush(false));
  if (el.brushClose) el.brushClose.addEventListener("click", () => showPalette(false));
  if (el.brushColorBtn) {
    el.brushColorBtn.addEventListener("click", () => {
      if (!state.photo) return;
      if (el.brushBar && !el.brushBar.hidden) {
        showPalette(false);
      } else {
        setBrush(true);
      }
      buzz(4);
    });
  }
  if (el.brushClear) el.brushClear.addEventListener("click", clearInk);
  if (el.brushErase) {
    el.brushErase.addEventListener("click", () => {
      brushDraft.erase = !brushDraft.erase;
      if (brushDraft.erase && !state.brush.on) setBrush(true);
      paintBrushButtons();
      buzz(4);
    });
  }
  if (el.brushTips) {
    el.brushTips.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tip]");
      if (!btn) return;
      brushDraft.tip = btn.dataset.tip;
      if (brushDraft.tip !== "round") brushDraft.erase = false;
      paintBrushButtons();
      buzz(4);
    });
  }
  if (el.brushColors) {
    el.brushColors.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-color]");
      if (!btn) return;
      brushDraft.color = btn.dataset.color;
      brushDraft.erase = false;
      paintBrushButtons();
      buzz(4);
    });
  }
  if (el.brushCustomBtn && el.brushCustomInput) {
    el.brushCustomBtn.addEventListener("click", () => {
      // The native picker needs a #rrggbb value; anything else starts from yellow.
      el.brushCustomInput.value = /^#[0-9a-f]{6}$/i.test(brushDraft.color) ? brushDraft.color : "#ffd447";
      el.brushCustomInput.click();
    });
    el.brushCustomInput.addEventListener("input", () => {
      brushDraft.color = el.brushCustomInput.value;
      brushDraft.erase = false;
      paintBrushButtons();
    });
  }
  if (el.brushSize) {
    el.brushSize.addEventListener("input", () => {
      brushDraft.width = clamp(Number(el.brushSize.value) / 1000, 0.002, 0.06);
      paintBrushButtons();
    });
  }

  /* ── 09 · sticker tray ────────────────────────────────────────────────── */

  function fullUrl(item) {
    if (item.blob) {
      if (!item._url) item._url = URL.createObjectURL(item.blob);
      return item._url;
    }
    return item.src;
  }

  function thumbSrc(item) {
    return item.thumb || fullUrl(item);
  }

  function trayItems() {
    if (state.trayCat === "community") return state.userStickers.filter((s) => s.published);
    if (state.trayCat === "yours") return state.userStickers;
    if (state.trayCat === "icons") return BUILTINS.filter((b) => b.pack === "icons");
    return BUILTINS.filter((b) => b.pack === "starter");
  }

  function makeTrayCard(item) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "sticker-card";
    card.dataset.id = item.id;
    card.title = item.name || "Sticker";
    const thumb = document.createElement("span");
    thumb.className = "thumb checker";
    const img = document.createElement("img");
    img.src = thumbSrc(item);
    img.alt = "";
    img.loading = "lazy";
    img.draggable = false;
    thumb.appendChild(img);
    const name = document.createElement("span");
    name.className = "card-name";
    name.textContent = item.name || "Sticker";
    card.append(thumb, name);
    if (item.official) {
      const dot = document.createElement("span");
      dot.className = "card-badge";
      dot.style.background = "#ffd447";
      card.appendChild(dot);
    } else if (item.published) {
      const dot = document.createElement("span");
      dot.className = "card-badge";
      card.appendChild(dot);
    }
    return card;
  }

  function makeActionCard(action, glyph, label) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "sticker-card make-card";
    card.dataset.action = action;
    const plus = document.createElement("span");
    plus.className = "plus";
    plus.textContent = glyph;
    const name = document.createElement("span");
    name.className = "card-name";
    name.textContent = label;
    card.append(plus, name);
    return card;
  }

  function emptyTrayNote(title, body) {
    const box = document.createElement("div");
    box.className = "tray-empty";
    const strong = document.createElement("strong");
    strong.textContent = title;
    const span = document.createElement("span");
    span.textContent = body;
    box.append(strong, span);
    return box;
  }

  function renderTrayCats() {
    const cats = [
      { id: "starter", label: t("tray.starter") },
      { id: "icons", label: t("tray.icons") },
      { id: "community", label: t("tray.community"), count: state.userStickers.filter((s) => s.published).length },
      { id: "yours", label: t("tray.yours"), count: state.userStickers.length }
    ];
    el.trayCats.innerHTML = "";
    for (const cat of cats) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cat" + (state.trayCat === cat.id ? " is-active" : "");
      b.dataset.cat = cat.id;
      b.textContent = cat.count ? cat.label + " " + cat.count : cat.label;
      el.trayCats.appendChild(b);
    }
  }

  function renderTray() {
    renderTrayCats();
    el.stickerTray.innerHTML = "";
    el.stickerTray.append(
      makeActionCard("make", "+", t("tray.make")),
      makeActionCard("text", "T", t("tray.text"))
    );
    const items = trayItems();
    if (!items.length) {
      const note = state.trayCat === "community"
        ? emptyTrayNote(t("tray.community"), t("tray.emptyCommunity"))
        : emptyTrayNote(t("tray.yours"), t("tray.emptyYours"));
      el.stickerTray.appendChild(note);
      return;
    }
    for (const item of items) el.stickerTray.appendChild(makeTrayCard(item));
  }

  el.trayCats.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    state.trayCat = btn.dataset.cat;
    renderTray();
  });

  el.stickerTray.addEventListener("click", (e) => {
    const action = e.target.closest("[data-action]");
    if (action) {
      if (action.dataset.action === "text") openTextDialog(null);
      else openCutout();
      return;
    }
    const card = e.target.closest("[data-id]");
    if (!card) return;
    const item = state.userStickers.find((s) => s.id === card.dataset.id) ||
      BUILTINS.find((b) => b.id === card.dataset.id);
    if (item) useSticker(item, false);
  });

  function useSticker(item, announce) {
    showView("studio");
    const result = addStickerLayer(item, { x: 0.5, y: 0.5 });
    if (result && announce) toast(t("discover.used"));
    closeDialog(el.previewDialog);
  }

  /* ── 10 · discover ────────────────────────────────────────────────────── */

  function isLiked(id) {
    return !!state.likes[id];
  }

  function likeCount(item) {
    return (item.likes || 0) + (isLiked(item.id) ? 1 : 0);
  }

  function discoverItems() {
    let items;
    if (state.discoverFilter === "official") items = BUILTINS.slice();
    else if (state.discoverFilter === "new") items = state.userStickers.filter((s) => s.published).slice();
    else if (state.discoverFilter === "mine") items = state.userStickers.slice();
    else items = BUILTINS.concat(state.userStickers.filter((s) => s.published));

    if (state.discoverFilter === "new") items.sort((a, b) => b.createdAt - a.createdAt);

    const q = state.search.trim().toLowerCase();
    if (q) {
      items = items.filter((item) => {
        const hay = [item.name, item.fandom, item.credit, (item.tags || []).join(" ")].join(" ").toLowerCase();
        return hay.includes(q);
      });
    }
    return items;
  }

  function tileFor(item) {
    const card = document.createElement("article");
    card.className = "sticker-tile";
    card.dataset.id = item.id;

    const stage = document.createElement("div");
    stage.className = "tile-stage checker";
    stage.dataset.preview = "1";
    const img = document.createElement("img");
    img.src = thumbSrc(item);
    img.alt = item.name || "Sticker";
    img.loading = "lazy";
    img.draggable = false;
    stage.appendChild(img);

    const badge = document.createElement("span");
    badge.className = "tile-badge" + (item.official ? "" : " mine");
    if (item.official) badge.textContent = t("discover.officialBadge");
    else if (state.discoverFilter === "mine" && !item.published) {
      badge.textContent = t("mine.draft");
      badge.style.background = "#8f8a99";
    } else {
      badge.textContent = t("discover.mineBadge");
    }
    stage.appendChild(badge);

    const like = document.createElement("button");
    like.type = "button";
    like.className = "tile-like" + (isLiked(item.id) ? " is-liked" : "");
    like.dataset.like = item.id;
    like.setAttribute("aria-label", isLiked(item.id) ? t("discover.unlike") : t("discover.like"));
    const heart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    heart.setAttribute("class", "ico");
    const huse = document.createElementNS("http://www.w3.org/2000/svg", "use");
    huse.setAttribute("href", "#i-heart");
    heart.appendChild(huse);
    like.appendChild(heart);
    stage.appendChild(like);

    const info = document.createElement("div");
    info.className = "tile-info";
    const copy = document.createElement("div");
    copy.style.minWidth = "0";
    const name = document.createElement("h3");
    name.className = "tile-name";
    name.textContent = item.name || "Sticker";
    const sub = document.createElement("p");
    sub.className = "tile-sub";
    const who = item.official ? t("discover.officialPack") : (item.fandom || t("discover.anon"));
    sub.textContent = who + " · ♥ " + likeCount(item);

    const use = document.createElement("button");
    use.type = "button";
    use.className = "tile-use";
    use.dataset.use = item.id;
    use.setAttribute("aria-label", t("discover.use"));
    const plus = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    plus.setAttribute("class", "ico");
    const puse = document.createElementNS("http://www.w3.org/2000/svg", "use");
    puse.setAttribute("href", "#i-plus");
    plus.appendChild(puse);
    use.appendChild(plus);

    copy.append(name, sub);
    info.append(copy, use);
    card.append(stage, info);
    return card;
  }

  function renderDiscover() {
    const items = discoverItems();
    el.discoverGrid.innerHTML = "";
    el.discoverEmpty.hidden = items.length > 0;
    for (const item of items) el.discoverGrid.appendChild(tileFor(item));
  }

  el.searchInput.addEventListener("input", () => {
    state.search = el.searchInput.value;
    renderDiscover();
  });

  el.discoverFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    state.discoverFilter = btn.dataset.filter;
    $$(".filter", el.discoverFilters).forEach((b) => b.classList.toggle("is-active", b === btn));
    renderDiscover();
  });

  el.discoverGrid.addEventListener("click", (e) => {
    const like = e.target.closest("[data-like]");
    if (like) {
      const id = like.dataset.like;
      state.likes[id] = state.likes[id] ? 0 : 1;
      prefSet("likes", JSON.stringify(state.likes));
      const y = window.scrollY;
      renderDiscover();
      window.scrollTo(0, y);
      buzz(8);
      return;
    }
    const use = e.target.closest("[data-use]");
    if (use) {
      const item = state.userStickers.find((s) => s.id === use.dataset.use) ||
        BUILTINS.find((b) => b.id === use.dataset.use);
      if (item) useSticker(item, true);
      return;
    }
    const tile = e.target.closest(".sticker-tile");
    if (!tile) return;
    const item = state.userStickers.find((s) => s.id === tile.dataset.id) ||
      BUILTINS.find((b) => b.id === tile.dataset.id);
    if (item) openPreview(item);
  });

  function openPreview(item) {
    state.previewItem = item;
    el.previewImg.src = item.blob ? fullUrl(item) : item.src;
    el.previewImg.alt = item.name || "Sticker";
    el.previewName.textContent = item.name || "Sticker";
    const bits = [];
    if (item.fandom) bits.push(item.fandom);
    if (item.tags && item.tags.length) bits.push(item.tags.slice(0, 3).map((x) => "#" + x).join(" "));
    el.previewMeta.textContent = bits.join(" · ");
    el.previewCredit.textContent = item.credit ? t("discover.by", { name: item.credit }) : t("discover.anon");
    el.previewUse.onclick = () => useSticker(item, true);
    openDialog(el.previewDialog);
  }

  /* ── 11 · my stickers ─────────────────────────────────────────────────── */

  function renderMine() {
    const items = state.userStickers;
    const published = items.filter((s) => s.published).length;
    const bytes = items.reduce((n, s) => n + (s.blob ? s.blob.size : 0), 0);
    el.mineStats.innerHTML = "";
    const pills = [
      { dot: "#ff7ab8", value: String(items.length), label: t("mine.statStickers") },
      { dot: "#ffd447", value: String(published), label: t("mine.published") },
      { dot: "#7ee787", value: bytesLabel(bytes), label: t("mine.statSize") }
    ];
    for (const p of pills) {
      const pill = document.createElement("span");
      pill.className = "stat-pill";
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = p.dot;
      const strong = document.createElement("strong");
      strong.textContent = p.value;
      const label = document.createElement("span");
      label.textContent = p.label;
      pill.append(dot, strong, label);
      el.mineStats.appendChild(pill);
    }
    el.mineGrid.innerHTML = "";
    el.mineEmpty.hidden = items.length > 0;
    if (!items.length) return;

    for (const item of items) {
      const card = document.createElement("article");
      card.className = "sticker-tile mine-tile";
      card.dataset.id = item.id;
      const stage = document.createElement("div");
      stage.className = "tile-stage checker";
      stage.dataset.preview = "1";
      const img = document.createElement("img");
      img.src = thumbSrc(item);
      img.alt = item.name;
      img.loading = "lazy";
      stage.appendChild(img);
      const badge = document.createElement("span");
      badge.className = "tile-badge" + (item.published ? "" : " mine");
      badge.textContent = item.published ? t("mine.published") : t("mine.draft");
      if (!item.published) badge.style.background = "#8f8a99";
      stage.appendChild(badge);

      const info = document.createElement("div");
      info.className = "tile-info";
      const copy = document.createElement("div");
      copy.style.minWidth = "0";
      const name = document.createElement("h3");
      name.className = "tile-name";
      name.textContent = item.name;
      const sub = document.createElement("p");
      sub.className = "tile-sub";
      sub.textContent = (item.fandom || "Anime") + " · " + (item.tags || []).slice(0, 2).map((x) => "#" + x).join(" ");
      copy.append(name, sub);

      const actions = document.createElement("div");
      actions.className = "tile-actions";
      const use = document.createElement("button");
      use.type = "button";
      use.className = "tile-mini";
      use.dataset.mineUse = item.id;
      use.setAttribute("aria-label", t("mine.use"));
      use.innerHTML = '<svg class="ico"><use href="#i-plus"/></svg>';
      const dl = document.createElement("button");
      dl.type = "button";
      dl.className = "tile-mini";
      dl.dataset.mineDownload = item.id;
      dl.setAttribute("aria-label", t("mine.download"));
      dl.innerHTML = '<svg class="ico"><use href="#i-download"/></svg>';
      const del = document.createElement("button");
      del.type = "button";
      del.className = "tile-mini danger";
      del.dataset.mineDelete = item.id;
      del.setAttribute("aria-label", t("mine.delete"));
      del.innerHTML = '<svg class="ico"><use href="#i-trash"/></svg>';
      actions.append(use, dl, del);
      info.append(copy, actions);
      card.append(stage, info);
      el.mineGrid.appendChild(card);
    }
  }

  el.mineGrid.addEventListener("click", (e) => {
    const use = e.target.closest("[data-mine-use]");
    if (use) {
      const item = state.userStickers.find((s) => s.id === use.dataset.mineUse);
      if (item) useSticker(item, false);
      return;
    }
    const dl = e.target.closest("[data-mine-download]");
    if (dl) {
      const item = state.userStickers.find((s) => s.id === dl.dataset.mineDownload);
      if (item && item.blob) downloadBlob(item.blob, slug(item.name) + ".png");
      return;
    }
    const del = e.target.closest("[data-mine-delete]");
    if (del) {
      const item = state.userStickers.find((s) => s.id === del.dataset.mineDelete);
      if (!item) return;
      askConfirm({
        title: t("confirm.deleteStickerTitle"),
        body: t("confirm.deleteStickerBody", { name: item.name }),
        yes: t("common.delete"),
        onYes: () => deleteUserSticker(item.id)
      });
      return;
    }
    const tile = e.target.closest(".sticker-tile");
    if (tile) {
      const item = state.userStickers.find((s) => s.id === tile.dataset.id);
      if (item) openPreview(item);
    }
  });

  async function deleteUserSticker(id) {
    const item = state.userStickers.find((s) => s.id === id);
    if (item && item._url) URL.revokeObjectURL(item._url);
    state.userStickers = state.userStickers.filter((s) => s.id !== id);
    await dbDel(id);
    if (state.previewItem && state.previewItem.id === id) closeDialog(el.previewDialog);
    renderTray();
    renderDiscover();
    renderMine();
    renderSettings();
    toast(t("mine.deleted"));
    broadcast();
  }

  /* ── navigation ───────────────────────────────────────────────────────── */

  function showView(name) {
    const allowed = ["studio", "discover", "mine", "settings"];
    if (!allowed.includes(name)) name = "studio";
    state.view = name;
    $$(".view").forEach((v) => v.classList.toggle("is-active", v.id === "view-" + name));
    $$(".navlink, .tab").forEach((b) => b.classList.toggle("is-active", b.dataset.nav === name));
    if (name === "discover") renderDiscover();
    if (name === "mine") renderMine();
    if (name === "settings") renderSettings();
    if (name === "studio") requestAnimationFrame(resizeCanvas);
    el.inspector.classList.remove("is-mobile-open");
    try { history.replaceState(null, "", "#" + name); } catch (_) {}
  }

  document.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-nav]");
    if (nav) {
      e.preventDefault();
      showView(nav.dataset.nav);
    }
  });

  function renderAll() {
    renderTray();
    renderDiscover();
    renderMine();
    renderSettings();
    updateInspector();
    updateHistoryButtons();
    updatePhotoUI();
  }

  /* ── 12 · cutout ──────────────────────────────────────────────────────── */

  const cut = {
    file: null,
    source: null,
    result: null,
    mode: "quick",
    style: "flat",
    ratio: 0,
    // Centre of the "No cut" crop, 0..1 of the source, plus how much of the
    // largest fitting rect it fills (1 = as big as the image allows). Only the
    // frame moves while dragging; the pixels are cut once, on release.
    pos: { x: 0.5, y: 0.5 },
    size: 1,
    cropUrl: "",
    scale: 1,
    busy: false,
    pendingRun: false,
    pendingSave: false,
    previewUrl: "",
    timer: 0
  };
  let aiModulePromise = null;
  const MIN_CROP = 0.18;

  function openCutout() {
    if (!state.account) {
      requestAccount("cutout");
      return;
    }
    if (!cut.source) resetCut();
    openDialog(el.cutoutDialog);
    syncCutView();
  }

  function resetCut() {
    clearTimeout(cut.timer);
    if (cut.previewUrl) URL.revokeObjectURL(cut.previewUrl);
    if (cut.cropUrl) URL.revokeObjectURL(cut.cropUrl);
    cut.file = null;
    cut.source = null;
    cut.result = null;
    cut.pos = { x: 0.5, y: 0.5 };
    cut.size = 1;
    cut.cropUrl = "";
    cut.scale = 1;
    cut.busy = false;
    cut.pendingRun = false;
    cut.pendingSave = false;
    cut.previewUrl = "";
    el.cutPreview.hidden = true;
    el.cutPreview.removeAttribute("src");
    if (el.cutCrop) el.cutCrop.hidden = true;
    if (el.cutCropImg) el.cutCropImg.removeAttribute("src");
    el.cutPlaceholder.hidden = false;
    el.cutSaveBtn.disabled = true;
    el.cutResetBtn.disabled = true;
    el.cutName.value = "";
    el.cutFandom.value = "";
    el.cutCredit.value = "";
    el.cutTags.value = "";
    el.cutPublish.checked = true;
    el.tolRange.value = "34";
    el.featherRange.value = "12";
    el.tolOut.textContent = "34";
    el.featherOut.textContent = "1.2";
    el.cutNote.textContent = t("cutout.note");
    el.cutNote.classList.remove("is-busy");
    paintModeButtons("quick");
    paintStyleButtons("flat");
    paintRatioButtons(0);
    cut.mode = "quick";
    cut.style = "flat";
    cut.ratio = 0;
  }

  function paintModeButtons(mode) {
    $$(".mode", el.cutoutDialog).forEach((b) => b.classList.toggle("is-active", b.dataset.mode === mode));
    el.cutSliders.style.display = mode === "quick" ? "" : "none";
    if (el.cutStyles) el.cutStyles.hidden = mode !== "quick";
    if (el.cutRatios) el.cutRatios.hidden = mode !== "whole";
    syncCutView();
  }

  function paintRatioButtons(ratio) {
    if (!el.cutRatioOpts) return;
    $$(".size-opt", el.cutRatioOpts).forEach((b) => {
      b.classList.toggle("is-active", (Number(b.dataset.ratio) || 0) === (Number(ratio) || 0));
    });
  }

  // Largest rect of a ratio that fits the source. cut.size scales it down.
  function fitRect(ratio) {
    const W = cut.source.width;
    const H = cut.source.height;
    const r = Number(ratio) || 0;
    if (!r) return { w: W, h: H };
    let w = W;
    let h = W / r;
    if (h > H) {
      h = H;
      w = H * r;
    }
    return { w, h };
  }

  function cropRect(ratio) {
    const src = cut.source;
    if (!src) return { x: 0, y: 0, w: 1, h: 1 };
    const W = src.width;
    const H = src.height;
    const r = Number(ratio) || 0;
    if (!r) return { x: 0, y: 0, w: W, h: H };
    const fit = fitRect(r);
    const w = clamp(fit.w * clamp(cut.size, MIN_CROP, 1), Math.min(48, fit.w), fit.w);
    const h = w / r;
    const x = clamp(Math.round(cut.pos.x * W - w / 2), 0, Math.max(0, W - w));
    const y = clamp(Math.round(cut.pos.y * H - h / 2), 0, Math.max(0, H - h));
    return { x, y, w, h };
  }

  // Resize from a corner: the opposite corner stays put and the ratio is kept.
  function resizeCrop(handle, startRect, dx, dy) {
    const W = cut.source.width;
    const H = cut.source.height;
    const ratio = Number(cut.ratio) || 1;
    const fit = fitRect(ratio);
    const ax = handle.includes("w") ? startRect.x + startRect.w : startRect.x;
    const ay = handle.includes("n") ? startRect.y + startRect.h : startRect.y;
    const w = startRect.w + (handle.includes("e") ? dx : -dx);
    // The anchor is the opposite corner, so the free space is the gap between
    // it and the edge the finger is pulling towards.
    const roomX = handle.includes("e") ? W - ax : ax;
    const roomY = handle.includes("n") ? ay : H - ay;
    const maxW = Math.min(roomX, roomY * ratio, fit.w);
    const minW = Math.min(maxW, Math.max(48, fit.w * MIN_CROP));
    const width = clamp(w, minW, maxW);
    const h = width / ratio;
    const x = handle.includes("w") ? ax - width : ax;
    const y = handle.includes("n") ? ay - h : ay;
    cut.size = clamp(width / fit.w, MIN_CROP, 1);
    cut.pos = { x: (x + w / 2) / W, y: (y + h / 2) / H };
    layoutCrop();
  }

  // Size the source preview to the checker and park the frame on the crop.
  function layoutCrop() {
    if (!cut.source || !el.cutCropBox || !el.cutChecker) return;
    const W = cut.source.width;
    const H = cut.source.height;
    // Measure the padded area of the overlay, not the checker: the hint sits
    // under the frame and must never be covered by the handles.
    const overlay = el.cutCrop;
    let availW = 0;
    let availH = 0;
    if (overlay) {
      const cs = getComputedStyle(overlay);
      availW = overlay.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      availH = overlay.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    }
    if (!(availW > 8 && availH > 8)) {
      const host = el.cutChecker.getBoundingClientRect();
      availW = host.width - 28;
      availH = host.height - 76;
    }
    const scale = Math.min(availW / W, availH / H);
    cut.scale = scale > 0 ? scale : 1;
    el.cutCropBox.style.width = Math.max(1, Math.round(W * cut.scale)) + "px";
    el.cutCropBox.style.height = Math.max(1, Math.round(H * cut.scale)) + "px";
    const r = cropRect(cut.ratio);
    const f = el.cutCropFrame;
    if (!f) return;
    f.style.left = Math.round(r.x * cut.scale) + "px";
    f.style.top = Math.round(r.y * cut.scale) + "px";
    f.style.width = Math.round(r.w * cut.scale) + "px";
    f.style.height = Math.round(r.h * cut.scale) + "px";
  }

  // The framing view only makes sense in "No cut" with a ratio picked.
  function syncCutView() {
    const on = cut.mode === "whole" && !!cut.source && Number(cut.ratio) > 0;
    if (el.cutCrop) el.cutCrop.hidden = !on;
    if (!on) {
      if (el.cutPreview && cut.result) el.cutPreview.hidden = false;
      return;
    }
    if (el.cutPreview) el.cutPreview.hidden = true;
    if (el.cutCropImg && cut.cropUrl && el.cutCropImg.getAttribute("src") !== cut.cropUrl) {
      el.cutCropImg.src = cut.cropUrl;
    }
    layoutCrop();
  }

  function moveCropBy(dx, dy) {
    if (!cut.source) return;
    const W = cut.source.width;
    const H = cut.source.height;
    const r = cropRect(cut.ratio);
    const halfX = r.w / 2 / W;
    const halfY = r.h / 2 / H;
    cut.pos.x = clamp(cut.pos.x + dx / W, halfX, 1 - halfX);
    cut.pos.y = clamp(cut.pos.y + dy / H, halfY, 1 - halfY);
    layoutCrop();
  }

  // "No cut": keep the whole picture, optionally centre-cropped to a ratio, and
  // turn it straight into a sticker. Nothing is erased or trimmed.
  async function runWhole(quiet) {
    if (!cut.source) return;
    if (cut.busy) { cut.pendingRun = true; return; }
    cut.busy = true;
    setCutBusy(true, t("cutout.cutting"));
    el.cutNote.classList.remove("is-busy");
    el.cutNote.textContent = t("cutout.wholeNote");
    await new Promise((r) => setTimeout(r, 60));
    try {
      const src = cut.source;
      const rect = cropRect(cut.ratio);
      const out = document.createElement("canvas");
      out.width = Math.max(1, Math.round(rect.w));
      out.height = Math.max(1, Math.round(rect.h));
      out.getContext("2d").drawImage(src, rect.x, rect.y, out.width, out.height, 0, 0, out.width, out.height);
      cut.result = out;
      await setCutPreview(out);
      syncCutView();
      el.cutSaveBtn.disabled = false;
      el.cutResetBtn.disabled = false;
      el.cutNote.textContent = t("cutout.wholeDone");
      if (!quiet) buzz(6);
    } catch (err) {
      console.warn(err);
      toast(t("common.error"), "error");
    } finally {
      cut.busy = false;
      setCutBusy(false);
      if (cut.pendingRun) {
        cut.pendingRun = false;
        if (cut.mode === "whole") runWhole();
        else if (cut.mode === "quick") runQuick(false);
      } else {
        flushPendingSave();
      }
    }
  }

  function paintStyleButtons(style) {
    if (!el.cutStyleOpts) return;
    $$(".cut-style", el.cutStyleOpts).forEach((b) => b.classList.toggle("is-active", b.dataset.cutstyle === style));
    if (el.cutStyleHint) {
      el.cutStyleHint.textContent = t(style === "outline" ? "cutout.styleOutlineHint" : "cutout.styleFlatHint");
    }
  }

  function setCutBusy(on, text) {
    el.cutBusy.hidden = !on;
    if (text) el.cutBusyText.textContent = text;
  }

  // Save pressed while a cut was still running: keep it instead of dropping it.
  function flushPendingSave() {
    if (!cut.pendingSave || cut.busy || !cut.result) return;
    cut.pendingSave = false;
    saveCutSticker();
  }

  function setCutPreview(canvas) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) return resolve();
        if (cut.previewUrl) URL.revokeObjectURL(cut.previewUrl);
        cut.previewUrl = URL.createObjectURL(blob);
        el.cutPreview.src = cut.previewUrl;
        el.cutPreview.hidden = false;
        el.cutPlaceholder.hidden = true;
        resolve();
      }, "image/png");
    });
  }

  async function loadCutImage(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return toast(t("studio.notImage"), "error");
    if (file.size > MAX_PHOTO) return toast(t("studio.photoTooBig"), "error");
    if (cut.busy) return;
    setCutBusy(true, t("cutout.cutting"));
    try {
      const canvas = await loadSourceImage(file, 1400);
      cut.file = file;
      cut.source = canvas;
      cut.result = null;
      cut.pos = { x: 0.5, y: 0.5 };
      cut.size = 1;
      if (cut.cropUrl) URL.revokeObjectURL(cut.cropUrl);
      cut.cropUrl = "";
      canvas.toBlob((blob) => {
        if (!blob || cut.source !== canvas) return;
        cut.cropUrl = URL.createObjectURL(blob);
        if (!el.cutCrop.hidden) syncCutView();
      }, "image/webp", 0.9);
      el.cutSaveBtn.disabled = true;
      el.cutResetBtn.disabled = false;
      if (!el.cutName.value.trim()) {
        el.cutName.value = safeText(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "), 40);
      }
      const wantAI = cut.mode === "ai";
      const wantWhole = cut.mode === "whole";
      if (wantWhole) {
        await runWhole();
      } else {
        await runQuick(false);
        if (wantAI) await runAI();
      }
    } catch (err) {
      console.warn(err);
      toast(t("common.error"), "error");
    } finally {
      setCutBusy(false);
      el.cutInput.value = "";
    }
  }

  function blurAlpha(src, w, h, r) {
    if (r <= 0) return src;
    const tmp = new Float32Array(src.length);
    const out = new Float32Array(src.length);
    const div = r * 2 + 1;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += src[row + clamp(k, 0, w - 1)];
      for (let x = 0; x < w; x++) {
        tmp[row + x] = sum / div;
        sum += src[row + clamp(x + r + 1, 0, w - 1)] - src[row + clamp(x - r, 0, w - 1)];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += tmp[clamp(k, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = sum / div;
        sum += tmp[clamp(y + r + 1, 0, h - 1) * w + x] - tmp[clamp(y - r, 0, h - 1) * w + x];
      }
    }
    return out;
  }

  function trimCanvas(canvas, pad) {
    const w = canvas.width;
    const h = canvas.height;
    const source = canvas.getContext("2d", { willReadFrequently: true });
    const image = source.getImageData(0, 0, w, h);
    const d = image.data;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX) return canvas;
    const p = pad == null ? 4 : pad;
    const x0 = Math.max(0, minX - p);
    const y0 = Math.max(0, minY - p);
    const x1 = Math.min(w, maxX + p + 1);
    const y1 = Math.min(h, maxY + p + 1);
    const out = document.createElement("canvas");
    out.width = Math.max(1, x1 - x0);
    out.height = Math.max(1, y1 - y0);
    out.getContext("2d").putImageData(source.getImageData(x0, y0, out.width, out.height), 0, 0);
    return out;
  }

  function borderPalette(d, w, h) {
    const buckets = new Map();
    const sample = (x, y) => {
      const i = (y * w + x) * 4;
      const key = ((d[i] >> 4) << 10) | ((d[i + 1] >> 4) << 5) | (d[i + 2] >> 4);
      const b = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
      b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2];
      buckets.set(key, b);
    };
    const step = Math.max(1, Math.round(Math.min(w, h) / 260));
    const inset = clamp(Math.round(Math.min(w, h) * 0.012), 1, 6);
    for (const off of [0, inset]) {
      const x0 = off, x1 = w - 1 - off, y0 = off, y1 = h - 1 - off;
      if (x1 <= x0 || y1 <= y0) continue;
      for (let x = x0; x <= x1; x += step) { sample(x, y0); sample(x, y1); }
      for (let y = y0; y <= y1; y += step) { sample(x0, y); sample(x1, y); }
    }
    const all = Array.from(buckets.values());
    const total = all.reduce((n, b) => n + b.n, 0) || 1;
    const palette = all
      .sort((a, b) => b.n - a.n)
      .slice(0, 9)
      .filter((b) => b.n > total * 0.006)
      .map((b) => ({ r: b.r / b.n, g: b.g / b.n, b: b.b / b.n, n: b.n }));
    if (!palette.length) palette.push({ r: 255, g: 255, b: 255, n: 1 });
    let ar = 0, ag = 0, ab = 0;
    for (const b of all) { ar += b.r; ag += b.g; ab += b.b; }
    const avg = { r: ar / total, g: ag / total, b: ab / total };
    return { palette, avg };
  }

  function chromaKeyFor(avg) {
    const max = Math.max(avg.r, avg.g, avg.b);
    const min = Math.min(avg.r, avg.g, avg.b);
    if (max < 72 || max - min < 24) return null;
    if (avg.g > avg.r * 1.12 && avg.g > avg.b * 1.12 && avg.g - Math.max(avg.r, avg.b) > 20) return "green";
    if (avg.b > avg.r * 1.18 && avg.b > avg.g * 1.08 && avg.b - Math.max(avg.r, avg.g) > 22) return "blue";
    return null;
  }

  function quickCut(source, tolerance, feather, style) {
    const w = source.width;
    const h = source.height;
    const sctx = source.getContext("2d", { willReadFrequently: true });
    const image = sctx.getImageData(0, 0, w, h);
    const d = image.data;
    const N = w * h;
    const tol = clamp(Number(tolerance) || 34, 1, 255);
    const outlineMode = style === "outline";

    const collected = borderPalette(d, w, h);
    const palette = collected.palette;
    const chroma = chromaKeyFor(collected.avg);

    const tol2 = tol * tol * 1.15;
    const chromaMin = Math.max(16, tol * 0.55);
    const near = (i) => {
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
      if (chroma === "green" && g - Math.max(r, b) >= chromaMin) return true;
      if (chroma === "blue" && b - Math.max(r, g) >= chromaMin) return true;
      for (let k = 0; k < palette.length; k++) {
        const p = palette[k];
        const dr = r - p.r, dg = g - p.g, db = b - p.b;
        // Weighted toward perceived brightness so skin and wood tones survive
        // a pale background without eating saturated hair colours.
        if (0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db <= tol2) return true;
      }
      return false;
    };

    // Outline-safe cut: treat the line art as a wall. The fill may only reach
    // background pixels connected to the border, and a small dilation closes
    // anti-aliased gaps in the outline so the white inside cannot leak out.
    let blocked = null;
    let blockedRadius = 0;
    if (outlineMode) {
      const avgLum = 0.299 * collected.avg.r + 0.587 * collected.avg.g + 0.114 * collected.avg.b;
      const lightBg = avgLum >= 118;
      const inkCut = Math.max(24, (lightBg ? avgLum : 255 - avgLum) * 0.34);
      blockedRadius = Math.min(2, Math.max(1, Math.round(Math.min(w, h) / 700)));
      blocked = new Uint8Array(N);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const lum = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
          const ink = lightBg ? lum < avgLum - inkCut : lum > avgLum + inkCut;
          if (!ink) continue;
          const y0 = Math.max(0, y - blockedRadius), y1 = Math.min(h - 1, y + blockedRadius);
          const x0 = Math.max(0, x - blockedRadius), x1 = Math.min(w - 1, x + blockedRadius);
          for (let yy = y0; yy <= y1; yy++) {
            const row = yy * w;
            for (let xx = x0; xx <= x1; xx++) blocked[row + xx] = 1;
          }
        }
      }
    }
    const canFill = (i) => near(i) && (!blocked || !blocked[i]);

    const mask = new Uint8Array(N);
    const queue = new Int32Array(N);
    let head = 0;
    let tail = 0;
    const seed = (i) => {
      if (!mask[i] && canFill(i)) { mask[i] = 1; queue[tail++] = i; }
    };
    for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }

    while (head < tail) {
      const i = queue[head++];
      const x = i % w;
      const y = (i / w) | 0;
      if (x > 0) seed(i - 1);
      if (x < w - 1) seed(i + 1);
      if (y > 0) seed(i - w);
      if (y < h - 1) seed(i + w);
    }

    // Recover the thin ring the barrier reserved, but never flood past it.
    if (blocked) {
      for (let pass = 0; pass < blockedRadius; pass++) {
        const add = [];
        for (let i = 0; i < N; i++) {
          if (mask[i] || !near(i)) continue;
          const x = i % w;
          const y = (i / w) | 0;
          if ((x > 0 && mask[i - 1]) || (x < w - 1 && mask[i + 1]) ||
              (y > 0 && mask[i - w]) || (y < h - 1 && mask[i + w])) add.push(i);
        }
        for (let k = 0; k < add.length; k++) mask[add[k]] = 1;
      }
    }

    let alpha = new Float32Array(N);
    for (let i = 0; i < N; i++) alpha[i] = mask[i] ? 0 : 1;
    const radius = clamp(Math.round(feather / 10), 0, 3);
    if (radius > 0) alpha = blurAlpha(alpha, w, h, radius);

    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const octx = out.getContext("2d");
    const result = octx.createImageData(w, h);
    const rd = result.data;
    const nearestBg = (r, g, b) => {
      let best = palette[0];
      let bd = Infinity;
      for (let k = 0; k < palette.length; k++) {
        const p = palette[k];
        const dr = r - p.r, dg = g - p.g, db = b - p.b;
        const dist = 0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db;
        if (dist < bd) { bd = dist; best = p; }
      }
      return best;
    };
    // A gradient backdrop needs a local colour, not the nearest global swatch.
    const localBg = (x, y, r, g, b) => {
      let n = 0, sr = 0, sg = 0, sb = 0;
      const y0 = Math.max(0, y - 2), y1 = Math.min(h - 1, y + 2);
      const x0 = Math.max(0, x - 2), x1 = Math.min(w - 1, x + 2);
      for (let yy = y0; yy <= y1; yy++) {
        for (let xx = x0; xx <= x1; xx++) {
          const j = yy * w + xx;
          if (!mask[j]) continue;
          n++; sr += d[j * 4]; sg += d[j * 4 + 1]; sb += d[j * 4 + 2];
        }
      }
      return n ? { r: sr / n, g: sg / n, b: sb / n } : nearestBg(r, g, b);
    };

    for (let i = 0; i < N; i++) {
      const x = i % w;
      const y = (i / w) | 0;
      let a = alpha[i];
      if (a <= 0.03) { rd[i * 4 + 3] = 0; continue; }
      // Sharpen the matte without killing the soft feather the slider adds.
      a = clamp((a - 0.10) / 0.80, 0, 1);
      a = a * a * (3 - 2 * a);
      if (a < 0.02) { rd[i * 4 + 3] = 0; continue; }
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
      let rr = r, gg = g, bb = b;
      if (a < 0.999) {
        const bg = localBg(x, y, r, g, b);
        const inv = 1 - a;
        rr = clamp((r - bg.r * inv) / a, 0, 255);
        gg = clamp((g - bg.g * inv) / a, 0, 255);
        bb = clamp((b - bg.b * inv) / a, 0, 255);
        // Despill the screen colour that survives on the anti-aliased edge.
        if (chroma === "green") {
          const cap = Math.max(rr, bb) + 8;
          if (gg > cap) gg = cap;
        } else if (chroma === "blue") {
          const cap = Math.max(rr, gg) + 8;
          if (bb > cap) bb = cap;
        }
      }
      rd[i * 4] = rr;
      rd[i * 4 + 1] = gg;
      rd[i * 4 + 2] = bb;
      rd[i * 4 + 3] = Math.round(a * 255);
    }
    octx.putImageData(result, 0, 0);
    return trimCanvas(out, 4);
  }

  // AI mattes are clean but often carry a pale fringe. Harden the alpha and
  // pull edge colours from the nearest solid pixel so the cut looks painted,
  // not stroked with the old background.
  function polishCutout(source) {
    const w = source.width;
    const h = source.height;
    const ctx = source.getContext("2d", { willReadFrequently: true });
    const image = ctx.getImageData(0, 0, w, h);
    const d = image.data;
    const N = w * h;
    const alpha = new Uint8ClampedArray(N);
    for (let i = 0; i < N; i++) {
      let a = d[i * 4 + 3];
      if (a < 12) a = 0;
      else if (a > 244) a = 255;
      else a = clamp(Math.round(((a / 255 - 0.05) / 0.88) * 255), 0, 255);
      alpha[i] = a;
    }

    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const octx = out.getContext("2d");
    const result = octx.createImageData(w, h);
    const rd = result.data;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const a = alpha[i];
        let r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
        if (a > 0 && a < 232) {
          let n = 0, sr = 0, sg = 0, sb = 0;
          for (let yy = Math.max(0, y - 2); yy <= Math.min(h - 1, y + 2); yy++) {
            for (let xx = Math.max(0, x - 2); xx <= Math.min(w - 1, x + 2); xx++) {
              const j = yy * w + xx;
              if (alpha[j] < 220) continue;
              n++; sr += d[j * 4]; sg += d[j * 4 + 1]; sb += d[j * 4 + 2];
            }
          }
          if (n) {
            const mix = (1 - a / 255) * 0.82;
            r = r + (sr / n - r) * mix;
            g = g + (sg / n - g) * mix;
            b = b + (sb / n - b) * mix;
          }
          // Generic screen-colour reminder for the last translucent pixels.
          if (g > Math.max(r, b) + 10) g = Math.max(r, b) + 8;
          if (b > Math.max(r, g) + 10) b = Math.max(r, g) + 8;
        }
        rd[i * 4] = r;
        rd[i * 4 + 1] = g;
        rd[i * 4 + 2] = b;
        rd[i * 4 + 3] = a;
      }
    }
    octx.putImageData(result, 0, 0);
    return trimCanvas(out, 6);
  }

  async function runQuick(announce) {
    if (!cut.source) return;
    if (cut.busy) { cut.pendingRun = true; return; }
    cut.busy = true;
    setCutBusy(true, t("cutout.cutting"));
    el.cutNote.classList.remove("is-busy");
    el.cutNote.textContent = t("cutout.note");
    await new Promise((r) => setTimeout(r, 70));
    try {
      const result = quickCut(cut.source, Number(el.tolRange.value), Number(el.featherRange.value), cut.style);
      cut.result = result;
      await setCutPreview(result);
      el.cutSaveBtn.disabled = false;
      el.cutResetBtn.disabled = false;
      el.cutNote.textContent = t("cutout.quickDone");
      if (announce) buzz(8);
    } catch (err) {
      console.warn(err);
      toast(t("common.error"), "error");
    } finally {
      cut.busy = false;
      setCutBusy(false);
      if (cut.pendingRun) {
        cut.pendingRun = false;
        runQuick(false);
      } else {
        flushPendingSave();
      }
    }
  }

  async function loadAIModule() {
    if (aiModulePromise) return aiModulePromise;
    aiModulePromise = (async () => {
      let lastErr = null;
      for (const url of AI_URLS) {
        try {
          const mod = await import(url);
          if (mod && typeof mod.removeBackground === "function") return mod;
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error("AI module unavailable");
    })();
    try {
      return await aiModulePromise;
    } catch (err) {
      aiModulePromise = null;
      throw err;
    }
  }

  function fallbackToQuick() {
    cut.mode = "quick";
    paintModeButtons("quick");
    if (cut.source && !cut.busy) runQuick(false);
  }

  async function runAI() {
    if (!cut.file) return toast(t("cutout.needImage"), "error");
    if (cut.busy) return;
    // Offline, the CDN import would sit on a network timeout before failing.
    if (navigator.onLine === false) {
      toast(t("cutout.aiOffline"), "error");
      fallbackToQuick();
      return;
    }
    cut.busy = true;
    setCutBusy(true, t("cutout.aiFirst"));
    el.cutNote.classList.add("is-busy");
    el.cutNote.textContent = t("cutout.tryAi");
    let failed = false;
    try {
      const mod = await loadAIModule();
      const blob = await mod.removeBackground(cut.file, {
        output: { format: "image/png" },
        progress: (key, current, total) => {
          if (total > 0) {
            const pct = clamp(Math.round((current / total) * 100), 0, 100);
            setCutBusy(true, t("cutout.aiLoading", { pct: pct }));
          } else {
            setCutBusy(true, t("cutout.tryAi"));
          }
        }
      });
      if (!blob) throw new Error("empty result");
      const bmp = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      canvas.getContext("2d").drawImage(bmp, 0, 0);
      if (bmp.close) bmp.close();
      cut.result = polishCutout(canvas);
      await setCutPreview(cut.result);
      el.cutSaveBtn.disabled = false;
      el.cutResetBtn.disabled = false;
      el.cutNote.classList.remove("is-busy");
      el.cutNote.textContent = t("cutout.done");
      paintModeButtons("ai");
      cut.mode = "ai";
      buzz(10);
    } catch (err) {
      console.warn("AI cut failed", err);
      failed = true;
    } finally {
      cut.busy = false;
      setCutBusy(false);
      if (failed) {
        toast(t("cutout.aiFail"), "error");
        el.cutNote.textContent = t("cutout.note");
        fallbackToQuick();
      }
    }
  }

  function makeThumb(canvas, max) {
    const side = max || 360;
    const k = Math.min(1, side / Math.max(canvas.width, canvas.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(canvas.width * k));
    c.height = Math.max(1, Math.round(canvas.height * k));
    c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height);
    let url = "";
    try { url = c.toDataURL("image/webp", 0.86); } catch (_) {}
    if (!url || url.indexOf("data:image/webp") !== 0) url = c.toDataURL("image/png");
    return url;
  }

  async function saveCutSticker() {
    if (!cut.result) return toast(t("cutout.needImage"), "error");
    const name = safeText(el.cutName.value, 40);
    if (!name) {
      el.cutName.focus();
      return toast(t("cutout.needName"), "error");
    }
    if (cut.busy) { cut.pendingSave = true; return; }
    cut.busy = true;
    setCutBusy(true, t("cutout.saving"));
    try {
      const blob = await canvasToBlob(cut.result, "image/png");
      if (!blob) throw new Error("No blob");
      const record = {
        id: uid(),
        name: name,
        fandom: safeText(el.cutFandom.value, 30),
        credit: safeText(el.cutCredit.value, 40),
        tags: el.cutTags.value.split(",").map((x) => safeText(x, 18).toLowerCase()).filter(Boolean).slice(0, 6),
        blob: blob,
        thumb: makeThumb(cut.result),
        createdAt: Date.now(),
        published: !!el.cutPublish.checked,
        likes: 0,
        base: 0.3,
        official: false
      };
      record.aspect = cut.result.width / cut.result.height;
      state.userStickers.unshift(record);
      await dbPut(record);
      state.trayCat = record.published ? "community" : "yours";
      if (cut.previewUrl) URL.revokeObjectURL(cut.previewUrl);
      cut.file = null;
      cut.source = null;
      cut.result = null;
      cut.previewUrl = "";
      el.cutPreview.hidden = true;
      el.cutPreview.removeAttribute("src");
      if (el.cutCrop) el.cutCrop.hidden = true;
      el.cutPlaceholder.hidden = false;
      el.cutSaveBtn.disabled = true;
      el.cutResetBtn.disabled = true;
      el.cutName.value = "";
      el.cutFandom.value = "";
      el.cutCredit.value = "";
      el.cutTags.value = "";
      closeDialog(el.cutoutDialog);
      showView("studio");
      renderAll();
      toast(record.published ? t("cutout.published") : t("cutout.saved"));
      buzz(14);
      broadcast();
    } catch (err) {
      console.warn(err);
      toast(t("common.error"), "error");
    } finally {
      cut.busy = false;
      setCutBusy(false);
    }
  }

  el.cutPickBtn.addEventListener("click", () => el.cutInput.click());
  el.cutInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) loadCutImage(file);
  });
  el.cutResetBtn.addEventListener("click", () => resetCut());
  el.cutSaveBtn.addEventListener("click", saveCutSticker);

  $$(".mode", el.cutoutDialog).forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.mode;
      if (mode === cut.mode && mode !== "ai") return;
      cut.mode = mode;
      paintModeButtons(mode);
      if (mode === "ai") runAI();
      else if (mode === "whole") runWhole();
      else runQuick(false);
    });
  });

  if (el.cutRatioOpts) {
    el.cutRatioOpts.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ratio]");
      if (!btn) return;
      cut.ratio = Number(btn.dataset.ratio) || 0;
      paintRatioButtons(cut.ratio);
      if (cut.mode === "whole" && cut.source) {
        // A run already in flight must not swallow the new ratio.
        if (cut.busy) cut.pendingRun = true;
        else runWhole();
      }
      syncCutView();
    });
  }

  // Move the crop frame. Dragging only touches CSS; the pixels are cut once
  // when the finger lifts, so a slow phone never renders a canvas per frame.
  if (el.cutCropBox) {
    let drag = null;
    const endDrag = () => {
      if (!drag) return;
      drag = null;
      runWhole(true);
    };
    el.cutCropBox.addEventListener("pointerdown", (e) => {
      if (!cut.source || el.cutCrop.hidden) return;
      const handle = e.target.closest("[data-handle]");
      drag = handle
        ? { mode: "resize", handle: handle.dataset.handle, x: e.clientX, y: e.clientY, rect: cropRect(cut.ratio) }
        : { mode: "move", x: e.clientX, y: e.clientY };
      try { el.cutCropBox.setPointerCapture(e.pointerId); } catch (_) {}
      el.cutCropBox.focus({ preventScroll: true });
      e.preventDefault();
    });
    el.cutCropBox.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) / cut.scale;
      const dy = (e.clientY - drag.y) / cut.scale;
      if (drag.mode === "resize") {
        // Measured from the rect captured on pointerdown, so the drag never drifts.
        resizeCrop(drag.handle, drag.rect, dx, dy);
      } else {
        moveCropBy(dx, dy);
        drag.x = e.clientX;
        drag.y = e.clientY;
      }
      e.preventDefault();
    });
    el.cutCropBox.addEventListener("pointerup", endDrag);
    el.cutCropBox.addEventListener("pointercancel", endDrag);
    el.cutCropBox.addEventListener("keydown", (e) => {
      if (!cut.source || el.cutCrop.hidden) return;
      const step = e.shiftKey ? 0.1 : 0.02;
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!dir) return;
      e.preventDefault();
      moveCropBy(dir[0] * cut.source.width * step, dir[1] * cut.source.height * step);
      runWhole(true);
    });
  }

  window.addEventListener("resize", () => {
    if (el.cutCrop && !el.cutCrop.hidden) layoutCrop();
  });

  $$(".cut-style", el.cutStyleOpts).forEach((btn) => {
    btn.addEventListener("click", () => {
      const style = btn.dataset.cutstyle;
      if (style === cut.style) return;
      cut.style = style;
      paintStyleButtons(style);
      if (cut.mode === "quick" && cut.source && !cut.busy) runQuick(false);
    });
  });

  function scheduleQuick() {
    el.tolOut.textContent = el.tolRange.value;
    el.featherOut.textContent = (Number(el.featherRange.value) / 10).toFixed(1);
    if (cut.mode !== "quick" || !cut.source) return;
    clearTimeout(cut.timer);
    cut.timer = setTimeout(() => runQuick(false), 140);
  }
  el.tolRange.addEventListener("input", scheduleQuick);
  el.featherRange.addEventListener("input", scheduleQuick);

  /* ── 13 · text layers ─────────────────────────────────────────────────── */

  const textDraft = { font: "display", color: "#f7f3ea", outline: true };

  function textDraftBase(text, font) {
    const probe = { text: text, font: font };
    const m = measureTextLayer(probe, 1000 * 0.16);
    let base = 0.16;
    if (m.w > 900) base *= 900 / m.w;
    return clamp(base, 0.045, 0.18);
  }

  function updateTextPreview() {
    const value = el.textContent.value.trim();
    const shown = value || t("text.ph");
    el.textPreview.textContent = shown;
    el.textPreview.className = "font-" + textDraft.font + (textDraft.outline ? "" : " no-outline");
    el.textPreview.style.color = textDraft.color;
    el.textCount.textContent = el.textContent.value.length + "/60";
  }

  function openTextDialog(layer) {
    if (layer && editBlocked(layer)) return;
    if (!layer && !state.photo) {
      toast(t("studio.selectFirst"));
      el.photoInput.click();
      return;
    }
    state.editingTextId = layer ? layer.id : null;
    textDraft.font = layer ? layer.font : "display";
    textDraft.color = layer ? layer.color : "#f7f3ea";
    textDraft.outline = layer ? layer.outline !== false : true;
    el.textContent.value = layer ? layer.text : "";
    el.textOutline.checked = textDraft.outline;
    $$(".font-opt", el.fontPicker).forEach((b) => b.classList.toggle("is-active", b.dataset.font === textDraft.font));
    let draftPreset = false;
    $$(".swatch", el.colorPicker).forEach((b) => {
      const hit = (b.dataset.color || "").toLowerCase() === textDraft.color.toLowerCase();
      if (hit) draftPreset = true;
      b.classList.toggle("is-active", hit);
    });
    const draftChip = el.colorPicker.querySelector(".swatch-custom");
    if (draftChip) {
      draftChip.classList.toggle("is-active", !draftPreset);
      draftChip.style.setProperty("--sw", draftPreset ? RAINBOW : textDraft.color);
    }
    loadFontFace(textDraft.font).then(updateTextPreview);
    el.textDialogTitle.textContent = t(layer ? "text.editTitle" : "text.title");
    el.textSaveBtn.querySelector("span").textContent = t(layer ? "text.update" : "text.add");
    updateTextPreview();
    openDialog(el.textDialog);
    // Focus right away: a deferred select() landed after the first keystrokes and
    // replaced them, dropping the start of the line ("DEATH" -> "EATH").
    el.textContent.focus();
    el.textContent.select();
  }

  el.textContent.addEventListener("input", updateTextPreview);
  el.fontPicker.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-font]");
    if (!btn) return;
    textDraft.font = btn.dataset.font;
    $$(".font-opt", el.fontPicker).forEach((b) => b.classList.toggle("is-active", b === btn));
    updateTextPreview();
    loadFontFace(textDraft.font).then(updateTextPreview);
  });
  el.colorPicker.addEventListener("click", (e) => {
    const custom = e.target.closest("[data-custom]");
    if (custom) {
      openTextCustom("draft", textDraft.color);
      return;
    }
    const btn = e.target.closest("[data-color]");
    if (!btn) return;
    textDraft.color = btn.dataset.color;
    $$(".swatch", el.colorPicker).forEach((b) => b.classList.toggle("is-active", b === btn));
    const chip = el.colorPicker.querySelector(".swatch-custom");
    if (chip) {
      chip.classList.remove("is-active");
      chip.style.setProperty("--sw", RAINBOW);
    }
    updateTextPreview();
  });

  // One native colour input serves both the dialog draft and the inspector row.
  let textCustomTarget = "draft";

  function openTextCustom(target, current) {
    textCustomTarget = target === "layer" ? "layer" : "draft";
    el.textCustomInput.value = /^#[0-9a-f]{6}$/i.test(current || "") ? current : "#ff7ab8";
    el.textCustomInput.click();
  }

  el.textCustomInput.addEventListener("input", () => {
    const hex = el.textCustomInput.value;
    if (textCustomTarget === "layer") {
      const layer = selectedLayer();
      if (!layer || layer.kind !== "text" || editBlocked(layer)) return;
      layer.color = hex;
      draw();
      updateInspector();
      return;
    }
    textDraft.color = hex;
    const chip = el.colorPicker.querySelector(".swatch-custom");
    if (chip) {
      $$(".swatch[data-color]", el.colorPicker).forEach((b) => b.classList.remove("is-active"));
      markCustom(chip, hex);
    }
    updateTextPreview();
  });
  el.textOutline.addEventListener("change", () => {
    textDraft.outline = el.textOutline.checked;
    updateTextPreview();
  });
  el.textSaveBtn.addEventListener("click", () => {
    const text = el.textContent.value.replace(/\s+$/g, "").replace(/^\s+/g, "");
    if (!text.trim()) {
      el.textContent.focus();
      return toast(t("text.needText"), "error");
    }
    if (state.editingTextId) {
      const layer = state.layers.find((l) => l.id === state.editingTextId && l.kind === "text");
      if (layer) {
        pushHistory();
        layer.text = text.slice(0, 60);
        layer.font = textDraft.font;
        layer.color = textDraft.color;
        layer.outline = textDraft.outline;
        layer.base = textDraftBase(layer.text, layer.font);
        selectLayer(layer.id);
        toast(t("text.updated"));
        buzz(8);
      }
    } else {
      if (state.layers.length >= MAX_LAYERS) {
        closeDialog(el.textDialog);
        return toast(t("studio.limitReached"), "error");
      }
      pushHistory();
      const layer = {
        id: uid(),
        kind: "text",
        text: text.slice(0, 60),
        font: textDraft.font,
        color: textDraft.color,
        outline: textDraft.outline,
        base: textDraftBase(text, textDraft.font),
        x: 0.5,
        y: 0.5,
        scale: 1,
        rot: 0,
        flip: 1,
        opacity: 1
      };
      state.layers.push(layer);
      state.selectedId = layer.id;
      state.controlsHidden = false;
      updateInspector();
      draw();
      toast(t("text.added"));
      buzz(8);
    }
    closeDialog(el.textDialog);
  });
  el.editTextBtn.addEventListener("click", () => {
    const layer = selectedLayer();
    if (layer && layer.kind === "text") openTextDialog(layer);
  });

  /* ── 14 · settings & data ─────────────────────────────────────────────── */

  const broadcastChannel = ("BroadcastChannel" in window) ? new BroadcastChannel("mesticker") : null;

  function broadcast() {
    try { if (broadcastChannel) broadcastChannel.postMessage({ type: "stickers" }); } catch (_) {}
  }

  /* ── 14a · local account ──────────────────────────────────────────────── */

  const ACCOUNT_KEY = "account";
  let onboardAvatarDraft = "";
  let accountRequest = "";

  function readAccount() {
    try {
      const raw = localStorage.getItem("mst." + ACCOUNT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.username) return null;
      return {
        username: String(parsed.username),
        name: String(parsed.name || parsed.username),
        bio: String(parsed.bio || ""),
        avatar: typeof parsed.avatar === "string" ? parsed.avatar : "",
        createdAt: Number(parsed.createdAt) || Date.now()
      };
    } catch (_) {
      return null;
    }
  }

  function persistAccount(account) {
    try {
      if (!account) localStorage.removeItem("mst." + ACCOUNT_KEY);
      else localStorage.setItem("mst." + ACCOUNT_KEY, JSON.stringify(account));
    } catch (_) {}
  }

  function normalizeUsername(raw) {
    return String(raw == null ? "" : raw).trim().replace(/^@+/, "").toLowerCase();
  }

  function usernameOk(value) {
    return /^[a-z0-9._]{3,20}$/.test(value);
  }

  function accountInitial(account) {
    if (!account) return "M";
    const source = (account.name || account.username || "M").trim();
    return (source.charAt(0) || "M").toUpperCase();
  }

  function paintAvatar(node, avatar, initial) {
    if (!node) return;
    if (avatar) {
      node.style.backgroundImage = 'url("' + String(avatar).replace(/"/g, "%22") + '")';
      node.textContent = "";
      node.classList.add("has-photo");
    } else {
      node.style.backgroundImage = "";
      node.textContent = initial || "?";
      node.classList.remove("has-photo");
    }
  }

  function joinedLabel(account) {
    if (!account || !account.createdAt) return "";
    let date = "";
    try {
      date = new Date(account.createdAt).toLocaleDateString(undefined, {
        year: "numeric", month: "short"
      });
    } catch (_) {
      date = "";
    }
    return date ? t("account.joined", { date: date }) : "";
  }

  function updateAccountUI() {
    const account = state.account;
    const initial = accountInitial(account);
    paintAvatar(el.accountAvatar, account && account.avatar, initial);
    paintAvatar(el.accountAvatarLg, account && account.avatar, initial);
    paintAvatar(el.onboardAvatar, onboardAvatarDraft || (account && account.avatar), initial);
    if (el.accountBtn) {
      el.accountBtn.setAttribute("title", t("account.header"));
      el.accountBtn.setAttribute("aria-label", t("account.header"));
    }
    if (el.accountDisplayName) el.accountDisplayName.textContent = account ? (account.name || account.username) : t("account.guest");
    if (el.accountHandle) el.accountHandle.textContent = account ? "@" + account.username : "";
    if (el.accountJoined) el.accountJoined.textContent = joinedLabel(account);
    if (el.accountStickerCount) el.accountStickerCount.textContent = String(state.userStickers.length);
    const fields = [
      [el.accName, account ? account.name : ""],
      [el.accUsername, account ? account.username : ""],
      [el.accBio, account ? account.bio : ""]
    ];
    for (const pair of fields) {
      const input = pair[0];
      if (input && document.activeElement !== input) input.value = pair[1] || "";
    }
  }

  function showOnboardError(message) {
    if (!el.onboardError) return;
    el.onboardError.textContent = message || "";
    el.onboardError.hidden = !message;
  }

  function requestAccount(intent) {
    if (state.account) return;
    accountRequest = intent || "";
    openOnboarding();
    if (el.onboardGateNote) {
      el.onboardGateNote.textContent = t("account.loginNeeded");
      el.onboardGateNote.hidden = false;
    }
    toast(t("account.loginNeeded"));
  }

  function openOnboarding() {
    if (!el.onboardDialog) return;
    onboardAvatarDraft = "";
    showOnboardError("");
    if (el.onboardGateNote) el.onboardGateNote.hidden = true;
    el.onboardUsername.value = "";
    el.onboardName.value = "";
    el.onboardBio.value = "";
    updateAccountUI();
    if (!el.onboardDialog.open) openDialog(el.onboardDialog);
    setTimeout(() => { try { el.onboardUsername.focus(); } catch (_) {} }, 80);
  }

  el.onboardDialog.addEventListener("close", () => {
    // A native close event can land after the dialog was reopened by another
    // tap. Ignore that stale event instead of wiping the new intent.
    if (el.onboardDialog.open) return;
    // Dismissing the prompt must cancel a pending "make sticker" tap, otherwise
    // a later manual sign-up would unexpectedly open the cutout dialog.
    if (!state.account) accountRequest = "";
    if (el.onboardGateNote) el.onboardGateNote.hidden = true;
    showOnboardError("");
  });

  /* ── optional tutorial ─────────────────────────────────────────────────── */

  // Step art comes straight from the printed guide: nine screenshots of the
  // studio, with a localized sticky note placed where the tap belongs. The
  // coordinates are percentages of the screenshot box, so they scale.
  const TUTORIAL_STEPS = [
    { img: "step-1", key: "tutorial.step1", callout: [50, 80], mark: [50, 70.5, 27, 8] },
    { img: "step-2", key: "tutorial.step2", callout: [32, 68], mark: [79, 71, 21, 27] },
    { img: "step-3", key: "tutorial.step3", callout: [50, 57], arrow: [50, 68] },
    { img: "step-4", key: "tutorial.step4", callout: [49, 55], mark: [24, 76, 21, 18] },
    { img: "step-5", key: "tutorial.step5", callout: [37, 62], mark: [70, 37, 16, 18] },
    { img: "step-6", key: "tutorial.step6", callout: [48, 55] },
    { img: "step-7", key: "tutorial.step7", callout: [68, 24], mark: [88.5, 12, 11, 10] },
    { img: "step-8", key: "tutorial.step8", callout: [50, 46], mark: [50, 55.5, 88, 13] },
    { img: "step-9", key: "tutorial.step9", callout: [50, 84] }
  ];
  let tutIndex = 0;

  function renderTutorial() {
    if (!el.tutorialDialog || !TUTORIAL_STEPS.length) return;
    tutIndex = clamp(tutIndex, 0, TUTORIAL_STEPS.length - 1);
    const step = TUTORIAL_STEPS[tutIndex];
    const shot = "assets/tutorial/" + step.img + ".webp";
    if (el.tutShot.getAttribute("src") !== shot) el.tutShot.setAttribute("src", shot);
    el.tutShot.alt = t(step.key + ".title");
    el.tutStep.textContent = t("tutorial.progress", { n: tutIndex + 1, total: TUTORIAL_STEPS.length });
    el.tutCallout.textContent = t(step.key + ".chip");
    el.tutCallout.style.setProperty("--cx", step.callout[0] + "%");
    el.tutCallout.style.setProperty("--cy", step.callout[1] + "%");
    if (step.mark) {
      el.tutMark.hidden = false;
      el.tutMark.style.setProperty("--mx", step.mark[0] + "%");
      el.tutMark.style.setProperty("--my", step.mark[1] + "%");
      el.tutMark.style.setProperty("--mw", step.mark[2] + "%");
      el.tutMark.style.setProperty("--mh", step.mark[3] + "%");
    } else {
      el.tutMark.hidden = true;
    }
    if (step.arrow) {
      // SVG elements have no IDL `hidden`, so toggle the attribute itself.
      el.tutArrow.removeAttribute("hidden");
      el.tutArrow.style.setProperty("--ax", step.arrow[0] + "%");
      el.tutArrow.style.setProperty("--ay", step.arrow[1] + "%");
    } else {
      el.tutArrow.setAttribute("hidden", "");
    }
    el.tutStepTitle.textContent = t(step.key + ".title");
    el.tutStepBody.textContent = t(step.key + ".body");
    // The last step is a full stop: no Back/Next, just the sheet's X. Swiping
    // and the arrow keys still step back if someone wants another look.
    const last = tutIndex === TUTORIAL_STEPS.length - 1;
    if (el.tutActions) el.tutActions.hidden = last;
    if (el.tutorialDialog) el.tutorialDialog.classList.toggle("is-last", last);
    el.tutBack.disabled = tutIndex === 0;
    el.tutNext.textContent = t("tutorial.next");
    el.tutDots.replaceChildren(...TUTORIAL_STEPS.map((_, i) => {
      const dot = document.createElement("span");
      dot.className = "tut-dot" + (i === tutIndex ? " is-active" : "");
      return dot;
    }));
    el.tutBody.scrollTop = 0;
  }

  function openTutorial(step) {
    const wanted = Number(step);
    tutIndex = Number.isFinite(wanted) ? clamp(wanted, 0, TUTORIAL_STEPS.length - 1) : 0;
    renderTutorial();
    openDialog(el.tutorialDialog);
    // Nine screenshots, about 200 KB in total: warm them once so stepping
    // through the guide never shows an empty frame.
    for (const item of TUTORIAL_STEPS) {
      const img = new Image();
      img.src = "assets/tutorial/" + item.img + ".webp";
    }
  }

  function tutorialGo(delta) {
    const next = clamp(tutIndex + delta, 0, TUTORIAL_STEPS.length - 1);
    if (next === tutIndex) return;
    tutIndex = next;
    renderTutorial();
  }

  if (el.tutorialBtn) el.tutorialBtn.addEventListener("click", () => openTutorial(0));
  if (el.tutBack) el.tutBack.addEventListener("click", () => tutorialGo(-1));
  if (el.tutNext) {
    el.tutNext.addEventListener("click", () => {
      if (tutIndex < TUTORIAL_STEPS.length - 1) tutorialGo(1);
    });
  }
  if (el.tutBody) {
    let swipeX = null;
    el.tutBody.addEventListener("pointerdown", (e) => { swipeX = e.clientX; });
    el.tutBody.addEventListener("pointerup", (e) => {
      if (swipeX == null) return;
      const dx = e.clientX - swipeX;
      swipeX = null;
      if (Math.abs(dx) > 46) tutorialGo(dx < 0 ? 1 : -1);
    });
    el.tutBody.addEventListener("pointercancel", () => { swipeX = null; });
  }
  if (el.tutorialDialog) {
    el.tutorialDialog.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); tutorialGo(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); tutorialGo(-1); }
    });
  }

  function createLocalAccount(data) {
    const o = data || {};
    const username = normalizeUsername(o.username != null ? o.username : el.onboardUsername.value);
    if (!usernameOk(username)) {
      showOnboardError(t("account.errUsername"));
      try { el.onboardUsername.focus(); } catch (_) {}
      return null;
    }
    const name = safeText(o.name != null ? o.name : el.onboardName.value, 30) || username;
    const intent = accountRequest;
    accountRequest = "";
    const account = {
      username: username,
      name: name,
      bio: safeText(o.bio != null ? o.bio : el.onboardBio.value, 80),
      avatar: o.avatar != null ? o.avatar : onboardAvatarDraft,
      createdAt: Number(o.createdAt) || Date.now()
    };
    state.account = account;
    persistAccount(account);
    onboardAvatarDraft = "";
    updateAccountUI();
    closeDialog(el.onboardDialog);
    if (el.onboardUsername) el.onboardUsername.blur();
    toast(t("account.created", { name: name }));
    buzz(12);
    // The tap that opened the sign-up sheet was really a "make sticker" tap.
    if (intent === "cutout") setTimeout(openCutout, 80);
    return account;
  }

  function completeOnboarding(data) {
    if (state.account) {
      closeDialog(el.onboardDialog);
      return state.account;
    }
    return createLocalAccount(data || { username: "studio" });
  }

  function readAvatarFile(file, done) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return toast(t("studio.notImage"), "error");
    if (file.size > 8 * 1024 * 1024) return toast(t("studio.photoTooBig"), "error");
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const side = 192;
        const canvas = document.createElement("canvas");
        canvas.width = side;
        canvas.height = side;
        const g = canvas.getContext("2d");
        const crop = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const sx = ((img.naturalWidth || img.width) - crop) / 2;
        const sy = ((img.naturalHeight || img.height) - crop) / 2;
        g.drawImage(img, sx, sy, crop, crop, 0, 0, side, side);
        let dataUrl = canvas.toDataURL("image/webp", 0.86);
        if (!dataUrl || dataUrl.indexOf("data:image/webp") !== 0) dataUrl = canvas.toDataURL("image/jpeg", 0.86);
        done(dataUrl);
      } catch (err) {
        console.warn(err);
        toast(t("common.error"), "error");
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast(t("studio.notImage"), "error");
    };
    img.src = url;
  }

  function saveAccountSettings() {
    const account = state.account;
    if (!account) {
      openOnboarding();
      return;
    }
    const username = normalizeUsername(el.accUsername.value);
    if (!usernameOk(username)) {
      toast(t("account.errUsername"), "error");
      try { el.accUsername.focus(); } catch (_) {}
      return;
    }
    account.username = username;
    account.name = safeText(el.accName.value, 30) || username;
    account.bio = safeText(el.accBio.value, 80);
    persistAccount(account);
    updateAccountUI();
    toast(t("account.saved"));
    buzz(8);
  }

  function appShareUrl() {
    try {
      const url = new URL(location.href);
      if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/.test(url.hostname)) {
        return "https://mesticker-studio.vercel.app/";
      }
      url.hash = "";
      url.search = "";
      return url.href;
    } catch (_) {
      return "https://mesticker-studio.vercel.app/";
    }
  }

  function fallbackCopy(text) {
    try {
      const box = document.createElement("textarea");
      box.value = text;
      box.setAttribute("readonly", "");
      box.style.position = "fixed";
      box.style.opacity = "0";
      document.body.appendChild(box);
      box.select();
      const copied = document.execCommand("copy");
      box.remove();
      return copied;
    } catch (_) {
      return false;
    }
  }

  async function copyAppLink(quiet) {
    const url = appShareUrl();
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch (_) {}
    if (!copied) copied = fallbackCopy(url);
    if (!quiet) {
      toast(t(copied ? "settings.linkCopied" : "settings.copyFail"), copied ? "" : "error");
      if (copied) buzz(8);
    }
    return copied;
  }

  async function shareAppLink() {
    const url = appShareUrl();
    const payload = {
      title: "meSticker",
      text: t("settings.shareText"),
      url: url
    };
    if (navigator.share) {
      try {
        await navigator.share(payload);
        return true;
      } catch (err) {
        if (err && err.name === "AbortError") return false;
      }
    }
    return copyAppLink();
  }

  el.shareAppBtn.addEventListener("click", () => { shareAppLink(); });
  el.copyLinkBtn.addEventListener("click", () => { copyAppLink(); });

  /* ── feedback ─────────────────────────────────────────────────────────── */

  const feedbackDraft = { rating: 0, type: "idea", message: "", contact: "" };

  // Uploading to a server would need a backend and a privacy story. A mailto
  // keeps the promise: nothing leaves the device until the user hits send in
  // their own mail app.
  function feedbackTypeLabel(type) {
    return t("feedback.type" + type.charAt(0).toUpperCase() + type.slice(1));
  }

  function syncFeedback() {
    if (el.feedbackMessage) feedbackDraft.message = el.feedbackMessage.value.trim();
    if (el.feedbackContact) feedbackDraft.contact = el.feedbackContact.value.trim();
  }

  function feedbackBody() {
    syncFeedback();
    const lines = [
      feedbackTypeLabel(feedbackDraft.type) + " · " +
        (feedbackDraft.rating ? feedbackDraft.rating + "/5" : t("feedback.ratingNone")),
      "",
      feedbackDraft.message
    ];
    if (feedbackDraft.contact) lines.push("", t("feedback.contact") + ": " + feedbackDraft.contact);
    lines.push("", "meSticker " + VERSION + " · " + (window.getLanguage ? window.getLanguage() : "en"));
    return lines.join("\n");
  }

  function feedbackMailto() {
    const subject =
      "meSticker feedback — " + feedbackTypeLabel(feedbackDraft.type) +
      (feedbackDraft.rating ? " " + feedbackDraft.rating + "/5" : "");
    return "mailto:" + FEEDBACK_EMAIL +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(feedbackBody());
  }

  function paintFeedback() {
    if (!el.feedbackDialog) return;
    if (el.feedbackStars) {
      $$(".star-btn", el.feedbackStars).forEach((b) => {
        const value = Number(b.dataset.rating);
        b.classList.toggle("is-on", value <= feedbackDraft.rating);
        b.setAttribute("aria-pressed", String(value === feedbackDraft.rating));
      });
    }
    if (el.feedbackRatingOut) {
      el.feedbackRatingOut.textContent = feedbackDraft.rating
        ? feedbackDraft.rating + "/5"
        : t("feedback.ratingNone");
    }
    if (el.feedbackTypes) {
      $$(".type-chip", el.feedbackTypes).forEach((b) => {
        const on = b.dataset.type === feedbackDraft.type;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });
    }
    if (el.feedbackCount) el.feedbackCount.textContent = feedbackDraft.message.length + "/400";
    if (el.feedbackSend) el.feedbackSend.disabled = !feedbackDraft.message.trim();
    // A dim button with no explanation reads as broken. Spell out why it is
    // locked, and drop the note the moment there is something to send.
    if (el.feedbackHint) el.feedbackHint.hidden = !!feedbackDraft.message.trim();
  }

  function openFeedback() {
    if (!el.feedbackDialog) return;
    if (!el.feedbackDialog.open) {
      feedbackDraft.rating = 0;
      feedbackDraft.type = "idea";
      feedbackDraft.message = "";
      feedbackDraft.contact = "";
      if (el.feedbackMessage) el.feedbackMessage.value = "";
      if (el.feedbackContact) el.feedbackContact.value = "";
    }
    if (el.feedbackTo) el.feedbackTo.textContent = FEEDBACK_EMAIL;
    paintFeedback();
    openDialog(el.feedbackDialog);
    try { el.feedbackMessage.focus(); } catch (_) {}
  }

  function sendFeedback() {
    syncFeedback();
    if (!feedbackDraft.message) {
      hint(t("feedback.needMessage"));
      try { el.feedbackMessage.focus(); } catch (_) {}
      return;
    }
    // A real anchor click keeps the browser's protocol handler happy, and it
    // still counts as a user gesture because this runs inside the click.
    const a = document.createElement("a");
    a.href = feedbackMailto();
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast(t("feedback.opening"));
    closeDialog(el.feedbackDialog);
    buzz(8);
  }

  if (el.feedbackBtn) el.feedbackBtn.addEventListener("click", openFeedback);
  if (el.feedbackBtn2) el.feedbackBtn2.addEventListener("click", openFeedback);
  if (el.feedbackStars) {
    el.feedbackStars.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-rating]");
      if (!btn) return;
      const value = Number(btn.dataset.rating);
      // Tapping the star you already picked clears the rating.
      feedbackDraft.rating = feedbackDraft.rating === value ? 0 : value;
      paintFeedback();
      buzz(4);
    });
  }
  if (el.feedbackTypes) {
    el.feedbackTypes.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-type]");
      if (!btn) return;
      feedbackDraft.type = btn.dataset.type;
      paintFeedback();
      buzz(4);
    });
  }
  if (el.feedbackMessage) {
    el.feedbackMessage.addEventListener("input", () => {
      feedbackDraft.message = el.feedbackMessage.value;
      paintFeedback();
    });
  }
  if (el.feedbackSend) el.feedbackSend.addEventListener("click", sendFeedback);

  el.accountBtn.addEventListener("click", () => {
    if (!state.account) {
      openOnboarding();
      return;
    }
    showView("settings");
    setTimeout(() => {
      try { el.accountPanel.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (_) {}
    }, 90);
  });

  el.accSave.addEventListener("click", saveAccountSettings);

  el.accSignOut.addEventListener("click", () => {
    if (!state.account) return openOnboarding();
    askConfirm({
      title: t("account.signOutTitle"),
      body: t("account.signOutBody"),
      yes: t("account.signOut"),
      onYes: () => {
        state.account = null;
        persistAccount(null);
        updateAccountUI();
        openOnboarding();
      }
    });
  });

  el.accAvatarBtn.addEventListener("click", () => el.accAvatarInput.click());
  el.accAvatarInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      readAvatarFile(file, (dataUrl) => {
        if (!state.account) return;
        state.account.avatar = dataUrl;
        persistAccount(state.account);
        updateAccountUI();
        toast(t("account.saved"));
      });
    }
    el.accAvatarInput.value = "";
  });

  el.onboardAvatarBtn.addEventListener("click", () => el.onboardAvatarInput.click());
  el.onboardAvatarInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      readAvatarFile(file, (dataUrl) => {
        onboardAvatarDraft = dataUrl;
        updateAccountUI();
      });
    }
    el.onboardAvatarInput.value = "";
  });

  el.onboardCreate.addEventListener("click", () => {
    const account = createLocalAccount();
    if (account) showView("studio");
  });

  [el.onboardUsername, el.onboardName, el.onboardBio].forEach((input) => {
    input.addEventListener("input", () => {
      if (!el.onboardError.hidden) showOnboardError("");
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        el.onboardCreate.click();
      }
    });
  });

  async function loadUserStickers() {
    const all = await dbAll();
    const byId = new Map(state.userStickers.map((s) => [s.id, s]));
    state.userStickers = all.map((s) => ({ ...s, _url: (byId.get(s.id) || {})._url || "" }));
  }

  async function renderSettings() {
    el.promoToggle.checked = state.promo;
    el.hapticsToggle.checked = state.haptics;
    el.stickerCount.textContent = String(state.userStickers.length);
    updateAccountUI();
    if (el.shareUrl) el.shareUrl.textContent = appShareUrl();
    const installable = !!state.installPrompt;
    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
      (navigator.standalone === true);
    el.installBtn2.disabled = !installable;
    if (el.installState) {
      el.installState.textContent = standalone
        ? t("settings.installed")
        : installable ? "" : t("settings.installUnavailable");
    }
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        el.storageUsed.textContent = bytesLabel(est.usage || 0);
      } else {
        el.storageUsed.textContent = "—";
      }
    } catch (_) {
      el.storageUsed.textContent = "—";
    }
  }

  function buildLangGrid() {
    el.langGrid.innerHTML = "";
    for (const code of (window.LANG_ORDER || ["en"])) {
      const meta = window.I18N.langs[code];
      if (!meta) continue;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lang-opt" + (window.getLanguage() === code ? " is-active" : "");
      b.dataset.lang = code;
      const native = document.createElement("span");
      native.className = "native";
      native.textContent = meta.native;
      const english = document.createElement("span");
      english.className = "english";
      english.textContent = meta.name;
      const flag = document.createElement("span");
      flag.className = "lang-code";
      flag.textContent = meta.flag;
      b.append(native, english, flag);
      el.langGrid.appendChild(b);
    }
  }

  el.langGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-lang]");
    if (!btn) return;
    // `setLanguage` dispatches mst:lang, which rebuilds this grid. Do not hold
    // on to the clicked node: it is detached by that rebuild.
    setLanguage(btn.dataset.lang, { toast: true });
  });

  el.promoToggle.addEventListener("change", () => {
    state.promo = el.promoToggle.checked;
    prefSet("promo", state.promo ? "1" : "0");
    toast(t(state.promo ? "settings.promoOn" : "settings.promoOff"));
  });

  el.hapticsToggle.addEventListener("change", () => {
    state.haptics = el.hapticsToggle.checked;
    prefSet("haptics", state.haptics ? "1" : "0");
    if (state.haptics) buzz(12);
  });

  el.clearMineBtn.addEventListener("click", () => {
    askConfirm({
      title: t("confirm.clearMineTitle"),
      body: t("confirm.clearMineBody"),
      yes: t("common.delete"),
      onYes: async () => {
        for (const item of state.userStickers) {
          if (item._url) URL.revokeObjectURL(item._url);
        }
        state.userStickers = [];
        await dbClear();
        renderAll();
        toast(t("settings.cleared"));
        broadcast();
      }
    });
  });

  el.clearAllBtn.addEventListener("click", () => {
    askConfirm({
      title: t("confirm.resetTitle"),
      body: t("confirm.resetBody"),
      yes: t("settings.clearAll"),
      onYes: async () => {
        await dbClear();
        try {
          Object.keys(localStorage).filter((k) => k.startsWith("mst.")).forEach((k) => localStorage.removeItem(k));
        } catch (_) {}
        toast(t("settings.reset"));
        setTimeout(() => location.reload(), 400);
      }
    });
  });

  function promptInstall() {
    if (state.installPrompt) {
      state.installPrompt.prompt();
      state.installPrompt.userChoice.then(() => {
        state.installPrompt = null;
        renderSettings();
      });
    } else {
      toast(t("settings.installUnavailable"));
    }
  }

  el.installBtn.addEventListener("click", promptInstall);
  el.installBtn2.addEventListener("click", promptInstall);

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.installPrompt = e;
    if (el.installBtn) el.installBtn.hidden = false;
    renderSettings();
  });
  window.addEventListener("appinstalled", () => {
    state.installPrompt = null;
    toast(t("settings.installed"));
    renderSettings();
  });

  window.addEventListener("mst:lang", () => {
    renderAll();
    buildLangGrid();
    if (el.tutorialDialog && el.tutorialDialog.open) renderTutorial();
    if (el.feedbackDialog && el.feedbackDialog.open) paintFeedback();
    if (el.cutStyleOpts) paintStyleButtons(cut.style);
  });

  if (broadcastChannel) {
    broadcastChannel.addEventListener("message", async () => {
      await loadUserStickers();
      renderAll();
    });
  }

  /* ── 15 · export ──────────────────────────────────────────────────────── */

  function exportCrop() {
    const p = state.photo;
    const aspect = Number(state.exportAspect) || 0;
    if (!aspect) return { x: 0, y: 0, w: p.w, h: p.h };
    let w = p.w;
    let h = w / aspect;
    if (h > p.h) {
      h = p.h;
      w = h * aspect;
    }
    return { x: (p.w - w) / 2, y: (p.h - h) / 2, w, h };
  }

  function renderExportCanvas(maxSide) {
    if (!state.photo) return null;
    const crop = exportCrop();
    const cap = maxSide === undefined ? (state.exportMax || 0) : (Number(maxSide) || 0);
    const k = cap ? Math.min(1, cap / Math.max(crop.w, crop.h)) : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(crop.w * k));
    canvas.height = Math.max(1, Math.round(crop.h * k));
    const c = canvas.getContext("2d");
    c.drawImage(state.photo.img, -crop.x * k, -crop.y * k, state.photo.w * k, state.photo.h * k);
    const view = { x: -crop.x * k, y: -crop.y * k, w: state.photo.w * k, h: state.photo.h * k };
    for (const layer of state.layers) if (!layer.hidden) drawLayer(c, layer, view);
    return canvas;
  }

  function releaseExport() {
    if (state.exportUrl) {
      URL.revokeObjectURL(state.exportUrl);
      state.exportUrl = null;
    }
    state.exportBlob = null;
    state.exportCanvas = null;
  }

  async function prepareExport() {
    releaseExport();
    state.exporting = true;
    el.downloadBtn.disabled = true;
    el.shareBtn.disabled = true;
    el.exportPreview.removeAttribute("src");
    el.exportSize.textContent = t("export.rendering");
    el.exportStickerCount.textContent = "";
    el.promoCard.hidden = true;
    el.promoOpt.hidden = true;
    try {
      if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready; } catch (_) {}
      }
      await nextFrame();
      const canvas = renderExportCanvas();
      if (!canvas) throw new Error("nothing to export");
      state.exportCanvas = canvas;
      const blob = await canvasToBlob(canvas, "image/png");
      if (!blob) throw new Error("no blob");
      state.exportBlob = blob;
      state.exportUrl = URL.createObjectURL(blob);
      el.exportPreview.src = state.exportUrl;
      el.exportSize.textContent = t("export.size", { w: canvas.width, h: canvas.height });
      const visibleLayers = state.layers.filter((layer) => !layer.hidden).length;
      el.exportStickerCount.textContent = visibleLayers === 1
        ? t("export.layerOne")
        : t("export.layerMany", { n: visibleLayers });
      el.downloadBtn.disabled = false;
      el.shareBtn.disabled = false;
    } catch (err) {
      console.warn(err);
      el.exportSize.textContent = t("studio.exportError");
      toast(t("studio.exportError"), "error");
    } finally {
      state.exporting = false;
    }
  }

  function openExport() {
    if (!state.photo) {
      toast(t("studio.selectFirst"));
      return;
    }
    syncExportOptions();
    openDialog(el.exportDialog);
    prepareExport();
  }

  function syncExportOptions() {
    if (el.exportSizes) {
      $$(".size-opt", el.exportSizes).forEach((b) => {
        b.classList.toggle("is-active", (Number(b.dataset.size) || 0) === (state.exportMax || 0));
      });
    }
    if (el.exportAspects) {
      $$(".size-opt", el.exportAspects).forEach((b) => {
        b.classList.toggle("is-active", (Number(b.dataset.aspect) || 0) === (state.exportAspect || 0));
      });
    }
  }

  function showPromo() {
    if (!state.promo) return;
    el.promoCard.hidden = false;
    el.promoOpt.hidden = false;
  }

  function exportName() {
    return t("export.fileName") || "mesticker.png";
  }

  async function doDownload() {
    if (!state.exportBlob) {
      toast(t("studio.exportError"), "error");
      return;
    }
    downloadBlob(state.exportBlob, exportName());
    toast(t("studio.downloaded"), "", "download");
    showPromo();
    buzz(10);
  }

  async function doShare() {
    if (!state.exportBlob) {
      toast(t("studio.exportError"), "error");
      return;
    }
    const file = new File([state.exportBlob], exportName(), { type: "image/png" });
    const data = { files: [file], title: "meSticker", text: t("export.shareText") };
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share(data);
        toast(t("studio.exportReady"), "", "share");
      } else {
        downloadBlob(state.exportBlob, exportName());
        toast(t("studio.shareFail"));
      }
    } catch (err) {
      if (!err || err.name !== "AbortError") {
        downloadBlob(state.exportBlob, exportName());
        toast(t("studio.shareFail"));
      }
    }
    showPromo();
    buzz(10);
  }

  el.exportSizes.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-size]");
    if (!btn || state.exporting) return;
    const size = Number(btn.dataset.size) || 0;
    if (size === state.exportMax) return;
    state.exportMax = size;
    $$(".size-opt", el.exportSizes).forEach((b) => b.classList.toggle("is-active", b === btn));
    prepareExport();
  });

  el.exportAspects.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-aspect]");
    if (!btn || state.exporting) return;
    const aspect = Number(btn.dataset.aspect) || 0;
    if (aspect === state.exportAspect) return;
    state.exportAspect = aspect;
    $$(".size-opt", el.exportAspects).forEach((b) => b.classList.toggle("is-active", b === btn));
    prepareExport();
  });

  el.exportBtn.addEventListener("click", openExport);
  el.downloadBtn.addEventListener("click", doDownload);
  el.shareBtn.addEventListener("click", doShare);
  el.promoCta.addEventListener("click", () => {
    closeDialog(el.exportDialog);
    showView("discover");
  });
  el.promoDismiss.addEventListener("change", () => {
    if (!el.promoDismiss.checked) return;
    state.promo = false;
    prefSet("promo", "0");
    el.promoCard.hidden = true;
    el.promoOpt.hidden = true;
    toast(t("settings.promoOff"));
  });

  /* ── 16 · dialogs ─────────────────────────────────────────────────────── */

  function openDialog(dialog) {
    if (!dialog || dialog.open) return;
    try { dialog.showModal(); } catch (_) { dialog.setAttribute("open", ""); }
    document.body.classList.add("has-dialog");
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (dialog.open) {
      try { dialog.close(); } catch (_) { dialog.removeAttribute("open"); }
    } else {
      dialog.removeAttribute("open");
    }
    if (!document.querySelector("dialog[open]")) document.body.classList.remove("has-dialog");
  }

  $$("dialog").forEach((dialog) => {
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) {
        if (dialog.hasAttribute("data-static")) return;
        closeDialog(dialog);
      }
    });
    dialog.addEventListener("cancel", (e) => {
      if (dialog.hasAttribute("data-static")) e.preventDefault();
    });
    dialog.addEventListener("close", () => {
      if (!document.querySelector("dialog[open]")) document.body.classList.remove("has-dialog");
    });
  });

  document.addEventListener("click", (e) => {
    const closer = e.target.closest("[data-close]");
    if (closer) {
      const dialog = closer.closest("dialog");
      if (dialog) closeDialog(dialog);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const open = document.querySelector("dialog[open]");
    if (open && !open.hasAttribute("data-static")) closeDialog(open);
  });

  function askConfirm(opts) {
    const o = opts || {};
    el.confirmTitle.textContent = o.title || t("common.confirm");
    el.confirmBody.textContent = o.body || "";
    el.confirmYes.textContent = o.yes || t("common.delete");
    el.confirmNo.textContent = o.no || t("common.cancel");
    el.confirmYes.onclick = async () => {
      closeDialog(el.confirmDialog);
      if (typeof o.onYes === "function") {
        try { await o.onYes(); } catch (err) { console.warn(err); }
      }
    };
    el.confirmNo.onclick = () => closeDialog(el.confirmDialog);
    openDialog(el.confirmDialog);
  }

  /* ── 17 · text layer helper ───────────────────────────────────────────── */

  function addTextLayer(text, opts) {
    const o = opts || {};
    const value = String(text == null ? "" : text).slice(0, 60);
    if (!value.trim()) {
      toast(t("text.needText"), "error");
      return null;
    }
    if (!state.photo) {
      toast(t("studio.selectFirst"));
      return null;
    }
    if (state.layers.length >= MAX_LAYERS) {
      toast(t("studio.limitReached"), "error");
      return null;
    }
    pushHistory();
    const layer = {
      id: uid(),
      kind: "text",
      text: value,
      font: o.font || "display",
      color: o.color || "#f7f3ea",
      outline: o.outline !== false,
      base: textDraftBase(value, o.font || "display"),
      x: o.x == null ? 0.5 : o.x,
      y: o.y == null ? 0.5 : o.y,
      scale: o.scale || 1,
      rot: o.rot || 0,
      flip: 1,
      opacity: 1
    };
    state.layers.push(layer);
    state.selectedId = layer.id;
    state.controlsHidden = false;
    updateInspector();
    draw();
    return layer;
  }

  /* ── 18 · boot & debug ────────────────────────────────────────────────── */

  function refreshAfterResize() {
    if (state.view === "studio") resizeCanvas();
  }

  let resizeTimer = 0;
  function queueResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(refreshAfterResize, 90);
  }

  window.addEventListener("resize", queueResize);
  window.addEventListener("orientationchange", queueResize);

  if ("ResizeObserver" in window) {
    try {
      const ro = new ResizeObserver(queueResize);
      ro.observe(el.stage);
    } catch (_) {}
  }

  el.makeBtns.filter(Boolean).forEach((btn) => {
    btn.addEventListener("click", openCutout);
  });

  /* ── 18a · photos from the outside: drop, paste, share target ─────────── */

  function filesFrom(dataTransfer) {
    if (!dataTransfer) return [];
    return Array.from(dataTransfer.files || []);
  }

  function hasFiles(dataTransfer) {
    return !!dataTransfer && Array.from(dataTransfer.types || []).includes("Files");
  }

  function firstImage(list) {
    for (const file of list) if (/^image\//.test(file.type)) return file;
    return null;
  }

  function attachDropTarget(node, onImage) {
    node.addEventListener("dragover", (e) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      node.classList.add("is-drop");
      if (node === el.stage) hint(t("studio.dropHint"));
    });
    node.addEventListener("dragleave", (e) => {
      if (e.relatedTarget && node.contains(e.relatedTarget)) return;
      node.classList.remove("is-drop");
    });
    node.addEventListener("drop", (e) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      e.stopPropagation();
      node.classList.remove("is-drop");
      const file = firstImage(filesFrom(e.dataTransfer));
      if (!file) return toast(t("studio.notImage"), "error");
      onImage(file);
    });
  }

  attachDropTarget(el.stage, handlePhotoFile);
  attachDropTarget(el.cutChecker, loadCutImage);

  // Dropping outside a target must never navigate away from the editor.
  window.addEventListener("dragover", (e) => { if (hasFiles(e.dataTransfer)) e.preventDefault(); });
  window.addEventListener("drop", (e) => { if (hasFiles(e.dataTransfer)) e.preventDefault(); });

  document.addEventListener("paste", (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    let file = null;
    for (const item of items) {
      if (item.kind === "file" && /^image\//.test(item.type)) {
        file = item.getAsFile();
        break;
      }
    }
    if (!file) return;
    e.preventDefault();
    if (el.cutoutDialog.open) loadCutImage(file);
    else handlePhotoFile(file);
  });

  // The installed PWA can receive an image from the Android share sheet:
  // sw.js parks the file in its own cache and redirects to ?shared=1.
  async function consumeSharedPhoto() {
    let shared = false;
    try {
      shared = new URLSearchParams(location.search).get("shared") === "1";
    } catch (_) {}
    if (!shared) return;
    history.replaceState(null, "", location.pathname + location.hash);
    let blob = null;
    try {
      if ("caches" in window) {
        const cache = await caches.open(SHARE_CACHE);
        const hit = await cache.match(SHARE_KEY);
        if (hit) {
          blob = await hit.blob();
          await cache.delete(SHARE_KEY);
        }
      }
    } catch (err) {
      console.warn("Shared photo could not be read", err);
    }
    if (!blob || !blob.size) {
      toast(t("studio.shareEmpty"), "error");
      return;
    }
    const ext = (blob.type.split("/")[1] || "png").replace(/[^a-z0-9]/gi, "") || "png";
    const file = new File([blob], "shared-" + Date.now() + "." + ext, { type: blob.type || "image/png" });
    openCutout();
    toast(t("studio.sharedPhoto"), "", "image");
    loadCutImage(file);
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch((err) => {
        console.warn("SW registration failed", err);
      });
    });
  }

  function readHashView() {
    const name = String(location.hash || "").replace(/^#/, "");
    return ["studio", "discover", "mine", "settings"].includes(name) ? name : "studio";
  }

  window.addEventListener("hashchange", () => showView(readHashView()));

  // `index.html` comes from the network but `app.js` can still be the cached
  // copy from the previous build. That skew looks like a new button that does
  // nothing (the old JS never bound it). Let the new worker take over, then
  // reload once. The session flag stops a reload loop if the cache stays stale.
  function guardBuildSkew() {
    const build = document.documentElement.dataset.build;
    if (!build || build === VERSION) return false;
    try {
      if (sessionStorage.getItem("mst.build") === VERSION) return false;
    } catch (_) {}
    let fired = false;
    const reload = () => {
      if (fired) return;
      fired = true;
      try { sessionStorage.setItem("mst.build", VERSION); } catch (_) {}
      location.reload();
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", reload, { once: true });
      setTimeout(reload, 2500);
    } else {
      reload();
    }
    return true;
  }

  async function boot() {
    if (guardBuildSkew()) return;
    state.editingTextId = null;
    state.account = readAccount();
    state.promo = prefGet("promo", "1") !== "0";
    state.haptics = prefGet("haptics", "1") !== "0";
    el.promoToggle.checked = state.promo;
    el.hapticsToggle.checked = state.haptics;
    applyI18n();
    buildLangGrid();
    if (el.appVersion) el.appVersion.textContent = VERSION;

    db = await openDB();
    try {
      await loadUserStickers();
    } catch (err) {
      console.warn("Sticker load failed", err);
      state.userStickers = [];
    }

    renderAll();
    showView(readHashView());
    updatePhotoUI();
    updateHistoryButtons();
    await nextFrame();
    resizeCanvas();
    preloadBuiltins().then(() => {
      if (state.view === "discover") renderDiscover();
    });

    await consumeSharedPhoto();

    // Canvas text does not repaint itself when a webfont finishes loading, and
    // drafts can open before the pixel face is ready.
    if (document.fonts && document.fonts.load) {
      document.fonts.load('400 16px Silkscreen').then(() => {
        if (state.photo && state.view === "studio") draw();
      }).catch(() => {});
    }

    window.__MST = {
      version: VERSION,
      state: state,
      el: el,
      builtins: BUILTINS,
      t: t,
      showView: showView,
      renderAll: renderAll,
      addStickerLayer: addStickerLayer,
      addTextLayer: addTextLayer,
      useSticker: useSticker,
      openCutout: openCutout,
      openTextDialog: openTextDialog,
      openExport: openExport,
      openPreview: openPreview,
      renderExportCanvas: renderExportCanvas,
      prepareExport: prepareExport,
      askConfirm: askConfirm,
      openDialog: openDialog,
      closeDialog: closeDialog,
      createLocalAccount: createLocalAccount,
      completeOnboarding: completeOnboarding,
      openOnboarding: openOnboarding,
      updateAccountUI: updateAccountUI,
      appShareUrl: appShareUrl,
      copyAppLink: copyAppLink,
      shareAppLink: shareAppLink,
      quickCut: quickCut,
      setBrush: setBrush,
      brushDraft: brushDraft,
      inkLayer: inkLayer,
      inkCache: inkCache,
      clearInk: clearInk,
      paintInkCanvas: paintInkCanvas,
      openTutorial: openTutorial,
      tutorialSteps: TUTORIAL_STEPS.length,
      openFeedback: openFeedback,
      sendFeedback: sendFeedback,
      feedbackMailto: feedbackMailto,
      feedbackDraft: feedbackDraft,
      feedbackEmail: FEEDBACK_EMAIL,
      polishCutout: polishCutout,
      getCanvas: () => el.canvas,
      setPhotoFromCanvas(canvas, name) {
        state.photo = { img: canvas, w: canvas.width, h: canvas.height, name: name || "test.png" };
        resetEditorLayers();
        updatePhotoUI();
        resizeCanvas();
        return state.photo;
      },
      async loadDemoPhoto(w, h) {
        const c = document.createElement("canvas");
        c.width = w || 900;
        c.height = h || 1200;
        const g = c.getContext("2d");
        const grad = g.createLinearGradient(0, 0, c.width, c.height);
        grad.addColorStop(0, "#2a1d3d");
        grad.addColorStop(1, "#0b0b0e");
        g.fillStyle = grad;
        g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = "#ff7ab8";
        g.fillRect(c.width * 0.1, c.height * 0.1, c.width * 0.8, c.height * 0.8);
        return window.__MST.setPhotoFromCanvas(c, "demo.png");
      }
    };

  }

  boot().catch((err) => {
    console.error("Boot failed", err);
    toast(t("common.error"), "error");
  });
})();
