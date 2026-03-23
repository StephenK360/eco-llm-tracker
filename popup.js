// ============================================
// ECO-LLM TRACKER v2.0 - POPUP SCRIPT (ENHANCED)
// ============================================

// --- Fun fact comparisons (mirrored from content.js) ---
const COMPARISONS = [
    { threshold: 0, emoji: '💧', text: 'Every drop counts!' },
    { threshold: 5, emoji: '🥤', text: 'About a sip of water' },
    { threshold: 15, emoji: '☕', text: 'Like a small espresso shot' },
    { threshold: 50, emoji: '🧊', text: 'A few ice cubes worth' },
    { threshold: 100, emoji: '🥛', text: 'Half a glass of water' },
    { threshold: 250, emoji: '🍶', text: 'A full glass of water' },
    { threshold: 500, emoji: '🍼', text: 'One water bottle!' },
    { threshold: 1000, emoji: '🚿', text: 'A quick shower sip' },
    { threshold: 2500, emoji: '🌱', text: 'Could water a small plant' },
    { threshold: 5000, emoji: '🌻', text: 'Enough to nurture a flower' },
    { threshold: 10000, emoji: '🌳', text: 'Helping a small tree!' },
];

const BOTTLE_CAPACITY = 500;

// --- DOM Elements ---
const sessionWaterEl = document.getElementById('session-water');
const sessionQueriesEl = document.getElementById('session-queries');
const lifetimeWaterEl = document.getElementById('lifetime-water');
const lifetimeQueriesEl = document.getElementById('lifetime-queries');
const avgPerQueryEl = document.getElementById('avg-per-query');
const chatgptWaterEl = document.getElementById('chatgpt-water');
const geminiWaterEl = document.getElementById('gemini-water');
const bottlesSectionEl = document.getElementById('bottles-section');
const funfactEl = document.getElementById('funfact-text');
const funfactIconEl = document.querySelector('.funfact-icon');
const exportJsonBtn = document.getElementById('exportJsonBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const resetSessionBtn = document.getElementById('resetSessionBtn');
const resetAllBtn = document.getElementById('resetAllBtn');
const settingsBtn = document.getElementById('settingsBtn');
const toastEl = document.getElementById('toast');
const chartCanvas = document.getElementById('usage-chart');

// --- Animated Counter ---
function animateCounter(element, targetValue, formatter, duration = 600) {
    const startValue = parseFloat(element.dataset.currentValue) || 0;
    const range = targetValue - startValue;
    if (Math.abs(range) < 0.01) {
        element.innerText = formatter(targetValue);
        element.dataset.currentValue = targetValue;
        return;
    }

    let startTime = null;
    function step(timestamp) {
        if (!startTime) startTime = timestamp;
        const progress = Math.min((timestamp - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = startValue + range * eased;
        element.innerText = formatter(current);
        if (progress < 1) {
            requestAnimationFrame(step);
        } else {
            element.dataset.currentValue = targetValue;
        }
    }
    requestAnimationFrame(step);
}

// --- Format Water ---
function formatWater(ml) {
    if (ml >= 1000) return `${(ml / 1000).toFixed(2)} L`;
    return `${ml.toFixed(2)} ml`;
}

function formatInt(n) {
    return Math.round(n).toLocaleString();
}

// --- Fun Fact ---
function updateFunFact(water) {
    let comparison = COMPARISONS[0];
    for (let i = COMPARISONS.length - 1; i >= 0; i--) {
        if (water >= COMPARISONS[i].threshold) {
            comparison = COMPARISONS[i];
            break;
        }
    }
    if (funfactEl) funfactEl.innerText = comparison.text;
    if (funfactIconEl) funfactIconEl.innerText = comparison.emoji;
}

// --- Bottles Visualization ---
function renderBottles(water) {
    if (!bottlesSectionEl) return;
    bottlesSectionEl.innerHTML = '';

    const bottlesCount = water / BOTTLE_CAPACITY;
    const fullBottles = Math.floor(bottlesCount);
    const remainder = bottlesCount - fullBottles;
    const maxDisplay = 12;
    const displayFull = Math.min(fullBottles, maxDisplay);

    for (let i = 0; i < displayFull; i++) {
        bottlesSectionEl.appendChild(createBottle(100));
    }

    if (fullBottles < maxDisplay) {
        let pct = remainder * 100;
        if (water > 0 && pct < 5) pct = 5;
        bottlesSectionEl.appendChild(createBottle(pct));
    }

    if (fullBottles > maxDisplay) {
        const overflow = document.createElement('span');
        overflow.className = 'popup-overflow';
        overflow.innerText = `+${fullBottles - maxDisplay} more`;
        bottlesSectionEl.appendChild(overflow);
    }
}

function createBottle(fillPercent) {
    const bottle = document.createElement('div');
    bottle.className = 'popup-bottle';
    if (fillPercent >= 100) bottle.classList.add('full');

    const fill = document.createElement('div');
    fill.className = 'popup-bottle-fill';
    fill.style.height = `${Math.min(fillPercent, 100)}%`;

    bottle.appendChild(fill);
    return bottle;
}

// --- Load Stats ---
function loadStats() {
    chrome.storage.local.get([
        'eco_session_water', 'eco_lifetime_water',
        'eco_session_queries', 'eco_lifetime_queries',
        'eco_chatgpt_lifetime_water', 'eco_chatgpt_lifetime_queries',
        'eco_gemini_lifetime_water', 'eco_gemini_lifetime_queries',
        'eco_settings'
    ], (result) => {
        if (chrome.runtime.lastError) {
            console.error('[Eco-LLM Popup] Storage error:', chrome.runtime.lastError);
            return;
        }

        const sessionWater = parseFloat(result.eco_session_water) || 0;
        const lifetimeWater = parseFloat(result.eco_lifetime_water) || 0;
        const sessionQueries = parseInt(result.eco_session_queries) || 0;
        const lifetimeQueries = parseInt(result.eco_lifetime_queries) || 0;
        const chatgptWater = parseFloat(result.eco_chatgpt_lifetime_water) || 0;
        const geminiWater = parseFloat(result.eco_gemini_lifetime_water) || 0;

        // Animate counters
        animateCounter(sessionWaterEl, sessionWater, formatWater);
        animateCounter(lifetimeWaterEl, lifetimeWater, formatWater);
        animateCounter(sessionQueriesEl, sessionQueries, formatInt);
        animateCounter(lifetimeQueriesEl, lifetimeQueries, formatInt);

        // Average per query
        const avg = lifetimeQueries > 0 ? lifetimeWater / lifetimeQueries : 0;
        animateCounter(avgPerQueryEl, avg, formatWater);

        // Platform breakdown
        chatgptWaterEl.innerText = formatWater(chatgptWater);
        geminiWaterEl.innerText = formatWater(geminiWater);

        // Bottles
        renderBottles(lifetimeWater);

        // Fun fact
        updateFunFact(lifetimeWater);
    });
}

// --- Load Chart Data ---
function loadChart() {
    chrome.storage.local.get(['eco_daily_usage'], (result) => {
        if (chrome.runtime.lastError) {
            console.error('[Eco-LLM Popup] Chart data error:', chrome.runtime.lastError);
            return;
        }

        const dailyUsage = result.eco_daily_usage || {};
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const chartData = [];

        // Get last 7 days
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const key = d.toISOString().split('T')[0];
            const usage = dailyUsage[key] || { water: 0, queries: 0 };
            chartData.push({
                label: days[d.getDay()],
                value: usage.water
            });
        }

        if (chartCanvas && typeof EcoChart !== 'undefined') {
            EcoChart.renderBarChart(chartCanvas, chartData);
        }
    });
}

// --- Toast Notification ---
function showToast(message) {
    toastEl.innerText = message;
    toastEl.classList.add('show');
    setTimeout(() => {
        toastEl.classList.remove('show');
    }, 2000);
}

// --- Reset Session ---
resetSessionBtn.addEventListener('click', () => {
    chrome.storage.local.set({
        eco_session_water: 0,
        eco_session_queries: 0,
        eco_chatgpt_session_water: 0,
        eco_chatgpt_session_queries: 0,
        eco_gemini_session_water: 0,
        eco_gemini_session_queries: 0
    }, () => {
        if (chrome.runtime.lastError) {
            showToast('Error resetting session');
            return;
        }
        sendToAllTabs({ action: 'RESET_SESSION' });
        loadStats();
        showToast('Session reset! ✓');
    });
});

// --- Reset All ---
resetAllBtn.addEventListener('click', () => {
    if (confirm('This will erase ALL your stats. Are you sure?')) {
        chrome.storage.local.set({
            eco_session_water: 0,
            eco_lifetime_water: 0,
            eco_session_queries: 0,
            eco_lifetime_queries: 0,
            eco_chatgpt_session_water: 0,
            eco_chatgpt_session_queries: 0,
            eco_chatgpt_lifetime_water: 0,
            eco_chatgpt_lifetime_queries: 0,
            eco_gemini_session_water: 0,
            eco_gemini_session_queries: 0,
            eco_gemini_lifetime_water: 0,
            eco_gemini_lifetime_queries: 0,
            eco_last_milestone: 0,
            eco_daily_usage: {}
        }, () => {
            if (chrome.runtime.lastError) {
                showToast('Error resetting data');
                return;
            }
            sendToAllTabs({ action: 'RESET_ALL' });
            loadStats();
            loadChart();
            showToast('All stats cleared! ✓');
        });
    }
});

// --- Export JSON ---
exportJsonBtn.addEventListener('click', () => {
    chrome.storage.local.get(null, (result) => {
        if (chrome.runtime.lastError) {
            showToast('Export error');
            return;
        }

        const data = {
            exportDate: new Date().toISOString(),
            version: '2.0',
            stats: {
                session: {
                    water_ml: parseFloat(result.eco_session_water) || 0,
                    queries: parseInt(result.eco_session_queries) || 0
                },
                lifetime: {
                    water_ml: parseFloat(result.eco_lifetime_water) || 0,
                    queries: parseInt(result.eco_lifetime_queries) || 0
                },
                platforms: {
                    chatgpt: {
                        lifetime_water_ml: parseFloat(result.eco_chatgpt_lifetime_water) || 0,
                        lifetime_queries: parseInt(result.eco_chatgpt_lifetime_queries) || 0
                    },
                    gemini: {
                        lifetime_water_ml: parseFloat(result.eco_gemini_lifetime_water) || 0,
                        lifetime_queries: parseInt(result.eco_gemini_lifetime_queries) || 0
                    }
                },
                daily_usage: result.eco_daily_usage || {}
            }
        };

        downloadFile(
            JSON.stringify(data, null, 2),
            `eco-llm-stats-${new Date().toISOString().split('T')[0]}.json`,
            'application/json'
        );
        showToast('JSON exported! ✓');
    });
});

// --- Export CSV ---
exportCsvBtn.addEventListener('click', () => {
    chrome.storage.local.get(null, (result) => {
        if (chrome.runtime.lastError) {
            showToast('Export error');
            return;
        }

        const dailyUsage = result.eco_daily_usage || {};
        let csv = 'Date,Water (ml),Queries\n';

        // Summary row
        csv += `Total (Session),${(parseFloat(result.eco_session_water) || 0).toFixed(2)},${parseInt(result.eco_session_queries) || 0}\n`;
        csv += `Total (Lifetime),${(parseFloat(result.eco_lifetime_water) || 0).toFixed(2)},${parseInt(result.eco_lifetime_queries) || 0}\n`;
        csv += `ChatGPT (Lifetime),${(parseFloat(result.eco_chatgpt_lifetime_water) || 0).toFixed(2)},${parseInt(result.eco_chatgpt_lifetime_queries) || 0}\n`;
        csv += `Gemini (Lifetime),${(parseFloat(result.eco_gemini_lifetime_water) || 0).toFixed(2)},${parseInt(result.eco_gemini_lifetime_queries) || 0}\n`;
        csv += '\nDaily Breakdown\n';
        csv += 'Date,Water (ml),Queries\n';

        // Daily rows
        Object.keys(dailyUsage).sort().forEach((date) => {
            const d = dailyUsage[date];
            csv += `${date},${d.water.toFixed(2)},${d.queries}\n`;
        });

        downloadFile(
            csv,
            `eco-llm-stats-${new Date().toISOString().split('T')[0]}.csv`,
            'text/csv'
        );
        showToast('CSV exported! ✓');
    });
});

// --- Download Helper ---
function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

// --- Settings Link ---
settingsBtn.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
});

// --- Send to All Tabs ---
function sendToAllTabs(message) {
    chrome.tabs.query({ url: ['*://*.chatgpt.com/*', '*://gemini.google.com/*'] }, (tabs) => {
        if (chrome.runtime.lastError) return;
        tabs.forEach((tab) => {
            chrome.tabs.sendMessage(tab.id, message, () => {
                if (chrome.runtime.lastError) { /* ignore */ }
            });
        });
    });
}

// --- Initialize ---
loadStats();
loadChart();
