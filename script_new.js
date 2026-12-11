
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

/* ---------- Match setup ---------- */
function setupFreshMatch() {
    clearInterval(turnTimer);
    turnTimer = null;
    pausedByMenu = false;
    matchStartTime = Date.now();
    matchMoveCount = 0;
    matchWallsUsed = { p1: 0, p2: 0 };

    turnOrder = ['p1', 'p2'];
    // In local multiplayer, randomize who starts for fairness; in AI, player starts.
    activeTurn = (gameMode === 'pass') ? (Math.random() < 0.5 ? 'p1' : 'p2') : 'p1';

    playerPieces = {
        p1: { r: GRID_SIZE - 1, c: Math.floor(GRID_SIZE / 2) },
        p2: { r: 0, c: Math.floor(GRID_SIZE / 2) }
    };

    hWalls = Array(GRID_SIZE - 1).fill(null).map(function () { return Array(GRID_SIZE).fill(null); });
    vWalls = Array(GRID_SIZE).fill(null).map(function () { return Array(GRID_SIZE - 1).fill(null); });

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
    const p1Label = $('player-panel-p1');
    const p2Label = $('player-panel-p2');
    if (p1Name) p1Name.textContent = playerNames.p1 || 'Player 1';
    if (p2Name) p2Name.textContent = playerNames.p2 || 'Player 2';

    // identity tag
    const identityTag = $('identity-tag');
    if (identityTag) {
        if (gameMode === 'ai') {
            identityTag.textContent = 'You: ' + (playerNames.p1 || 'Player 1');
            identityTag.style.borderColor = PLAYER_COLORS.p1;
            identityTag.style.color = PLAYER_COLORS.p1;
        } else {
            // local: show both
            identityTag.textContent = 'Local match';
            identityTag.style.borderColor = 'rgba(107,10,203,0.6)';
            identityTag.style.color = '#F5F0FF';
        }
    }
    const wallCounter = $('wall-counter-display');
    if (wallCounter) wallCounter.textContent = 'Walls: Unlimited';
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
    if (isPaused()) return false;
    if (!isScreenActive('game-screen')) return false;
    if (gameMode === 'ai') return activeTurn === 'p1';
    return true; // pass mode: both are human on same device
}
function isPaused() {
    const pause = $('pause-overlay');
    return !!(pause && pause.classList.contains('show'));
}

/* ---------- Interaction ---------- */
function handleCellClick(r, c) {
    if (!canCurrentHumanAct()) return;
    if (isLegalMoveTarget(activeTurn, r, c)) {
        processPieceMovement(r, c);
        AudioEngine.move();
    } else {
        // give gentle feedback only if they clicked a non-legal neighbor-ish cell
        const loc = playerPieces[activeTurn];
        if (loc) {
            const dr = Math.abs(r - loc.r);
            const dc = Math.abs(c - loc.c);
            if ((dr === 1 && dc === 0) || (dr === 0 && dc === 1) || (dr === 2 && dc === 0) || (dr === 0 && dc === 2)) {
                triggerGameNotice('That move is not allowed. You can move one space to an empty adjacent cell.');
                AudioEngine.error();
            }
        }
    }
}

function handleWallClick(type, r, c) {
    if (!canCurrentHumanAct()) return;
    commitDirectWall(type, r, c);
}

function commitDirectWall(type, r, c) {
    if (type === 'h' && (!hWalls[r] || hWalls[r][c] !== null)) return;
    if (type === 'v' && (!vWalls[r] || vWalls[r][c] !== null)) return;

    const activeColor = PLAYER_COLORS[activeTurn];
    if (type === 'h') hWalls[r][c] = activeColor;
    else vWalls[r][c] = activeColor;

    // Validate: every player must still have a path to goal
    let pathValid = true;
    for (const pKey in playerPieces) {
        if (!hasValidPathForPlayer(pKey)) { pathValid = false; break; }
    }
    if (!pathValid) {
        if (type === 'h') hWalls[r][c] = null;
        else vWalls[r][c] = null;
        triggerGameNotice('You cannot place a wall there. Every player must have a path to their goal.');
        AudioEngine.error();
        renderEngine();
        return;
    }

    matchWallsUsed[activeTurn] = (matchWallsUsed[activeTurn] || 0) + 1;
    AudioEngine.wall();
    evaluateTurnShift(true);
}

/* ---------- Rules / pathfinding ---------- */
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
    if (pKey === 'p1') return r === 0;           // red starts bottom, goal is top
    if (pKey === 'p2') return r === GRID_SIZE - 1; // blue starts top, goal is bottom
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

function isLegalMoveTarget(turn, tarR, tarC) {
    const loc = playerPieces[turn];
    if (!loc) return false;
    const dr = tarR - loc.r;
    const dc = tarC - loc.c;
    const absDr = Math.abs(dr);
    const absDc = Math.abs(dc);

    // simple adjacent move
    if ((absDr === 1 && dc === 0) || (dr === 0 && absDc === 1)) {
        if (isWallBlocking(loc.r, loc.c, tarR, tarC)) return false;
        for (const pKey in playerPieces) {
            if (pKey !== turn && playerPieces[pKey].r === tarR && playerPieces[pKey].c === tarC) return false;
        }
        return true;
    }

    // jump over opponent (straight)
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
            // landing must be empty
            for (const pKey in playerPieces) {
                if (pKey !== turn && playerPieces[pKey].r === tarR && playerPieces[pKey].c === tarC) return false;
            }
            return true;
        }
    }
    return false;
}

function processPieceMovement(tarR, tarC) {
    playerPieces[activeTurn] = { r: tarR, c: tarC };
    matchMoveCount++;
    evaluateTurnShift(true);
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
    const name = playerNames[activeTurn] || PLAYER_NAMES_DEFAULT[activeTurn];
    triggerGameNotice(name + ' ran out of time. Turn skipped.');
    AudioEngine.error();
    // Switch turn without move
    switchTurn(true);
}

function evaluateTurnShift(shouldTriggerAI) {
    // Check win
    for (const pKey in playerPieces) {
        if (isPlayerAtGoal(pKey, playerPieces[pKey].r, playerPieces[pKey].c)) {
            clearInterval(turnTimer);
            turnTimer = null;
            paintBoardOnVictory(PLAYER_COLORS[pKey]);
            const winnerRole = pKey;
            setTimeout(function () { launchVictorySequence(winnerRole); }, 450);
            return;
        }
    }
    switchTurn(shouldTriggerAI);
}

function switchTurn(shouldTriggerAI) {
    const currentIndex = turnOrder.indexOf(activeTurn);
    activeTurn = turnOrder[(currentIndex + 1) % turnOrder.length];
    resetTurnTimer();
    renderEngine();

    if (gameMode === 'ai' && activeTurn === 'p2' && shouldTriggerAI) {
        // AI acts after a small delay so the player can see the turn change
        setTimeout(executeAI, BOT_THINK_DELAY);
    }
}

function paintBoardOnVictory(winnerColor) {
    qsa('.cell').forEach(function (cell) {
        cell.style.transition = 'background-color 0.25s ease';
        cell.style.backgroundColor = winnerColor;
    });
}

/* ---------- AI (preserved & rule-safe) ---------- */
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
        case 'beginner': return { wallTrigger: 2, sampleSize: 10, aggressive: false, moveRandomness: 0.35 };
        case 'intermediate': return { wallTrigger: 3, sampleSize: 20, aggressive: false, moveRandomness: 0.15 };
        case 'pro': return { wallTrigger: 4, sampleSize: 30, aggressive: true, moveRandomness: 0.05 };
        case 'god': return { wallTrigger: 5, sampleSize: 45, aggressive: true, moveRandomness: 0.0 };
        case 'hacker': return { wallTrigger: 6, sampleSize: 60, aggressive: true, moveRandomness: 0.0 };
        default: return { wallTrigger: 3, sampleSize: 20, aggressive: false, moveRandomness: 0.1 };
    }
}

function executeAI() {
    if (!isScreenActive('game-screen')) return;
    if (gameMode !== 'ai' || activeTurn !== 'p2') return;

    const botRole = 'p2';
    const botLoc = playerPieces[botRole];
    if (!botLoc) return;

    const params = getAIParams();
    const myDist = getShortestPathDistance(botRole, botLoc);

    let primaryOpponent = 'p1';
    let oppDist = getShortestPathDistance(primaryOpponent, playerPieces[primaryOpponent]);

    let bestWall = null;
    let maxDelay = 0;

    // Consider placing a wall
    if ((oppDist <= params.wallTrigger || params.aggressive) && Math.random() > 0.15) {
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
                const delay = newOppDist - oppDist;
                const penalty = newMyDist - myDist;
                // Accept wall if it delays opponent more than it hurts us
                if (delay > 0 && penalty <= delay && delay > maxDelay) {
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
        matchWallsUsed[botRole] = (matchWallsUsed[botRole] || 0) + 1;
        AudioEngine.wall();
        evaluateTurnShift(true);
        return;
    }

    // Otherwise move
    const legalMoves = [];
    const dirs = [{ r: -1, c: 0 }, { r: 1, c: 0 }, { r: 0, c: -1 }, { r: 0, c: 1 }];
    for (let d = 0; d < dirs.length; d++) {
        const nr = botLoc.r + dirs[d].r;
        const nc = botLoc.c + dirs[d].c;
        if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
            if (isLegalMoveTarget(botRole, nr, nc)) {
                legalMoves.push({ r: nr, c: nc, dist: getShortestPathDistance(botRole, { r: nr, c: nc }) });
            }
        }
    }

    if (legalMoves.length > 0) {
        legalMoves.sort(function (a, b) { return a.dist - b.dist; });
        let chosen = legalMoves[0];
        // occasional randomness for lower difficulties
        if (params.moveRandomness > 0 && Math.random() < params.moveRandomness && legalMoves.length > 1) {
            chosen = legalMoves[Math.floor(Math.random() * Math.min(legalMoves.length, 2))];
        }
        playerPieces[botRole] = { r: chosen.r, c: chosen.c };
        matchMoveCount++;
        AudioEngine.move();
        evaluateTurnShift(true);
        return;
    }

    // Fallback: place any safe wall or skip (should be rare)
    const walls = enumerateWallCandidates();
    for (let i = 0; i < walls.length; i++) {
        const wall = walls[i];
        if (wall.type === 'h') hWalls[wall.r][wall.c] = PLAYER_COLORS[botRole];
        else vWalls[wall.r][wall.c] = PLAYER_COLORS[botRole];
        if (hasValidPathForPlayer(botRole)) {
            matchWallsUsed[botRole] = (matchWallsUsed[botRole] || 0) + 1;
            AudioEngine.wall();
            evaluateTurnShift(true);
            return;
        }
        if (wall.type === 'h') hWalls[wall.r][wall.c] = null;
        else vWalls[wall.r][wall.c] = null;
    }

    // No move possible (extremely unlikely) - skip turn
    triggerGameNotice('Computer had no valid move. Turn skipped.');
    switchTurn(false);
}

/* ---------- Victory / end ---------- */
function launchVictorySequence(winningRole) {
    clearInterval(turnTimer);
    turnTimer = null;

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

window.addEventListener('DOMContentLoaded', initApp);
if (document.readyState === 'interactive' || document.readyState === 'complete') {
    setTimeout(initApp, 0);
}

// Expose for debugging
window.Blockade = { version: APP_VERSION, gameMode: function(){return gameMode;}, state: function(){ return {activeTurn, playerPieces: JSON.parse(JSON.stringify(playerPieces))}; } };
