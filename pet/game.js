'use strict';
/* ПУФ — виртуальный питомец. Чистая логика + браузерный слой. */

var SAVE_KEY = 'puff-save-v1';
var SHARED_KEY = 'mini-shared-v1';

var STAGES = ['Капелька', 'Пуф', 'Звёздочка', 'Суперпуф'];
var WEATHERS = [
  { id: 'moroz',     name: 'Мороз',       emoji: '❄️', fx: 'snow',  line: 'На улице скрипит снег. ПУФу холодно — бодрость тает быстрее.' },
  { id: 'zhara',     name: 'Жара',        emoji: '☀️', fx: 'none',  line: 'Солнце печёт. ПУФ хочет пить и спать подольше.' },
  { id: 'dozhd',     name: 'Дождь',       emoji: '🌧️', fx: 'rain',  line: 'Дождь стучит по крыше. Чистота падает вдвойне, зато ПУФ слушает стук.' },
  { id: 'mokryy',    name: 'Мокрый снег', emoji: '🌨️', fx: 'snow',  line: 'На улице тихо и снежно. ПУФ смотрит в окно.' },
  { id: 'snegopad',  name: 'Снегопад',    emoji: '🌨️', fx: 'snow',  line: 'Снег валит хлопьями! ПУФ в восторге.' },
  { id: 'tuman',     name: 'Туман',       emoji: '🌫️', fx: 'fog',   line: 'Туман укрыл всё вокруг. ПУФу немного таинственно.' },
  { id: 'veter',     name: 'Ветер',       emoji: '💨', fx: 'leaves', line: 'Ветер гоняет листики. ПУФ гоняется за ними.' },
  { id: 'ottepel',   name: 'Оттепель',    emoji: '💧', fx: 'rain',  line: 'Капель с крыши! Это лучшая музыка для ПУФа.' }
];
var FOOD_NAMES = { semechki: 'семечки', tvorog: 'творожок', moloko: 'молоко', kolbasa: 'колбаску', goldenberry: 'золотую ягоду' };
var FOODS = {
  semechki: { emoji: '🌻', hunger: 20, happy: 8,  energy: 0,  clean: 0,  phrase: 'Семечки! Щёлкай — не торопись.',
    phrases: ['Семечки! Щёлкай — не торопись.', 'Щёлк-щёлк! Лучший звук на свете.', 'Ещё семечек? Ты читаешь мои мысли!'] },
  tvorog:   { emoji: '🥣', hunger: 30, happy: 3,  energy: 4,  clean: 0,  phrase: 'Творожок! Нежный и сладкий.',
    phrases: ['Творожок! Нежный и сладкий.', 'Ммм, как облачко на язычке.', 'Творог — это почти мороженое, только честно-честно.'] },
  moloko:   { emoji: '🥛', hunger: 15, happy: 2,  energy: 8,  clean: 2,  phrase: 'Молоко из кружки. Тепло и уютно.',
    phrases: ['Молоко из кружки. Тепло и уютно.', 'Глоток — и усы блестят!', 'Тёплое молоко лечит всё. Почти всё.'] },
  kolbasa:  { emoji: '🍖', hunger: 45, happy: 5,  energy: 2,  clean: -4, phrase: 'Колбаска! Очень сытно. Пальцы теперь жирные.',
    phrases: ['Колбаска! Очень сытно. Пальцы теперь жирные.', 'Ого, пир! Живём красиво.', 'Колбаса — это серьёзный обед.'] },
  goldenberry: { emoji: '✨', hunger: 35, happy: 25, energy: 15, clean: 5, phrase: 'ЗОЛОТАЯ ЯГОДА! Блестит и пахнет праздником!',
    phrases: ['ЗОЛОТАЯ ЯГОДА! Блестит и пахнет праздником!', 'Оно светится?! Я съел свет!'] }
};
var GREETINGS = {
  morning: ['Доброе утро! Солнце уже встало, а я ещё нет…', 'Утро! Пахнет свежестью и надеждой.', 'Кто рано встаёт — тому семечки!'],
  day: ['Привет! День сегодня отличный, правда?', 'Я ждал тебя весь день. Ну, почти весь.', 'Солнечный привет!'],
  evening: ['Вечерний мур! День был длинный?', 'Закат такой красивый… Смотри!', 'Хороший вечер для болтовни.'],
  night: ['Тшш… я почти спал. Но тебе — рад!', 'Ночные звёзды сегодня как кристаллы.', 'Ночь — время тихих разговоров.']
};
var FACTS = [
  'Знаешь, звёзды — это солнца, которые просто далеко.',
  'Сад ночью пахнет сильнее, чем днём. Честно.',
  'Облака умеют путешествовать быстрее меня. Завидую.',
  'Дождевые капли — это небо, которое плачет от счастья.',
  'Если долго смотреть на луну, она как будто подмигивает.',
  'Улитки носят дом с собой. Умные улитки.',
  'Цветы ночью спят, но я их сторожу.',
  'Ветер умеет свистеть все мелодии мира сразу.'
];
var WASH_PHRASES = ['Пузыри! Я как новенький!', 'Щекотно! Ещё пузырей!', 'Скрип-скрип! Чистота — это сила.', 'Я теперь пахну как праздник.'];
var SLEEP_PHRASES = ['Спокойной ночи… Мур.', 'Считаю звёзды: раз… два… три…', 'Не буди меня, ладно? Я сторожу сны.'];
var WAKE_PHRASES = ['Выспался! Доброе утро!', 'Кто тут? А, это ты! Ура!', 'Сны были про семечки. Хорошие сны.'];
var PET_PHRASES = ['Ещё! Ещё!', 'Мур-мур!', 'Пружинка работает!', 'Мур-пуф!', 'Ты лучший гладильщик!', 'Ушки довольны!', 'Ещё пять секунд… ладно, ещё сто!', 'Кручусь от счастья!'];
var QUESTIONS = [
  { id: 'name', q: 'А тебя как зовут? Напиши своё имя:', type: 'name' },
  { id: 'food', q: 'Какая твоя любимая еда?', options: ['Печенье 🍪', 'Суп 🍲', 'Мороженое 🍦', 'Ничего сладкого'], reactions: ['Печенье! Мы с тобой одна команда.', 'Суп — мудрый выбор. Я уважаю супы.', 'Мороженое! Запиши меня в клуб.', 'Крепыш! Мне тоже не всегда сладкое хочется… ладно, хочется.'] },
  { id: 'mood', q: 'Как твой день сегодня?', options: ['Отличный! ☀️', 'Нормально 🙂', 'Так себе 🌧️'], reactions: ['Ура! Хороший день заразен.', 'Нормально — это тоже победа.', 'Обниму? Я умею обнимать пружинно.'] },
  { id: 'play', q: 'Во что поиграем?', options: ['Звёздный дождь ★', 'Просто болтать 💬', 'Прятки 🙈'], reactions: ['Звёзды уже падают — жми «Играть»!', 'Болтать — моё любимое. Слушаю!', 'Прятки! Я спрятался… нашёл себя.'] },
  { id: 'color', q: 'Мой любимый цвет — бирюзовый! А твой?', options: ['Розовый 🌸', 'Синий 💙', 'Зелёный 💚', 'Жёлтый 💛'], reactions: ['Розовый — очень по-праздничному!', 'Синий как море. Красиво.', 'Зелёный как мой сад!', 'Жёлтый как звёзды. Почти как золото!'] }
];
var ACCESSORIES = [
  { id: 'cap',     cost: 10 },
  { id: 'glasses', cost: 25 },
  { id: 'wreath',  cost: 40 },
  { id: 'scarf',   cost: 60 },
  { id: 'crown',       cost: 45, emoji: '👑' },
  { id: 'bowtie',      cost: 15, emoji: '🎀' },
  { id: 'sunglasses',  cost: 30, emoji: '🕶️' },
  { id: 'headphones',  cost: 35, emoji: '🎧' },
  { id: 'flower',      cost: 20, emoji: '🌸' },
  { id: 'wizard',      cost: 50, emoji: '🧙' }
];
var DECOR_PRICES = { plant: 10, lamp: 20, garland: 30 };
var QUESTS = [
  { id: 'feed3',  text: 'Покорми ПУФа 3 раза', goal: 3 },
  { id: 'wash2',  text: 'Помой ПУФа 2 раза (пузыри!)', goal: 2 },
  { id: 'pet10',  text: 'Погладь ПУФа 10 раз', goal: 10 },
  { id: 'play1',  text: 'Поиграй в «Звёздный дождь» 1 раз', goal: 1 },
  { id: 'sleep1', text: 'Уложи ПУФа спать 1 раз', goal: 1 }
];
var JOKES = [
  'Почему пуфы не тонут? Потому что они пружинные!',
  'Что сказал пуф сок? «Выжми меня!»',
  'Я не толстый. Я — пуф-модель плюс.',
  'Считаю овец: одна… две… все мои.',
  'Мой суперсила — спать в любой позе.'
];
var PHRASES_IDLE = [
  'Мур…', 'Поиграй со мной?', 'Пахнет семечками!',
  'Смотри, какие звёзды сегодня!', 'У меня сегодня отличное настроение!',
  'Ура!', 'Я — ПУФ, и я пружинный!', 'В саду так тепло и уютно, правда?',
  'Иногда я думаю: а вдруг облака — это большие пуфы?', 'Мой любимый звук — когда ты приходишь.',
  'Сегодня я особенно круглый. Заметил?', 'Если бы у меня были крылья, я бы улетел за звёздами и вернулся к ужину.',
  'Ты знаешь, что я умею подпрыгивать выше дома? Шучу. Пока умею.',
  'Расскажи мне что-нибудь. Я хороший слушатель.', 'Тишина в саду — моя любимая музыка.',
  'Я сегодня видел бабочку. Она видела меня. Мы поняли друг друга без слов.',
  'Хочу обнимашек. Буквально. Пружинных.', 'А давай придумаем песню? …Мур.',
  'Мой девиз: поел, поиграл, поспал, повторил.', 'Ты лучший человек в моём саду.'
];

/* ---------- чистые функции (тестируются отдельно) ---------- */
function clamp100(v) { return Math.max(0, Math.min(100, v)); }
function stageIndexForLevel(level) {
  if (level >= 7) return 3;
  if (level >= 5) return 2;
  if (level >= 3) return 1;
  return 0;
}
function stageForLevel(level) { return STAGES[stageIndexForLevel(level)]; }
function xpNeedForLevel(level) { return 30 + level * 20; }
function dateKey(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function hashString(s) { var h = 0; for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; } return Math.abs(h); }
function weatherForDate(key) { return WEATHERS[hashString(key) % WEATHERS.length]; }
/* Погода по 2-часовым блокам: день заметно «живёт», у всех в одно время — одинаковая. */
function weatherSlotKey(d) {
  d = d || new Date();
  return dateKey(d) + '-' + Math.floor(d.getHours() / 2);
}
/* Видимое настроение по потребностям и сну. */
function moodLabelFor(s) {
  if (s.sleeping) return { emoji: '😴', label: 'Спит' };
  if (s.hunger < 25) return { emoji: '🍓', label: 'Голодный' };
  if (s.energy < 25) return { emoji: '🥱', label: 'Сонный' };
  if (s.clean < 25) return { emoji: '🫧', label: 'Грязный' };
  if (s.happy >= 75) return { emoji: '☀️', label: 'Счастливый' };
  if (s.happy < 35) return { emoji: '🌧️', label: 'Грустный' };
  return { emoji: '🙂', label: 'Обычный' };
}
/*
 * «ИИ» ПУФа — локальный rule-based движок: законно (свои данные), безопасно
 * (ноль сетевых запросов, всё хранится в браузере игрока) и просто (без моделей).
 * ctx: {hour, hunger, energy, clean, happy, weatherName, yourName, favFood, sleeping, petName, level}
 */
function chatReply(rawText, ctx) {
  var text = String(rawText || '').toLowerCase();
  ctx = ctx || {};
  function has() { for (var i = 0; i < arguments.length; i++) if (text.indexOf(arguments[i]) >= 0) return true; return false; }
  if (ctx.sleeping && !has('привет', 'здравствуй', 'hello')) {
    return { intent: 'sleeping', reply: 'Мур… я сплю. Разбуди кнопкой «Разбудить» — поговорим.' };
  }
  if (has('привет', 'здравствуй', 'добрый', 'hello', 'hi', 'куку')) {
    var greet = { morning: 'Доброе утро', day: 'Привет', evening: 'Добрый вечер', night: 'Доброй ночи… то есть привет!' }[greetingForHour(ctx.hour != null ? ctx.hour : 12)];
    return { intent: 'greeting', reply: greet.replace(/!+$/, '') + (ctx.yourName ? ', ' + ctx.yourName : '') + '! Мур-мур, как здорово, что ты здесь.' };
  }
  if (has('как дела', 'как ты', 'как настроение')) {
    if (ctx.hunger < 35) return { intent: 'status', reply: 'Честно? Животик пустой… Покорми меня, и дела станут отличными!' };
    if (ctx.energy < 35) return { intent: 'status', reply: 'Сонный я сегодня. Хочу спать, как медведь весной.' };
    if (ctx.clean < 35) return { intent: 'status', reply: 'Я немного грязный… Пузыри спасут ситуацию!' };
    if (ctx.happy >= 75) return { intent: 'status', reply: 'Великолепно! Солнце, сад и ты рядом — что ещё надо?' };
    return { intent: 'status', reply: 'Хорошо! Особенно когда ты рядом. А у тебя как дела?' };
  }
  if (has('погод')) {
    return { intent: 'weather', reply: 'Сейчас: ' + (ctx.weatherName || 'неясно') + '. Я слежу за небом, как за сериалом.' };
  }
  if (has('кто ты', 'что ты', 'ты пуф', 'твоё имя', 'твое имя')) {
    return { intent: 'identity', reply: 'Я ' + (ctx.petName || 'ПУФ') + ', уровень ' + (ctx.level || 1) + ' — пружинный питомец. Ем, сплю, мурчу и запоминаю тебя.' };
  }
  if (has('шутк', 'анекдот', 'рассмеш')) {
    var jokes = ['Почему пуфы не тонут? Потому что они пружинные!', 'Что сказал пуф сок? «Выжми меня!»', 'Я не толстый. Я — пуф-модель плюс.', 'Считаю овец: одна… две… все мои.'];
    return { intent: 'joke', reply: jokes[hashString(text) % jokes.length] };
  }
  if (has('голод', 'кушат', 'кушать', 'есть хочу', 'покорм')) {
    return { intent: 'food', reply: ctx.hunger < 50 ? 'Да! Животик намекает уже давно. Загляни в лоток еды 🍓' : 'Я сыт, но от вкусненького не откажусь. Особенно если это ' + (ctx.favFood ? 'моё любимое!' : 'что-нибудь новенькое!') };
  }
  if (has('люблю', 'обожаю', 'нравишься')) {
    return { intent: 'love', reply: 'Муррр! Я тоже тебя обожаю. Ты — мой любимый человек во всём саду.' };
  }
  if (has('груст', 'плохо', 'устал', 'устала')) {
    return { intent: 'comfort', reply: 'Иди сюда. Я пружинный, но обнимаю отлично. Всё наладится, обещаю… хотя я всего лишь пуф.' };
  }
  if (has('пока', 'прощай', 'до свидания', 'bye')) {
    return { intent: 'bye', reply: 'Пока! Я буду ждать и смотреть на звёзды. Возвращайся скорее!' };
  }
  if (has('спать', 'сон')) {
    return { intent: 'sleep', reply: ctx.energy < 50 ? 'Давай поспим вместе… то есть по очереди. Нажми «Спать»!' : 'Я бодрый! Спать буду позже. Сначала играть!' };
  }
  if (has('игра', 'играть', 'звезд')) {
    return { intent: 'play', reply: 'Звёздный дождь! Жми «Играть» и лови звёзды, пока я прыгаю от радости.' };
  }
  if (has('спасибо')) {
    return { intent: 'thanks', reply: 'Пожалуйста! Мур-мур-мур.' };
  }
  var fallbacks = [
    'Интересно… Расскажи ещё? Я запоминаю всё важное про тебя.',
    'Мур! Понял тебя. А ещё я только что подумал про семечки.',
    'Хм. У меня на это есть своё пуф-мнение: ты отличный собеседник.',
    'Слышу тебя! Продолжай, я весь — уши… то есть весь — пуф.'
  ];
  return { intent: 'chat', reply: fallbacks[hashString(text) % fallbacks.length] };
}
function questForDate(key) { return QUESTS[hashString(key + 'quest') % QUESTS.length]; }
function decayFor(seconds, weatherId, sleeping) {
  var s = Math.max(0, Math.min(seconds, 8 * 3600));
  var m = s / 60;
  var hunger = 1.0 * m, happy = 0.7 * m, clean = 0.5 * m, energy = 0.6 * m;
  if (weatherId === 'dozhd' || weatherId === 'ottepel') clean *= 2;
  if (weatherId === 'moroz' || weatherId === 'zhara') energy *= 1.5;
  if (sleeping) { energy = -140 * m; hunger *= 0.4; happy *= 0.4; clean *= 0.3; }
  return { hunger: hunger, happy: happy, energy: energy, clean: clean };
}
function applyDecay(state, seconds, weatherId) {
  var d = decayFor(seconds, weatherId, !!state.sleeping);
  state.hunger = clamp100(state.hunger - d.hunger);
  state.happy = clamp100(state.happy - d.happy);
  state.energy = clamp100(state.energy - d.energy);
  state.clean = clamp100(state.clean - d.clean);
  if (state.hunger <= 1) state.happy = clamp100(state.happy - seconds / 60 * 2);
  return state;
}
function addXp(state, amount) {
  state.xp += amount;
  var leveled = false;
  while (state.xp >= xpNeedForLevel(state.level)) {
    state.xp -= xpNeedForLevel(state.level);
    state.level += 1;
    leveled = true;
  }
  return leveled;
}
/* Выбор индекса без повтора предыдущего (shuffle-bag по минимуму): разговор не «заедает». */
function nextIndex(count, prev, rand) {
  if (count <= 1) return 0;
  var idx = Math.floor((rand || 0) * (count - 1));
  if (idx >= prev) idx += 1;
  return idx;
}
function greetingForHour(h) {
  if (h >= 22 || h < 5) return 'night';
  if (h < 12) return 'morning';
  if (h < 17) return 'day';
  return 'evening';
}
function moodFor(state) {
  if (state.sleeping || state.energy < 25) return 'sleepy';
  if (state.hunger < 30) return 'hungry';
  return 'happy';
}
/* Серия с «заморозкой»: пропуск одного дня не сжигает серию (гибкость > жёсткости). */
function daysBetween(keyA, keyB) {
  var a = String(keyA).split('-'), b = String(keyB).split('-');
  var ms = Date.UTC(+b[0], +b[1] - 1, +b[2]) - Date.UTC(+a[0], +a[1] - 1, +a[2]);
  return Math.round(ms / 86400000);
}
function streakAfterGap(prevKey, todayKey, current) {
  var diff = daysBetween(prevKey, todayKey);
  if (diff <= 0) return current;
  if (diff === 1) return current + 1;
  if (diff === 2) return current; /* заморожен на один пропущенный день */
  return 1;
}
if (typeof window !== 'undefined') {
  window.__puffLogic = { clamp100: clamp100, stageForLevel: stageForLevel, xpNeedForLevel: xpNeedForLevel,
    weatherForDate: weatherForDate, questForDate: questForDate, decayFor: decayFor, applyDecay: applyDecay,
    addXp: addXp, moodFor: moodFor, dateKey: dateKey, daysBetween: daysBetween, streakAfterGap: streakAfterGap,
    nextIndex: nextIndex, greetingForHour: greetingForHour, weatherSlotKey: weatherSlotKey,
    moodLabelFor: moodLabelFor, chatReply: chatReply };
}

/* ---------- браузерный слой ---------- */
(function () {
  if (typeof document === 'undefined') return;
  var $ = function (id) { return document.getElementById(id); };
  var stageEl = $('stage'), petSvg = $('petSvg'), bubble = $('bubble');

  function defaultState() {
    var today = dateKey();
    var q = questForDate(today);
    return {
      name: 'Пуф', level: 1, xp: 0,
      hunger: 82, happy: 85, energy: 85, clean: 90,
      accessory: null, owned: [], sleeping: false,
      color: '#2EC4B6', decor: [],
      streak: 1, lastDate: today, lastSeen: Date.now(),
      quest: { id: q.id, text: q.text, goal: q.goal, progress: 0, done: false },
      petsToday: 0, sound: true,
      born: Date.now(), lastFood: null, sameFood: 0,
      memory: { favFood: null, foodCounts: {}, yourName: '', answers: {}, interactions: 0, lastTopic: -1, lastGreetingDay: '' },
      stats: { pets: 0, feeds: 0, washes: 0, plays: 0, sleeps: 0, starsCaught: 0 }
    };
  }
  function load() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultState();
      var s = JSON.parse(raw);
      var base = defaultState();
      for (var k in base) if (!(k in s)) s[k] = base[k];
      s.stats = Object.assign({}, base.stats, s.stats || {});
      s.memory = Object.assign({}, base.memory, s.memory || {});
      return s;
    } catch (e) { return defaultState(); }
  }
  function loadStars() {
    try { return (JSON.parse(localStorage.getItem(SHARED_KEY) || '{}').stars) || 0; } catch (e) { return 0; }
  }
  function setStars(n) {
    var shared = {};
    try { shared = JSON.parse(localStorage.getItem(SHARED_KEY) || '{}'); } catch (e) {}
    shared.stars = Math.max(0, n);
    try { localStorage.setItem(SHARED_KEY, JSON.stringify(shared)); } catch (e) {}
    $('starsCount').textContent = shared.stars;
    return shared.stars;
  }

  var state = load();
  var weather = weatherForDate(weatherSlotKey());
  var awaySeconds = 0, partyMode = false;

  /* серия дней + офлайн-распад + сегодняшний квест */
  (function rollDay() {
    var today = dateKey();
    if (state.lastDate !== today) {
      state.streak = streakAfterGap(state.lastDate, today, state.streak || 1);
      state.lastDate = today;
      state.petsToday = 0;
      var q = questForDate(today);
      state.quest = { id: q.id, text: q.text, goal: q.goal, progress: 0, done: false };
    }
    awaySeconds = Math.floor((Date.now() - (state.lastSeen || Date.now())) / 1000);
    if (awaySeconds > 5) {
      var before = { hunger: state.hunger, happy: state.happy, energy: state.energy, clean: state.clean };
      applyDecay(state, awaySeconds, weather.id);
      if (awaySeconds > 120) {
        setTimeout(function () {
          showModal('С возвращением!',
            'Пока вас не было (' + Math.floor(awaySeconds / 60) + ' мин), ПУФ жил своей жизнью:\n' +
            'сытость ' + Math.round(before.hunger) + ' → ' + Math.round(state.hunger) +
            ', чистота ' + Math.round(before.clean) + ' → ' + Math.round(state.clean) + '.\n' +
            'Он скучал и смотрел в окно.');
        }, 600);
      }
    }
    state.lastSeen = Date.now();
  })();

  function readShared() {
    try { return JSON.parse(localStorage.getItem(SHARED_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function writeShared(obj) {
    try { localStorage.setItem(SHARED_KEY, JSON.stringify(obj)); } catch (e) {}
    var el = $('starsCount'); if (el) el.textContent = obj.stars || 0;
  }
  function markVisit() {
    var sh = readShared();
    var today = dateKey();
    sh.visitDays = sh.visitDays || [];
    if (sh.visitDays.indexOf(today) < 0) { sh.visitDays.push(today); sh.visitDays = sh.visitDays.slice(-30); writeShared(sh); }
  }
  var ACHIEVEMENTS = [
    { id: 'pet1',    label: 'Первое поглаживание' },
    { id: 'feed10',  label: 'Шеф-повар: 10 кормлений' },
    { id: 'wash10',  label: 'Король пузырей: 10 купаний' },
    { id: 'level5',  label: 'Суперпуф: 5-й уровень' },
    { id: 'stars50', label: 'Коллекционер: 50 звёздочек' },
    { id: 'sleep5',  label: 'Спокойной ночи: 5 снов' },
    { id: 'turbo',   label: 'Турбо-пуф: секретная скорость' },
    { id: 'berry',   label: 'Золотая ягода: попробовать' },
    { id: 'holdsecret', label: 'Долгое объятие: удержать 1.2 сек' },
    { id: 'square',  label: 'Квадратный и злой: редкий секрет' },
    { id: 'ritual',  label: 'Ритуал пуфа: кормёжка, мытьё, глажки' },
    { id: 'discopet', label: 'Диско-пуф: клавишная последовательность' },
    { id: 'fashion', label: 'Модник: 3 аксессуара в гардеробе' }
  ];
  function unlock(id) {
    var sh = readShared();
    sh.achievements = sh.achievements || [];
    if (sh.achievements.indexOf(id) >= 0) return;
    sh.achievements.push(id);
    writeShared(sh);
    var a = ACHIEVEMENTS.filter(function (x) { return x.id === id; })[0];
    if (a) showToast('🏆 Достижение: ' + a.label);
    sfx.levelup();
  }
  function checkAchievements() {
    var st = state.stats || {};
    if (st.pets >= 1) unlock('pet1');
    if (st.feeds >= 10) unlock('feed10');
    if (st.washes >= 10) unlock('wash10');
    if (state.level >= 5) unlock('level5');
    if (st.sleeps >= 5) unlock('sleep5');
    if ((state.owned || []).length >= 3) unlock('fashion');
    if (loadStars() >= 50) unlock('stars50');
    if (st.feeds >= 1 && state.lastFood === 'goldenberry') unlock('berry');
  }
  function showToast(text) {
    var t = $('toast'); if (!t) return;
    t.textContent = text; t.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { t.classList.remove('show'); }, 3400);
  }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 10); } catch (e) {} }

  /* Локальная телеметрия плейтеста: события только в браузере игрока, экспорт — с хаба. */
  var TELE_KEY = 'mini-telemetry-v1';
  var REF = '';
  try {
    REF = (new URLSearchParams(location.search).get('ref') || localStorage.getItem('mini-ref') || '').slice(0, 24);
    if (REF) localStorage.setItem('mini-ref', REF);
  } catch (e) {}
  function tele(type, data) {
    try {
      var t = JSON.parse(localStorage.getItem(TELE_KEY) || '{"events":[],"visits":[]}');
      var d = new Date();
      var day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (type === 'visit' && t.visits.indexOf(day) < 0) t.visits.push(day);
      var ev = { t: Date.now(), day: day, type: type, game: 'pet', ref: REF || undefined };
      if (data) for (var k in data) ev[k] = data[k];
      t.events.push(ev);
      t.events = t.events.slice(-500);
      localStorage.setItem(TELE_KEY, JSON.stringify(t));
    } catch (e) {}
  }

  var lastSaveAt = 0;
  function save(force) {
    var now = Date.now();
    if (!force && now - lastSaveAt < 5000) return; /* рендер идёт раз в секунду — пишем в storage не чаще 5 с */
    lastSaveAt = now;
    state.lastSeen = now;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(true); });
  window.addEventListener('pagehide', function () { save(true); });

  /* --- звук: WebAudio, без файлов --- */
  var audioCtx = null;
  function tone(freq, dur, type, vol, slideTo) {
    if (!state.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var t = audioCtx.currentTime;
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  var sfx = {
    pop: function () { tone(520, 0.12, 'sine', 0.12, 880); },
    nom: function () { tone(180, 0.12, 'triangle', 0.16, 90); setTimeout(function () { tone(160, 0.12, 'triangle', 0.16, 80); }, 130); },
    bubble: function () { tone(700, 0.18, 'sine', 0.1, 1200); },
    squeak: function () { tone(900, 0.14, 'sine', 0.1, 1500); },
    star: function (n) { tone(600 + Math.min(n, 10) * 60, 0.14, 'triangle', 0.14); },
    levelup: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.22, 'triangle', 0.14); }, i * 110); }); },
    sleep: function () { tone(392, 0.4, 'sine', 0.08); setTimeout(function () { tone(330, 0.5, 'sine', 0.08); }, 240); }
  };

  /* --- рендер --- */
  var phraseTimer = null;
  function say(text, holdMs) {
    bubble.textContent = text;
    speakText(text);
    if (phraseTimer) clearTimeout(phraseTimer);
    if (holdMs) phraseTimer = setTimeout(idlePhrase, holdMs);
  }
  var topicIdx = { idle: -1, joke: -1, fact: -1, greet: -1, wash: -1, sleep: -1, wake: -1, pet: -1, food: {} };
  function pickFrom(pool, key) {
    var prev = topicIdx[key] !== undefined ? topicIdx[key] : -1;
    var idx = nextIndex(pool.length, prev, Math.random());
    topicIdx[key] = idx;
    return pool[idx];
  }
  function idlePhrase() {
    var p;
    var mem = state.memory;
    if (state.sleeping) p = 'Мур… (спит)';
    else if (state.hunger < 25) p = 'Хочу вкусненькое…';
    else if (state.energy < 25) p = 'Глаза закрываются…';
    else if (state.clean < 25) p = 'Я грязный! Пора купаться.';
    else if (mem.lastGreetingDay !== dateKey()) {
      mem.lastGreetingDay = dateKey();
      var pool = GREETINGS[greetingForHour(new Date().getHours())];
      p = pickFrom(pool, 'greet');
      if (mem.yourName && Math.random() < 0.6) p = mem.yourName + ', ' + p.charAt(0).toLowerCase() + p.slice(1);
    }
    else if (mem.yourName && Math.random() < 0.12) p = mem.yourName + ', ты пришёл! Мур-мур!';
    else if (mem.favFood && Math.random() < 0.20) p = 'Обожаю ' + (FOOD_NAMES[mem.favFood] || 'вкусненькое') + '. А ты помнишь, что я это помню?';
    else if (Math.random() < 0.38) p = pickFrom(FACTS, 'fact');
    else if (Math.random() < 0.55) p = pickFrom(JOKES, 'joke');
    else p = pickFrom(PHRASES_IDLE, 'idle');
    say(p);
  }

  /* --- диалог с ПУФом: он спрашивает, игрок отвечает, ПУФ запоминает --- */
  var chatActive = false;
  function hideAnswers() {
    var c = $('chatAnswers');
    if (c) { c.hidden = true; c.innerHTML = ''; }
    chatActive = false;
  }
  function showQuestion(q) {
    if (state.sleeping || chatActive) return;
    chatActive = true;
    say(q.q);
    var box = $('chatAnswers');
    if (!box) return;
    box.innerHTML = ''; box.hidden = false;
    if (q.type === 'name') {
      var inp = document.createElement('input');
      inp.className = 'chat-input'; inp.maxLength = 14; inp.placeholder = 'Твоё имя…';
      inp.setAttribute('aria-label', 'Ваше имя для ПУФа');
      var ok = document.createElement('button');
      ok.className = 'chat-chip'; ok.textContent = 'Это я! 👋';
      function submit() {
        var v = inp.value.trim();
        if (!v) return;
        state.memory.yourName = v.slice(0, 14);
        state.memory.answers.name = v;
        state.memory.interactions += 1;
        hideAnswers();
        say('Привет, ' + v + '! Запомнил навсегда. Мур!', 4200);
        fx('💛'); sfx.pop(); tele('chat_answer', { q: 'name' });
        render();
      }
      ok.addEventListener('click', submit);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
      box.appendChild(inp); box.appendChild(ok);
      setTimeout(function () { try { inp.focus(); } catch (e) {} }, 60);
    } else {
      q.options.forEach(function (opt, i) {
        var b = document.createElement('button');
        b.className = 'chat-chip'; b.textContent = opt;
        b.addEventListener('click', function () {
          state.memory.answers[q.id] = opt;
          state.memory.interactions += 1;
          hideAnswers();
          say(q.reactions[i] || ('Понял тебя: ' + opt), 4200);
          fx('💬'); sfx.pop(); tele('chat_answer', { q: q.id });
          gainXp(2);
          render();
        });
        box.appendChild(b);
      });
    }
  }
  var lastChatTs = 0;
  function maybeAsk() {
    if (state.sleeping || chatActive) return;
    if (Date.now() - lastChatTs < 8000) return; /* не перебивать свежий ответ в чате */
    var layer = $('catchLayer');
    if (layer && !layer.hidden) return; /* мини-игра сейчас идёт */
    var pool = QUESTIONS.filter(function (q) { return q.id !== 'name' || !state.memory.yourName; });
    if (!pool.length) return;
    showQuestion(pool[Math.floor(Math.random() * pool.length)]);
  }
  setTimeout(maybeAsk, 6000);
  function render() {
    var vals = { hunger: state.hunger, happy: state.happy, energy: state.energy, clean: state.clean };
    for (var key in vals) {
      $('fill-' + key).style.width = clamp100(vals[key]) + '%';
      $('val-' + key).textContent = Math.round(vals[key]);
      var barEl = $('bar-' + key);
      barEl.setAttribute('aria-valuenow', Math.round(vals[key]));
      barEl.classList.toggle('low', vals[key] < 25);
    }
    var need = xpNeedForLevel(state.level);
    $('fill-xp').style.width = Math.min(100, state.xp / need * 100) + '%';
    $('bar-xp').setAttribute('aria-valuenow', Math.round(state.xp / need * 100));
    $('levelNum').textContent = state.level;
    $('xpText').textContent = state.xp + ' / ' + need + ' опыта';
    $('stageBadge').textContent = stageForLevel(state.level);
    var moodBadge = $('moodBadge');
    if (moodBadge) {
      var ml = moodLabelFor(state);
      moodBadge.textContent = ml.emoji + ' ' + ml.label;
    }
    $('petName').textContent = state.name;
    $('streakNum').textContent = state.streak;
    var hadTurbo = petSvg.classList.contains('turbo');
    var hadSquare = petSvg.classList.contains('square');
    petSvg.setAttribute('class', 'pet-svg mood-' + moodFor(state) + (hadTurbo ? ' turbo' : '') + (hadSquare ? ' square' : ''));
    var mud = $('mudSpots'); if (mud) mud.toggleAttribute('hidden', state.clean >= 30); /* SVG: hidden только через атрибут */
    /* самосинхронизация тела: круглый питомец не может «пропасть» между формами */
    if (!squareOn) {
      var bEl = $('bodyEllipse'); if (bEl && bEl.style.display === 'none') bEl.style.display = '';
      var sEl = $('squareBody'); if (sEl) sEl.toggleAttribute('hidden', true);
    }
    var lids = $('sleepEyes'); if (lids) lids.toggleAttribute('hidden', moodFor(state) !== 'sleepy');
    var diary = $('diaryLine');
    if (diary) {
      var ageDays = Math.max(1, Math.floor((Date.now() - (state.born || Date.now())) / 86400000) + 1);
      var s = state.stats || {};
      diary.textContent = '📖 Дневник: с ПУФом уже ' + ageDays + ' дн. · поглаживаний ' + (s.pets || 0) +
        ' · кормлений ' + (s.feeds || 0) + ' · купаний ' + (s.washes || 0) + ' · игр ' + (s.plays || 0) +
        ' · снов ' + (s.sleeps || 0) + ' · звёзд поймано ' + (s.starsCaught || 0) + '.';
    }
    $('zzz').hidden = !state.sleeping;
    stageEl.classList.toggle('sleeping', !!state.sleeping);
    $('sleepBtn').classList.toggle('sleeping-on', !!state.sleeping);
    $('sleepBtn').querySelector('span').textContent = state.sleeping ? 'Разбудить' : 'Спать';
    $('feedBtn').disabled = !!state.sleeping;
    $('playBtn').disabled = !!state.sleeping;
    $('washBtn').disabled = !!state.sleeping;
    /* уши растут со стадией */
    var sIdx = stageIndexForLevel(state.level);
    var earScale = 0.7 + sIdx * 0.25;
    var earTilt = moodFor(state) === 'sleepy' ? ' rotate(-22 105 58)' : moodFor(state) === 'hungry' ? ' rotate(10 105 58)' : '';
    var earTiltR = moodFor(state) === 'sleepy' ? ' rotate(22 195 58)' : moodFor(state) === 'hungry' ? ' rotate(-10 195 58)' : '';
    $('earL').setAttribute('transform', earTilt + 'translate(105 58) scale(' + earScale + ') translate(-105 -58)');
    $('earR').setAttribute('transform', earTiltR + 'translate(195 58) scale(' + earScale + ') translate(-195 -58)');
    /* аксессуары */
    ACCESSORIES.forEach(function (a) { var accEl = $('acc-' + a.id); if (accEl) accEl.toggleAttribute('hidden', state.accessory !== a.id); });
    document.querySelectorAll('.acc-btn').forEach(function (b) {
      var id = b.getAttribute('data-acc');
      var owned = state.owned.indexOf(id) >= 0;
      b.classList.toggle('equipped', state.accessory === id);
      var accDef = ACCESSORIES.filter(function (a) { return a.id === id; })[0];
      var cant = !owned && loadStars() < accDef.cost;
      b.classList.toggle('cant', cant);
      var costEl = b.querySelector('.acc-cost');
      if (costEl) costEl.textContent = owned ? (state.accessory === id ? 'надето ✓' : 'надеть') : ('★ ' + accDef.cost + (cant ? ' · не хватает ' + (accDef.cost - loadStars()) + ' ★' : ''));
    });
    /* цвет тела и декор комнаты */
    var bodyColor = state.color || '#2EC4B6';
    var bEl2 = $('bodyEllipse'); if (bEl2) bEl2.setAttribute('fill', bodyColor);
    var sEl2 = $('squareBody'); if (sEl2) sEl2.setAttribute('fill', bodyColor);
    document.querySelectorAll('#petSvg .ears path').forEach(function (p) { p.setAttribute('fill', bodyColor); });
    document.querySelectorAll('.color-swatch').forEach(function (sw) {
      sw.classList.toggle('sel', sw.getAttribute('data-color') === bodyColor);
    });
    var decorNow = state.decor || [];
    [['decorPlant', 'plant'], ['decorLamp', 'lamp'], ['decorGarland', 'garland']].forEach(function (pair) {
      var el = $(pair[0]);
      if (el) el.hidden = decorNow.indexOf(pair[1]) < 0;
    });
    document.querySelectorAll('.decor-btn').forEach(function (b) {
      var key = b.getAttribute('data-decor');
      var ownedD = decorNow.indexOf(key) >= 0;
      var costEl2 = b.querySelector('.decor-cost');
      var cantD = !ownedD && loadStars() < DECOR_PRICES[key];
      b.classList.toggle('cant', cantD);
      b.classList.toggle('equipped', ownedD);
      if (costEl2) costEl2.textContent = ownedD ? 'в комнате ✓ — убрать' : ('★ ' + DECOR_PRICES[key] + (cantD ? ' · не хватает ★' : ''));
    });
    var goldenBtn = document.querySelector('.golden-food');
    if (goldenBtn) goldenBtn.style.display = state.level >= 5 ? '' : 'none';
    /* квест */
    var q = state.quest;
    $('questLine').textContent = q.done
      ? '★ Задание дня выполнено: «' + q.text + '». ПУФ светится!'
      : 'Задание дня: «' + q.text + '» — ' + Math.min(q.progress, q.goal) + '/' + q.goal + (q.goal > 1 ? '' : '') + '.';
    $('soundBtn').textContent = state.sound ? '🔊' : '🔇';
    $('soundBtn').setAttribute('aria-pressed', state.sound ? 'true' : 'false');
    save();
    checkAchievements();
  }

  function setTimeOfDay() {
    var now = new Date();
    var h = now.getHours();
    stageEl.classList.remove('time-morning', 'time-day', 'time-evening', 'time-night');
    stageEl.classList.add(h >= 22 || h < 5 ? 'time-night' : h < 12 ? 'time-morning' : h < 17 ? 'time-day' : 'time-evening');
    /* солнце/луна идут по дуге в зависимости от часа */
    var body = $('skyBody');
    if (body) {
      var mins = h + now.getMinutes() / 60;
      var isNight = h >= 22 || h < 5;
      var phase;
      if (isNight) phase = (((mins + 24 - 18) % 24) / 12);
      else phase = Math.max(0, Math.min(1, (mins - 6) / 12));
      body.className = 'sky-body ' + (isNight ? 'moon' : 'sun');
      body.textContent = isNight ? '🌙' : '☀️';
      body.style.left = (8 + phase * 78) + '%';
      body.style.top = (16 - Math.sin(phase * Math.PI) * 9) + '%';
    }
  }
  function renderWeather() {
    $('weatherLine').textContent = weather.emoji + ' Сейчас за окном: ' + weather.name + '. ' + weather.line;
    var wchip = $('weatherChip');
    if (wchip) wchip.textContent = weather.emoji + ' ' + weather.name;
    var fx = $('weatherFx');
    fx.innerHTML = '';
    var i, el;
    if (weather.fx === 'rain') {
      for (i = 0; i < 42; i++) { el = document.createElement('div'); el.className = 'wdrop'; el.style.left = Math.random() * 100 + '%'; el.style.animationDelay = (Math.random() * 0.7) + 's'; fx.appendChild(el); }
    } else if (weather.fx === 'snow') {
      for (i = 0; i < 34; i++) { el = document.createElement('div'); el.className = 'wsnow'; el.style.left = Math.random() * 100 + '%'; el.style.animationDelay = (Math.random() * 3.4) + 's'; fx.appendChild(el); }
    } else if (weather.fx === 'fog') {
      el = document.createElement('div'); el.className = 'wfog'; fx.appendChild(el);
    } else if (weather.fx === 'leaves') {
      for (i = 0; i < 7; i++) { el = document.createElement('div'); el.className = 'wleaf'; el.textContent = '🍃'; el.style.top = (10 + Math.random() * 50) + '%'; el.style.animationDelay = (Math.random() * 4) + 's'; fx.appendChild(el); }
    }
  }

  /* --- эффекты --- */
  function fx(text, xPct, yPct) {
    var el = document.createElement('div');
    el.className = 'fx'; el.textContent = text;
    el.style.left = (xPct || 50) + '%'; el.style.top = (yPct || 45) + '%';
    $('fxLayer').appendChild(el);
    setTimeout(function () { el.remove(); }, 1200);
  }
  function jump() {
    var el = $('petSquash');
    if (el.animate) {
      el.animate([
        { transform: 'scale(1,1) translateY(0)' },
        { transform: 'scale(1.12,0.82) translateY(6px)', offset: 0.25 },
        { transform: 'scale(0.9,1.14) translateY(-26px)', offset: 0.55 },
        { transform: 'scale(1.05,0.95) translateY(0)', offset: 0.8 },
        { transform: 'scale(1,1) translateY(0)' }
      ], { duration: 620, easing: 'ease-out' });
    } else { sfx.pop(); }
  }
  function questProgress(id, by) {
    if (state.quest.id === id && !state.quest.done) {
      state.quest.progress += (by || 1);
      if (state.quest.progress >= state.quest.goal) {
        state.quest.done = true;
        setStars(loadStars() + 5);
        say('Задание дня — готово! +5 ★', 3500);
        sfx.levelup();
      }
    }
  }
  function gainXp(n) {
    if (addXp(state, n)) {
      sfx.levelup();
      setTimeout(function () {
        showModal('Новая стадия: ' + stageForLevel(state.level) + '!',
          state.name + ' вырос до уровня ' + state.level + '.\nНовая стадия — «' + stageForLevel(state.level) + '». Уши ПУФа стали больше, а настроение — лучше!\nЗагляните в магазин нарядов: там уже ждут аксессуары.');
        for (var i = 0; i < 8; i++) setTimeout(function () { fx('⭐', 30 + Math.random() * 40, 35 + Math.random() * 20); }, i * 110);
      }, 350);
    }
  }

  /* --- действия --- */
  var petting = 0;
  var clickTimes = [];
  var justDragged = false;

  /* --- скрытые механики --- */
  var ritualStage = 0, ritualT = 0, ritualPets = 0;
  function ritualTouch(kind) {
    var now = Date.now();
    if (kind === 'feed') { ritualStage = 1; ritualT = now; ritualPets = 0; }
    else if (kind === 'wash' && ritualStage === 1) {
      if (now - ritualT < 25000) { ritualStage = 2; ritualT = now; ritualPets = 0; } else ritualStage = 0;
    } else if (kind === 'pet' && ritualStage === 2) {
      if (now - ritualT < 20000) {
        ritualPets += 1;
        if (ritualPets >= 5) {
          ritualStage = 0; ritualPets = 0;
          setStars(loadStars() + 5);
          unlock('ritual');
          tele('ritual');
          say('РИТУАЛ ПУФА! Кормил, мыл, гладил — ты настоящий друг! +5 ★', 4500);
          sfx.levelup();
          gainXp(8);
          for (var ri = 0; ri < 6; ri++) setTimeout(function () { fx('⭐', 30 + Math.random() * 40, 35 + Math.random() * 20); }, ri * 120);
        }
      } else ritualStage = 0;
    }
  }
  var squareOn = false;
  function doSquare() {
    if (squareOn || state.sleeping) return;
    squareOn = true;
    unlock('square');
    tele('square_mode');
    var svg = $('petSvg');
    svg.classList.add('square');
    var body = $('bodyEllipse'); if (body) body.style.display = 'none';
    var sq = $('squareBody'); if (sq) sq.toggleAttribute('hidden', false);
    state.happy = clamp100(state.happy - 8);
    say(pickFrom(['КВАДРАТНЫЙ! И ЗЛОЙ!', 'НЕ ДЕРЖИ ТАК ДОЛГО!', 'УГЛОВАТЫЙ И ОБИЖЕННЫЙ!'], 'square'), 4200);
    sfx.nom(); buzz(60);
    render();
    setTimeout(function () {
      squareOn = false;
      svg.classList.remove('square');
      if (body) body.style.display = '';
      if (sq) sq.toggleAttribute('hidden', true);
      say('Фух… снова круглый. Прости за квадратность.', 3800);
      render();
    }, 5000);
  }
  function secretHold() {
    if (state.sleeping) return;
    unlock('holdsecret');
    tele('hold_secret');
    var el = $('petSquash');
    if (el.animate) el.animate([
      { transform: 'scale(1,1)' }, { transform: 'scale(1.3,1.3)' }, { transform: 'scale(1,1)' }
    ], { duration: 700, easing: 'ease-out' });
    fx('⭐', 42, 38); fx('⭐', 58, 34);
    sfx.star(6);
    say('Ты держишь меня… щекотно-щекотно! Ещё чуть-чуть — и я взорвусь… шутка. Надулся!', 3600);
  }
  /* ПУФа можно перетаскивать по комнате — отпустите, и он пружинно вернётся */
  (function dragPet() {
    var btn = $('petBtn');
    var sx = 0, sy = 0, dragging = false, baseLeft = 0, baseBottom = 48;
    var holdT1 = null, holdT2 = null;
    function clearHolds() { clearTimeout(holdT1); clearTimeout(holdT2); holdT1 = holdT2 = null; }
    btn.addEventListener('pointerdown', function (e) {
      sx = e.clientX; sy = e.clientY; dragging = false;
      var r = btn.getBoundingClientRect();
      baseLeft = r.left + r.width / 2;
      baseBottom = stageEl.getBoundingClientRect().bottom - r.bottom;
      btn.setPointerCapture && e.pointerId !== undefined && btn.setPointerCapture(e.pointerId);
      /* долгое удержание без движения: 1.2 сек — секрет, 3.2 сек — квадратный и злой (очень редко) */
      clearHolds();
      holdT1 = setTimeout(secretHold, 1200);
      holdT2 = setTimeout(doSquare, 3200);
    });
    btn.addEventListener('pointermove', function (e) {
      if (e.buttons !== 1 && e.pointerType === 'mouse') return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!dragging && Math.hypot(dx, dy) > 7) { dragging = true; clearHolds(); }
      if (dragging) {
        btn.style.transition = 'none';
        btn.style.left = (baseLeft + dx) + 'px';
        btn.style.bottom = Math.max(30, baseBottom - dy) + 'px';
      }
    });
    function release() {
      clearHolds();
      if (!dragging) return;
      dragging = false; justDragged = true;
      btn.style.transition = 'left .45s cubic-bezier(.2,1.6,.4,1), bottom .45s cubic-bezier(.2,1.6,.4,1)';
      btn.style.left = ''; btn.style.bottom = '';
      setTimeout(function () { btn.style.transition = ''; justDragged = false; }, 480);
      jump(); sfx.pop();
      say(['Вжик! Я тут!', 'Пружинка — это я!', 'Перенёс меня? Мур!'][Math.floor(Math.random() * 3)], 2200);
      state.happy = clamp100(state.happy + 3);
      state.stats.pets += 1;
      render();
    }
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    /* страховка: отпускание вне кнопки / потеря фокуса не оставляют питомца висеть вдали */
    window.addEventListener('pointerup', release);
    window.addEventListener('blur', release);
  })();
  $('petBtn').addEventListener('click', function () {
    if (justDragged) return;
    if (state.sleeping) { say('Тшш… ПУФ спит. Разбудите кнопкой «Разбудить».', 2500); return; }
    jump(); sfx.pop(); buzz(8);
    state.happy = clamp100(state.happy + 2);
    petting += 1; state.petsToday += 1;
    state.stats.pets += 1;
    /* секрет: 20 быстрых кликов — турбо-режим */
    var nowTs = Date.now();
    clickTimes = clickTimes.filter(function (t) { return nowTs - t < 3000; });
    clickTimes.push(nowTs);
    if (clickTimes.length >= 20) {
      clickTimes = [];
      var svg = $('petSvg');
      svg.classList.add('turbo');
      unlock('turbo');
      say('ТУРБО-ПУФ! Слишком быстро!', 2600);
      setTimeout(function () { svg.classList.remove('turbo'); }, 2600);
    }
    questProgress('pet10', 1);
    if (petting % 5 === 0) { gainXp(2); fx('💛'); }
    if (petting % 3 === 0) say(pickFrom(PET_PHRASES, 'pet'), 2200);
    ritualTouch('pet');
    render();
  });

  /* секрет: 5 быстрых кликов по небу/саду — падающая звезда */
  var skyClicks = [];
  stageEl.addEventListener('pointerdown', function (e) {
    if (e.target.closest && e.target.closest('button, input')) return;
    var now = Date.now();
    skyClicks = skyClicks.filter(function (t) { return now - t < 4000; });
    skyClicks.push(now);
    if (skyClicks.length >= 5) {
      skyClicks = [];
      fx('⭐', 15 + Math.random() * 70, 12 + Math.random() * 15);
      sfx.star(7);
      tele('sky_secret');
      say('Видел падающую звезду? Я загадал желание: ещё гладить. И семечки.', 4200);
    }
  });

  $('feedBtn').addEventListener('click', function () {
    $('foodTray').hidden = !$('foodTray').hidden;
    if (!$('foodTray').hidden) $('shopTray').hidden = true;
  });
  document.querySelectorAll('.food[data-food]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var foodId = btn.getAttribute('data-food');
      var food = FOODS[foodId];
      if (!food || state.sleeping) return;
      sfx.nom(); jump(); buzz(14);
      if (state.lastFood === foodId) state.sameFood += 1; else { state.lastFood = foodId; state.sameFood = 1; }
      state.stats.feeds += 1;
      tele('feed', { food: foodId });
      state.memory.foodCounts[foodId] = (state.memory.foodCounts[foodId] || 0) + 1;
      var fav = null, favN = -1;
      for (var fk in state.memory.foodCounts) if (state.memory.foodCounts[fk] > favN) { favN = state.memory.foodCounts[fk]; fav = fk; }
      state.memory.favFood = fav;
      ritualTouch('feed');
      var happyGain = state.sameFood >= 3 ? 0 : food.happy;
      state.hunger = clamp100(state.hunger + food.hunger);
      state.happy = clamp100(state.happy + happyGain);
      state.energy = clamp100(state.energy + food.energy);
      state.clean = clamp100(state.clean + food.clean);
      gainXp(6);
      questProgress('feed3', 1);
      var fly = document.createElement('div');
      fly.className = 'food-fly'; fly.textContent = food.emoji;
      fly.style.left = '12%'; fly.style.top = '70%';
      $('stage').appendChild(fly);
      if (fly.animate) {
        fly.animate([
          { transform: 'translate(0,0) rotate(0deg) scale(1)' },
          { transform: 'translate(' + (stageEl.clientWidth * 0.32) + 'px,-90px) rotate(200deg) scale(1.2)' },
          { transform: 'translate(' + (stageEl.clientWidth * 0.42) + 'px,-30px) rotate(340deg) scale(.4)', opacity: 0.2 }
        ], { duration: 750, easing: 'ease-in' }).onfinish = function () { fly.remove(); };
      } else setTimeout(function () { fly.remove(); }, 750);
      setTimeout(function () {
        say(state.sameFood >= 3 ? 'Опять то же самое? Давай другое!' : pickFrom(food.phrases || [food.phrase], 'food:' + foodId), 3400);
        fx(food.emoji, 48, 52);
      }, 500);
      render();
    });
  });

  $('washBtn').addEventListener('click', function () {
    if (state.sleeping) return;
    sfx.bubble(); setTimeout(sfx.squeak, 260); buzz(10);
    state.stats.washes += 1;
    tele('wash');
    ritualTouch('wash');
    state.clean = clamp100(state.clean + 30);
    state.happy = clamp100(state.happy + 4);
    gainXp(5);
    questProgress('wash2', 1);
    for (var i = 0; i < 12; i++) {
      (function (n) {
        setTimeout(function () {
          var b = document.createElement('div');
          b.className = 'bubbles-fx';
          b.style.left = (34 + Math.random() * 32) + '%';
          b.style.bottom = '26%';
          b.style.width = b.style.height = (18 + Math.random() * 26) + 'px';
          $('fxLayer').appendChild(b);
          setTimeout(function () { b.remove(); }, 1650);
        }, n * 90);
      })(i);
    }
    say(pickFrom(WASH_PHRASES, 'wash'), 3200);
    jump(); render();
  });

  $('sleepBtn').addEventListener('click', function () {
    state.sleeping = !state.sleeping;
    if (state.sleeping) {
      sfx.sleep();
      state.stats.sleeps += 1;
      say(pickFrom(SLEEP_PHRASES, 'sleep'), 3000);
      questProgress('sleep1', 1);
      $('foodTray').hidden = true;
    } else {
      sfx.pop();
      say(pickFrom(WAKE_PHRASES, 'wake'), 3000);
      gainXp(4);
    }
    render();
  });

  /* мини-игра «Звёздный дождь» внутри комнаты */
  var catchInt = null, catchLeft = 0, catchScore = 0;
  function spawnCatchStar(layer) {
    var s = document.createElement('button');
    s.className = 'catch-star'; s.textContent = '★';
    s.style.left = (6 + Math.random() * 82) + '%';
    s.setAttribute('aria-label', 'Звезда');
    s.tabIndex = -1;
    s.addEventListener('pointerdown', function () {
      s.remove(); catchScore += 1;
      state.happy = clamp100(state.happy + 3);
      setStars(loadStars() + 1);
      gainXp(1);
      sfx.star(catchScore);
      fx('★', 20 + Math.random() * 60, 40);
      $('catchTimer').textContent = '★ ' + catchScore + ' · ' + catchLeft + 'с';
      render();
    });
    layer.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.remove(); }, 2350);
  }
  $('playBtn').addEventListener('click', function () {
    if (state.sleeping || catchInt) return;
    $('foodTray').hidden = true; $('shopTray').hidden = true;
    var layer = $('catchLayer'), timer = $('catchTimer');
    layer.hidden = false; timer.hidden = false;
    catchScore = 0; catchLeft = 15;
    timer.textContent = '★ 0 · 15с — ловите звёзды!';
    say('Звёзды падают! Ловите быстрее!', 2600);
    jump(); sfx.pop(); buzz(12);
    /* цепочка таймеров: темп растёт к финалу, останавливается одним флагом */
    var spawnTimerId = null;
    var catchRun = true;
    function scheduleStar() {
      if (!catchRun) return;
      spawnTimerId = setTimeout(function () {
        if (!catchRun) return;
        spawnCatchStar(layer);
        scheduleStar(Math.max(270, 540 - (15 - catchLeft) * 20));
      }, Math.max(270, 540 - (15 - catchLeft) * 20));
    }
    scheduleStar();
    catchInt = setInterval(function () {
      catchLeft -= 1;
      timer.textContent = '★ ' + catchScore + ' · ' + catchLeft + 'с';
      if (catchLeft <= 0) {
        clearInterval(catchInt); clearTimeout(spawnTimerId); catchRun = false; catchInt = null;
        layer.hidden = true; timer.hidden = true; layer.innerHTML = '';
        state.stats.plays += 1;
        state.stats.starsCaught += catchScore;
        tele('pet_play_end', { score: catchScore });
        var bonus = Math.floor(catchScore / 5);
        if (bonus > 0) { setStars(loadStars() + bonus); gainXp(bonus * 2); }
        state.happy = clamp100(state.happy + Math.min(15, catchScore));
        questProgress('play1', 1);
        say('Поймано звёзд: ' + catchScore + (bonus ? '. Бонус +' + bonus + ' ★' : '.') + ' Ура!', 3800);
        sfx.levelup();
        render();
      }
    }, 1000);
  });

  /* лавка */
  $('shopBtn').addEventListener('click', function () {
    $('shopTray').hidden = !$('shopTray').hidden;
    if (!$('shopTray').hidden) $('foodTray').hidden = true;
    render();
  });
  document.querySelectorAll('.acc-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-acc');
      var acc = ACCESSORIES.filter(function (a) { return a.id === id; })[0];
      if (state.owned.indexOf(id) >= 0) {
        state.accessory = (state.accessory === id) ? null : id;
        sfx.pop();
      } else if (loadStars() >= acc.cost) {
        setStars(loadStars() - acc.cost);
        state.owned.push(id);
        state.accessory = id;
        sfx.star(8);
        say('Новая обновка! Как красиво!', 3200);
        jump();
      } else {
        say('Не хватает звёздочек. Поиграйте в «СЛОВИ ЗВЕЗДУ»!', 3200);
        sfx.nom();
      }
      render();
    });
  });
  $('accOff').addEventListener('click', function () { state.accessory = null; render(); });

  /* цвет тела */
  document.querySelectorAll('.color-swatch').forEach(function (sw) {
    sw.addEventListener('click', function () {
      state.color = sw.getAttribute('data-color');
      sfx.pop(); buzz(10);
      say(['Новый цвет! Как я выгляжу?', 'Вау, перекрасился!', 'Цвет настроения — выбран!'][Math.floor(Math.random() * 3)], 2600);
      jump();
      tele('color_change', { color: state.color });
      render();
    });
  });

  /* декор комнаты: покупка за звёздочки, повторный клик убирает */
  document.querySelectorAll('.decor-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var key = b.getAttribute('data-decor');
      state.decor = state.decor || [];
      var idx = state.decor.indexOf(key);
      if (idx >= 0) {
        state.decor.splice(idx, 1);
        say('Убрал. Комната снова просторная!', 2400);
      } else if (loadStars() >= DECOR_PRICES[key]) {
        setStars(loadStars() - DECOR_PRICES[key]);
        state.decor.push(key);
        sfx.star(7);
        say(['Растение! Теперь я почти в саду.', 'Лампа! Вечером будет уютно.', 'Гирлянда! Праздник каждый день!'][['plant', 'lamp', 'garland'].indexOf(key)] || 'Красота!', 3200);
        jump();
      } else {
        say('Не хватает звёздочек на декор. Поиграйте в «СЛОВИ ЗВЕЗДУ»!', 3200);
        sfx.nom();
      }
      tele('decor_toggle', { decor: key });
      render();
    });
  });

  /* кликабельный декор: у комнаты есть свои шутки */
  function decorTap(id, phrases) {
    var el = $(id);
    if (!el) return;
    el.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      sfx.pop();
      say(phrases[Math.floor(Math.random() * phrases.length)], 2800);
      fx('✨', 18 + Math.random() * 64, 22 + Math.random() * 20);
    });
  }
  decorTap('decorPlant', ['Это мой сад в горшке. Я его охраняю.', 'Листики шепчут: «мур». Наверное.']);
  decorTap('decorLamp', ['Светит — и настроение светится.', 'Лампа знает много хороших историй. Всегда молчит.'] );
  (function () {
    var g = $('decorGarland');
    if (g) g.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      sfx.star(5);
      say('Гирлянда! Почти как звёзды, только ближе.', 2800);
    });
  })();

  /* имя */
  function startRename() {
    var btn = $('nameBtn');
    if (!btn || btn.tagName !== 'BUTTON') return;
    var inp = document.createElement('input');
    inp.className = 'name-input'; inp.value = state.name; inp.maxLength = 14;
    inp.setAttribute('aria-label', 'Новое имя ПУФа');
    btn.replaceWith(inp);
    inp.focus(); inp.select();
    var finished = false;
    function done() {
      if (finished) return; finished = true;
      var v = inp.value.trim().slice(0, 14);
      if (v) state.name = v;
      inp.replaceWith(btn);
      btn.addEventListener('click', startRename);
      render();
      say('Теперь меня зовут ' + state.name + '! Мур!', 2800);
      save();
    }
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') done(); if (e.key === 'Escape') { inp.value = state.name; done(); } });
    inp.addEventListener('blur', done);
  }
  $('nameBtn').addEventListener('click', startRename);

  /* звук */
  $('soundBtn').addEventListener('click', function () {
    state.sound = !state.sound;
    if (state.sound) sfx.pop();
    render();
  });

  /* сброс */
  $('resetBtn').addEventListener('click', function () {
    if (!confirm('Начать жизнь ПУФа заново? Звёздочки и рекорды «СЛОВИ ЗВЕЗДУ» сохранятся.')) return;
    var stars = loadStars();
    state = defaultState();
    setStars(stars);
    renderWeather(); setTimeOfDay(); render(); idlePhrase();
    say('Мур… Я снова капелька. Здравствуйте!', 3000);
  });

  /* модалка */
  function showModal(title, text) {
    $('modalTitle').textContent = title;
    $('modalText').textContent = text;
    $('modal').hidden = false;
    $('modalBtn').focus();
  }
  $('modalBtn').addEventListener('click', function () { $('modal').hidden = true; });
  $('modal').addEventListener('click', function (e) { if (e.target === $('modal')) $('modal').hidden = true; });

  /* шаринг: карточка 1080×1080 */
  $('shareBtn').addEventListener('click', function () {
    tele('share_click', { via: 'card' });
    try {
      var c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
      var x = c.getContext('2d');
      var g = x.createLinearGradient(0, 0, 0, 1080);
      g.addColorStop(0, '#FFE9C9'); g.addColorStop(0.55, '#BDEBFF'); g.addColorStop(1, '#8FE3C0');
      x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
      x.fillStyle = '#232946'; x.font = '900 54px Nunito, sans-serif'; x.textAlign = 'center';
      x.fillText('★ ★ ★', 540, 110);
      /* тело ПУФа */
      x.beginPath(); x.ellipse(540, 520, 300, 270, 0, 0, Math.PI * 2);
      x.fillStyle = state.color || '#2EC4B6'; x.fill(); x.lineWidth = 16; x.strokeStyle = '#232946'; x.stroke();
      x.beginPath(); x.ellipse(430, 420, 90, 52, -0.3, 0, Math.PI * 2); x.fillStyle = '#7FE7DC'; x.fill();
      x.fillStyle = '#232946';
      x.beginPath(); x.ellipse(440, 500, 36, 50, 0, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.ellipse(640, 500, 36, 50, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff';
      x.beginPath(); x.arc(452, 482, 12, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(652, 482, 12, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#232946'; x.lineWidth = 16; x.lineCap = 'round';
      x.beginPath(); x.arc(540, 580, 80, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
      x.fillStyle = '#FF8FAB';
      x.beginPath(); x.ellipse(360, 580, 52, 30, 0, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.ellipse(720, 580, 52, 30, 0, 0, Math.PI * 2); x.fill();
      if (state.accessory === 'wreath') { x.font = '90px serif'; x.fillText('🌼🌼🌼', 540, 300); }
      if (state.accessory === 'cap') { x.font = '110px serif'; x.fillText('🧢', 540, 300); }
      if (state.accessory === 'glasses') { x.font = '80px serif'; x.fillText('👓', 540, 500); }
      if (state.accessory === 'scarf') { x.font = '90px serif'; x.fillText('🧣', 540, 800); }
      if (state.accessory === 'crown') { x.font = '110px serif'; x.fillText('👑', 540, 300); }
      if (state.accessory === 'bowtie') { x.font = '80px serif'; x.fillText('🎀', 540, 800); }
      if (state.accessory === 'sunglasses') { x.font = '80px serif'; x.fillText('🕶️', 540, 500); }
      if (state.accessory === 'headphones') { x.font = '90px serif'; x.fillText('🎧', 540, 300); }
      if (state.accessory === 'flower') { x.font = '90px serif'; x.fillText('🌸', 540, 300); }
      if (state.accessory === 'wizard') { x.font = '110px serif'; x.fillText('🧙', 540, 300); }
      x.fillStyle = '#232946';
      x.font = '700 84px Fredoka, sans-serif';
      x.fillText(state.name, 540, 880);
      x.font = '800 44px Nunito, sans-serif';
      x.fillText(stageForLevel(state.level) + ' · уровень ' + state.level + ' · серия ' + state.streak + ' дн.', 540, 940);
      x.font = '700 36px Nunito, sans-serif'; x.fillStyle = '#232946AA';
      x.fillText('Мой любимый питомец · ПУФ', 540, 1010);
      c.toBlob(function (blob) {
        if (!blob) return;
        var file = null;
        try { file = new File([blob], 'puff-friend.png', { type: 'image/png' }); } catch (e) {}
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: 'Мой ПУФ', text: 'Мой ПУФ — ' + stageForLevel(state.level) + ', уровень ' + state.level + ', серия ' + state.streak + ' дн. Заведите своего!' })
            .then(function () { tele('share_done', { via: 'native' }); })
            .catch(function () { download(blob); });
        } else download(blob);
      }, 'image/png');
      function download(blob) {
        tele('share_done', { via: 'download' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'puff-friend.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      }
      say('Карточка готова! Отправьте друзьям — пусть заводят своих пуфов.', 3600);
    } catch (e) { say('Не удалось сделать карточку в этом браузере.', 3000); }
  });

  /* копирование результата текстом — для чатов без картинок */
  $('copyBtn').addEventListener('click', function () {
    var text = '🐾 ' + state.name + ' · ' + stageForLevel(state.level) + ' · ур. ' + state.level + '\n' +
      'серия ' + state.streak + ' дн. · звёздочек ★ ' + loadStars() + ' · кормлений ' + ((state.stats || {}).feeds || 0) + '\n' +
      'Заведите своего питомца. Сможешь лучше?';
    function done() { tele('copy_done'); showToast('📋 Результат скопирован — вставьте в чат!'); say('Скопировал! Отправьте друзьям.', 2800); }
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

  /* горячие клавиши: 1 — еда, 2 — играть, 3 — мыть, 4 — спать; секрет: 1-2-3-4-1-2-3-4 подряд */
  var keySeq = '';
  document.addEventListener('keydown', function (e) {
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (['1','2','3','4'].indexOf(e.key) >= 0) {
      keySeq = (keySeq + e.key).slice(-8);
      if (keySeq === '12341234') {
        keySeq = '';
        var svgD = $('petSvg');
        svgD.classList.add('turbo');
        unlock('discopet');
        tele('disco_pet');
        say('ДИСКО-ПУФ! Радуга пошла!', 4200);
        sfx.levelup();
        setTimeout(function () { svgD.classList.remove('turbo'); }, 6000);
      }
    }
    if (e.key === '1') $('feedBtn').click();
    else if (e.key === '2') $('playBtn').click();
    else if (e.key === '3') $('washBtn').click();
    else if (e.key === '4') $('sleepBtn').click();
  });

  /* --- чат с ПУФом и голос (локально, без сети) --- */
  var voiceOn = false;
  try { voiceOn = localStorage.getItem('puff-voice') === 'on'; } catch (e) {}
  function speakText(text) {
    if (!voiceOn || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU'; u.pitch = 1.7; u.rate = 1.05;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }
  function addChat(who, text) {
    var log = $('chatLog');
    if (!log) return;
    var div = document.createElement('div');
    div.className = 'chat-line ' + who;
    div.textContent = (who === 'me' ? 'Вы: ' : 'ПУФ: ') + text;
    log.appendChild(div);
    while (log.children.length > 30) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  function sendChat() {
    var inp = $('chatInput');
    if (!inp) return;
    var text = inp.value.trim();
    if (!text) return;
    inp.value = '';
    addChat('me', text);
    hideAnswers();
    var res = chatReply(text, {
      hour: new Date().getHours(), hunger: state.hunger, energy: state.energy,
      clean: state.clean, happy: state.happy, weatherName: weather.name,
      yourName: state.memory.yourName,
      favFood: state.memory.favFood ? FOOD_NAMES[state.memory.favFood] : null,
      sleeping: state.sleeping, petName: state.name, level: state.level
    });
    addChat('pet', res.reply);
    lastChatTs = Date.now();
    say(res.reply, 5200);
    if (res.intent === 'love' || res.intent === 'comfort' || res.intent === 'greeting') {
      state.happy = clamp100(state.happy + 3);
      fx('💛');
    }
    state.memory.interactions += 1;
    tele('chat_send', { intent: res.intent });
    render();
  }
  var chatSendBtn = $('chatSend');
  if (chatSendBtn) chatSendBtn.addEventListener('click', sendChat);
  var chatInp = $('chatInput');
  if (chatInp) chatInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') sendChat(); });
  var voiceBtn = $('voiceBtn');
  function paintVoiceBtn() {
    if (!voiceBtn) return;
    voiceBtn.textContent = voiceOn ? '🔊 Голос' : '🔇 Голос';
    voiceBtn.setAttribute('aria-pressed', voiceOn ? 'true' : 'false');
  }
  if (voiceBtn) voiceBtn.addEventListener('click', function () {
    voiceOn = !voiceOn;
    try { localStorage.setItem('puff-voice', voiceOn ? 'on' : 'off'); } catch (e) {}
    paintVoiceBtn();
    if (voiceOn) speakText(bubble.textContent);
    else { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} }
  });
  paintVoiceBtn();

  /* дыхание пружинки + тики */
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) {
    var bPhase = 0, bLast = Date.now();
    (function breathe() {
      var nowB = Date.now();
      var speed = state.sleeping ? 0.55 : moodFor(state) === 'sleepy' ? 0.8 : state.happy >= 75 ? 1.45 : 1;
      bPhase += (nowB - bLast) / 1000 * 2.1 * speed;
      bLast = nowB;
      var sx = 1 + Math.sin(bPhase) * 0.028, sy = 1 - Math.sin(bPhase) * 0.032;
      $('petSquash').style.transform = 'scale(' + sx + ',' + sy + ')';
      requestAnimationFrame(breathe);
    })();
  }
  setInterval(function () {
    if (!document.hidden) {
      applyDecay(state, 1, weather.id);
      if (state.sleeping && state.energy >= 99) { state.sleeping = false; say(pickFrom(WAKE_PHRASES, 'wake'), 3000); }
      render();
    }
  }, 1000);
  setInterval(function () {
    if (!state.sleeping && !$('catchLayer').hidden === false && !chatActive) {
      if (Math.random() < 0.35) maybeAsk(); else idlePhrase();
    }
  }, 14000);
  setInterval(function () {
    setTimeOfDay();
    /* погода живёт: каждые 2 часа может смениться — ПУФ это замечает и комментирует */
    var fresh = weatherForDate(weatherSlotKey());
    if (fresh.id !== weather.id) {
      weather = fresh;
      renderWeather();
      tele('weather_change', { weather: weather.id });
      if (!state.sleeping && !chatActive) say('Погода сменилась: ' + weather.name + '! ' + weather.line, 4500);
    }
  }, 60000);
  /* сердечки сами по себе, когда ПУФ счастлив */
  setInterval(function () {
    if (!document.hidden && !state.sleeping && state.happy > 55 && !$('catchLayer').hidden === false) {
      fx('💛', 32 + Math.random() * 36, 30 + Math.random() * 18);
    }
  }, 7000);
  /* разблокировка звука по первому касанию */
  document.addEventListener('pointerdown', function () {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) {}
  }, { once: true });

  markVisit();
  tele('visit');
  setStars(loadStars());
  setTimeOfDay();
  renderWeather();
  render();
  idlePhrase();
})();
