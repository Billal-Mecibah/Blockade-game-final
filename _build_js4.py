js4 = r"""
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
"""
open('script_new.js','a',encoding='utf-8').write(js4)
print('part4')
