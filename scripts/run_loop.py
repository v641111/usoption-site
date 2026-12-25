#!/usr/bin/env python3
"""
Long-running refresher for GitHub Actions (US session).

GitHub cron fires hours late, so one job stays alive ~5h45m, scrapes on a
fixed New York timetable and publishes each refresh, then the workflow
re-dispatches itself. Cron only resurrects a broken chain.

Publishing: the site is served from the `gh-pages` branch, which is rebuilt
as a single orphan commit on every refresh (force-push), so ~40 data refreshes
a day never bloat git history. Site files come from the latest `main`.

Timetable (America/New_York, NYSE trading days): 09:35 .. 15:55 every 10 min,
plus 16:10 for the close. A refresh whose quotes did not change (holiday,
early close) is not published.

Modes:  run_loop.py          loop
        run_loop.py --once   scrape + publish once
        run_loop.py --site   republish site files only (after a push to main)
"""
import json, os, shutil, subprocess, sys, time
from datetime import datetime, timedelta, date
from zoneinfo import ZoneInfo

sys.stdout.reconfigure(encoding="utf-8")
ET = ZoneInfo("America/New_York")
STEP_MIN = 10
MAX_RUNTIME = timedelta(hours=5, minutes=45)
PUB = "pub"
SITE_FILES = ["index.html", "CNAME", "favicon.svg", "robots.txt", "sitemap.xml", "BingSiteAuth.xml", "dc08cf7b03fd7402bd8a1b15c26eb832.txt",
              "assets"]   # a folder: the page's styles and scripts (scripts/build.py)
HOLIDAYS = {
    "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03",
    "2026-09-07", "2026-11-26", "2026-12-25",
    "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05",
    "2027-09-06", "2027-11-25", "2027-12-24",
}


def remote_url():
    tok = os.environ.get("GH_TOKEN", "")
    repo = os.environ.get("GITHUB_REPOSITORY", "v641111/usoption-site")
    return f"https://x-access-token:{tok}@github.com/{repo}.git" if tok else f"https://github.com/{repo}.git"


def slots_for(day):
    if day.weekday() >= 5 or day.isoformat() in HOLIDAYS:
        return []
    out = []
    t = datetime(day.year, day.month, day.day, 9, 35, tzinfo=ET)
    end = datetime(day.year, day.month, day.day, 15, 55, tzinfo=ET)
    while t <= end:
        out.append(t)
        t += timedelta(minutes=STEP_MIN)
    out.append(datetime(day.year, day.month, day.day, 16, 10, tzinfo=ET))
    return out


def next_slot(now, last_done=None):
    for i in range(10):
        for s in slots_for(now.date() + timedelta(days=i)):
            if last_done is not None and s <= last_done:
                continue
            if s + timedelta(minutes=4) >= now:
                return s
    return None


def run(*args, check=False, cwd=None, quiet=False):
    if not quiet:
        print("$", " ".join(a if "x-access-token" not in a else "<remote>" for a in args), flush=True)
    return subprocess.run(args, check=check, cwd=cwd)


def restore_pub():
    """Start from what is live, so IV history and stale tickers survive."""
    if os.path.isdir(os.path.join(PUB, "data")):
        return
    tmp = "_ghp"
    shutil.rmtree(tmp, ignore_errors=True)
    if run("git", "clone", "-q", "--depth", "1", "--branch", "gh-pages", remote_url(), tmp).returncode == 0:
        os.makedirs(PUB, exist_ok=True)
        if os.path.isdir(os.path.join(tmp, "data")):
            shutil.copytree(os.path.join(tmp, "data"), os.path.join(PUB, "data"), dirs_exist_ok=True)
        print("restored data from gh-pages", flush=True)
    else:
        print("no gh-pages yet, starting fresh", flush=True)
    shutil.rmtree(tmp, ignore_errors=True)


def quote_time():
    try:
        with open(os.path.join(PUB, "data", "index.json"), encoding="utf-8") as f:
            return json.load(f).get("quoteTime")
    except Exception:  # noqa: BLE001
        return None


PACKS = 8


def pack():
    """data/p0..p7.json: all the chains in eight files, so the page needs about ten requests instead of 165 (Cloudflare blocks an
    address after 50 in ten seconds). assets/zx/us.js reads them; data/t/<TICKER>.json stays for the one on screen."""
    D = os.path.join(PUB, "data")
    try:
        with open(os.path.join(D, "index.json"), encoding="utf-8") as f:
            names = [x["t"] for x in json.load(f)["tickers"]]
        size = -(-len(names) // PACKS)
        for i in range(PACKS):
            body = []
            for t in names[i * size:(i + 1) * size]:
                p = os.path.join(D, "t", t + ".json")
                if os.path.exists(p):
                    with open(p, encoding="utf-8") as f:
                        body.append(f.read().strip())
            with open(os.path.join(D, f"p{i}.json"), "w", encoding="utf-8", newline="\n") as f:
                f.write("[" + ",".join(body) + "]")
    except Exception as e:  # noqa: BLE001
        print("packs not written:", e, flush=True)


def publish(msg):
    # pick up front-end changes pushed to main since this job started
    run("git", "fetch", "-q", "origin", "main", quiet=True)
    for f in SITE_FILES:
        run("git", "checkout", "-q", "origin/main", "--", f, quiet=True)
    os.makedirs(PUB, exist_ok=True)
    for f in SITE_FILES:
        if os.path.isdir(f):
            shutil.rmtree(os.path.join(PUB, f), ignore_errors=True)
            shutil.copytree(f, os.path.join(PUB, f))
        elif os.path.exists(f):
            shutil.copy(f, os.path.join(PUB, f))
    pack()
    open(os.path.join(PUB, ".nojekyll"), "w").close()
    shutil.rmtree(os.path.join(PUB, ".git"), ignore_errors=True)
    g = lambda *a: run("git", *a, cwd=PUB, quiet=True)  # noqa: E731
    g("init", "-q", "-b", "gh-pages")
    g("config", "user.name", "github-actions[bot]")
    g("config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com")
    g("add", "-A")
    g("commit", "-q", "-m", msg)
    for attempt in range(4):
        if g("push", "-q", "-f", remote_url(), "gh-pages").returncode == 0:
            print("published:", msg, flush=True)
            return True
        time.sleep(5 * (attempt + 1))
    print("publish failed", flush=True)
    return False


def refresh(force=False):
    before = quote_time()
    r = run(sys.executable, "scripts/update_us.py")
    if r.returncode != 0:
        print("scraper failed, skip publish", flush=True)
        return
    after = quote_time()
    if not force and after and after == before:
        print(f"quotes unchanged ({after}), skip publish", flush=True)
        return
    publish(f"data: {datetime.now(ET):%Y-%m-%d %H:%M} ET")


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    restore_pub()
    if mode == "--site":
        publish(f"site: {datetime.now(ET):%Y-%m-%d %H:%M} ET")
        return
    if mode == "--once" or quote_time() is None:
        refresh(force=True)
        if mode == "--once":
            return
    started = datetime.now(ET)
    deadline = started + MAX_RUNTIME
    print(f"loop start {started:%Y-%m-%d %H:%M} ET, deadline {deadline:%H:%M}", flush=True)
    last_done = None
    while True:
        now = datetime.now(ET)
        slot = next_slot(now, last_done)
        if slot is None or slot > deadline:
            wait = (deadline - now).total_seconds()
            print(f"next slot {slot} beyond deadline; idle {wait/60:.0f} min then hand off", flush=True)
            if wait > 0:
                time.sleep(wait)
            break
        wait = (slot - now).total_seconds()
        if wait > 0:
            print(f"sleep {wait/60:.1f} min until {slot:%m-%d %H:%M}", flush=True)
            time.sleep(wait)
        refresh()
        last_done = slot
    print("loop end", flush=True)


if __name__ == "__main__":
    main()
