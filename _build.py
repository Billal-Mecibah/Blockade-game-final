import sys
# build index.html
howto = open('_howto_block.txt','r',encoding='utf-8').read()
html = r"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <meta name="theme-color" content="#05030A">
    <meta name="description" content="Blockade - A strategic board game. Play Solo vs AI or Local Multiplayer.">
    <title>Blockade - Strategy Arena</title>
    <link rel="icon" type="image/svg+xml" href="assets/branding/scc-mark-color.svg">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <!-- PRELOADER SCREEN -->
    <div id="preloader-screen" class="screen active-screen">
        <div class="pixel-card preloader-card">
            <img src="assets/branding/scc-mark-color.svg" alt="Start Coding Club emblem" class="scc-brand-logo preloader-mark">
            <h1 class="game-title">BLOCKADE</h1>
            <img src="assets/branding/scc-lockup-club-white.svg" alt="Start Coding Club" class="scc-brand-logo preloader-lockup">
            <p class="preload-status">Initializing arena...</p>
            <div class="preload-track">
                <div id="preload-bar"></div>
            </div>
        </div>
    </div>

    <div id="game-toast" class="toast-popup hide">System ready</div>

    <!-- MAIN MENU SCREEN -->
    <div id="menu-screen" class="screen">
        <div class="menu-shell">
            <header class="scc-header-strip">
                <img src="assets/branding/scc-lockup-club-white.svg" alt="Start Coding Club" class="scc-brand-logo scc-club-lockup">
                <span class="scc-edition-pill"><span class="scc-edition-dot"></span> Official Edition</span>
            </header>

            <div class="menu-hero">
                <div class="menu-emblem-wrap">
                    <img src="assets/branding/scc-mark-color.svg" alt="SCC emblem" class="scc-brand-logo">
                </div>
                <h1 class="game-title">BLOCKADE</h1>
                <p class="game-subtitle">Powered by Start Coding Club &middot; Strategy Arena</p>
            </div>

            <div class="menu-section-label">Select game mode</div>

            <div class="menu-buttons menu-modes-grid menu-modes-grid--two">
                <button class="pixel-btn green mode-card-btn" onclick="showScreen('ai-setup-screen')">
                    <span class="mode-card-top">
                        <span class="mode-card-badge">Single Player</span>
                        <svg class="mode-card-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>
                        </svg>
                    </span>
                    <span class="mode-card-title">Solo vs AI</span>
                    <span class="mode-card-desc">Challenge the computer in a tactical duel</span>
                </button>

                <button class="pixel-btn blue mode-card-btn" onclick="showScreen('local-setup-screen')">
                    <span class="mode-card-top">
                        <span class="mode-card-badge">Same Screen</span>
                        <svg class="mode-card-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                        </svg>
                    </span>
                    <span class="mode-card-title">Local Multiplayer</span>
                    <span class="mode-card-desc">Two players, one device, one board</span>
                </button>
            </div>

            <div class="menu-secondary-row menu-secondary-row--three">
                <button class="pixel-btn compact grey" onclick="showScreen('how-to-play-screen')">How to Play</button>
                <button class="pixel-btn compact grey" onclick="showScreen('about-screen')">About Us</button>
                <button class="pixel-btn compact red" onclick="confirmExitApp()">Exit</button>
            </div>

            <footer class="menu-footer-note">
                <span class="footer-version">Blockade v2.0 &middot; SCC Edition</span>
            </footer>
        </div>
    </div>

    <!-- SOLO VS AI SETUP -->
    <div id="ai-setup-screen" class="screen">
        <div class="subscreen-shell pixel-card">
            <div class="scc-mini-topbar">
                <img src="assets/branding/scc-mark-color.svg" alt="SCC" class="scc-brand-logo scc-mini-mark">
                <span class="scc-mini-label">Start Coding Club</span>
            </div>
            <span class="screen-kicker">Single player</span>
            <h2 class="screen-title">Solo vs AI</h2>
            <p class="screen-subtitle">Choose a difficulty, then take on the computer</p>

            <div class="setup-block">
                <p class="setup-label">Difficulty</p>
                <div class="difficulty-list">
                    <button class="pixel-btn green difficulty-btn" data-difficulty="beginner" onclick="selectDifficulty('beginner', this)">
                        <span class="diff-left"><span class="diff-tier-tag">1</span> Beginner</span>
                        <span class="diff-bars" aria-hidden="true"><span class="on"></span><span></span><span></span><span></span><span></span></span>
                    </button>
                    <button class="pixel-btn blue difficulty-btn selected" data-difficulty="intermediate" onclick="selectDifficulty('intermediate', this)">
                        <span class="diff-left"><span class="diff-tier-tag">2</span> Normal</span>
                        <span class="diff-bars" aria-hidden="true"><span class="on"></span><span class="on"></span><span></span><span></span><span></span></span>
                    </button>
                    <button class="pixel-btn orange difficulty-btn" data-difficulty="pro" onclick="selectDifficulty('pro', this)">
                        <span class="diff-left"><span class="diff-tier-tag">3</span> Advanced</span>
                        <span class="diff-bars" aria-hidden="true"><span class="on"></span><span class="on"></span><span class="on"></span><span></span><span></span></span>
                    </button>
                    <button class="pixel-btn purple difficulty-btn" data-difficulty="god" onclick="selectDifficulty('god', this)">
                        <span class="diff-left"><span class="diff-tier-tag">4</span> Expert</span>
                        <span class="diff-bars" aria-hidden="true"><span class="on"></span><span class="on"></span><span class="on"></span><span class="on"></span><span></span></span>
                    </button>
                    <button class="pixel-btn red difficulty-btn" data-difficulty="hacker" onclick="selectDifficulty('hacker', this)">
                        <span class="diff-left"><span class="diff-tier-tag">5</span> Master</span>
                        <span class="diff-bars" aria-hidden="true"><span class="on"></span><span class="on"></span><span class="on"></span><span class="on"></span><span class="on"></span></span>
                    </button>
                </div>
            </div>

            <div class="menu-buttons" style="margin-top:18px;">
                <button class="pixel-btn green" onclick="startSoloGame()">Start game</button>
                <button class="pixel-btn red compact" onclick="showScreen('menu-screen')">Back</button>
            </div>
        </div>
    </div>

    <!-- LOCAL MULTIPLAYER SETUP -->
    <div id="local-setup-screen" class="screen">
        <div class="subscreen-shell pixel-card">
            <div class="scc-mini-topbar">
                <img src="assets/branding/scc-mark-color.svg" alt="SCC" class="scc-brand-logo scc-mini-mark">
                <span class="scc-mini-label">Start Coding Club</span>
            </div>
            <span class="screen-kicker">Same screen</span>
            <h2 class="screen-title">Local Multiplayer</h2>
            <p class="screen-subtitle">Two players share this device. Enter your names and start.</p>

            <div class="input-card" style="width:100%; max-width:380px; display:flex; flex-direction:column; gap:14px;">
                <div>
                    <label class="input-field-label" for="p1-name-input">Player 1 name <span class="label-accent label-accent--red">(Red)</span></label>
                    <input type="text" id="p1-name-input" placeholder="Player 1" maxlength="12" value="Player 1">
                </div>
                <div>
                    <label class="input-field-label" for="p2-name-input">Player 2 name <span class="label-accent label-accent--blue">(Blue)</span></label>
                    <input type="text" id="p2-name-input" placeholder="Player 2" maxlength="12" value="Player 2">
                </div>
            </div>

            <p class="setup-note">Player 1 (Red) starts at the bottom. Player 2 (Blue) starts at the top. Reach the opposite edge to win.</p>

            <div class="menu-buttons" style="margin-top:18px;">
                <button class="pixel-btn green" onclick="startLocalGame()">Start match</button>
                <button class="pixel-btn red compact" onclick="showScreen('menu-screen')">Back</button>
            </div>
        </div>
    </div>
"""
html += howto
html += r"""
    <!-- ABOUT US SCREEN (simplified) -->
    <div id="about-screen" class="screen">
        <div class="subscreen-shell pixel-card about-card">
            <div class="scc-mini-topbar">
                <img src="assets/branding/scc-mark-color.svg" alt="SCC" class="scc-brand-logo scc-mini-mark">
                <span class="scc-mini-label">Start Coding Club</span>
            </div>
            <span class="screen-kicker">About</span>
            <h2 class="screen-title">About Us</h2>
            <div class="about-content">
                <p class="about-line about-line--primary">Created by Bilal Mecibah</p>
                <p class="about-line about-line--secondary">Member in Start Coding Club</p>
            </div>
            <button class="pixel-btn red compact" style="margin-top:24px;" onclick="showScreen('menu-screen')">Back</button>
        </div>
    </div>

    <!-- MAIN GAMEPLAY SCREEN -->
    <div id="game-screen" class="screen large-layout">
        <div id="match-startup-notice" class="hide">
            <h3 class="startup-notice-title">Match rules</h3>
            <p id="startup-notice-text"></p>
        </div>

        <div class="game-header">
            <div class="score-tag-retro" id="identity-tag">You: --</div>
            <div id="wall-counter-display" class="wall-counter-pill">Walls: Unlimited</div>
            <div class="timer-box" id="match-timer-display">Time: 30s</div>
            <div class="header-actions">
                <button class="pixel-btn compact grey" onclick="togglePauseMenu(true)" title="Pause">Pause</button>
                <button class="pixel-btn red compact" onclick="confirmExitToMenu()">Quit</button>
            </div>
        </div>

        <div class="game-layout">
            <div class="player-panel" id="player-panel-p1">
                <div class="player-panel-label">Player 1</div>
                <div class="player-panel-name" id="panel-p1-name">Player 1</div>
                <div class="player-panel-color player-panel-color--red">Red</div>
                <div class="player-panel-status" id="panel-p1-status">Waiting</div>
            </div>

            <div class="board-column">
                <div class="pixel-board-wrap" id="board-container">
                    <div id="game-board"></div>
                </div>
            </div>

            <div class="player-panel" id="player-panel-p2">
                <div class="player-panel-label">Player 2</div>
                <div class="player-panel-name" id="panel-p2-name">Player 2</div>
                <div class="player-panel-color player-panel-color--blue">Blue</div>
                <div class="player-panel-status" id="panel-p2-status">Waiting</div>
            </div>
        </div>

        <div class="live-turn-console">
            <div id="bottom-turn-banner" class="turn-highlight-banner">Your turn</div>
            <div id="game-live-notice" class="action-logs-footer">Reach your opposite glowing edge to win.</div>
        </div>
    </div>

    <!-- PAUSE OVERLAY -->
    <div id="pause-overlay" class="modal-overlay">
        <div class="modal-card pixel-card">
            <span class="screen-kicker">Match paused</span>
            <h2 class="modal-title">Game paused</h2>
            <p class="modal-body-copy">The match is paused. Resume when you are ready.</p>
            <div class="modal-actions-stack">
                <button class="pixel-btn green" onclick="togglePauseMenu(false)">Resume</button>
                <button class="pixel-btn red compact" style="width:100%;" onclick="togglePauseMenu(false); confirmExitToMenu()">Quit match</button>
            </div>
        </div>
    </div>

    <!-- VICTORY / RESULT SCREEN -->
    <div id="victory-screen" class="screen">
        <canvas id="firecracker-canvas"></canvas>
        <div class="victory-content pixel-card" id="victory-card-box">
            <div class="scc-mini-topbar" style="margin-bottom:8px;">
                <img src="assets/branding/scc-mark-color.svg" alt="SCC" class="scc-brand-logo scc-mini-mark">
                <span class="scc-mini-label">Match complete</span>
            </div>
            <h1 class="victory-title" id="victory-header-status">Victory</h1>
            <p id="winner-declaration-text" class="victory-subtitle">Congratulations!</p>
            <div class="victory-stats-grid" id="victory-stats-grid">
                <div class="vstat"><span class="vstat-label">Moves</span><span class="vstat-value" id="vstat-moves">--</span></div>
                <div class="vstat"><span class="vstat-label">Time</span><span class="vstat-value" id="vstat-time">--</span></div>
                <div class="vstat"><span class="vstat-label">Walls used</span><span class="vstat-value" id="vstat-walls">--</span></div>
            </div>
            <div class="victory-actions">
                <button class="pixel-btn green" onclick="rematchGame()">Play again</button>
                <button class="pixel-btn red compact" style="width:100%;" onclick="confirmExitToMenu()">Main menu</button>
            </div>
        </div>
    </div>

    <!-- EXIT CONFIRM MODAL -->
    <div id="exit-confirm-modal" class="modal-overlay">
        <div class="modal-card pixel-card">
            <span class="screen-kicker">Confirmation</span>
            <h2 class="modal-title">Leave match?</h2>
            <p class="modal-body-copy">Your current match progress will be lost.</p>
            <div class="modal-actions-stack">
                <button class="pixel-btn red" onclick="confirmExitToMenu(true)">Yes, quit</button>
                <button class="pixel-btn green compact" style="width:100%;" onclick="toggleModal('exit-confirm-modal', false)">Stay</button>
            </div>
        </div>
    </div>

    <!-- EXIT APP CONFIRM MODAL -->
    <div id="exit-app-modal" class="modal-overlay">
        <div class="modal-card pixel-card">
            <span class="screen-kicker">Confirmation</span>
            <h2 class="modal-title">Exit game?</h2>
            <p class="modal-body-copy">Are you sure you want to close Blockade?</p>
            <div class="modal-actions-stack">
                <button class="pixel-btn red" onclick="exitApp()">Yes, exit</button>
                <button class="pixel-btn green compact" style="width:100%;" onclick="toggleModal('exit-app-modal', false)">Cancel</button>
            </div>
        </div>
    </div>

    <script>
    (function () {
        "use strict";
        var bar = document.getElementById('preload-bar');
        var step = 0;
        var boot = setInterval(function () {
            step += Math.random() * 22;
            if (step >= 100) {
                step = 100;
                clearInterval(boot);
                setTimeout(function () {
                    var p = document.getElementById('preloader-screen');
                    if (p) { p.classList.remove('active-screen'); p.style.display = 'none'; }
                    var menu = document.getElementById('menu-screen');
                    if (menu) { menu.classList.add('active'); menu.classList.add('active-screen'); }
                }, 320);
            }
            if (bar) { bar.style.width = step + '%'; }
        }, 180);
    })();
    </script>
    <script src="script.js"></script>
</body>
</html>
"""
open('index_new.html','w',encoding='utf-8').write(html)
print('ok', len(html))
