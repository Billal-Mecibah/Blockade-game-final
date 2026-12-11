js = open('script.js','r',encoding='utf-8').read()

old = r"""function processPieceMovement(tarR, tarC) {
    if (gameOver || actionLock) return;
    if (!canCurrentHumanAct()) return;
    if (!isLegalMoveTarget(activeTurn, tarR, tarC)) return;

    // Atomic turn action: apply move, then resolve (win or turn switch)
    actionLock = true;
    playerPieces[activeTurn] = { r: tarR, c: tarC };
    matchMoveCount++;
    // Victory is checked immediately after a successful pawn movement.
    evaluateTurnShift(true);
}"""

new = r"""function commitMove(player, tarR, tarC, shouldTriggerAI) {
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
}"""
if old not in js:
    print('NOT FOUND'); sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
