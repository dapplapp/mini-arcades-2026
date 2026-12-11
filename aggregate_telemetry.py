#!/usr/bin/env python3
"""Агрегация экспортов телеметрии плейтеста (JSON с хаба) в когортные метрики.

Использование:
  python3 viral-games/aggregate_telemetry.py exports/*.json
  python3 viral-games/aggregate_telemetry.py exports/ --md COHORT.md

Метрики: игроки, дни с игрой, D1 (визит через день после первого), D7 (визит на 6-8 день),
забеги/финиши, доля ретраев, доля шаринга от финишей, копирования, средний счёт.
"""
import glob, json, os, sys
from datetime import date

def parse_day(k):
    y, m, d = k.split("-")
    return date(int(y), int(m), int(d))

def analyze_player(t):
    visits = sorted(t.get("visits", []))
    evs = t.get("events", [])
    ref = next((e.get("ref") for e in evs if e.get("ref")), None)
    def count(tname):
        return sum(1 for e in evs if e.get("type") == tname)
    d1 = d7 = False
    if visits:
        first = parse_day(visits[0])
        diffs = [(parse_day(v) - first).days for v in visits]
        d1 = 1 in diffs
        d7 = any(6 <= x <= 8 for x in diffs)
    finishes = count("run_end") + count("pet_play_end")
    scores = [e.get("score", 0) for e in evs if e.get("type") == "run_end"]
    return {
        "ref": ref,
        "days": len(visits), "d1": d1, "d7": d7,
        "runs": count("run_start"), "finishes": finishes,
        "retries": count("retry"), "shares": count("share_click"),
        "shares_done": count("share_done"), "copies": count("copy_done"),
        "feeds": count("feed"), "washes": count("wash"),
        "avg_score": round(sum(scores) / len(scores), 1) if scores else None,
    }

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    md_out = None
    if "--md" in sys.argv:
        md_out = sys.argv[sys.argv.index("--md") + 1]
    files = []
    for a in args:
        if os.path.isdir(a):
            files += sorted(glob.glob(os.path.join(a, "*.json")))
        else:
            files += sorted(glob.glob(a))
    if not files:
        raise SystemExit("Нет входных JSON. Экспорт с хаба: кнопка «Экспорт данных (JSON)».")
    players = []
    for f in files:
        try:
            players.append((os.path.basename(f), analyze_player(json.load(open(f, encoding="utf-8")))))
        except Exception as e:
            print(f"SKIP {f}: {e}", file=sys.stderr)
    n = len(players)
    tot = lambda k: sum(p[k] for _, p in players)
    runs, finishes = tot("runs"), tot("finishes")
    retries_pct = round(tot("retries") / runs * 100) if runs else 0
    share_pct = round(tot("shares") / finishes * 100) if finishes else 0
    d1 = sum(1 for _, p in players if p["d1"])
    d7 = sum(1 for _, p in players if p["d7"])
    scores = [p["avg_score"] for _, p in players if p["avg_score"] is not None]
    avg_score = round(sum(scores) / len(scores), 1) if scores else 0
    lines = []
    lines.append("## Когорта плейтеста\n")
    lines.append(f"Игроков (экспортов): **{n}** · дней с игрой суммарно: {tot('days')} · "
                 f"D1 вернулись: **{d1}/{n}** · D7: **{d7}/{n}** · забегов: {runs} · финишей: {finishes} · "
                 f"ретраи: **{retries_pct}%** · шаринг кликов/финиш: **{share_pct}%** · успешных шарингов: {tot('shares_done')} · "
                 f"копирований: {tot('copies')} · средний счёт финиша: {avg_score}.\n")
    refs = {}
    for _, p in players:
        refs[p.get("ref") or "(без кода)"] = refs.get(p.get("ref") or "(без кода)", 0) + 1
    lines.append(f"\nРефералы (игроков по коду приглашения): " +
                 ", ".join(f"{k}: {v}" for k, v in sorted(refs.items())) +
                 ". K-proxy: при личных кодах = среднее число пришедших на один код с ≥1 игроком; "
                 "настоящий K-factor требует знания числа отправленных приглашений.\n")
    lines.append("| Экспорт | Ref | Дней | D1 | D7 | Забегов | Финишей | Ретраев | Шаров | Копий | Сред. счёт |")
    lines.append("|---|---|---|---|---|---|---|---|---|---|---|")
    for name, p in players:
        lines.append(f"| {name} | {p.get('ref') or '—'} | {p['days']} | {'да' if p['d1'] else 'нет'} | {'да' if p['d7'] else 'нет'} | "
                     f"{p['runs']} | {p['finishes']} | {p['retries']} | {p['shares']} | {p['copies']} | {p['avg_score'] if p['avg_score'] is not None else '—'} |")
    text = "\n".join(lines) + "\n"
    print(text)
    if md_out:
        open(md_out, "w", encoding="utf-8").write(text)
        print(f"-> {md_out}")

if __name__ == "__main__":
    main()
