// ============================================
// ECO-LLM TRACKER v2.0 - CONTENT SCRIPT
// ============================================

// --- Default Configuration ---
let CONFIG = {
    waterPerTokenMl: 0.05,
    tokensPerWord: 1.3,
    bottleCapacityMl: 500
};

// Platform-specific water multipliers (larger models use more water)
const PLATFORM_MULTIPLIERS = {
    chatgpt: 1.0,
    gemini: 0.85
};

// Milestone thresholds (in ml)
const MILESTONES = [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000];

// Fun fact comparisons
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

// --- State Variables ---
let sessionWater = 0;
let lifetimeWater = 0;
let sessionQueries = 0;
let lifetimeQueries = 0;
let inputBuffer = '';
let viewMode = 'session';
let isCollapsed = false;
let lastMilestone = 0;

// Per-platform state
let platformStats = {
    chatgpt: { sessionWater: 0, sessionQueries: 0, lifetimeWater: 0, lifetimeQueries: 0 },
    gemini: { sessionWater: 0, sessionQueries: 0, lifetimeWater: 0, lifetimeQueries: 0 }
};

// Debounce tracking
let lastSubmitTime = 0;
const DEBOUNCE_MS = 300;

// Response tracking
let processedResponseNodes = new WeakSet();
let responseObserver = null;

// --- Platform Detection ---
function detectPlatform() {
    const host = window.location.hostname;
    if (host.includes('chatgpt.com')) return 'chatgpt';
    if (host.includes('gemini.google.com')) return 'gemini';
    return 'unknown';
}

const CURRENT_PLATFORM = detectPlatform();

// --- Load User Settings ---
function loadSettings() {
    chrome.storage.local.get(['eco_settings'], (result) => {
        if (chrome.runtime.lastError) {
            console.warn('[Eco-LLM] Could not load settings:', chrome.runtime.lastError);
            return;
        }
        if (result.eco_settings) {
            CONFIG = { ...CONFIG, ...result.eco_settings };
        }
    });
}

// --- UI Injection ---
function createDashboard() {
    if (document.getElementById('eco-llm-dashboard')) return;

    const dashboard = document.createElement('div');
    dashboard.id = 'eco-llm-dashboard';

    dashboard.innerHTML = `
    <div class="eco-header" id="eco-header">
      <span class="eco-title">
        <span class="eco-title-icon">💧</span>
        Eco-LLM Tracker
      </span>
      <div class="eco-header-right">
        <span class="eco-platform-badge" id="eco-platform-badge">${CURRENT_PLATFORM === 'chatgpt' ? '🤖 ChatGPT' : '✨ Gemini'}</span>
        <button class="eco-collapse-btn" id="eco-collapse-btn" title="Collapse/Expand">▼</button>
      </div>
    </div>
    <div class="eco-collapsed-summary" id="eco-collapsed-summary">
      <span class="eco-collapsed-platform" id="eco-collapsed-platform">${CURRENT_PLATFORM === 'chatgpt' ? 'CHATGPT' : 'GEMINI'} (SESSION)</span>
      <span class="eco-collapsed-stat"><strong>Total Water:</strong> <span id="eco-collapsed-water">0 ml</span></span>
      <span class="eco-collapsed-stat"><strong>queries:</strong> <span id="eco-collapsed-queries">0</span></span>
    </div>
    <div class="eco-body" id="eco-body">
      <div class="eco-toggle-container">
        <div class="eco-toggle">
          <button class="eco-toggle-btn active" id="eco-toggle-session">Session</button>
          <button class="eco-toggle-btn" id="eco-toggle-lifetime">Lifetime</button>
        </div>
      </div>
      <div class="eco-visuals" id="eco-visuals"></div>
      <div class="eco-stats">
        <div class="eco-metric" data-tooltip="Estimated water used by AI inference">
          <span class="eco-metric-label">
            <span class="eco-metric-icon">💧</span>
            Water Used
          </span>
          <span id="eco-water-cost" class="eco-value eco-value-animate">0 ml</span>
        </div>
        <div class="eco-metric" data-tooltip="Number of prompts sent">
          <span class="eco-metric-label">
            <span class="eco-metric-icon">💬</span>
            Queries
          </span>
          <span id="eco-query-count" class="eco-value eco-value-animate">0</span>
        </div>
        <div class="eco-metric" data-tooltip="Average water per query">
          <span class="eco-metric-label">
            <span class="eco-metric-icon">📊</span>
            Avg / Query
          </span>
          <span id="eco-avg-per-query" class="eco-value eco-value-animate">0 ml</span>
        </div>
      </div>
      <div class="eco-funfact" id="eco-funfact">
        <span class="eco-funfact-icon">💧</span>
        <span id="eco-funfact-text">Every drop counts!</span>
      </div>
      <div class="eco-dashboard-actions">
        <button class="eco-action-btn" id="eco-export-btn" title="Export Data (JSON)">
          <span>📊</span> Export
        </button>
        <button class="eco-action-btn" id="eco-settings-btn" title="Settings">
          <span>⚙️</span> Settings
        </button>
      </div>
    </div>
  `;

    document.body.appendChild(dashboard);

    // Event Listeners
    document.getElementById('eco-collapse-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        toggleCollapse();
    });
    document.getElementById('eco-header').addEventListener('click', (e) => {
        if (e.target.id !== 'eco-collapse-btn') toggleCollapse();
    });
    document.getElementById('eco-toggle-session').addEventListener('click', () => setViewMode('session'));
    document.getElementById('eco-toggle-lifetime').addEventListener('click', () => setViewMode('lifetime'));

    // Export button
    document.getElementById('eco-export-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        exportData();
    });

    // Settings button
    document.getElementById('eco-settings-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        chrome.runtime.openOptionsPage();
    });

    restoreState();
}

// --- Collapse/Expand ---
function toggleCollapse() {
    isCollapsed = !isCollapsed;
    const dashboard = document.getElementById('eco-llm-dashboard');
    if (dashboard) {
        dashboard.classList.toggle('collapsed', isCollapsed);
    }
    chrome.storage.local.set({ eco_collapsed: isCollapsed }, () => {
        if (chrome.runtime.lastError) {
            console.warn('[Eco-LLM] Storage error:', chrome.runtime.lastError);
        }
    });
}

// --- View Mode Toggle ---
function setViewMode(mode) {
    viewMode = mode;
    document.getElementById('eco-toggle-session').classList.toggle('active', mode === 'session');
    document.getElementById('eco-toggle-lifetime').classList.toggle('active', mode === 'lifetime');
    updateUI();
}

// --- Calculation Logic ---
function calculateWater(text, platform = CURRENT_PLATFORM) {
    if (!text || text.trim().length === 0) return 0;

    const wordCount = text.trim().split(/\s+/).length;
    const tokens = Math.ceil(wordCount * CONFIG.tokensPerWord);
    const multiplier = PLATFORM_MULTIPLIERS[platform] || 1.0;
    const waterMl = tokens * CONFIG.waterPerTokenMl * multiplier;

    console.log(`[Eco-LLM] ${platform} | ~${wordCount} words → ~${tokens} tokens → ${waterMl.toFixed(2)} ml`);
    return waterMl;
}

// --- Update Stats ---
function updateUsage(waterDelta, isResponse = false) {
    sessionWater += waterDelta;
    lifetimeWater += waterDelta;

    // Only count query on user input, not on response
    if (!isResponse) {
        sessionQueries += 1;
        lifetimeQueries += 1;
    }

    // Update per-platform stats
    if (CURRENT_PLATFORM !== 'unknown') {
        const ps = platformStats[CURRENT_PLATFORM];
        ps.sessionWater += waterDelta;
        ps.lifetimeWater += waterDelta;
        if (!isResponse) {
            ps.sessionQueries += 1;
            ps.lifetimeQueries += 1;
        }
    }

    saveState();
    updateUI();
    checkMilestones();

    // Record daily usage for charting via background
    chrome.runtime.sendMessage({
        action: 'RECORD_DAILY_USAGE',
        water: waterDelta,
        queries: isResponse ? 0 : 1
    }, () => {
        if (chrome.runtime.lastError) { /* background may not be ready */ }
    });
}

// --- Animated Counter ---
function animateValue(element, start, end, suffix, duration = 500) {
    if (!element) return;
    const range = end - start;
    if (range === 0) {
        if (suffix === 'queries') {
            element.innerText = Math.round(end).toLocaleString();
        } else {
            element.innerText = formatWaterValue(end);
        }
        return;
    }

    let startTime = null;
    function step(timestamp) {
        if (!startTime) startTime = timestamp;
        const progress = Math.min((timestamp - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
        const current = start + range * eased;

        if (suffix === 'queries') {
            element.innerText = Math.round(current).toLocaleString();
        } else {
            element.innerText = formatWaterValue(current);
        }

        if (progress < 1) {
            requestAnimationFrame(step);
        }
    }
    requestAnimationFrame(step);
}

function formatWaterValue(ml) {
    if (ml >= 1000) return `${(ml / 1000).toFixed(2)} L`;
    return `${ml.toFixed(2)} ml`;
}

// --- Previous values for animation ---
let prevWater = 0;
let prevQueries = 0;

// --- Update UI ---
function updateUI() {
    const water = viewMode === 'session' ? sessionWater : lifetimeWater;
    const queries = viewMode === 'session' ? sessionQueries : lifetimeQueries;

    // Animated water display
    const waterDisplay = document.getElementById('eco-water-cost');
    if (waterDisplay) {
        animateValue(waterDisplay, prevWater, water, 'water');
        waterDisplay.classList.add('eco-pulse');
        setTimeout(() => waterDisplay.classList.remove('eco-pulse'), 400);
    }
    prevWater = water;

    // Animated query count
    const queryDisplay = document.getElementById('eco-query-count');
    if (queryDisplay) {
        animateValue(queryDisplay, prevQueries, queries, 'queries');
    }
    prevQueries = queries;

    // Average per query
    const avgDisplay = document.getElementById('eco-avg-per-query');
    if (avgDisplay) {
        const avg = queries > 0 ? water / queries : 0;
        avgDisplay.innerText = formatWaterValue(avg);
    }

    // Bottles visualization
    renderBottles(water);

    // Fun fact
    updateFunFact(water);

    // Update collapsed summary bar
    const collapsedWater = document.getElementById('eco-collapsed-water');
    if (collapsedWater) collapsedWater.innerText = formatWaterValue(water);
    const collapsedQueries = document.getElementById('eco-collapsed-queries');
    if (collapsedQueries) collapsedQueries.innerText = Math.round(queries).toLocaleString();
    const collapsedPlatform = document.getElementById('eco-collapsed-platform');
    if (collapsedPlatform) {
        const platformLabel = CURRENT_PLATFORM === 'chatgpt' ? 'CHATGPT' : 'GEMINI';
        const modeLabel = viewMode === 'session' ? 'SESSION' : 'LIFETIME';
        collapsedPlatform.innerText = `${platformLabel} (${modeLabel})`;
    }
}

// --- Render Bottles ---
function renderBottles(water) {
    const container = document.getElementById('eco-visuals');
    if (!container) return;

    container.innerHTML = '';

    const bottlesCount = water / CONFIG.bottleCapacityMl;
    const fullBottles = Math.floor(bottlesCount);
    const remainder = bottlesCount - fullBottles;

    const maxDisplay = 10;
    const displayFull = Math.min(fullBottles, maxDisplay);

    // Full bottles
    for (let i = 0; i < displayFull; i++) {
        container.appendChild(createBottle(100));
    }

    // Partial bottle (if not at max)
    if (fullBottles < maxDisplay) {
        let pct = remainder * 100;
        if (water > 0 && pct < 5) pct = 5;
        container.appendChild(createBottle(pct));
    }

    // Show overflow indicator with CSS class
    if (fullBottles > maxDisplay) {
        const overflow = document.createElement('span');
        overflow.className = 'eco-overflow-indicator';
        overflow.innerText = `+${fullBottles - maxDisplay} more`;
        container.appendChild(overflow);
    }
}

function createBottle(fillPercent) {
    const bottle = document.createElement('div');
    bottle.className = 'bottle-icon';
    if (fillPercent >= 100) bottle.classList.add('full');

    const fill = document.createElement('div');
    fill.className = 'bottle-fill';
    fill.style.height = `${Math.min(fillPercent, 100)}%`;

    bottle.appendChild(fill);
    return bottle;
}

// --- Fun Fact ---
function updateFunFact(water) {
    const factText = document.getElementById('eco-funfact-text');
    const factIcon = document.querySelector('.eco-funfact-icon');
    if (!factText) return;

    let comparison = COMPARISONS[0];
    for (let i = COMPARISONS.length - 1; i >= 0; i--) {
        if (water >= COMPARISONS[i].threshold) {
            comparison = COMPARISONS[i];
            break;
        }
    }

    factText.innerText = comparison.text;
    if (factIcon) factIcon.innerText = comparison.emoji;
}

// --- Milestones ---
function checkMilestones() {
    for (const milestone of MILESTONES) {
        if (lifetimeWater >= milestone && lastMilestone < milestone) {
            lastMilestone = milestone;
            showMilestone(milestone);
            chrome.storage.local.set({ eco_last_milestone: milestone }, () => {
                if (chrome.runtime.lastError) { /* ignore */ }
            });
            break;
        }
    }
}

function showMilestone(ml) {
    const existing = document.querySelector('.eco-milestone');
    if (existing) existing.remove();

    const notification = document.createElement('div');
    notification.className = 'eco-milestone';

    let text = ml >= 1000
        ? `${(ml / 1000).toFixed(1)}L milestone reached!`
        : `${ml}ml milestone reached!`;

    notification.innerHTML = `
    <span class="eco-milestone-icon">🎉</span>
    <span>${text}</span>
  `;

    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
}

// --- Persistence ---
function saveState() {
    const data = {
        eco_session_water: sessionWater,
        eco_lifetime_water: lifetimeWater,
        eco_session_queries: sessionQueries,
        eco_lifetime_queries: lifetimeQueries,
    };

    // Save per-platform stats
    if (CURRENT_PLATFORM !== 'unknown') {
        const prefix = `eco_${CURRENT_PLATFORM}`;
        const ps = platformStats[CURRENT_PLATFORM];
        data[`${prefix}_session_water`] = ps.sessionWater;
        data[`${prefix}_session_queries`] = ps.sessionQueries;
        data[`${prefix}_lifetime_water`] = ps.lifetimeWater;
        data[`${prefix}_lifetime_queries`] = ps.lifetimeQueries;
    }

    chrome.storage.local.set(data, () => {
        if (chrome.runtime.lastError) {
            console.warn('[Eco-LLM] Save error:', chrome.runtime.lastError);
        }
    });
}

function restoreState() {
    chrome.storage.local.get([
        'eco_session_water', 'eco_lifetime_water',
        'eco_session_queries', 'eco_lifetime_queries',
        'eco_collapsed', 'eco_last_milestone',
        'eco_chatgpt_session_water', 'eco_chatgpt_session_queries',
        'eco_chatgpt_lifetime_water', 'eco_chatgpt_lifetime_queries',
        'eco_gemini_session_water', 'eco_gemini_session_queries',
        'eco_gemini_lifetime_water', 'eco_gemini_lifetime_queries'
    ], (result) => {
        if (chrome.runtime.lastError) {
            console.warn('[Eco-LLM] Restore error:', chrome.runtime.lastError);
            return;
        }

        sessionWater = Math.max(0, parseFloat(result.eco_session_water) || 0);
        lifetimeWater = Math.max(0, parseFloat(result.eco_lifetime_water) || 0);
        sessionQueries = Math.max(0, parseInt(result.eco_session_queries) || 0);
        lifetimeQueries = Math.max(0, parseInt(result.eco_lifetime_queries) || 0);
        isCollapsed = result.eco_collapsed || false;
        lastMilestone = Math.max(0, result.eco_last_milestone || 0);

        // Restore per-platform
        ['chatgpt', 'gemini'].forEach((p) => {
            platformStats[p] = {
                sessionWater: Math.max(0, parseFloat(result[`eco_${p}_session_water`]) || 0),
                sessionQueries: Math.max(0, parseInt(result[`eco_${p}_session_queries`]) || 0),
                lifetimeWater: Math.max(0, parseFloat(result[`eco_${p}_lifetime_water`]) || 0),
                lifetimeQueries: Math.max(0, parseInt(result[`eco_${p}_lifetime_queries`]) || 0)
            };
        });

        if (isCollapsed) {
            document.getElementById('eco-llm-dashboard')?.classList.add('collapsed');
        }

        // Initialize prev values to avoid animation from 0
        prevWater = viewMode === 'session' ? sessionWater : lifetimeWater;
        prevQueries = viewMode === 'session' ? sessionQueries : lifetimeQueries;

        updateUI();
    });
}

// --- Export Data from Dashboard ---
function exportData() {
    chrome.storage.local.get(null, (result) => {
        if (chrome.runtime.lastError) {
            console.warn('[Eco-LLM] Export error:', chrome.runtime.lastError);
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

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `eco-llm-stats-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
    });
}

// --- Input Capture (User Prompts) ---
function handleInputSubmission(textOverride = null) {
    // Debounce
    const now = Date.now();
    if (now - lastSubmitTime < DEBOUNCE_MS) return;
    lastSubmitTime = now;

    let text = '';
    if (textOverride && textOverride.length > 0) {
        text = textOverride;
    } else {
        text = inputBuffer;
    }
    text = text.trim();

    if (text.length > 0) {
        console.log('[Eco-LLM] Captured user input:', text.length, 'chars');
        const water = calculateWater(text);
        if (water > 0) {
            updateUsage(water, false);
            inputBuffer = '';
        }
    }
}

// --- AI Response Tracking via MutationObserver ---
function initResponseObserver() {
    const platform = CURRENT_PLATFORM;

    responseObserver = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
                if (node.nodeType !== Node.ELEMENT_NODE) continue;
                processResponseNode(node, platform);
            }
        }
    });

    // Observe the entire body for new response elements
    responseObserver.observe(document.body, {
        childList: true,
        subtree: true
    });

    console.log(`[Eco-LLM] Response observer active for ${platform}`);
}

function processResponseNode(node, platform) {
    let responseElements = [];

    if (platform === 'chatgpt') {
        // ChatGPT response containers
        if (node.matches && node.matches('[data-message-author-role="assistant"], .markdown.prose, .agent-turn')) {
            responseElements.push(node);
        }
        responseElements.push(...node.querySelectorAll('[data-message-author-role="assistant"], .markdown.prose'));
    } else if (platform === 'gemini') {
        // Gemini response containers
        if (node.matches && node.matches('.model-response-text, .response-container, .markdown-main-panel, message-content[data-is-model-response]')) {
            responseElements.push(node);
        }
        responseElements.push(...node.querySelectorAll('.model-response-text, .response-container, .markdown-main-panel, message-content[data-is-model-response]'));
    }

    for (const el of responseElements) {
        if (processedResponseNodes.has(el)) continue;
        processedResponseNodes.add(el);

        // Wait for content to be fully rendered
        setTimeout(() => {
            const text = el.innerText || el.textContent || '';
            if (text.trim().length > 10) { // ignore very short fragments
                console.log(`[Eco-LLM] Captured AI response: ${text.length} chars`);
                const water = calculateWater(text, platform);
                if (water > 0) {
                    updateUsage(water, true);
                }
            }
        }, 1500); // delay to let streaming finish
    }
}

// --- Global Event Listeners ---
function initGlobalListeners() {
    // Input listener (typing)
    window.addEventListener('input', (e) => {
        const target = e.target;
        if (target.tagName === 'TEXTAREA' || target.isContentEditable) {
            const val = target.value || target.innerText || '';
            inputBuffer = val;
        }
    }, { capture: true });

    // Keydown listener (Enter)
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            const target = e.target;
            if (target.tagName === 'TEXTAREA' || target.isContentEditable) {
                const val = target.value || target.innerText || '';
                handleInputSubmission(val);
            }
        }
    }, { capture: true });

    // Click listener (Send button)
    window.addEventListener('click', (e) => {
        const target = e.target;
        const btn = target.closest('button');
        if (btn) {
            const testId = btn.dataset.testid || '';
            const ariaLabel = btn.ariaLabel || '';
            if (testId.includes('send') || ariaLabel.toLowerCase().includes('send')) {
                handleInputSubmission();
            }
        }
    }, { capture: true });
}

// --- Message Listener (from Popup / Background) ---
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'RESET_SESSION') {
        sessionWater = 0;
        sessionQueries = 0;
        ['chatgpt', 'gemini'].forEach((p) => {
            platformStats[p].sessionWater = 0;
            platformStats[p].sessionQueries = 0;
        });
        prevWater = 0;
        prevQueries = 0;
        saveState();
        updateUI();
        sendResponse({ status: 'ok' });
    } else if (request.action === 'RESET_ALL') {
        sessionWater = 0;
        lifetimeWater = 0;
        sessionQueries = 0;
        lifetimeQueries = 0;
        lastMilestone = 0;
        prevWater = 0;
        prevQueries = 0;
        ['chatgpt', 'gemini'].forEach((p) => {
            platformStats[p] = { sessionWater: 0, sessionQueries: 0, lifetimeWater: 0, lifetimeQueries: 0 };
        });
        chrome.storage.local.set({ eco_last_milestone: 0 }, () => {
            if (chrome.runtime.lastError) { /* ignore */ }
        });
        saveState();
        updateUI();
        sendResponse({ status: 'ok' });
    } else if (request.action === 'GET_STATS') {
        sendResponse({
            sessionWater,
            lifetimeWater,
            sessionQueries,
            lifetimeQueries,
            platform: CURRENT_PLATFORM,
            platformStats
        });
    }
});

// --- Listen for settings changes ---
chrome.storage.onChanged.addListener((changes) => {
    if (changes.eco_settings) {
        CONFIG = { ...CONFIG, ...changes.eco_settings.newValue };
        console.log('[Eco-LLM] Settings updated:', CONFIG);
    }
});

// --- Initialization ---
function init() {
    loadSettings();
    createDashboard();
    initGlobalListeners();
    initResponseObserver();
    console.log(`[Eco-LLM] v2.0 loaded on ${CURRENT_PLATFORM}!`);
}

// Run when ready
if (document.readyState === 'complete' || document.readyState === 'interactive') {
    init();
} else {
    window.addEventListener('load', init);
}
