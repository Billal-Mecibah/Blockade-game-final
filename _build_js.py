js = r"""
const APP_VERSION = '2.0.0';
let GRID_SIZE = 8;
let TOTAL_PLAYERS = 2;
const PLAYER_COLORS = {
    p1: '#ff5252',
    p2: '#00beff'
};
const PLAYER_NAMES_DEFAULT = {
    p1: 'Player 1',
    p2: 'Player 2'
};
const TURN_TIME_LIMIT = 30;
const BOT_THINK_DELAY = 450;

let gameMode = 'pass'; // 'pass' | 'ai'
let myRole = 'p1';
let activeTurn = 'p1';
let turnOrder = ['p1', 'p2'];
let aiDifficulty = 'intermediate';
let playerNames = { p1: 'Player 1', p2: 'Player 2' };
let playerPieces = {};
let hWalls = [];
let vWalls = [];
let turnTimer = null;
let timeLeft = TURN_TIME_LIMIT;
let matchStartTime = 0;
let matchMoveCount = 0;
let matchWallsUsed = { p1: 0, p2: 0 };
let pausedByMenu = false;

function $(id) { return document.getElementById(id); }
function qsa(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
function pickRandom(arr) { if (!arr || !arr.length) return null; return arr[Math.floor(Math.random() * arr.length)]; }
function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
function formatTime(seconds) {
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    return m + ':' + s;
}
function safeName(v, fallback) {
    const t = String(v || '').trim();
    return t.length ? t.slice(0, 12) : fallback;
}

/* ---------- Audio (lightweight, no external deps) ---------- */
const AudioEngine = (function () {
    let ctx = null;
    let masterGain = null;
    let enabled = true;
    let initialized = false;
    function init() {
        if (initialized) return;
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            ctx = new AC();
            masterGain = ctx.createGain();
            masterGain.gain.value = 0.12;
            masterGain.connect(ctx.destination);
            initialized = true;
        } catch (e) { /* ignore */ }
    }
    function playTone(freq, duration, type, volume) {
        if (!enabled) return;
        init();
        if (!ctx) return;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(function () {});
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type || 'sine';
            osc.frequency.value = freq;
            const vol = volume == null ? 0.08 : volume;
            gain.gain.value = vol;
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(masterGain);
            osc.start();
            osc.stop(ctx.currentTime + duration);
        } catch (e) { /* ignore */ }
    }
    return {
        init: init,
        move: function () { playTone(520, 0.08, 'sine', 0.07); },
        wall: function () { playTone(220, 0.1, 'triangle', 0.08); },
        select: function () { playTone(660, 0.05, 'sine', 0.05); },
        error: function () { playTone(140, 0.18, 'sawtooth', 0.07); },
        victory: function () {
            playTone(523, 0.14, 'sine', 0.09);
            setTimeout(function () { playTone(659, 0.14, 'sine', 0.09); }, 140);
            setTimeout(function () { playTone(784, 0.18, 'sine', 0.09); }, 280);
            setTimeout(function () { playTone(1047, 0.28, 'sine', 0.1); }, 420);
        },
        defeat: function () {
            playTone(392, 0.14, 'triangle', 0.08);
            setTimeout(function () { playTone(330, 0.14, 'triangle', 0.08); }, 140);
            setTimeout(function () { playTone(262, 0.28, 'triangle', 0.08); }, 280);
        },
        countdown: function () { playTone(880, 0.03, 'square', 0.03); }
    };
})();

/* ---------- Toast ---------- */
let toastTimer = null;
function showToast(msg, options) {
    const toast = $('game-toast');
    if (!toast) return;
    const opts = options || {};
    toast.textContent = String(msg || '');
    toast.classList.remove('hide');
    toast.classList.toggle('green-alert', !!opts.positive);
    toast.classList.toggle('toast-error', !!opts.error);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.add('hide'); }, opts.duration || 1800);
}
function triggerGameNotice(msg, isPositive) {
    showToast(msg, { positive: !!isPositive });
    const log = $('game-live-notice');
    if (log) log.textContent = String(msg || '');
}

/* ---------- Screen / modal navigation ---------- */
function showScreen(screenId) {
    qsa('.screen').forEach(function (s) {
        s.classList.remove('active');
        s.classList.remove('active-screen');
    });
    const target = $(screenId);
    if (target) {
        target.classList.add('active');
        target.classList.add('active-screen');
    }
    // stop match timer when leaving game
    if (screenId !== 'game-screen') {
        clearInterval(turnTimer);
        turnTimer = null;
        pausedByMenu = false;
        const pause = $('pause-overlay');
        if (pause) pause.classList.remove('show');
    }
    if (screenId !== 'victory-screen') stopCelebrationCanvas();
    AudioEngine.select();
}
window.showScreen = showScreen;

function toggleModal(modalId, isOpen) {
    const el = $(modalId);
    if (!el) return;
    el.style.display = isOpen ? 'flex' : 'none';
}
window.toggleModal = toggleModal;

/* ---------- Menu actions ---------- */
let selectedDifficulty = 'intermediate';
function selectDifficulty(diff, btn) {
    selectedDifficulty = diff;
    qsa('.difficulty-btn').forEach(function (b) { b.classList.remove('selected'); });
    if (btn) btn.classList.add('selected');
    AudioEngine.select();
}
window.selectDifficulty = selectDifficulty;

function startSoloGame() {
    gameMode = 'ai';
    aiDifficulty = selectedDifficulty;
    TOTAL_PLAYERS = 2;
    GRID_SIZE = 8;
    myRole = 'p1';
    playerNames = { p1: 'You', p2: 'Computer' };
    setupFreshMatch();
}
window.startSoloGame = startSoloGame;

function startLocalGame() {
    gameMode = 'pass';
    TOTAL_PLAYERS = 2;
    GRID_SIZE = 8;
    myRole = 'p1';
    const p1 = safeName($('p1-name-input') ? $('p1-name-input').value : '', 'Player 1');
    const p2 = safeName($('p2-name-input') ? $('p2-name-input').value : '', 'Player 2');
    playerNames = { p1: p1, p2: p2 === p1 ? p2 + ' (2)' : p2 };
    setupFreshMatch();
}
window.startLocalGame = startLocalGame;

function confirmExitToMenu(force) {
    // If in-game and not forced, show confirm modal
    if (!force && isScreenActive('game-screen')) {
        toggleModal('exit-confirm-modal', true);
        return;
    }
    toggleModal('exit-confirm-modal', false);
    clearInterval(turnTimer);
    turnTimer = null;
    pausedByMenu = false;
    stopCelebrationCanvas();
    showScreen('menu-screen');
}
window.confirmExitToMenu = confirmExitToMenu;

function confirmExitApp() {
    toggleModal('exit-app-modal', true);
}
window.confirmExitApp = confirmExitApp;

function exitApp() {
    toggleModal('exit-app-modal', false);
    // Try to close; if blocked, show a friendly message.
    window.close();
    setTimeout(function () {
        showToast('You can close this tab to exit the game.');
    }, 200);
}
window.exitApp = exitApp;

function isScreenActive(id) {
    const el = $(id);
    return !!(el && (el.classList.contains('active') || el.classList.contains('active-screen')));
}
"""
open('script_new.js','w',encoding='utf-8').write(js)
print('part1', len(js))
