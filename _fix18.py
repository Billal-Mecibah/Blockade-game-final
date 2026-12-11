js = open('script.js','r',encoding='utf-8').read()

old = r"""    playerPieces = {
        p1: { r: GRID_SIZE - 1, c: Math.floor(GRID_SIZE / 2) },
        p2: { r: 0, c: Math.floor(GRID_SIZE / 2) }
    };

    hWalls = Array(GRID_SIZE - 1).fill(null).map(function () { return Array(GRID_SIZE).fill(null); });
    vWalls = Array(GRID_SIZE).fill(null).map(function () { return Array(GRID_SIZE - 1).fill(null); });"""

new = r"""    // Reset positions (mutate in place to preserve references)
    playerPieces.p1 = { r: GRID_SIZE - 1, c: Math.floor(GRID_SIZE / 2) };
    playerPieces.p2 = { r: 0, c: Math.floor(GRID_SIZE / 2) };
    // remove any extra keys
    Object.keys(playerPieces).forEach(function(k){ if(k!=='p1' && k!=='p2') delete playerPieces[k]; });

    // Reset walls (mutate arrays in place to preserve references)
    hWalls.length = 0;
    for (let r = 0; r < GRID_SIZE - 1; r++) {
        const row = [];
        for (let c = 0; c < GRID_SIZE; c++) row.push(null);
        hWalls.push(row);
    }
    vWalls.length = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
        const row = [];
        for (let c = 0; c < GRID_SIZE - 1; c++) row.push(null);
        vWalls.push(row);
    }"""
if old not in js:
    print('NOT FOUND'); raise SystemExit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
