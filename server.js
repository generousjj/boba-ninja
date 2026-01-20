/**
 * Boba Ninja: Chunyang Slice - Server
 * 
 * Express server that:
 * 1. Serves the built frontend (production mode)
 * 2. Issues signed completion tokens on game win
 * 3. Provides staff redemption verification endpoint
 */

import express from 'express';
import { createHmac, randomBytes } from 'crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const TOKEN_SECRET = process.env.TOKEN_SECRET || 'default-secret-change-me';
const TOKEN_EXPIRY_MINUTES = parseInt(process.env.TOKEN_EXPIRY_MINUTES || '30');

// Paths
const DATA_DIR = join(__dirname, 'data');
const REDEEMED_FILE = join(DATA_DIR, 'redeemed.json');
const DIST_DIR = join(__dirname, 'dist');

// Ensure data directory exists
if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
}

// Initialize redeemed.json if it doesn't exist
if (!existsSync(REDEEMED_FILE)) {
    writeFileSync(REDEEMED_FILE, JSON.stringify({ redeemed: [] }, null, 2));
}

// Middleware
app.use(express.json());

/**
 * Token Signing System
 * 
 * Creates an HMAC-SHA256 signature for game completion tokens.
 * The token contains: runId, issuedAt, expiresAt, score
 * 
 * Token format: base64(JSON payload).base64(signature)
 */

function createToken(payload) {
    const payloadStr = JSON.stringify(payload);
    const payloadB64 = Buffer.from(payloadStr).toString('base64url');

    const hmac = createHmac('sha256', TOKEN_SECRET);
    hmac.update(payloadB64);
    const signature = hmac.digest('base64url');

    return `${payloadB64}.${signature}`;
}

function verifyToken(token) {
    try {
        const [payloadB64, signature] = token.split('.');
        if (!payloadB64 || !signature) {
            return { valid: false, error: 'Invalid token format' };
        }

        // Verify signature
        const hmac = createHmac('sha256', TOKEN_SECRET);
        hmac.update(payloadB64);
        const expectedSignature = hmac.digest('base64url');

        if (signature !== expectedSignature) {
            return { valid: false, error: 'Invalid signature' };
        }

        // Decode payload
        const payloadStr = Buffer.from(payloadB64, 'base64url').toString('utf8');
        const payload = JSON.parse(payloadStr);

        // Check expiration
        if (Date.now() > payload.expiresAt) {
            return { valid: false, error: 'Token expired', payload };
        }

        return { valid: true, payload };
    } catch (e) {
        return { valid: false, error: 'Token parsing failed' };
    }
}

function getRedeemedTokens() {
    try {
        const data = readFileSync(REDEEMED_FILE, 'utf8');
        return JSON.parse(data);
    } catch (e) {
        return { redeemed: [] };
    }
}

function saveRedeemedToken(tokenInfo) {
    const data = getRedeemedTokens();
    data.redeemed.push(tokenInfo);
    writeFileSync(REDEEMED_FILE, JSON.stringify(data, null, 2));
}

function isTokenRedeemed(runId) {
    const data = getRedeemedTokens();
    return data.redeemed.some(t => t.runId === runId);
}

// API Routes

/**
 * POST /api/complete
 * 
 * Called by the game client when player wins.
 * Issues a signed token that can be redeemed for a prize.
 * 
 * Request body:
 * - score: number
 * - accuracy: number
 * - durationMs: number
 * - runId: string (UUID)
 * - clientTime: number
 * 
 * Response:
 * - token: string (signed JWT-like token)
 * - expiresAt: number (timestamp)
 */
app.post('/api/complete', (req, res) => {
    const { score, accuracy, durationMs, runId, clientTime } = req.body;

    // Basic validation
    if (!runId || typeof score !== 'number') {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    // Sanity checks for cheating prevention
    if (score < 0 || score > 100000) {
        return res.status(400).json({ error: 'Invalid score' });
    }

    if (durationMs < 30000 || durationMs > 600000) {
        return res.status(400).json({ error: 'Invalid duration' });
    }

    const now = Date.now();
    const expiresAt = now + (TOKEN_EXPIRY_MINUTES * 60 * 1000);

    const payload = {
        runId,
        score,
        accuracy: Math.round(accuracy * 100) / 100,
        durationMs,
        issuedAt: now,
        expiresAt
    };

    const token = createToken(payload);

    console.log(`[TOKEN ISSUED] RunId: ${runId}, Score: ${score}, Expires: ${new Date(expiresAt).toISOString()}`);

    res.json({
        success: true,
        token,
        expiresAt,
        expiresIn: TOKEN_EXPIRY_MINUTES * 60
    });
});

/**
 * POST /api/verify
 * 
 * Staff endpoint to verify a token without redeeming.
 */
app.post('/api/verify', (req, res) => {
    const { token } = req.body;

    if (!token) {
        return res.status(400).json({ error: 'Token required' });
    }

    const result = verifyToken(token);

    if (!result.valid) {
        return res.json({ valid: false, error: result.error });
    }

    const alreadyRedeemed = isTokenRedeemed(result.payload.runId);

    res.json({
        valid: true,
        redeemed: alreadyRedeemed,
        payload: result.payload,
        timeRemaining: result.payload.expiresAt - Date.now()
    });
});

/**
 * POST /api/redeem
 * 
 * Staff endpoint to redeem a token (marks it as used).
 */
app.post('/api/redeem', (req, res) => {
    const { token } = req.body;

    if (!token) {
        return res.status(400).json({ error: 'Token required' });
    }

    const result = verifyToken(token);

    if (!result.valid) {
        return res.json({ success: false, error: result.error });
    }

    if (isTokenRedeemed(result.payload.runId)) {
        return res.json({ success: false, error: 'Token already redeemed' });
    }

    // Mark as redeemed
    saveRedeemedToken({
        runId: result.payload.runId,
        score: result.payload.score,
        redeemedAt: Date.now()
    });

    console.log(`[TOKEN REDEEMED] RunId: ${result.payload.runId}, Score: ${result.payload.score}`);

    res.json({
        success: true,
        message: 'Token redeemed successfully!',
        payload: result.payload
    });
});

/**
 * GET /api/stats
 * 
 * Returns redemption statistics (for staff dashboard).
 */
app.get('/api/stats', (req, res) => {
    const data = getRedeemedTokens();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayRedemptions = data.redeemed.filter(t => t.redeemedAt >= today.getTime());

    res.json({
        totalRedeemed: data.redeemed.length,
        todayRedeemed: todayRedemptions.length,
        recentRedemptions: data.redeemed.slice(-10).reverse()
    });
});

// Serve static files from dist (production build)
app.use(express.static(DIST_DIR));

// SPA fallback for game routes
app.get('/', (req, res) => {
    res.sendFile(join(DIST_DIR, 'index.html'));
});

app.get('/redeem', (req, res) => {
    res.sendFile(join(DIST_DIR, 'redeem.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║     🧋 BOBA NINJA: CHUNYANG SLICE 🥷                      ║
║                                                           ║
║     Server running at http://localhost:${PORT}              ║
║                                                           ║
║     Game:      http://localhost:${PORT}/                    ║
║     Redeem:    http://localhost:${PORT}/redeem              ║
║                                                           ║
║     Token expires in ${TOKEN_EXPIRY_MINUTES} minutes                        ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `);
});
