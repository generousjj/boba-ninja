/**
 * Boba Ninja: Chunyang Slice - Game Logic
 * 
 * Handles game state, spawning, physics, slicing detection,
 * scoring, and win/lose conditions.
 */

import * as THREE from 'three';
import { RenderManager, ObjectFactory, COLORS } from './render.js';
import { audio } from './audio.js';
import { ui } from './ui.js';

/**
 * Game configuration - tweak these values to adjust difficulty
 */
export const CONFIG = {
    // Lives
    maxLives: 3,

    // Scoring
    comboWindow: 600, // ms to maintain combo
    comboMultiplierCap: 10,
    cupMeterMax: 1500, // points needed to fill cup

    // Spawning
    spawnInterval: {
        initial: 1500, // ms between spawns at start
        min: 500, // ms minimum spawn interval
        decreasePerMinute: 100, // how much faster spawns get per minute
        initialDelay: 1000 // ms delay before first spawn
    },

    // Object counts per spawn
    objectsPerSpawn: {
        initial: 1,
        maxSingles: 1, // Until this time (seconds), spawn singles
        pairsAfter: 20, // After this time, can spawn pairs
        triplesAfter: 45, // After this time, can spawn triples
        rushChance: 0.1 // Chance of a "rush" spawn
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
    },
    rotationSpeed: 0.02,

    // Token
    tokenExpiryMinutes: 30
};

/**
 * Trail point for swipe tracking
 */
class TrailPoint {
    constructor(x, y, time) {
        this.x = x;
        this.y = y;
        this.time = time;
    }
}

/**
 * Main game class
 */
export class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.trailCanvas = document.getElementById('trail-canvas');
        this.trailCtx = this.trailCanvas.getContext('2d');

        // Setup trail canvas size
        this.resizeTrailCanvas();
        window.addEventListener('resize', () => this.resizeTrailCanvas());

        // Initialize rendering
        this.renderer = new RenderManager(this.canvas);
        this.factory = new ObjectFactory();

        // Game state
        this.state = 'menu'; // menu, playing, paused, gameover, win
        this.score = 0;
        this.lives = CONFIG.maxLives;
        this.combo = 0;
        this.bestCombo = 0;
        this.lastSliceTime = 0;
        this.cupMeter = 0;
        this.goldenCupSpawned = false;
        this.goldenCupSliced = false;

        // Stats
        this.startTime = 0;
        this.totalSliced = 0;
        this.totalMissed = 0;

        // Timing
        this.lastTime = 0;
        this.runTime = 0;
        this.spawnTimer = 0;
        this.runId = null;

        // Objects
        this.toppings = [];
        this.halves = [];

        // Input
        this.isPointerDown = false;
        this.trail = [];
        this.maxTrailPoints = 20;
        this.trailFadeTime = 150; // ms

        // Bind UI callbacks
        this.bindUICallbacks();
        this.setupInputHandlers();

        // Start render loop
        this.animate = this.animate.bind(this);
        requestAnimationFrame(this.animate);
    }

    resizeTrailCanvas() {
        this.trailCanvas.width = window.innerWidth;
        this.trailCanvas.height = window.innerHeight;
    }

    bindUICallbacks() {
        ui.onStart = () => this.startGame();
        ui.onPause = () => this.pauseGame();
        ui.onResume = () => this.resumeGame();
        ui.onRestart = () => this.startGame();
        ui.onQuit = () => this.quitGame();
    }

    setupInputHandlers() {
        // Pointer events for both mouse and touch
        const addPoint = (x, y) => {
            const point = new TrailPoint(x, y, performance.now());
            this.trail.push(point);

            // Limit trail length
            while (this.trail.length > this.maxTrailPoints) {
                this.trail.shift();
            }
        };

        this.canvas.addEventListener('pointerdown', (e) => {
            if (this.state !== 'playing') return;

            this.isPointerDown = true;
            this.trail = [];
            addPoint(e.clientX, e.clientY);
            audio.resume();
        });

        this.canvas.addEventListener('pointermove', (e) => {
            if (!this.isPointerDown || this.state !== 'playing') return;

            addPoint(e.clientX, e.clientY);
            this.checkSliceCollisions();
        });

        this.canvas.addEventListener('pointerup', () => {
            this.isPointerDown = false;
        });

        this.canvas.addEventListener('pointerleave', () => {
            this.isPointerDown = false;
        });

        // Prevent context menu on long press
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    /**
     * Start a new game
     */
    startGame() {
        this.state = 'playing';
        this.score = 0;
        this.lives = CONFIG.maxLives;
        this.combo = 0;
        this.bestCombo = 0;
        this.lastSliceTime = 0;
        this.cupMeter = 0;
        this.goldenCupSpawned = false;
        this.goldenCupSliced = false;
        this.totalSliced = 0;
        this.totalMissed = 0;

        this.startTime = performance.now();
        this.runTime = 0;
        this.spawnTimer = 0;
        this.runId = crypto.randomUUID();

        // Clear existing objects
        this.toppings.forEach(t => this.renderer.remove(t));
        this.halves.forEach(h => this.renderer.remove(h));
        this.toppings = [];
        this.halves = [];
        this.renderer.clearParticles();

        // Reset UI
        ui.resetHUD();
        ui.showHUD();
    }

    /**
     * Pause the game
     */
    pauseGame() {
        if (this.state !== 'playing') return;
        this.state = 'paused';
        ui.showPause();
    }

    /**
     * Resume the game
     */
    resumeGame() {
        if (this.state !== 'paused') return;
        this.state = 'playing';
        ui.hidePause();
        this.lastTime = performance.now();
    }

    /**
     * Quit to menu
     */
    quitGame() {
        this.state = 'menu';

        // Clear objects
        this.toppings.forEach(t => this.renderer.remove(t));
        this.halves.forEach(h => this.renderer.remove(h));
        this.toppings = [];
        this.halves = [];
        this.renderer.clearParticles();
    }

    /**
     * End game (loss)
     */
    endGame() {
        this.state = 'gameover';
        audio.playGameOver();

        const duration = performance.now() - this.startTime;
        const accuracy = this.totalSliced + this.totalMissed > 0
            ? (this.totalSliced / (this.totalSliced + this.totalMissed)) * 100
            : 0;

        ui.showGameOver({
            score: this.score,
            bestCombo: this.bestCombo,
            accuracy: accuracy,
            duration: duration
        });
    }

    /**
     * Win the game
     */
    async winGame() {
        this.state = 'win';
        audio.playWin();

        const duration = performance.now() - this.startTime;
        const accuracy = this.totalSliced + this.totalMissed > 0
            ? (this.totalSliced / (this.totalSliced + this.totalMissed)) * 100
            : 0;

        const stats = {
            score: this.score,
            bestCombo: this.bestCombo,
            accuracy: accuracy,
            duration: duration
        };

        // Request token from server
        const tokenPromise = this.requestToken(stats, duration);

        ui.showWin(stats, tokenPromise);
    }

    /**
     * Request completion token from server
     */
    async requestToken(stats, duration) {
        try {
            const response = await fetch('/api/complete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    score: this.score,
                    accuracy: stats.accuracy,
                    durationMs: Math.round(duration),
                    runId: this.runId,
                    clientTime: Date.now()
                })
            });

            return await response.json();
        } catch (e) {
            console.error('Token request failed:', e);
            return { success: false, error: e.message };
        }
    }

    /**
     * Calculate current spawn interval based on run time
     */
    getSpawnInterval() {
        const minutesPlayed = this.runTime / 60000;
        const decrease = minutesPlayed * CONFIG.spawnInterval.decreasePerMinute;
        return Math.max(
            CONFIG.spawnInterval.min,
            CONFIG.spawnInterval.initial - decrease
        );
    }

    /**
     * Calculate current hazard chance
     */
    getHazardChance() {
        const minutesPlayed = this.runTime / 60000;
        const increase = minutesPlayed * CONFIG.hazardChance.increasePerMinute;
        return Math.min(
            CONFIG.hazardChance.max,
            CONFIG.hazardChance.initial + increase
        );
    }

    /**
     * Get number of objects to spawn
     */
    getSpawnCount() {
        const secondsPlayed = this.runTime / 1000;

        // Check for rush wave
        if (Math.random() < CONFIG.objectsPerSpawn.rushChance) {
            return Math.floor(Math.random() * 3) + 3; // 3-5 objects
        }

        if (secondsPlayed < CONFIG.objectsPerSpawn.pairsAfter) {
            return 1;
        } else if (secondsPlayed < CONFIG.objectsPerSpawn.triplesAfter) {
            return Math.random() < 0.6 ? 1 : 2;
        } else {
            const rand = Math.random();
            if (rand < 0.4) return 1;
            if (rand < 0.8) return 2;
            return 3;
        }
    }

    /**
     * Spawn toppings and hazards
     */
    spawnObjects() {
        const count = this.getSpawnCount();
        const bounds = this.renderer.getWorldBounds();

        // If cup is full and golden cup not yet spawned
        if (this.cupMeter >= CONFIG.cupMeterMax && !this.goldenCupSpawned) {
            this.spawnGoldenCup();
            return;
        }

        for (let i = 0; i < count; i++) {
            let obj;

            // Check if this should be a hazard
            if (Math.random() < this.getHazardChance()) {
                obj = Math.random() < 0.6
                    ? this.factory.createBlenderBomb()
                    : this.factory.createSourConcentrate();
            } else {
                obj = this.factory.createRandomTopping();
            }

            // Position at bottom, random X
            const spawnWidth = (bounds.right - bounds.left) * 0.7;
            const x = (Math.random() - 0.5) * spawnWidth;

            obj.position.set(x, bounds.bottom - 1, 0);

            // Random velocity
            const vy = CONFIG.launchVelocity.yMin +
                Math.random() * (CONFIG.launchVelocity.yMax - CONFIG.launchVelocity.yMin);
            const vx = (Math.random() - 0.5) * CONFIG.launchVelocity.xRange;
            // Bias toward center
            const centerBias = -x * 0.01;

            obj.userData.velocity = new THREE.Vector3(vx + centerBias, vy, 0);
            obj.userData.rotationSpeed = new THREE.Vector3(
                (Math.random() - 0.5) * CONFIG.rotationSpeed,
                (Math.random() - 0.5) * CONFIG.rotationSpeed,
                (Math.random() - 0.5) * CONFIG.rotationSpeed
            );
            obj.userData.sliced = false;
            obj.userData.hasPassedPeak = false;

            this.renderer.add(obj);
            this.toppings.push(obj);
        }
    }

    /**
     * Spawn the golden cup for winning
     */
    spawnGoldenCup() {
        this.goldenCupSpawned = true;
        audio.playGoldenCup();

        const cup = this.factory.createGoldenCup();
        const bounds = this.renderer.getWorldBounds();

        cup.position.set(0, bounds.bottom - 1, 0);
        cup.userData.velocity = new THREE.Vector3(0, 0.35, 0);
        cup.userData.rotationSpeed = new THREE.Vector3(0, 0.03, 0);
        cup.userData.sliced = false;

        this.renderer.add(cup);
        this.toppings.push(cup);
    }

    /**
     * Update game physics
     */
    updatePhysics(deltaTime) {
        const bounds = this.renderer.getWorldBounds();

        // Update toppings
        for (let i = this.toppings.length - 1; i >= 0; i--) {
            const obj = this.toppings[i];

            // Apply gravity
            obj.userData.velocity.y += CONFIG.gravity;

            // Update position
            obj.position.add(obj.userData.velocity);

            // Update rotation
            obj.rotation.x += obj.userData.rotationSpeed.x;
            obj.rotation.y += obj.userData.rotationSpeed.y;
            obj.rotation.z += obj.userData.rotationSpeed.z;

            // Animate golden cup sparkles
            if (obj.userData.isGoldenCup) {
                obj.children.forEach(child => {
                    if (child.userData.sparkleOffset !== undefined) {
                        const t = performance.now() * 0.003 + child.userData.sparkleOffset;
                        child.position.x = Math.cos(t) * 0.8;
                        child.position.y = Math.sin(t * 0.7) * 0.6;
                        child.scale.setScalar(0.5 + Math.sin(t * 2) * 0.3);
                    }
                });
            }

            // Animate hazard bubbles
            if (obj.userData.hazardType === 'sour') {
                obj.children.forEach(child => {
                    if (child.userData.bubbleOffset !== undefined) {
                        child.position.y += Math.sin(performance.now() * 0.005 + child.userData.bubbleOffset) * 0.002;
                    }
                });
            }

            // Track if object has passed its peak
            if (obj.userData.velocity.y < 0 && !obj.userData.hasPassedPeak) {
                obj.userData.hasPassedPeak = true;
            }

            // Check if fallen off screen
            if (obj.position.y < bounds.bottom - 2) {
                this.renderer.remove(obj);
                this.toppings.splice(i, 1);

                // Only count as miss if it was a sliceable topping and wasn't a hazard
                if (!obj.userData.sliced && !obj.userData.isHazard && obj.userData.hasPassedPeak) {
                    this.handleMiss(obj);
                }
            }
        }

        // Update split halves
        for (let i = this.halves.length - 1; i >= 0; i--) {
            const half = this.halves[i];

            half.userData.velocity.y += CONFIG.gravity;
            half.position.add(half.userData.velocity);
            half.rotation.x += half.userData.rotationSpeed.x;
            half.rotation.y += half.userData.rotationSpeed.y;
            half.rotation.z += half.userData.rotationSpeed.z;

            half.userData.life -= deltaTime * 0.001;

            // Fade out
            half.children.forEach(child => {
                if (child.material) {
                    child.material.opacity = Math.max(0, half.userData.life / 2);
                    child.material.transparent = true;
                }
            });

            if (half.position.y < bounds.bottom - 3 || half.userData.life <= 0) {
                this.renderer.remove(half);
                this.halves.splice(i, 1);
            }
        }

        // Update particles
        this.renderer.updateParticles(deltaTime * 0.001);
    }

    /**
     * Handle missing a topping
     */
    handleMiss(obj) {
        this.totalMissed++;
        this.lives--;
        this.combo = 0;

        audio.playMiss();
        ui.updateLives(this.lives);
        ui.updateCombo(this.combo);

        if (this.lives <= 0) {
            this.endGame();
        }
    }

    /**
     * Check for slice collisions with current trail
     * 
     * Slicing Detection Algorithm:
     * 1. Take the last 5 trail points
     * 2. Create line segments between consecutive points
     * 3. For each topping, project its 3D position to screen space
     * 4. Check if any trail segment intersects a circle around the topping
     * 5. The circle radius is scaled based on the topping's world-space radius
     */
    checkSliceCollisions() {
        if (this.trail.length < 2) return;

        const now = performance.now();
        const recentTrail = this.trail.filter(p => now - p.time < 100);

        if (recentTrail.length < 2) return;

        // Get last few segments
        const segments = [];
        for (let i = recentTrail.length - 1; i > 0 && segments.length < 5; i--) {
            segments.push({
                x1: recentTrail[i - 1].x,
                y1: recentTrail[i - 1].y,
                x2: recentTrail[i].x,
                y2: recentTrail[i].y
            });
        }

        // Calculate swipe direction from trail
        const swipeDir = new THREE.Vector3(
            recentTrail[recentTrail.length - 1].x - recentTrail[0].x,
            -(recentTrail[recentTrail.length - 1].y - recentTrail[0].y), // Flip Y
            0
        ).normalize();

        // Check each topping
        for (const topping of this.toppings) {
            if (topping.userData.sliced) continue;

            // Project topping position to screen
            const screenPos = this.renderer.worldToScreen(topping.position);
            const radius = topping.userData.radius * 50; // Scale to screen pixels

            // Check if any segment intersects the topping circle
            let hit = false;
            for (const seg of segments) {
                if (this.lineCircleIntersection(seg.x1, seg.y1, seg.x2, seg.y2, screenPos.x, screenPos.y, radius)) {
                    hit = true;
                    break;
                }
            }

            if (hit) {
                this.sliceObject(topping, swipeDir);
            }
        }
    }

    /**
     * Check if a line segment intersects a circle
     * 
     * Uses point-to-line-segment distance calculation.
     */
    lineCircleIntersection(x1, y1, x2, y2, cx, cy, r) {
        // Vector from line start to circle center
        const dx = x2 - x1;
        const dy = y2 - y1;
        const fx = x1 - cx;
        const fy = y1 - cy;

        const a = dx * dx + dy * dy;
        const b = 2 * (fx * dx + fy * dy);
        const c = fx * fx + fy * fy - r * r;

        if (a === 0) {
            // Line is a point
            return c <= 0;
        }

        let discriminant = b * b - 4 * a * c;

        if (discriminant < 0) {
            return false;
        }

        discriminant = Math.sqrt(discriminant);
        const t1 = (-b - discriminant) / (2 * a);
        const t2 = (-b + discriminant) / (2 * a);

        // Check if intersection is within segment (t between 0 and 1)
        return (t1 >= 0 && t1 <= 1) || (t2 >= 0 && t2 <= 1) || (t1 < 0 && t2 > 1);
    }

    /**
     * Slice an object
     */
    sliceObject(obj, sliceDirection) {
        obj.userData.sliced = true;

        // Play sounds
        audio.playSlice();

        if (obj.userData.isHazard) {
            this.handleHazardHit(obj);
        } else {
            this.handleToppingSlice(obj, sliceDirection);
        }
    }

    /**
     * Handle slicing a topping
     */
    handleToppingSlice(obj, sliceDirection) {
        const now = performance.now();

        // Update combo
        if (now - this.lastSliceTime < CONFIG.comboWindow) {
            this.combo = Math.min(this.combo + 1, CONFIG.comboMultiplierCap);
        } else {
            this.combo = 1;
        }
        this.lastSliceTime = now;

        if (this.combo > this.bestCombo) {
            this.bestCombo = this.combo;
        }

        // Calculate points
        const basePoints = obj.userData.points || 10;
        const points = basePoints * this.combo;
        this.score += points;
        this.totalSliced++;

        // Update cup meter
        this.cupMeter = Math.min(this.cupMeter + points, CONFIG.cupMeterMax + 100);

        // Play combo sound
        audio.playCombo(this.combo);

        // Update UI
        ui.updateScore(this.score);
        ui.updateCombo(this.combo);
        ui.updateCupMeter((this.cupMeter / CONFIG.cupMeterMax) * 100);

        // Check for golden cup win
        if (obj.userData.isGoldenCup) {
            this.goldenCupSliced = true;
            this.winGame();
            return;
        }

        // Create split halves
        const halves = this.factory.createSplitHalves(obj, sliceDirection);
        halves.forEach(half => {
            this.renderer.add(half);
            this.halves.push(half);
        });

        // Spawn particles
        this.renderer.spawnSliceParticles(
            obj.position,
            obj.userData.color,
            8 + this.combo * 2
        );

        // Remove original
        this.renderer.remove(obj);
        const idx = this.toppings.indexOf(obj);
        if (idx > -1) this.toppings.splice(idx, 1);
    }

    /**
     * Handle hitting a hazard
     */
    handleHazardHit(obj) {
        audio.playHazard();
        ui.flashScreen('danger');

        if (obj.userData.hazardType === 'blender') {
            // Blender costs a life and breaks combo
            this.lives--;
            this.combo = 0;
            ui.updateLives(this.lives);
            ui.updateCombo(this.combo);

            if (this.lives <= 0) {
                this.endGame();
            }
        } else if (obj.userData.hazardType === 'sour') {
            // Sour concentrate causes brief screen blur
            ui.showBlur(1500);
        }

        // Spawn particles
        this.renderer.spawnSliceParticles(
            obj.position,
            obj.userData.color,
            15
        );

        // Remove hazard
        this.renderer.remove(obj);
        const idx = this.toppings.indexOf(obj);
        if (idx > -1) this.toppings.splice(idx, 1);
    }

    /**
     * Draw the slice trail
     */
    drawTrail() {
        this.trailCtx.clearRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);

        if (this.trail.length < 2 || !this.isPointerDown) return;

        const now = performance.now();

        // Draw trail with gradient
        this.trailCtx.beginPath();
        this.trailCtx.lineCap = 'round';
        this.trailCtx.lineJoin = 'round';

        for (let i = 1; i < this.trail.length; i++) {
            const point = this.trail[i];
            const prevPoint = this.trail[i - 1];
            const age = now - point.time;

            if (age > this.trailFadeTime) continue;

            const alpha = 1 - (age / this.trailFadeTime);
            const width = 3 + (1 - age / this.trailFadeTime) * 8;

            // Gradient from caramel to white
            this.trailCtx.strokeStyle = `rgba(221, 161, 94, ${alpha})`;
            this.trailCtx.lineWidth = width;

            this.trailCtx.beginPath();
            this.trailCtx.moveTo(prevPoint.x, prevPoint.y);
            this.trailCtx.lineTo(point.x, point.y);
            this.trailCtx.stroke();

            // Inner glow
            this.trailCtx.strokeStyle = `rgba(255, 248, 240, ${alpha * 0.7})`;
            this.trailCtx.lineWidth = width * 0.4;
            this.trailCtx.beginPath();
            this.trailCtx.moveTo(prevPoint.x, prevPoint.y);
            this.trailCtx.lineTo(point.x, point.y);
            this.trailCtx.stroke();
        }
    }

    /**
     * Main animation loop
     */
    animate(time) {
        requestAnimationFrame(this.animate);

        const deltaTime = this.lastTime ? time - this.lastTime : 16;
        this.lastTime = time;

        // Update background animation (always)
        this.renderer.updateBackground(time * 0.001);

        if (this.state === 'playing') {
            this.runTime += deltaTime;

            // Spawning (with initial delay for player to prepare)
            this.spawnTimer += deltaTime;
            const spawnInterval = this.getSpawnInterval();
            const initialDelay = CONFIG.spawnInterval.initialDelay || 0;

            if (this.runTime > initialDelay && this.spawnTimer >= spawnInterval && !this.goldenCupSpawned) {
                this.spawnObjects();
                this.spawnTimer = 0;
            }

            // Physics
            this.updatePhysics(deltaTime);

            // Trail
            this.drawTrail();

            // Clean old trail points
            const now = performance.now();
            this.trail = this.trail.filter(p => now - p.time < this.trailFadeTime * 2);
        } else {
            // Clear trail when not playing
            this.trailCtx.clearRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
        }

        // Render
        this.renderer.render();
    }
}
