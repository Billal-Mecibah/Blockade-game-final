function makeEl(){return {classList:{_s:new Set(), add(v){this._s.add(v);}, remove(v){this._s.delete(v);}, toggle(v){}, contains(v){return this._s.has(v);}}, style:{}, textContent:'', innerHTML:'', value:'', appendChild(){}, remove(){}, setAttribute(){}, addEventListener(){}, querySelectorAll(){return [];}, querySelector(){return null;}, getContext(){return {clearRect(){}, fillRect(){}}; }, width:0,height:0,id:''};}
global.window=global; global.document={getElementById:()=>makeEl(),addEventListener:()=>{},querySelectorAll:()=>[],querySelector:()=>null,createElement:()=>makeEl(),readyState:'loading'}; global.AudioContext=class{}; global.requestAnimationFrame=()=>0; global.cancelAnimationFrame=()=>{}; global.navigator={}; global.HTMLElement=class{};
global.setInterval=()=>1; global.clearInterval=()=>{}; global.setTimeout=(fn)=>{ /*no-op*/ return 1; }; global.clearTimeout=()=>{};
const API=require('./script.js'); const I=API._internals(); const L=I._live();
L.setGameMode('pass'); I.setupFreshMatch();
L.setActiveTurn('p1'); L.setGameOver(false); L.setWinner(null); L.setActionLock(false);
L.playerPieces.p1={r:8,c:4}; L.playerPieces.p2={r:0,c:4};
L.wallsRemaining.p1=10; L.wallsRemaining.p2=10;
for(let r=0;r<8;r++) for(let c=0;c<9;c++) L.hWalls[r][c]=null;
for(let r=0;r<9;r++) for(let c=0;c<8;c++) L.vWalls[r][c]=null;
console.log('same ref?', L.wallsRemaining === API.state().wallsRemaining); // state() returns copy
const ok=I.attemptWallPlacement('p1','h',4,4,false);
console.log({ok, walls:L.wallsRemaining, turn:L.activeTurn, h44:L.hWalls[4][4]});
