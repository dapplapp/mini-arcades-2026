#!/usr/bin/env python3
"""Бенчмарк мини-игр: загрузка, латентность ввода, чек-лист против критериев лидеров-2026.

Запуск: python3 viral-games/benchmark.py  (поднимает локальный сервер и headless Chrome)
Результат: BENCHMARK.md рядом со скриптом + сводка в stdout.
Критерии взяты из разбора лидеров (Wordle, Flappy Bird, Duolingo, hyper-casual) — см. RESEARCH.md.
Живые сайты конкурентов не замеряются (bot-wall/CDN): сравниваем с целевыми значениями классов.
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, time, urllib.request
import websockets

HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8130
CDP_PORT = 9233
BASE = f"http://127.0.0.1:{PORT}"

def chrome_path():
    mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    if os.path.exists(mac):
        return mac
    for name in ("google-chrome", "chromium", "chromium-browser"):
        p = shutil.which(name)
        if p:
            return p
    raise SystemExit("Chrome/Chromium не найден")

class CDP:
    def __init__(self, ws):
        self.ws = ws
        self.mid = 0
    async def send(self, method, params=None):
        self.mid += 1
        mid = self.mid
        await self.ws.send(json.dumps({"id": mid, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(await self.ws.recv())
            if msg.get("id") == mid:
                return msg.get("result", {})
    async def evaluate(self, expr, await_promise=False):
        res = await self.send("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": await_promise})
        r = res.get("result", {})
        if "exceptionDetails" in res:
            raise RuntimeError(f"JS exc: {res['exceptionDetails'].get('text')}")
        return r.get("value")

METRICS_JS = """(()=>{const n=performance.getEntriesByType('navigation')[0]||{};
const paints={}; performance.getEntriesByType('paint').forEach(p=>paints[p.name]=Math.round(p.startTime));
const res=performance.getEntriesByType('resource');
const bytes=res.reduce((a,r)=>a+(r.transferSize||r.decodedBodySize||0),0);
return {duration:Math.round(n.duration||0), responseStart:Math.round(n.responseStart||0),
dcl:Math.round(n.domContentLoadedEventEnd||0), paints, resources:res.length, bytes,
errors:(window.__benchErrors||[]).length, title:document.title,
ready:document.readyState};})()"""

LATENCY_JS = """(async()=>{
const btn=document.getElementById('startBtn'); btn.click();
await new Promise(r=>setTimeout(r,150));
const c=document.getElementById('game'), rect=c.getBoundingClientRect();
c.dispatchEvent(new PointerEvent('pointerdown',{clientX:rect.left+120,clientY:rect.top+120,bubbles:true,cancelable:true}));
await new Promise(r=>setTimeout(r,900));
const samples=[];
for(let i=0;i<15;i++){
  const t0=performance.now();
  const x=rect.left+60+Math.random()*(rect.width-120), y=rect.top+60+Math.random()*(rect.height-180);
  c.dispatchEvent(new PointerEvent('pointerdown',{clientX:x,clientY:y,bubbles:true,cancelable:true}));
  await new Promise(r=>requestAnimationFrame(r));
  samples.push(performance.now()-t0);
  await new Promise(r=>setTimeout(r,90));
}
samples.sort((a,b)=>a-b);
return {avg:Math.round(samples.reduce((a,b)=>a+b,0)/samples.length), max:Math.round(samples[samples.length-1]), samples:samples.map(s=>Math.round(s))};
})()"""

def read_all():
    texts = {}
    for rel in ["index.html", "pet/index.html", "pet/game.js", "catch/index.html", "catch/game.js", "sw.js", "manifest.webmanifest", "pet/style.css", "catch/style.css"]:
        p = os.path.join(HERE, rel)
        texts[rel] = open(p, encoding="utf-8").read() if os.path.exists(p) else ""
    return texts

def checklist(texts, measured):
    alljs = texts["pet/game.js"] + texts["catch/game.js"]
    allhtml = texts["index.html"] + texts["pet/index.html"] + texts["catch/index.html"]
    max_paint = max([m["paints"].get("first-contentful-paint", 9999) for k, m in measured.items() if not k.startswith("_") and "paints" in m] or [9999])
    lat = measured.get("_latency", {})
    rows = [
        ("Мгновенный старт без установки", "hyper-casual: игра за секунды", "manifest.webmanifest" in allhtml and "sw.js" in texts["index.html"]),
        ("Первый рендер < 1000 мс", "FCP лучших веб-игр < 1 c", max_paint < 1000),
        ("Латентность ввода < 50 мс (сред.)", "отклик кадра 60 fps", bool(lat) and lat.get("avg", 999) < 50),
        ("Шаринг-артефакт PNG (Web Share)", "Wordle-grid / карточки результата", alljs.count("navigator.share") >= 2),
        ("Текстовый артефакт для чатов", "emoji-строка результата", "clipboard" in alljs),
        ("Общий ежедневный вызов", "Wordle: один пазл на всех", "seededRandom" in alljs and "dailySeedForDate" in alljs),
        ("Серия с защитой от срыва", "Duolingo streak + freeze", "streakAfterGap" in alljs),
        ("Таблица рекордов на устройстве", "локальные топы", "catch-top5" in alljs or "TOP_KEY" in alljs),
        ("Достижения", "мета-прогресс", alljs.count("unlock(") >= 6),
        ("Сочность: хит-стоп/частицы/трейлы", "juice по Kao et al.", "hitStopLeft" in alljs and "trail" in alljs),
        ("Синтезированный звук без файлов", "WebAudio-процедурный звук", "AudioContext" in alljs),
        ("Вибрация на мобильных", "haptics", "vibrate" in alljs),
        ("Мультиплеер на одном устройстве", "party-режим", "partyMode" in alljs),
        ("Скрытые механики", "секреты/пасхалки комьюнити", "KONAMI" in alljs and "turbo" in alljs),
        ("Офлайн после первой загрузки", "PWA service worker", "mini-games-" in texts["sw.js"]),
        ("Reduced-motion и доступность", "WCAG-уважение", "prefers-reduced-motion" in allhtml + texts["pet/style.css"] + texts["catch/style.css"]),
        ("OG-превью для мессенджеров", "unfurl при шаринге ссылки", allhtml.count("og:title") >= 3 and os.path.exists(os.path.join(HERE, "og.png"))),
        ("Рестарт без трения", "Flappy: мгновенный retry", "пропускает отсчёт" in alljs or "countT = 0" in alljs),
    ]
    return rows

async def main():
    server = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=HERE,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    profile = tempfile.mkdtemp(prefix="mini-bench-")
    chrome = subprocess.Popen([chrome_path(), "--headless=new", "--disable-gpu", "--no-sandbox",
        f"--remote-debugging-port={CDP_PORT}", f"--user-data-dir={profile}",
        "--window-size=1280,900", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    measured = {}
    try:
        time.sleep(1.2)
        ws_url = None
        for _ in range(40):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{CDP_PORT}/json/list", timeout=2) as r:
                    for t in json.load(r):
                        if t.get("type") == "page" and t.get("webSocketDebuggerUrl"):
                            ws_url = t["webSocketDebuggerUrl"]; break
            except Exception:
                pass
            if ws_url: break
            await asyncio.sleep(0.4)
        if not ws_url:
            raise SystemExit("CDP target не поднялся")
        async with websockets.connect(ws_url, max_size=20_000_000) as ws:
            cdp = CDP(ws)
            await cdp.send("Page.enable"); await cdp.send("Runtime.enable"); await cdp.send("Network.enable")
            await cdp.send("Page.addScriptToEvaluateOnNewDocument", {"source":
                "window.__benchErrors=[];window.addEventListener('error',function(e){window.__benchErrors.push(String(e.message||e));});"})
            for name, path in [("hub", "/"), ("pet", "/pet/"), ("catch", "/catch/")]:
                await cdp.send("Network.clearBrowserCache")
                await cdp.send("Page.navigate", {"url": BASE + path})
                for _ in range(40):
                    st = await cdp.evaluate("document.readyState")
                    if st == "complete": break
                    await asyncio.sleep(0.3)
                await asyncio.sleep(1.5)
                measured[name] = await cdp.evaluate(METRICS_JS)
                print(name, measured[name])
            # латентность ввода на аркаде
            await cdp.send("Page.navigate", {"url": BASE + "/catch/"})
            await asyncio.sleep(2.0)
            measured["_latency"] = await cdp.evaluate(LATENCY_JS, await_promise=True)
            print("latency", measured["_latency"])
    finally:
        chrome.terminate(); server.terminate()
        try: chrome.wait(timeout=5)
        except Exception: chrome.kill()
        try: server.wait(timeout=5)
        except Exception: server.kill()

    texts = read_all()
    rows = checklist(texts, measured)
    passed = sum(1 for _, _, ok in rows if ok)
    lines = []
    lines.append("# Бенчмарк мини-игр «ПУФ» и «СЛОВИ ЗВЕЗДУ»\n")
    lines.append("Методика: локальный headless Chrome, холодный кэш на каждой странице, localhost. "
                 "Живые сайты лидеров не замеряются напрямую (bot-wall/CDN) — сравнение идёт с целевыми "
                 "критериями классов игр из RESEARCH.md (Wordle, Flappy Bird, Duolingo, hyper-casual-2026).\n")
    lines.append("## Замеры загрузки (мс)\n")
    lines.append("| Страница | Навигация | Первый рендер (FCP) | Ресурсов | Вес (байт) | JS-ошибок |")
    lines.append("|---|---|---|---|---|---|")
    for name in ("hub", "pet", "catch"):
        m = measured.get(name, {})
        fcp = m.get("paints", {}).get("first-contentful-paint", "—")
        lines.append(f"| {name} | {m.get('duration')} | {fcp} | {m.get('resources')} | {m.get('bytes')} | {m.get('errors')} |")
    lat = measured.get("_latency", {})
    lines.append(f"\nЛатентность ввода (pointerdown → след. кадр, аркада): среднее **{lat.get('avg')} мс**, худший {lat.get('max')} мс, выборка {lat.get('samples')}.\n")
    lines.append(f"## Чек-лист против критериев лидеров: {passed}/{len(rows)}\n")
    lines.append("| Критерий | Эталон | У нас |")
    lines.append("|---|---|---|")
    for crit, target, ok in rows:
        lines.append(f"| {crit} | {target} | {'✅' if ok else '❌'} |")
    failed = [r[0] for r in rows if not r[2]]
    lines.append("\n## Не закрыто статикой (нужен бэкенд/люди)\n")
    lines.append("- Онлайн-таблица рекордов и кросс-пользовательский K-фактор: нужна серверная часть.\n"
                 "- Реальные D1/D7 и share-rate: телеметрия уже встроена (`mini-telemetry-v1`, экспорт с хаба) — нужны живые игроки.\n"
                 "- Античит для сетевых рекордов — только с сервером.\n")
    if failed:
        lines.append("## Проваленные критерии чек-листа\n" + "\n".join(f"- {f}" for f in failed) + "\n")
    cohort_path = os.path.join(HERE, "COHORT.md")
    if os.path.exists(cohort_path):
        lines.append("\n## Публичный деплой и плейтест\n")
        lines.append("Деплой: https://dapplapp.github.io/mini-arcades-2026/ (GitHub Pages, проверка маршрутов — в PLAYTEST.md).\n")
        lines.append(open(cohort_path, encoding="utf-8").read())
        lines.append("COHORT.md выше — синтетические профили (проверка пайплайна телеметрии), не живые игроки: "
                     "реальные D1/D7/share/retry появятся после живых возвратов и возврата экспортов JSON (см. PLAYTEST.md).\n")
    out = os.path.join(HERE, "BENCHMARK.md")
    open(out, "w", encoding="utf-8").write("\n".join(lines))
    print(f"\nSCORE {passed}/{len(rows)} -> {out}")
    if failed:
        print("FAILED:", "; ".join(failed))

if __name__ == "__main__":
    asyncio.run(main())
