/**
 * Boba Ninja: Chunyang Slice - Staff Redemption Page
 * 
 * Simple UI for staff to verify and redeem prize tokens.
 */

document.addEventListener('DOMContentLoaded', () => {
    const tokenInput = document.getElementById('token-input');
    const verifyBtn = document.getElementById('verify-btn');
    const redeemBtn = document.getElementById('redeem-btn');
    const resultSection = document.getElementById('result-section');
    const totalRedeemed = document.getElementById('total-redeemed');
    const todayRedeemed = document.getElementById('today-redeemed');
    const recentList = document.getElementById('recent-list');

    // Load initial stats
    loadStats();

    // Verify button
    verifyBtn.addEventListener('click', async () => {
        const token = tokenInput.value.trim();
        if (!token) {
            showResult('error', '⚠️ Error', 'Please enter a token to verify.');
            return;
        }

        try {
            const response = await fetch('/api/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token })
            });

            const data = await response.json();

            if (data.valid) {
                if (data.redeemed) {
                    showResult('warning', '⚠️ Already Redeemed', `
            <p>This token has already been used.</p>
            <p><strong>Score:</strong> ${data.payload.score.toLocaleString()}</p>
            <p><strong>Run ID:</strong> ${data.payload.runId.slice(0, 8)}...</p>
          `);
                } else {
                    const minutes = Math.floor(data.timeRemaining / 60000);
                    const seconds = Math.floor((data.timeRemaining % 60000) / 1000);

                    showResult('success', '✅ Valid Token', `
            <p>This token is valid and ready to redeem!</p>
            <p><strong>Score:</strong> ${data.payload.score.toLocaleString()}</p>
            <p><strong>Accuracy:</strong> ${data.payload.accuracy}%</p>
            <p><strong>Duration:</strong> ${formatDuration(data.payload.durationMs)}</p>
            <p><strong>Expires in:</strong> ${minutes}m ${seconds}s</p>
          `);
                }
            } else {
                showResult('error', '❌ Invalid Token', `<p>${data.error}</p>`);
            }
        } catch (e) {
            showResult('error', '❌ Error', `<p>Failed to verify: ${e.message}</p>`);
        }
    });

    // Redeem button
    redeemBtn.addEventListener('click', async () => {
        const token = tokenInput.value.trim();
        if (!token) {
            showResult('error', '⚠️ Error', 'Please enter a token to redeem.');
            return;
        }

        try {
            const response = await fetch('/api/redeem', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token })
            });

            const data = await response.json();

            if (data.success) {
                showResult('success', '🎉 Redeemed!', `
          <p>Token has been successfully redeemed!</p>
          <p><strong>Score:</strong> ${data.payload.score.toLocaleString()}</p>
          <p>Give the customer their prize! 🧋</p>
        `);

                // Clear input and refresh stats
                tokenInput.value = '';
                loadStats();
            } else {
                showResult('error', '❌ Cannot Redeem', `<p>${data.error}</p>`);
            }
        } catch (e) {
            showResult('error', '❌ Error', `<p>Failed to redeem: ${e.message}</p>`);
        }
    });

    /**
     * Show result card
     */
    function showResult(type, title, content) {
        resultSection.innerHTML = `
      <div class="result-card ${type}">
        <h3>${title}</h3>
        <div class="result-details">
          ${content}
        </div>
      </div>
    `;
    }

    /**
     * Load stats from server
     */
    async function loadStats() {
        try {
            const response = await fetch('/api/stats');
            const data = await response.json();

            totalRedeemed.textContent = data.totalRedeemed;
            todayRedeemed.textContent = data.todayRedeemed;

            if (data.recentRedemptions.length > 0) {
                recentList.innerHTML = data.recentRedemptions.map(item => `
          <div class="recent-item">
            <span>Score: ${item.score.toLocaleString()}</span>
            <span>${formatTime(item.redeemedAt)}</span>
          </div>
        `).join('');
            } else {
                recentList.innerHTML = '<p class="empty-state">No redemptions yet</p>';
            }
        } catch (e) {
            console.error('Failed to load stats:', e);
        }
    }

    /**
     * Format duration in ms to M:SS
     */
    function formatDuration(ms) {
        const totalSeconds = Math.floor(ms / 1000);
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    /**
     * Format timestamp to readable time
     */
    function formatTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    // Refresh stats every 30 seconds
    setInterval(loadStats, 30000);
});
