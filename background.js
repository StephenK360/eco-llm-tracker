// ============================================
// ECO-LLM TRACKER v2.0 - BACKGROUND SERVICE WORKER
// ============================================

// --- Session Reset on Browser Startup ---
chrome.runtime.onStartup.addListener(() => {
    console.log('[Eco-LLM Background] Browser started — resetting session stats.');
    chrome.storage.local.set({
        eco_session_water: 0,
        eco_session_queries: 0,
        eco_chatgpt_session_water: 0,
        eco_chatgpt_session_queries: 0,
        eco_gemini_session_water: 0,
        eco_gemini_session_queries: 0
    }, () => {
        if (chrome.runtime.lastError) {
            console.error('[Eco-LLM Background] Error resetting session:', chrome.runtime.lastError);
        }
    });
});

// --- Extension Install/Update ---
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('[Eco-LLM Background] Extension installed — initializing storage.');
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
            eco_collapsed: false,
            eco_daily_usage: {},
            eco_settings: {
                waterPerTokenMl: 0.05,
                tokensPerWord: 1.3,
                bottleCapacityMl: 500
            }
        });
    }
});

// --- Message Relay ---
// Relay messages from popup to content scripts on matching tabs
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'RELAY_TO_TABS') {
        chrome.tabs.query({ url: ['*://*.chatgpt.com/*', '*://gemini.google.com/*'] }, (tabs) => {
            if (chrome.runtime.lastError) {
                console.error('[Eco-LLM Background] Tab query error:', chrome.runtime.lastError);
                sendResponse({ status: 'error' });
                return;
            }
            let responded = 0;
            if (tabs.length === 0) {
                sendResponse({ status: 'ok', tabCount: 0 });
                return;
            }
            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, request.payload, () => {
                    if (chrome.runtime.lastError) { /* tab may not have content script */ }
                    responded++;
                    if (responded === tabs.length) {
                        sendResponse({ status: 'ok', tabCount: tabs.length });
                    }
                });
            });
        });
        return true; // keep sendResponse channel open for async
    }

    // Record daily usage data for charting
    if (request.action === 'RECORD_DAILY_USAGE') {
        const today = new Date().toISOString().split('T')[0];
        chrome.storage.local.get(['eco_daily_usage'], (result) => {
            if (chrome.runtime.lastError) {
                sendResponse({ status: 'error' });
                return;
            }
            const dailyUsage = result.eco_daily_usage || {};
            if (!dailyUsage[today]) {
                dailyUsage[today] = { water: 0, queries: 0 };
            }
            dailyUsage[today].water += request.water || 0;
            dailyUsage[today].queries += request.queries || 0;

            // Keep only last 30 days
            const keys = Object.keys(dailyUsage).sort();
            while (keys.length > 30) {
                delete dailyUsage[keys.shift()];
            }

            chrome.storage.local.set({ eco_daily_usage: dailyUsage }, () => {
                sendResponse({ status: 'ok' });
            });
        });
        return true;
    }
});

console.log('[Eco-LLM Background] Service worker loaded.');
