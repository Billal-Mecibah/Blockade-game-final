const assert = require('assert');

function makeEl(){
  return {
    classList:{_s:new Set(), add(v){this._s.add(v);}, remove(v){this._s.delete(v);}, toggle(v){if(this._s.has(v))this._s.delete(v); else this._s.add(v);}, contains(v){return this._s.has(v);}},
    style:{}, textContent:'', innerHTML:'', value:'',
    appendChild(){}, remove(){}, setAttribute(){}, addEventListener(){},
    querySelectorAll(){return [];}, querySelector(){return null;},
    getContext(){ return {clearRect(){}, fillRect(){}, }; },
    width:0,height:0, id:''
  };
}
global.window = global;
const _els = {};
global.document = {
  getElementById: (id) => { if(!_els[id]) _els[id]=makeEl(id); return _els[id]; },
  addEventListener: ()=>{},
  querySelectorAll: ()=>[] ,
  querySelector: ()=>null,
  createElement: ()=>makeEl(),
  readyState: 'loading'
};
global.AudioContext = class { constructor(){ this.destination={}; this.currentTime=0; this.state='running'; } createGain(){ return {gain:{value:0, exponentialRampToValueAtTime(){}} , connect(){}} } createOscillator(){ return {type:'',frequency:{value:0},connect(){},start(){},stop(){}} } resume(){return Promise.resolve();} };
global.requestAnimationFrame = (fn)=>0;
global.cancelAnimationFrame = ()=>{};
global.navigator = {};
global.HTMLElement = class {};
// prevent hanging timers
const _intervals = new Set();
const _timeouts = new Set();
global.setInterval = (fn,ms)=>{ const id={_fn:fn,_ms:ms}; _intervals.add(id); return id; };
global.clearInterval = (id)=>{ _intervals.delete(id); };
global.setTimeout = (fn,ms)=>{ const id={_fn:fn,_ms:ms}; _timeouts.add(id); return id; };
global.clearTimeout = (id)=>{ _timeouts.delete(id); };

const API = require('./script.js');
const I = API._internals();
const L = I._live();

function reset(mode='pass'){
  // clear timers from previous setup
  _intervals.clear(); _timeouts.clear();
  const gs = global.document.getElementById('game-screen');
  gs.classList.add('active-screen');
  L.setGameMode(mode);
  I.setupFreshMatch();
  _intervals.clear(); _timeouts.clear(); // clear timers created by setup
  L.setActiveTurn('p1');
  L.setGameOver(false);
  L.setWinner(null);
  L.setActionLock(false);
  L.playerPieces.p1 = {r:8,c:4};
  L.playerPieces.p2 = {r:0,c:4};
  L.wallsRemaining.p1 = 10;
  L.wallsRemaining.p2 = 10;
  for(let r=0;r<8;r++) for(let c=0;c<9;c++) L.hWalls[r][c]=null;
  for(let r=0;r<9;r++) for(let c=0;c<8;c++) L.vWalls[r][c]=null;
}

function state(){ return API.state(); }
function setTurn(t){ L.setActiveTurn(t); L.setActionLock(false); L.setGameOver(false); }

let passed=0, failed=0;
function test(name, fn){
  try { reset('pass'); fn(); passed++; console.log('PASS - ' + name); }
  catch(e){ failed++; console.log('FAIL - ' + name); console.log('  ' + (e && e.message ? e.message : e)); }
}

test('initial setup 9x9 centers and inventory', ()=>{
  reset('pass');
  const s=state();
  assert.strictEqual(s.gridSize,9);
  assert.deepStrictEqual(s.playerPieces.p1,{r:8,c:4});
  assert.deepStrictEqual(s.playerPieces.p2,{r:0,c:4});
  assert.strictEqual(s.wallsRemaining.p1,10);
  assert.strictEqual(s.wallsRemaining.p2,10);
  assert.strictEqual(s.gameOver,false);
});

test('valid normal moves in 4 directions', ()=>{
  L.playerPieces.p1={r:4,c:4}; L.playerPieces.p2={r:0,c:0}; setTurn('p1');
  const moves = I.getLegalMoves('p1').map(m=>m.r+','+m.c).sort();
  assert.deepStrictEqual(moves, ['3,4','4,3','4,5','5,4']);
});

test('cannot move out of board', ()=>{
  L.playerPieces.p1={r:0,c:0}; L.playerPieces.p2={r:8,c:8}; setTurn('p1');
  const moves = I.getLegalMoves('p1').map(m=>m.r+','+m.c).sort();
  assert.deepStrictEqual(moves, ['0,1','1,0']);
  assert.strictEqual(I.isLegalMoveTarget('p1', -1,0), false);
  assert.strictEqual(I.isLegalMoveTarget('p1', 0,-1), false);
});

test('cannot move through wall', ()=>{
  L.playerPieces.p1={r:4,c:4}; L.playerPieces.p2={r:0,c:0}; setTurn('p1');
  L.hWalls[3][4] = '#000'; L.hWalls[3][5] = '#000';
  const moves = I.getLegalMoves('p1').map(m=>m.r+','+m.c).sort();
  assert.deepStrictEqual(moves, ['4,3','4,5','5,4']);
});

test('cannot move into occupied cell (adjacent)', ()=>{
  L.playerPieces.p1={r:4,c:4}; L.playerPieces.p2={r:3,c:4}; setTurn('p1');
  assert.strictEqual(I.getLegalMoves('p1').some(m=>m.r===3&&m.c===4), false);
});

test('straight jump over adjacent opponent', ()=>{
  L.playerPieces.p1={r:4,c:4}; L.playerPieces.p2={r:3,c:4}; setTurn('p1');
  const moves = I.getLegalMoves('p1').map(m=>m.r+','+m.c).sort();
  assert(moves.includes('2,4'));
  assert(!moves.includes('3,4'));
});

test('diagonal jump when straight jump blocked by wall', ()=>{
  L.playerPieces.p1={r:4,c:4}; L.playerPieces.p2={r:3,c:4}; setTurn('p1');
  L.hWalls[2][4] = '#000'; L.hWalls[2][5] = '#000';
  const moves = I.getLegalMoves('p1').map(m=>m.r+','+m.c).sort();
  assert(!moves.includes('2,4'));
  assert(moves.includes('3,3'));
  assert(moves.includes('3,5'));
});

test('diagonal jump when straight jump off board', ()=>{
  L.playerPieces.p1={r:1,c:4}; L.playerPieces.p2={r:0,c:4}; setTurn('p1');
  const moves = I.getLegalMoves('p1').map(m=>m.r+','+m.c).sort();
  assert(moves.includes('0,3'));
  assert(moves.includes('0,5'));
});

test('no diagonal jump when straight jump is available', ()=>{
  L.playerPieces.p1={r:4,c:4}; L.playerPieces.p2={r:3,c:4}; setTurn('p1');
  const moves = I.getLegalMoves('p1').map(m=>m.r+','+m.c);
  assert(moves.includes('2,4'));
  assert(!moves.includes('3,3'));
  assert(!moves.includes('3,5'));
});

test('diagonal jump blocked by side wall', ()=>{
  L.playerPieces.p1={r:4,c:4}; L.playerPieces.p2={r:3,c:4}; setTurn('p1');
  L.hWalls[2][4] = '#000'; L.hWalls[2][5] = '#000';
  L.vWalls[3][3] = '#000'; L.vWalls[4][3] = '#000';
  const moves = I.getLegalMoves('p1').map(m=>m.r+','+m.c).sort();
  assert(!moves.includes('3,3'));
  assert(moves.includes('3,5'));
});

test('cannot move diagonally normally', ()=>{
  L.playerPieces.p1={r:4,c:4}; L.playerPieces.p2={r:0,c:0}; setTurn('p1');
  assert.strictEqual(I.isLegalMoveTarget('p1',3,3), false);
  assert.strictEqual(I.isLegalMoveTarget('p1',5,5), false);
});

test('wall placement valid horizontal consumes 1 wall and switches turn', ()=>{
  setTurn('p1');
  const ok = I.attemptWallPlacement('p1','h',4,4,false);
  assert.strictEqual(ok, true);
  assert.strictEqual(L.wallsRemaining.p1, 9);
  assert.strictEqual(L.hWalls[4][4] !== null, true);
  assert.strictEqual(L.hWalls[4][5] !== null, true);
  assert.strictEqual(L.activeTurn, 'p2');
});

test('wall placement valid vertical consumes 1 wall', ()=>{
  setTurn('p1');
  const ok = I.attemptWallPlacement('p1','v',4,4,false);
  assert.strictEqual(ok, true);
  assert.strictEqual(L.wallsRemaining.p1, 9);
  assert.strictEqual(L.vWalls[4][4] !== null, true);
  assert.strictEqual(L.vWalls[5][4] !== null, true);
});

test('reject wall overlap', ()=>{
  setTurn('p1');
  assert.strictEqual(I.attemptWallPlacement('p1','h',4,4,false), true);
  setTurn('p1');
  // same anchor overlaps
  assert.strictEqual(I.canPlaceWallAt('h',4,4,'p1').ok, false);
  // partial overlap (shares segment at col 4)
  assert.strictEqual(I.canPlaceWallAt('h',4,3,'p1').ok, false);
  // placement via same anchor must fail
  assert.strictEqual(I.attemptWallPlacementAI('p1','h',4,4), false);
  assert.strictEqual(I.attemptWallPlacementAI('p1','h',4,3), false);
  assert.strictEqual(L.wallsRemaining.p1, 9);
});

test('reject wall crossing', ()=>{
  setTurn('p1');
  assert.strictEqual(I.attemptWallPlacement('p1','h',4,4,false), true);
  setTurn('p2');
  // same anchor crosses
  assert.strictEqual(I.canPlaceWallAt('v',4,4,'p2').ok, false);
  assert.strictEqual(I.attemptWallPlacementAI('p2','v',4,4), false);
  // a crossing wall must not be placeable even via click mapping
  // (click on v segment 4,4 maps to anchors (4,4)=cross, (3,4)=different wall - so check anchor directly)
  assert.strictEqual(L.wallsRemaining.p2, 10);
  // also verify a true crossing is rejected
  reset('pass');
  setTurn('p1');
  I.attemptWallPlacement('p1','v',4,4,false); // vertical anchor
  setTurn('p2');
  assert.strictEqual(I.attemptWallPlacementAI('p2','h',4,4), false); // horizontal crossing same anchor
  assert.strictEqual(L.wallsRemaining.p2, 10);
});

test('reject wall out of bounds', ()=>{
  setTurn('p1');
  assert.strictEqual(I.attemptWallPlacement('p1','h',8,0,false), false);
  assert.strictEqual(I.attemptWallPlacement('p1','v',0,8,false), false);
  assert.strictEqual(I.attemptWallPlacement('p1','h',-1,0,false), false);
  assert.strictEqual(L.wallsRemaining.p1, 10);
});

test('cannot place wall with zero inventory', ()=>{
  setTurn('p1');
  L.wallsRemaining.p1 = 0;
  const ok = I.attemptWallPlacement('p1','h',4,4,false);
  assert.strictEqual(ok, false);
  assert.strictEqual(L.hWalls[4][4], null);
});

test('reject wall that fully blocks path (path preservation)', ()=>{
  reset('pass');
  L.playerPieces.p1={r:1,c:0}; L.playerPieces.p2={r:8,c:8}; setTurn('p1');
  I.attemptWallPlacement('p1','h',0,0,false); setTurn('p1');
  I.attemptWallPlacement('p1','h',1,0,false); setTurn('p1');
  const bad = I.attemptWallPlacement('p1','v',1,0,false);
  assert.strictEqual(bad, false);
  assert.strictEqual(I.hasValidPathForPlayer('p1'), true);
});

test('engine blocks wall that removes last path (constructed)', ()=>{
  reset('pass');
  // Construct a case where a wall would block the only path.
  // p1 at (0,0) must reach row 8. Block down with h(0,0) and also block the only detour.
  L.playerPieces.p1={r:0,c:0}; L.playerPieces.p2={r:8,c:8}; setTurn('p1');
  // h(0,0) blocks (0,0)-(1,0) and (0,1)-(1,1)
  assert.strictEqual(I.attemptWallPlacement('p1','h',0,0,false), true);
  setTurn('p1');
  // v(0,0) would block (0,0)-(0,1),(1,0)-(1,1) but crosses h(0,0) => rejected by crossing rule (also prevents full seal)
  assert.strictEqual(I.canPlaceWallAt('v',0,0,'p1').ok, false);
  assert.strictEqual(I.attemptWallPlacementAI('p1','v',0,0), false);
  // Confirm p1 still has a path to row 8
  assert.strictEqual(I.hasValidPathForPlayer('p1'), true);
  // A real path-blocking scenario via path-preservation:
  reset('pass');
  L.playerPieces.p1={r:8,c:4}; L.playerPieces.p2={r:0,c:4}; setTurn('p1');
  // Manually build a cage leaving one exit, then attempt to close it.
  // Row boundary 7: block all except col 8 using anchors (7,0),(7,2),(7,4),(7,6)
  for(const c of [0,2,4,6]){ setTurn('p1'); assert.strictEqual(I.attemptWallPlacement('p1','h',7,c,false), true); }
  // Now gap at col 8 only. Block (7,8)-(8,8) is impossible with h anchor because col7 is taken (overlap).
  // Block access to col8 from p1's side: v(7,7) blocks (7,7)-(7,8),(8,7)-(8,8)
  setTurn('p1');
  const blocked = I.attemptWallPlacementAI('p1','v',7,7);
  // This may or may not fully block depending on other routes; but engine must preserve path.
  // If it was placed, both must still have a path.
  assert.strictEqual(I.hasValidPathForPlayer('p1'), true);
  assert.strictEqual(I.hasValidPathForPlayer('p2'), true);
  // Also inventory consistency
  const s = state();
  assert(s.wallsRemaining.p1 >= 0);
});

test('invalid wall does not switch turn or consume', ()=>{
  setTurn('p1');
  L.wallsRemaining.p1 = 0;
  const ok = I.attemptWallPlacement('p1','h',3,3,false);
  assert.strictEqual(ok,false);
  assert.strictEqual(L.activeTurn,'p1');
  assert.strictEqual(L.wallsRemaining.p1,0);
});

test('move switches turn', ()=>{
  setTurn('p1');
  const ok = I.commitMove('p1',7,4,true);
  assert.strictEqual(ok,true);
  assert.strictEqual(L.activeTurn,'p2');
  assert.deepStrictEqual(L.playerPieces.p1,{r:7,c:4});
});

test('invalid move does not switch turn', ()=>{
  setTurn('p1');
  const ok = I.commitMove('p1',6,4,true);
  assert.strictEqual(ok,false);
  assert.strictEqual(L.activeTurn,'p1');
  assert.deepStrictEqual(L.playerPieces.p1,{r:8,c:4});
});

test('victory p1 reaching row 0', ()=>{
  L.playerPieces.p1={r:1,c:4}; L.playerPieces.p2={r:8,c:4}; setTurn('p1');
  const ok = I.commitMove('p1',0,4,false);
  assert.strictEqual(ok,true);
  assert.strictEqual(L.gameOver,true);
  assert.strictEqual(L.winner,'p1');
});

test('victory p2 reaching row 8', ()=>{
  L.playerPieces.p1={r:2,c:0}; L.playerPieces.p2={r:7,c:4}; setTurn('p2');
  const ok = I.commitMove('p2',8,4,false);
  assert.strictEqual(ok,true);
  assert.strictEqual(L.gameOver,true);
  assert.strictEqual(L.winner,'p2');
});

test('no actions after game over', ()=>{
  L.playerPieces.p1={r:1,c:4}; L.playerPieces.p2={r:8,c:4}; setTurn('p1');
  I.commitMove('p1',0,4,false);
  assert.strictEqual(L.gameOver,true);
  L.setActiveTurn('p2'); L.setActionLock(false); L.setGameOver(true);
  const ok = I.commitMove('p2',7,4,false);
  assert.strictEqual(ok,false);
  const ok2 = I.attemptWallPlacement('p2','h',3,3,false);
  assert.strictEqual(ok2,false);
});

test('cannot act when not your turn', ()=>{
  setTurn('p2');
  const ok = I.commitMove('p1',7,4,false);
  assert.strictEqual(ok,false);
  assert.deepStrictEqual(L.playerPieces.p1,{r:8,c:4});
});

test('AI move is legal and uses engine (one action)', ()=>{
  reset('ai');
  L.setActiveTurn('p2'); L.setActionLock(false); L.setGameOver(false);
  L.playerPieces.p1={r:8,c:4}; L.playerPieces.p2={r:0,c:4};
  I.executeAI();
  const after = state();
  const moved = (after.playerPieces.p2.r !== 0 || after.playerPieces.p2.c !== 4);
  let wallPlaced = 0;
  for(let r=0;r<8;r++) for(let c=0;c<9;c++) if(after.hWalls[r][c]!==null) wallPlaced++;
  for(let r=0;r<9;r++) for(let c=0;c<8;c++) if(after.vWalls[r][c]!==null) wallPlaced++;
  assert(moved || wallPlaced>0, 'AI should act');
  assert(!(moved && wallPlaced>0), 'AI should do only one action');
  if (moved) assert.strictEqual(after.activeTurn,'p1');
});

test('AI respects walls/path rules over many turns', ()=>{
  reset('ai');
  L.playerPieces.p1={r:8,c:4}; L.playerPieces.p2={r:0,c:4};
  for(let i=0;i<30;i++){
    if(L.gameOver) break;
    L.setActiveTurn('p2'); L.setActionLock(false);
    I.executeAI();
    const s=state();
    assert(I.hasValidPathForPlayer('p1'), 'p1 path must exist');
    assert(I.hasValidPathForPlayer('p2'), 'p2 path must exist');
    assert(s.wallsRemaining.p2 >= 0 && s.wallsRemaining.p2 <= 10);
    if(!L.gameOver){
      L.setActiveTurn('p1'); L.setActionLock(false);
      const moves = I.getLegalMoves('p1');
      if(moves.length===0) break;
      moves.sort((a,b)=> I.getShortestPathDistance('p1',a)-I.getShortestPathDistance('p1',b));
      I.commitMove('p1', moves[0].r, moves[0].c, false);
    }
  }
  const s=state();
  assert(s.wallsRemaining.p2 >= 0);
});

test('AI takes immediate win', ()=>{
  reset('ai');
  L.playerPieces.p1={r:2,c:0}; L.playerPieces.p2={r:7,c:4}; L.setActiveTurn('p2'); L.setActionLock(false); L.setGameOver(false);
  I.executeAI();
  const s=state();
  assert.strictEqual(s.gameOver,true);
  assert.strictEqual(s.winner,'p2');
  assert.deepStrictEqual(s.playerPieces.p2,{r:8,c:4});
});

test('AI does not act after game over', ()=>{
  reset('ai');
  L.playerPieces.p1={r:2,c:0}; L.playerPieces.p2={r:6,c:4};
  L.setGameOver(true); L.setWinner('p1'); L.setActiveTurn('p2'); L.setActionLock(true);
  const before = JSON.stringify(state());
  I.executeAI();
  const after = JSON.stringify(state());
  assert.strictEqual(before, after);
});

test('full local game simulation ends with winner', ()=>{
  reset('pass');
  let guard=0;
  while(!L.gameOver && guard<400){
    guard++;
    const turn = L.activeTurn;
    const moves = I.getLegalMoves(turn);
    assert(moves.length>0, 'player must have moves');
    moves.sort((a,b)=> I.getShortestPathDistance(turn,a)-I.getShortestPathDistance(turn,b));
    const ok = I.commitMove(turn, moves[0].r, moves[0].c, false);
    assert.strictEqual(ok,true);
  }
  assert.strictEqual(L.gameOver,true);
  assert(['p1','p2'].includes(L.winner));
});

console.log('\nRESULT: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed>0?1:0);
