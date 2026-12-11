js2 = r"""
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
"""
open('script_new.js','a',encoding='utf-8').write(js2)
print('part2')
