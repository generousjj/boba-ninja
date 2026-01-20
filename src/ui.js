/**
 * Boba Ninja: Chunyang Slice - UI Manager
 * 
 * Handles all UI screens, HUD updates, and user interface interactions.
 */

import { audio } from './audio.js';

export class UIManager {
    constructor() {
        // Screens
        this.titleScreen = document.getElementById('title-screen');
        this.howToScreen = document.getElementById('how-to-screen');
        this.pauseScreen = document.getElementById('pause-screen');
        this.gameoverScreen = document.getElementById('gameover-screen');
        this.winScreen = document.getElementById('win-screen');

        // HUD elements
        this.hud = document.getElementById('hud');
        this.scoreValue = document.getElementById('score-value');
        this.comboDisplay = document.getElementById('combo-display');
        this.comboValue = document.getElementById('combo-value');
        this.cupMeterFill = document.getElementById('cup-meter-fill');
        this.lifeOrbs = [
            document.getElementById('life-1'),
            document.getElementById('life-2'),
            document.getElementById('life-3')
        ];

        // Buttons
        this.startBtn = document.getElementById('start-btn');
        this.howToBtn = document.getElementById('how-to-btn');
        this.howToBackBtn = document.getElementById('how-to-back-btn');
        this.pauseBtn = document.getElementById('pause-btn');
        this.muteBtn = document.getElementById('mute-btn');
        this.resumeBtn = document.getElementById('resume-btn');
        this.restartBtn = document.getElementById('restart-btn');
        this.quitBtn = document.getElementById('quit-btn');
        this.retryBtn = document.getElementById('retry-btn');
        this.gameoverQuitBtn = document.getElementById('gameover-quit-btn');
        this.playAgainBtn = document.getElementById('play-again-btn');
        this.winQuitBtn = document.getElementById('win-quit-btn');

        // Effects
        this.screenFlash = document.getElementById('screen-flash');
        this.blurOverlay = document.getElementById('blur-overlay');

        // Win screen elements
        this.tokenDisplay = document.getElementById('token-display');
        this.tokenCountdown = document.getElementById('token-countdown');

        // Stats elements (game over)
        this.finalScore = document.getElementById('final-score');
        this.finalCombo = document.getElementById('final-combo');
        this.finalAccuracy = document.getElementById('final-accuracy');
        this.finalTime = document.getElementById('final-time');

        // Stats elements (win)
        this.winScore = document.getElementById('win-score');
        this.winCombo = document.getElementById('win-combo');
        this.winAccuracy = document.getElementById('win-accuracy');
        this.winTime = document.getElementById('win-time');

        // Token countdown timer
        this.countdownInterval = null;

        // Callbacks
        this.onStart = null;
        this.onPause = null;
        this.onResume = null;
        this.onRestart = null;
        this.onQuit = null;
        this.onMuteToggle = null;

        this.setupEventListeners();
    }

    setupEventListeners() {
        // Title screen
        this.startBtn.addEventListener('click', () => {
            audio.init();
            audio.playClick();
            this.hideScreen(this.titleScreen);
            this.showHUD();
            if (this.onStart) this.onStart();
        });

        this.howToBtn.addEventListener('click', () => {
            audio.init();
            audio.playClick();
            this.hideScreen(this.titleScreen);
            this.showScreen(this.howToScreen);
        });

        this.howToBackBtn.addEventListener('click', () => {
            audio.playClick();
            this.hideScreen(this.howToScreen);
            this.showScreen(this.titleScreen);
        });

        // Pause screen
        this.pauseBtn.addEventListener('click', () => {
            audio.playClick();
            if (this.onPause) this.onPause();
        });

        this.resumeBtn.addEventListener('click', () => {
            audio.playClick();
            if (this.onResume) this.onResume();
        });

        this.restartBtn.addEventListener('click', () => {
            audio.playClick();
            this.hideScreen(this.pauseScreen);
            if (this.onRestart) this.onRestart();
        });

        this.quitBtn.addEventListener('click', () => {
            audio.playClick();
            this.hideScreen(this.pauseScreen);
            this.hideHUD();
            this.showScreen(this.titleScreen);
            if (this.onQuit) this.onQuit();
        });

        // Game over screen
        this.retryBtn.addEventListener('click', () => {
            audio.playClick();
            this.hideScreen(this.gameoverScreen);
            if (this.onRestart) this.onRestart();
        });

        this.gameoverQuitBtn.addEventListener('click', () => {
            audio.playClick();
            this.hideScreen(this.gameoverScreen);
            this.hideHUD();
            this.showScreen(this.titleScreen);
            if (this.onQuit) this.onQuit();
        });

        // Win screen
        this.playAgainBtn.addEventListener('click', () => {
            audio.playClick();
            this.hideScreen(this.winScreen);
            this.clearCountdown();
            if (this.onRestart) this.onRestart();
        });

        this.winQuitBtn.addEventListener('click', () => {
            audio.playClick();
            this.hideScreen(this.winScreen);
            this.clearCountdown();
            this.hideHUD();
            this.showScreen(this.titleScreen);
            if (this.onQuit) this.onQuit();
        });

        // Mute button
        this.muteBtn.addEventListener('click', () => {
            const muted = audio.toggleMute();
            this.muteBtn.textContent = muted ? '🔇' : '🔊';
            if (this.onMuteToggle) this.onMuteToggle(muted);
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key.toLowerCase() === 'p') {
                if (!this.pauseScreen.classList.contains('hidden')) {
                    // Already paused, resume
                    audio.playClick();
                    if (this.onResume) this.onResume();
                } else if (!this.hud.classList.contains('hidden')) {
                    // In game, pause
                    audio.playClick();
                    if (this.onPause) this.onPause();
                }
            }

            if (e.key.toLowerCase() === 'r') {
                if (!this.hud.classList.contains('hidden') ||
                    !this.pauseScreen.classList.contains('hidden') ||
                    !this.gameoverScreen.classList.contains('hidden')) {
                    audio.playClick();
                    this.hideScreen(this.pauseScreen);
                    this.hideScreen(this.gameoverScreen);
                    if (this.onRestart) this.onRestart();
                }
            }
        });
    }

    showScreen(screen) {
        screen.classList.remove('hidden');
    }

    hideScreen(screen) {
        screen.classList.add('hidden');
    }

    showHUD() {
        this.hud.classList.remove('hidden');
    }

    hideHUD() {
        this.hud.classList.add('hidden');
    }

    /**
     * Update score display with animation
     */
    updateScore(score) {
        this.scoreValue.textContent = score.toLocaleString();
    }

    /**
     * Update combo display
     */
    updateCombo(combo) {
        if (combo > 1) {
            this.comboValue.textContent = `x${combo}`;
            this.comboDisplay.classList.add('active');

            if (combo >= 5) {
                this.comboDisplay.classList.add('mega');
            } else {
                this.comboDisplay.classList.remove('mega');
            }
        } else {
            this.comboDisplay.classList.remove('active', 'mega');
        }
    }

    /**
     * Update cup meter fill (0-100)
     */
    updateCupMeter(percent) {
        this.cupMeterFill.style.height = `${Math.min(100, percent)}%`;
    }

    /**
     * Update lives display
     */
    updateLives(lives) {
        this.lifeOrbs.forEach((orb, i) => {
            if (i < lives) {
                orb.classList.add('active');
                orb.classList.remove('lost');
            } else {
                if (orb.classList.contains('active')) {
                    // Just lost this life
                    orb.classList.add('lost');
                }
                orb.classList.remove('active');
            }
        });
    }

    /**
     * Reset lives display
     */
    resetLives() {
        this.lifeOrbs.forEach(orb => {
            orb.classList.add('active');
            orb.classList.remove('lost');
        });
    }

    /**
     * Show pause screen
     */
    showPause() {
        this.showScreen(this.pauseScreen);
    }

    /**
     * Hide pause screen
     */
    hidePause() {
        this.hideScreen(this.pauseScreen);
    }

    /**
     * Show game over screen with stats
     */
    showGameOver(stats) {
        this.finalScore.textContent = stats.score.toLocaleString();
        this.finalCombo.textContent = `x${stats.bestCombo}`;
        this.finalAccuracy.textContent = `${Math.round(stats.accuracy)}%`;
        this.finalTime.textContent = this.formatTime(stats.duration);

        this.showScreen(this.gameoverScreen);
    }

    /**
     * Show win screen with token
     */
    async showWin(stats, tokenPromise) {
        this.winScore.textContent = stats.score.toLocaleString();
        this.winCombo.textContent = `x${stats.bestCombo}`;
        this.winAccuracy.textContent = `${Math.round(stats.accuracy)}%`;
        this.winTime.textContent = this.formatTime(stats.duration);

        // Show loading state
        this.tokenDisplay.innerHTML = '<span class="token-loading">Generating token...</span>';

        this.showScreen(this.winScreen);

        try {
            const tokenData = await tokenPromise;

            if (tokenData.success) {
                this.tokenDisplay.textContent = tokenData.token;
                this.startCountdown(tokenData.expiresIn);
            } else {
                this.tokenDisplay.innerHTML = '<span style="color: var(--danger);">Error generating token</span>';
            }
        } catch (e) {
            this.tokenDisplay.innerHTML = '<span style="color: var(--danger);">Network error</span>';
        }
    }

    /**
     * Start countdown timer
     */
    startCountdown(seconds) {
        this.clearCountdown();

        let remaining = seconds;

        const updateDisplay = () => {
            const mins = Math.floor(remaining / 60);
            const secs = remaining % 60;
            this.tokenCountdown.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;

            if (remaining <= 60) {
                this.tokenCountdown.style.color = 'var(--danger)';
            }
        };

        updateDisplay();

        this.countdownInterval = setInterval(() => {
            remaining--;

            if (remaining <= 0) {
                this.clearCountdown();
                this.tokenCountdown.textContent = 'EXPIRED';
                this.tokenCountdown.style.color = 'var(--danger)';
            } else {
                updateDisplay();
            }
        }, 1000);
    }

    /**
     * Clear countdown timer
     */
    clearCountdown() {
        if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
            this.countdownInterval = null;
        }
        this.tokenCountdown.style.color = '';
    }

    /**
     * Flash screen effect (for damage)
     */
    flashScreen(type = 'danger') {
        this.screenFlash.className = 'screen-flash ' + type;

        // Force reflow
        void this.screenFlash.offsetWidth;

        setTimeout(() => {
            this.screenFlash.className = 'screen-flash';
        }, 300);
    }

    /**
     * Blur effect (for sour concentrate hazard)
     */
    showBlur(duration = 2000) {
        this.blurOverlay.classList.add('active');

        setTimeout(() => {
            this.blurOverlay.classList.remove('active');
        }, duration);
    }

    /**
     * Format time as M:SS
     */
    formatTime(ms) {
        const totalSeconds = Math.floor(ms / 1000);
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    /**
     * Reset all HUD elements
     */
    resetHUD() {
        this.updateScore(0);
        this.updateCombo(0);
        this.updateCupMeter(0);
        this.resetLives();
        this.hideScreen(this.pauseScreen);
        this.hideScreen(this.gameoverScreen);
        this.hideScreen(this.winScreen);
    }
}

export const ui = new UIManager();
