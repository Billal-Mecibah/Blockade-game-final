path='_tests.js'
t=open(path,'r',encoding='utf-8').read()
t=t.replace("""test('victory p2 reaching row 8', ()=>{
  L.playerPieces.p1={r:0,c:0}; L.playerPieces.p2={r:7,c:4}; setTurn('p2');
  const ok = I.commitMove('p2',8,4,false);
  assert.strictEqual(ok,true);
  assert.strictEqual(L.gameOver,true);
  assert.strictEqual(L.winner,'p2');
});""",
"""test('victory p2 reaching row 8', ()=>{
  L.playerPieces.p1={r:2,c:0}; L.playerPieces.p2={r:7,c:4}; setTurn('p2');
  const ok = I.commitMove('p2',8,4,false);
  assert.strictEqual(ok,true);
  assert.strictEqual(L.gameOver,true);
  assert.strictEqual(L.winner,'p2');
});""")
t=t.replace("""test('AI takes immediate win', ()=>{
  reset('ai');
  L.playerPieces.p1={r:0,c:0}; L.playerPieces.p2={r:7,c:4}; L.setActiveTurn('p2'); L.setActionLock(false); L.setGameOver(false);
  I.executeAI();
  const s=state();
  assert.strictEqual(s.gameOver,true);
  assert.strictEqual(s.winner,'p2');
  assert.deepStrictEqual(s.playerPieces.p2,{r:8,c:4});
});""",
"""test('AI takes immediate win', ()=>{
  reset('ai');
  L.playerPieces.p1={r:2,c:0}; L.playerPieces.p2={r:7,c:4}; L.setActiveTurn('p2'); L.setActionLock(false); L.setGameOver(false);
  I.executeAI();
  const s=state();
  assert.strictEqual(s.gameOver,true);
  assert.strictEqual(s.winner,'p2');
  assert.deepStrictEqual(s.playerPieces.p2,{r:8,c:4});
});""")
t=t.replace("""test('AI does not act after game over', ()=>{
  reset('ai');
  L.setGameOver(true); L.setWinner('p1'); L.setActiveTurn('p2'); L.setActionLock(true);
  const before = JSON.stringify(state());
  I.executeAI();
  const after = JSON.stringify(state());
  assert.strictEqual(before, after);
});""",
"""test('AI does not act after game over', ()=>{
  reset('ai');
  L.playerPieces.p1={r:2,c:0}; L.playerPieces.p2={r:6,c:4};
  L.setGameOver(true); L.setWinner('p1'); L.setActiveTurn('p2'); L.setActionLock(true);
  const before = JSON.stringify(state());
  I.executeAI();
  const after = JSON.stringify(state());
  assert.strictEqual(before, after);
});""")
open(path,'w',encoding='utf-8').write(t)
print('ok')
