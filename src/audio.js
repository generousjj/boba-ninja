/**
 * Boba Ninja: Chunyang Slice - Audio System
 * 
 * Generates all game sounds using Web Audio API with oscillators and envelopes.
 * No external audio files required - everything is synthesized.
 */

export class AudioManager {
    constructor() {
        this.context = null;
        this.masterGain = null;
        this.muted = false;
        this.initialized = false;
    }

    /**
     * Initialize the audio context (must be called after user gesture)
     */
    init() {
        if (this.initialized) return;

        try {
            this.context = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.context.createGain();
            this.masterGain.gain.value = 0.5;
            this.masterGain.connect(this.context.destination);
            this.initialized = true;
        } catch (e) {
            console.warn('Audio not supported:', e);
        }
    }

    /**
     * Toggle mute state
     */
    toggleMute() {
        this.muted = !this.muted;
        if (this.masterGain) {
            this.masterGain.gain.value = this.muted ? 0 : 0.5;
        }
        return this.muted;
    }

    /**
     * Resume audio context if suspended
     */
    resume() {
        if (this.context && this.context.state === 'suspended') {
            this.context.resume();
        }
    }

    /**
     * Create a simple envelope for sound shaping
     */
    createEnvelope(param, attack, decay, sustain, release, peak = 1) {
        const now = this.context.currentTime;
        param.cancelScheduledValues(now);
        param.setValueAtTime(0, now);
        param.linearRampToValueAtTime(peak, now + attack);
        param.linearRampToValueAtTime(sustain * peak, now + attack + decay);
        param.linearRampToValueAtTime(0, now + attack + decay + release);
    }

    /**
     * Slice swoosh sound - satisfying swipe feedback
     */
    playSlice() {
        if (!this.initialized || this.muted) return;

        const now = this.context.currentTime;

        // White noise burst for swoosh
        const bufferSize = this.context.sampleRate * 0.15;
        const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            // Decreasing amplitude noise
            const decay = 1 - (i / bufferSize);
            data[i] = (Math.random() * 2 - 1) * decay * decay;
        }

        const noise = this.context.createBufferSource();
        noise.buffer = buffer;

        // High-pass filter for sharper sound
        const filter = this.context.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 2000;
        filter.Q.value = 0.5;

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        noise.start(now);
        noise.stop(now + 0.15);
    }

    /**
     * Pop collect sound - satisfying hit feedback
     */
    playPop(pitch = 1) {
        if (!this.initialized || this.muted) return;

        const now = this.context.currentTime;

        // Main pop oscillator
        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600 * pitch, now);
        osc.frequency.exponentialRampToValueAtTime(150 * pitch, now + 0.1);

        // Harmonic for richness
        const osc2 = this.context.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(800 * pitch, now);
        osc2.frequency.exponentialRampToValueAtTime(200 * pitch, now + 0.08);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        const gain2 = this.context.createGain();
        gain2.gain.setValueAtTime(0.1, now);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

        osc.connect(gain);
        osc2.connect(gain2);
        gain.connect(this.masterGain);
        gain2.connect(this.masterGain);

        osc.start(now);
        osc2.start(now);
        osc.stop(now + 0.15);
        osc2.stop(now + 0.1);
    }

    /**
     * Combo sound - escalating pitch for combos
     */
    playCombo(comboLevel) {
        if (!this.initialized || this.muted) return;

        const pitch = 1 + (Math.min(comboLevel, 10) * 0.1);
        this.playPop(pitch);

        // Add sparkle for high combos
        if (comboLevel >= 3) {
            const now = this.context.currentTime;

            const osc = this.context.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1200 * pitch, now);
            osc.frequency.exponentialRampToValueAtTime(2000 * pitch, now + 0.05);
            osc.frequency.exponentialRampToValueAtTime(1800 * pitch, now + 0.1);

            const gain = this.context.createGain();
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

            osc.connect(gain);
            gain.connect(this.masterGain);

            osc.start(now);
            osc.stop(now + 0.12);
        }
    }

    /**
     * Hazard thud sound - hitting a dangerous object
     */
    playHazard() {
        if (!this.initialized || this.muted) return;

        const now = this.context.currentTime;

        // Low thud
        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.2);

        // Distorted layer
        const osc2 = this.context.createOscillator();
        osc2.type = 'sawtooth';
        osc2.frequency.setValueAtTime(80, now);
        osc2.frequency.exponentialRampToValueAtTime(30, now + 0.3);

        const distortion = this.context.createWaveShaper();
        distortion.curve = this.makeDistortionCurve(50);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        const gain2 = this.context.createGain();
        gain2.gain.setValueAtTime(0.1, now);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc.connect(gain);
        osc2.connect(distortion);
        distortion.connect(gain2);
        gain.connect(this.masterGain);
        gain2.connect(this.masterGain);

        osc.start(now);
        osc2.start(now);
        osc.stop(now + 0.3);
        osc2.stop(now + 0.35);
    }

    /**
     * Miss sound - topping fell without being sliced
     */
    playMiss() {
        if (!this.initialized || this.muted) return;

        const now = this.context.currentTime;

        // Descending tone
        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.25);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.25);
    }

    /**
     * Win jingle - celebratory sound
     */
    playWin() {
        if (!this.initialized || this.muted) return;

        const now = this.context.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6

        notes.forEach((freq, i) => {
            const osc = this.context.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;

            const osc2 = this.context.createOscillator();
            osc2.type = 'triangle';
            osc2.frequency.value = freq * 2;

            const gain = this.context.createGain();
            const startTime = now + (i * 0.12);
            gain.gain.setValueAtTime(0, startTime);
            gain.gain.linearRampToValueAtTime(0.15, startTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);

            const gain2 = this.context.createGain();
            gain2.gain.setValueAtTime(0, startTime);
            gain2.gain.linearRampToValueAtTime(0.05, startTime + 0.02);
            gain2.gain.exponentialRampToValueAtTime(0.001, startTime + 0.3);

            osc.connect(gain);
            osc2.connect(gain2);
            gain.connect(this.masterGain);
            gain2.connect(this.masterGain);

            osc.start(startTime);
            osc2.start(startTime);
            osc.stop(startTime + 0.4);
            osc2.stop(startTime + 0.3);
        });
    }

    /**
     * Game over sound - sad descending notes
     */
    playGameOver() {
        if (!this.initialized || this.muted) return;

        const now = this.context.currentTime;
        const notes = [392, 349.23, 293.66]; // G4, F4, D4

        notes.forEach((freq, i) => {
            const osc = this.context.createOscillator();
            osc.type = 'triangle';
            osc.frequency.value = freq;

            const gain = this.context.createGain();
            const startTime = now + (i * 0.25);
            gain.gain.setValueAtTime(0, startTime);
            gain.gain.linearRampToValueAtTime(0.2, startTime + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.5);

            osc.connect(gain);
            gain.connect(this.masterGain);

            osc.start(startTime);
            osc.stop(startTime + 0.5);
        });
    }

    /**
     * Button click sound
     */
    playClick() {
        if (!this.initialized || this.muted) return;

        const now = this.context.currentTime;

        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.05);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.05);
    }

    /**
     * Golden cup appearance
     */
    playGoldenCup() {
        if (!this.initialized || this.muted) return;

        const now = this.context.currentTime;

        // Shimmering effect
        for (let i = 0; i < 5; i++) {
            const osc = this.context.createOscillator();
            osc.type = 'sine';
            const baseFreq = 1000 + (i * 200);
            osc.frequency.setValueAtTime(baseFreq, now + i * 0.08);

            const gain = this.context.createGain();
            gain.gain.setValueAtTime(0, now + i * 0.08);
            gain.gain.linearRampToValueAtTime(0.1, now + i * 0.08 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.2);

            osc.connect(gain);
            gain.connect(this.masterGain);

            osc.start(now + i * 0.08);
            osc.stop(now + i * 0.08 + 0.2);
        }
    }

    /**
     * Create distortion curve
     */
    makeDistortionCurve(amount) {
        const samples = 44100;
        const curve = new Float32Array(samples);
        const deg = Math.PI / 180;

        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / samples - 1;
            curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
        }

        return curve;
    }
}

// Export singleton instance
export const audio = new AudioManager();
