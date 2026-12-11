# Blockade

A neon-styled multiplayer board game (Blockade / Quoridor variant) built with plain HTML, CSS, and JavaScript. Play pass-and-play on one device, against bots, or online with friends using a 5-character room code.

## Features

- **Pass & Play** - 2 or 4 players sharing one device
- **AI Arena** - multiple difficulty tiers for 1v1 or 4-player matches
- **Online PvP** - random matchmaking via PeerJS cloud broker
- **Sandbox Hubs** - host or join private rooms with a 5-character code
- **Leaderboard** - local season rankings persisted in `localStorage`
- **Settings** - sound and haptics toggles, reset options
- **Responsive UI** - preloader, maintenance screen, victory screen, and how-to-play guide

## Tech Stack

- Static HTML5 / CSS3 / vanilla JavaScript (ES5-compatible style)
- [PeerJS](https://peerjs.com/) 1.5.2 (loaded from unpkg CDN) for peer-to-peer online play
- Web Audio API for sound effects, Vibration API for haptics
- No build step, no package manager, no bundler

## Getting Started

The site is fully static. Serve the repository root with any HTTP server:

```bash
cd /workspace
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

Alternatives:

```bash
npx serve .
```

```bash
php -S localhost:8000
```

Note: opening `index.html` directly via `file://` works for local modes, but online play should be served over HTTP(S).

## Deploying

### Vercel

The included `vercel.json` configures clean URLs, trailing-slash handling, security headers, and asset caching. Deploy with:

```bash
npx vercel
```

Since there is no build step, Vercel serves the files from the repository root as-is. No output directory is required.

### Any static host

Upload `index.html`, `script.js`, `style.css`, and `vercel.json` (optional) to GitHub Pages, Netlify, Cloudflare Pages, or any static file server.

## Project Structure

```text
.
├── index.html    # All screens and markup
├── script.js     # Game state, AI, networking, audio, storage
├── style.css     # Neon theme and responsive layout
├── vercel.json   # Static hosting headers and URL rules
└── README.md
```

## How to Play

1. Players take turns moving one tile orthogonally or placing a wall.
2. Walls block movement but must always leave every player a path to their goal.
3. First player to reach the opposite side wins.
4. A 2-player board is `8x8`; 4-player boards are `11x11`.

## Known Issues

- `index.html` references `image/qr.png`, which is not present in the repository, so that image renders as broken.
- Online modes depend on the public PeerJS broker; matches may fail on restrictive networks.

## License

No license file is included. Add one before distributing or publishing.
