js = open('script.js','r',encoding='utf-8').read()

old = r"""function evaluateTurnShift(shouldTriggerAI) {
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
}"""

new = r"""function evaluateTurnShift(shouldTriggerAI) {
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
}"""
if old not in js:
    print('NOT FOUND'); sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
