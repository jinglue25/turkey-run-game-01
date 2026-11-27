/* Gobble Dash — original canvas runner. No assets or dependencies. */
(() => {
  'use strict';
  const canvas = document.querySelector('#game');
  const ctx = canvas.getContext('2d');
  const $ = id => document.getElementById(id);
  const W = 1200, H = 650, FLOOR = 500, SCALE = 16, FINISH = 1200;
  const params = new URLSearchParams(location.search);
  const seed = (Number(params.get('seed')) || 15427) >>> 0;
  let randomState = seed;
  function random() {
    randomState += 0x6D2B79F5;
    let n = randomState;
    n = Math.imul(n ^ n >>> 15, n | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  }
  const input = { jump: false, duck: false, left: false, right: false };
  let state, turkey, obstacles, items, particles, time, distance, score, lives;
  let gap, boost, stumble, immunity, shake, combo, bestCombo, hidden, dustTimer;
  let audioContext, previousFrame = null, accumulator = 0;
  let shot = ['start', 'play', 'end'].includes(params.get('shot')) ? params.get('shot') : '';
  const stageNames = ['Farmyard', 'Barn', 'Kitchen'];
  function stageIndex() { return Math.min(2, Math.floor(distance / 400)); }
  function makeWorld() {
    obstacles = []; items = [];
    for (let m = 38; m < 1175; m += 24 + random() * 14) {
      const stage = Math.floor(m / 400);
      const roll = random();
      const type = stage === 0 ? (roll < .62 ? 'hay' : 'fence') :
        stage === 1 ? (roll < .38 ? 'pot' : roll < .7 ? 'hay' : 'knife') :
        (roll < .48 ? 'fire' : roll < .83 ? 'knife' : 'fence');
      obstacles.push({ x: m * SCALE, type, phase: random() * 6.28, hit: false, fall: -1, y: 70 });
      for (let j = 0; j < 3; j++) items.push({ x: (m - 10 + j * 3) * SCALE, y: FLOOR - 90 - Math.sin(j / 2 * Math.PI) * 38, type: 'corn', taken: false });
      if (random() < .16) items.push({ x: (m + 10) * SCALE, y: FLOOR - 135, type: 'feather', taken: false });
    }
  }
  function reset(next = 'play') {
    randomState = seed; makeWorld();
    turkey = { y: FLOOR, vy: 0, grounded: true };
    time = distance = score = boost = stumble = immunity = shake = combo = bestCombo = dustTimer = 0;
    lives = 3; gap = 295; hidden = false; particles = [];
    for (const key of Object.keys(input)) input[key] = false;
    state = next; updateOverlay(); updateHUD();
  }
  function setupShot() {
    if (shot === 'play' || shot === 'end') {
      distance = shot === 'end' ? 1200 : 538;
      score = shot === 'end' ? 4350 : 1780; bestCombo = 12; combo = 6; time = 19;
      gap = 235;
      if (shot === 'play') {
        obstacles = obstacles.filter(o => Math.abs(o.x - distance * SCALE) > 850);
        obstacles.push({x: distance * SCALE + 370, type: 'hay', phase: 0, hit: false, fall: -1, y: 70});
        obstacles.push({x: distance * SCALE + 740, type: 'pot', phase: 0, hit: false, fall: -1, y: 190});
        items = [0, 1, 2, 3].map(i => ({x: distance * SCALE + 140 + i * 58, y: FLOOR - 105 - Math.sin(i) * 25, type: 'corn', taken: false}));
      }
      state = shot === 'end' ? 'escaped' : 'play';
    }
    updateOverlay(); updateHUD();
  }
  function startGame() { initAudio(); shot = ''; reset('play'); }
  function initAudio() {
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === 'suspended') audioContext.resume();
    } catch (_) { /* Audio is optional when a device has no output. */ }
  }
  function sound(type) {
    if (!audioContext) return;
    const t = audioContext.currentTime;
    const count = type === 'corn' ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const osc = audioContext.createOscillator(), gain = audioContext.createGain();
      const start = t + i * .065;
      osc.type = type === 'corn' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(type === 'corn' ? 420 - i * 65 : 120, start);
      osc.frequency.exponentialRampToValueAtTime(type === 'corn' ? 160 : 35, start + .12);
      gain.gain.setValueAtTime(.12, start); gain.gain.exponentialRampToValueAtTime(.001, start + .15);
      osc.connect(gain); gain.connect(audioContext.destination); osc.start(start); osc.stop(start + .16);
    }
  }
  function updateOverlay() {
    const active = state !== 'play';
    $('overlay').hidden = !active;
    $('pause-button').textContent = state === 'paused' ? 'Resume' : 'Pause';
    $('eyebrow').textContent = state === 'start' ? 'A LITTLE BIRD. A BIG GETAWAY.' : state === 'escaped' ? 'FREEDOM TASTES BETTER.' : state === 'caught' ? 'THE CHASE IS OVER.' : 'TAKE A BREATHER.';
    $('overlay-title').innerHTML = state === 'start' ? 'GOBBLE<br><span>DASH</span>' : state === 'escaped' ? 'ESCAPED!' : state === 'caught' ? 'CAUGHT!' : 'PAUSED';
    $('subtitle').textContent = state === 'start' ? 'Turkey Escape' : state === 'escaped' ? 'One turkey. Zero dinners. Hello, forest!' : state === 'caught' ? 'The farmer caught up. Your next great escape awaits.' : 'Your forest getaway can wait a moment.';
    $('instructions').hidden = state !== 'start';
    $('results').hidden = state === 'start' || state === 'paused';
    $('results').textContent = state === 'escaped' ? `Score ${Math.floor(score).toLocaleString()}  ·  Distance 1,200 m  ·  Best combo ${bestCombo}` : `Distance reached ${Math.floor(distance)} m  ·  Score ${Math.floor(score)}  ·  Best combo ${bestCombo}`;
    $('start-button').textContent = state === 'paused' ? 'Keep running' : state === 'start' ? 'Let’s fly the coop' : 'Run it again';
    $('key-hint').textContent = state === 'start' ? 'PRESS SPACE TO START' : state === 'paused' ? 'PRESS P TO RESUME' : 'PRESS R TO RESTART';
    $('overlay').classList.toggle('end', state === 'escaped' || state === 'caught');
  }
  function updateHUD() {
    $('score').textContent = Math.floor(score).toLocaleString();
    $('distance').textContent = Math.max(0, Math.ceil(FINISH - distance)).toLocaleString();
    $('lives').textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives);
    $('lives').setAttribute('aria-label', `${lives} lives remaining`);
    $('stage').textContent = `${stageIndex() + 1} / ${stageNames[stageIndex()]}`;
    $('speed').textContent = `${Math.round(currentSpeed() / SCALE * 3.6)} km/h`;
    $('progress-fill').style.width = `${Math.min(100, distance / FINISH * 100)}%`;
    $('status').textContent = hidden ? 'HIDDEN • Farmer lost your trail!' : gap < 125 ? 'SPOTTED! Keep moving!' : combo > 1 ? `${combo} CORN COMBO` : 'FOREST GATE · 1,200 m';
    $('status').classList.toggle('danger', gap < 125 && !hidden);
  }
  function currentSpeed() {
    if (hidden) return 0;
    return (180 + stageIndex() * 24 + (input.right ? 38 : 0) - (input.left ? 38 : 0) + (boost > 0 ? 45 : 0)) * (stumble > 0 ? .4 : 1);
  }
  function particle(x, y, color, count) {
    for (let i = 0; i < count; i++) particles.push({x, y, vx: -20 - random() * 90, vy: -random() * 95, life: .3 + random() * .35, color});
  }
  function hit(obstacle) {
    if (immunity > 0 || obstacle.hit) return;
    obstacle.hit = true; lives--; immunity = 1.8; stumble = .85; shake = .45; gap -= 88; combo = 0;
    particle(300, turkey.y - 35, '#fff0b5', 16); sound('hit');
    if (lives <= 0 || gap <= 48) finish('caught');
  }
  function finish(result) { state = result; updateHUD(); updateOverlay(); }
  function overlaps(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function hazardBox(o) {
    const x = 300 + o.x - distance * SCALE;
    if (o.type === 'hay') return {x: x - 36, y: FLOOR - 58, w: 72, h: 58};
    if (o.type === 'fence') return {x: x - 28, y: FLOOR - 78, w: 56, h: 78};
    if (o.type === 'knife') return {x: x - 12 + Math.sin(time * 2.2 + o.phase) * 55, y: FLOOR - 135 + Math.cos(time * 2.2 + o.phase) * 37, w: 23, h: 80};
    if (o.type === 'fire') {
      const active = Math.sin(time * 2.6 + o.phase) > -.35;
      return {x: x - 29, y: FLOOR - (active ? 76 : 6), w: 58, h: active ? 76 : 6};
    }
    return {x: x - 25, y: o.y, w: 50, h: 38};
  }
  function update(dt) {
    time += dt;
    boost = Math.max(0, boost - dt); stumble = Math.max(0, stumble - dt);
    immunity = Math.max(0, immunity - dt); shake = Math.max(0, shake - dt);
    hidden = input.duck && turkey.grounded && obstacles.some(o => o.type === 'hay' && !o.hit && Math.abs(o.x - distance * SCALE) < 145);
    const speed = currentSpeed();
    distance += speed * dt / SCALE; score += speed * dt / SCALE * 2;
    gap = Math.min(350, gap + (hidden ? 75 : input.left ? -9 : input.right ? 3 : -1.8) * dt);
    if (gap < 48) { finish('caught'); return; }
    if (distance >= FINISH) { distance = FINISH; finish('escaped'); return; }
    if (input.jump && turkey.grounded && !input.duck) { turkey.vy = -490; turkey.grounded = false; }
    if (!turkey.grounded) {
      turkey.vy += (input.jump && turkey.vy < 0 ? 780 : 1550) * dt;
      turkey.y += turkey.vy * dt;
      if (turkey.y >= FLOOR) { turkey.y = FLOOR; turkey.vy = 0; turkey.grounded = true; }
    }
    const duck = input.duck && turkey.grounded;
    const body = {x: 280, y: turkey.y - (duck ? 31 : 63), w: 43, h: duck ? 30 : 60};
    for (const o of obstacles) {
      const dx = o.x - distance * SCALE;
      if (dx < -150 || dx > 1050) continue;
      if (o.type === 'pot' && dx < 260) { o.fall = Math.max(0, o.fall) + dt; o.y = Math.min(FLOOR - 38, 70 + o.fall * o.fall * 440); }
      if (!(hidden && o.type === 'hay') && overlaps(body, hazardBox(o))) hit(o);
      if (state !== 'play') return;
    }
    for (const item of items) {
      if (item.taken) continue;
      const x = 300 + item.x - distance * SCALE;
      if (overlaps(body, {x: x - 18, y: item.y - 22, w: 36, h: 44})) {
        item.taken = true;
        if (item.type === 'corn') { score += 50; boost = 1.25; gap = Math.min(350, gap + 16); combo++; bestCombo = Math.max(bestCombo, combo); sound('corn'); }
        else { lives = Math.min(3, lives + 1); score += 100; sound('corn'); }
        particle(x, item.y, '#ffdc64', 10);
      }
    }
    dustTimer -= dt;
    if (turkey.grounded && speed > 0 && dustTimer <= 0) { particle(278, FLOOR - 3, '#d9b37c', 2); dustTimer = .09; }
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
    particles = particles.filter(p => p.life > 0);
    updateHUD();
  }
  function rect(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
  function ellipse(x, y, rx, ry, color, angle = 0) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2); ctx.fill(); }
  function line(x, y, x2, y2, color, width = 4) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke(); }
  function label(text, x, y, size, color, align = 'left') { ctx.fillStyle = color; ctx.font = `900 ${size}px system-ui, sans-serif`; ctx.textAlign = align; ctx.fillText(text, x, y); }
  function drawBackground() {
    const stage = stageIndex(), scroll = distance * SCALE;
    rect(0, 0, W, H, ['#f7d899', '#743a35', '#f8e7c6'][stage]);
    if (stage === 0) {
      ellipse(970, 113, 57, 57, '#ffe9ae');
      for (let i = -1; i < 7; i++) {
        const x = i * 260 - scroll * .12 % 260;
        ellipse(x + 130, 387, 240, 105, i % 2 ? '#dbac56' : '#e7bb66');
        rect(x + 50, 300, 12, 145, '#875537');
        ellipse(x + 55, 291, 67, 59, i % 2 ? '#c87537' : '#ba5231');
      }
      const bx = 740 - scroll * .18 % 1800;
      rect(bx, 278, 250, 172, '#b74c3e');
      ctx.fillStyle = '#743b35'; ctx.beginPath(); ctx.moveTo(bx - 22, 278); ctx.lineTo(bx + 125, 184); ctx.lineTo(bx + 272, 278); ctx.fill();
      rect(bx + 88, 343, 75, 107, '#723d32'); line(bx + 90, 345, bx + 160, 447, '#e9b87b', 6);
    } else if (stage === 1) {
      for (let x = -scroll * .22 % 160; x < W; x += 160) {
        rect(x, 0, 7, 500, '#64332e'); rect(x + 16, 0, 2, 500, '#905040');
      }
      rect(0, 145, W, 20, '#512e2b');
      for (let i = -1; i < 5; i++) {
        const x = i * 340 - scroll * .14 % 340;
        rect(x + 65, 213, 124, 135, '#ecc78a'); rect(x + 74, 222, 106, 117, '#e8a35e');
        line(x + 127, 215, x + 127, 345, '#66352e', 8); line(x + 65, 279, x + 190, 279, '#66352e', 8);
      }
      label('BARN  /  WATCH ABOVE', 930, 195, 17, '#edc88f', 'center');
    } else {
      for (let y = 110; y < FLOOR; y += 78) for (let x = -scroll * .16 % 95; x < W; x += 95) {
        rect(x + 2, y + 2, 91, 74, (Math.round(x / 95) + y) % 3 ? '#f0dcb8' : '#e4ccaa');
      }
      rect(0, 145, W, 15, '#bb6b42');
      for (let i = -1; i < 4; i++) {
        const x = i * 420 - scroll * .2 % 420;
        rect(x + 75, 345, 220, 150, '#6f7670'); rect(x + 88, 370, 194, 92, '#333f3c'); rect(x + 105, 386, 160, 57, '#b16b35');
        for (let j = 0; j < 4; j++) ellipse(x + 108 + j * 49, 357, 6, 6, '#f2d38c');
      }
    }
    rect(0, FLOOR, W, 150, stage === 2 ? '#b98459' : '#976238');
    rect(0, FLOOR, W, 9, stage === 2 ? '#ead2a7' : '#e2b15e');
    for (let x = -scroll % 90; x < W; x += 90) rect(x, FLOOR + 35, 33, 5, '#b47b48');
    if (distance > 1130 || state === 'escaped') drawGate(Math.min(1000, 300 + (1200 - distance) * SCALE));
  }
  function drawGate(x) {
    for (let i = 0; i < 5; i++) { rect(x + i * 63 - 90, 155, 24, 345, '#53664a'); ellipse(x + i * 63 - 80, 175, 60, 100, '#526e47'); }
    rect(x - 50, 279, 15, 221, '#493c2b'); rect(x + 133, 279, 15, 221, '#493c2b');
    rect(x - 65, 267, 228, 48, '#eac27b'); label('FOREST • FREEDOM', x + 48, 298, 17, '#3d5139', 'center');
  }
  function drawTurkey(x, y, duck = false, scale = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    const bob = turkey.grounded && state === 'play' && !hidden ? Math.sin(time * 18) * 2 : 0;
    ctx.translate(0, bob); if (duck) ctx.scale(1.12, .6);
    for (let i = 0; i < 7; i++) {
      const a = -2.8 + i * .33;
      const tx = -20 + Math.cos(a) * 24, ty = -33 + Math.sin(a) * 27;
      ellipse(tx, ty, 12, 30, ['#b6492d', '#db7b34', '#efae49'][i % 3], a + Math.PI / 2);
      ellipse(tx - Math.cos(a) * 10, ty - Math.sin(a) * 10, 6, 12, '#66362b', a + Math.PI / 2);
    }
    const stride = turkey.grounded ? Math.sin(time * 19) * 8 : -5;
    line(-7, -13, -12 + stride, 0, '#e6a63a', 5); line(12, -13, 16 - stride, 0, '#e6a63a', 5);
    line(-12 + stride, 0, -3 + stride, 0, '#e6a63a', 4); line(16 - stride, 0, 25 - stride, 0, '#e6a63a', 4);
    ellipse(0, -34, 29, 27, '#82442f'); ellipse(-4, -32, 16, 16, '#b6753c', -.4);
    ellipse(20, -61, 13, 24, '#d5b981', -.2); ellipse(25, -78, 18, 17, '#e8ca8e');
    ellipse(40, -75, 11, 5, '#f2a433'); ellipse(33, -60, 6, 12, '#c84737');
    ellipse(30, -81, 4, 5, '#302d28'); ellipse(31, -83, 1.4, 1.5, '#fff8df');
    ctx.restore();
  }
  function drawFarmer() {
    const x = Math.max(40, 300 - gap), y = FLOOR;
    const stride = hidden ? 0 : Math.sin(time * 12) * 13;
    line(x - 8, y - 40, x - 15 + stride, y, '#394a49', 12); line(x + 9, y - 40, x + 15 - stride, y, '#394a49', 12);
    rect(x - 24, y - 102, 48, 65, '#b85839'); rect(x - 18, y - 91, 36, 57, '#eee0b7');
    line(x + 20, y - 89, x + 45, y - 62, '#e6af76', 11);
    ellipse(x, y - 119, 20, 24, '#e6af76'); ellipse(x + 17, y - 119, 7, 5, '#e6af76');
    rect(x - 22, y - 148, 43, 21, '#6b4e31'); ellipse(x, y - 128, 38, 7, '#b58c45');
    ellipse(x + 8, y - 121, 2.5, 3, '#3b3028');
    line(x + 48, y - 63, x + 54, y - 155, '#67513a', 5);
    for (let i = 0; i < 3; i++) line(x + 43 + i * 10, y - 169, x + 43 + i * 10, y - 146, '#a7aba0', 4);
  }
  function drawHazard(o) {
    const x = 300 + o.x - distance * SCALE;
    if (x < -100 || x > W + 100) return;
    const b = hazardBox(o);
    if (o.type === 'hay') {
      rect(x - 38, FLOOR - 59, 76, 59, '#e7b84f'); rect(x - 31, FLOOR - 52, 62, 44, '#f3cb63');
      line(x - 18, FLOOR - 59, x - 18, FLOOR, '#b37d36', 5); line(x + 18, FLOOR - 59, x + 18, FLOOR, '#b37d36', 5);
      for (let i = 0; i < 4; i++) line(x - 32, FLOOR - 13 - i * 10, x + 31, FLOOR - 18 - i * 10, '#d5a344', 2);
    } else if (o.type === 'fence') {
      rect(x - 32, FLOOR - 83, 12, 83, '#ebe0b6'); rect(x + 20, FLOOR - 83, 12, 83, '#ebe0b6');
      rect(x - 36, FLOOR - 64, 72, 12, '#f8eac4'); rect(x - 36, FLOOR - 28, 72, 12, '#f8eac4');
    } else if (o.type === 'knife') {
      line(x, 100, b.x + 12, b.y, '#4c4136', 4); rect(b.x + 4, b.y - 22, 14, 27, '#693a2e');
      rect(b.x, b.y, 23, 70, '#e4e7d7'); rect(b.x + 16, b.y + 5, 7, 63, '#acb9b2');
      label('!', x, 88, 26, '#cf5a35', 'center');
    } else if (o.type === 'fire') {
      rect(x - 38, FLOOR - 8, 76, 12, '#4c4a40');
      if (b.h > 6) for (let i = 0; i < 4; i++) {
        ellipse(x - 24 + i * 16, FLOOR - 30, 14, 35 + Math.sin(time * 14 + i) * 9, '#e8642e');
        ellipse(x - 24 + i * 16, FLOOR - 16, 7, 22, '#ffcd55');
      }
    } else {
      rect(b.x, b.y, 50, 33, '#657b7b'); ellipse(x, b.y + 3, 26, 7, '#b5c1b2');
      line(x - 32, b.y + 8, x + 32, b.y + 8, '#445957', 5);
      if (o.fall < 0) label('↓', x, b.y - 18, 30, '#f6c36a', 'center');
    }
  }
  function drawItem(item) {
    if (item.taken) return;
    const x = 300 + item.x - distance * SCALE, y = item.y;
    if (x < -30 || x > W + 30) return;
    if (item.type === 'feather') {
      ellipse(x, y, 9, 24, '#ffe794', .5); line(x - 9, y + 25, x + 8, y - 19, '#c4872c', 3);
      ellipse(x, y, 20, 30, '#ffe69b30');
    } else {
      ellipse(x - 5, y + 8, 7, 15, '#5c803e', -.4); ellipse(x + 5, y + 8, 7, 15, '#789746', .4);
      ellipse(x, y - 3, 9, 18, '#ffcd48');
      for (let i = -1; i < 2; i++) for (let j = 0; j < 4; j++) ellipse(x + i * 5, y - 14 + j * 7, 2, 2.5, '#ffe994');
    }
  }
  function render() {
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.save();
    if (shake > 0) ctx.translate(Math.sin(time * 91) * shake * 14, Math.cos(time * 83) * shake * 9);
    drawBackground();
    for (const item of items) drawItem(item);
    drawFarmer();
    if (!(immunity > 0 && Math.floor(time * 12) % 2)) drawTurkey(300, turkey.y, input.duck && turkey.grounded);
    for (const o of obstacles) drawHazard(o);
    for (const p of particles) ellipse(p.x, p.y, Math.max(1, p.life * 8), Math.max(1, p.life * 5), p.color);
    if (hidden) label('SHHH…', 300, turkey.y - 95, 20, '#fff2c0', 'center');
    if (gap < 125 && !hidden && state === 'play' && Math.sin(time * 9) > 0) label('SPOTTED!', 300, 220, 36, '#fbe1a0', 'center');
    if (state === 'start') {
      rect(0, 0, W, H, '#302e1a20');
      drawTurkey(915, 480, false, 2.7);
      label('DINNER? NO THANKS.', 910, 570, 21, '#61462d', 'center');
    }
    ctx.restore();
  }
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); render();
  }
  function frame(timestamp) {
    const dt = previousFrame === null ? 0 : Math.min(.1, (timestamp - previousFrame) / 1000);
    previousFrame = timestamp;
    if (state === 'play' && !shot) {
      accumulator += dt;
      while (accumulator >= 1 / 120 && state === 'play') { update(1 / 120); accumulator -= 1 / 120; }
    } else accumulator = 0;
    render(); requestAnimationFrame(frame);
  }
  function togglePause() {
    if (state === 'play' || state === 'paused') { shot = ''; state = state === 'play' ? 'paused' : 'play'; updateOverlay(); }
  }
  const keys = {Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', ArrowDown: 'duck', KeyS: 'duck', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'};
  window.addEventListener('keydown', event => {
    if (keys[event.code] || ['KeyP', 'KeyR'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'Space' && state === 'start') startGame();
    if (event.code === 'KeyR' && ['caught', 'escaped'].includes(state)) startGame();
    if (event.code === 'KeyP') togglePause();
    if (keys[event.code]) { initAudio(); if (shot === 'play') shot = ''; input[keys[event.code]] = true; }
  });
  window.addEventListener('keyup', event => { if (keys[event.code]) input[keys[event.code]] = false; });
  window.addEventListener('blur', () => { for (const key of Object.keys(input)) input[key] = false; if (state === 'play' && !shot) togglePause(); });
  for (const button of document.querySelectorAll('[data-action]')) {
    button.addEventListener('pointerdown', event => {
      event.preventDefault(); initAudio(); button.setPointerCapture(event.pointerId);
      if (state === 'start') startGame();
      if (shot === 'play') shot = '';
      input[button.dataset.action] = true; button.classList.add('pressed');
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, () => { input[button.dataset.action] = false; button.classList.remove('pressed'); });
  }
  $('start-button').addEventListener('click', () => state === 'paused' ? togglePause() : startGame());
  $('pause-button').addEventListener('click', togglePause);
  window.addEventListener('resize', resize);
  reset('start'); setupShot(); resize(); requestAnimationFrame(frame);
})();
