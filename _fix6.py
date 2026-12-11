js = open('script.js','r',encoding='utf-8').read()

old = r"""function handleCellClick(r, c) {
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
}"""

new = r"""function handleCellClick(r, c) {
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
}"""
if old not in js:
    print('NOT FOUND')
    sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
