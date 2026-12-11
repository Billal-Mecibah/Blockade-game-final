js = open('script.js','r',encoding='utf-8').read()

old = r"""function setupFreshMatch() {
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
}"""
new = r"""function setupFreshMatch() {
    clearInterval(turnTimer);
    turnTimer = null;
    pausedByMenu = false;
    gameOver = false;
    winner = null;
    actionLock = false;
    matchStartTime = Date.now();
    matchMoveCount = 0;
    matchWallsUsed = { p1: 0, p2: 0 };
    wallsRemaining = { p1: WALLS_PER_PLAYER, p2: WALLS_PER_PLAYER };

    turnOrder = ['p1', 'p2'];
    // In local multiplayer, randomize who starts for fairness; in AI, player starts.
    activeTurn = (gameMode === 'pass') ? (Math.random() < 0.5 ? 'p1' : 'p2') : 'p1';

    // Official setup: P1 center of bottom row, P2 center of top row (opposite rows).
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
}"""
if old not in js:
    print('NOT FOUND')
    sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old, new))
print('ok')
