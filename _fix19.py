js = open('script.js','r',encoding='utf-8').read()
old = "    wallsRemaining = { p1: WALLS_PER_PLAYER, p2: WALLS_PER_PLAYER };"
new = """    wallsRemaining.p1 = WALLS_PER_PLAYER;
    wallsRemaining.p2 = WALLS_PER_PLAYER;
    Object.keys(wallsRemaining).forEach(function(k){ if(k!=='p1' && k!=='p2') delete wallsRemaining[k]; });"""
if old not in js:
    print('NOT FOUND'); raise SystemExit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
