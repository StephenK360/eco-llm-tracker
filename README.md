# 💧 Eco-LLM Tracker By Stephen Kassaw

Eco-LLM Tracker is a Google Chrome browser extension that visualizes the hidden environmental water footprint of your Generative AI usage. By seamlessly integrating into platforms like ChatGPT and Google Gemini, it tracks your prompts and the AI's responses to calculate an estimated physical resource cost.

## 🌟 Features

*   **Real-Time Dashboard:** An unobtrusive, in-page "Hot Trigger" dashboard that physically counts up your water usage as the AI streams its response.
*   **Contextual Visual Metaphors:** Translates abstract gigawatts and token mathematics into a tangible visualization: milliliters of water filling animated SVG bottles.
*   **Dual-Pronged Tracking:** Uses advanced capture-phase event listeners and debounced `MutationObserver` APIs to reliably track both input prompts and output responses without lagging your browser.
*   **Historical Analytics:** A custom, dependency-free Canvas chart allows you to review your AI resource consumption over a rolling 7-day period.
*   **Total Privacy:** All usage data is entirely localized using `chrome.storage.local`. No external tracking servers are used.
*   **Data Export:** Easily download your session and lifetime metrics as a JSON file.

## 🛠️ Installation

Since this extension is not currently published on the Chrome Web Store, you can load it directly into your browser using Developer Mode:

1. Clone or download this repository to your local machine.
2. Open Google Chrome and navigate to `chrome://extensions/` in your URL bar.
3. In the top right corner, toggle **Developer mode** to **ON**.
4. Click the **Load unpacked** button that appears in the top left.
5. Select the `eco-llm-tracker` folder containing the `manifest.json` file.
6. The extension is now installed! Pin the water droplet icon to your browser toolbar for easy access.

## 📖 How to Use

### 1. The In-Page Dashboard
Simply navigate to [ChatGPT](https://chatgpt.com) or [Google Gemini](https://gemini.google.com). 
As you type and submit prompts, the floating dashboard in the corner will automatically calculate and animate your estimated water footprint. 
*   **Collapse/Expand:** Click the arrow icon in the top right of the dashboard to minimize the UI so it doesn't block your workflow.
*   **Session vs. Lifetime:** Toggle between viewing the water you've used today versus your historical total.

### 2. The Reflection Popup
Click the Eco-LLM Tracker icon in your Chrome toolbar to open the main popup. Here you can:
*   View the animated water bottle visualization.
*   Check your 7-day usage trends on the bar chart.
*   See a breakdown of your usage split between ChatGPT and Gemini.

### 3. Customizing Settings
The default calculation assumes **0.05 ml of water per token processed**, based on current environmental literature. However, you can change this! 
*   Click the **Settings** (gear) icon in the popup or dashboard.
*   Adjust the "Water per Token" and "Bottle Capacity" values to match your preferred research or local watershed metrics. 
*   Changes are instantly synced across all open tabs.

## 📥 Exporting Data
To analyze your own usage patterns, click the **Export** button on the in-page dashboard or the **Export CSV** link in the popup to instantly download your behavioral data.

---
*Developed by Stephen Kassaw for the CM3070 Computer Science Final Project module.*
