'use strict';
/* СЛОВИ ЗВЕЗДУ — 30-секундная аркада на реакцию. Чистая логика + canvas-арена. */

var BEST_KEY = 'catch-best';
var TOP_KEY = 'catch-top5';
var SHARED_KEY = 'mini-shared-v1';
var RUN_SECONDS = 30;

function rankForScore(score) {
  if (score >= 650) return 'Легенда';
  if (score >= 350) return 'Снайпер звёзд';
  if (score >= 150) return 'Меткий глаз';
  return 'Новичок';
}
function starsEarned(score) { return Math.floor(score / 25); }
function multiplierForCombo(combo) { return Math.min(5, 1 + Math.floor(combo / 5)); }
/* Детерминированный ГСЧ для «забега дня»: у всех одинаковые звёзды в этот день. */
function seededRandom(seed) {
  var a = seed >>> 0;
  return function () {
    a += 0x6D2B79F5;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function dailySeedForDate(key) {
  var h = 2166136261;
  for (var i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
var DIFFICULTIES = {
  easy:   { label: 'Спокойно', speed: 0.75, interval: 1.25 },
  normal: { label: 'Нормально', speed: 1, interval: 1 },
  fast:   { label: 'Быстро', speed: 1.35, interval: 0.78 }
};
function difficultyParams(name) { return DIFFICULTIES[name] || DIFFICULTIES.normal; }
function winnerLabel(a, b) {
  if (a === b) return 'Ничья!';
  return a > b ? 'Победил 🔵 Игрок 1' : 'Победил 🔴 Игрок 2';
}
if (typeof window !== 'undefined') {
  window.__catchLogic = { rankForScore: rankForScore, starsEarned: starsEarned, multiplierForCombo: multiplierForCombo, RUN_SECONDS: RUN_SECONDS,
    seededRandom: seededRandom, dailySeedForDate: dailySeedForDate, difficultyParams: difficultyParams, winnerLabel: winnerLabel };
}

(function () {
  if (typeof document === 'undefined') return;
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('game'), ctx = canvas.getContext('2d');
  var wrap = $('arenaWrap');
  var W = 0, H = 0, DPR = 1;

  var state = 'menu'; /* menu | countdown | playing | paused | finished */
  var orbs = [], parts = [], pops = [];
  var score = 0, combo = 0, comboTimer = 0, timeLeft = RUN_SECONDS;
  var bestCombo = 0, clicks = 0, hits = 0, exactCount = 0, feverOn = false;
  var caught = 0, goldCaught = 0, chipsHit = 0;
  var countT = 0, countShown = 4;
  var spawnTimer = 0, lastTs = 0, lastWholeSec = RUN_SECONDS, awarded = false;
  var soundOn = true;
  try { soundOn = localStorage.getItem('mini-sound') !== 'off'; } catch (e) {}
  var rng = Math.random; /* в забеге дня заменяется на seededRandom */
  var dailyMode = false;
  var partyMode = false;
  try { partyMode = localStorage.getItem('catch-party') === 'on'; } catch (e) {}
  var pScore = [0, 0, 0]; /* 1 и 2 — игроки режима вечеринки */
  var magnetLeft = 0, shieldOn = false;
  var lastPointer = { x: -999, y: -999 };
  var hitStopLeft = 0;
  var disco = false, discoInt = null, discoStep = 0;
  var meteors = [];
  var difficulty = 'normal';
  try { difficulty = localStorage.getItem('catch-difficulty') || 'normal'; } catch (e) {}
  if (!DIFFICULTIES[difficulty]) difficulty = 'normal';

  function loadBest() { try { return parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) { return 0; } }
  function loadTop() {
    try { var t = JSON.parse(localStorage.getItem(TOP_KEY) || '[]'); return Array.isArray(t) ? t : []; } catch (e) { return []; }
  }
  function saveTopEntry(name, pts) {
    var top = loadTop();
    top.push({ name: (name || 'Звездочёт').slice(0, 14), score: pts, date: new Date().toISOString().slice(0, 10) });
    top.sort(function (a, b) { return b.score - a.score; });
    top = top.slice(0, 5);
    try { localStorage.setItem(TOP_KEY, JSON.stringify(top)); } catch (e) {}
    return top;
  }
  function loadStars() { try { return (JSON.parse(localStorage.getItem(SHARED_KEY) || '{}').stars) || 0; } catch (e) { return 0; } }
  function addStars(n) {
    var shared = {};
    try { shared = JSON.parse(localStorage.getItem(SHARED_KEY) || '{}'); } catch (e) {}
    shared.stars = Math.max(0, (shared.stars || 0) + n);
    try { localStorage.setItem(SHARED_KEY, JSON.stringify(shared)); } catch (e) {}
    $('purseVal').textContent = shared.stars;
    return shared.stars;
  }
  function readShared() {
    try { return JSON.parse(localStorage.getItem(SHARED_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function writeShared(obj) {
    try { localStorage.setItem(SHARED_KEY, JSON.stringify(obj)); } catch (e) {}
    $('purseVal').textContent = obj.stars || 0;
  }
  function markVisit() {
    var sh = readShared();
    var d = new Date();
    var today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    sh.visitDays = sh.visitDays || [];
    if (sh.visitDays.indexOf(today) < 0) { sh.visitDays.push(today); sh.visitDays = sh.visitDays.slice(-30); writeShared(sh); }
  }
  var CATCH_ACHIEVEMENTS = [
    { id: 'score100', label: 'Первая сотня очков' },
    { id: 'score500', label: '500 очков за забег' },
    { id: 'combo20',  label: 'Серия из 20 попаданий' },
    { id: 'gold3',    label: '3 золотые звезды за забег' },
    { id: 'runs10',   label: '10 забегов сыграно' },
    { id: 'exact5',   label: '5 точных попаданий' },
    { id: 'disco1',   label: 'Диско-режим: секретный код' },
    { id: 'party1',   label: 'Вечеринка: забег вдвоём' }
  ];
  function showToast(text) {
    var t = $('toast'); if (!t) return;
    t.textContent = text; t.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { t.classList.remove('show'); }, 3400);
  }
  function unlock(id) {
    var sh = readShared();
    sh.achievements = sh.achievements || [];
    if (sh.achievements.indexOf(id) >= 0) return;
    sh.achievements.push(id);
    writeShared(sh);
    var a = CATCH_ACHIEVEMENTS.filter(function (x) { return x.id === id; })[0];
    if (a) showToast('🏆 Достижение: ' + a.label);
    sfx.gold();
  }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 12); } catch (e) {} }

  /* Локальная телеметрия плейтеста: события только в браузере игрока, экспорт — с хаба. */
  var TELE_KEY = 'mini-telemetry-v1';
  var REF = '';
  try {
    REF = (new URLSearchParams(location.search).get('ref') || localStorage.getItem('mini-ref') || '').slice(0, 24);
    if (REF) localStorage.setItem('mini-ref', REF);
  } catch (e) {}
  var lastRunEndTs = 0;
  function tele(type, data) {
    try {
      var t = JSON.parse(localStorage.getItem(TELE_KEY) || '{"events":[],"visits":[]}');
      var d = new Date();
      var day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (type === 'visit' && t.visits.indexOf(day) < 0) t.visits.push(day);
      var ev = { t: Date.now(), day: day, type: type, game: 'catch', ref: REF || undefined };
      if (data) for (var k in data) ev[k] = data[k];
      t.events.push(ev);
      t.events = t.events.slice(-500);
      localStorage.setItem(TELE_KEY, JSON.stringify(t));
    } catch (e) {}
  }
  function renderTop(el, top) {
    el.innerHTML = '';
    top.forEach(function (e) {
      var li = document.createElement('li');
      li.textContent = e.name + ' — ' + e.score + (e.date ? ' · ' + e.date : '');
      el.appendChild(li);
    });
  }
  function refreshMeta() {
    var best = loadBest();
    $('bestVal').textContent = best > 0 ? best : '—';
    $('purseVal').textContent = loadStars();
    var top = loadTop();
    if (top.length) { $('topBox').hidden = false; renderTop($('topList'), top); }
    var dl = $('dailyLine');
    if (dl) {
      var sh = readShared();
      var tk = todayKey();
      dl.textContent = (sh.dailyBest && sh.dailyBest.date === tk)
        ? '🌅 Забег дня: лучший сегодня — ' + sh.dailyBest.score + ' очков. Звёзды у всех одинаковые!'
        : '🌅 Забег дня: сегодня все ловят одни и те же звёзды. Станьте первым!';
    }
    document.querySelectorAll('.diff-btn').forEach(function (b) {
      b.classList.toggle('sel', b.getAttribute('data-diff') === difficulty);
    });
  }

  /* звук */
  var actx = null;
  function tone(freq, dur, type, vol, slideTo) {
    if (!soundOn) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime;
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  var sfx = {
    star: function (c) { tone(560 + Math.min(c, 14) * 45, 0.13, 'triangle', 0.14); },
    gold: function () { tone(990, 0.16, 'triangle', 0.16); setTimeout(function () { tone(1320, 0.2, 'triangle', 0.14); }, 80); },
    chip: function () { tone(160, 0.28, 'sawtooth', 0.16, 55); },
    moon: function () { tone(740, 0.3, 'sine', 0.12, 1180); },
    tick: function () { tone(880, 0.07, 'square', 0.06); },
    finish: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.24, 'triangle', 0.14); }, i * 115); }); }
  };
  $('soundBtn').addEventListener('click', function () {
    soundOn = !soundOn;
    try { localStorage.setItem('mini-sound', soundOn ? 'on' : 'off'); } catch (e) {}
    $('soundBtn').textContent = soundOn ? '🔊' : '🔇';
    $('soundBtn').setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    $('soundBtn').setAttribute('aria-label', soundOn ? 'Выключить звук' : 'Включить звук');
    if (soundOn) sfx.star(3);
  });
  $('soundBtn').textContent = soundOn ? '🔊' : '🔇';
  document.addEventListener('pointerdown', function () {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) {}
  }, { once: true });

  var bgStars = [];
  function resize() {
    var rect = wrap.getBoundingClientRect();
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(280, rect.width); H = Math.max(300, rect.height);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    bgStars = [];
    for (var i = 0; i < 26; i++) bgStars.push({ fx: ((i * 137.5) % 1000) / 1000, fy: ((i * 89.3) % 1000) / 1000 * 0.6, ph: i * 1.37 });
  }
  window.addEventListener('resize', resize);
  resize();

  function spawnOrb() {
    var progress = 1 - timeLeft / RUN_SECONDS; /* 0..1 */
    var diff = difficultyParams(difficulty);
    var roll = rng();
    var goldChance = feverOn ? 0.30 : 0.10; /* золотая лихорадка в последние 5 секунд */
    var type = 'star';
    if (roll < goldChance) type = 'gold';
    else if (roll < goldChance + 0.12) type = 'chip';
    else if (roll < goldChance + 0.16) type = 'moon';
    else if (roll < goldChance + 0.20) type = 'magnet'; /* 🧲 тянет звёзды к курсору 5 сек */
    else if (roll < goldChance + 0.23) type = 'shield'; /* 🛡️ поглощает одну бомбу */
    var big = type === 'gold';
    var r = big ? 30 : type === 'moon' ? 26 : type === 'chip' ? 24 : 22 + rng() * 8;
    var speed = (0.55 + progress * 1.5) * diff.speed * (big ? 1.45 : 1) * (type === 'chip' ? 1.15 : 1);
    var ang = rng() * Math.PI * 2;
    orbs.push({
      type: type, r: r,
      x: 30 + rng() * Math.max(10, W - 60),
      y: 30 + rng() * Math.max(10, H - 140),
      vx: Math.cos(ang) * speed * 55, vy: Math.sin(ang) * speed * 55 - 12,
      life: 0, ttl: type === 'gold' ? 1500 : 2100 + rng() * 700,
      wob: rng() * 6.28, trail: []
    });
  }
  function burst(x, y, color, n) {
    for (var i = 0; i < (n || 12); i++) {
      var a = Math.random() * 6.28, sp = 40 + Math.random() * 150;
      parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0, ttl: 420 + Math.random() * 300, color: color, r: 2 + Math.random() * 3.5 });
    }
  }
  function popup(x, y, text, color) { pops.push({ x: x, y: y, text: text, color: color, life: 0, ttl: 850 }); }

  /* Спрайты шаров предрендерятся один раз (144px, внутренний r=40):
     в кадре — только drawImage, без градиентов на каждый шар. */
  var SPRITE_R = 40, SPRITE_SIZE = 144;
  var sprites = {};
  function roundRectOn(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function drawStarOn(g, cx, cy, spikes, outer, inner, fill) {
    var rot = Math.PI / 2 * 3, step = Math.PI / spikes, x, y;
    g.beginPath(); g.moveTo(cx, cy - outer);
    for (var i = 0; i < spikes; i++) {
      x = cx + Math.cos(rot) * outer; y = cy + Math.sin(rot) * outer; g.lineTo(x, y); rot += step;
      x = cx + Math.cos(rot) * inner; y = cy + Math.sin(rot) * inner; g.lineTo(x, y); rot += step;
    }
    g.lineTo(cx, cy - outer); g.closePath();
    g.fillStyle = fill; g.fill();
  }
  function makeSprites() {
    function base() {
      var cv = document.createElement('canvas');
      cv.width = cv.height = SPRITE_SIZE;
      return [cv, cv.getContext('2d')];
    }
    var C = SPRITE_SIZE / 2;
    /* звезда и золото */
    ['star', 'gold'].forEach(function (type) {
      var gold = type === 'gold';
      var pair = base(), cv = pair[0], g = pair[1];
      var grad = g.createRadialGradient(C - 12, C - 12, 8, C, C, 68);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.45, gold ? '#FFE27A' : '#FFC53D');
      grad.addColorStop(1, gold ? '#FF950000' : '#F59E0B00');
      g.fillStyle = grad; g.beginPath(); g.arc(C, C, 68, 0, 6.29); g.fill();
      drawStarOn(g, C, C, 5, SPRITE_R * 1.02, SPRITE_R * 0.48, gold ? '#FFB800' : '#FFC53D');
      g.strokeStyle = '#141B38'; g.lineWidth = 2.5; g.stroke();
      sprites[type] = cv;
    });
    /* луна */
    (function () {
      var pair = base(), cv = pair[0], g = pair[1];
      var grad = g.createRadialGradient(C - 12, C - 12, 8, C, C, 60);
      grad.addColorStop(0, '#FFFFFF'); grad.addColorStop(0.5, '#7DD3FC'); grad.addColorStop(1, '#2563EB00');
      g.fillStyle = grad; g.beginPath(); g.arc(C, C, 58, 0, 6.29); g.fill();
      g.fillStyle = '#DBEAFE'; g.beginPath(); g.arc(C, C, 33, 0, 6.29); g.fill();
      g.fillStyle = '#2563EB'; g.beginPath(); g.arc(C + 14, C - 5, 27, 0, 6.29); g.fill();
      sprites.moon = cv;
    })();
    /* магнит и щит */
    [['magnet', '#FF8FAB', '#FF6B57', '🧲'], ['shield', '#7DD3FC', '#2563EB', '🛡️']].forEach(function (def) {
      var pair = base(), cv = pair[0], g = pair[1];
      var grad = g.createRadialGradient(C - 12, C - 12, 8, C, C, 60);
      grad.addColorStop(0, '#FFFFFF'); grad.addColorStop(0.55, def[1]); grad.addColorStop(1, '#00000000');
      g.fillStyle = grad; g.beginPath(); g.arc(C, C, 58, 0, 6.29); g.fill();
      g.fillStyle = def[2]; g.beginPath(); g.arc(C, C, 36, 0, 6.29); g.fill();
      g.strokeStyle = '#141B38'; g.lineWidth = 3; g.stroke();
      g.font = '46px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(def[3], C, C + 2);
      sprites[def[0]] = cv;
    });
    /* бомба */
    (function () {
      var pair = base(), cv = pair[0], g = pair[1];
      g.fillStyle = '#141B38'; g.strokeStyle = '#FF3B30'; g.lineWidth = 4;
      roundRectOn(g, C - 40, C - 40, 80, 80, 9); g.fill(); g.stroke();
      g.fillStyle = '#FF3B30'; g.font = '900 46px Nunito, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('✕', C, C + 2);
      sprites.chip = cv;
    })();
  }
  makeSprites();

  function drawOrb(o, now) {
    var fade = 1;
    if (o.life > o.ttl - 320) fade = Math.max(0.15, (o.ttl - o.life) / 320);
    var pulse = 1 + Math.sin(now / 160 + o.wob) * 0.09;
    var r = o.r * pulse * fade;
    var spr = sprites[o.type] || sprites.star;
    var size = r * (SPRITE_SIZE / SPRITE_R);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(o.x, o.y);
    if (o.type === 'chip') ctx.rotate(Math.sin(now / 500 + o.wob) * 0.25);
    ctx.drawImage(spr, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  var hudCache = '';
  function updateHud() {
    /* DOM пишем только когда изменилось — updateHud зовётся каждый кадр */
    var mult = multiplierForCombo(combo);
    var whole = Math.ceil(Math.max(0, timeLeft));
    var key = score + '|' + combo + '|' + whole + '|' + (feverOn && state === 'playing' ? 1 : 0) + '|' + state;
    $('timeFill').style.width = Math.max(0, (timeLeft / RUN_SECONDS) * 100) + '%'; /* полоса — плавно каждый кадр */
    var cf = $('comboFill');
    if (cf) cf.style.width = (comboTimer > 0 ? Math.max(0, comboTimer / 1400 * 100) : 0) + '%';
    if (key === hudCache) return;
    hudCache = key;
    $('scoreVal').textContent = score;
    $('comboVal').textContent = '×' + mult + (combo > 0 ? ' · ' + combo : '');
    $('comboCell').classList.toggle('hot', mult > 1);
    $('timeFill').style.width = Math.max(0, (timeLeft / RUN_SECONDS) * 100) + '%';
    $('timeText').textContent = whole + ' сек' + (feverOn && state === 'playing' ? ' · золотая лихорадка!' : '');
    $('timeBarWrap').setAttribute('aria-valuenow', whole);
    $('timeBarWrap').classList.toggle('low', timeLeft <= 5.5 && state === 'playing');
    $('timeBarWrap').classList.toggle('fever', feverOn && state === 'playing');
    var live = $('liveScore');
    if (live && score > 0 && score % 100 < 30) live.textContent = 'Счёт ' + score;
  }

  function hitAt(px, py) {
    if (state === 'countdown') { countT = 0; return; } /* тап пропускает отсчёт: рестарт без трения */
    if (state !== 'playing') return;
    /* ближайший в радиусе + ближайший вообще (для «мимо на волосок») */
    var best = null, bestD = 1e9, nearD = 1e9;
    for (var i = 0; i < orbs.length; i++) {
      var o = orbs[i];
      var d = Math.hypot(o.x - px, o.y - py);
      if (d < nearD) nearD = d;
      if (d <= o.r + 16 && d < bestD) { best = o; bestD = d; }
    }
    clicks += 1;
    if (!best) {
      if (nearD <= 58 && combo > 0) {
        var nearPhrases = ['Мимо на волосок!', 'Так близко!', 'Ещё чуть-чуть!', 'Пальцем в небо — но близко!'];
        popup(px, py, nearPhrases[Math.floor(Math.random() * nearPhrases.length)], '#BFE9FF'); /* серия жива: промах почти в цель */
      } else { combo = 0; comboTimer = 0; }
      updateHud(); return;
    }
    hits += 1;
    var exact = bestD <= best.r * 0.45; /* попадание точно в центр */
    if (exact && (best.type === 'star' || best.type === 'gold')) exactCount += 1;
    orbs.splice(orbs.indexOf(best), 1);
    combo += 1; comboTimer = 1400;
    if (combo > bestCombo) bestCombo = combo;
    var mult = multiplierForCombo(combo);
    var player = partyMode ? (px < W / 2 ? 1 : 2) : 1;
    var pfx = partyMode ? (player === 1 ? '🔵 ' : '🔴 ') : '';
    if (best.type === 'chip') {
      if (shieldOn) {
        shieldOn = false;
        burst(best.x, best.y, '#7DD3FC', 20);
        popup(best.x, best.y, pfx + 'Щит спас! 🛡️', '#7DD3FC');
        sfx.moon(); buzz(18);
      } else {
        chipsHit += 1;
        combo = 0; comboTimer = 0;
        score = Math.max(0, score - 30);
        pScore[player] = Math.max(0, pScore[player] - 30);
        burst(best.x, best.y, '#FF3B30', 18);
        popup(best.x, best.y, pfx + 'БУМ! −30', '#FF6B57');
        sfx.chip(); buzz(35);
        wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
        var fl = $('flash'); fl.classList.add('on'); setTimeout(function () { fl.classList.remove('on'); }, 90);
      }
    } else if (best.type === 'magnet') {
      magnetLeft = 5000;
      burst(best.x, best.y, '#FF8FAB', 16);
      popup(best.x, best.y, pfx + 'МАГНИТ! Звёзды тянутся к вам 🧲', '#FF8FAB');
      sfx.moon(); buzz(12);
    } else if (best.type === 'shield') {
      shieldOn = true;
      burst(best.x, best.y, '#7DD3FC', 16);
      popup(best.x, best.y, pfx + 'ЩИТ! Следующая бомба — мимо 🛡️', '#7DD3FC');
      sfx.moon(); buzz(12);
    } else if (best.type === 'gold') {
      var pts = Math.round(50 * mult * (feverOn ? 2 : 1) * (exact ? 1.5 : 1));
      score += pts; pScore[player] += pts; goldCaught += 1; caught += 1;
      hitStopLeft = 65; /* микро-стоп кадра: золото ощущается */
      burst(best.x, best.y, '#FFC53D', 22);
      popup(best.x, best.y, pfx + (exact ? 'ТОЧНО! ' : '') + '+' + pts + (mult > 1 ? ' ×' + mult : '') + (feverOn ? ' 🔥' : ''), '#FFE27A');
      sfx.gold(); buzz(14);
    } else if (best.type === 'moon') {
      timeLeft = Math.min(RUN_SECONDS + 3, timeLeft + 3);
      caught += 1;
      burst(best.x, best.y, '#7DD3FC', 16);
      popup(best.x, best.y, '+3 сек!', '#7DD3FC');
      sfx.moon(); buzz(10);
    } else {
      var pts2 = Math.round(10 * mult * (exact ? 1.5 : 1));
      score += pts2; pScore[player] += pts2; caught += 1;
      burst(best.x, best.y, '#FFC53D', exact ? 20 : 12);
      popup(best.x, best.y, pfx + (exact ? 'ТОЧНО! ' : '') + '+' + pts2 + (mult > 1 ? ' ×' + mult : ''), '#FFC53D');
      sfx.star(combo); buzz(8);
    }
    updateHud();
  }
  canvas.addEventListener('pointerdown', function (e) {
    var rect = canvas.getBoundingClientRect();
    hitAt(e.clientX - rect.left, e.clientY - rect.top);
    if (e.cancelable) e.preventDefault();
  });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  canvas.addEventListener('pointermove', function (e) {
    var rect = canvas.getBoundingClientRect();
    lastPointer.x = e.clientX - rect.left;
    lastPointer.y = e.clientY - rect.top;
  });
  $('partyBtn').addEventListener('click', function () {
    partyMode = !partyMode;
    try { localStorage.setItem('catch-party', partyMode ? 'on' : 'off'); } catch (e) {}
    $('partyBtn').classList.toggle('sel', partyMode);
    $('partyBtn').textContent = partyMode ? '👥 Два игрока: ВКЛ' : '👥 Два игрока';
    sfx.star(2);
  });
  if (partyMode) { $('partyBtn').classList.add('sel'); $('partyBtn').textContent = '👥 Два игрока: ВКЛ'; }
  document.querySelectorAll('.diff-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      difficulty = b.getAttribute('data-diff');
      try { localStorage.setItem('catch-difficulty', difficulty); } catch (e) {}
      refreshMeta();
      sfx.star(2);
    });
  });

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function startGame(daily) {
    dailyMode = !!daily;
    rng = dailyMode ? seededRandom(dailySeedForDate(todayKey())) : Math.random;
    score = 0; combo = 0; comboTimer = 0; timeLeft = RUN_SECONDS;
    bestCombo = 0; clicks = 0; hits = 0; exactCount = 0; feverOn = false;
    pScore = [0, 0, 0]; magnetLeft = 0; shieldOn = false; hitStopLeft = 0;
    caught = 0; goldCaught = 0; chipsHit = 0;
    orbs = []; parts = []; pops = [];
    spawnTimer = 0; lastWholeSec = RUN_SECONDS; awarded = false;
    $('menuOverlay').hidden = true;
    $('finishOverlay').hidden = true;
    $('pauseOverlay').hidden = true;
    state = 'countdown';
    countT = 2100; countShown = 4;
    var ct = $('countText');
    if (ct) { ct.hidden = false; ct.textContent = '3'; }
    var pb = $('pauseBtn'); if (pb) pb.hidden = false;
    for (var i = 0; i < 3; i++) spawnOrb();
    updateHud();
    sfx.tick();
    if (lastRunEndTs && Date.now() - lastRunEndTs < 15000) tele('retry', { daily: dailyMode, party: partyMode, diff: difficulty });
    tele('run_start', { daily: dailyMode, party: partyMode, diff: difficulty });
  }
  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      $('pauseOverlay').hidden = false;
    } else if (state === 'paused') {
      state = 'playing';
      $('pauseOverlay').hidden = true;
      lastTs = 0;
    }
  }
  function finishGame() {
    state = 'finished';
    lastRunEndTs = Date.now();
    tele('run_end', { score: score, caught: caught, gold: goldCaught, bestCombo: bestCombo, daily: dailyMode, party: partyMode });
    orbs = [];
    var earned = starsEarned(score);
    if (!awarded) { addStars(earned); awarded = true; }
    var best = loadBest();
    if (score > best) { try { localStorage.setItem(BEST_KEY, String(score)); } catch (e) {} }
    $('rankTitle').textContent = rankForScore(score);
    $('finalScore').textContent = score;
    var accuracy = clicks > 0 ? Math.round(hits / clicks * 100) : 0;
    $('finalStats').textContent = 'Поймано звёзд: ' + caught + ' (золотых: ' + goldCaught + ')' +
      (chipsHit ? ' · бомб: ' + chipsHit : '') +
      ' · лучшая серия: ' + bestCombo + ' · точность: ' + accuracy + '% · точных: ' + exactCount +
      '. Рекорд: ' + Math.max(best, score) + '.';
    $('earnedLine').textContent = '★ ПУФу начислено +' + earned + ' звёздочек — загляните в магазин нарядов.';
    if (clicks > 0 && accuracy === 100 && caught >= 20) {
      addStars(5);
      $('earnedLine').textContent += ' Идеальный забег без промахов! +5 ★ бонусом 🎯';
      tele('perfect_run', { score: score });
    }
    var sh = readShared();
    sh.catchStats = sh.catchStats || { runs: 0, gold: 0, totalScore: 0, bestCombo: 0 };
    sh.catchStats.runs += 1;
    sh.catchStats.gold += goldCaught;
    sh.catchStats.totalScore += score;
    if (bestCombo > (sh.catchStats.bestCombo || 0)) sh.catchStats.bestCombo = bestCombo;
    if (dailyMode) {
      var tk = todayKey();
      if (!sh.dailyBest || sh.dailyBest.date !== tk || score > sh.dailyBest.score) {
        sh.dailyBest = { date: tk, score: Math.max(score, (sh.dailyBest && sh.dailyBest.date === tk) ? sh.dailyBest.score : 0) };
      }
      $('earnedLine').textContent += ' Забег дня: ' + score + ' (лучший сегодня: ' + sh.dailyBest.score + '). У всех сегодня одинаковые звёзды!';
    }
    writeShared(sh);
    if (score >= 100) unlock('score100');
    if (score >= 500) unlock('score500');
    if (bestCombo >= 20) unlock('combo20');
    if (goldCaught >= 3) unlock('gold3');
    if (sh.catchStats.runs >= 10) unlock('runs10');
    if (exactCount >= 5) unlock('exact5');
    if (partyMode) {
      $('finalStats').textContent += ' · 🔵 Игрок 1: ' + pScore[1] + ' · 🔴 Игрок 2: ' + pScore[2] + ' — ' + winnerLabel(pScore[1], pScore[2]) + '.';
      unlock('party1');
    }
    var liveFin = $('liveScore'); if (liveFin) liveFin.textContent = 'Забег окончен. Счёт ' + score + '. ' + rankForScore(score);
    var prevName = '';
    try { prevName = localStorage.getItem('catch-name') || ''; } catch (e) {}
    $('nameInput').value = prevName;
    $('finishOverlay').hidden = false;
    if (window.matchMedia && window.matchMedia('(pointer:fine)').matches) {
      try { $('nameInput').focus({ preventScroll: true }); } catch (e) {}
    }
    refreshMeta();
    var top = loadTop();
    if (top.length) renderTop($('topList2'), top);
    sfx.finish();
    updateHud();
  }
  $('startBtn').addEventListener('click', function () { startGame(false); });
  $('dailyBtn').addEventListener('click', function () { startGame(true); });
  $('againBtn').addEventListener('click', function () { startGame(dailyMode); });
  $('nameInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); saveNameAndShare(false); }
  });
  function saveNameAndShare(share) {
    var name = $('nameInput').value.trim() || 'Звездочёт';
    try { localStorage.setItem('catch-name', name); } catch (e) {}
    var top = saveTopEntry(name, score);
    renderTop($('topList2'), top);
    refreshMeta();
    updateHud();
    if (share) doShare();
  }
  $('shareBtn').addEventListener('click', function () { tele('share_click', { via: 'card', score: score }); saveNameAndShare(true); });
  $('pauseBtn').addEventListener('click', function () { togglePause(); });
  $('resumeBtn').addEventListener('click', function () { togglePause(); });
  $('restartBtn2').addEventListener('click', function () { startGame(dailyMode); });
  $('copyBtn2').addEventListener('click', function () {
    var tier = score >= 650 ? 5 : score >= 350 ? 4 : score >= 150 ? 3 : score >= 50 ? 2 : 1;
    var starsRow = '⭐'.repeat(tier) + '☆'.repeat(5 - tier);
    var text = 'СЛОВИ ЗВЕЗДУ ' + starsRow + ' ' + score + '\n' +
      rankForScore(score) + ' · звёзд: ' + caught + ' · серия: ' + bestCombo + (dailyMode ? ' · забег дня' : '') + '\nПобьёте?';
    function done() { tele('copy_done', { score: score }); showToast('📋 Результат скопирован — вставьте в чат!'); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      if (ok) done(); else showToast('Не удалось скопировать 😢');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback); /* отказ API → запасной путь, а не тупик */
    } else fallback();
  });

  function doShare() {
    try {
      var c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
      var x = c.getContext('2d');
      var g = x.createLinearGradient(0, 0, 0, 1080);
      g.addColorStop(0, '#141B38'); g.addColorStop(0.7, '#232946'); g.addColorStop(1, '#1E3A34');
      x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
      x.fillStyle = '#FFFFFF';
      var seed = 42;
      function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
      for (var i = 0; i < 130; i++) {
        x.globalAlpha = 0.3 + rnd() * 0.7;
        x.font = (14 + rnd() * 26) + 'px serif';
        x.fillText('★', rnd() * 1080, rnd() * 620);
      }
      x.globalAlpha = 1;
      x.textAlign = 'center'; x.fillStyle = '#FFC53D';
      x.font = '700 92px Fredoka, sans-serif';
      x.fillText(String(score), 540, 430);
      x.fillStyle = '#FFFFFF'; x.font = '800 46px Nunito, sans-serif';
      x.fillText('очков за 30 секунд', 540, 495);
      x.font = '700 58px Fredoka, sans-serif';
      x.fillText(rankForScore(score), 540, 590);
      x.font = '700 38px Nunito, sans-serif'; x.fillStyle = '#FFFFFFCC';
      x.fillText('звёзд поймано: ' + caught + ' · золотых: ' + goldCaught, 540, 670);
      x.fillText('★ ПУФу: +' + starsEarned(score) + ' звёздочек', 540, 725);
      x.font = 'italic 700 36px Nunito, sans-serif'; x.fillStyle = '#FFC53DCC';
      x.fillText('Серия: ' + bestCombo + ' · точность: ' + (clicks > 0 ? Math.round(hits / clicks * 100) : 0) + '%', 540, 810);
      x.font = '700 34px Nunito, sans-serif'; x.fillStyle = '#FFFFFF99';
      x.fillText('СЛОВИ ЗВЕЗДУ · мини-игры', 540, 970);
      c.toBlob(function (blob) {
        if (!blob) return;
        var file = null;
        try { file = new File([blob], 'slovi-zvezdu.png', { type: 'image/png' }); } catch (e) {}
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: 'СЛОВИ ЗВЕЗДУ', text: 'Я набрал ' + score + ' очков и поймал ' + caught + ' звёзд за 30 секунд — ' + rankForScore(score) + '! Побейте!' })
            .then(function () { tele('share_done', { via: 'native', score: score }); })
            .catch(function () { download(blob); });
        } else download(blob);
      }, 'image/png');
      function download(blob) {
        tele('share_done', { via: 'download', score: score });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'slovi-zvezdu.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      }
    } catch (e) {}
  }

  var KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','KeyB','KeyA'];
  var konamiIdx = 0;
  function toggleDisco() {
    disco = !disco;
    wrap.classList.toggle('disco', disco);
    if (disco) {
      tele('disco_on');
      unlock('disco1');
      showToast('🪩 ДИСКО-РЕЖИМ! Ещё раз код — выключить');
      if (!discoInt) {
        var notes = [523, 587, 659, 784, 880, 784, 659, 587];
        discoInt = setInterval(function () {
          if (disco && (state === 'playing' || state === 'countdown')) {
            tone(notes[discoStep % notes.length], 0.16, 'square', 0.05);
            discoStep += 1;
          }
        }, 210);
      }
    } else {
      showToast('Диско закончилось… до следующего кода 🪩');
    }
  }
  document.addEventListener('keydown', function (e) {
    if (e.code === KONAMI[konamiIdx]) {
      konamiIdx += 1;
      if (konamiIdx >= KONAMI.length) { konamiIdx = 0; toggleDisco(); return; }
    } else { konamiIdx = (e.code === KONAMI[0]) ? 1 : 0; }
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if ((e.code === 'KeyP' || e.code === 'Escape') && (state === 'playing' || state === 'paused')) { togglePause(); return; }
    if (e.code !== 'Space') return;
    if (state === 'menu' || state === 'finished') { e.preventDefault(); startGame(); }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing') togglePause();
  });

  function frame(ts) {
    requestAnimationFrame(frame);
    if (!lastTs) lastTs = ts;
    var dt = Math.min(50, ts - lastTs); lastTs = ts;
    if (hitStopLeft > 0) { hitStopLeft -= dt; dt = Math.round(dt * 0.25); } /* hit-stop на золоте */

    if (state === 'countdown') {
      countT -= dt;
      var n = Math.ceil(countT / 700);
      if (n !== countShown && n >= 1) {
        countShown = n;
        var ct2 = $('countText');
        if (ct2) ct2.textContent = String(n);
        sfx.tick();
      }
      if (countT <= 0) {
        state = 'playing';
        var ct3 = $('countText');
        if (ct3) {
          ct3.textContent = 'СТАРТ!';
          setTimeout(function () { ct3.hidden = true; }, 450);
        }
        sfx.star(5);
      }
    }

    if (state === 'playing') {
      timeLeft -= dt / 1000;
      if (!feverOn && timeLeft <= 5 && timeLeft > 0) {
        feverOn = true;
        popup(W / 2, H / 3, 'ЗОЛОТАЯ ЛИХОРАДКА! Золото ×2', '#FFE27A');
        sfx.gold();
      }
      var whole = Math.ceil(timeLeft);
      if (whole !== lastWholeSec) {
        lastWholeSec = whole;
        if (whole <= 5 && whole > 0) sfx.tick();
      }
      if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }
      if (magnetLeft > 0) magnetLeft -= dt;

      var progress = 1 - Math.max(0, timeLeft) / RUN_SECONDS;
      spawnTimer -= dt;
      var interval = (720 - progress * 400) * difficultyParams(difficulty).interval;
      var maxOrbs = 7 + Math.floor(progress * 6);
      if (spawnTimer <= 0 && orbs.length < maxOrbs) { spawnOrb(); spawnTimer = interval * (0.7 + Math.random() * 0.6); }

      if (timeLeft <= 0) { timeLeft = 0; updateHud(); finishGame(); }
      else updateHud();
    }

    /* движение всегда (для фона меню — редкие звёзды) */
    var now = ts;
    if (state === 'menu' && orbs.length < 6 && Math.random() < 0.02) spawnOrb();
    if (state === 'finished' && orbs.length < 8 && Math.random() < 0.03) spawnOrb();

    for (var i = orbs.length - 1; i >= 0; i--) {
      var o = orbs[i];
      if (state === 'playing') o.life += dt;
      if (state !== 'paused') { o.x += o.vx * dt / 1000; o.y += o.vy * dt / 1000 + Math.sin(now / 420 + o.wob) * 0.35; }
      if (o.x < o.r || o.x > W - o.r) o.vx *= -1;
      if (o.y < o.r) o.vy = Math.abs(o.vy);
      if (o.y > H - 92 - o.r) o.vy = -Math.abs(o.vy);
      o.x = Math.max(o.r, Math.min(W - o.r, o.x));
      o.y = Math.max(o.r, Math.min(H - 92 - o.r, o.y));
      /* магнит: звёзды ускоряются к указателю */
      if (magnetLeft > 0 && state === 'playing' && (o.type === 'star' || o.type === 'gold')) {
        var mdx = lastPointer.x - o.x, mdy = lastPointer.y - o.y;
        var md = Math.hypot(mdx, mdy);
        if (md > 4 && md < 260) {
          o.vx += (mdx / md) * 1500 * dt / 1000;
          o.vy += (mdy / md) * 1500 * dt / 1000;
        }
      }
      if (state === 'playing' && o.life >= o.ttl) { orbs.splice(i, 1); combo = 0; }
      /* след: запоминаем позиции звёзд */
      if (state === 'playing' && (o.type === 'star' || o.type === 'gold')) {
        if (!o.trail) o.trail = [];
        o.trail.push({ x: o.x, y: o.y });
        if (o.trail.length > 7) o.trail.shift();
      }
    }
    /* метеоры: редкий фон */
    if (state !== 'paused' && Math.random() < 0.004 && meteors.length < 2) {
      meteors.push({ x: W * (0.2 + Math.random() * 0.7), y: 10 + Math.random() * 60,
        vx: -(260 + Math.random() * 220), vy: 180 + Math.random() * 120, life: 0, ttl: 900, alpha: 1 });
    }
    for (var mi = meteors.length - 1; mi >= 0; mi--) {
      var m = meteors[mi];
      m.life += dt; m.x += m.vx * dt / 1000; m.y += m.vy * dt / 1000;
      m.alpha = Math.max(0, 1 - m.life / m.ttl);
      if (m.life >= m.ttl) meteors.splice(mi, 1);
    }
    for (var p = parts.length - 1; p >= 0; p--) {
      var pt = parts[p]; pt.life += dt;
      pt.x += pt.vx * dt / 1000; pt.y += pt.vy * dt / 1000; pt.vy += 260 * dt / 1000;
      if (pt.life >= pt.ttl) parts.splice(p, 1);
    }
    for (var q = pops.length - 1; q >= 0; q--) {
      var pp = pops[q]; pp.life += dt; pp.y -= 42 * dt / 1000;
      if (pp.life >= pp.ttl) pops.splice(q, 1);
    }

    ctx.clearRect(0, 0, W, H);
    /* фон-звёзды (позиции закэшированы в resize) */
    ctx.fillStyle = '#FFFFFF22';
    for (var s2 = 0; s2 < bgStars.length; s2++) {
      var bs = bgStars[s2];
      ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(now / 900 + bs.ph));
      ctx.fillRect(bs.fx * W, bs.fy * H, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
    /* следы звёзд */
    orbs.forEach(function (o) {
      if ((o.type === 'star' || o.type === 'gold') && o.trail) {
        for (var ti = 0; ti < o.trail.length; ti++) {
          var tp = o.trail[ti];
          ctx.globalAlpha = (ti / o.trail.length) * 0.35;
          ctx.fillStyle = o.type === 'gold' ? '#FFC53D' : '#FFE9A8';
          ctx.beginPath(); ctx.arc(tp.x, tp.y, o.r * 0.45 * (ti / o.trail.length), 0, 6.29); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      drawOrb(o, now);
    });
    /* падающие метеоры на фоне */
    meteors.forEach(function (m) {
      var grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.35, m.y - m.vy * 0.35);
      grad.addColorStop(0, 'rgba(255,255,255,' + (0.85 * m.alpha) + ')');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = grad; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 0.35, m.y - m.vy * 0.35); ctx.stroke();
    });
    parts.forEach(function (pt) {
      ctx.globalAlpha = 1 - pt.life / pt.ttl;
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 6.29); ctx.fill();
    });
    ctx.globalAlpha = 1;
    pops.forEach(function (pp) {
      ctx.globalAlpha = 1 - pp.life / pp.ttl;
      ctx.fillStyle = pp.color;
      ctx.font = '900 21px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#141B38'; ctx.lineWidth = 4;
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillText(pp.text, pp.x, pp.y);
    });
    ctx.globalAlpha = 1;
  }
  /* тема неба меняется каждый день */
  (function dailyTheme() {
    var d = new Date();
    var key = d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate();
    wrap.classList.add('theme-' + (key % 3));
  })();
  markVisit();
  tele('visit');
  refreshMeta();
  updateHud();
  requestAnimationFrame(frame);
})();
