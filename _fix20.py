js = open('script.js','r',encoding='utf-8').read()
old = """let wallsRemaining = { p1: WALLS_PER_PLAYER, p2: WALLS_PER_PLAYER };
let turnTimer = null;"""
new = """const wallsRemaining = { p1: WALLS_PER_PLAYER, p2: WALLS_PER_PLAYER }; // mutated in place to keep references
let turnTimer = null;"""
if old not in js:
    print('NOT FOUND'); raise SystemExit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
