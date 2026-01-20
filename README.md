# 🧋 Boba Ninja: Chunyang Slice

A Fruit Ninja-style slicing game with a boba theme, built for Chunyang Boba on Stanford's campus. Players slice boba toppings to fill their cup meter and win a prize token that can be redeemed for a real boba drink!

![Boba Ninja](https://img.shields.io/badge/Three.js-WebGL-blue) ![Node.js](https://img.shields.io/badge/Node.js-Express-green) ![Status](https://img.shields.io/badge/Status-Complete-brightgreen)

## 🎮 Features

- **Satisfying slicing mechanics** - Swipe to slice boba toppings with responsive hit detection
- **Boba-themed visuals** - Tapioca pearls, popping boba, fruit jellies, mochi, and more
- **Combo system** - Chain slices for score multipliers
- **Hazards** - Avoid blenders and sour concentrate!
- **Prize token system** - Win to receive a signed token redeemable for a real drink
- **Staff redemption portal** - Verify and mark tokens as used
- **Fully offline** - Works without internet after initial install

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ 
- npm

### Installation

```bash
# Clone or download the project
cd boba-ninja

# Install dependencies
npm install

# Build the frontend
npm run build

# Start the server
npm start
```

### URLs

- **Game**: http://localhost:3000
- **Staff Redemption**: http://localhost:3000/redeem

### Development Mode

For development with hot reload:

```bash
# Terminal 1: Start the backend
npm start

# Terminal 2: Start Vite dev server (with API proxy)
npm run dev
```

Then open http://localhost:5173 for the game with hot reload.

## 🎯 How to Play

### Controls

| Input | Action |
|-------|--------|
| Mouse/Trackpad Drag | Slice toppings |
| Touch Swipe | Slice toppings (mobile) |
| `P` | Pause game |
| `R` | Restart game |

### Objectives

1. **Slice toppings** - Swipe through boba toppings as they fly up
2. **Build combos** - Slice quickly to multiply your score
3. **Fill the cup meter** - Score enough points to fill it
4. **Slice the golden cup** - When the meter is full, slice the golden cup to win!

### Hazards

- 🔪 **Blender Bomb** - Costs 1 life and breaks your combo
- 🧪 **Sour Concentrate** - Briefly blurs the screen

### Lives

- You have **3 lives**
- Missing a topping (letting it fall) costs 1 life
- Hitting a blender costs 1 life
- Game over when all lives are lost

## 🎨 Toppings & Points

| Topping | Base Points | Description |
|---------|-------------|-------------|
| Tapioca Pearl | 10 | Classic black glossy pearl |
| Popping Boba | 15 | Translucent colored spheres |
| Fruit Jelly | 12 | Semi-translucent cubes |
| Lychee | 12 | Milky translucent cubes |
| Ice Cube | 8 | Frosted cubes |
| Mochi | 15 | Soft, matte balls |
| Golden Cup | 100 | Win objective! |

Points are multiplied by your current combo (up to x10).

## ⚙️ Configuration

### Game Settings (`src/game.js`)

Edit the `CONFIG` object to tweak gameplay:

```javascript
export const CONFIG = {
  // Lives
  maxLives: 3,
  
  // Scoring
  comboWindow: 600, // ms to maintain combo
  comboMultiplierCap: 10,
  cupMeterMax: 1500, // points needed to win
  
  // Spawning
  spawnInterval: {
    initial: 1200, // ms between spawns
    min: 400, // minimum interval
    decreasePerMinute: 150 // difficulty ramp
  },
  
  // Hazard frequency
  hazardChance: {
    initial: 0.05,
    max: 0.15,
    increasePerMinute: 0.02
  },
  
  // Physics
  gravity: -0.012,
  launchVelocity: {
    yMin: 0.25,
    yMax: 0.4,
    xRange: 0.1
  }
};
```

### Server Settings (`.env`)

```bash
# Server port
PORT=3000

# Token signing secret (CHANGE THIS IN PRODUCTION!)
TOKEN_SECRET=your-super-secret-key

# Token expiration in minutes
TOKEN_EXPIRY_MINUTES=30
```

## 🔐 Token System

### How It Works

1. Player wins the game by slicing the golden cup
2. Client sends game stats to `POST /api/complete`
3. Server creates a signed token with HMAC-SHA256
4. Player shows token to staff
5. Staff pastes token in redemption portal
6. Server verifies signature, expiration, and single-use

### Token Security

- Tokens are signed with HMAC-SHA256
- Secret key stored in `.env` (never exposed to client)
- Tokens expire after 30 minutes (configurable)
- Each token can only be redeemed once
- Redeemed tokens stored in `data/redeemed.json`

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/complete` | POST | Issue token on game win |
| `/api/verify` | POST | Verify token validity |
| `/api/redeem` | POST | Redeem and mark token used |
| `/api/stats` | GET | Get redemption statistics |

## 📁 Project Structure

```
boba-ninja/
├── server.js              # Express server
├── package.json
├── vite.config.js         # Vite build config
├── .env                   # Environment variables
├── .env.example           # Environment template
├── data/
│   └── redeemed.json      # Redeemed tokens store
├── src/
│   ├── index.html         # Game page
│   ├── redeem.html        # Staff redemption page
│   ├── style.css          # All styles
│   ├── main.js            # Entry point
│   ├── game.js            # Game logic & physics
│   ├── render.js          # Three.js rendering
│   ├── audio.js           # Web Audio synthesis
│   ├── ui.js              # UI management
│   └── redeem.js          # Redemption page script
└── dist/                  # Production build (generated)
```

## 🎵 Audio

All sounds are synthesized using Web Audio API - no external audio files needed!

- **Slice swoosh** - White noise burst with high-pass filter
- **Pop collect** - Sine oscillator with pitch sweep
- **Combo sparkle** - Multiple oscillators for high combos
- **Hazard thud** - Low frequency with distortion
- **Win jingle** - Ascending major chord arpeggio
- **Game over** - Descending minor notes

## 🛠️ Key Systems

### Slicing Detection

The slicing system uses screen-space collision detection:

1. Track pointer positions with timestamps
2. Project 3D object positions to screen coordinates
3. Check line-circle intersection between swipe segments and object bounds
4. Calculate slice direction from swipe vector

```javascript
// From game.js - lineCircleIntersection()
// Uses quadratic formula to find intersection points
// Returns true if intersection occurs within segment bounds
```

### Object Splitting

Instead of complex mesh boolean operations, we use a visual trick:

1. Hide the original object
2. Create two hemisphere/half-box meshes
3. Orient them along the slice direction
4. Apply physics impulses to separate them
5. Spawn particles along the cut

### Token Signing

```javascript
// From server.js
function createToken(payload) {
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const hmac = createHmac('sha256', TOKEN_SECRET);
  hmac.update(payloadB64);
  const signature = hmac.digest('base64url');
  return `${payloadB64}.${signature}`;
}
```

## 🔧 Troubleshooting

### "Module not found" errors

Make sure to run `npm install` and `npm run build` before `npm start`.

### Game runs slowly

- Check that hardware acceleration is enabled in your browser
- Try reducing `CONFIG.maxTrailPoints` in game.js
- Reduce particle count in `spawnSliceParticles()`

### Tokens not working

- Ensure `.env` file exists with `TOKEN_SECRET`
- Check that server is running (`npm start`)
- Verify `data/` directory is writable

### Black screen on load

- Open browser console for errors
- Ensure WebGL is supported and enabled
- Try refreshing or using a different browser

## 📝 License

MIT License - Feel free to modify for your own boba shop!

---

Made with 🧋 for Chunyang Boba on Stanford Campus
