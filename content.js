// content.js

let scrollCount = 0;
let keyCount = 0;
let lastUpdate = Date.now();

// Reset counters periodically and send updates
setInterval(() => {
    const now = Date.now();
    const timeDiff = (now - lastUpdate) / 1000; // in seconds

    const velocity = (scrollCount + keyCount) / timeDiff;

    const signals = detectContext();

    // Check if extension context is still valid before sending
    if (!chrome.runtime?.id) {
        return;
    }

    try {
        chrome.runtime.sendMessage({
            type: 'INTERACTION_UPDATE',
            velocity: velocity,
            scrollSpeed: scrollCount / timeDiff,
            typingSpeed: keyCount / timeDiff,
            inferredContext: signals
        });
    } catch (e) {
        if (e.message.includes('context invalidated')) {
            // Gracefully stop if context is lost
            return;
        }
        console.error('Failed to send interaction update:', e);
    }

    scrollCount = 0;
    keyCount = 0;
    lastUpdate = now;
}, 5000); // update every 5 seconds

function detectContext() {
    const text = (document.title + ' ' + (document.querySelector('meta[name="description"]')?.content || '')).toLowerCase();
    const bodyText = document.body.innerText.slice(0, 1000).toLowerCase();

    const indicators = {
        coding: ['github', 'gitlab', 'stackoverflow', 'debug', 'developer', 'documentation', 'npm', 'python', 'javascript', 'api'],
        writing: ['notion', 'docs', 'editor', 'draft', 'compose', 'medium', 'blog', 'ghost'],
        deadline: ['jira', 'sprint', 'kanban', 'deadline', 'priority', 'ticket', 'dashboard', 'report'],
        distracting: ['funny', 'meme', 'youtube', 'short', 'reel', 'game', 'reddit', 'social']
    };

    let scores = { coding: 0, writing: 0, deadline: 0, distracting: 0, reading: 1 }; // reading is baseline

    // Check title and meta
    for (const [mode, words] of Object.entries(indicators)) {
        words.forEach(word => {
            if (text.includes(word)) scores[mode] += 2;
            if (bodyText.includes(word)) scores[mode] += 1;
        });
    }

    // Heuristics
    if (document.querySelector('pre code') || document.querySelector('.monaco-editor')) scores.coding += 5;
    if (document.querySelectorAll('p').length > 10 && document.body.innerText.length > 2000) scores.reading += 3;
    if (document.querySelector('[contenteditable="true"]') || document.querySelector('textarea')) scores.writing += 3;

    // Pick the winner
    return Object.keys(scores).reduce((a, b) => scores[a] > scores[b] ? a : b);
}

window.addEventListener('scroll', () => {
    scrollCount++;
}, { passive: true });

window.addEventListener('keydown', () => {
    keyCount++;
});
