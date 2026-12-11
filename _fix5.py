js = open('script.js','r',encoding='utf-8').read()

old = r"""/* ---------- Rules / pathfinding ---------- */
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
}"""

new = r"""/* ---------- Rules / pathfinding ---------- */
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

function processPieceMovement(tarR, tarC) {
    if (gameOver || actionLock) return;
    if (!canCurrentHumanAct()) return;
    if (activeTurn !== (gameMode === 'ai' ? 'p1' : activeTurn) && gameMode === 'ai') return; // safety
    if (!isLegalMoveTarget(activeTurn, tarR, tarC)) return;

    actionLock = true;
    playerPieces[activeTurn] = { r: tarR, c: tarC };
    matchMoveCount++;
    // after a successful move, check victory immediately
    evaluateTurnShift(true);
    // actionLock released by evaluateTurnShift/switchTurn/end
}"""
if old not in js:
    print('NOT FOUND')
    # debug
    idx = js.find('function isLegalMoveTarget')
    print('idx', idx)
    sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
