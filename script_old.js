const MAINTENANCE_SWITCH = false;
const APP_VERSION = '2.0.0';
let GRID_SIZE = 8;
let TOTAL_PLAYERS = 2;
const PLAYER_COLORS = {
    p1: '#ff5252',
    p2: '#00beff',
    p3: '#8edc3a',
    p4: '#ff9b13'
};
const PLAYER_NAMES_DEFAULT = {
    p1: 'RED',
    p2: 'BLUE',
    p3: 'GREEN',
    p4: 'YELLOW'
};
const TURN_TIME_LIMIT = 30;
const BOT_THINK_DELAY = 450;
let gameMode = 'pass';
let myRole = 'p1';
let activeTurn = 'p1';
let turnOrder = ['p1', 'p2'];
let aiDifficulty = 'intermediate';
let myPlayerName = 'PLAYER';
let roomPlayers = {};
let playerPieces = {};
let hWalls = [];
let vWalls = [];
let turnTimer = null;
let timeLeft = TURN_TIME_LIMIT;
let peerNode = null;
let networkConnections = {};
let hostConnection = null;
let firecrackerInterval = null;
const cloudBrokerPrefix = 'BLKD-X11-';
let matchStartTime = 0;
let matchMoveCount = 0;
let matchWallCount = 0;
let matchWallsUsedByMe = 0;
let exitConfirmShown = false;
let rematchRequestedBy = null;
let chatOpen = false;
function $(id) { return document.getElementById(id); }
function qs(sel, ctx) {
    return (ctx || document).querySelector(sel);
}
function qsa(sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
}
function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
}
function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pickRandom(arr) {
    if (!arr || arr.length === 0) return null;
    return arr[Math.floor(Math.random() * arr.length)];
}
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
function copyTextToClipboard(text, onSuccess) {
    const done = function () {
        if (typeof onSuccess === 'function') onSuccess();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {
            legacyCopy(text); done();
        });
    } else {
        legacyCopy(text); done();
    }
}
function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { }
    document.body.removeChild(ta);
}
function generate5BitCode() {
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let text = '';
    for (let i = 0; i < 5; i++) {
        text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
}
function safeUpper(v) {
    return String(v || '').toUpperCase();
}
function isScreenActive(id) {
    const el = $(id);
    return !!(el && el.classList.contains('active'));
}
const AudioEngine = (function () {
    let ctx = null;
    let masterGain = null;
    let soundEnabled = true;
    let initialized = false;
    function init() {
        if (initialized) return;
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            ctx = new AC();
            masterGain = ctx.createGain();
            masterGain.gain.value = 0.18;
            masterGain.connect(ctx.destination);
            initialized = true;
        } catch (e) { }
    }
    function playTone(freq, duration, type, volume) {
        if (!soundEnabled) return;
        init();
        if (!ctx) return;
        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type || 'square';
            osc.frequency.value = freq;
            const vol = volume == null ? 0.1 : volume;
            gain.gain.value = vol;
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(masterGain);
            osc.start();
            osc.stop(ctx.currentTime + duration);
        } catch (e) { }
    }
    return {
        init: init,
        setEnabled: function (v) { soundEnabled = !!v; },
        move: function () { playTone(520, 0.08, 'square', 0.08); },
        wall: function () { playTone(220, 0.1, 'sawtooth', 0.1); },
        select: function () { playTone(660, 0.05, 'square', 0.06); },
        error: function () { playTone(120, 0.2, 'sawtooth', 0.12); },
        victory: function () {
            playTone(523, 0.15, 'square', 0.12);
            setTimeout(function () { playTone(659, 0.15, 'square', 0.12); }, 150);
            setTimeout(function () { playTone(784, 0.15, 'square', 0.12); }, 300);
            setTimeout(function () { playTone(1047, 0.3, 'square', 0.15); }, 450);
        },
        defeat: function () {
            playTone(392, 0.15, 'sawtooth', 0.12);
            setTimeout(function () { playTone(330, 0.15, 'sawtooth', 0.12); }, 150);
            setTimeout(function () { playTone(262, 0.3, 'sawtooth', 0.12); }, 300);
        },
        tick: function () { playTone(880, 0.03, 'square', 0.04); },
        countdown: function () { playTone(1047, 0.06, 'square', 0.08); }
    };
})();
function vibrate(pattern) {
    const s = getSettings();
    if (!s.vibration) return;
    if (navigator.vibrate) {
        try { navigator.vibrate(pattern); } catch (e) { }
    }
}
function hapticTap() { vibrate(15); }
function hapticSuccess() { vibrate([30, 30, 30]); }
function hapticError() { vibrate([80, 40, 80]); }
const Storage = {
    get: function (key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (raw === null || raw === undefined) return fallback;
            return JSON.parse(raw);
        } catch (e) { return fallback; }
    },
    set: function (key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { }
    },
    remove: function (key) {
        try { localStorage.removeItem(key); } catch (e) { }
    },
    getString: function (key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw === null ? fallback : raw;
        } catch (e) { return fallback; }
    },
    setString: function (key, value) {
        try { localStorage.setItem(key, String(value)); } catch (e) { }
    }
};
const STORAGE_KEYS = {
    SETTINGS: 'blockade_settings',
    STATS: 'blockade_stats',
    ACHIEVEMENTS: 'blockade_achievements',
    LEADERBOARD: 'blockade_leaderboard',
    HISTORY: 'blockade_history',
    REWARD_CLAIMED: 'blockade_reward_claimed',
    REWARD_STREAK: 'blockade_streak',
    REWARD_LAST: 'blockade_last_claim',
    COINS: 'blockade_coins'
};
const DEFAULT_SETTINGS = {
    sound: true,
    music: true,
    vibration: true,
    grid: true,
    animations: true
};
function getSettings() {
    const s = Storage.get(STORAGE_KEYS.SETTINGS, {});
    return Object.assign({}, DEFAULT_SETTINGS, s);
}
function writeSettings(s) {
    Storage.set(STORAGE_KEYS.SETTINGS, s);
}
function applySettings() {
    const s = getSettings();
    AudioEngine.setEnabled(s.sound);
    Object.keys(DEFAULT_SETTINGS).forEach(function (key) {
        const btn = $('toggle-' + key);
        if (btn) {
            btn.textContent = s[key] ? 'ON' : 'OFF';
            btn.classList.toggle('off', !s[key]);
        }
    });
    const board = $('game-board');
    if (board) board.classList.toggle('grid-off', !s.grid);
    document.body.classList.toggle('animations-off', !s.animations);
}
function toggleSetting(key) {
    const s = getSettings();
    s[key] = !s[key];
    writeSettings(s);
    applySettings();
    AudioEngine.select();
    hapticTap();
    showToast(key.toUpperCase() + ': ' + (s[key] ? 'ON' : 'OFF'));
}
function resetSettings() {
    writeSettings(Object.assign({}, DEFAULT_SETTINGS));
    applySettings();
    AudioEngine.select();
    showToast('SETTINGS RESET TO DEFAULT');
}
window.toggleSetting = toggleSetting;
window.resetSettings = resetSettings;
let toastQueue = [];
let toastTimer = null;
let toastRunning = false;

function enqueueToast(message, options) {
    toastQueue.push({ message: message, opts: options || {} });
    if (!toastRunning) processToastQueue();
}
function processToastQueue() {
    if (toastQueue.length === 0) {
        toastRunning = false;
        return;
    }
    toastRunning = true;
    const item = toastQueue.shift();
    displayToast(item.message, item.opts);
    const duration = item.opts.duration || 2000;
    toastTimer = setTimeout(function () {
        processToastQueue();
    }, duration + 120);
}
function displayToast(msg, opts) {
    const toast = $('game-toast');
    if (!toast) return;
    toast.innerText = safeUpper(msg);
    toast.classList.remove('hide');
    toast.classList.toggle('green-alert', !!opts.positive);
    toast.classList.toggle('toast-error', !!opts.error);
    const logConsole = $('game-live-notice');
    if (logConsole) logConsole.innerText = safeUpper(msg);
    clearTimeout(toastTimer);
    const duration = opts.duration || 2000;
    setTimeout(function () {
        toast.classList.add('hide');
    }, duration);
}
function showToast(msg, options) {
    if (options === true) options = { positive: true };
    enqueueToast(msg, options);
}
function triggerGameNotice(msg, isPositive) {
    showToast(msg, { positive: !!isPositive });
}
window.showToast = showToast;
function showScreen(screenId) {
    if (MAINTENANCE_SWITCH && screenId !== 'maintenance-screen') return;
    qsa('.screen').forEach(function (s) {
        if (s.id === 'preloader-screen') return;
        s.classList.remove('active');
        s.classList.remove('active-screen');
    });
    const target = $(screenId);
    if (target) {
        target.classList.add('active');
        target.classList.add('active-screen');
    }
    if (screenId !== 'victory-screen') stopCelebrationCanvas();
    if (screenId !== 'game-screen') {
        clearInterval(turnTimer);
        const notice = $('match-startup-notice');
        if (notice) notice.classList.add('hide');
    }
    AudioEngine.select();
    hapticTap();
}
window.showScreen = showScreen;
function toggleModal(modalId, isOpen) {
    if (MAINTENANCE_SWITCH && modalId !== 'maintenance-modal') return;
    const el = $(modalId);
    if (!el) return;
    el.style.display = isOpen ? 'flex' : 'none';
    if (modalId === 'exit-confirm-modal' && !isOpen) {
        exitConfirmShown = false;
    }
}
window.toggleModal = toggleModal;
const DEFAULT_STATS = {
    matchesPlayed: 0,
    wins: 0,
    losses: 0,
    wallsPlaced: 0,
    movesMade: 0,
    fastestWinMoves: null,
    perfectRuns: 0,
    currentStreak: 0,
    bestStreak: 0
};
function getStats() {
    const s = Storage.get(STORAGE_KEYS.STATS, {});
    return Object.assign({}, DEFAULT_STATS, s);
}
function writeStats(s) {
    Storage.set(STORAGE_KEYS.STATS, s);
}
function recordMatchStarted() {
    const s = getStats();
    s.matchesPlayed += 1;
    writeStats(s);
}
function recordMatchResult(won, movesUsed, wallsUsed, timeElapsed) {
    const s = getStats();
    if (won) {
        s.wins += 1;
        s.currentStreak += 1;
        if (s.currentStreak > s.bestStreak) s.bestStreak = s.currentStreak;
        if (s.fastestWinMoves === null || movesUsed < s.fastestWinMoves) {
            s.fastestWinMoves = movesUsed;
        }
        if (wallsUsed === 0) s.perfectRuns += 1;
    } else {
        s.losses += 1;
        s.currentStreak = 0;
    }
    s.movesMade += movesUsed;
    s.wallsPlaced += wallsUsed;
    writeStats(s);

    pushMatchHistory({ won: won, moves: movesUsed, walls: wallsUsed, time: timeElapsed, mode: gameMode });
    checkAchievements(won, movesUsed, wallsUsed, timeElapsed);
    updateLeaderboard(myPlayerName, won);
}
function pushMatchHistory(entry) {
    const hist = Storage.get(STORAGE_KEYS.HISTORY, []);
    hist.unshift(Object.assign({ date: Date.now() }, entry));
    if (hist.length > 20) hist.length = 20;
    Storage.set(STORAGE_KEYS.HISTORY, hist);
}
const ACHIEVEMENTS = [
    { id: 'first_win', name: 'FIRST BLOOD', desc: 'WIN YOUR FIRST MATCH', icon: '🥇' },
    { id: 'ten_wins', name: 'VETERAN', desc: 'WIN 10 MATCHES', icon: '🎖️' },
    { id: 'fifty_wins', name: 'CHAMPION', desc: 'WIN 50 MATCHES', icon: '🏆' },
    { id: 'wall_master', name: 'WALL MASTER', desc: 'PLACE 100 WALLS', icon: '🧱' },
    { id: 'speedster', name: 'SPEEDSTER', desc: 'WIN IN UNDER 20 MOVES', icon: '⚡' },
    { id: 'perfect', name: 'PERFECT RUN', desc: 'WIN WITHOUT USING WALLS', icon: '✨' },
    { id: 'comeback', name: 'COMEBACK KING', desc: 'WIN AFTER 2 LOSSES', icon: '🔄' },
    { id: 'centurion', name: 'CENTURION', desc: 'PLAY 100 MATCHES', icon: '💯' }
];
function getUnlockedAchievements() {
    return Storage.get(STORAGE_KEYS.ACHIEVEMENTS, []);
}
function unlockAchievement(id) {
    const list = getUnlockedAchievements();
    if (list.indexOf(id) !== -1) return false;
    list.push(id);
    Storage.set(STORAGE_KEYS.ACHIEVEMENTS, list);
    const meta = ACHIEVEMENTS.find(function (a) { return a.id === id; });
    if (meta) {
        showToast('🏆 ACHIEVEMENT: ' + meta.name, { positive: true, duration: 3000 });
        AudioEngine.victory();
        hapticSuccess();
    }
    return true;
}
function checkAchievements(won, movesUsed, wallsUsed) {
    const s = getStats();
    if (won && s.wins >= 1) unlockAchievement('first_win');
    if (won && s.wins >= 10) unlockAchievement('ten_wins');
    if (won && s.wins >= 50) unlockAchievement('fifty_wins');
    if (s.wallsPlaced >= 100) unlockAchievement('wall_master');
    if (won && movesUsed <= 20) unlockAchievement('speedster');
    if (won && wallsUsed === 0) unlockAchievement('perfect');
    if (won && s.currentStreak >= 3) unlockAchievement('comeback');
    if (s.matchesPlayed >= 100) unlockAchievement('centurion');
}
const DEFAULT_LEADERBOARD = [
    { name: 'FAHAD', wins: 128 },
    { name: 'BLOCKMASTER', wins: 97 },
    { name: 'PIXEL_KING', wins: 84 },
    { name: 'WALLBREAKER', wins: 71 },
    { name: 'NEONRUSH', wins: 65 },
    { name: 'GRIDGHOST', wins: 52 },
    { name: 'OPERATOR_X', wins: 44 },
    { name: 'CYBERFOX', wins: 39 }
];
function getLeaderboard() {
    const stored = Storage.get(STORAGE_KEYS.LEADERBOARD, null);
    if (!stored || !Array.isArray(stored)) return DEFAULT_LEADERBOARD.slice();
    return stored;
}
function updateLeaderboard(playerName, won) {
    if (!won) return;
    const lb = getLeaderboard();
    const entry = lb.find(function (e) { return e.name === safeUpper(playerName); });
    if (entry) entry.wins += 1;
    else lb.push({ name: safeUpper(playerName), wins: 1 });
    lb.sort(function (a, b) { return b.wins - a.wins; });
    if (lb.length > 50) lb.length = 50;
    Storage.set(STORAGE_KEYS.LEADERBOARD, lb);
    renderLeaderboard();
}
function renderLeaderboard() {
    const body = $('leaderboard-body');
    if (!body) return;
    body.innerHTML = '';
    const lb = getLeaderboard();
    lb.slice(0, 20).forEach(function (entry, i) {
        const row = document.createElement('div');
        row.className = 'leaderboard-row';
        row.innerHTML = '<span>' + (i + 1) + '</span><span>' + entry.name + '</span><span>' + entry.wins + '</span>';
        body.appendChild(row);
    });
}
function canClaimDailyReward() {
    return Storage.getString(STORAGE_KEYS.REWARD_CLAIMED, '') !== new Date().toDateString();
}
function getCoins() {
    return parseInt(Storage.getString(STORAGE_KEYS.COINS, '0'), 10) || 0;
}
function setCoins(v) {
    Storage.setString(STORAGE_KEYS.COINS, String(v));
}
function claimDailyReward() {
    if (!canClaimDailyReward()) {
        showToast('ALREADY CLAIMED TODAY');
        toggleModal('daily-reward-modal', false);
        return;
    }
    Storage.setString(STORAGE_KEYS.REWARD_CLAIMED, new Date().toDateString());
    let streak = parseInt(Storage.getString(STORAGE_KEYS.REWARD_STREAK, '0'), 10) || 0;
    const lastClaim = Storage.getString(STORAGE_KEYS.REWARD_LAST, '');
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    if (lastClaim === yesterday) streak += 1;
    else streak = 1;
    Storage.setString(STORAGE_KEYS.REWARD_STREAK, String(streak));
    Storage.setString(STORAGE_KEYS.REWARD_LAST, new Date().toDateString());
    const reward = 50 * streak;
    setCoins(getCoins() + reward);
    const chip = $('daily-reward-chip');
    if (chip) chip.style.display = 'none';
    const streakEl = $('streak-count');
    if (streakEl) streakEl.textContent = String(streak);
    AudioEngine.victory();
    hapticSuccess();
    showToast('REWARD CLAIMED! +' + reward + ' COINS', { positive: true, duration: 3000 });
    toggleModal('daily-reward-modal', false);
}
function refreshRewardChip() {
    const chip = $('daily-reward-chip');
    if (!chip) return;
    if (canClaimDailyReward()) chip.style.display = 'inline-block';
    else chip.style.display = 'none';
}
window.claimDailyReward = claimDailyReward;
function animateNewsTicker() {
    const track = qs('.ticker-track');
    if (!track) return;
    const text = qs('.ticker-text');
    if (!text) return;
    let offset = 0;
    setInterval(function () {
        offset += 0.5;
        if (offset > text.scrollWidth) offset = -window.innerWidth;
        track.style.transform = 'translateX(' + (-offset) + 'px)';
    }, 16);
}
function launchDirectGame(mode, pCount) {
    gameMode = mode;
    TOTAL_PLAYERS = pCount;
    GRID_SIZE = (pCount === 4) ? 11 : 8;
    myRole = 'p1';
    setupFreshMatch();
}
function openAIDifficultyScreen(pCount) {
    TOTAL_PLAYERS = pCount;
    GRID_SIZE = (pCount === 4) ? 11 : 8;
    const t = $('ai-menu-title');
    if (t) t.innerText = pCount === 4 ? '4P BOT DIFFICULTY' : '2P BOT DIFFICULTY';
    showScreen('ai-menu-screen');
}
function launchAIGame(diff) {
    gameMode = 'ai';
    aiDifficulty = diff;
    myRole = 'p1';
    setupFreshMatch();
}
function openOnlineNameInput(pCount) {
    TOTAL_PLAYERS = pCount;
    GRID_SIZE = (pCount === 4) ? 11 : 8;
    showScreen('online-name-screen');
}
function openSandboxConfig(pCount) {
    TOTAL_PLAYERS = pCount;
    GRID_SIZE = (pCount === 4) ? 11 : 8;
    const t = $('sandbox-action-title');
    if (t) t.innerText = pCount + ' PLAYERS SANDBOX';
    showScreen('sandbox-action-screen');
}
window.launchDirectGame = launchDirectGame;
window.openAIDifficultyScreen = openAIDifficultyScreen;
window.launchAIGame = launchAIGame;
window.openOnlineNameInput = openOnlineNameInput;
window.openSandboxConfig = openSandboxConfig;
function submitSandboxHostAndGenerate() {
    const input = $('sandbox-host-name');
    const name = input ? input.value.trim() : '';
    myPlayerName = name.length === 0 ? 'HOST' : safeUpper(name);
    initiateSandboxHost();
}
function initiateSandboxHost() {
    gameMode = 'host';
    myRole = 'p1';
    roomPlayers = { p1: myPlayerName };
    showScreen('sandbox-host-screen');
    const roomCode = generate5BitCode();
    const codeDisplay = $('sandbox-code-display');
    if (codeDisplay) codeDisplay.innerText = roomCode;
    updateHostLobbyUI();
    peerNode = new Peer(cloudBrokerPrefix + roomCode);
    peerNode.on('connection', function (conn) {
        let assignedRole = null;
        for (let i = 2; i <= TOTAL_PLAYERS; i++) {
            const rKey = 'p' + i;
            if (!roomPlayers[rKey]) { assignedRole = rKey; break; }
        }
        if (!assignedRole) { conn.close(); return; }
        networkConnections[assignedRole] = conn;
        conn.on('data', function (data) {
            handleHostIncomingData(data, assignedRole, conn);
        });
        conn.on('close', function () {
            delete roomPlayers[assignedRole];
            delete networkConnections[assignedRole];
            broadcastLobbyState();
            updateHostLobbyUI();
            showToast('PLAYER DISCONNECTED');
        });
        conn.on('error', function () {
            delete networkConnections[assignedRole];
        });
    });
    peerNode.on('error', function (err) {
        showToast('ROOM ERROR: ' + (err && err.type ? err.type : 'UNKNOWN'));
    });
}
function handleHostIncomingData(data, assignedRole, conn) {
    if (!data) return;
    if (data.type === 'client-join') {
        roomPlayers[assignedRole] = data.playerName || 'GUEST';
        conn.send({
            type: 'welcome',
            role: assignedRole,
            totalPlayers: TOTAL_PLAYERS,
            roomPlayers: roomPlayers
        });
        broadcastLobbyState();
        updateHostLobbyUI();
        showToast(data.playerName + ' JOINED');
    } else if (data.type === 'move') {
        playerPieces[data.player] = data.coordinates;
        broadcastNetworkData(data, assignedRole);
        evaluateTurnShiftOffline(false);
    } else if (data.type === 'wall') {
        applyWallFromNetwork(data);
        broadcastNetworkData(data, assignedRole);
        evaluateTurnShiftOffline(false);
    } else if (data.type === 'timeout') {
        broadcastNetworkData(data, assignedRole);
        triggerGameNotice('⚠️ PLAYER TIMED OUT!');
        evaluateTurnShiftOffline(false);
    } else if (data.type === 'emote') {
        broadcastNetworkData(data, assignedRole);
        showEmote(data.player, data.emote);
    } else if (data.type === 'chat') {
        broadcastNetworkData(data, assignedRole);
        showChat(data.player, data.message);
    }
}
function broadcastLobbyState() {
    broadcastNetworkData({
        type: 'lobby-update',
        roomPlayers: roomPlayers,
        totalPlayers: TOTAL_PLAYERS
    });
}
function broadcastNetworkData(data, excludeRole) {
    for (const rKey in networkConnections) {
        if (excludeRole && rKey === excludeRole) continue;
        const c = networkConnections[rKey];
        if (c && c.open) {
            try { c.send(data); } catch (e) { }
        }
    }
}
function updateHostLobbyUI() {
    const list = $('sandbox-player-list-box');
    const startBtn = $('sandbox-start-btn');
    const statusSub = $('sandbox-host-status-sub');
    if (!list) return;
    list.innerHTML = '';
    let joined = 0;
    for (let i = 1; i <= TOTAL_PLAYERS; i++) {
        const rKey = 'p' + i;
        const pName = roomPlayers[rKey];
        const row = document.createElement('div');
        row.className = 'lobby-player-row';
        if (pName) {
            joined++;
            row.innerHTML = '<span><span class="player-badge" style="background:' +
                PLAYER_COLORS[rKey] + '"></span> ' + pName + '</span>' +
                '<span style="color:#8edc3a">READY</span>';
        } else {
            row.innerHTML = '<span style="color:#7f8fa4"><span class="player-badge" style="background:#2c3540"></span> EMPTY SLOT</span>' +
                '<span style="color:#ff5252">WAITING</span>';
        }
        list.appendChild(row);
    }
    if (startBtn) startBtn.style.display = (joined === TOTAL_PLAYERS) ? 'inline-block' : 'none';
    if (statusSub) {
        if (joined === TOTAL_PLAYERS) {
            statusSub.innerText = 'ALL PLAYERS JOINED! PRESS START!';
            statusSub.style.color = '#8edc3a';
        } else {
            statusSub.innerText = 'WAITING FOR PLAYERS (' + joined + '/' + TOTAL_PLAYERS + ')...';
            statusSub.style.color = '#ff9b13';
        }
    }
}
function hostStartSandboxMatch() {
    if (Object.keys(roomPlayers).length < TOTAL_PLAYERS) return;
    broadcastNetworkData({ type: 'start-game', roomPlayers: roomPlayers });
    setupFreshMatch();
}
window.submitSandboxHostAndGenerate = submitSandboxHostAndGenerate;
window.hostStartSandboxMatch = hostStartSandboxMatch;
function connectSandboxHost() {
    const nameInput = $('sandbox-client-name');
    const codeInput = $('sandbox-input-code');
    const name = nameInput ? nameInput.value.trim() : '';
    const code = codeInput ? codeInput.value.trim().toUpperCase() : '';
    myPlayerName = name.length === 0 ? 'GUEST' : safeUpper(name);
    if (code.length !== 5) {
        triggerGameNotice('ENTER EXACT 5 VALUE CODE');
        hapticError();
        return;
    }
    gameMode = 'client';
    peerNode = new Peer();
    peerNode.on('open', function () {
        hostConnection = peerNode.connect(cloudBrokerPrefix + code);
        hostConnection.on('open', function () {
            hostConnection.send({ type: 'client-join', playerName: myPlayerName });
        });
        hostConnection.on('data', handleClientIncomingData);
        hostConnection.on('close', function () {
            triggerGameNotice('DISCONNECTED FROM HOST');
            confirmExit();
        });
        hostConnection.on('error', function () {
            triggerGameNotice('CONNECTION ERROR');
        });
    });
    peerNode.on('error', function () {
        triggerGameNotice('EXPIRED OR WRONG ROOM!');
        showScreen('sandbox-action-screen');
    });
}
function handleClientIncomingData(data) {
    if (!data) return;
    if (data.type === 'welcome') {
        myRole = data.role;
        TOTAL_PLAYERS = data.totalPlayers;
        GRID_SIZE = (TOTAL_PLAYERS === 4) ? 11 : 8;
        roomPlayers = data.roomPlayers;
        showScreen('sandbox-guest-lobby-screen');
        updateGuestLobbyUI();
    } else if (data.type === 'lobby-update') {
        roomPlayers = data.roomPlayers;
        updateGuestLobbyUI();
    } else if (data.type === 'start-game') {
        roomPlayers = data.roomPlayers;
        setupFreshMatch();
    } else if (data.type === 'move') {
        playerPieces[data.player] = data.coordinates;
        evaluateTurnShiftOffline(false);
    } else if (data.type === 'wall') {
        applyWallFromNetwork(data);
        evaluateTurnShiftOffline(false);
    } else if (data.type === 'timeout') {
        triggerGameNotice('⚠️ PLAYER TIMED OUT!');
        evaluateTurnShiftOffline(false);
    } else if (data.type === 'emote') {
        showEmote(data.player, data.emote);
    } else if (data.type === 'chat') {
        showChat(data.player, data.message);
    }
}
function updateGuestLobbyUI() {
    const list = $('sandbox-guest-list-box');
    if (!list) return;
    list.innerHTML = '';
    for (let i = 1; i <= TOTAL_PLAYERS; i++) {
        const rKey = 'p' + i;
        const pName = roomPlayers[rKey];
        const row = document.createElement('div');
        row.className = 'lobby-player-row';
        if (pName) {
            row.innerHTML = '<span><span class="player-badge" style="background:' +
                PLAYER_COLORS[rKey] + '"></span> ' + pName + '</span>' +
                '<span style="color:#8edc3a">CONNECTED</span>';
        } else {
            row.innerHTML = '<span style="color:#7f8fa4"><span class="player-badge" style="background:#2c3540"></span> WAITING...</span>';
        }
        list.appendChild(row);
    }
}
window.connectSandboxHost = connectSandboxHost;
function submitNameAndFindMatch() {
    const input = $('online-player-name');
    const name = input ? input.value.trim() : '';
    myPlayerName = name.length === 0 ? 'PLAYER' : safeUpper(name);
    startRandomMatchmaking();
}
function startRandomMatchmaking() {
    gameMode = 'random_match';
    showScreen('matchmaking-screen');
    const statusText = $('match-status-text');
    if (statusText) statusText.innerText = 'SEEKING OPPONENTS...';
    const lobbyRandomTicket = randomInt(100, 119);
    peerNode = new Peer(cloudBrokerPrefix + 'RANDOM-' + TOTAL_PLAYERS + 'P-' + lobbyRandomTicket);
    peerNode.on('open', function () {
        let sweepId = 100;
        let connected = false;
        function probeNextSlot() {
            if (sweepId > 120 || connected) {
                if (!connected && statusText) statusText.innerText = 'WAITING ROOM HOST';
                return;
            }
            if (sweepId === lobbyRandomTicket) { sweepId++; probeNextSlot(); return; }
            let proxyConn;
            try {
                proxyConn = peerNode.connect(cloudBrokerPrefix + 'RANDOM-' + TOTAL_PLAYERS + 'P-' + sweepId);
            } catch (e) {
                sweepId++; probeNextSlot(); return;
            }
            const joinWatchdog = setTimeout(function () {
                try { proxyConn.close(); } catch (e) { }
                sweepId++;
                probeNextSlot();
            }, 500);
            proxyConn.on('open', function () {
                clearTimeout(joinWatchdog);
                connected = true;
                gameMode = 'client';
                hostConnection = proxyConn;
                hostConnection.send({ type: 'client-join', playerName: myPlayerName });
                hostConnection.on('data', function (data) {
                    if (data.type === 'welcome') {
                        myRole = data.role;
                        roomPlayers = data.roomPlayers;
                    } else if (data.type === 'start-game') {
                        roomPlayers = data.roomPlayers;
                        setupFreshMatch();
                    } else if (data.type === 'move') {
                        playerPieces[data.player] = data.coordinates;
                        evaluateTurnShiftOffline(false);
                    } else if (data.type === 'wall') {
                        applyWallFromNetwork(data);
                        evaluateTurnShiftOffline(false);
                    } else if (data.type === 'timeout') {
                        evaluateTurnShiftOffline(false);
                    } else if (data.type === 'emote') {
                        showEmote(data.player, data.emote);
                    }
                });
            });
            proxyConn.on('error', function () {
                clearTimeout(joinWatchdog);
                sweepId++;
                probeNextSlot();
            });
        }
        probeNextSlot();
    });
    peerNode.on('connection', function (incomingConn) {
        gameMode = 'host';
        let assignedRole = null;
        for (let i = 2; i <= TOTAL_PLAYERS; i++) {
            const rKey = 'p' + i;
            if (!roomPlayers[rKey]) { assignedRole = rKey; break; }
        }
        if (!assignedRole) { incomingConn.close(); return; }
        networkConnections[assignedRole] = incomingConn;
        incomingConn.on('data', function (data) {
            if (data.type === 'client-join') {
                roomPlayers[assignedRole] = data.playerName;
                incomingConn.send({
                    type: 'welcome',
                    role: assignedRole,
                    totalPlayers: TOTAL_PLAYERS,
                    roomPlayers: roomPlayers
                });
                if (Object.keys(roomPlayers).length === TOTAL_PLAYERS) {
                    broadcastNetworkData({ type: 'start-game', roomPlayers: roomPlayers });
                    setupFreshMatch();
                }
            } else if (data.type === 'move') {
                playerPieces[data.player] = data.coordinates;
                broadcastNetworkData(data, assignedRole);
                evaluateTurnShiftOffline(false);
            } else if (data.type === 'wall') {
                applyWallFromNetwork(data);
                broadcastNetworkData(data, assignedRole);
                evaluateTurnShiftOffline(false);
            } else if (data.type === 'emote') {
                broadcastNetworkData(data, assignedRole);
                showEmote(data.player, data.emote);
            }
        });
    });
    peerNode.on('error', function (err) {
        if (statusText) statusText.innerText = 'NETWORK ERROR';
        showToast('MATCHMAKING ERROR');
    });
}
window.submitNameAndFindMatch = submitNameAndFindMatch;
function setupFreshMatch() {
    matchStartTime = Date.now();
    matchMoveCount = 0;
    matchWallCount = 0;
    matchWallsUsedByMe = 0;
    rematchRequestedBy = null;
    if (TOTAL_PLAYERS === 4) {
        turnOrder = ['p1', 'p2', 'p3', 'p4'];
        playerPieces = {
            p1: { r: 10, c: 5 },
            p2: { r: 0, c: 5 },
            p3: { r: 5, c: 0 },
            p4: { r: 5, c: 10 }
        };
    } else {
        turnOrder = ['p1', 'p2'];
        playerPieces = {
            p1: { r: GRID_SIZE - 1, c: Math.floor(GRID_SIZE / 2) },
            p2: { r: 0, c: Math.floor(GRID_SIZE / 2) }
        };
    }
    if (gameMode === 'pass') {
        turnOrder = shuffle(turnOrder);
    }
    activeTurn = turnOrder[0];
    hWalls = Array(GRID_SIZE - 1).fill(null).map(function () {
        return Array(GRID_SIZE).fill(null);
    });
    vWalls = Array(GRID_SIZE).fill(null).map(function () {
        return Array(GRID_SIZE - 1).fill(null);
    });
    showScreen('game-screen');
    renderEngine();
    triggerTimedRuleNotice();
    resetTurnTimer();
    recordMatchStarted();
    AudioEngine.select();
}
function triggerTimedRuleNotice() {
    const noticeBox = $('match-startup-notice');
    const noticeText = $('startup-notice-text');
    if (!noticeBox || !noticeText) return;
    let text = TOTAL_PLAYERS + ' PLAYERS ARENA LOADED.\n\n';
    if (TOTAL_PLAYERS === 4) {
        text += 'RED | BLUE | GREEN | YELLOW\nFIRST TO REACH THE CENTER WINNING POINT WINS!\n\n';
    } else {
        text += 'RED VS BLUE\nFIRST TO REACH OPPOSITE EDGE WINS!\n\n';
    }
    text += 'MATRIX RECONFIGURED: INFINITE WALL DEPLOYMENT!';
    noticeText.innerText = text;
    noticeBox.classList.remove('hide');
    setTimeout(function () { noticeBox.classList.add('hide'); }, 5000);
}
function getRotationForRole(role) {
    if (role === 'p2') return 180;
    if (role === 'p3') return 90;
    if (role === 'p4') return 270;
    return 0;
}
function renderEngine() {
    const board = $('game-board');
    if (!board) return;
    board.innerHTML = '';
    const rotDegree = getRotationForRole(myRole);
    board.style.transform = 'rotate(' + rotDegree + 'deg)';
    const totalCols = (GRID_SIZE * 2) - 1;
    const totalRows = (GRID_SIZE * 2) - 1;
    const template = [];
    for (let i = 0; i < GRID_SIZE; i++) {
        template.push('1fr');
        if (i < GRID_SIZE - 1) template.push('12px');
    }
    board.style.gridTemplateColumns = template.join(' ');
    board.style.gridTemplateRows = template.join(' ');
    const centerPos = Math.floor(GRID_SIZE / 2);
    for (let r = 0; r < totalRows; r++) {
        for (let c = 0; c < totalCols; c++) {
            const isCellRow = (r % 2 === 0);
            const isCellCol = (c % 2 === 0);
            const cellR = Math.floor(r / 2);
            const cellC = Math.floor(c / 2);
            if (isCellRow && isCellCol) {
                renderCell(board, cellR, cellC, centerPos, rotDegree);
            } else if (isCellRow && !isCellCol) {
                renderVWallSlot(board, cellR, cellC);
            } else if (!isCellRow && isCellCol) {
                renderHWallSlot(board, cellR, cellC);
            } else {
                const inter = document.createElement('div');
                inter.className = 'grid-line intersection';
                board.appendChild(inter);
            }
        }
    }
    updateHeaderIndicator();
}
function renderCell(board, cellR, cellC, centerPos, rotDegree) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.id = 'cell-' + cellR + '-' + cellC;
    if (TOTAL_PLAYERS === 4) {
        if (cellR === centerPos && cellC === centerPos) cell.classList.add('glow-center');
    } else {
        if (cellR === 0) cell.classList.add('glow-top');
        if (cellR === GRID_SIZE - 1) cell.classList.add('glow-bottom');
    }
    cell.onclick = function () { handleCellClick(cellR, cellC); };
    for (const pKey in playerPieces) {
        if (playerPieces[pKey].r === cellR && playerPieces[pKey].c === cellC) {
            const piece = document.createElement('div');
            piece.className = 'game-piece';
            piece.style.backgroundColor = PLAYER_COLORS[pKey];
            piece.style.transform = 'rotate(-' + rotDegree + 'deg)';
            piece.style.boxShadow = '0 0 8px ' + PLAYER_COLORS[pKey];
            cell.appendChild(piece);
        }
    }
    board.appendChild(cell);
}
function renderVWallSlot(board, wallR, wallC) {
    const line = document.createElement('div');
    line.className = 'grid-line vertical';
    if (vWalls[wallR] && vWalls[wallR][wallC] !== null) {
        line.style.backgroundColor = vWalls[wallR][wallC];
        line.style.boxShadow = '0 0 8px ' + vWalls[wallR][wallC];
        line.classList.add('placed-wall');
    } else {
        line.onclick = function () { handleWallClick('v', wallR, wallC); };
    }
    board.appendChild(line);
}
function renderHWallSlot(board, wallR, wallC) {
    const line = document.createElement('div');
    line.className = 'grid-line horizontal';
    if (hWalls[wallR] && hWalls[wallR][wallC] !== null) {
        line.style.backgroundColor = hWalls[wallR][wallC];
        line.style.boxShadow = '0 0 8px ' + hWalls[wallR][wallC];
        line.classList.add('placed-wall');
    } else {
        line.onclick = function () { handleWallClick('h', wallR, wallC); };
    }
    board.appendChild(line);
}
function updateHeaderIndicator() {
    const banner = $('bottom-turn-banner');
    const identityTag = $('identity-tag');
    if (!banner) return;
    const turnName = roomPlayers[activeTurn] || PLAYER_NAMES_DEFAULT[activeTurn];
    const currentColor = PLAYER_COLORS[activeTurn];
    if (identityTag) {
        identityTag.innerText = 'YOU: ' + (roomPlayers[myRole] || myRole.toUpperCase());
        identityTag.style.borderColor = PLAYER_COLORS[myRole];
        identityTag.style.color = PLAYER_COLORS[myRole];
    }
    const isMyTurn = (gameMode === 'pass') ||
        (gameMode === 'ai' && activeTurn === 'p1') ||
        (gameMode !== 'pass' && gameMode !== 'ai' && activeTurn === myRole);
    if (isMyTurn) {
        banner.classList.add('pulse-active');
        banner.innerText = 'YOUR TURN (' + turnName + ') ! PLACE WALL OR MOVE';
    } else {
        banner.classList.remove('pulse-active');
        if (gameMode === 'ai') banner.innerText = '🤖 ' + turnName + ' (BOT) CALCULATING...';
        else banner.innerText = 'WAITING FOR ' + turnName + '...';
    }
    banner.style.borderColor = currentColor;
    banner.style.background = '#0c1626';
}
function handleCellClick(r, c) {
    if ((gameMode === 'host' || gameMode === 'client') && activeTurn !== myRole) return;
    if (gameMode === 'ai' && activeTurn !== 'p1') return;
    if (gameMode === 'random_match' && activeTurn !== myRole) return;
    if (isLegalMoveTarget(activeTurn, r, c)) {
        processPieceMovement(r, c);
        AudioEngine.move();
        vibrate(15);
    }
}
function handleWallClick(type, r, c) {
    if ((gameMode === 'host' || gameMode === 'client') && activeTurn !== myRole) return;
    if (gameMode === 'ai' && activeTurn !== 'p1') return;
    if (gameMode === 'random_match' && activeTurn !== myRole) return;

    commitDirectWall(type, r, c);
}
function applyWallFromNetwork(data) {
    if (!data) return;
    if (data.wallType === 'h' && hWalls[data.r]) hWalls[data.r][data.c] = data.color;
    else if (data.wallType === 'v' && vWalls[data.r]) vWalls[data.r][data.c] = data.color;
}
function commitDirectWall(type, r, c) {
    if (type === 'h' && (!hWalls[r] || hWalls[r][c] !== null)) return;
    if (type === 'v' && (!vWalls[r] || vWalls[r][c] !== null)) return;
    const activeColor = PLAYER_COLORS[activeTurn];
    if (type === 'h') hWalls[r][c] = activeColor;
    else vWalls[r][c] = activeColor;
    let pathValid = true;
    for (const pKey in playerPieces) {
        if (!hasValidPathForPlayer(pKey)) { pathValid = false; break; }
    }
    if (!pathValid) {
        if (type === 'h') hWalls[r][c] = null;
        else vWalls[r][c] = null;
        triggerGameNotice('⚠️ PATH LOCKOUT REJECTED!');
        AudioEngine.error();
        hapticError();
        renderEngine();
        return;
    }
    matchWallCount++;
    if (activeTurn === myRole) matchWallsUsedByMe++;
    if (gameMode === 'host') {
        broadcastNetworkData({
            type: 'wall', wallType: type, r: r, c: c,
            color: activeColor, player: activeTurn
        });
    } else if (gameMode === 'client' && hostConnection) {
        hostConnection.send({
            type: 'wall', wallType: type, r: r, c: c,
            color: activeColor, player: activeTurn
        });
    } else if (gameMode === 'random_match' && activeTurn === myRole) {
        if (hostConnection) hostConnection.send({
            type: 'wall', wallType: type, r: r, c: c,
            color: activeColor, player: activeTurn
        });
    }
    AudioEngine.wall();
    vibrate(20);
    evaluateTurnShiftOffline(true);
}
function isWallBlocking(r1, c1, r2, c2) {
    if (r1 === r2) {
        const minC = Math.min(c1, c2);
        if (vWalls[r1] && vWalls[r1][minC] !== null) return true;
    }
    if (c1 === c2) {
        const minR = Math.min(r1, r2);
        if (hWalls[minR] && hWalls[minR][c1] !== null) return true;
    }
    return false;
}
function isPlayerAtGoal(pKey, r, c) {
    if (TOTAL_PLAYERS === 4) {
        const center = Math.floor(GRID_SIZE / 2);
        return r === center && c === center;
    }
    if (pKey === 'p1') return r === 0;
    if (pKey === 'p2') return r === GRID_SIZE - 1;
    if (pKey === 'p3') return c === GRID_SIZE - 1;
    if (pKey === 'p4') return c === 0;
    return false;
}
function getShortestPathDistance(pKey, startPos) {
    const visited = Array(GRID_SIZE).fill(null).map(function () {
        return Array(GRID_SIZE).fill(false);
    });
    const queue = [{ r: startPos.r, c: startPos.c, dist: 0 }];
    visited[startPos.r][startPos.c] = true;
    const dirs = [{ r: -1, c: 0 }, { r: 1, c: 0 }, { r: 0, c: -1 }, { r: 0, c: 1 }];
    while (queue.length > 0) {
        const curr = queue.shift();
        if (isPlayerAtGoal(pKey, curr.r, curr.c)) return curr.dist;
        for (let d = 0; d < dirs.length; d++) {
            const nr = curr.r + dirs[d].r;
            const nc = curr.c + dirs[d].c;
            if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
                if (!visited[nr][nc] && !isWallBlocking(curr.r, curr.c, nr, nc)) {
                    visited[nr][nc] = true;
                    queue.push({ r: nr, c: nc, dist: curr.dist + 1 });
                }
            }
        }
    }
    return Infinity;
}
function hasValidPathForPlayer(pKey) {
    if (!playerPieces[pKey]) return true;
    return getShortestPathDistance(pKey, playerPieces[pKey]) !== Infinity;
}
function isLegalMoveTarget(turn, tarR, tarC) {
    const loc = playerPieces[turn];
    if (!loc) return false;
    const dr = tarR - loc.r;
    const dc = tarC - loc.c;
    const absDr = Math.abs(dr);
    const absDc = Math.abs(dc);
    if ((absDr === 1 && dc === 0) || (dr === 0 && absDc === 1)) {
        if (isWallBlocking(loc.r, loc.c, tarR, tarC)) return false;
        for (const pKey in playerPieces) {
            if (pKey !== turn && playerPieces[pKey].r === tarR && playerPieces[pKey].c === tarC) return false;
        }
        return true;
    }
    if ((absDr === 2 && dc === 0) || (dr === 0 && absDc === 2)) {
        const midR = loc.r + (dr / 2);
        const midC = loc.c + (dc / 2);
        let oppPresent = false;
        for (const pKey in playerPieces) {
            if (pKey !== turn && playerPieces[pKey].r === midR && playerPieces[pKey].c === midC) {
                oppPresent = true;
                break;
            }
        }
        if (oppPresent) {
            if (isWallBlocking(loc.r, loc.c, midR, midC)) return false;
            if (isWallBlocking(midR, midC, tarR, tarC)) return false;
            return true;
        }
    }
    return false;
}
function processPieceMovement(tarR, tarC) {
    playerPieces[activeTurn] = { r: tarR, c: tarC };
    matchMoveCount++;
    if (gameMode === 'host') {
        broadcastNetworkData({
            type: 'move', player: activeTurn,
            coordinates: playerPieces[activeTurn]
        });
    } else if (gameMode === 'client' && hostConnection) {
        hostConnection.send({
            type: 'move', player: activeTurn,
            coordinates: playerPieces[activeTurn]
        });
    } else if (gameMode === 'random_match' && activeTurn === myRole) {
        if (hostConnection) hostConnection.send({
            type: 'move', player: activeTurn,
            coordinates: playerPieces[activeTurn]
        });
    }
    evaluateTurnShiftOffline(true);
}
function resetTurnTimer() {
    clearInterval(turnTimer);
    timeLeft = TURN_TIME_LIMIT;
    const display = $('match-timer-display');
    if (display) {
        display.innerText = 'TIME: ' + timeLeft + 's';
        display.classList.remove('timer-warning');
    }
    turnTimer = setInterval(function () {
        timeLeft--;
        if (display) {
            display.innerText = 'TIME: ' + timeLeft + 's';
            if (timeLeft <= 5) display.classList.add('timer-warning');
        }
        if (timeLeft <= 5 && timeLeft > 0) {
            AudioEngine.countdown();
        }
        if (timeLeft <= 0) {
            clearInterval(turnTimer);
            handleTurnTimeout();
        }
    }, 1000);
}
function handleTurnTimeout() {
    const isOnline = (gameMode === 'host' || gameMode === 'client' || gameMode === 'random_match');
    if (isOnline && activeTurn === myRole) {
        if (gameMode === 'host') broadcastNetworkData({ type: 'timeout' });
        else if (hostConnection) hostConnection.send({ type: 'timeout' });
        triggerGameNotice('⚠️ TIME OUT! TURN SKIPPED');
        AudioEngine.error();
        evaluateTurnShiftOffline(true);
    } else if (!isOnline) {
        triggerGameNotice('⚠️ TIME OUT! TURN SKIPPED');
        AudioEngine.error();
        evaluateTurnShiftOffline(true);
    }
}
function paintBoardOnVictory(winnerColor) {
    qsa('.cell').forEach(function (cell) {
        cell.style.backgroundColor = winnerColor;
    });
}
function evaluateTurnShiftOffline(shouldTriggerAI) {
    if (shouldTriggerAI === undefined) shouldTriggerAI = true;
    for (const pKey in playerPieces) {
        if (isPlayerAtGoal(pKey, playerPieces[pKey].r, playerPieces[pKey].c)) {
            clearInterval(turnTimer);
            paintBoardOnVictory(PLAYER_COLORS[pKey]);
            const winnerRole = pKey;
            setTimeout(function () { launchVictorySequence(winnerRole); }, 400);
            return;
        }
    }
    const currentIndex = turnOrder.indexOf(activeTurn);
    const nextIndex = (currentIndex + 1) % turnOrder.length;
    activeTurn = turnOrder[nextIndex];
    resetTurnTimer();
    renderEngine();
    if (gameMode === 'ai' && activeTurn !== 'p1' && shouldTriggerAI) {
        setTimeout(executeAdvancedEngineAI, BOT_THINK_DELAY);
    }
}
function enumerateWallCandidates() {
    const candidates = [];
    for (let r = 0; r < GRID_SIZE - 1; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            if (hWalls[r] && hWalls[r][c] === null) candidates.push({ type: 'h', r: r, c: c });
        }
    }
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE - 1; c++) {
            if (vWalls[r] && vWalls[r][c] === null) candidates.push({ type: 'v', r: r, c: c });
        }
    }
    return candidates;
}
function getAIParams() {
    switch (aiDifficulty) {
        case 'beginner': return { wallTrigger: 2, sampleSize: 10, aggressive: false };
        case 'intermediate': return { wallTrigger: 3, sampleSize: 20, aggressive: false };
        case 'pro': return { wallTrigger: 4, sampleSize: 30, aggressive: true };
        case 'god': return { wallTrigger: 5, sampleSize: 40, aggressive: true };
        case 'hacker': return { wallTrigger: 6, sampleSize: 50, aggressive: true };
        default: return { wallTrigger: 3, sampleSize: 20, aggressive: false };
    }
}
function executeAdvancedEngineAI() {
    const botRole = activeTurn;
    const botLoc = playerPieces[botRole];
    if (!botLoc) return;
    const params = getAIParams();
    const myDist = getShortestPathDistance(botRole, botLoc);
    let primaryOpponent = null;
    let minOppDist = Infinity;
    for (const pKey in playerPieces) {
        if (pKey === botRole) continue;
        const d = getShortestPathDistance(pKey, playerPieces[pKey]);
        if (d < minOppDist) { minOppDist = d; primaryOpponent = pKey; }
    }
    let bestWall = null;
    let maxDelay = 0;
    if (primaryOpponent && (minOppDist <= params.wallTrigger || params.aggressive)) {
        const walls = enumerateWallCandidates();
        const sampled = shuffle(walls).slice(0, params.sampleSize);
        for (let i = 0; i < sampled.length; i++) {
            const wall = sampled[i];
            if (wall.type === 'h') hWalls[wall.r][wall.c] = PLAYER_COLORS[botRole];
            else vWalls[wall.r][wall.c] = PLAYER_COLORS[botRole];
            let valid = true;
            for (const pKey in playerPieces) {
                if (!hasValidPathForPlayer(pKey)) { valid = false; break; }
            }
            if (valid) {
                const newOppDist = getShortestPathDistance(primaryOpponent, playerPieces[primaryOpponent]);
                const newMyDist = getShortestPathDistance(botRole, botLoc);
                const delay = newOppDist - minOppDist;
                const penalty = newMyDist - myDist;

                if (delay > 0 && penalty <= 0 && delay > maxDelay) {
                    maxDelay = delay;
                    bestWall = wall;
                }
            }
            if (wall.type === 'h') hWalls[wall.r][wall.c] = null;
            else vWalls[wall.r][wall.c] = null;
        }
    }
    if (bestWall && maxDelay > 0) {
        if (bestWall.type === 'h') hWalls[bestWall.r][bestWall.c] = PLAYER_COLORS[botRole];
        else vWalls[bestWall.r][bestWall.c] = PLAYER_COLORS[botRole];
        if (botRole === myRole) matchWallsUsedByMe++;
        matchWallCount++;
        evaluateTurnShiftOffline(true);
        return;
    }
    const legalMoves = [];
    const dirs = [{ r: -1, c: 0 }, { r: 1, c: 0 }, { r: 0, c: -1 }, { r: 0, c: 1 }];
    for (let d = 0; d < dirs.length; d++) {
        const nr = botLoc.r + dirs[d].r;
        const nc = botLoc.c + dirs[d].c;
        if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
            if (isLegalMoveTarget(botRole, nr, nc)) {
                legalMoves.push({ r: nr, c: nc });
            }
        }
    }
    if (legalMoves.length > 0) {
        legalMoves.sort(function (a, b) {
            return getShortestPathDistance(botRole, a) - getShortestPathDistance(botRole, b);
        });
        playerPieces[botRole] = legalMoves[0];
        matchMoveCount++;
    } else {
        const walls = enumerateWallCandidates();
        for (let i = 0; i < walls.length; i++) {
            const wall = walls[i];
            if (wall.type === 'h') hWalls[wall.r][wall.c] = PLAYER_COLORS[botRole];
            else vWalls[wall.r][wall.c] = PLAYER_COLORS[botRole];
            if (hasValidPathForPlayer(botRole)) break;
            if (wall.type === 'h') hWalls[wall.r][wall.c] = null;
            else vWalls[wall.r][wall.c] = null;
        }
    }
    evaluateTurnShiftOffline(true);
}
function launchVictorySequence(winningRole) {
    clearInterval(turnTimer);
    const titleHeader = $('victory-header-status');
    const subtitleText = $('winner-declaration-text');
    const shareBtn = $('share-results-btn');
    const cardBox = $('victory-card-box');
    const localWon = (gameMode === 'pass') ||
        (gameMode === 'ai' && winningRole === 'p1') ||
        (gameMode !== 'pass' && gameMode !== 'ai' && myRole === winningRole);
    const winnerName = roomPlayers[winningRole] || PLAYER_NAMES_DEFAULT[winningRole];
    const winColor = PLAYER_COLORS[winningRole];
    const elapsed = Math.floor((Date.now() - matchStartTime) / 1000);
    if (localWon) {
        if (titleHeader) { titleHeader.innerText = 'VICTORY!'; titleHeader.style.color = winColor; }
        if (cardBox) cardBox.style.borderColor = winColor;
        if (shareBtn) shareBtn.style.display = 'inline-block';
        if (subtitleText) {
            subtitleText.innerText = 'CONGRATULATIONS ' + winnerName + '! YOU DOMINATED THE ARENA!';
            subtitleText.style.color = winColor;
        }
        showScreen('victory-screen');
        startCelebrationCanvas();
        AudioEngine.victory();
        hapticSuccess();
        recordMatchResult(true, matchMoveCount, matchWallsUsedByMe, elapsed);
    } else {
        if (titleHeader) { titleHeader.innerText = 'DEFEAT!'; titleHeader.style.color = '#ff5252'; }
        if (cardBox) cardBox.style.borderColor = '#ff5252';
        if (shareBtn) shareBtn.style.display = 'none';
        if (subtitleText) {
            subtitleText.innerText = winnerName + ' WON THE MATCH! BETTER LUCK NEXT TIME!';
            subtitleText.style.color = '#ff5252';
        }
        showScreen('victory-screen');
        stopCelebrationCanvas();
        AudioEngine.defeat();
        hapticError();
        recordMatchResult(false, matchMoveCount, matchWallsUsedByMe, elapsed);
    }
    const movesEl = $('vstat-moves');
    const timeEl = $('vstat-time');
    const wallsEl = $('vstat-walls');
    if (movesEl) movesEl.textContent = String(matchMoveCount);
    if (timeEl) timeEl.textContent = formatTime(elapsed);
    if (wallsEl) wallsEl.textContent = String(matchWallsUsedByMe);
}
function startCelebrationCanvas() {
    stopCelebrationCanvas();
    const canvas = $('firecracker-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    let particles = [];
    function spawnBurst() {
        const sx = Math.random() * canvas.width;
        const sy = Math.random() * (canvas.height * 0.5);
        const palette = [PLAYER_COLORS.p1, PLAYER_COLORS.p2, PLAYER_COLORS.p3, PLAYER_COLORS.p4];
        const color = pickRandom(palette);
        for (let i = 0; i < 40; i++) {
            particles.push({
                x: sx, y: sy,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8,
                alpha: 1, color: color
            });
        }
    }
    firecrackerInterval = setInterval(spawnBurst, 350);
    function animate() {
        const victoryScreen = $('victory-screen');
        if (!victoryScreen || !victoryScreen.classList.contains('active')) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.alpha -= 0.012;
            if (p.alpha <= 0) { particles.splice(i, 1); continue; }
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.alpha;
            ctx.fillRect(p.x, p.y, 6, 6);
        }
        ctx.globalAlpha = 1;
        requestAnimationFrame(animate);
    }
    animate();
}
function stopCelebrationCanvas() {
    clearInterval(firecrackerInterval);
    firecrackerInterval = null;
}
let pausedTurnTimer = null;
function togglePauseMenu(show) {
    const el = $('pause-overlay');
    if (!el) return;

    if (show) {
        el.classList.add('show');
        if (turnTimer) { clearInterval(turnTimer); pausedTurnTimer = turnTimer; turnTimer = null; }
        AudioEngine.select();
        hapticTap();
    } else {
        el.classList.remove('show');
        if (!turnTimer && timeLeft > 0 && isScreenActive('game-screen')) {
            turnTimer = setInterval(function () {
                timeLeft--;
                const display = $('match-timer-display');
                if (display) display.innerText = 'TIME: ' + timeLeft + 's';
                if (timeLeft <= 0) {
                    clearInterval(turnTimer);
                    handleTurnTimeout();
                }
            }, 1000);
        }
    }
}
window.togglePauseMenu = togglePauseMenu;
function doActualExit() {
    clearInterval(turnTimer);
    turnTimer = null;
    if (peerNode) {
        try { peerNode.destroy(); } catch (e) { }
        peerNode = null;
    }
    networkConnections = {};
    hostConnection = null;
    stopCelebrationCanvas();
    showScreen('menu-screen');
    refreshRewardChip();
}
function disconnectPeer() {
    doActualExit();
}
function confirmExit() {
    const modal = $('exit-confirm-modal');
    if (modal && modal.style.display === 'flex') {
        modal.style.display = 'none';
        doActualExit();
        return;
    }
    if (isScreenActive('game-screen')) {
        toggleModal('exit-confirm-modal', true);
        return;
    }
    doActualExit();
}
window.confirmExit = confirmExit;
window.disconnectPeer = disconnectPeer;
const EMOTES = ['👍', '😂', '😮', '🔥', '💀', '🎯', '🤝', '👑'];
function sendEmote(emote) {
    if (!emote) return;
    if (gameMode === 'host') {
        broadcastNetworkData({ type: 'emote', player: myRole, emote: emote });
        showEmote(myRole, emote);
    } else if (gameMode === 'client' && hostConnection) {
        hostConnection.send({ type: 'emote', player: myRole, emote: emote });
        showEmote(myRole, emote);
    } else {
        showEmote(myRole, emote);
    }
}
function showEmote(playerRole, emote) {
    const banner = $('bottom-turn-banner');
    if (!banner) return;
    const div = document.createElement('div');
    div.className = 'emote-bubble';
    div.textContent = emote;
    div.style.position = 'fixed';
    div.style.bottom = '90px';
    div.style.left = '50%';
    div.style.transform = 'translateX(-50%)';
    div.style.fontSize = '40px';
    div.style.zIndex = '9999';
    div.style.pointerEvents = 'none';
    div.style.animation = 'emotePop 1.5s ease-out forwards';
    document.body.appendChild(div);
    setTimeout(function () { div.remove(); }, 1500);
}
function sendChat(message) {
    if (!message) return;
    if (gameMode === 'host') {
        broadcastNetworkData({ type: 'chat', player: myRole, message: message });
    } else if (gameMode === 'client' && hostConnection) {
        hostConnection.send({ type: 'chat', player: myRole, message: message });
    }
    showChat(myRole, message);
}
function showChat(playerRole, message) {
    const log = $('game-live-notice');
    if (!log) return;
    const name = roomPlayers[playerRole] || PLAYER_NAMES_DEFAULT[playerRole];
    log.innerText = name + ': ' + message;
}
document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
        const pause = $('pause-overlay');
        if (pause && pause.classList.contains('show')) { togglePauseMenu(false); return; }
        if (isScreenActive('game-screen')) { togglePauseMenu(true); return; }
        if (isScreenActive('victory-screen')) { doActualExit(); return; }
        const exitModal = $('exit-confirm-modal');
        if (exitModal && exitModal.style.display === 'flex') {
            toggleModal('exit-confirm-modal', false);
        }
    }
    if (!isScreenActive('game-screen')) return;
    const canMove = (gameMode === 'pass') ||
        (gameMode === 'ai' && activeTurn === 'p1') ||
        ((gameMode === 'host' || gameMode === 'client' || gameMode === 'random_match') && activeTurn === myRole);
    if (!canMove) return;
    const loc = playerPieces[activeTurn];
    if (!loc) return;
    let nr = loc.r, nc = loc.c;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') nr--;
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') nr++;
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') nc--;
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') nc++;
    else return;
    e.preventDefault();
    if (isLegalMoveTarget(activeTurn, nr, nc)) {
        processPieceMovement(nr, nc);
        AudioEngine.move();
        vibrate(15);
    }
});
function shareVictoryTray() {
    const text = '⚔️ Blockade match dominated! Try outsmarting my strategic walls: ' + window.location.href;
    if (navigator.share) {
        navigator.share({ title: 'BLOCKADE CONQUEST', text: text, url: window.location.href })
            .catch(function () { });
    } else {
        copyTextToClipboard(text, function () {
            triggerGameNotice('LINK SAVED TO CLIPBOARD!', true);
        });
    }
}
window.shareVictoryTray = shareVictoryTray;
function rematchRequest() {
    if (gameMode === 'pass' || gameMode === 'ai') {
        showToast('STARTING REMATCH...');
        AudioEngine.select();
        hapticTap();
        setTimeout(setupFreshMatch, 400);
        return;
    }
    if (gameMode === 'host') {
        broadcastNetworkData({ type: 'rematch', player: myRole });
        showToast('REMATCH REQUEST SENT');
    } else if (gameMode === 'client' && hostConnection) {
        hostConnection.send({ type: 'rematch', player: myRole });
        showToast('REMATCH REQUEST SENT');
    } else {
        showToast('REMATCH UNAVAILABLE');
    }
}
window.rematchRequest = rematchRequest;
function initApp() {
    if (MAINTENANCE_SWITCH) {
        showScreen('maintenance-screen');
        return;
    }
    showScreen('menu-screen');
    applySettings();
    refreshRewardChip();
    renderLeaderboard();
    animateNewsTicker();
    setTimeout(function () {
        const p = $('preloader-screen');
        if (p) {
            p.classList.remove('active-screen');
            p.style.display = 'none';
        }
        const ticker = $('news-ticker');
        if (ticker) ticker.classList.remove('hide');
    }, 900);
    const chip = $('daily-reward-chip');
    if (chip) {
        chip.onclick = function () {
            if (canClaimDailyReward()) toggleModal('daily-reward-modal', true);
            else showToast('ALREADY CLAIMED TODAY');
        };
    }
    const streakEl = $('streak-count');
    if (streakEl) {
        const s = parseInt(Storage.getString(STORAGE_KEYS.REWARD_STREAK, '1'), 10) || 1;
        streakEl.textContent = String(s);
    }
    attachEmoteBarIfNeeded();
}
function attachEmoteBarIfNeeded() {
    const gameScreen = $('game-screen');
    if (!gameScreen) return;
    if ($('emote-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'emote-bar';
    bar.style.cssText = 'position:fixed;right:6px;bottom:80px;display:flex;flex-direction:column;gap:4px;z-index:500;';
    EMOTES.forEach(function (em) {
        const btn = document.createElement('button');
        btn.textContent = em;
        btn.style.cssText = 'width:36px;height:36px;background:#0c1626;border:2px solid #ff9b13;color:#fff;cursor:pointer;font-size:16px;border-radius:4px;';
        btn.onclick = function () { sendEmote(em); };
        bar.appendChild(btn);
    });
    document.body.appendChild(bar);
}
window.addEventListener('DOMContentLoaded', initApp);
if (document.readyState === 'interactive' || document.readyState === 'complete') {
    setTimeout(initApp, 0);
}
window.Blockade = {
    version: APP_VERSION,
    getStats: getStats,
    getSettings: getSettings,
    getCoins: getCoins,
    getLeaderboard: getLeaderboard,
    getUnlockedAchievements: getUnlockedAchievements,
    ACHIEVEMENTS: ACHIEVEMENTS
};
