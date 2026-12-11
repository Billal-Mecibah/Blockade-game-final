js5 = r"""
/* ---------- Victory / end ---------- */
function launchVictorySequence(winningRole) {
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
}

/* ---------- Celebration ---------- */
let firecrackerInterval = null;
let celebrationRAF = null;
function startCelebrationCanvas(accentColor) {
    stopCelebrationCanvas();
    const canvas = $('firecracker-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const resize = function () {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    };
    resize();
    let particles = [];
    const palette = [accentColor || PLAYER_COLORS.p1, PLAYER_COLORS.p2, '#D517DB', '#6B0ACB', '#FFFFFF'];

    function spawnBurst() {
        const sx = Math.random() * canvas.width;
        const sy = Math.random() * (canvas.height * 0.5);
        const color = pickRandom(palette);
        for (let i = 0; i < 36; i++) {
            particles.push({
                x: sx, y: sy,
                vx: (Math.random() - 0.5) * 7,
                vy: (Math.random() - 0.5) * 7,
                alpha: 1, color: color, size: 3 + Math.random() * 3
            });
        }
    }
    firecrackerInterval = setInterval(spawnBurst, 420);
    spawnBurst();

    function animate() {
        const victoryScreen = $('victory-screen');
        if (!victoryScreen || (!victoryScreen.classList.contains('active') && !victoryScreen.classList.contains('active-screen'))) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.alpha -= 0.012;
            if (p.alpha <= 0) { particles.splice(i, 1); continue; }
            ctx.fillStyle = p.color;
            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.fillRect(p.x, p.y, p.size, p.size);
        }
        ctx.globalAlpha = 1;
        celebrationRAF = requestAnimationFrame(animate);
    }
    animate();
}
function stopCelebrationCanvas() {
    if (firecrackerInterval) { clearInterval(firecrackerInterval); firecrackerInterval = null; }
    if (celebrationRAF) { cancelAnimationFrame(celebrationRAF); celebrationRAF = null; }
    const canvas = $('firecracker-canvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

/* ---------- Pause / rematch ---------- */
function togglePauseMenu(show) {
    const el = $('pause-overlay');
    if (!el) return;
    if (show) {
        pausedByMenu = true;
        el.classList.add('show');
        el.style.display = 'flex';
        AudioEngine.select();
    } else {
        el.classList.remove('show');
        el.style.display = 'none';
        pausedByMenu = false;
    }
}
window.togglePauseMenu = togglePauseMenu;

function rematchGame() {
    stopCelebrationCanvas();
    setupFreshMatch();
}
window.rematchGame = rematchGame;

/* ---------- Keyboard support ---------- */
document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
        const pause = $('pause-overlay');
        if (pause && (pause.classList.contains('show') || pause.style.display === 'flex')) {
            togglePauseMenu(false);
            return;
        }
        if (isScreenActive('game-screen')) { togglePauseMenu(true); return; }
        const exitModal = $('exit-confirm-modal');
        if (exitModal && exitModal.style.display === 'flex') { toggleModal('exit-confirm-modal', false); return; }
        const exitAppModal = $('exit-app-modal');
        if (exitAppModal && exitAppModal.style.display === 'flex') { toggleModal('exit-app-modal', false); return; }
    }

    if (!isScreenActive('game-screen')) return;
    if (!canCurrentHumanAct()) return;
    const loc = playerPieces[activeTurn];
    if (!loc) return;
    let nr = loc.r, nc = loc.c;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') nr--;
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') nr++;
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') nc--;
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') nc++;
    else return;
    e.preventDefault();
    if (isLegalMoveTarget(activeTurn, nr, nc)) {
        processPieceMovement(nr, nc);
        AudioEngine.move();
    } else {
        AudioEngine.error();
    }
});

/* ---------- Boot ---------- */
function initApp() {
    // Show main menu (preloader is handled by inline script)
    const menu = $('menu-screen');
    const pre = $('preloader-screen');
    // If preloader was already hidden by inline script, ensure menu is visible
    if (pre && pre.style.display === 'none') {
        if (menu && !menu.classList.contains('active')) {
            menu.classList.add('active', 'active-screen');
        }
    } else {
        // fallback: show menu
        showScreen('menu-screen');
    }
    // Ensure pause overlay starts hidden
    const pause = $('pause-overlay');
    if (pause) { pause.classList.remove('show'); pause.style.display = 'none'; }
}

window.addEventListener('DOMContentLoaded', initApp);
if (document.readyState === 'interactive' || document.readyState === 'complete') {
    setTimeout(initApp, 0);
}

// Expose for debugging
window.Blockade = { version: APP_VERSION, gameMode: function(){return gameMode;}, state: function(){ return {activeTurn, playerPieces: JSON.parse(JSON.stringify(playerPieces))}; } };
"""
open('script_new.js','a',encoding='utf-8').write(js5)
print('part5 done')
