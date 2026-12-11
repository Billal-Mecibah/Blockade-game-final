js = open('script.js','r',encoding='utf-8').read()

old = r"""document.addEventListener('keydown', function (e) {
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
}"""
new = r"""if (typeof document !== 'undefined') {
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
}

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

if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', initApp);
    if (typeof document !== 'undefined' && (document.readyState === 'interactive' || document.readyState === 'complete')) {
        setTimeout(initApp, 0);
    }
}"""
if old not in js:
    print('NOT FOUND'); sys.exit(1)
open('script.js','w',encoding='utf-8').write(js.replace(old,new))
print('ok')
