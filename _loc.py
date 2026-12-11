js=open('script.js','r',encoding='utf-8').read()
for name in ['GRID_SIZE','TOTAL_PLAYERS','playerPieces = {','function isLegalMoveTarget','function commitDirectWall','function hasValidPathForPlayer','function getShortestPathDistance','function isPlayerAtGoal','function executeAI','function handleTurnTimeout','function evaluateTurnShift','function switchTurn','function setupFreshMatch','function canCurrentHumanAct','function launchVictorySequence','const TURN_TIME_LIMIT']:
    idx=js.find(name)
    print(name,'=>',idx)
