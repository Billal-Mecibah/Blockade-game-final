js = open('script.js','r',encoding='utf-8').read()
old = """        return {
            setupFreshMatch, getLegalMoves, isLegalMoveTarget, isWallBlocking,
            canPlaceWallAt, wallPlacementPreservesPaths, applyWall, removeWall,
            getShortestPathDistance, hasValidPathForPlayer, isPlayerAtGoal,
            attemptWallPlacementAI, commitMove, switchTurn, evaluateTurnShift,
            getWallAnchorsForClick, canCurrentHumanAct
        };"""
new = """        return {
            setupFreshMatch, getLegalMoves, isLegalMoveTarget, isWallBlocking,
            canPlaceWallAt, wallPlacementPreservesPaths, applyWall, removeWall,
            getShortestPathDistance, hasValidPathForPlayer, isPlayerAtGoal,
            attemptWallPlacementAI, attemptWallPlacement, commitMove, switchTurn, evaluateTurnShift,
            getWallAnchorsForClick, canCurrentHumanAct, enumerateWallCandidates, executeAI,
            handleTurnTimeout,
            // live refs for tests
            _live: function(){
                return { playerPieces, hWalls, vWalls, wallsRemaining, turnOrder,
                    get activeTurn(){return activeTurn;}, setActiveTurn(v){activeTurn=v;},
                    get gameOver(){return gameOver;}, setGameOver(v){gameOver=v;},
                    get winner(){return winner;}, setWinner(v){winner=v;},
                    get actionLock(){return actionLock;}, setActionLock(v){actionLock=v;},
                    get gameMode(){return gameMode;}, setGameMode(v){gameMode=v;},
                    get aiDifficulty(){return aiDifficulty;}, setAIDifficulty(v){aiDifficulty=v;}
                };
            }
        };"""
if old not in js:
    print('NOT FOUND'); raise SystemExit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
