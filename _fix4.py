js = open('script.js','r',encoding='utf-8').read()

old = r"""function canCurrentHumanAct() {
    if (isPaused()) return false;
    if (!isScreenActive('game-screen')) return false;
    if (gameMode === 'ai') return activeTurn === 'p1';
    return true; // pass mode: both are human on same device
}
function isPaused() {
    const pause = $('pause-overlay');
    return !!(pause && pause.classList.contains('show'));
}"""
new = r"""function canCurrentHumanAct() {
    if (gameOver) return false;
    if (actionLock) return false;
    if (isPaused()) return false;
    if (!isScreenActive('game-screen')) return false;
    if (gameMode === 'ai') return activeTurn === 'p1';
    return true; // pass mode: both are human on same device
}
function isPaused() {
    const pause = $('pause-overlay');
    return !!(pause && (pause.classList.contains('show') || pause.style.display === 'flex'));
}"""
if old not in js:
    print('NOT FOUND'); sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
