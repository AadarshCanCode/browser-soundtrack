// newtab.js

const canvas = document.getElementById('visualizer');
const ctx = canvas.getContext('2d');
const timeEl = document.getElementById('time');
const dateEl = document.getElementById('date');
const modeEl = document.getElementById('current-mode');
const quoteEl = document.getElementById('quote');

let width, height;
let particles = [];
let currentState = { mode: 'reading', intensity: 50 };

const MODE_COLORS = {
    reading: '#00f2ff',
    writing: '#ff00ff',
    coding: '#00ffaa',
    deadline: '#ff3300',
    distracting: '#555555'
};

const QUOTES = {
    reading: "Knowledge is power.",
    writing: "The art of writing is the art of discovering what you believe.",
    coding: "Talk is cheap. Show me the code.",
    deadline: "Focus. The clock is ticking.",
    distracting: "Focus is a choice."
};

function init() {
    resize();
    createParticles();
    updateTime();
    setInterval(updateTime, 1000);
    animate();

    // Listen for state from background
    chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
        if (response) {
            updateVisualState(response);
        }
    });

    chrome.runtime.onMessage.addListener((message) => {
        if (message.type === 'STATE_UPDATED') {
            updateVisualState(message);
        }
    });
}

function updateVisualState(state) {
    currentState = state;
    modeEl.textContent = formatMode(state.mode);
    quoteEl.textContent = QUOTES[state.mode] || "Enter the flow state.";

    const color = MODE_COLORS[state.mode] || '#00f2ff';
    document.querySelector('.dot').style.backgroundColor = color;
    document.querySelector('.dot').style.boxShadow = `0 0 10px ${color}`;
}

function formatMode(mode) {
    return mode.charAt(0).toUpperCase() + mode.slice(1).replace('-', ' ');
}

function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
}

window.addEventListener('resize', resize);

function createParticles() {
    particles = [];
    const count = 100;
    for (let i = 0; i < count; i++) {
        particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            size: Math.random() * 2 + 1,
            vx: (Math.random() - 0.5) * 0.5,
            vy: (Math.random() - 0.5) * 0.5
        });
    }
}

function updateTime() {
    const now = new Date();
    timeEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    dateEl.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

function animate() {
    ctx.clearRect(0, 0, width, height);

    const intensityFactor = currentState.intensity / 100;
    const color = MODE_COLORS[currentState.mode] || '#00f2ff';

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.3 * (0.5 + intensityFactor);

    particles.forEach(p => {
        p.x += p.vx * (1 + intensityFactor * 2);
        p.y += p.vy * (1 + intensityFactor * 2);

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + intensityFactor), 0, Math.PI * 2);
        ctx.fill();
    });

    // Draw some ambient glow pulses
    const pulse = Math.sin(Date.now() / 2000) * 0.1 + 0.1;
    const grad = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width * 0.8);
    grad.addColorStop(0, color + '11');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.5 + pulse;
    ctx.fillRect(0, 0, width, height);

    requestAnimationFrame(animate);
}

init();
