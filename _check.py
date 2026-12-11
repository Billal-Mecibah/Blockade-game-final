html=open('index.html','r',encoding='utf-8').read()
js=open('script.js','r',encoding='utf-8').read()
checks=[
('Solo vs AI button','Solo vs AI' in html),
('Local Multiplayer button','Local Multiplayer' in html),
('How to Play screen present','id="how-to-play-screen"' in html),
('About Us simplified','Created by Bilal Mecibah' in html and 'Member in Start Coding Club' in html),
('No ONLINE PVP text','ONLINE PVP' not in html.upper()),
('No sandbox screen','sandbox-menu-screen' not in html),
('No matchmaking screen','matchmaking-screen' not in html),
('No leaderboard screen','leaderboard-screen' not in html),
('No stats hub','operator-stats-grid' not in html),
('No emojis spot','\u2b50' not in html and '\U0001f3c6' not in html and '\U0001f3ae' not in html),
('JS startSoloGame','function startSoloGame' in js),
('JS startLocalGame','function startLocalGame' in js),
('JS executeAI','function executeAI' in js),
('JS no Peer','new Peer(' not in js),
('JS no matchmaking','matchmaking' not in js.lower()),
('JS no leaderboard','leaderboard' not in js.lower()),
('JS rematchGame','function rematchGame' in js),
('JS confirmExitToMenu','function confirmExitToMenu' in js),
('JS switchTurn','function switchTurn' in js),
('JS isPlayerAtGoal','isPlayerAtGoal' in js),
]
for n,ok in checks: print(('PASS' if ok else 'FAIL')+' - '+n)
menu = html[html.find('id="menu-screen"'):html.find('id="ai-setup-screen"')].lower()
for bad in ['online','private','stats','statistic','leaderboard','reward','donation','contact','patch notes']:
    if bad in menu: print('WARN - menu contains: '+bad)
