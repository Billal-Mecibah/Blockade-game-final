js = open('script.js','r',encoding='utf-8').read()

old = r"""/* ---------- AI (preserved & rule-safe) ---------- */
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
}"""

new = r"""/* ---------- AI (uses same rule engine) ---------- */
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
}"""
if old not in js:
    print('NOT FOUND'); sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
