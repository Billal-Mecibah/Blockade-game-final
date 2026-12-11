
const APP_VERSION = '2.1.0';
/* ---- Official rules (Quoridor-style) ---- */
const GRID_SIZE = 9;              // 9x9 playable cells
const TOTAL_PLAYERS = 2;
const WALLS_PER_PLAYER = 10;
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
let hWalls = []; // hWalls[r][c] blocks vertical move between (r,c) and (r+1,c), r:0..GRID_SIZE-2, c:0..GRID_SIZE-1
let vWalls = []; // vWalls[r][c] blocks horizontal move between (r,c) and (r,c+1), r:0..GRID_SIZE-1, c:0..GRID_SIZE-2
const wallsRemaining = { p1: WALLS_PER_PLAYER, p2: WALLS_PER_PLAYER }; // mutated in place to keep references
let turnTimer = null;
let timeLeft = TURN_TIME_LIMIT;
let matchStartTime = 0;
let matchMoveCount = 0;
let matchWallsUsed = { p1: 0, p2: 0 };
let pausedByMenu = false;
let gameOver = false;
let winner = null;
let actionLock = false; // prevents duplicate/simultaneous actions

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
    myRole = 'p1';
    playerNames = { p1: 'You', p2: 'Computer' };
    setupFreshMatch();
}
window.startSoloGame = startSoloGame;

function startLocalGame() {
    gameMode = 'pass';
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

/* ---------- Match setup ---------- */
function setupFreshMatch() {
    clearInterval(turnTimer);
    turnTimer = null;
    pausedByMenu = false;
    gameOver = false;
    winner = null;
    actionLock = false;
    matchStartTime = Date.now();
    matchMoveCount = 0;
    matchWallsUsed = { p1: 0, p2: 0 };
    wallsRemaining.p1 = WALLS_PER_PLAYER;
    wallsRemaining.p2 = WALLS_PER_PLAYER;
    Object.keys(wallsRemaining).forEach(function(k){ if(k!=='p1' && k!=='p2') delete wallsRemaining[k]; });

    turnOrder = ['p1', 'p2'];
    // In local multiplayer, randomize who starts for fairness; in AI, player starts.
    activeTurn = (gameMode === 'pass') ? (Math.random() < 0.5 ? 'p1' : 'p2') : 'p1';

    // Official setup: P1 center of bottom row, P2 center of top row (opposite rows).
    // Reset positions (mutate in place to preserve references)
    playerPieces.p1 = { r: GRID_SIZE - 1, c: Math.floor(GRID_SIZE / 2) };
    playerPieces.p2 = { r: 0, c: Math.floor(GRID_SIZE / 2) };
    // remove any extra keys
    Object.keys(playerPieces).forEach(function(k){ if(k!=='p1' && k!=='p2') delete playerPieces[k]; });

    // Reset walls (mutate arrays in place to preserve references)
    hWalls.length = 0;
    for (let r = 0; r < GRID_SIZE - 1; r++) {
        const row = [];
        for (let c = 0; c < GRID_SIZE; c++) row.push(null);
        hWalls.push(row);
    }
    vWalls.length = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
        const row = [];
        for (let c = 0; c < GRID_SIZE - 1; c++) row.push(null);
        vWalls.push(row);
    }

    showScreen('game-screen');
    updatePlayerPanels();
    renderEngine();
    triggerTimedRuleNotice();
    resetTurnTimer();
    AudioEngine.select();
}

function triggerTimedRuleNotice() {
    const noticeBox = $('match-startup-notice');
    const noticeText = $('startup-notice-text');
    if (!noticeBox || !noticeText) return;
    let text = '';
    if (gameMode === 'ai') {
        text = 'You are Red (bottom). The computer is Blue (top).\\nReach the opposite edge to win. You may move one space or place one wall per turn.';
    } else {
        text = playerNames.p1 + ' is Red (bottom). ' + playerNames.p2 + ' is Blue (top).\\nReach the opposite edge to win. Take turns moving one space or placing one wall.';
    }
    noticeText.textContent = text;
    noticeBox.classList.remove('hide');
    setTimeout(function () { noticeBox.classList.add('hide'); }, 4500);
}

function updatePlayerPanels() {
    const p1Name = $('panel-p1-name');
    const p2Name = $('panel-p2-name');
    if (p1Name) p1Name.textContent = playerNames.p1 || 'Player 1';
    if (p2Name) p2Name.textContent = playerNames.p2 || 'Player 2';

    const identityTag = $('identity-tag');
    if (identityTag) {
        if (gameMode === 'ai') {
            identityTag.textContent = 'You: ' + (playerNames.p1 || 'Player 1');
            identityTag.style.borderColor = PLAYER_COLORS.p1;
            identityTag.style.color = PLAYER_COLORS.p1;
        } else {
            identityTag.textContent = 'Local match';
            identityTag.style.borderColor = 'rgba(107,10,203,0.6)';
            identityTag.style.color = '#F5F0FF';
        }
    }
    updateWallCounter();
}

function updateWallCounter() {
    const wallCounter = $('wall-counter-display');
    if (!wallCounter) return;
    const p1w = (wallsRemaining && typeof wallsRemaining.p1 === 'number') ? wallsRemaining.p1 : WALLS_PER_PLAYER;
    const p2w = (wallsRemaining && typeof wallsRemaining.p2 === 'number') ? wallsRemaining.p2 : WALLS_PER_PLAYER;
    if (gameMode === 'ai') {
        wallCounter.textContent = 'Your walls: ' + p1w + ' | AI: ' + p2w;
    } else {
        wallCounter.textContent = (playerNames.p1 || 'P1') + ': ' + p1w + ' walls | ' + (playerNames.p2 || 'P2') + ': ' + p2w + ' walls';
    }
}

function updateTurnUI() {
    const banner = $('bottom-turn-banner');
    if (!banner) return;
    const turnName = playerNames[activeTurn] || PLAYER_NAMES_DEFAULT[activeTurn];
    const color = PLAYER_COLORS[activeTurn];
    const isMyTurn = (gameMode === 'ai' && activeTurn === 'p1') || (gameMode === 'pass');
    const isAiThinking = (gameMode === 'ai' && activeTurn !== 'p1');

    banner.classList.remove('turn-p1', 'turn-p2', 'pulse-active');
    banner.classList.add(activeTurn === 'p1' ? 'turn-p1' : 'turn-p2');

    if (gameMode === 'ai') {
        if (activeTurn === 'p1') {
            banner.textContent = 'Your turn (' + turnName + ') - move or place a wall';
            banner.classList.add('pulse-active');
        } else {
            banner.textContent = 'Computer is thinking...';
        }
    } else {
        banner.textContent = turnName + "'s turn (" + (activeTurn === 'p1' ? 'Red' : 'Blue') + ') - move or place a wall';
        banner.classList.add('pulse-active');
    }
    banner.style.borderColor = color;

    // panel highlighting
    const p1Panel = $('player-panel-p1');
    const p2Panel = $('player-panel-p2');
    const p1Status = $('panel-p1-status');
    const p2Status = $('panel-p2-status');
    if (p1Panel) p1Panel.classList.toggle('active-turn', activeTurn === 'p1');
    if (p2Panel) p2Panel.classList.toggle('active-turn', activeTurn === 'p2');
    if (p1Status) p1Status.textContent = activeTurn === 'p1' ? 'Your move' : 'Waiting';
    if (p2Status) {
        if (activeTurn === 'p2') p2Status.textContent = (gameMode === 'ai') ? 'Thinking...' : 'Your move';
        else p2Status.textContent = 'Waiting';
    }

    // subtitle/notice
    const notice = $('game-live-notice');
    if (notice) {
        if (gameMode === 'ai') {
            notice.textContent = activeTurn === 'p1' ? 'Tip: use walls to slow the computer, but never fully block a path.' : 'The computer is planning its move.';
        } else {
            const other = activeTurn === 'p1' ? playerNames.p2 : playerNames.p1;
            notice.textContent = 'Hand the device to ' + turnName + ' when ready. ' + other + ' please wait.';
        }
    }
}

/* ---------- Board rendering ---------- */
function renderEngine() {
    const board = $('game-board');
    if (!board) return;
    board.innerHTML = '';
    // No rotation in local/single - keep board upright for clarity (Red at bottom, Blue at top)
    board.style.transform = 'none';

    const totalCols = (GRID_SIZE * 2) - 1;
    const totalRows = (GRID_SIZE * 2) - 1;
    const template = [];
    for (let i = 0; i < GRID_SIZE; i++) {
        template.push('1fr');
        if (i < GRID_SIZE - 1) template.push('12px');
    }
    board.style.gridTemplateColumns = template.join(' ');
    board.style.gridTemplateRows = template.join(' ');

    for (let r = 0; r < totalRows; r++) {
        for (let c = 0; c < totalCols; c++) {
            const isCellRow = (r % 2 === 0);
            const isCellCol = (c % 2 === 0);
            const cellR = Math.floor(r / 2);
            const cellC = Math.floor(c / 2);

            if (isCellRow && isCellCol) {
                renderCell(board, cellR, cellC);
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
    updateTurnUI();
}

function renderCell(board, cellR, cellC) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.id = 'cell-' + cellR + '-' + cellC;

    // Goal edges
    if (cellR === 0) cell.classList.add('glow-top');
    if (cellR === GRID_SIZE - 1) cell.classList.add('glow-bottom');

    // Mark reachable cells for current player (subtle hint)
    const canInteract = canCurrentHumanAct();
    if (canInteract && isLegalMoveTarget(activeTurn, cellR, cellC)) {
        cell.classList.add('legal-move');
    }

    cell.onclick = function () { handleCellClick(cellR, cellC); };

    // Pieces
    for (const pKey in playerPieces) {
        if (playerPieces[pKey].r === cellR && playerPieces[pKey].c === cellC) {
            const piece = document.createElement('div');
            piece.className = 'game-piece';
            piece.style.backgroundColor = PLAYER_COLORS[pKey];
            piece.style.boxShadow = '0 0 10px ' + PLAYER_COLORS[pKey] + ', 0 0 2px rgba(0,0,0,0.6)';
            piece.setAttribute('aria-label', (playerNames[pKey] || pKey) + ' piece');
            cell.appendChild(piece);

            // mark active player's piece
            if (pKey === activeTurn) cell.classList.add('has-active-piece');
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
        line.setAttribute('role', 'button');
        line.setAttribute('aria-label', 'Place vertical wall');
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
        line.setAttribute('role', 'button');
        line.setAttribute('aria-label', 'Place horizontal wall');
    }
    board.appendChild(line);
}

function canCurrentHumanAct() {
    if (gameOver) return false;
    if (actionLock) return false;
    if (isPaused()) return false;
    if (!isScreenActive('game-screen')) return false;
    if (gameMode === 'ai') return activeTurn === 'p1';
    return true; // pass mode: both are human on same device
}
function isPaused() {
    const pause = $('pause-overlay');
    return !!(pause && (pause.classList.contains('show') || pause.style.display === 'flex'));
}

/* ---------- Interaction ---------- */
function handleCellClick(r, c) {
    if (!canCurrentHumanAct()) return;
    if (isLegalMoveTarget(activeTurn, r, c)) {
        processPieceMovement(r, c);
        AudioEngine.move();
    } else {
        // gentle feedback for near-miss attempts
        const loc = playerPieces[activeTurn];
        if (loc) {
            const dr = Math.abs(r - loc.r);
            const dc = Math.abs(c - loc.c);
            if ((dr + dc) >= 1 && (dr + dc) <= 3) {
                triggerGameNotice('That move is not allowed.');
                AudioEngine.error();
            }
        }
    }
}

function handleWallClick(type, r, c) {
    if (!canCurrentHumanAct()) return;
    attemptWallPlacement(activeTurn, type, r, c, true);
}

/* ---------- Wall rules (official, 2-segment walls) ---------- */
function wallsLeft(player) {
    return (wallsRemaining && typeof wallsRemaining[player] === 'number') ? wallsRemaining[player] : 0;
}

function canPlaceWallAt(anchorType, r, c, player) {
    // player: whose wall (for inventory check). if null, skip inventory check (used internally)
    if (gameOver) return { ok: false, reason: 'game_over' };
    if (player && wallsLeft(player) <= 0) return { ok: false, reason: 'no_walls' };

    if (anchorType === 'h') {
        // Horizontal wall at anchor (r,c) blocks vertical movement across row boundary r for columns c and c+1.
        // Needs hWalls[r][c] and hWalls[r][c+1].
        if (r < 0 || r > GRID_SIZE - 2 || c < 0 || c > GRID_SIZE - 2) return { ok: false, reason: 'bounds' };
        if (hWalls[r][c] !== null || hWalls[r][c + 1] !== null) return { ok: false, reason: 'overlap' };
        // crossing: a vertical wall centered at same anchor would use vWalls[r][c] and vWalls[r+1][c]
        if (vWalls[r] && vWalls[r + 1] && vWalls[r][c] !== null && vWalls[r + 1][c] !== null) {
            return { ok: false, reason: 'cross' };
        }
        return { ok: true };
    } else if (anchorType === 'v') {
        // Vertical wall at anchor (r,c) blocks horizontal movement across col boundary c for rows r and r+1.
        if (r < 0 || r > GRID_SIZE - 2 || c < 0 || c > GRID_SIZE - 2) return { ok: false, reason: 'bounds' };
        if (vWalls[r][c] !== null || vWalls[r + 1][c] !== null) return { ok: false, reason: 'overlap' };
        // crossing
        if (hWalls[r] && hWalls[r][c] !== null && hWalls[r][c + 1] !== null) {
            return { ok: false, reason: 'cross' };
        }
        return { ok: true };
    }
    return { ok: false, reason: 'type' };
}

function applyWall(anchorType, r, c, color) {
    if (anchorType === 'h') {
        hWalls[r][c] = color;
        hWalls[r][c + 1] = color;
    } else {
        vWalls[r][c] = color;
        vWalls[r + 1][c] = color;
    }
}

function removeWall(anchorType, r, c) {
    if (anchorType === 'h') {
        hWalls[r][c] = null;
        hWalls[r][c + 1] = null;
    } else {
        vWalls[r][c] = null;
        vWalls[r + 1][c] = null;
    }
}

function wallPlacementPreservesPaths(anchorType, r, c) {
    // Temporarily apply, test BFS for both players, restore.
    applyWall(anchorType, r, c, '#temp');
    let ok = true;
    for (const pKey in playerPieces) {
        if (!hasValidPathForPlayer(pKey)) { ok = false; break; }
    }
    removeWall(anchorType, r, c);
    return ok;
}

function getWallAnchorsForClick(type, r, c) {
    // Convert a clicked segment to possible 2-segment wall anchors.
    // For horizontal wall (type 'h'): segment (r,c) can belong to anchor (r,c) or (r,c-1).
    // For vertical wall (type 'v'): segment (r,c) can belong to anchor (r,c) or (r-1,c).
    const anchors = [];
    if (type === 'h') {
        if (c <= GRID_SIZE - 2) anchors.push({ r: r, c: c });       // clicked segment is left part
        if (c - 1 >= 0) anchors.push({ r: r, c: c - 1 });           // clicked segment is right part
    } else {
        if (r <= GRID_SIZE - 2) anchors.push({ r: r, c: c });       // top part
        if (r - 1 >= 0) anchors.push({ r: r - 1, c: c });           // bottom part
    }
    // de-dup
    const seen = {};
    return anchors.filter(function (a) {
        const k = a.r + ',' + a.c;
        if (seen[k]) return false;
        seen[k] = true;
        return true;
    });
}

function attemptWallPlacement(player, type, segR, segC, isHuman) {
    if (gameOver || actionLock) return false;
    if (player !== activeTurn) return false;
    if (wallsLeft(player) <= 0) {
        if (isHuman) { triggerGameNotice('No walls remaining.'); AudioEngine.error(); }
        return false;
    }

    // Resolve click to a legal anchor (prefer anchor where clicked segment is the "start")
    const anchors = getWallAnchorsForClick(type, segR, segC);
    let chosen = null;
    for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        const check = canPlaceWallAt(type, a.r, a.c, player);
        if (!check.ok) continue;
        if (!wallPlacementPreservesPaths(type, a.r, a.c)) continue;
        chosen = a;
        break;
    }

    if (!chosen) {
        if (isHuman) {
            // give specific feedback when possible
            const a0 = anchors[0];
            if (a0) {
                const check = canPlaceWallAt(type, a0.r, a0.c, player);
                if (check.reason === 'overlap' || check.reason === 'cross') {
                    triggerGameNotice('You cannot place a wall there. Walls cannot overlap or cross.');
                } else if (check.reason === 'bounds') {
                    triggerGameNotice('You cannot place a wall outside the board.');
                } else {
                    // maybe path blocked
                    // test path block on any anchor candidate
                    let pathBlocked = false;
                    for (let i = 0; i < anchors.length; i++) {
                        const a = anchors[i];
                        const chk = canPlaceWallAt(type, a.r, a.c, player);
                        if (chk.ok && !wallPlacementPreservesPaths(type, a.r, a.c)) { pathBlocked = true; break; }
                    }
                    if (pathBlocked) triggerGameNotice('You cannot place a wall there. Every player must have a path to their goal.');
                    else triggerGameNotice('You cannot place a wall there.');
                }
            } else {
                triggerGameNotice('You cannot place a wall there.');
            }
            AudioEngine.error();
            renderEngine();
        }
        return false;
    }

    // Commit (atomic turn action)
    actionLock = true;
    applyWall(type, chosen.r, chosen.c, PLAYER_COLORS[player]);
    wallsRemaining[player] = wallsLeft(player) - 1;
    matchWallsUsed[player] = (matchWallsUsed[player] || 0) + 1;
    updateWallCounter();
    AudioEngine.wall();
    evaluateTurnShift(true);
    return true;
}

/* ---------- Rules / pathfinding ---------- */
function inBounds(r, c) {
    return r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE;
}

function isWallBlocking(r1, c1, r2, c2) {
    // only adjacent-cell passages are valid
    const dr = Math.abs(r1 - r2);
    const dc = Math.abs(c1 - c2);
    if (dr + dc !== 1) return true;
    if (!inBounds(r1, c1) || !inBounds(r2, c2)) return true;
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
    if (pKey === 'p1') return r === 0;             // P1 reaches any cell in opposite starting row (top)
    if (pKey === 'p2') return r === GRID_SIZE - 1;  // P2 reaches any cell in P1 starting row (bottom)
    return false;
}

function getShortestPathDistance(pKey, startPos) {
    const visited = Array(GRID_SIZE).fill(null).map(function () { return Array(GRID_SIZE).fill(false); });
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

function getOpponentKey(turn) {
    return turn === 'p1' ? 'p2' : 'p1';
}

function isOccupiedBy(r, c, pKey) {
    const p = playerPieces[pKey];
    return !!p && p.r === r && p.c === c;
}

/*
 * OFFICIAL QUORIDOR-STYLE MOVE RULES (2 players)
 * Returns array of {r,c} legal destinations for `turn`.
 * - Normal: one orthogonal step to empty cell if no wall blocks the passage.
 * - Straight jump: if opponent adjacent and cell behind opponent is inside, empty, and no walls block
 *   (mover->opponent and opponent->landing), jump straight over.
 * - Diagonal jump: ONLY when straight jump is not possible because the cell behind opponent is off-board
 *   or blocked by a wall. Then may move to opponent's adjacent side cells if passages are open.
 * - Diagonal movement is not allowed otherwise.
 */
function getLegalMoves(turn) {
    const loc = playerPieces[turn];
    if (!loc || gameOver) return [];
    const oppKey = getOpponentKey(turn);
    const opp = playerPieces[oppKey];
    const dirs = [
        { r: -1, c: 0 },
        { r: 1, c: 0 },
        { r: 0, c: -1 },
        { r: 0, c: 1 }
    ];
    const moves = [];
    const seen = {};

    function addMove(r, c) {
        const k = r + ',' + c;
        if (seen[k]) return;
        seen[k] = true;
        moves.push({ r: r, c: c });
    }

    for (let i = 0; i < dirs.length; i++) {
        const d = dirs[i];
        const nr = loc.r + d.r;
        const nc = loc.c + d.c;
        if (!inBounds(nr, nc)) continue;
        if (isWallBlocking(loc.r, loc.c, nr, nc)) continue;

        // Adjacent empty cell -> normal move
        if (!opp || !(opp.r === nr && opp.c === nc)) {
            // must not be occupied (safety; only 2 players)
            let occupied = false;
            for (const pk in playerPieces) {
                if (pk !== turn && playerPieces[pk].r === nr && playerPieces[pk].c === nc) { occupied = true; break; }
            }
            if (!occupied) addMove(nr, nc);
            continue;
        }

        // Opponent is adjacent in direction d: try straight jump
        const jumpR = opp.r + d.r;
        const jumpC = opp.c + d.c;
        const straightPossible = inBounds(jumpR, jumpC) && !isWallBlocking(opp.r, opp.c, jumpR, jumpC);

        if (straightPossible) {
            // Straight jump allowed only if landing is empty
            let jumpOccupied = false;
            for (const pk in playerPieces) {
                if (pk !== turn && playerPieces[pk].r === jumpR && playerPieces[pk].c === jumpC) { jumpOccupied = true; break; }
            }
            if (!jumpOccupied) addMove(jumpR, jumpC);
            // IMPORTANT: when straight jump is available, diagonal jump is NOT allowed.
            continue;
        }

        // Straight jump NOT possible (behind off-board or blocked by wall) -> diagonal jumps allowed
        const sideDirs = (d.r !== 0)
            ? [{ r: 0, c: -1 }, { r: 0, c: 1 }]
            : [{ r: -1, c: 0 }, { r: 1, c: 0 }];

        for (let s = 0; s < sideDirs.length; s++) {
            const sd = sideDirs[s];
            const diagR = opp.r + sd.r;
            const diagC = opp.c + sd.c;
            if (!inBounds(diagR, diagC)) continue;
            // passage from opponent to diagonal landing must be open
            if (isWallBlocking(opp.r, opp.c, diagR, diagC)) continue;
            // landing must be empty
            let diagOccupied = false;
            for (const pk in playerPieces) {
                if (pk !== turn && playerPieces[pk].r === diagR && playerPieces[pk].c === diagC) { diagOccupied = true; break; }
            }
            if (!diagOccupied) addMove(diagR, diagC);
        }
    }

    return moves;
}

function isLegalMoveTarget(turn, tarR, tarC) {
    if (gameOver) return false;
    if (!inBounds(tarR, tarC)) return false;
    const moves = getLegalMoves(turn);
    for (let i = 0; i < moves.length; i++) {
        if (moves[i].r === tarR && moves[i].c === tarC) return true;
    }
    return false;
}

function commitMove(player, tarR, tarC, shouldTriggerAI) {
    if (gameOver || actionLock) return false;
    if (player !== activeTurn) return false;
    if (!isLegalMoveTarget(player, tarR, tarC)) return false;

    actionLock = true;
    playerPieces[player] = { r: tarR, c: tarC };
    matchMoveCount++;
    evaluateTurnShift(shouldTriggerAI);
    return true;
}

function processPieceMovement(tarR, tarC) {
    if (!canCurrentHumanAct()) return false;
    return commitMove(activeTurn, tarR, tarC, true);
}

/* ---------- Turn / timer / win ---------- */
function resetTurnTimer() {
    clearInterval(turnTimer);
    turnTimer = null;
    timeLeft = TURN_TIME_LIMIT;
    const display = $('match-timer-display');
    if (display) {
        display.textContent = 'Time: ' + timeLeft + 's';
        display.classList.remove('timer-warning');
    }
    turnTimer = setInterval(function () {
        if (pausedByMenu || !isScreenActive('game-screen')) return;
        timeLeft--;
        if (display) {
            display.textContent = 'Time: ' + timeLeft + 's';
            if (timeLeft <= 5) display.classList.add('timer-warning');
            else display.classList.remove('timer-warning');
        }
        if (timeLeft <= 5 && timeLeft > 0) AudioEngine.countdown();
        if (timeLeft <= 0) {
            clearInterval(turnTimer);
            turnTimer = null;
            handleTurnTimeout();
        }
    }, 1000);
}

function handleTurnTimeout() {
    if (gameOver) return;
    const name = playerNames[activeTurn] || PLAYER_NAMES_DEFAULT[activeTurn];
    triggerGameNotice(name + ' ran out of time. Turn skipped.');
    AudioEngine.error();
    actionLock = false;
    switchTurn(true);
}

function evaluateTurnShift(shouldTriggerAI) {
    // Victory check immediately after a successful pawn movement.
    for (const pKey in playerPieces) {
        const pos = playerPieces[pKey];
        if (pos && isPlayerAtGoal(pKey, pos.r, pos.c)) {
            gameOver = true;
            winner = pKey;
            actionLock = true; // block any further actions
            clearInterval(turnTimer);
            turnTimer = null;
            updateWallCounter();
            paintBoardOnVictory(PLAYER_COLORS[pKey]);
            renderEngine();
            const winnerRole = pKey;
            setTimeout(function () { launchVictorySequence(winnerRole); }, 450);
            return;
        }
    }
    // No win - hand over turn
    actionLock = false;
    switchTurn(shouldTriggerAI);
}

function switchTurn(shouldTriggerAI) {
    if (gameOver) return;
    const currentIndex = turnOrder.indexOf(activeTurn);
    activeTurn = turnOrder[(currentIndex + 1) % turnOrder.length];
    resetTurnTimer();
    renderEngine();
    updateWallCounter();

    if (gameMode === 'ai' && activeTurn === 'p2' && shouldTriggerAI && !gameOver) {
        // AI acts after a small delay so the player can see the turn change
        setTimeout(function () {
            if (!gameOver && isScreenActive('game-screen')) executeAI();
        }, BOT_THINK_DELAY);
    }
}

function paintBoardOnVictory(winnerColor) {
    qsa('.cell').forEach(function (cell) {
        cell.style.transition = 'background-color 0.25s ease';
        cell.style.backgroundColor = winnerColor;
    });
}

/* ---------- AI (uses same rule engine) ---------- */
function enumerateWallCandidates() {
    const candidates = [];
    // anchors: r 0..GRID_SIZE-2, c 0..GRID_SIZE-2
    for (let r = 0; r <= GRID_SIZE - 2; r++) {
        for (let c = 0; c <= GRID_SIZE - 2; c++) {
            if (canPlaceWallAt('h', r, c, null).ok) candidates.push({ type: 'h', r: r, c: c });
            if (canPlaceWallAt('v', r, c, null).ok) candidates.push({ type: 'v', r: r, c: c });
        }
    }
    return candidates;
}

function getAIParams() {
    switch (aiDifficulty) {
        case 'beginner': return { wallBias: 0.15, sampleSize: 12, moveRandomness: 0.35, lookahead: 0 };
        case 'intermediate': return { wallBias: 0.45, sampleSize: 24, moveRandomness: 0.12, lookahead: 0 };
        case 'pro': return { wallBias: 0.70, sampleSize: 40, moveRandomness: 0.04, lookahead: 1 };
        case 'god': return { wallBias: 0.85, sampleSize: 70, moveRandomness: 0.0, lookahead: 1 };
        case 'hacker': return { wallBias: 0.95, sampleSize: 120, moveRandomness: 0.0, lookahead: 1 };
        default: return { wallBias: 0.5, sampleSize: 24, moveRandomness: 0.1, lookahead: 0 };
    }
}

function scoreWallPlacement(botRole, oppRole, anchorType, r, c, myDist, oppDist) {
    applyWall(anchorType, r, c, '#sim');
    const myNew = getShortestPathDistance(botRole, playerPieces[botRole]);
    const oppNew = getShortestPathDistance(oppRole, playerPieces[oppRole]);
    removeWall(anchorType, r, c);
    if (myNew === Infinity || oppNew === Infinity) return null; // illegal (path blocked)
    const oppDelay = oppNew - oppDist;
    const myPenalty = myNew - myDist;
    // strategic score: prioritize delaying opponent while not hurting self much
    const score = (oppDelay * 2) - (myPenalty * 1.25);
    return { score: score, oppDelay: oppDelay, myPenalty: myPenalty, myNew: myNew, oppNew: oppNew };
}

function executeAI() {
    if (gameOver || actionLock) return;
    if (!isScreenActive('game-screen')) return;
    if (gameMode !== 'ai' || activeTurn !== 'p2') return;

    const botRole = 'p2';
    const oppRole = 'p1';
    const botLoc = playerPieces[botRole];
    const oppLoc = playerPieces[oppRole];
    if (!botLoc || !oppLoc) return;

    const params = getAIParams();
    const myDist = getShortestPathDistance(botRole, botLoc);
    const oppDist = getShortestPathDistance(oppRole, oppLoc);

    // 1) Immediate win: if any legal move reaches goal, take it.
    const legalMoves = getLegalMoves(botRole);
    for (let i = 0; i < legalMoves.length; i++) {
        const m = legalMoves[i];
        if (isPlayerAtGoal(botRole, m.r, m.c)) {
            actionLock = true;
            playerPieces[botRole] = { r: m.r, c: m.c };
            matchMoveCount++;
            AudioEngine.move();
            evaluateTurnShift(true);
            return;
        }
    }

    // 2) Consider wall to block immediate opponent win / strong threat.
    let bestWall = null;
    let bestWallScore = -Infinity;
    const canWall = wallsLeft(botRole) > 0;
    const opponentThreat = oppDist <= 2;
    const shouldConsiderWall = canWall && (opponentThreat || oppDist <= myDist || Math.random() < params.wallBias);

    if (shouldConsiderWall) {
        const candidates = enumerateWallCandidates();
        // prioritize candidates near opponent for efficiency
        candidates.sort(function (a, b) {
            const da = Math.abs(a.r - oppLoc.r) + Math.abs(a.c - oppLoc.c);
            const db = Math.abs(b.r - oppLoc.r) + Math.abs(b.c - oppLoc.c);
            return da - db;
        });
        const sampled = candidates.slice(0, params.sampleSize);
        for (let i = 0; i < sampled.length; i++) {
            const w = sampled[i];
            const res = scoreWallPlacement(botRole, oppRole, w.type, w.r, w.c, myDist, oppDist);
            if (!res) continue;
            // reject walls that hurt us more than they help, unless emergency
            const emergency = oppDist <= 2;
            if (!emergency && res.oppDelay <= 0) continue;
            if (!emergency && res.myPenalty > res.oppDelay) continue;
            // extra: don't make our path awful
            if (!emergency && res.myNew > myDist + 3) continue;

            // slight bonus for blocking very close opponent
            let score = res.score;
            if (opponentThreat) score += res.oppDelay * 1.5;
            if (res.myPenalty < 0) score += 0.5; // also helps us

            if (score > bestWallScore) {
                bestWallScore = score;
                bestWall = { type: w.type, r: w.r, c: w.c, res: res };
            }
        }
    }

    // 3) Decide: wall vs move.
    // Move score based on shortest path improvement.
    let bestMove = null;
    let bestMoveDist = Infinity;
    for (let i = 0; i < legalMoves.length; i++) {
        const m = legalMoves[i];
        const d = getShortestPathDistance(botRole, { r: m.r, c: m.c });
        if (d < bestMoveDist) {
            bestMoveDist = d;
            bestMove = { r: m.r, c: m.c, dist: d };
        } else if (d === bestMoveDist && Math.random() < 0.25) {
            bestMove = { r: m.r, c: m.c, dist: d };
        }
    }

    // Strategic choice
    let chooseWall = false;
    if (bestWall && bestWallScore > 0.5) {
        if (opponentThreat && bestWall.res.oppDelay > 0) chooseWall = true;
        else if (!bestMove) chooseWall = true;
        else if (bestWall.res.oppDelay >= 2 && bestWall.res.myPenalty <= 0) chooseWall = true;
        else if (bestWall.res.oppDelay > 0 && oppDist < myDist && Math.random() < params.wallBias) chooseWall = true;
        else if (bestWallScore >= 2.5 && Math.random() < params.wallBias) chooseWall = true;
    }

    if (chooseWall) {
        // Use the engine's validation path (also re-validates)
        const ok = attemptWallPlacementAI(botRole, bestWall.type, bestWall.r, bestWall.c);
        if (ok) return;
        // fall through to move if something changed
    }

    // 4) Move along shortest path (legal moves only).
    if (legalMoves.length > 0) {
        // recompute in case state changed
        let chosen = null;
        let chosenDist = Infinity;
        const movesNow = getLegalMoves(botRole);
        for (let i = 0; i < movesNow.length; i++) {
            const m = movesNow[i];
            const d = getShortestPathDistance(botRole, { r: m.r, c: m.c });
            if (d < chosenDist) { chosenDist = d; chosen = m; }
            else if (d === chosenDist && Math.random() < 0.2) { chosen = m; }
        }
        // randomness for easier difficulties
        if (params.moveRandomness > 0 && movesNow.length > 1 && Math.random() < params.moveRandomness) {
            const sorted = movesNow.map(function(m){ return {r:m.r,c:m.c,dist:getShortestPathDistance(botRole,m)}; }).sort(function(a,b){return a.dist-b.dist;});
            chosen = sorted[Math.floor(Math.random() * Math.min(sorted.length, 2))];
        }
        if (chosen) {
            actionLock = true;
            playerPieces[botRole] = { r: chosen.r, c: chosen.c };
            matchMoveCount++;
            AudioEngine.move();
            evaluateTurnShift(true);
            return;
        }
    }

    // 5) Fallback: any legal wall that preserves paths
    if (wallsLeft(botRole) > 0) {
        const cands = enumerateWallCandidates();
        for (let i = 0; i < cands.length; i++) {
            const w = cands[i];
            if (wallPlacementPreservesPaths(w.type, w.r, w.c)) {
                const ok = attemptWallPlacementAI(botRole, w.type, w.r, w.c);
                if (ok) return;
            }
        }
    }

    // 6) Absolute fallback: skip (should never happen in valid state)
    actionLock = false;
    triggerGameNotice('Computer had no valid move. Turn skipped.');
    switchTurn(false);
}

function attemptWallPlacementAI(player, type, r, c) {
    if (gameOver || actionLock) return false;
    if (player !== activeTurn) return false;
    if (wallsLeft(player) <= 0) return false;
    const check = canPlaceWallAt(type, r, c, player);
    if (!check.ok) return false;
    if (!wallPlacementPreservesPaths(type, r, c)) return false;

    actionLock = true;
    applyWall(type, r, c, PLAYER_COLORS[player]);
    wallsRemaining[player] = wallsLeft(player) - 1;
    matchWallsUsed[player] = (matchWallsUsed[player] || 0) + 1;
    updateWallCounter();
    AudioEngine.wall();
    evaluateTurnShift(true);
    return true;
}

/* ---------- Victory / end ---------- */
function launchVictorySequence(winningRole) {
    clearInterval(turnTimer);
    turnTimer = null;
    gameOver = true;
    winner = winningRole;
    actionLock = true;

    const titleHeader = $('victory-header-status');
    const subtitleText = $('winner-declaration-text');
    const cardBox = $('victory-card-box');

    const winnerName = playerNames[winningRole] || PLAYER_NAMES_DEFAULT[winningRole];
    const winColor = PLAYER_COLORS[winningRole];
    const elapsed = Math.floor((Date.now() - matchStartTime) / 1000);
    const totalWalls = (matchWallsUsed.p1 || 0) + (matchWallsUsed.p2 || 0);

    let isLocalWin = true;
    let title = 'Winner';
    let subtitle = '';

    if (gameMode === 'ai') {
        if (winningRole === 'p1') {
            title = 'Victory';
            subtitle = 'Congratulations, ' + winnerName + '! You outplayed the computer.';
            isLocalWin = true;
        } else {
            title = 'Defeat';
            subtitle = 'The computer won this round. Try again and block its path earlier.';
            isLocalWin = false;
        }
    } else {
        title = winnerName + ' wins';
        subtitle = 'Well played! ' + winnerName + ' reached the goal first.';
        isLocalWin = true;
    }

    if (titleHeader) {
        titleHeader.textContent = title;
        titleHeader.style.color = isLocalWin ? winColor : '#ff6b7a';
    }
    if (subtitleText) {
        subtitleText.textContent = subtitle;
        subtitleText.style.color = isLocalWin ? winColor : '#e6d9ff';
    }
    if (cardBox) {
        cardBox.style.borderColor = isLocalWin ? winColor : 'rgba(255,107,122,0.6)';
        cardBox.style.boxShadow = isLocalWin
            ? '0 20px 48px rgba(0,0,0,0.7), 0 0 0 1px ' + winColor
            : '0 20px 48px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,107,122,0.4)';
    }

    const movesEl = $('vstat-moves');
    const timeEl = $('vstat-time');
    const wallsEl = $('vstat-walls');
    if (movesEl) movesEl.textContent = String(matchMoveCount);
    if (timeEl) timeEl.textContent = formatTime(elapsed);
    if (wallsEl) wallsEl.textContent = String(totalWalls);

    showScreen('victory-screen');
    if (isLocalWin) {
        startCelebrationCanvas(winColor);
        AudioEngine.victory();
    } else {
        stopCelebrationCanvas();
        AudioEngine.defeat();
    }
}

/* ---------- Celebration ---------- */
let firecrackerInterval = null;
let celebrationRAF = null;
function startCelebrationCanvas(accentColor) {
    stopCelebrationCanvas();
    const canvas = $('firecracker-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const resize = function () {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    };
    resize();
    let particles = [];
    const palette = [accentColor || PLAYER_COLORS.p1, PLAYER_COLORS.p2, '#D517DB', '#6B0ACB', '#FFFFFF'];

    function spawnBurst() {
        const sx = Math.random() * canvas.width;
        const sy = Math.random() * (canvas.height * 0.5);
        const color = pickRandom(palette);
        for (let i = 0; i < 36; i++) {
            particles.push({
                x: sx, y: sy,
                vx: (Math.random() - 0.5) * 7,
                vy: (Math.random() - 0.5) * 7,
                alpha: 1, color: color, size: 3 + Math.random() * 3
            });
        }
    }
    firecrackerInterval = setInterval(spawnBurst, 420);
    spawnBurst();

    function animate() {
        const victoryScreen = $('victory-screen');
        if (!victoryScreen || (!victoryScreen.classList.contains('active') && !victoryScreen.classList.contains('active-screen'))) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.alpha -= 0.012;
            if (p.alpha <= 0) { particles.splice(i, 1); continue; }
            ctx.fillStyle = p.color;
            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.fillRect(p.x, p.y, p.size, p.size);
        }
        ctx.globalAlpha = 1;
        celebrationRAF = requestAnimationFrame(animate);
    }
    animate();
}
function stopCelebrationCanvas() {
    if (firecrackerInterval) { clearInterval(firecrackerInterval); firecrackerInterval = null; }
    if (celebrationRAF) { cancelAnimationFrame(celebrationRAF); celebrationRAF = null; }
    const canvas = $('firecracker-canvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

/* ---------- Pause / rematch ---------- */
function togglePauseMenu(show) {
    const el = $('pause-overlay');
    if (!el) return;
    if (show) {
        pausedByMenu = true;
        el.classList.add('show');
        el.style.display = 'flex';
        AudioEngine.select();
    } else {
        el.classList.remove('show');
        el.style.display = 'none';
        pausedByMenu = false;
    }
}
window.togglePauseMenu = togglePauseMenu;

function rematchGame() {
    stopCelebrationCanvas();
    setupFreshMatch();
}
window.rematchGame = rematchGame;

/* ---------- Keyboard support ---------- */
if (typeof document !== 'undefined') {
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            const pause = $('pause-overlay');
            if (pause && (pause.classList.contains('show') || pause.style.display === 'flex')) {
                togglePauseMenu(false);
                return;
            }
            if (isScreenActive('game-screen')) { togglePauseMenu(true); return; }
            const exitModal = $('exit-confirm-modal');
            if (exitModal && exitModal.style.display === 'flex') { toggleModal('exit-confirm-modal', false); return; }
            const exitAppModal = $('exit-app-modal');
            if (exitAppModal && exitAppModal.style.display === 'flex') { toggleModal('exit-app-modal', false); return; }
        }

        if (!isScreenActive('game-screen')) return;
        if (!canCurrentHumanAct()) return;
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
        } else {
            AudioEngine.error();
        }
    });
}

/* ---------- Boot ---------- */
function initApp() {
    // Show main menu (preloader is handled by inline script)
    const menu = $('menu-screen');
    const pre = $('preloader-screen');
    // If preloader was already hidden by inline script, ensure menu is visible
    if (pre && pre.style.display === 'none') {
        if (menu && !menu.classList.contains('active')) {
            menu.classList.add('active', 'active-screen');
        }
    } else {
        // fallback: show menu
        showScreen('menu-screen');
    }
    // Ensure pause overlay starts hidden
    const pause = $('pause-overlay');
    if (pause) { pause.classList.remove('show'); pause.style.display = 'none'; }
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('DOMContentLoaded', initApp);
    if (typeof document !== 'undefined' && (document.readyState === 'interactive' || document.readyState === 'complete')) {
        setTimeout(initApp, 0);
    }
}

// Expose for debugging / tests (no UI impact)
const BlockadeAPI = {
    version: APP_VERSION,
    gameMode: function(){return gameMode;},
    state: function(){
        return {
            gridSize: GRID_SIZE,
            activeTurn: activeTurn,
            gameOver: gameOver,
            winner: winner,
            playerPieces: JSON.parse(JSON.stringify(playerPieces)),
            hWalls: JSON.parse(JSON.stringify(hWalls)),
            vWalls: JSON.parse(JSON.stringify(vWalls)),
            wallsRemaining: JSON.parse(JSON.stringify(wallsRemaining))
        };
    },
    // rule helpers for tests
    _internals: function(){
        return {
            setupFreshMatch, getLegalMoves, isLegalMoveTarget, isWallBlocking,
            canPlaceWallAt, wallPlacementPreservesPaths, applyWall, removeWall,
            getShortestPathDistance, hasValidPathForPlayer, isPlayerAtGoal,
            attemptWallPlacementAI, attemptWallPlacement, commitMove, switchTurn, evaluateTurnShift,
            getWallAnchorsForClick, canCurrentHumanAct, enumerateWallCandidates, executeAI,
            handleTurnTimeout,
            // live refs for tests
            _live: function(){
                return { playerPieces, hWalls, vWalls, wallsRemaining, turnOrder,
                    get activeTurn(){return activeTurn;}, setActiveTurn(v){activeTurn=v;},
                    get gameOver(){return gameOver;}, setGameOver(v){gameOver=v;},
                    get winner(){return winner;}, setWinner(v){winner=v;},
                    get actionLock(){return actionLock;}, setActionLock(v){actionLock=v;},
                    get gameMode(){return gameMode;}, setGameMode(v){gameMode=v;},
                    get aiDifficulty(){return aiDifficulty;}, setAIDifficulty(v){aiDifficulty=v;}
                };
            }
        };
    }
};
if (typeof window !== 'undefined') window.Blockade = BlockadeAPI;
if (typeof module !== 'undefined' && module.exports) module.exports = BlockadeAPI;

