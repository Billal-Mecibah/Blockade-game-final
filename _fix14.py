js = open('script.js','r',encoding='utf-8').read()

# make sure wall hover/highlight respects turn and not gameover (visual-only guard) - optional
old = """function renderVWallSlot(board, wallR, wallC) {
    const line = document.createElement('div');
    line.className = 'grid-line vertical';
    if (vWalls[wallR] && vWalls[wallR][wallC] !== null) {
        line.style.backgroundColor = vWalls[wallR][wallR ? wallC : wallC];
        line.style.boxShadow = '0 0 8px ' + vWalls[wallR][wallC];
        line.classList.add('placed-wall');
    } else {
        line.onclick = function () { handleWallClick('v', wallR, wallC); };
        line.setAttribute('role', 'button');
        line.setAttribute('aria-label', 'Place vertical wall');
    }
    board.appendChild(line);
}"""
# just locate actual function
idx = js.find("function renderVWallSlot")
idx2 = js.find("function renderHWallSlot")
print(idx, idx2)
print(js[idx:idx2])
