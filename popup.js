// popup.js

const modeDisplay = document.getElementById('current-mode');
const intensitySlider = document.getElementById('intensity-slider');
const intensityValue = document.getElementById('intensity-value');
const globalToggle = document.getElementById('global-toggle');
const modeButtons = document.querySelectorAll('.mode-btn');

// Fetch initial state
chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
    if (response) {
        updateUI(response);
    }
});

// Listen for state updates from background
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'STATE_UPDATED') {
        updateUI(message);
    }
});

function updateUI(state) {
    modeDisplay.textContent = formatMode(state.mode);
    intensitySlider.value = state.intensity;
    intensityValue.textContent = `${state.intensity}%`;
    globalToggle.checked = state.isEnabled;

    modeButtons.forEach(btn => {
        if (btn.dataset.mode === state.mode) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

function formatMode(mode) {
    return mode.charAt(0).toUpperCase() + mode.slice(1).replace('-', ' ');
}

intensitySlider.addEventListener('input', (e) => {
    const val = e.target.value;
    intensityValue.textContent = `${val}%`;
    chrome.runtime.sendMessage({ type: 'SET_INTENSITY', intensity: parseInt(val) });
});

globalToggle.addEventListener('change', (e) => {
    chrome.runtime.sendMessage({ type: 'SET_ENABLED', isEnabled: e.target.checked });
});

modeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        chrome.runtime.sendMessage({ type: 'SET_MODE_LOCK', mode });
    });
});
