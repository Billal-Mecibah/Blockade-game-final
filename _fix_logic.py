import sys
js = open('script.js','r',encoding='utf-8').read()

old = r"""const APP_VERSION = '2.0.0';
let GRID_SIZE = 8;
let TOTAL_PLAYERS = 2;
const PLAYER_COLORS = {
    p1: '#ff5252',
    p2: '#00beff'
};
const PLAYER_NAMES_DEFAULT = {
    p1: 'Player 1',
    p2: 'Player 2'
};
const TURN_TIME_LIMIT = 30;
const BOT_THINK_DELAY = 450;

let gameMode = 'pass'; // 'pass' | 'ai'
let myRole = 'p1';
let activeTurn = 'p1';
let turnOrder = ['p1', 'p2'];
let aiDifficulty = 'intermediate';
let playerNames = { p1: 'Player 1', p2: 'Player 2' };
let playerPieces = {};
let hWalls = [];
let vWalls = [];
let turnTimer = null;
let timeLeft = TURN_TIME_LIMIT;
let matchStartTime = 0;
let matchMoveCount = 0;
let matchWallsUsed = { p1: 0, p2: 0 };
let pausedByMenu = false;"""

new = r"""const APP_VERSION = '2.1.0';
/* ---- Official rules (Quoridor-style) ---- */
const GRID_SIZE = 9;              // 9x9 playable cells
const TOTAL_PLAYERS = 2;
const WALLS_PER_PLAYER = 10;
const PLAYER_COLORS = {
    p1: '#ff5252',
    p2: '#00beff'
};
const PLAYER_NAMES_DEFAULT = {
    p1: 'Player 1',
    p2: 'Player 2'
};
const TURN_TIME_LIMIT = 30;
const BOT_THINK_DELAY = 450;

let gameMode = 'pass'; // 'pass' | 'ai'
let myRole = 'p1';
let activeTurn = 'p1';
let turnOrder = ['p1', 'p2'];
let aiDifficulty = 'intermediate';
let playerNames = { p1: 'Player 1', p2: 'Player 2' };
let playerPieces = {};
let hWalls = []; // hWalls[r][c] blocks vertical move between (r,c) and (r+1,c), r:0..GRID_SIZE-2, c:0..GRID_SIZE-1
let vWalls = []; // vWalls[r][c] blocks horizontal move between (r,c) and (r,c+1), r:0..GRID_SIZE-1, c:0..GRID_SIZE-2
let wallsRemaining = { p1: WALLS_PER_PLAYER, p2: WALLS_PER_PLAYER };
let turnTimer = null;
let timeLeft = TURN_TIME_LIMIT;
let matchStartTime = 0;
let matchMoveCount = 0;
let matchWallsUsed = { p1: 0, p2: 0 };
let pausedByMenu = false;
let gameOver = false;
let winner = null;
let actionLock = false; // prevents duplicate/simultaneous actions"""
assert old in js, 'not found'
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
