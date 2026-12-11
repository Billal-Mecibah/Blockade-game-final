js = open('script.js','r',encoding='utf-8').read()

old = r"""function launchVictorySequence(winningRole) {
    clearInterval(turnTimer);
    turnTimer = null;

    const titleHeader = $('victory-header-status');
    const subtitleText = $('winner-declaration-text');
    const cardBox = $('victory-card-box');

    const winnerName = playerNames[winningRole] || PLAYER_NAMES_DEFAULT[winningRole];
    const winColor = PLAYER_COLORS[winningRole];
    const elapsed = Math.floor((Date.now() - matchStartTime) / 1000);
    const totalWalls = (matchWallsUsed.p1 || 0) + (matchWallsUsed.p2 || 0);

    let isLocalWin = true;
    let title = 'Winner';
    let subtitle = '';

    if (gameMode === 'ai') {
        if (winningRole === 'p1') {
            title = 'Victory';
            subtitle = 'Congratulations, ' + winnerName + '! You outplayed the computer.';
            isLocalWin = true;
        } else {
            title = 'Defeat';
            subtitle = 'The computer won this round. Try again and block its path earlier.';
            isLocalWin = false;
        }
    } else {
        title = winnerName + ' wins';
        subtitle = 'Well played! ' + winnerName + ' reached the goal first.';
        isLocalWin = true;
    }

    if (titleHeader) {
        titleHeader.textContent = title;
        titleHeader.style.color = isLocalWin ? winColor : '#ff6b7a';
    }
    if (subtitleText) {
        subtitleText.textContent = subtitle;
        subtitleText.style.color = isLocalWin ? winColor : '#e6d9ff';
    }
    if (cardBox) {
        cardBox.style.borderColor = isLocalWin ? winColor : 'rgba(255,107,122,0.6)';
        cardBox.style.boxShadow = isLocalWin
            ? '0 20px 48px rgba(0,0,0,0.7), 0 0 0 1px ' + winColor
            : '0 20px 48px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,107,122,0.4)';
    }

    const movesEl = $('vstat-moves');
    const timeEl = $('vstat-time');
    const wallsEl = $('vstat-walls');
    if (movesEl) movesEl.textContent = String(matchMoveCount);
    if (timeEl) timeEl.textContent = formatTime(elapsed);
    if (wallsEl) wallsEl.textContent = String(totalWalls);

    showScreen('victory-screen');
    if (isLocalWin) {
        startCelebrationCanvas(winColor);
        AudioEngine.victory();
    } else {
        stopCelebrationCanvas();
        AudioEngine.defeat();
    }
}"""
new = r"""function launchVictorySequence(winningRole) {
    clearInterval(turnTimer);
    turnTimer = null;
    gameOver = true;
    winner = winningRole;
    actionLock = true;

    const titleHeader = $('victory-header-status');
    const subtitleText = $('winner-declaration-text');
    const cardBox = $('victory-card-box');

    const winnerName = playerNames[winningRole] || PLAYER_NAMES_DEFAULT[winningRole];
    const winColor = PLAYER_COLORS[winningRole];
    const elapsed = Math.floor((Date.now() - matchStartTime) / 1000);
    const totalWalls = (matchWallsUsed.p1 || 0) + (matchWallsUsed.p2 || 0);

    let isLocalWin = true;
    let title = 'Winner';
    let subtitle = '';

    if (gameMode === 'ai') {
        if (winningRole === 'p1') {
            title = 'Victory';
            subtitle = 'Congratulations, ' + winnerName + '! You outplayed the computer.';
            isLocalWin = true;
        } else {
            title = 'Defeat';
            subtitle = 'The computer won this round. Try again and block its path earlier.';
            isLocalWin = false;
        }
    } else {
        title = winnerName + ' wins';
        subtitle = 'Well played! ' + winnerName + ' reached the goal first.';
        isLocalWin = true;
    }

    if (titleHeader) {
        titleHeader.textContent = title;
        titleHeader.style.color = isLocalWin ? winColor : '#ff6b7a';
    }
    if (subtitleText) {
        subtitleText.textContent = subtitle;
        subtitleText.style.color = isLocalWin ? winColor : '#e6d9ff';
    }
    if (cardBox) {
        cardBox.style.borderColor = isLocalWin ? winColor : 'rgba(255,107,122,0.6)';
        cardBox.style.boxShadow = isLocalWin
            ? '0 20px 48px rgba(0,0,0,0.7), 0 0 0 1px ' + winColor
            : '0 20px 48px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,107,122,0.4)';
    }

    const movesEl = $('vstat-moves');
    const timeEl = $('vstat-time');
    const wallsEl = $('vstat-walls');
    if (movesEl) movesEl.textContent = String(matchMoveCount);
    if (timeEl) timeEl.textContent = formatTime(elapsed);
    if (wallsEl) wallsEl.textContent = String(totalWalls);

    showScreen('victory-screen');
    if (isLocalWin) {
        startCelebrationCanvas(winColor);
        AudioEngine.victory();
    } else {
        stopCelebrationCanvas();
        AudioEngine.defeat();
    }
}"""
if old not in js:
    print('NOT FOUND'); sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
