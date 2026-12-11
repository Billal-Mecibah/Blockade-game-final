js3 = r"""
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
"""
open('script_new.js','a',encoding='utf-8').write(js3)
print('part3')
