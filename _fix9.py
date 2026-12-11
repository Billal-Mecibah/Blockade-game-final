js = open('script.js','r',encoding='utf-8').read()

old = r"""function handleTurnTimeout() {
    const name = playerNames[activeTurn] || PLAYER_NAMES_DEFAULT[activeTurn];
    triggerGameNotice(name + ' ran out of time. Turn skipped.');
    AudioEngine.error();
    // Switch turn without move
    switchTurn(true);
}"""
new = r"""function handleTurnTimeout() {
    if (gameOver) return;
    const name = playerNames[activeTurn] || PLAYER_NAMES_DEFAULT[activeTurn];
    triggerGameNotice(name + ' ran out of time. Turn skipped.');
    AudioEngine.error();
    actionLock = false;
    switchTurn(true);
}"""
if old not in js:
    print('NOT FOUND'); sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
