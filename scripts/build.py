# -*- coding: utf-8 -*-
"""index.html of usoption.zxcapitalgroup.com, in the look of the main site.

    python scripts/build.py        needs ../options-site and ../zxcapital-site beside this folder

The layout, opt.css and opt.js are options-site's (its scripts/build.py); this file holds the words, and assets/zx/us.js the
data source and margin rules. Run it again after the main site's menu changes or after options-site's opt.css / opt.js change.
"""
import importlib.util
import os

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("optbuild", os.path.join(os.path.dirname(HERE), "options-site", "scripts", "build.py"))
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)
sel, rng = b.sel, b.rng
SCOPE = (("all", "全部"), ("etf", "ETF"), ("stock", "个股"), ("fav", "自选"))

US = dict(
    own="https://usoption.zxcapitalgroup.com", tab="/us/", h1="美股期权", groups=True,
    title="美股期权卖方收益率：卖 Put、卖 Call 的年化、安全垫和财报提示 | 珍兴资本",
    desc="165 只美股 ETF 与个股期权、全部到期日的卖 Put / 卖 Call 年化收益率：安全垫、行权概率、财报提示、IV/HV，盘中每 10 分钟刷新。",
    lead="卖一张期权能收多少、离亏钱多远、多大可能被行权。165 只 ETF 和个股，从本周到两年后的每个到期日。",
    types=(("P", "卖 Put"), ("C", "卖 Call")), coi=(("0", "不限"), ("100", "100 张以上"), ("1000", "1000 张以上")),
    money=sel("margin", "资金", (("cash", "现金担保 / 备兑"), ("regt", "Reg-T 保证金")), "现金担保：卖 Put 时备足 行权价 × 100 的现金；备兑：持有 100 股再卖 Call。\nReg-T：券商裸卖的标准要求，收益率高，但会追保。")
    + sel("px", "成交价", (("bid", "Bid"), ("mid", "中间价")), "Bid 能立刻成交；挂中间价收得多一点，不一定成交。") + sel("fee", "佣金", (("0", "$0"), ("0.65", "$0.65"), ("1", "$1")), "每张合约的佣金和监管费，从权利金里扣。"),
    pick=rng("fDelta", "行权概率不超过", 5, 50, 5, "用 Delta 近似，卖方常用 15% 到 30%。") + sel("days", "剩余天数", (("1-7", "7 天以内"), ("7-45", "7 到 45 天"), ("30-60", "30 到 60 天"), ("45-120", "45 到 120 天"), ("120-9999", "120 天以上"), ("1-9999", "全部")))
    + sel("scope", "范围", SCOPE) + sel("earn", "财报", (("avoid", "避开"), ("any", "不限")), "到期前有财报的合约，IV 被抬高，年化看起来诱人，但要承担跳空风险。")
    + sel("oi", "持仓", (("0", "不限"), ("100", "100 张以上"), ("1000", "1000 张以上"))) + sel("per", "每只标的", (("2", "最多 2 张"), ("99", "不限"))),
    iv=sel("ivscope", "范围", SCOPE),
    learn=(("年化只算时间价值", "年化 =（时间价值 − 佣金）÷ 占用资金 × 365 ÷ 剩余天数，也就是股价不动、拿到到期能落袋的部分。安全垫是股价还能跌多少（卖 Call 是涨多少）才开始亏钱。"),
           ("财报是最大的坑", "财报前 IV 被抬高，年化很好看，公布后股价常常一下跳 10%。卖方精选默认避开到期前有财报的合约，标着“含财报”的要自己掂量。"),
           ("两种占用资金", "现金担保或备兑，备足行权价 × 100 的现金或 100 股，不会爆仓。Reg-T 按股价的 20% 减虚值额计算，最低是行权价（卖 Call 是股价）的 10%，再加上权利金。收益率高数倍，但行情不利时要追保。")),
    risk="卖 Put 的最大亏损是（行权价 − 权利金）× 100 美元一张。没有持股就卖 Call，亏损理论上没有上限。美股个股和 ETF 期权随时可能被提前行权，尤其是实值合约和临近除息时。TQQQ、SOXL 这类杠杆 ETF，券商要求的保证金通常更高。",
    source="数据来自 Yahoo Finance，盘中约每 10 分钟抓取一次，报价可能有 15 分钟左右延迟。IV 和 Delta 由本站按中间价推算。只供参考，不构成投资建议。",
    links=(("A股期权", "https://options.zxcapitalgroup.com/"), ("美股暗盘", "/zh/us/after-hours/"), ("美股估值", "/zh/valuation/"), ("美股", "/zh/us/")))

if __name__ == "__main__":
    b.write(US, HERE, "us.js")
