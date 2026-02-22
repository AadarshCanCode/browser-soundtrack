// offscreen.js

let audioCtx = null;
let mainGain = null;
let currentConfig = {
    mode: 'reading',
    intensity: 50,
    isEnabled: true
};

const MODES = {
    reading: {
        baseFreq: 110, // A2
        harmonics: [1, 1.5, 2],
        filterFreq: 400,
        detune: 5,
        lfoFreq: 0.1,
        lfoDepth: 0.2
    },
    coding: {
        baseFreq: 130.81, // C3
        harmonics: [1, 1.25, 1.5, 2],
        filterFreq: 800,
        detune: 10,
        lfoFreq: 0.3,
        lfoDepth: 0.15
    },
    writing: {
        baseFreq: 146.83, // D3
        harmonics: [1, 1.5, 2],
        filterFreq: 600,
        detune: 3,
        lfoFreq: 0.5,
        lfoDepth: 0.3
    },
    deadline: {
        baseFreq: 164.81, // E3
        harmonics: [1, 1.33, 1.5, 1.75, 2],
        filterFreq: 1200,
        detune: 20,
        lfoFreq: 1.2,
        lfoDepth: 0.4
    },
    distracting: {
        baseFreq: 60,
        harmonics: [1, 1.1],
        filterFreq: 200,
        detune: 50,
        lfoFreq: 0.05,
        lfoDepth: 0.5
    }
};

let oscillators = [];
let filters = [];
let lfo = null;
let lfoGain = null;

function initAudio() {
    if (audioCtx) return;

    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    mainGain = audioCtx.createGain();
    mainGain.connect(audioCtx.destination);
    mainGain.gain.value = 0.3; // Default master volume

    updateAudioEngine();
}

function updateAudioEngine() {
    if (!audioCtx) return;
    if (!currentConfig.isEnabled) {
        mainGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.5);
        return;
    }

    const modeParams = MODES[currentConfig.mode] || MODES.reading;
    const intensityFactor = currentConfig.intensity / 100;

    // Volume modulation
    const targetVolume = (0.2 + (intensityFactor * 0.3)); // 0.2 to 0.5 range
    mainGain.gain.setTargetAtTime(targetVolume, audioCtx.currentTime, 0.8);

    // Clear existing nodes if mode changed (simplified for MVP)
    stopAll();

    // Create new soundscape
    modeParams.harmonics.forEach((h, i) => {
        const osc = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const oscGain = audioCtx.createGain();

        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.value = modeParams.baseFreq * h;
        osc.detune.value = (Math.random() - 0.5) * modeParams.detune * (1 + intensityFactor);

        // Cinematic filter: higher intensity means "brighter" more energetic sound
        filter.type = 'lowpass';
        const dynamicFilterFreq = modeParams.filterFreq * (1 + intensityFactor * 0.5);
        filter.frequency.value = dynamicFilterFreq;
        filter.Q.value = 1 + (intensityFactor * 2);

        // Harmonic presence scaling
        const harmonicScale = i === 0 ? 1 : (1 / (i + 1)) * (0.5 + intensityFactor);
        oscGain.gain.value = harmonicScale;

        osc.connect(oscGain);
        oscGain.connect(filter);
        filter.connect(mainGain);

        osc.start();
        oscillators.push(osc);
        filters.push(filter);

        // Movement via LFO
        if (i === 0) {
            const lfoNode = audioCtx.createOscillator();
            const lfoGainNode = audioCtx.createGain();
            lfoNode.frequency.value = modeParams.lfoFreq * (1 + intensityFactor);
            lfoGainNode.gain.value = modeParams.lfoDepth * dynamicFilterFreq * 0.2;

            lfoNode.connect(lfoGainNode);
            lfoGainNode.connect(filter.frequency);

            lfoNode.start();
            lfo = lfoNode;
            lfoGain = lfoGainNode;
        }
    });
}

function stopAll() {
    oscillators.forEach(o => o.stop());
    oscillators = [];
    filters = [];
    if (lfo) {
        lfo.stop();
        lfo = null;
    }
}

chrome.runtime.onMessage.addListener(async (message) => {
    if (message.type === 'AUDIO_CONFIG_UPDATE') {
        currentConfig = {
            mode: message.mode,
            intensity: message.intensity,
            isEnabled: message.isEnabled
        };

        if (!audioCtx) {
            initAudio();
        }

        if (audioCtx && audioCtx.state === 'suspended') {
            await audioCtx.resume();
        }

        updateAudioEngine();
    }
});

// Resume audio context on first user interaction message if needed
// (Browsers require a user gesture, but extensions can sometimes bypass this in offscreen docs)
// If it fails, we'll need a way for the user to "Start" it.
