// background.js

const BUCKETS = {
    coding: [/github\.com/, /stackoverflow\.com/, /npmjs\.com/, /developer\.mozilla\.org/],
    reading: [/medium\.com/, /nytimes\.com/, /wikipedia\.org/, /docs\./],
    writing: [/notion\.so/, /docs\.google\.com/, /mail\.google\.com/],
    meetings: [/meet\.google\.com/, /zoom\.us/],
    distracting: [/youtube\.com/, /reddit\.com/, /twitter\.com/, /x\.com/, /facebook\.com/],
    deadline: [/jira\.atlassian\.com/, /linear\.app/, /dashboard/]
};

let currentMode = 'reading';
let intensity = 50;
let baseIntensity = 50;
let isEnabled = true;
let siteOverrides = {};
let lastVelocity = 0;

// Load saved state
chrome.storage.sync.get(['intensity', 'isEnabled', 'siteOverrides'], (data) => {
    if (data.intensity !== undefined) intensity = data.intensity;
    if (data.isEnabled !== undefined) isEnabled = data.isEnabled;
    if (data.siteOverrides !== undefined) siteOverrides = data.siteOverrides;
    notifyOffscreen();
});

// Track active tab changes
chrome.tabs.onActivated.addListener(activeInfo => {
    chrome.tabs.get(activeInfo.tabId, (tab) => {
        if (tab && tab.url) {
            updateModeFromUrl(tab.url);
        }
    });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.url) {
        updateModeFromUrl(changeInfo.url);
    }
});

function updateModeFromUrl(url) {
    const domain = new URL(url).hostname;

    if (siteOverrides[domain]) {
        if (siteOverrides[domain] === 'off') {
            // maybe pause? 
        } else {
            currentMode = siteOverrides[domain];
            notifyOffscreen();
            broadcastState();
            return;
        }
    }

    let matchedMode = 'reading';

    for (const [mode, patterns] of Object.entries(BUCKETS)) {
        if (patterns.some(pattern => pattern.test(url))) {
            matchedMode = mode;
            break;
        }
    }

    if (matchedMode !== currentMode) {
        currentMode = matchedMode;
        notifyOffscreen();
        broadcastState();
    }
}

// interaction tracking
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'INTERACTION_UPDATE') {
        // Smart Intensity Modulation
        lastVelocity = message.velocity;

        // Smoothly adjust intensity based on velocity (0 to 100 range)
        // Velocity > 5 is quite fast typing/scrolling
        const velocityFactor = Math.min(message.velocity * 5, 20); // max +20 intensity bump
        intensity = Math.min(Math.max(baseIntensity + velocityFactor, 0), 100);

        // Smart Mode Inference
        if (message.inferredContext && !siteOverrides[new URL(sender.tab.url).hostname]) {
            if (message.inferredContext !== currentMode) {
                currentMode = message.inferredContext;
                broadcastState();
            }
        }

        notifyOffscreen();
    }

    if (message.type === 'GET_STATE') {
        sendResponse({ mode: currentMode, intensity, isEnabled });
    }

    if (message.type === 'SET_INTENSITY') {
        baseIntensity = message.intensity;
        intensity = message.intensity;
        chrome.storage.sync.set({ intensity: baseIntensity });
        notifyOffscreen();
    }

    if (message.type === 'SET_ENABLED') {
        isEnabled = message.isEnabled;
        chrome.storage.sync.set({ isEnabled });
        notifyOffscreen();
    }

    if (message.type === 'SET_MODE_LOCK') {
        currentMode = message.mode;
        notifyOffscreen();
        broadcastState();
    }

    if (message.type === 'ADD_OVERRIDE') {
        const domain = message.domain;
        siteOverrides[domain] = message.mode;
        chrome.storage.sync.set({ siteOverrides });
    }
});

async function notifyOffscreen() {
    await setupOffscreenDocument();
    chrome.runtime.sendMessage({
        type: 'AUDIO_CONFIG_UPDATE',
        mode: currentMode,
        intensity,
        isEnabled
    });
}

function broadcastState() {
    chrome.runtime.sendMessage({
        type: 'STATE_UPDATED',
        mode: currentMode,
        intensity,
        isEnabled
    });
}

// Offscreen document management
async function setupOffscreenDocument() {
    const offscreenUrl = chrome.runtime.getURL('offscreen.html');
    const existingContexts = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [offscreenUrl]
    });

    if (existingContexts.length > 0) {
        return;
    }

    await chrome.offscreen.createDocument({
        url: offscreenUrl,
        reasons: ['AUDIO_PLAYBACK'],
        justification: 'Background music generation based on browser state.'
    });
}
