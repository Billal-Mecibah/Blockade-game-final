js = open('script.js','r',encoding='utf-8').read()

old = r"""function updatePlayerPanels() {
    const p1Name = $('panel-p1-name');
    const p2Name = $('panel-p2-name');
    const p1Label = $('player-panel-p1');
    const p2Label = $('player-panel-p2');
    if (p1Name) p1Name.textContent = playerNames.p1 || 'Player 1';
    if (p2Name) p2Name.textContent = playerNames.p2 || 'Player 2';

    // identity tag
    const identityTag = $('identity-tag');
    if (identityTag) {
        if (gameMode === 'ai') {
            identityTag.textContent = 'You: ' + (playerNames.p1 || 'Player 1');
            identityTag.style.borderColor = PLAYER_COLORS.p1;
            identityTag.style.color = PLAYER_COLORS.p1;
        } else {
            // local: show both
            identityTag.textContent = 'Local match';
            identityTag.style.borderColor = 'rgba(107,10,203,0.6)';
            identityTag.style.color = '#F5F0FF';
        }
    }
    const wallCounter = $('wall-counter-display');
    if (wallCounter) wallCounter.textContent = 'Walls: Unlimited';
}"""
new = r"""function updatePlayerPanels() {
    const p1Name = $('panel-p1-name');
    const p2Name = $('panel-p2-name');
    if (p1Name) p1Name.textContent = playerNames.p1 || 'Player 1';
    if (p2Name) p2Name.textContent = playerNames.p2 || 'Player 2';

    const identityTag = $('identity-tag');
    if (identityTag) {
        if (gameMode === 'ai') {
            identityTag.textContent = 'You: ' + (playerNames.p1 || 'Player 1');
            identityTag.style.borderColor = PLAYER_COLORS.p1;
            identityTag.style.color = PLAYER_COLORS.p1;
        } else {
            identityTag.textContent = 'Local match';
            identityTag.style.borderColor = 'rgba(107,10,203,0.6)';
            identityTag.style.color = '#F5F0FF';
        }
    }
    updateWallCounter();
}

function updateWallCounter() {
    const wallCounter = $('wall-counter-display');
    if (!wallCounter) return;
    const p1w = (wallsRemaining && typeof wallsRemaining.p1 === 'number') ? wallsRemaining.p1 : WALLS_PER_PLAYER;
    const p2w = (wallsRemaining && typeof wallsRemaining.p2 === 'number') ? wallsRemaining.p2 : WALLS_PER_PLAYER;
    if (gameMode === 'ai') {
        wallCounter.textContent = 'Your walls: ' + p1w + ' | AI: ' + p2w;
    } else {
        wallCounter.textContent = (playerNames.p1 || 'P1') + ': ' + p1w + ' walls | ' + (playerNames.p2 || 'P2') + ': ' + p2w + ' walls';
    }
}"""
if old not in js:
    print('NOT FOUND'); sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
