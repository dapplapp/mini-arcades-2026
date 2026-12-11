// Тесты чистой логики мини-игр. Запуск: node viral-games/test_logic.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
let fails = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: got=${JSON.stringify(got)} want=${JSON.stringify(want)}`);
  if (!ok) fails++;
}
function loadLogic(file, globalName) {
  const code = readFileSync(join(here, file), 'utf8');
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox.window[globalName];
}

const puff = loadLogic('pet/game.js', '__puffLogic');
const cat = loadLogic('catch/game.js', '__catchLogic');

// --- ПУФ: стадии и опыт ---
eq('stage L1', puff.stageForLevel(1), 'Капелька');
eq('stage L3', puff.stageForLevel(3), 'Пуф');
eq('stage L5', puff.stageForLevel(5), 'Звёздочка');
eq('stage L9', puff.stageForLevel(9), 'Суперпуф');
eq('xpNeed L1', puff.xpNeedForLevel(1), 50);
eq('xpNeed L3', puff.xpNeedForLevel(3), 90);
const st = { level: 1, xp: 40, hunger: 50, happy: 50, energy: 50, clean: 50, sleeping: false };
eq('addXp levelup flag', puff.addXp(st, 20), true);
eq('level after 60xp', st.level, 2);
eq('xp remainder', st.xp, 10);

// --- ПУФ: распад и сон ---
const awake = { hunger: 80, happy: 80, energy: 80, clean: 80, sleeping: false };
puff.applyDecay(awake, 3600, 'dozhd');
eq('hunger after 1h awake', Math.round(awake.hunger), 20); // -1.0/мин * 60 = -60
eq('clean after 1h rain (x2)', Math.round(awake.clean), 20); // -0.5*2/мин * 60 = -60
const sleeper = { hunger: 80, happy: 80, energy: 20, clean: 80, sleeping: true };
puff.applyDecay(sleeper, 600, 'zhara');
eq('energy grows in sleep', sleeper.energy > 20, true);
eq('sleep neg energy decay sign', puff.decayFor(600, 'zhara', true).energy < 0, true);
eq('clamp low', puff.clamp100(-5), 0);
eq('clamp high', puff.clamp100(150), 100);

// --- ПУФ: настроение, погода, квест ---
eq('mood hungry', puff.moodFor({ sleeping: false, hunger: 10 }), 'hungry');
eq('mood sleepy', puff.moodFor({ sleeping: true, hunger: 90, energy: 90 }), 'sleepy');
eq('mood sleepy by tired', puff.moodFor({ sleeping: false, hunger: 90, energy: 10 }), 'sleepy');
eq('mood happy', puff.moodFor({ sleeping: false, hunger: 90 }), 'happy');
eq('greeting morning', puff.greetingForHour(9), 'morning');
eq('greeting day', puff.greetingForHour(14), 'day');
eq('greeting evening', puff.greetingForHour(19), 'evening');
eq('greeting night', puff.greetingForHour(23), 'night');
eq('nextIndex avoids prev', (() => { let last = -1; for (let i = 0; i < 200; i++) { const n = puff.nextIndex(5, last, Math.random()); if (n === last || n < 0 || n > 4) return false; last = n; } return true; })(), true);
eq('nextIndex single', puff.nextIndex(1, 0, 0.5), 0);
eq('moodlabel sleeping', puff.moodLabelFor({ sleeping: true, hunger: 90, energy: 90, clean: 90, happy: 90 }).label, 'Спит');
eq('moodlabel hungry', puff.moodLabelFor({ sleeping: false, hunger: 10, energy: 90, clean: 90, happy: 90 }).label, 'Голодный');
eq('moodlabel happy', puff.moodLabelFor({ sleeping: false, hunger: 90, energy: 90, clean: 90, happy: 95 }).label, 'Счастливый');
eq('chat greeting intent', puff.chatReply('Привет!', { hour: 10, hunger: 90, energy: 90, clean: 90, happy: 90 }).intent, 'greeting');
eq('chat greeting uses name', puff.chatReply('привет', { hour: 10, hunger: 90, energy: 90, clean: 90, happy: 90, yourName: 'Аня' }).reply.includes('Аня'), true);
eq('chat greeting no double bang', puff.chatReply('привет', { hour: 23, hunger: 90, energy: 90, clean: 90, happy: 90 }).reply.includes('!!'), false);
eq('chat hungry status', puff.chatReply('Как дела?', { hour: 12, hunger: 10, energy: 90, clean: 90, happy: 90 }).reply.includes('Животик'), true);
eq('chat weather intent', puff.chatReply('Какая погода?', { hour: 12, weatherName: 'Дождь' }).intent, 'weather');
eq('chat joke intent', puff.chatReply('Расскажи шутку', { hour: 12 }).intent, 'joke');
eq('chat love intent', puff.chatReply('Я тебя люблю', { hour: 12 }).intent, 'love');
eq('chat sleeping guard', puff.chatReply('как дела', { hour: 12, sleeping: true }).intent, 'sleeping');
eq('chat fallback non-empty', puff.chatReply('asdfgh', { hour: 12 }).reply.length > 10, true);
eq('weather slot stable within block', puff.weatherSlotKey(new Date(2026, 11, 12, 10, 30)), puff.weatherSlotKey(new Date(2026, 11, 12, 11, 59)));
eq('weather slot changes across blocks', puff.weatherSlotKey(new Date(2026, 11, 12, 10, 30)) !== puff.weatherSlotKey(new Date(2026, 11, 12, 13, 0)), true);
eq('dateKey', puff.dateKey(new Date(2026, 11, 12)), '2026-12-12');
const w1 = puff.weatherForDate('2026-12-12');
eq('weather deterministic', puff.weatherForDate('2026-12-12').id, w1.id);
eq('weather is a known weather', ['moroz','zhara','dozhd','mokryy','snegopad','tuman','veter','ottepel'].includes(w1.id), true);
// --- ПУФ: заморозка серии ---
eq('streak next day', puff.streakAfterGap('2026-12-11', '2026-12-12', 5), 6);
eq('streak freeze 1 missed day', puff.streakAfterGap('2026-12-10', '2026-12-12', 5), 5);
eq('streak reset after gap', puff.streakAfterGap('2026-12-01', '2026-12-12', 5), 1);
eq('streak same day', puff.streakAfterGap('2026-12-12', '2026-12-12', 5), 5);
eq('daysBetween month boundary', puff.daysBetween('2026-11-30', '2026-12-02'), 2);

const q1 = puff.questForDate('2026-12-12');
eq('quest has goal', q1.goal >= 1, true);
eq('quest deterministic', puff.questForDate('2026-12-12').id, q1.id);

// --- СЛОВИ ЗВЕЗДУ ---
eq('rank 0', cat.rankForScore(0), 'Новичок');
eq('rank 200', cat.rankForScore(200), 'Меткий глаз');
eq('rank 400', cat.rankForScore(400), 'Снайпер звёзд');
eq('rank 800', cat.rankForScore(800), 'Легенда');
eq('stars 24', cat.starsEarned(24), 0);
eq('stars 25', cat.starsEarned(25), 1);
eq('stars 650', cat.starsEarned(650), 26);
eq('mult combo0', cat.multiplierForCombo(0), 1);
eq('mult combo5', cat.multiplierForCombo(5), 2);
eq('mult combo20', cat.multiplierForCombo(20), 5);
eq('mult cap', cat.multiplierForCombo(999), 5);
eq('run seconds', cat.RUN_SECONDS, 30);

// --- СЛОВИ ЗВЕЗДУ: сид дня и сложность ---
const r1 = cat.seededRandom(42), r2 = cat.seededRandom(42);
eq('seeded deterministic', [r1(), r1(), r1()], [r2(), r2(), r2()]);
const r3 = cat.seededRandom(43);
eq('seeded differs by seed', r3() === cat.seededRandom(42)(), false);
eq('seeded in range', (() => { const r = cat.seededRandom(7); return [r(), r(), r()].every(v => v >= 0 && v < 1); })(), true);
eq('daily seed deterministic', cat.dailySeedForDate('2026-12-12'), cat.dailySeedForDate('2026-12-12'));
eq('daily seed differs', cat.dailySeedForDate('2026-12-12') === cat.dailySeedForDate('2026-12-13'), false);
eq('diff easy slower', cat.difficultyParams('easy').speed < 1, true);
eq('diff fast faster', cat.difficultyParams('fast').speed > 1, true);
eq('diff fallback normal', cat.difficultyParams('nope').label, 'Нормально');
eq('winner p1', cat.winnerLabel(100, 50).includes('Игрок 1'), true);
eq('winner p2', cat.winnerLabel(10, 50).includes('Игрок 2'), true);
eq('winner draw', cat.winnerLabel(7, 7), 'Ничья!');

console.log(fails === 0 ? '\nALL LOGIC TESTS PASS' : `\n${fails} FAILURES`);
process.exit(fails ? 1 : 0);
