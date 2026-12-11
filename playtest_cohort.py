#!/usr/bin/env python3
"""Автоматизированная когорта плейтеста по публичному URL (5 изолированных профилей Chrome).

ВНИМАНИЕ: это синтетические игроки-боты для проверки пайплайна телеметрии.
Их D1/D7/ретраи НЕ являются данными живых людей — настоящие метрики собираются
экспортами с хаба от реальных игроков (см. PLAYTEST.md).

Запуск: python3 viral-games/playtest_cohort.py [BASE_URL]
Экспорты: viral-games/playtest_exports/<player>.json
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, time, urllib.request
import websockets

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = sys.argv[1] if len(sys.argv) > 1 else "https://dapplapp.github.io/mini-arcades-2026/"
OUT = os.path.join(HERE, "playtest_exports")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

TAP_LOOP = """(async()=>{const c=document.getElementById('game');const r=c.getBoundingClientRect();
const end=Date.now()+%d;let n=0;
while(Date.now()<end){const x=r.left+40+Math.random()*(r.width-80);const y=r.top+40+Math.random()*(r.height-170);
c.dispatchEvent(new PointerEvent('pointerdown',{clientX:x,clientY:y,bubbles:true,cancelable:true}));n++;
await new Promise(res=>setTimeout(res,90));}
return document.getElementById('scoreVal').textContent;})()"""

class Session:
    def __init__(self, name, port):
        self.name = name
        self.port = port
        self.profile = tempfile.mkdtemp(prefix=f"cohort-{name}-")
        self.proc = subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--no-sandbox",
            f"--remote-debugging-port={port}", f"--user-data-dir={self.profile}",
            "--window-size=1100,900", "about:blank"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.ws = None
        self.mid = 0
    async def connect(self):
        ws_url = None
        for _ in range(40):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{self.port}/json/list", timeout=2) as r:
                    for t in json.load(r):
                        if t.get("type") == "page" and t.get("webSocketDebuggerUrl"):
                            ws_url = t["webSocketDebuggerUrl"]; break
            except Exception:
                pass
            if ws_url: break
            await asyncio.sleep(0.4)
        self.ws = await websockets.connect(ws_url, max_size=20_000_000)
        await self.send("Page.enable"); await self.send("Runtime.enable")
    async def send(self, method, params=None):
        self.mid += 1
        mid = self.mid
        await self.ws.send(json.dumps({"id": mid, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(await self.ws.recv())
            if msg.get("id") == mid:
                return msg.get("result", {})
    async def nav(self, path):
        await self.send("Page.navigate", {"url": BASE.rstrip("/") + path})
        await asyncio.sleep(2.2)
    async def ev(self, expr, await_promise=False):
        res = await self.send("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": await_promise})
        return res.get("result", {}).get("value")
    async def tap_loop(self, ms):
        return await self.ev(TAP_LOOP % ms, await_promise=True)
    async def close(self):
        try:
            if self.ws: await self.ws.close()
        except Exception:
            pass
        self.proc.terminate()
        try: self.proc.wait(timeout=5)
        except Exception: self.proc.kill()
        shutil.rmtree(self.profile, ignore_errors=True)

async def pet_actions(s, feeds=1, wash=False, share=False, pet_clicks=0):
    await s.nav("/pet/")
    for _ in range(pet_clicks):
        await s.ev("document.getElementById('petBtn').click()")
        await asyncio.sleep(0.3)
    if feeds:
        await s.ev("document.getElementById('feedBtn').click()")
        await asyncio.sleep(0.3)
        foods = ["moloko", "semechki", "tvorog"]
        for i in range(feeds):
            await s.ev(f"document.querySelector('[data-food=\"{foods[i % 3]}\"]').click()")
            await asyncio.sleep(0.6)
    if wash:
        await s.ev("document.getElementById('washBtn').click()")
        await asyncio.sleep(0.5)
    if share:
        await s.ev("document.getElementById('shareBtn').click()")
        await asyncio.sleep(1.0)

async def catch_start(s, daily=False):
    await s.nav("/catch/")
    btn = "dailyBtn" if daily else "startBtn"
    await s.ev(f"document.getElementById('{btn}').click()")
    await asyncio.sleep(0.4)
    await s.ev("""(()=>{const c=document.getElementById('game'),r=c.getBoundingClientRect();
      c.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+100,clientY:r.top+100,bubbles:true,cancelable:true}));})()""")
    await asyncio.sleep(0.8)

async def wait_finish(s, timeout_s=45):
    for _ in range(timeout_s * 2):
        hidden = await s.ev("document.getElementById('finishOverlay').hidden")
        if hidden is False:
            return True
        await asyncio.sleep(0.5)
    return False

async def export(s, name):
    raw = await s.ev("localStorage.getItem('mini-telemetry-v1')")
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + ".json")
    open(path, "w", encoding="utf-8").write(raw or "{}")
    print("exported", path)

async def player(name, port, fn):
    s = Session(name, port)
    try:
        await s.connect()
        await fn(s)
        await export(s, name)
    finally:
        await s.close()

async def p1_casual(s):
    await pet_actions(s, feeds=2, wash=True)
    await catch_start(s)
    print("p1 score after taps:", await s.tap_loop(26000))
    print("p1 finished:", await wait_finish(s))
    await s.ev("document.getElementById('shareBtn').click()")
    await asyncio.sleep(1.0)
    await s.ev("document.getElementById('againBtn').click()")  # retry <15c
    await asyncio.sleep(0.5)
    await s.ev("""(()=>{const c=document.getElementById('game'),r=c.getBoundingClientRect();
      c.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+100,clientY:r.top+100,bubbles:true,cancelable:true}));})()""")
    await s.tap_loop(2500)

async def p2_retryer(s):
    await catch_start(s)
    print("p2 score:", await s.tap_loop(26000))
    print("p2 finished:", await wait_finish(s))
    await s.ev("document.getElementById('againBtn').click()")
    await asyncio.sleep(0.4)
    await s.ev("""(()=>{const c=document.getElementById('game'),r=c.getBoundingClientRect();
      c.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+100,clientY:r.top+100,bubbles:true,cancelable:true}));})()""")
    await s.tap_loop(3000)

async def p3_onedone(s):
    await pet_actions(s, feeds=1)
    await catch_start(s)
    print("p3 score:", await s.tap_loop(3500))
    # уходит, не дожидаясь финиша

async def p4_sharer(s):
    await pet_actions(s, feeds=1, share=True)
    await catch_start(s, daily=True)
    print("p4 daily score:", await s.tap_loop(26000))
    print("p4 finished:", await wait_finish(s))
    await s.ev("document.getElementById('copyBtn2').click()")
    await asyncio.sleep(0.8)
    await s.ev("document.getElementById('shareBtn').click()")
    await asyncio.sleep(1.0)

async def p5_explorer(s):
    await pet_actions(s, feeds=1, pet_clicks=5)
    await s.nav("/catch/")
    await s.ev("document.getElementById('partyBtn').click()")
    await asyncio.sleep(0.3)
    seq = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','KeyB','KeyA']
    for code in seq:
        await s.ev(f"document.dispatchEvent(new KeyboardEvent('keydown',{{code:'{code}',key:'{code}',bubbles:true}}))")
        await asyncio.sleep(0.15)
    await s.ev("document.getElementById('startBtn').click()")
    await asyncio.sleep(0.4)
    await s.ev("""(()=>{const c=document.getElementById('game'),r=c.getBoundingClientRect();
      c.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+400,clientY:r.top+120,bubbles:true,cancelable:true}));})()""")
    print("p5 score:", await s.tap_loop(20000))

async def main():
    print("BASE:", BASE)
    await player("p1-casual-synthetic", 9241, p1_casual)
    await player("p2-retryer-synthetic", 9242, p2_retryer)
    await player("p3-onedone-synthetic", 9243, p3_onedone)
    await player("p4-sharer-synthetic", 9244, p4_sharer)
    await player("p5-explorer-synthetic", 9245, p5_explorer)
    print("DONE ->", OUT)

if __name__ == "__main__":
    asyncio.run(main())
