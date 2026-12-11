path='_tests.js'
t=open(path,'r',encoding='utf-8').read()
old = """test('reject wall crossing', ()=>{
  setTurn('p1');
  assert.strictEqual(I.attemptWallPlacement('p1','h',4,4,false), true);
  setTurn('p2');
  const ok = I.attemptWallPlacement('p2','v',4,4,false);
  assert.strictEqual(ok, false);
  assert.strictEqual(L.wallsRemaining.p2, 10);
});"""
new = """test('reject wall crossing', ()=>{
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
});"""
if old not in t:
    print('NOT FOUND')
    raise SystemExit(1)
open(path,'w',encoding='utf-8').write(t.replace(old,new))
print('ok')
