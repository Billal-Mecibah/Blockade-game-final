js = open('script.js','r',encoding='utf-8').read()

old = r"""function processPieceMovement(tarR, tarC) {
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
new = r"""function processPieceMovement(tarR, tarC) {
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
if old not in js:
    print('NOT FOUND'); sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
