#!/usr/bin/env python3
"""Live-бенчмарк: те же метрики, что в benchmark.py, но на публичных URL.

Цели: наш публичный деплой (hub/catch), публичный клон Chrome Dino и Flappy-клон.
Замеряет: навигацию, FCP, ресурсы/вес, JS-ошибки, event→frame латентность,
функциональные сигналы DOM (canvas, манифест, OG, share-текст, кнопки, SW).
Результат: секция LIVE в BENCHMARK.md (между маркерами <!-- LIVE --> ... <!-- /LIVE -->).

Запуск: python3 viral-games/benchmark_live.py
"""
import asyncio, json, os, shutil, subprocess, tempfile, time, urllib.request
import websockets

HERE = os.path.dirname(os.path.abspath(__file__))
CDP_PORT = 9235
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TARGETS = [
    ("ours-hub", "https://dapplapp.github.io/mini-arcades-2026/"),
    ("ours-catch", "https://dapplapp.github.io/mini-arcades-2026/catch/"),
    ("dino-clone", "https://wayou.github.io/t-rex-runner/"),
    ("flappy-clone", "https://ellisonleao.github.io/clumsy-bird/"),
]

METRICS_JS = """(()=>{const n=performance.getEntriesByType('navigation')[0]||{};
const paints={}; performance.getEntriesByType('paint').forEach(p=>paints[p.name]=Math.round(p.startTime));
const res=performance.getEntriesByType('resource');
const bytes=res.reduce((a,r)=>a+(r.transferSize||r.decodedBodySize||0),0);
const btns=[...document.querySelectorAll('button')].slice(0,10).map(e=>(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,24)).filter(Boolean);
return {duration:Math.round(n.duration||0), fcp:paints['first-contentful-paint']||0,
resources:res.length, bytes, errors:(window.__benchErrors||[]).length, title:document.title,
hasCanvas:!!document.querySelector('canvas'), gameCanvas:!!document.querySelector('canvas'),
buttons:btns, manifest:!!document.querySelector('link[rel="manifest"]'),
og:!!document.querySelector('meta[property="og:title"]'),
viewport:!!document.querySelector('meta[name="viewport"]'),
sw:!!(navigator.serviceWorker&&navigator.serviceWorker.controller),
shareText:/share|подели|скопир|copy/i.test(document.body.innerText||'')};})()"""

LATENCY_JS = """(async()=>{const s=[];
// прогрев: первый диспатч может запустить игру/шрифты — в статистику не входит
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
await new Promise(r=>requestAnimationFrame(r));
for(let i=0;i<12;i++){const t0=performance.now();
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true}));
await new Promise(r=>requestAnimationFrame(r));
s.push(performance.now()-t0);
await new Promise(r=>setTimeout(r,120));}
s.sort((a,b)=>a-b);
return {avg:Math.round(s.reduce((a,b)=>a+b,0)/s.length),max:Math.round(s[s.length-1])};})()"""

class CDP:
    def __init__(self, ws):
        self.ws = ws; self.mid = 0
    async def send(self, method, params=None):
        self.mid += 1; mid = self.mid
        await self.ws.send(json.dumps({"id": mid, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(await self.ws.recv())
            if msg.get("id") == mid:
                return msg.get("result", {})
    async def ev(self, expr, await_promise=False):
        res = await self.send("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": await_promise})
        return res.get("result", {}).get("value")

async def main():
    profile = tempfile.mkdtemp(prefix="live-bench-")
    chrome = subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--no-sandbox",
        f"--remote-debugging-port={CDP_PORT}", f"--user-data-dir={profile}",
        "--window-size=1280,900", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    results = {}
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
        async with websockets.connect(ws_url, max_size=20_000_000) as ws:
            cdp = CDP(ws)
            await cdp.send("Page.enable"); await cdp.send("Runtime.enable"); await cdp.send("Network.enable")
            await cdp.send("Page.addScriptToEvaluateOnNewDocument", {"source":
                "window.__benchErrors=[];window.addEventListener('error',function(e){window.__benchErrors.push(String(e.message||e));});"})
            for name, url in TARGETS:
                await cdp.send("Network.clearBrowserCache")
                await cdp.send("Page.navigate", {"url": url})
                for _ in range(50):
                    if await cdp.ev("document.readyState") == "complete": break
                    await asyncio.sleep(0.3)
                await asyncio.sleep(1.8)
                m = await cdp.ev(METRICS_JS) or {}
                try:
                    m["latency"] = await cdp.ev(LATENCY_JS, await_promise=True) or {}
                except Exception as e:
                    m["latency"] = {"avg": None, "max": None, "error": str(e)}
                m["url"] = url
                results[name] = m
                print(name, {k: m.get(k) for k in ("duration", "fcp", "resources", "bytes", "errors", "hasCanvas", "manifest", "og", "sw", "shareText", "latency")})
    finally:
        chrome.terminate()
        try: chrome.wait(timeout=5)
        except Exception: chrome.kill()
        shutil.rmtree(profile, ignore_errors=True)

    def yn(v): return "да" if v else "нет"
    lines = ["<!-- LIVE -->", "## Живой бенчмарк против публичных аркад (CDP, холодный кэш)\n"]
    lines.append("Те же метрики, что у локального бенчмарка, на публичных URL: наш деплой, "
                 "публичный клон Chrome Dino (wayou.github.io) и Flappy-клон (ellisonleao.github.io/clumsy-bird). "
                 "Латентность: pointerdown+Space → следующий кадр (среднее из 12).\n")
    lines.append("| Цель | Навигация, мс | FCP, мс | Ресурсов | Вес, КБ | Ошибок | Латентность сред./худш., мс | Canvas | Манифест | OG | SW | Share-текст |")
    lines.append("|---|---|---|---|---|---|---|---|---|---|---|---|")
    for name, url in TARGETS:
        m = results.get(name, {})
        lat = m.get("latency") or {}
        lines.append(f"| {name} | {m.get('duration')} | {m.get('fcp')} | {m.get('resources')} | {round((m.get('bytes') or 0)/1024)} | {m.get('errors')} | "
                     f"{lat.get('avg')}/{lat.get('max')} | {yn(m.get('hasCanvas'))} | {yn(m.get('manifest'))} | {yn(m.get('og'))} | {yn(m.get('sw'))} | {yn(m.get('shareText'))} |")
    lines.append("\nКнопки/сигналы DOM по целям:")
    for name, _ in TARGETS:
        m = results.get(name, {})
        lines.append(f"- **{name}** ({m.get('title','')[:40]}): кнопки {m.get('buttons')}")
    lines.append("<!-- /LIVE -->")
    section = "\n".join(lines) + "\n"

    bench_path = os.path.join(HERE, "BENCHMARK.md")
    text = open(bench_path, encoding="utf-8").read() if os.path.exists(bench_path) else "# Бенчмарк\n"
    if "<!-- LIVE -->" in text:
        pre = text.split("<!-- LIVE -->")[0]
        post = text.split("<!-- /LIVE -->", 1)[1] if "<!-- /LIVE -->" in text else ""
        text = pre + section + post
    else:
        text = text.rstrip() + "\n\n" + section
    open(bench_path, "w", encoding="utf-8").write(text)
    print("WROTE", bench_path)

if __name__ == "__main__":
    asyncio.run(main())
