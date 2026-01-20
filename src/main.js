/**
 * Boba Ninja: Chunyang Slice - Main Entry Point
 * 
 * Initializes the game and connects all modules.
 */

import { Game } from './game.js';

// Wait for DOM to be ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('🧋 Boba Ninja: Chunyang Slice');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Chunyang Boba on Stanford Campus');
    console.log('');
    console.log('Controls:');
    console.log('  Swipe/Drag - Slice toppings');
    console.log('  P - Pause');
    console.log('  R - Restart');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    // Initialize the game
    const game = new Game();

    // Expose game instance for debugging (optional)
    window.bobaNinja = game;
});
