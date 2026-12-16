const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const motion = document.querySelector('#motion');
const sound = document.querySelector('#sound');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
let width, height, stars, time = 0, last = 0, frame;
let target = 0, drift = 0;
const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false, strength: 0 };
const ripples = [];
let radius;

function resize() {
    width = innerWidth;
    height = innerHeight;
    radius = Math.min(175, width * .26, height * .32);
    ripples.length = 0;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    stars = Array.from({length: width * height / 2700}, () => ({
        x: Math.random() * width, y: Math.random() * height,
        size: .5 + Math.random() ** 3 * 1.65, phase: Math.random() * 6.28
    }));
    draw();
}

function sky() {
    for (const star of stars) {
        const {size, phase} = star;
        const x = star.x + drift * size * 9;
        const y = star.y + 5 * Math.sin(time * .35 + phase);
        ctx.globalAlpha = .45 + .34 * Math.sin(time + phase);
        ctx.fillStyle = size > 1.6 ? '#66acff' : '#b5cfff';
        ctx.fillRect(x, y, size, size);
        if (size > 2) {
            ctx.fillRect(x - 4, y + .6, 10, .8);
            ctx.fillRect(x + .6, y - 4, .8, 10);
        }
    }
}

// Project rows of points toward a distant horizon. Rows bunch up at
// the crests, where additive blending creates bright filaments.
function terrain() {
    const t = time * .24;
    const amplitude = Math.min(height * .15, width * .23);
    ctx.globalCompositeOperation = 'lighter';
    const rows = 132;
    for (let row = 0; row < rows; row++) {
        const z = row / rows;
        const step = Math.max(1.55, width / 580) * (1 + z * 1.6);
        const base = height * ((height < 650 ? .815 : .768) + .32 * z * z);
        const phase = z * 6.4 + t;
        const size = (.95 + z * 1.25) * Math.min(1, step / (2.2 + z * 3.52));
        const blue = z < .25 ? '#246cff' : z < .67 ? '#348aff' : '#215cff';
        ctx.fillStyle = blue;
        ctx.globalAlpha = (.12 + .45 * Math.sin(z * 3.14)) * (1 - z ** 4);
        for (let x = width / 2 % step; x < width; x += step) {
            const u = x / width - .5 + drift * .04;
            const wave = Math.sin(u * 11 + phase + .6 * Math.sin(t))
                + .42 * Math.sin(u * 18 - z * 9 - t * 1.3)
                + .19 * Math.cos(u * 28 + phase * 2);
            const y = base + amplitude * (wave * (.36 + 1.25 * Math.abs(u)) - 2.9 * u * u);
            let lift = 0, shift = 0, light = 0;
            if (pointer.strength > .01) {
                const dx = x - pointer.x;
                const dy = y - pointer.y;
                const falloff = 1 - (dx * dx + dy * dy) / (radius * radius);
                if (falloff > 0) {
                    const pull = falloff ** 3 * pointer.strength;
                    lift = radius * .24 * pull;
                    shift = -dx * .38 * pull;
                    light = pull;
                }
            }
            for (const ripple of ripples) {
                const dx = x - ripple.x;
                const dy = (y - ripple.y) * 1.65;
                const distance = Math.sqrt(dx * dx + dy * dy);
                const offset = (distance - ripple.front) / radius;
                if (offset < -1.25 || offset > .4) continue;
                // A bright crest followed by smaller alternating troughs.
                const envelope = ripple.energy * Math.exp(-offset * offset * (offset > 0 ? 28 : 3));
                const force = Math.cos(offset * 12) * envelope;
                lift += radius * .17 * force;
                shift += radius * .08 * force * dx / (distance + 1);
                light += envelope * .4 + Math.max(0, force);
            }
            const dot = size * (1 + Math.min(1, light) * .85);
            ctx.fillRect(x + shift, y - lift, dot, dot);
            if (light > .18) {
                ctx.fillStyle = '#56eaff';
                ctx.fillRect(x + shift, y - lift, dot, dot);
                ctx.fillStyle = blue;
            }
        }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
}

function splash() {
    ctx.globalCompositeOperation = 'lighter';
    for (const ripple of ripples) {
        const age = time - ripple.start;
        if (age > .85) continue;
        ctx.globalAlpha = (1 - age / .85) ** 2;
        ctx.fillStyle = '#8aeaff';
        for (const spark of ripple.sparks) {
            const x = ripple.x + spark.vx * age;
            const y = ripple.y - spark.vy * age + radius * 2 * age * age;
            ctx.fillRect(x, y, spark.size, spark.size);
        }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
}

function draw() {
    ctx.clearRect(0, 0, width, height);
    sky();
    terrain();
    splash();
}
function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now - last < 30) return;
    time += Math.min(now - last, 60) / 1000;
    last = now;
    drift += (target - drift) * .06;
    pointer.x += (pointer.tx - pointer.x) * .32;
    pointer.y += (pointer.ty - pointer.y) * .32;
    pointer.strength += (Number(pointer.active) - pointer.strength) * .18;
    while (ripples.length && time - ripples[0].start >= 2) ripples.shift();
    for (const ripple of ripples) {
        const age = time - ripple.start;
        ripple.front = age * radius * 2.4;
        ripple.energy = (1 - age / 2) ** 2;
    }
    draw();
}
function pause(value) {
    cancelAnimationFrame(frame);
    document.body.classList.toggle('paused', value);
    motion.setAttribute('aria-label', value ? 'Play animation' : 'Pause animation');
    if (!value) frame = requestAnimationFrame(animate);
}
motion.onclick = () => pause(!document.body.classList.contains('paused'));
preference.onchange = () => pause(preference.matches);
function track(e) {
    if (document.body.classList.contains('paused')) return;
    target = 2 * e.clientX / width - 1;
    pointer.active = !e.target.closest('a, button');
    pointer.tx = e.clientX;
    pointer.ty = e.clientY;
    if (pointer.strength < .01) {
        pointer.x = pointer.tx;
        pointer.y = pointer.ty;
    }
}
function release() {
    pointer.active = false;
    target = 0;
}
addEventListener('pointermove', track);
document.documentElement.addEventListener('pointerleave', release);
addEventListener('blur', release);
addEventListener('pointercancel', release);
addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') release() });
addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('a, button') ||
        document.body.classList.contains('paused') || e.clientY < height * .4) return;
    track(e);
    if (ripples.length === 4) ripples.shift();
    ripples.push({
        x: e.clientX, y: e.clientY, start: time, front: 0, energy: 1,
        sparks: Array.from({length: 44}, () => ({
            vx: (Math.random() - .5) * radius * 2,
            vy: (.3 + Math.random() * 1.6) * radius,
            size: 1 + Math.random() * 2
        }))
    });
});
addEventListener('resize', resize);
resize();
pause(preference.matches);
document.querySelector('.controls').hidden = false;

// Quiet, slowly beating chords. Audio starts only on an explicit click.
let audio, gain, timer;
sound.onclick = async () => {
    if (!audio) {
        audio = new AudioContext();
        gain = audio.createGain();
        gain.gain.value = 0;
        gain.connect(audio.destination);
        for (const frequency of [110, 110.18, 164.81, 220, 277.18, 329.63, 330]) {
            const tone = audio.createOscillator();
            tone.frequency.value = frequency;
            tone.connect(gain);
            tone.start();
        }
    }
    clearTimeout(timer);
    const on = sound.getAttribute('aria-pressed') !== 'true';
    sound.setAttribute('aria-pressed', String(on));
    sound.querySelector('.label').textContent = on ? 'Sound on' : 'Sound off';
    if (on) await audio.resume();
    gain.gain.setTargetAtTime(on ? .018 : 0, audio.currentTime, on ? .55 : .08);
    if (!on) timer = setTimeout(() => audio.suspend(), 600);
};
