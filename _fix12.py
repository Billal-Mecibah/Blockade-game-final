js = open('script.js','r',encoding='utf-8').read()

old = r"""// Expose for debugging
window.Blockade = { version: APP_VERSION, gameMode: function(){return gameMode;}, state: function(){ return {activeTurn, playerPieces: JSON.parse(JSON.stringify(playerPieces))}; } };"""

new = r"""// Expose for debugging / tests (no UI impact)
const BlockadeAPI = {
    version: APP_VERSION,
    gameMode: function(){return gameMode;},
    state: function(){
        return {
            gridSize: GRID_SIZE,
            activeTurn: activeTurn,
            gameOver: gameOver,
            winner: winner,
            playerPieces: JSON.parse(JSON.stringify(playerPieces)),
            hWalls: JSON.parse(JSON.stringify(hWalls)),
            vWalls: JSON.parse(JSON.stringify(vWalls)),
            wallsRemaining: JSON.parse(JSON.stringify(wallsRemaining))
        };
    },
    // rule helpers for tests
    _internals: function(){
        return {
            setupFreshMatch, getLegalMoves, isLegalMoveTarget, isWallBlocking,
            canPlaceWallAt, wallPlacementPreservesPaths, applyWall, removeWall,
            getShortestPathDistance, hasValidPathForPlayer, isPlayerAtGoal,
            attemptWallPlacementAI, commitMove, switchTurn, evaluateTurnShift,
            getWallAnchorsForClick, canCurrentHumanAct
        };
    }
};
if (typeof window !== 'undefined') window.Blockade = BlockadeAPI;
if (typeof module !== 'undefined' && module.exports) module.exports = BlockadeAPI;"""
if old not in js:
    print('NOT FOUND'); sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
