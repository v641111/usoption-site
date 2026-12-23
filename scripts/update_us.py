#!/usr/bin/env python3
"""
US equity / ETF option chains -> static JSON for usoption.zxcapitalgroup.com.

Source: Yahoo Finance via yfinance (option chains carry the underlying quote,
so no extra quote calls). IV and delta are recomputed from the bid/ask mid with
Black-Scholes (Yahoo's own IV field is unreliable outside market hours).

Output (all under OUT_DIR/data):
  index.json        summary of every ticker (+ 30-day ATM IV history series)
  t/<TICKER>.json   compact chain: OTM-ish strikes on every listed expiry
  ivhist.json       {ticker: {date: [put_iv30, call_iv30]}} for IV percentile

Expiries <= NEAR_DAYS are fetched every run; longer ones are cached for
FAR_TTL minutes (they barely move intraday and this halves request count).
"""
import json, math, os, sys, time, pickle, threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, date, timedelta, timezone
from zoneinfo import ZoneInfo

import numpy as np
import yfinance as yf

sys.stdout.reconfigure(encoding="utf-8")
ET = ZoneInfo("America/New_York")
OUT = os.environ.get("OUT_DIR", "pub")
CACHE = os.environ.get("CACHE_DIR", ".cache")
NEAR_DAYS = 75
FAR_TTL = 60          # minutes
RATE = 0.04           # risk-free rate for BS
MAX_STRIKES = 60      # per expiry & side, after the moneyness window
WORKERS = int(os.environ.get("WORKERS", "4"))
MIN_GAP = float(os.environ.get("MIN_GAP", "0.15"))   # seconds between Yahoo requests (all threads)
_lock, _last = threading.Lock(), [0.0]


def throttle():
    """Global pacing: Yahoo starts answering 429 at roughly 20 req/s sustained."""
    with _lock:
        wait = _last[0] + MIN_GAP - time.time()
        if wait > 0:
            time.sleep(wait)
        _last[0] = time.time()


def yahoo(fn, tries=4):
    last = None
    for attempt in range(tries):
        throttle()
        try:
            return fn()
        except Exception as e:  # noqa: BLE001
            last = e
            rate = "Too Many Requests" in str(e) or "Rate" in type(e).__name__
            time.sleep((15 if rate else 1.5) * (attempt + 1))
    raise last

# 分组 -> "代码 中文名|..."; a ticker added here appears on the next run
TICKERS = [(t, n, g) for g, names in {
    "指数": "SPY 标普500 ETF|QQQ 纳指100 ETF|IWM 罗素2000 ETF|DIA 道指 ETF|TQQQ 3倍纳指 ETF|SQQQ 3倍做空纳指 ETF|SOXL 3倍半导体 ETF|TNA 3倍罗素2000 ETF",
    "行业": "SMH 半导体 ETF|XLF 金融 ETF|XLE 能源 ETF|XLK 科技 ETF|XLV 医疗 ETF|XLI 工业 ETF|XLU 公用事业 ETF|XLP 必需消费 ETF|XLY 可选消费 ETF"
          "|IGV 软件 ETF|XBI 生物科技 ETF|KRE 区域银行 ETF|XOP 油气开采 ETF|GDX 金矿 ETF|URA 铀矿 ETF|IYR 房地产 ETF|ITB 住宅建筑 ETF|ARKK ARK创新 ETF",
    "商品债券": "TLT 20年+美债 ETF|IEF 7-10年美债 ETF|HYG 高收益债 ETF|LQD 投资级公司债 ETF|GLD 黄金 ETF|SLV 白银 ETF|USO 原油 ETF|UNG 天然气 ETF|IBIT 比特币 ETF|ETHA 以太坊 ETF",
    "收益型": "JEPQ 摩根纳指备兑收益 ETF|JEPI 摩根标普备兑收益 ETF|QQQI NEOS 纳指备兑收益 ETF|SPYI NEOS 标普备兑收益 ETF",
    "海外": "EEM 新兴市场 ETF|EFA 发达市场 ETF|FXI 中国大盘 ETF|KWEB 中概互联 ETF|EWZ 巴西 ETF|EWY 韩国 ETF|EWJ 日本 ETF",
    "科技七巨头": "AAPL 苹果|MSFT 微软|NVDA 英伟达|AMZN 亚马逊|GOOGL 谷歌|META Meta|TSLA 特斯拉",
    "半导体": "AVGO 博通|AMD AMD|INTC 英特尔|ARM ARM|MU 美光|TSM 台积电|SNDK 闪迪|QCOM 高通|TXN 德州仪器|AMAT 应用材料|LRCX 泛林|KLAC 科磊|ASML 阿斯麦|MRVL 迈威尔|ON 安森美|WDC 西部数据",
    "AI基建": "SMCI 超微电脑|DELL 戴尔|ANET Arista|CSCO 思科|VRT 维谛技术|CRWV CoreWeave|NBIS Nebius|IREN IREN|GEV GE Vernova|VST Vistra|CEG 星座能源|OKLO Oklo|BE Bloom Energy",
    "成长": "NFLX 奈飞|PLTR Palantir|ORCL 甲骨文|CRM Salesforce|ADBE Adobe|NOW ServiceNow|SNOW Snowflake|CRWD CrowdStrike|PANW Palo Alto|NET Cloudflare|DDOG Datadog|SHOP Shopify|UBER Uber|ABNB 爱彼迎"
          "|COIN Coinbase|MSTR Strategy|HOOD Robinhood|SOFI SoFi|PYPL PayPal|AFRM Affirm|APP AppLovin|RDDT Reddit|RBLX Roblox|DKNG DraftKings|CVNA Carvana|RKLB Rocket Lab|ASTS AST SpaceMobile|IONQ IonQ|HIMS Hims & Hers|RIVN Rivian",
    "金融": "JPM 摩根大通|BAC 美国银行|WFC 富国银行|C 花旗|GS 高盛|MS 摩根士丹利|SCHW 嘉信理财|V Visa|MA 万事达|AXP 美国运通|BRK-B 伯克希尔B",
    "消费": "KO 可口可乐|PEP 百事|PG 宝洁|WMT 沃尔玛|COST Costco|TGT 塔吉特|HD 家得宝|MCD 麦当劳|SBUX 星巴克|CMG 墨式烧烤 Chipotle|NKE 耐克|LULU 露露乐檬|DIS 迪士尼",
    "医药": "UNH 联合健康|LLY 礼来|NVO 诺和诺德|JNJ 强生|PFE 辉瑞|MRK 默沙东|ABBV 艾伯维|MRNA Moderna",
    "能源工业": "XOM 埃克森美孚|CVX 雪佛龙|OXY 西方石油|BA 波音|CAT 卡特彼勒|GE GE航空航天|F 福特|GM 通用汽车|DAL 达美航空|CCL 嘉年华邮轮",
    "中概": "BABA 阿里巴巴|PDD 拼多多|JD 京东|BIDU 百度|NIO 蔚来|LI 理想汽车|XPEV 小鹏汽车|BILI 哔哩哔哩|FUTU 富途|TCOM 携程",
}.items() for t, n in (x.split(" ", 1) for x in names.split("|"))]
ETF_GROUPS = {"指数", "行业", "收益型", "商品债券", "海外"}


# ─────────────── math ───────────────
def ncdf(x):
    x = np.asarray(x, dtype=float)
    # Abramowitz-Stegun, vectorised
    t = 1 / (1 + 0.2316419 * np.abs(x))
    d = 0.3989422804 * np.exp(-x * x / 2)
    p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
    return np.where(x > 0, 1 - p, p)


def bs_price(S, K, T, v, is_put, q):
    sq = v * np.sqrt(T)
    d1 = (np.log(S / K) + (RATE - q + v * v / 2) * T) / sq
    d2 = d1 - sq
    df, dq = np.exp(-RATE * T), np.exp(-q * T)
    call = S * dq * ncdf(d1) - K * df * ncdf(d2)
    put = K * df * ncdf(-d2) - S * dq * ncdf(-d1)
    return np.where(is_put, put, call), d1


def implied_vol(S, K, T, price, is_put, q):
    """Vectorised bisection. Returns (iv, delta); nan where no solution."""
    lo = np.full_like(K, 0.005)
    hi = np.full_like(K, 6.0)
    for _ in range(60):
        mid = (lo + hi) / 2
        p, _ = bs_price(S, K, T, mid, is_put, q)
        hi = np.where(p > price, mid, hi)
        lo = np.where(p > price, lo, mid)
    iv = (lo + hi) / 2
    pmin, _ = bs_price(S, K, T, np.full_like(K, 0.005), is_put, q)
    pmax, _ = bs_price(S, K, T, np.full_like(K, 6.0), is_put, q)
    bad = (price <= pmin + 1e-6) | (price >= pmax - 1e-6) | ~np.isfinite(price) | (price <= 0)
    iv = np.where(bad, np.nan, iv)
    _, d1 = bs_price(S, K, T, np.where(bad, 0.3, iv), is_put, q)
    dq = np.exp(-q * T)
    delta = np.where(is_put, dq * (ncdf(d1) - 1), dq * ncdf(d1))
    delta = np.where(bad, np.nan, delta)
    return iv, delta


def third_friday(y, m):
    d = date(y, m, 15)
    return d + timedelta(days=(4 - d.weekday()) % 7)


def exp_kind(d, today):
    if (d - today).days > 365:
        return "L"                      # LEAPS
    return "M" if d == third_friday(d.year, d.month) or d == third_friday(d.year, d.month) - timedelta(days=1) else "W"


def num(x, nd=None):
    try:
        x = float(x)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(x):
        return None
    return round(x, nd) if nd is not None else x


# ─────────────── fetch ───────────────
def cache_get(key, ttl_min):
    p = os.path.join(CACHE, key + ".pkl")
    if os.path.exists(p) and time.time() - os.path.getmtime(p) < ttl_min * 60:
        with open(p, "rb") as f:
            return pickle.load(f)
    return None


def cache_put(key, obj):
    os.makedirs(CACHE, exist_ok=True)
    with open(os.path.join(CACHE, key + ".pkl"), "wb") as f:
        pickle.dump(obj, f)


def fetch_chain(tobj, tk, exp, ttl):
    key = f"{tk}_{exp}"
    if ttl:
        hit = cache_get(key, ttl)
        if hit is not None:
            return hit
    oc = yahoo(lambda: tobj.option_chain(exp))
    cols = ["strike", "bid", "ask", "lastPrice", "volume", "openInterest"]
    obj = {"puts": oc.puts[cols].copy(), "calls": oc.calls[cols].copy(), "u": dict(oc.underlying or {})}
    cache_put(key, obj)
    return obj


def earnings_for(tk, grp):
    if grp in ETF_GROUPS:
        return None, None
    hit = cache_get(f"cal_{tk}", 12 * 60)
    if hit is not None:
        return hit
    er = ex = None
    try:
        cal = yahoo(lambda: yf.Ticker(tk).calendar, tries=2) or {}
        e = cal.get("Earnings Date")
        if isinstance(e, (list, tuple)) and e:
            er = str(e[0])
        elif e:
            er = str(e)
        if cal.get("Ex-Dividend Date"):
            ex = str(cal.get("Ex-Dividend Date"))
    except Exception:  # noqa: BLE001
        pass
    today = datetime.now(ET).date().isoformat()
    if er and er[:10] < today:
        er = None                      # Yahoo returns the last report until the next date is set
    cache_put(f"cal_{tk}", (er, ex))
    return er, ex


def hist_vol(tickers):
    hit = cache_get("hv", 12 * 60)
    if hit is not None:
        return hit
    out = {}
    try:
        df = yf.download(tickers, period="1y", interval="1d", auto_adjust=True, progress=False, threads=True)["Close"]
        for tk in tickers:
            s = df[tk].dropna() if tk in df else []
            if len(s) < 26:   # the bulk download drops one now and then
                try:
                    s = yf.Ticker(tk).history(period="1y", auto_adjust=True)["Close"].dropna()
                except Exception:  # noqa: BLE001
                    continue
            r = np.log(s / s.shift(1)).dropna().values
            if len(r) < 25:
                continue
            hv = lambda n: float(np.std(r[-n:], ddof=1) * math.sqrt(252)) if len(r) >= n else None  # noqa: E731
            closes = s.values
            out[tk] = {"hv20": hv(20), "hv60": hv(60), "hv252": hv(min(252, len(r))),
                       "hi52": float(np.max(closes)), "lo52": float(np.min(closes)),
                       "spark": [round(float(x), 2) for x in closes[-60:]]}
    except Exception as e:  # noqa: BLE001
        print("hv download failed:", e, flush=True)
    cache_put("hv", out)
    return out


def ttm_yield(tobj, tk, S):
    """Trailing 12-month distributions / spot, for funds whose chain carries no
    yield (Yahoo leaves it blank for the covered-call income ETFs)."""
    hit = cache_get(f"div_{tk}", 12 * 60)
    if hit is None:
        try:
            dv = yahoo(lambda: tobj.dividends, tries=2)
            cut = dv.index[-1] - timedelta(days=365) if len(dv) else None
            hit = float(dv[dv.index > cut].sum()) if cut is not None else 0.0
        except Exception:  # noqa: BLE001
            hit = 0.0
        cache_put(f"div_{tk}", hit)
    return hit / S if hit and S else None


def broken_quotes(rows, anchor):
    """Indexes of rows whose quote breaks no-arbitrage against another strike of
    the same expiry and side (Yahoo carries stale or adjusted contracts, e.g. an
    84.51 put bid 8.90 next to an 83.47 put offered at 2.40). Of each clashing
    pair the one whose IV is further from the realised vol goes."""
    groups = {}
    for i, r in enumerate(rows):
        groups.setdefault((r[0], r[1]), []).append(i)
    off = lambda i: abs(math.log(rows[i][8] / anchor)) if rows[i][8] else 9.0  # noqa: E731
    bad = set()
    for (_, side), ii in groups.items():
        ii.sort(key=lambda i: rows[i][2])
        pairs = []
        for a, i in enumerate(ii):
            for j in ii[a + 1:]:
                cheap, rich = (rows[i], rows[j]) if side == "P" else (rows[j], rows[i])
                if not (cheap[4] and rich[4]):
                    continue
                tol = 0.05 + 0.02 * max(rich[3], cheap[3])
                if cheap[3] > rich[4] + tol or rich[3] - cheap[4] > rows[j][2] - rows[i][2] + tol:
                    pairs.append((i, j))
        while pairs:
            w = max({i for p in pairs for i in p}, key=off)
            bad.add(w)
            pairs = [p for p in pairs if w not in p]
    return bad


def process_ticker(tk, name, grp, now_et, hv=None):
    today = now_et.date()
    t0 = time.time()
    tobj = yf.Ticker(tk)
    exps = list(yahoo(lambda: tobj.options))
    if not exps:
        raise RuntimeError("no expiries")
    rows, exp_meta, und = [], [], {}
    for exp in exps:
        d = date.fromisoformat(exp)
        days = (d - today).days
        if days < 0:
            continue
        ch = fetch_chain(tobj, tk, exp, 0 if days <= NEAR_DAYS else FAR_TTL)
        if ch["u"].get("regularMarketPrice"):
            und = ch["u"] if not und or days <= NEAR_DAYS else und
        exp_meta.append((exp, days, ch))
    S = num(und.get("regularMarketPrice"))
    if not S:
        raise RuntimeError("no spot")
    q = num(und.get("trailingAnnualDividendYield")) or 0.0
    if not q and grp in ETF_GROUPS:
        q = (ttm_yield(tobj, tk, S) or 0.0)
    q = min(max(q, 0.0), 0.15)
    out_exps = []
    for ei, (exp, days, ch) in enumerate(exp_meta):
        close = datetime(*map(int, exp.split("-")), 16, 0, tzinfo=ET)
        T = max((close - now_et).total_seconds() / (365 * 86400), 0.5 / 365)
        kind = exp_kind(date.fromisoformat(exp), today)
        n_before = len(rows)
        for side, df in (("P", ch["puts"]), ("C", ch["calls"])):
            if df is None or not len(df):
                continue
            K = df["strike"].values.astype(float)
            keep = (K <= S * 1.15) & (K >= S * 0.35) if side == "P" else (K >= S * 0.85) & (K <= S * 2.0)
            df = df[keep]
            if not len(df):
                continue
            K = df["strike"].values.astype(float)
            if len(K) > MAX_STRIKES:
                # dense $1 grids (SPY/QQQ weeklies): keep a rounder strike step
                for step in (1, 2, 2.5, 5, 10, 25, 50, 100):
                    on = np.isclose(np.mod(K, step), 0) | np.isclose(np.mod(K, step), step)
                    if on.sum() <= MAX_STRIKES:
                        break
                near = np.argsort(np.abs(K - S))[:4]
                on[near] = True
                df = df[on]
                K = df["strike"].values.astype(float)
            bid = np.nan_to_num(df["bid"].values.astype(float))
            ask = np.nan_to_num(df["ask"].values.astype(float))
            lastp = np.nan_to_num(df["lastPrice"].values.astype(float))
            vol = np.nan_to_num(df["volume"].values.astype(float))
            oi = np.nan_to_num(df["openInterest"].values.astype(float))
            mid = np.where((bid > 0) & (ask > 0), (bid + ask) / 2, np.where(bid > 0, bid, lastp))
            is_put = np.full(len(K), side == "P")
            iv, delta = implied_vol(S, K, T, mid, is_put, q)
            for i in range(len(K)):
                # sellers need a bid; skip far tails (|delta| < 1%) and deep ITM (> 70%)
                if bid[i] <= 0:
                    continue
                dl = delta[i]
                if np.isfinite(dl) and (abs(dl) < 0.01 or abs(dl) > 0.70):
                    continue
                rows.append([ei, side, num(K[i], 4), num(bid[i], 3), num(ask[i], 3), num(lastp[i], 3),
                             int(vol[i]), int(oi[i]), num(iv[i], 4), num(delta[i], 4)])
        out_exps.append([exp, days, kind, len(rows) - n_before])
    bad = broken_quotes(rows, hv or 0.3)
    if bad:
        rows = [r for i, r in enumerate(rows) if i not in bad]
        for ei, e in enumerate(out_exps):
            e[3] = sum(1 for r in rows if r[0] == ei)
    er, ex = earnings_for(tk, grp)
    prev = num(und.get("regularMarketPreviousClose"))
    mt = und.get("regularMarketTime")
    qt = datetime.fromtimestamp(int(mt), ET).isoformat(timespec="minutes") if mt else None
    data = {"t": tk, "name": name, "grp": grp, "long": und.get("longName") or und.get("shortName") or tk,
            "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "spot": {"price": S, "prev": prev, "time": qt, "state": und.get("marketState")},
            "q": round(q, 4), "earn": er, "exdiv": ex, "exps": out_exps, "c": rows}
    print(f"  {tk:6s} {len(out_exps):2d} exp {len(rows):5d} rows ({len(bad)} dropped)  {time.time()-t0:4.1f}s", flush=True)
    return data


def atm_iv30(data, side):
    """30-calendar-day ATM IV, linear in days between the bracketing expiries."""
    S = data["spot"]["price"]
    pts = []
    for ei, e in enumerate(data["exps"]):
        days = e[1]
        if days < 3:
            continue
        # only strikes near the money; one alone counts if it is really at the money
        cs = [r for r in data["c"] if r[0] == ei and r[1] == side and r[8] and abs(r[2] / S - 1) <= 0.15]
        cs.sort(key=lambda r: abs(r[2] - S))
        if not cs or (len(cs) == 1 and abs(cs[0][2] / S - 1) > 0.05):
            continue
        iv = sum(r[8] for r in cs[:2]) / len(cs[:2])
        pts.append((days, iv))
    if not pts:
        return None
    pts.sort()
    for (d0, v0), (d1, v1) in zip(pts, pts[1:]):
        if d0 <= 30 <= d1:
            return round(v0 + (v1 - v0) * (30 - d0) / (d1 - d0), 4) if d1 > d0 else v0
    return round(min(pts, key=lambda p: abs(p[0] - 30))[1], 4)


def clean(o):
    if isinstance(o, float):
        return o if math.isfinite(o) else None
    if isinstance(o, dict):
        return {k: clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v) for v in o]
    return o


def dump(path, obj, indent=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(clean(obj), f, ensure_ascii=False, separators=(",", ":") if indent is None else None,
                  indent=indent, allow_nan=False)
    os.replace(tmp, path)


def main():
    now_et = datetime.now(ET)
    only = set(sys.argv[1:])
    todo = [x for x in TICKERS if not only or x[0] in only]
    print(f"scrape {len(todo)} tickers @ {now_et:%Y-%m-%d %H:%M} ET", flush=True)
    t0 = time.time()
    hv = hist_vol([x[0] for x in TICKERS])
    results, fails = {}, []
    with ThreadPoolExecutor(WORKERS) as ex:
        futs = {ex.submit(process_ticker, tk, nm, g, now_et,
                          (hv.get(tk) or {}).get("hv60") or (hv.get(tk) or {}).get("hv20")): tk for tk, nm, g in todo}
        for fu in as_completed(futs):
            tk = futs[fu]
            try:
                results[tk] = fu.result()
            except Exception as e:  # noqa: BLE001
                fails.append(tk)
                print(f"  {tk} FAILED: {e}", flush=True)
    if len(results) < max(1, len(todo) // 2):
        print(f"too many failures ({len(fails)}), keep previous data", flush=True)
        sys.exit(1)

    hist_path = os.path.join(OUT, "data", "ivhist.json")
    try:
        with open(hist_path, encoding="utf-8") as f:
            hist = json.load(f)
    except Exception:  # noqa: BLE001
        hist = {}
    idx_path = os.path.join(OUT, "data", "index.json")
    try:
        with open(idx_path, encoding="utf-8") as f:
            prev_idx = {x["t"]: x for x in json.load(f).get("tickers", [])}
    except Exception:  # noqa: BLE001
        prev_idx = {}

    summary = []
    for tk, nm, g in TICKERS:
        d = results.get(tk)
        if d is None:
            if tk in prev_idx:
                summary.append(prev_idx[tk])   # keep stale entry; its chain file is untouched
            continue
        dump(os.path.join(OUT, "data", "t", f"{tk}.json"), d)
        ivp, ivc = atm_iv30(d, "P"), atm_iv30(d, "C")
        td = (d["spot"]["time"] or now_et.isoformat())[:10]
        if date.fromisoformat(td).weekday() < 5 and (ivp or ivc):
            hist.setdefault(tk, {})[td] = [ivp, ivc]
        h = hist.get(tk, {})
        ser = [[k, *h[k]] for k in sorted(h)][-260:]
        hvx = hv.get(tk, {})
        summary.append({"t": tk, "name": nm, "grp": g, "long": d["long"], "spot": d["spot"],
                        "iv30": [ivp, ivc], "ivSeries": ser, "earn": d["earn"], "exdiv": d["exdiv"],
                        "hv20": hvx.get("hv20"), "hv60": hvx.get("hv60"), "hi52": hvx.get("hi52"),
                        "lo52": hvx.get("lo52"), "spark": hvx.get("spark"),
                        "nExp": len(d["exps"]), "nC": len(d["c"]),
                        "lastExp": d["exps"][-1][0] if d["exps"] else None, "updated": d["updated"]})
    dump(hist_path, hist)
    times = [s["spot"]["time"] for s in summary if s.get("spot", {}).get("time")]
    dump(idx_path, {"updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                    "quoteTime": max(times) if times else None, "failed": fails,
                    "tickers": summary}, indent=None)
    print(f"done {len(results)} ok / {len(fails)} failed in {time.time()-t0:.0f}s", flush=True)


if __name__ == "__main__":
    main()
