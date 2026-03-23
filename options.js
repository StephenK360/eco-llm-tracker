// ============================================
// ECO-LLM TRACKER v2.0 - OPTIONS SCRIPT
// ============================================

const DEFAULTS = {
    waterPerTokenMl: 0.05,
    tokensPerWord: 1.3,
    bottleCapacityMl: 500
};

// --- DOM Elements ---
const waterPerTokenInput = document.getElementById('waterPerToken');
const tokensPerWordInput = document.getElementById('tokensPerWord');
const bottleCapacityInput = document.getElementById('bottleCapacity');
const saveBtn = document.getElementById('saveBtn');
const resetDefaultsBtn = document.getElementById('resetDefaultsBtn');
const toastEl = document.getElementById('toast');

// --- Load Settings ---
function loadSettings() {
    chrome.storage.local.get(['eco_settings'], (result) => {
        if (chrome.runtime.lastError) {
            console.error('[Eco-LLM Options] Load error:', chrome.runtime.lastError);
            return;
        }

        const settings = result.eco_settings || DEFAULTS;
        waterPerTokenInput.value = settings.waterPerTokenMl ?? DEFAULTS.waterPerTokenMl;
        tokensPerWordInput.value = settings.tokensPerWord ?? DEFAULTS.tokensPerWord;
        bottleCapacityInput.value = settings.bottleCapacityMl ?? DEFAULTS.bottleCapacityMl;
    });
}

// --- Save Settings ---
saveBtn.addEventListener('click', () => {
    const settings = {
        waterPerTokenMl: parseFloat(waterPerTokenInput.value) || DEFAULTS.waterPerTokenMl,
        tokensPerWord: parseFloat(tokensPerWordInput.value) || DEFAULTS.tokensPerWord,
        bottleCapacityMl: parseInt(bottleCapacityInput.value) || DEFAULTS.bottleCapacityMl
    };

    // Validate
    if (settings.waterPerTokenMl <= 0 || settings.tokensPerWord <= 0 || settings.bottleCapacityMl <= 0) {
        showToast('⚠️ Values must be positive');
        return;
    }

    chrome.storage.local.set({ eco_settings: settings }, () => {
        if (chrome.runtime.lastError) {
            showToast('❌ Error saving settings');
            return;
        }
        showToast('Settings saved! ✓');
    });
});

// --- Reset Defaults ---
resetDefaultsBtn.addEventListener('click', () => {
    waterPerTokenInput.value = DEFAULTS.waterPerTokenMl;
    tokensPerWordInput.value = DEFAULTS.tokensPerWord;
    bottleCapacityInput.value = DEFAULTS.bottleCapacityMl;
    showToast('Defaults restored — click Save to apply');
});

// --- Toast ---
function showToast(message) {
    toastEl.innerText = message;
    toastEl.classList.add('show');
    setTimeout(() => {
        toastEl.classList.remove('show');
    }, 2500);
}

// --- Initialize ---
loadSettings();
