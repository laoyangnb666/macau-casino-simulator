/* ============================================================
   life-core.js — 模拟人生引擎（纯数据层，不碰 DOM）
   存档按账号隔离：bj.life.v1.<用户名>
   图鉴跨周目保留：bj.life.dex.v1.<用户名>
   原则：人生模式只改变「资金归属 / 时间 / 叙事」，
        赌桌规则、赔率、限红、厅房准入全部沿用游戏本体，不在此处改动。
   ============================================================ */
(function () {
  'use strict';

  var VERSION = 2;
  var SAVE = 'bj.life.v1.';
  var DEX = 'bj.life.dex.v1.';
  var ACH = 'bj.life.ach.v1.';
  var START = { year: 2026, month: 11 };
  var AP_PER_MONTH = 3;

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function irnd(a, b) { return Math.round(rnd(a, b)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function money(n) { return Math.round(n); }
  function user() {
    var s = window.BJAuth && BJAuth.session ? BJAuth.session() : null;
    return s && s.u ? s.u : 'guest';
  }
  function key(u) { return SAVE + (u || user()); }
  function dexKey(u) { return DEX + (u || user()); }
  function achKey(u) { return ACH + (u || user()); }

  /* ---------------- 八种开局身世 ---------------- */
  var ORIGINS = [
    {
      id: 'heir', name: '豪门弃子', en: 'THE HEIR', diff: 4, age: 27,
      cash: 600000, income: 80000, expense: 45000,
      attrs: { health: 70, mood: 58, fame: 65, network: 70, addiction: 15 },
      skills: { work: 1, invest: 1, social: 2, learn: 1 },
      traits: [{ n: '体面', d: '社交收益 +20%，走投无路时更容易借到钱' }, { n: '傲慢', d: '输钱时心情额外 −3' }],
      eff: { social: 0.2, loseMood: -3, loan: 1.5 },
      goal: '脱离家族阴影，建立自己的商业版图',
      intro: '家族只给了你一张船票和一句话：别再回来。',
      color: '#C9A227'
    },
    {
      id: 'street', name: '市井青年', en: 'THE LOCAL', diff: 2, age: 23,
      cash: 30000, income: 12000, expense: 9000,
      attrs: { health: 85, mood: 62, fame: 10, network: 15, addiction: 5 },
      skills: { work: 2, invest: 0, social: 1, learn: 1 },
      traits: [{ n: '能吃苦', d: '打工与经营收入 +25%' }, { n: '没本钱', d: '起始现金只有 3 万' }],
      eff: { work: 0.25 },
      goal: '在澳门买下第一间属于自己的房子',
      intro: '你在氹仔的旧楼长大，楼下就是通宵亮着的赌场灯牌。',
      color: '#7FC0DD'
    },
    {
      id: 'dealer', name: '荷官世家', en: 'THE DEALER', diff: 3, age: 29,
      cash: 120000, income: 22000, expense: 16000,
      attrs: { health: 65, mood: 60, fame: 30, network: 45, addiction: 20 },
      skills: { work: 1, invest: 1, social: 1, learn: 2 },
      traits: [{ n: '懂行', d: '进入赌场时额外提示台面与厅房信息' }, { n: '见过太多', d: '赌瘾增长比常人快 20%' }],
      eff: { addiction: 1.2, info: true },
      goal: '从发牌的人，变成定规则的人',
      intro: '你父亲发了三十年牌，他说：赌场从不输，输的是人。',
      color: '#7E57C2'
    },
    {
      id: 'merchant', name: '落魄商人', en: 'THE MERCHANT', diff: 5, age: 41,
      cash: 40000, income: 0, expense: 20000,
      attrs: { health: 55, mood: 38, fame: 50, network: 55, addiction: 10 },
      skills: { work: 1, invest: 2, social: 2, learn: 1 },
      traits: [{ n: '谈判', d: '投资成功时收益 +30%' }, { n: '旧债', d: '起始负债 120 万，月息 1.2%' }],
      eff: { invest: 0.3 },
      goal: '还清旧债，把失去的公司买回来',
      intro: '三年前你还有一间厂，现在只剩一叠法院传票。',
      color: '#C0392B',
      debts: [{ name: '旧公司欠款', amount: 1200000, rate: 0.012 }]
    },
    {
      id: 'athlete', name: '退役运动员', en: 'THE ATHLETE', diff: 2, age: 31,
      cash: 400000, income: 8000, expense: 12000,
      attrs: { health: 95, mood: 70, fame: 40, network: 35, addiction: 0 },
      skills: { work: 1, invest: 0, social: 1, learn: 1 },
      traits: [{ n: '自律', d: '赌瘾增长减半，休养恢复更好' }, { n: '旧伤', d: '健康低于 40 时收入减半' }],
      eff: { addiction: 0.5, rest: 1.5, fragile: true },
      goal: '找到退役后仍值得全力以赴的事',
      intro: '你的膝盖撑不住了，但你还不想认输。',
      color: '#2E9E8F'
    },
    {
      id: 'lottery', name: '彩票暴发户', en: 'THE WINNER', diff: 3, age: 35,
      cash: 4800000, income: 0, expense: 60000,
      attrs: { health: 70, mood: 75, fame: 15, network: 20, addiction: 35 },
      skills: { work: 0, invest: 0, social: 1, learn: 1 },
      traits: [{ n: '横财', d: '起始现金 480 万，全模式最高' }, { n: '挥霍', d: '每月生活开销 +60%' }],
      eff: { expense: 1.6 },
      goal: '证明自己不只是运气好',
      intro: '一张刮刮乐改变了一切，也把所有人带到了你身边。',
      color: '#D4AF37'
    },
    {
      id: 'stowaway', name: '偷渡客', en: 'THE STOWAWAY', diff: 5, age: 26,
      cash: 8000, income: 8000, expense: 6000,
      attrs: { health: 80, mood: 45, fame: 0, network: 5, addiction: 0 },
      skills: { work: 1, invest: 0, social: 0, learn: 1 },
      traits: [{ n: '韧性', d: '破产时仍可打黑工，现金不会归零' }, { n: '无身份', d: '无法通过正规渠道贷款，稽查风险高' }],
      eff: { noLoan: true, raid: true },
      goal: '拿到一张合法的澳门身份证',
      intro: '你藏在货柜里过了关，蛇头说：十五万，慢慢还。',
      color: '#8D6E63',
      debts: [{ name: '蛇头借款', amount: 150000, rate: 0.02 }]
    },
    {
      id: 'star', name: '过气明星', en: 'THE STAR', diff: 3, age: 38,
      cash: 600000, income: 30000, expense: 50000,
      attrs: { health: 60, mood: 55, fame: 75, network: 65, addiction: 25 },
      skills: { work: 0, invest: 1, social: 2, learn: 1 },
      traits: [{ n: '光环', d: '社交收益 +50%，商演与代言机会更多' }, { n: '成瘾', d: '赌瘾增长 +50%，更难戒断' }],
      eff: { social: 0.5, addiction: 1.5 },
      goal: '在被人彻底遗忘之前，再红一次',
      intro: '海报还挂在旧戏院门口，名字已经褪色了。',
      color: '#B76E9B'
    },
    {
      id: 'junket', name: '叠码仔', en: 'THE JUNKET', diff: 3, age: 33,
      cash: 150000, income: 26000, expense: 18000,
      attrs: { health: 62, mood: 55, fame: 35, network: 70, addiction: 40 },
      skills: { work: 1, invest: 1, social: 3, learn: 1 },
      traits: [{ n: '带客', d: '社交收益 +35%，人脉起点全模式最高' }, { n: '抽水', d: '赌瘾增长 +30%，身边永远有人递码' }],
      eff: { social: 0.35, addiction: 1.3 },
      goal: '洗白上岸，做一门不用看人脸色的生意',
      intro: '你替赌场拉了十年客，抽的水够买楼，却从没敢自己坐下。',
      color: '#E08A3C'
    },
    {
      id: 'student', name: '穷留学生', en: 'THE STUDENT', diff: 4, age: 21,
      cash: 12000, income: 4000, expense: 7000,
      attrs: { health: 88, mood: 65, fame: 5, network: 20, addiction: 0 },
      skills: { work: 0, invest: 1, social: 1, learn: 3 },
      traits: [{ n: '学得快', d: '进修费用减半，能力一次 +2' }, { n: '学生签', d: '无法申请正规银行贷款' }],
      eff: { learnCost: 0.5, learnGain: 2, noLoan: true },
      goal: '在签证到期前，把学费和人生一起挣出来',
      intro: '行李箱里只有两本书和一张过了期的回程机票。',
      color: '#5FA8D3',
      debts: [{ name: '学费贷款', amount: 80000, rate: 0.006 }]
    },
    {
      id: 'chef', name: '过气名厨', en: 'THE CHEF', diff: 3, age: 45,
      cash: 220000, income: 18000, expense: 22000,
      attrs: { health: 58, mood: 50, fame: 55, network: 45, addiction: 15 },
      skills: { work: 3, invest: 0, social: 1, learn: 1 },
      traits: [{ n: '手艺', d: '打工与经营收入 +40%' }, { n: '厨房作息', d: '每月健康额外 −1，长期熬夜的账' }],
      eff: { work: 0.4, fragileHealth: true },
      goal: '重新开一家写自己名字的餐厅',
      intro: '米其林的星星摘掉那天，你把围裙叠好放进了抽屉。',
      color: '#D96C4F'
    },
    {
      id: 'gambler', name: '回头浪子', en: 'THE RETURNER', diff: 5, age: 36,
      cash: 20000, income: 10000, expense: 14000,
      attrs: { health: 45, mood: 30, fame: 8, network: 25, addiction: 70 },
      skills: { work: 1, invest: 0, social: 1, learn: 1 },
      traits: [{ n: '戒断中', d: '戒断治疗效果翻倍' }, { n: '老毛病', d: '赌瘾每月自然增长翻倍，最难的一世' }],
      eff: { rehab: 2, addiction: 2 },
      goal: '三年不碰牌桌，把欠家人的都还回去',
      intro: '你在门口站了很久，最后还是决定先把手机里的号码删掉。',
      color: '#6D8B74',
      debts: [{ name: '旧赌债', amount: 400000, rate: 0.025 }]
    }
  ];

  var ASSETS = [
    { id: 'flat', name: '二手小公寓', price: 600000, income: 6000, dep: 0.001, mood: 4, fame: 0, desc: '月租 6,000 MOP，可贷款', kind: 'estate' },
    { id: 'food', name: '街角大排档', price: 350000, income: 9000, dep: 0.002, mood: 3, fame: 1, desc: '月租 9,000 MOP，可贷款，小生意起步', kind: 'estate' },
    { id: 'shop', name: '临街商铺', price: 2400000, income: 26000, dep: 0.0005, mood: 6, fame: 2, desc: '月租 26,000 MOP，可贷款', kind: 'estate' },
    { id: 'car', name: '限量跑车', price: 800000, income: 0, dep: 0.012, mood: 12, fame: 8, desc: '每月贬值 1.2%，不能贷款', kind: 'toy' },
    { id: 'art', name: '艺术品收藏', price: 1500000, income: 0, dep: -0.003, mood: 5, fame: 6, desc: '每月平均升值 0.3%，无现金流，可贷款', kind: 'toy' },
    { id: 'yacht', name: '二手游艇', price: 3000000, income: 0, dep: 0.015, mood: 15, fame: 12, desc: '每月贬值 1.5%，维护昂贵', kind: 'toy' },
    { id: 'startup', name: '创业公司股份', price: 4000000, income: 0, dep: 0, mood: 2, fame: 10, desc: '每月 45% 概率分红 1%–4%，25% 概率亏损', risky: true, kind: 'equity' },
    { id: 'license', name: '赌牌分包股份', price: 20000000, income: 0, dep: 0, mood: 4, fame: 20, desc: '顶级资产：按估值分红，波动与创业股同规则', risky: true, kind: 'equity' }
  ];

  /* ---------------- 职业阶梯 ---------------- */
  var CAREER = [
    { t: '临时工', m: 1 }, { t: '正式职员', m: 1.4 }, { t: '资深职员', m: 1.9 },
    { t: '组长', m: 2.5 }, { t: '主管', m: 3.3 }, { t: '经理', m: 4.4 },
    { t: '总监', m: 6 }, { t: '合伙人', m: 8.5 }
  ];
  var FAMILY_LABEL = { single: '单身', dating: '恋爱中', married: '已婚', parent: '为人父母' };

  function originOf(id) {
    for (var i = 0; i < ORIGINS.length; i++) if (ORIGINS[i].id === id) return ORIGINS[i];
    return ORIGINS[0];
  }

  /* ---------------- 存档读写 ---------------- */
  function migrate(s) {
    s.career = s.career || { lv: 0, exp: 0 };
    s.family = s.family || { state: 'single', months: 0, kids: 0 };
    s.flags = s.flags || {};
    if (typeof s.charity !== 'number') s.charity = 0;
    if (typeof s.pending === 'undefined') s.pending = null;
    s.v = VERSION;
    return s;
  }
  function load(u) {
    try {
      var raw = localStorage.getItem(key(u));
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s) return null;
      if (s.v === 1) { migrate(s); save(s); return s; }
      if (s.v !== VERSION) return null;
      return migrate(s);
    } catch (e) { return null; }
  }
  function save(s) {
    if (!s) return;
    s.v = VERSION;
    s.updated = Date.now();
    try { localStorage.setItem(key(s.u), JSON.stringify(s)); } catch (e) {}
  }
  function hasSave(u) { return !!load(u); }

  function blankDex() { return []; }
  function dex(u) {
    try { return JSON.parse(localStorage.getItem(dexKey(u))) || blankDex(); } catch (e) { return blankDex(); }
  }
  function addDex(entry, u) {
    var list = dex(u);
    for (var i = 0; i < list.length; i++) if (list[i].id === entry.id) { list[i] = entry; saveDex(list, u); return list; }
    list.push(entry);
    saveDex(list, u);
    return list;
  }
  function saveDex(list, u) {
    try { localStorage.setItem(dexKey(u), JSON.stringify(list)); } catch (e) {}
  }

  /* ---------------- 成就（跨周目保留） ---------------- */
  function ach(u) {
    try { return JSON.parse(localStorage.getItem(achKey(u))) || []; } catch (e) { return []; }
  }
  function saveAch(list, u) {
    try { localStorage.setItem(achKey(u), JSON.stringify(list)); } catch (e) {}
  }
  /* 检查并授予新成就，返回本次新解锁的成就数组 */
  function grantAch(s) {
    if (!s) return [];
    var list = ach(s.u), has = {};
    list.forEach(function (a) { has[a.id] = 1; });
    var got = [];
    ACHS.forEach(function (a) {
      if (has[a.id]) return;
      var ok = false;
      try { ok = !!a.check(s); } catch (e) { ok = false; }
      if (!ok) return;
      var rec = { id: a.id, name: a.name, at: Date.now(), origin: origin(s).name, months: s.months };
      list.push(rec);
      got.push(a);
      log(s, '达成成就「' + a.name + '」', 'start');
    });
    if (got.length) saveAch(list, s.u);
    return got;
  }

  /* ---------------- 创建 / 重置 ---------------- */
  function create(originId) {
    var o = originOf(originId);
    var s = {
      v: VERSION, u: user(), origin: o.id, created: Date.now(), updated: Date.now(),
      year: START.year, month: START.month, age: o.age,
      cash: o.cash, income: o.income,
      health: o.attrs.health, mood: o.attrs.mood, fame: o.attrs.fame,
      network: o.attrs.network, addiction: o.attrs.addiction,
      skills: Object.assign({ work: 1, invest: 1, social: 1, learn: 1 }, o.skills || {}),
      assets: [], debts: (o.debts || []).map(function (d) { return Object.assign({}, d); }),
      ap: AP_PER_MONTH, months: 0,
      career: { lv: 0, exp: 0 },
      family: { state: 'single', months: 0, kids: 0 },
      charity: 0, pending: null,
      casino: { sessions: 0, rounds: 0, net: 0, biggestWin: 0, biggestLoss: 0, byGame: {} },
      session: null,
      flags: {},
      log: [{ t: START.year + '-' + START.month, k: 'start', txt: o.intro }],
      ending: null
    };
    if (s.debts.length) s.flags.hadDebt = true;
    save(s);
    return s;
  }
  function reset() {
    try { localStorage.removeItem(key()); } catch (e) {}
    return true;
  }

  /* ---------------- 计算 ---------------- */
  function origin(s) { return originOf(s.origin); }
  function debtTotal(s) {
    return s.debts.reduce(function (n, d) { return n + (+d.amount || 0); }, 0);
  }
  function assetTotal(s) {
    return s.assets.reduce(function (n, a) { return n + (+a.value || 0); }, 0);
  }
  function netWorth(s) { return money(s.cash + assetTotal(s) - debtTotal(s)); }
  function monthLabel(s) { return s.year + ' 年 ' + s.month + ' 月'; }
  function careerTitle(s) { return CAREER[Math.min(s.career.lv, CAREER.length - 1)].t; }
  function careerNeed(lv) { return 4 + lv * 3; }
  function careerBase(s) { return Math.max(8000, origin(s).income || 10000); }
  function familyLabel(s) {
    var f = s.family;
    return f.state === 'married' && f.kids > 0 ? FAMILY_LABEL.parent : (FAMILY_LABEL[f.state] || FAMILY_LABEL.single);
  }
  /* 正规银行授信额度：收入 + 资产抵押 + 声望人脉，减去已用额度 */
  function loanLimit(s) {
    if (origin(s).eff.noLoan) return 0;
    var base = s.income * 24 + assetTotal(s) * 0.3 + 50000;
    var trust = 0.4 + (s.fame + s.network) / 250;
    var cap = Math.min(3000000, Math.round(base * trust));
    var used = 0;
    s.debts.forEach(function (d) { if (d.name === '银行信用贷款') used += d.amount; });
    return Math.max(0, Math.round(cap - used));
  }
  function familyCost(s) {
    var f = s.family;
    return (f.state === 'married' ? 8000 : 0) + f.kids * 12000;
  }
  function log(s, txt, kind) {
    s.log.unshift({ t: s.year + '-' + s.month, k: kind || 'info', txt: txt });
    if (s.log.length > 80) s.log.length = 80;
  }

  /* ---------------- 行动 ---------------- */
  function fail(msg) { return { ok: false, msg: msg }; }
  function done(s, msg, tone) {
    log(s, msg, tone || 'info');
    var got = grantAch(s);
    save(s);
    return { ok: true, msg: msg, tone: tone || 'info', ach: got };
  }
  function useAp(s) { s.ap = Math.max(0, s.ap - 1); }

  function act(id, opt) {
    var s = load();
    if (!s) return fail('还没有人生存档');
    if (s.ending) return fail('这一世已经结束，请开始新的人生');
    if (s.pending) return fail('先处理眼前的抉择');
    if (s.ap <= 0) return fail('本月行动点已用完，先结束本月');
    opt = opt || {};
    var o = origin(s);

    if (id === 'work') {
      var add = Math.round(Math.max(2000, s.income * 0.5 * (1 + (o.eff.work || 0)) * rnd(0.85, 1.15)));
      s.cash += add;
      s.health = clamp(s.health - 2, 0, 100);
      s.mood = clamp(s.mood - 1, 0, 100);
      s.skills.work = Math.min(9, s.skills.work + 0.15);
      s.career.exp += 1.2;
      useAp(s);
      return done(s, '加班与副业带来额外收入 ' + add.toLocaleString() + ' MOP', 'in');
    }

    if (id === 'invest') {
      var amount = Math.max(0, Math.round(+opt.amount || 0));
      if (amount < 10000) return fail('投资金额至少 10,000 MOP');
      if (amount > s.cash * 0.85) return fail('最多可投入现金的 85%');
      var risky = opt.risk === 'high';
      var winP = (risky ? 0.42 : 0.64) + s.skills.invest * 0.025;
      var win = Math.random() < winP;
      var pct = risky ? (win ? rnd(0.15, 0.42) : -rnd(0.15, 0.35))
                      : (win ? rnd(0.05, 0.13) : -rnd(0.04, 0.10));
      if (win) pct *= (1 + (o.eff.invest || 0));
      var pl = Math.round(amount * pct);
      s.cash += pl;
      s.mood = clamp(s.mood + (win ? 4 : -7), 0, 100);
      s.skills.invest = Math.min(9, s.skills.invest + 0.1);
      useAp(s);
      return done(s, (win ? '投资获利 ' : '投资亏损 ') + (pl > 0 ? '+' : '') + pl.toLocaleString() + ' MOP',
        win ? 'in' : 'out');
    }

    if (id === 'learn') {
      var fee = Math.round(Math.min(20000, Math.round(s.cash * 0.15)) * (o.eff.learnCost || 1));
      if (s.cash < 5000) return fail('现金不足，先赚点钱再进修');
      s.cash -= fee;
      var keys = ['work', 'invest', 'social'];
      var k = pick(keys);
      var gainLv = o.eff.learnGain || 1;
      s.skills[k] = Math.min(9, s.skills[k] + gainLv);
      s.career.exp += 0.6;
      s.mood = clamp(s.mood - 2, 0, 100);
      s.health = clamp(s.health - 1, 0, 100);
      useAp(s);
      return done(s, '进修花费 ' + fee.toLocaleString() + ' MOP，' +
        ({ work: '经营', invest: '投资', social: '社交' })[k] + '能力 +' + gainLv);
    }

    if (id === 'social') {
      var cost = Math.min(15000, Math.round(s.cash * 0.08));
      if (s.cash - cost < 0) return fail('现金不足，社交也需要成本');
      s.cash -= cost;
      var gain = Math.round((6 + s.skills.social * 2) * (1 + (o.eff.social || 0)));
      s.network = clamp(s.network + gain, 0, 100);
      s.fame = clamp(s.fame + 2, 0, 100);
      s.mood = clamp(s.mood + 5, 0, 100);
      s.skills.social = Math.min(9, s.skills.social + 0.2);
      var met = '';
      if (s.family.state === 'single' && s.network >= 25 && Math.random() < 0.16) {
        s.family.state = 'dating';
        s.family.months = 0;
        s.mood = clamp(s.mood + 8, 0, 100);
        met = '；席间遇到一个愿意听你说话的人，你们开始交往';
      }
      useAp(s);
      return done(s, '社交花费 ' + cost.toLocaleString() + ' MOP，人脉 +' + gain + '，声望 +2' + met);
    }

    if (id === 'rest') {
      var h = Math.round(10 * (o.eff.rest || 1));
      s.health = clamp(s.health + h, 0, 100);
      s.mood = clamp(s.mood + 6, 0, 100);
      s.addiction = clamp(s.addiction - 5 * (o.eff.rest || 1), 0, 100);
      useAp(s);
      return done(s, '休养：健康 +' + h + '，心情 +6，赌瘾下降');
    }

    if (id === 'repay') {
      var pay = Math.max(0, Math.round(+opt.amount || 0));
      if (pay <= 0) return fail('请输入还款金额');
      var owed = debtTotal(s);
      if (owed <= 0) return fail('当前没有负债，无需还款');
      if (pay > owed) pay = Math.round(owed);   /* 超额部分不扣现金 */
      if (pay > s.cash) return fail('现金不足，无法偿还这么多');
      s.cash -= pay;
      var left = pay;
      s.debts.forEach(function (d) {
        if (left <= 0) return;
        var cut = Math.min(d.amount, left);
        d.amount -= cut;
        left -= cut;
      });
      s.debts = s.debts.filter(function (d) { return d.amount > 0.5; });
      s.mood = clamp(s.mood + 4, 0, 100);
      s.fame = clamp(s.fame + 1, 0, 100);
      useAp(s);
      return done(s, '偿还 ' + pay.toLocaleString() + ' MOP 债务', 'in');
    }

    if (id === 'buy') {
      var item = null;
      for (var i = 0; i < ASSETS.length; i++) if (ASSETS[i].id === opt.assetId) item = ASSETS[i];
      if (!item) return fail('请选择要购置的资产');
      var full = !!opt.full || item.id === 'car' || item.id === 'yacht';
      var down = full ? item.price : Math.round(item.price * 0.3);
      if (s.cash < down) return fail('首付不足，需要 ' + down.toLocaleString() + ' MOP');
      s.cash -= down;
      if (!full) {
        s.debts.push({ name: item.name + ' 按揭', amount: money(item.price - down), rate: 0.015 });
      }
      s.assets.push({
        id: item.id, name: item.name, value: item.price, income: item.income,
        dep: item.dep, risky: !!item.risky, kind: item.kind || 'estate'
      });
      s.mood = clamp(s.mood + (item.mood || 0), 0, 100);
      s.fame = clamp(s.fame + (item.fame || 0), 0, 100);
      useAp(s);
      return done(s, '购置「' + item.name + '」，' + (full ? '全款' : '首付 ' + down.toLocaleString() + ' MOP，其余按揭') +
        (item.income ? '，每月租金 ' + item.income.toLocaleString() + ' MOP' : ''), 'in');
    }

    if (id === 'fitness') {
      if (s.cash < 5000) return fail('现金不足，连体检费都付不起');
      var mfee = Math.min(25000, Math.max(3000, Math.round(s.cash * 0.08)));
      s.cash -= mfee;
      s.health = clamp(s.health + 14, 0, 100);
      s.mood = clamp(s.mood + 3, 0, 100);
      s.addiction = clamp(s.addiction - 1, 0, 100);
      useAp(s);
      return done(s, '体检与健身花费 ' + mfee.toLocaleString() + ' MOP，健康 +14，心情 +3');
    }

    if (id === 'rehab') {
      var rfee = 60000;
      if (s.cash < rfee) return fail('戒断疗程需要 ' + rfee.toLocaleString() + ' MOP');
      s.cash -= rfee;
      var drop = Math.round(25 * (o.eff.rehab || 1));
      s.addiction = clamp(s.addiction - drop, 0, 100);
      s.mood = clamp(s.mood - 8, 0, 100);
      s.health = clamp(s.health + 5, 0, 100);
      s.flags.rehabDone = true;
      useAp(s);
      return done(s, '住进戒断中心一个月，花费 ' + rfee.toLocaleString() + ' MOP，赌瘾 −' + drop + '，心情 −8', 'in');
    }

    if (id === 'travel') {
      var tfee = Math.min(120000, Math.max(20000, Math.round(s.cash * 0.12)));
      if (s.cash < tfee) return fail('现金不足，出门也要钱');
      s.cash -= tfee;
      s.mood = clamp(s.mood + 15, 0, 100);
      s.health = clamp(s.health + 6, 0, 100);
      s.addiction = clamp(s.addiction - 8, 0, 100);
      s.network = clamp(s.network + 2, 0, 100);
      useAp(s);
      return done(s, '离开澳门一个月，花费 ' + tfee.toLocaleString() + ' MOP，心情 +15，赌瘾 −8');
    }

    if (id === 'loan') {
      if (o.eff.noLoan) return fail('你的身份无法通过正规渠道贷款');
      var limit = loanLimit(s);
      var amt = Math.max(0, Math.round(+opt.amount || 0));
      if (amt <= 0) return fail('请输入借款金额');
      if (amt > limit) return fail('超出授信额度，当前最多可借 ' + limit.toLocaleString() + ' MOP');
      s.cash += amt;
      var exist = null;
      s.debts.forEach(function (d) { if (d.name === '银行信用贷款') exist = d; });
      if (exist) exist.amount += amt;
      else s.debts.push({ name: '银行信用贷款', amount: amt, rate: 0.008 });
      s.mood = clamp(s.mood - 1, 0, 100);
      useAp(s);
      return done(s, '银行放款 ' + amt.toLocaleString() + ' MOP，月息 0.8%，剩余额度 ' +
        (limit - amt).toLocaleString() + ' MOP', 'in');
    }

    if (id === 'sell') {
      var idx = Math.round(+opt.index);
      var target = s.assets[idx];
      if (!target) return fail('请选择要变卖的资产');
      var gross = Math.round(target.value * 0.85);
      var mort = null;
      s.debts.forEach(function (d) { if (d.name === target.name + ' 按揭') mort = d; });
      var settle = mort ? Math.min(mort.amount, gross) : 0;
      if (mort) mort.amount -= settle;
      s.debts = s.debts.filter(function (d) { return d.amount > 0.5; });
      s.cash += gross - settle;
      s.assets.splice(idx, 1);
      s.mood = clamp(s.mood - 3, 0, 100);
      useAp(s);
      return done(s, '变卖「' + target.name + '」按估值 85% 成交 ' + gross.toLocaleString() + ' MOP' +
        (settle ? '，其中 ' + settle.toLocaleString() + ' MOP 直接结清按揭' : '') +
        '，到手 ' + (gross - settle).toLocaleString() + ' MOP', 'in');
    }

    return fail('未知行动');
  }

  /* ---------------- 赌场：进入与每局回写 ---------------- */
  function gambleOpen() {
    var s = load();
    if (!s) return { ok: false, msg: '还没有人生存档' };
    if (s.ending) return { ok: false, msg: '这一世已经结束' };
    if (s.pending) return { ok: false, msg: '先处理眼前的抉择' };
    if (s.flags.banMonth === s.months) return { ok: false, msg: '本月被列入赌场观察名单，无法入场' };
    if (s.ap <= 0) return { ok: false, msg: '本月行动点已用完，先结束本月' };
    if (s.cash < 1000) return { ok: false, msg: '随身现金不足 1,000 MOP，无法入场' };
    useAp(s);
    s.casino.sessions++;
    s.session = {
      start: s.cash, bank: s.cash, rounds: 0, net: 0, byGame: {}, at: Date.now()
    };
    s.flags.gambleThisMonth = true;
    save(s);
    return { ok: true, bank: s.cash };
  }

  /* 每局结算后由 life-bridge 调用：bank 是游戏台面余额，net 是本局净输赢 */
  function recordGamble(game, bank, net, stake) {
    var s = load();
    if (!s || s.ending) return null;
    net = +net || 0;
    stake = +stake || 0;
    s.cash = money(+bank || 0);
    var c = s.casino;
    c.rounds++;
    c.net += net;
    var g = c.byGame[game] || (c.byGame[game] = { rounds: 0, net: 0, stake: 0 });
    g.rounds++; g.net += net; g.stake += stake;
    if (net > c.biggestWin) c.biggestWin = net;
    if (net < c.biggestLoss) c.biggestLoss = net;
    var o = origin(s);
    s.addiction = clamp(s.addiction + (0.12 + Math.min(0.6, stake / 30000) ) * (o.eff.addiction || 1), 0, 100);
    if (net > 0) {
      s.mood = clamp(s.mood + 1, 0, 100);
    } else if (net < 0) {
      s.mood = clamp(s.mood - 1.2 + (o.eff.loseMood || 0), 0, 100);
    }
    if (s.session) {
      s.session.rounds++;
      s.session.net += net;
      s.session.bank = s.cash;
      var sg = s.session.byGame[game] || (s.session.byGame[game] = { rounds: 0, net: 0 });
      sg.rounds++; sg.net += net;
    }
    save(s);
    return { cash: s.cash, session: s.session };
  }

  /* 下注扣款后立即落盘人生现金（防止开牌/转轮中刷新把注金退回），不计局数与输赢 */
  function persistBank(bank) {
    var s = load();
    if (!s || s.ending) return null;
    s.cash = money(+bank || 0);
    if (s.session) s.session.bank = s.cash;
    save(s);
    return { cash: s.cash };
  }

  /* 游戏内「补充筹码」= 高利贷：现金与负债同步增长 */
  function borrow(amount, label) {
    var s = load();
    if (!s || s.ending) return { ok: false };
    amount = Math.max(0, Math.round(+amount || 0));
    var debt = Math.round(amount * 1.25);
    s.cash += amount;
    s.debts.push({ name: '高利贷 · ' + (label || '赌场补码'), amount: debt, rate: 0.03 });
    s.addiction = clamp(s.addiction + 2, 0, 100);
    log(s, '向赌场叠码仔借入 ' + amount.toLocaleString() + ' MOP，实际负债 ' + debt.toLocaleString() + ' MOP', 'out');
    if (s.session) s.session.bank = s.cash;
    save(s);
    return { ok: true, cash: s.cash, debt: debt };
  }

  function session() {
    var s = load();
    return s ? s.session : null;
  }

  /* ---------------- 月度事件 ---------------- */
  var EVENTS = [
    {
      id: 'bailiff', w: 3,
      when: function (s) { return debtTotal(s) > 300000 && s.cash < 60000; },
      run: function (s) {
        var bump = Math.round(debtTotal(s) * 0.05);
        s.debts.push({ name: '追债违约金', amount: bump, rate: 0.03 });
        s.health = clamp(s.health - 6, 0, 100);
        s.mood = clamp(s.mood - 10, 0, 100);
        return { title: '追债的人找上门', text: '对方加收了 ' + bump.toLocaleString() + ' MOP 违约金，健康与心情都受到影响。' };
      }
    },
    {
      id: 'family', w: 4,
      when: function (s) { return s.age >= 24 && Math.random() < 0.1; },
      run: function (s) {
        var cost = Math.min(Math.max(0, s.cash), 80000);
        var short = 80000 - cost;
        s.cash -= cost;
        if (short > 0) s.debts.push({ name: '家人医疗借款', amount: short, rate: 0.02 });
        s.mood = clamp(s.mood - 10, 0, 100);
        return { title: '家人突然住院', text: '医疗支出花掉 ' + cost.toLocaleString() + ' MOP' + (short > 0 ? '，另借 ' + short.toLocaleString() + ' MOP' : '') + '。' };
      }
    },
    {
      id: 'tip', w: 6,
      when: function (s) { return s.cash > 150000; },
      run: function (s) {
        var amt = Math.round(Math.min(s.cash * 0.25, 200000));
        var win = Math.random() < 0.52 + s.skills.invest * 0.02;
        var pl = Math.round(amt * (win ? rnd(0.08, 0.2) : -rnd(0.05, 0.15)));
        s.cash += pl;
        s.mood = clamp(s.mood + (win ? 5 : -5), 0, 100);
        return { title: win ? '朋友介绍的内幕机会' : '听信了不该听的消息', text: (win ? '赚了 ' : '亏了 ') + Math.abs(pl).toLocaleString() + ' MOP。' };
      }
    },
    {
      id: 'invite', w: 5,
      when: function (s) { return s.casino.rounds >= 40; },
      run: function (s) {
        s.cash += 30000;
        s.addiction = clamp(s.addiction + 4, 0, 100);
        s.fame = clamp(s.fame + 3, 0, 100);
        return { title: '赌场寄来邀请函', text: '一份 30,000 MOP 的泥码和一张“贵宾体验”邀请函。赌瘾上升了。' };
      }
    },
    {
      id: 'lottery', w: 1,
      when: function () { return Math.random() < 0.012; },
      run: function (s) {
        var win = irnd(300000, 3000000);
        s.cash += win;
        s.mood = clamp(s.mood + 20, 0, 100);
        return { title: '中了头奖', text: '税后 ' + win.toLocaleString() + ' MOP 直接打进账户。' };
      }
    },
    {
      id: 'romance', w: 4,
      when: function (s) { return s.age < 52 && s.fame > 30; },
      run: function (s) {
        s.mood = clamp(s.mood + 10, 0, 100);
        s.network = clamp(s.network + 4, 0, 100);
        return { title: '一段新的关系', text: '有人不介意你的过去，心情 +10，人脉 +4。' };
      }
    },
    {
      id: 'breakup', w: 3,
      when: function (s) { return s.addiction > 65; },
      run: function (s) {
        var lost = Math.round(Math.max(0, s.cash) * 0.15);
        s.cash -= lost;
        s.mood = clamp(s.mood - 15, 0, 100);
        return { title: '关系破裂', text: '对方带走了 ' + lost.toLocaleString() + ' MOP，也带走了你最后一点体面。' };
      }
    },
    {
      id: 'layoff', w: 4,
      when: function (s) { return s.income > 0; },
      run: function (s) {
        s.cash -= 20000;
        s.mood = clamp(s.mood - 6, 0, 100);
        return { title: '收入被削', text: '奖金取消、排班减少，本月额外损失 20,000 MOP。' };
      }
    },
    {
      id: 'health', w: 3,
      when: function (s) { return s.health < 35; },
      run: function (s) {
        var cost = Math.min(Math.max(0, s.cash), 60000);
        s.cash -= cost;
        s.health = clamp(s.health + 18, 0, 100);
        s.mood = clamp(s.mood - 4, 0, 100);
        return { title: '身体报警', text: '住院花了 ' + Math.max(0, cost).toLocaleString() + ' MOP，健康回到 ' + Math.round(s.health) + '。' };
      }
    },
    {
      id: 'friend', w: 5,
      when: function (s) { return s.network > 55; },
      run: function (s) {
        var gain = irnd(20000, 80000);
        s.cash += gain;
        return { title: '老友拉你一把', text: '一份临时生意分成 ' + gain.toLocaleString() + ' MOP。' };
      }
    },
    {
      id: 'scam', w: 4,
      when: function (s) { return s.cash > 120000; },
      run: function (s) {
        if (Math.random() > 0.45) return { title: '可疑电话', text: '你识破了骗局，什么也没发生。' };
        var lost = Math.round(s.cash * rnd(0.08, 0.18));
        s.cash -= lost;
        s.mood = clamp(s.mood - 8, 0, 100);
        return { title: '被骗了', text: '一笔“稳赚”的投资骗走 ' + lost.toLocaleString() + ' MOP。' };
      }
    },
    {
      id: 'property', w: 4,
      when: function (s) { return s.assets.length > 0; },
      run: function (s) {
        var pct = rnd(-0.06, 0.08);
        s.assets.forEach(function (a) { a.value = Math.max(0, Math.round(a.value * (1 + pct))); });
        return { title: '资产重估', text: '名下资产整体' + (pct >= 0 ? '升值 ' : '贬值 ') + Math.abs(pct * 100).toFixed(1) + '%。' };
      }
    },
    {
      id: 'typhoon', w: 5,
      when: function () { return true; },
      run: function (s) {
        var cost = irnd(10000, 40000);
        s.cash -= cost;
        return { title: '台风过境', text: '停业与修缮额外支出 ' + cost.toLocaleString() + ' MOP。' };
      }
    },
    {
      id: 'blacklist', w: 2,
      when: function (s) { return s.casino.rounds > 260; },
      run: function (s) {
        s.flags.banMonth = s.months + 1;
        s.addiction = clamp(s.addiction - 10, 0, 100);
        s.mood = clamp(s.mood - 8, 0, 100);
        return { title: '被列入观察名单', text: '下个月禁止入场。强制冷静，赌瘾反而下降。' };
      }
    },
    {
      id: 'charity', w: 3,
      when: function (s) { return s.fame > 60 && s.cash > 200000; },
      run: function (s) {
        s.cash -= 50000;
        s.fame = clamp(s.fame + 8, 0, 100);
        s.network = clamp(s.network + 8, 0, 100);
        return { title: '慈善晚宴', text: '捐出 50,000 MOP，声望 +8，人脉 +8。' };
      }
    },
    {
      id: 'raid', w: 4,
      when: function (s) { return origin(s).eff.raid && Math.random() < 0.14; },
      run: function (s) {
        var fine = 30000;
        var pay = Math.min(Math.max(0, s.cash), fine);
        s.cash -= pay;
        if (fine - pay > 0) s.debts.push({ name: '罚款欠款', amount: fine - pay, rate: 0.02 });
        s.mood = clamp(s.mood - 8, 0, 100);
        return { title: '黑工稽查', text: '罚款 ' + fine.toLocaleString() + ' MOP，没交完的部分转为欠款。' };
      }
    }
  ];

  function rollEvent(s) {
    var pool = EVENTS.filter(function (e) { return !e.when || e.when(s); });
    if (!pool.length) return null;
    if (Math.random() > 0.62) return null;
    var total = pool.reduce(function (n, e) { return n + e.w; }, 0);
    var r = Math.random() * total;
    for (var i = 0; i < pool.length; i++) {
      r -= pool[i].w;
      if (r <= 0) return pool[i].run(s);
    }
    return pool[pool.length - 1].run(s);
  }

  /* ---------------- 抉择事件：需要玩家自己做决定 ---------------- */
  function opt(label, hint) { return { label: label, hint: hint }; }
  function res(title, text, tone) { return { title: title, text: text, tone: tone || 'info' }; }
  function setEnding(s, end) {
    s.ending = end;
    addDex({
      id: end.id, name: end.name, at: Date.now(), origin: origin(s).name,
      netWorth: netWorth(s), months: s.months, age: s.age, kind: end.kind
    });
    return end;
  }

  var CHOICES = [
    {
      id: 'wedding', w: 7,
      when: function (s) { return s.family.state === 'dating' && s.family.months >= 6; },
      build: function () {
        return {
          title: '要不要把这段关系定下来',
          text: '对方在饭桌上问了一句「我们打算怎么办」。你算了算账，也算了算自己。',
          opts: [opt('办一场婚礼', '支出 150,000 MOP，心情 +15，此后每月开销 +8,000'),
                 opt('再等等看', '省下这笔钱，但对方未必愿意一直等')]
        };
      },
      apply: function (s, i) {
        if (i === 0) {
          var cost = Math.min(s.cash, 150000);
          s.cash -= cost;
          if (cost < 150000) s.debts.push({ name: '婚礼借款', amount: 150000 - cost, rate: 0.015 });
          s.family.state = 'married'; s.family.months = 0;
          s.mood = clamp(s.mood + 15, 0, 100);
          s.network = clamp(s.network + 6, 0, 100);
          return res('你结婚了', '婚礼办得不算铺张，但来的人都真心。心情 +15，人脉 +6，从此每月多 8,000 MOP 开销。', 'in');
        }
        s.mood = clamp(s.mood - 6, 0, 100);
        if (Math.random() < 0.4) {
          s.family.state = 'single'; s.family.months = 0;
          return res('对方先走了', '「我不是要你的钱，我是要一个答案。」三个月后，联系方式换了。', 'out');
        }
        return res('你说再等等', '对方没说什么，只是那顿饭之后安静了很多。心情 −6。');
      }
    },
    {
      id: 'baby', w: 6,
      when: function (s) { return s.family.state === 'married' && s.family.months >= 10 && s.family.kids < 2 && s.age < 52; },
      build: function () {
        return {
          title: '要不要一个孩子',
          text: '这件事没有折中方案。要么从此多一个人花你的钱、占你的时间，要么这辈子就这样了。',
          opts: [opt('要', '每月开销 +12,000 MOP，心情 +12，健康 −4'),
                 opt('暂时不要', '心情 −4，保持现在的生活')]
        };
      },
      apply: function (s, i) {
        if (i === 0) {
          s.family.kids++;
          s.mood = clamp(s.mood + 12, 0, 100);
          s.health = clamp(s.health - 4, 0, 100);
          s.addiction = clamp(s.addiction - 10, 0, 100);
          return res('家里多了一个人', '你第一次觉得，赢钱好像也不是最要紧的事。赌瘾 −10，每月多 12,000 MOP 开销。', 'in');
        }
        s.mood = clamp(s.mood - 4, 0, 100);
        return res('你们决定再等等', '谁也没再提这件事。心情 −4。');
      }
    },
    {
      id: 'divorce', w: 8,
      when: function (s) { return s.family.state === 'married' && (s.addiction > 70 || s.mood < 22); },
      build: function () {
        return {
          title: '对方把行李箱放在了门口',
          text: '「你可以选牌桌，也可以选这个家，但你不能两个都要。」',
          opts: [opt('拿出钱和时间挽回', '支出当前现金 20%，一半概率挽回成功'),
                 opt('签字，放对方走', '分走当前现金 35%，心情 −15，回到单身')]
        };
      },
      apply: function (s, i) {
        if (i === 0) {
          var cost = Math.round(Math.max(0, s.cash) * 0.2);
          s.cash -= cost;
          if (Math.random() < 0.5) {
            s.addiction = clamp(s.addiction - 15, 0, 100);
            s.mood = clamp(s.mood + 10, 0, 100);
            return res('对方留下来了', '你花了 ' + cost.toLocaleString() + ' MOP，也第一次连续两个月没进赌场。赌瘾 −15。', 'in');
          }
          s.family.state = 'single'; s.family.kids = 0; s.family.months = 0;
          s.mood = clamp(s.mood - 12, 0, 100);
          return res('钱花了，人还是走了', '「你连挽留都只会用钱。」支出 ' + cost.toLocaleString() + ' MOP，心情 −12。', 'out');
        }
        var cut = Math.round(Math.max(0, s.cash) * 0.35);
        s.cash -= cut;
        s.family.state = 'single'; s.family.kids = 0; s.family.months = 0;
        s.mood = clamp(s.mood - 15, 0, 100);
        return res('你签了字', '分走 ' + cut.toLocaleString() + ' MOP。房子安静得能听见冰箱的声音。', 'out');
      }
    },
    {
      id: 'junketOffer', w: 6,
      when: function (s) { return !s.flags.junket && s.network > 50 && s.casino.rounds > 60; },
      build: function () {
        return {
          title: '有人请你做叠码仔',
          text: '带客进厅，按泥码抽佣。固定收入立刻涨一截，代价是你再也离不开那扇门。',
          opts: [opt('接下来', '月收入 +15,000 MOP，赌瘾 +8，会引出更脏的活'),
                 opt('拒绝', '声望 +2，日子照旧')]
        };
      },
      apply: function (s, i) {
        if (i === 0) {
          s.flags.junket = true;
          s.income += 15000;
          s.addiction = clamp(s.addiction + 8, 0, 100);
          s.network = clamp(s.network + 8, 0, 100);
          return res('你开始带客', '每月多 15,000 MOP 抽佣。你告诉自己只是工作，赌瘾却诚实地 +8。', 'in');
        }
        s.fame = clamp(s.fame + 2, 0, 100);
        return res('你说不做', '对方笑了笑：「早晚的事。」声望 +2。');
      }
    },
    {
      id: 'launder', w: 9,
      when: function (s) { return s.flags.junket && !s.flags.crimeDone && s.cash > 300000; },
      build: function () {
        return {
          title: '有人要你「过一笔账」',
          text: '钱从你的户头走一圈，一个下午，抽成一成。对方说得很轻松，你听得很清楚。',
          opts: [opt('帮这个忙', '立刻拿到现金 12%，六成概率被司法警察盯上'),
                 opt('拒绝并举报', '声望 +10，人脉 −15，奖金 50,000 MOP')]
        };
      },
      apply: function (s, i) {
        s.flags.crimeDone = true;
        if (i === 0) {
          var take = Math.round(s.cash * 0.12);
          s.cash += take;
          if (Math.random() < 0.6) {
            s.flags.jail = true;
            return res('敲门声在凌晨四点响起', '你拿到 ' + take.toLocaleString() + ' MOP，三周后账户被冻结。', 'out');
          }
          s.addiction = clamp(s.addiction + 5, 0, 100);
          return res('这一趟没出事', '入账 ' + take.toLocaleString() + ' MOP。你知道下一次不会这么好运。', 'in');
        }
        s.fame = clamp(s.fame + 10, 0, 100);
        s.network = clamp(s.network - 15, 0, 100);
        s.cash += 50000;
        return res('你把材料交了上去', '奖金 50,000 MOP，声望 +10。从此没人再找你喝酒，人脉 −15。', 'in');
      }
    },
    {
      id: 'guarantee', w: 5, once: true,
      when: function (s) { return s.network > 40 && s.cash > 100000; },
      build: function () {
        return {
          title: '老朋友跪下来求你担保',
          text: '三十万，三个月，他说周转过来就还。你见过太多这样的三个月。',
          opts: [opt('签担保', '背上 300,000 MOP 月息 2% 的债，人脉 +10'),
                 opt('拒绝', '人脉 −12，心情 −5')]
        };
      },
      apply: function (s, i) {
        if (i === 0) {
          s.debts.push({ name: '替人担保', amount: 300000, rate: 0.02 });
          s.network = clamp(s.network + 10, 0, 100);
          if (Math.random() < 0.3) {
            s.cash += 330000;
            s.debts = s.debts.filter(function (d) { return d.name !== '替人担保'; });
            return res('他居然真的还了', '三个月后本息 330,000 MOP 打进你的账户。人脉 +10。', 'in');
          }
          return res('他跑了', '电话停机，担保人是你。300,000 MOP 债务落到你头上，人脉 +10。', 'out');
        }
        s.network = clamp(s.network - 12, 0, 100);
        s.mood = clamp(s.mood - 5, 0, 100);
        return res('你说自己也难', '他站起来的时候没看你。人脉 −12，心情 −5。');
      }
    },
    {
      id: 'debtDoor', w: 10,
      when: function (s) { return debtTotal(s) > 3000000 && s.cash < 200000; },
      build: function () {
        return {
          title: '债主把车停在了你楼下',
          text: '三个人，一辆黑色 Alphard，已经等了两天。他们不吵不闹，只是等你下楼。',
          opts: [opt('连夜跑路', '这一世立刻结束：跑路失踪'),
                 opt('跪下求分期', '所有债务月息 +0.5%，心情 −12，健康 −8'),
                 opt('卖光资产抵债', '全部资产按估值 70% 变现并优先还债')]
        };
      },
      apply: function (s, i) {
        if (i === 0) {
          setEnding(s, ENDINGS.runaway);
          return res('你从后巷走了', '护照、现金、一张去金边的单程票。这一世到这里为止。', 'out');
        }
        if (i === 1) {
          s.debts.forEach(function (d) { d.rate += 0.005; });
          s.mood = clamp(s.mood - 12, 0, 100);
          s.health = clamp(s.health - 8, 0, 100);
          return res('你求到了三个月', '代价是所有债务月息 +0.5%。你在楼梯口坐了很久。', 'out');
        }
        var got = 0;
        s.assets.forEach(function (a) { got += Math.round(a.value * 0.7); });
        s.assets = [];
        var left = got;
        s.debts.forEach(function (d) {
          if (left <= 0) return;
          var cut = Math.min(d.amount, left);
          d.amount -= cut; left -= cut;
        });
        s.cash += left;
        s.debts = s.debts.filter(function (d) { return d.amount > 0.5; });
        s.mood = clamp(s.mood - 8, 0, 100);
        return res('你把能卖的都卖了', '变现 ' + got.toLocaleString() + ' MOP 全部还债。名下资产清零，但楼下的车开走了。', 'out');
      }
    },
    {
      id: 'rehabOffer', w: 8,
      when: function (s) { return s.addiction > 70 && !s.flags.rehabOffered; },
      build: function () {
        return {
          title: '家人替你订好了戒断中心',
          text: '一个月，八万块，手机要交上去。他们说这是最后一次。',
          opts: [opt('去', '支出 80,000 MOP，赌瘾 −40，心情 −10'),
                 opt('摔门而去', '赌瘾 +10，人脉 −10，心情 +3')]
        };
      },
      apply: function (s, i) {
        s.flags.rehabOffered = true;
        if (i === 0) {
          var cost = Math.min(s.cash, 80000);
          s.cash -= cost;
          if (cost < 80000) s.debts.push({ name: '戒断费用欠款', amount: 80000 - cost, rate: 0.015 });
          s.addiction = clamp(s.addiction - 40 * (origin(s).eff.rehab || 1), 0, 100);
          s.mood = clamp(s.mood - 10, 0, 100);
          s.health = clamp(s.health + 8, 0, 100);
          s.flags.rehabDone = true;
          return res('你住了进去', '第一个星期你砸了两把椅子。第四个星期你开始睡得着。赌瘾大幅下降。', 'in');
        }
        s.addiction = clamp(s.addiction + 10, 0, 100);
        s.network = clamp(s.network - 10, 0, 100);
        s.mood = clamp(s.mood + 3, 0, 100);
        return res('你说他们不懂', '门框上的裂缝又多了一道。当晚你回了牌桌。', 'out');
      }
    },
    {
      id: 'charityCall', w: 5,
      when: function (s) { return netWorth(s) > 10000000 && s.cash > 600000; },
      build: function () {
        return {
          title: '基金会想给你冠名一栋楼',
          text: '钱能买来名声，也能买来一点你自己都不确定的东西。',
          opts: [opt('捐 500 万', '声望 +20，人脉 +10，记入慈善总额'),
                 opt('捐 50 万', '声望 +6，人脉 +3'),
                 opt('不捐', '声望 −4')]
        };
      },
      apply: function (s, i) {
        if (i === 2) {
          s.fame = clamp(s.fame - 4, 0, 100);
          return res('你婉拒了', '第二天有小报写你「一毛不拔」。声望 −4。');
        }
        var amt = i === 0 ? 5000000 : 500000;
        amt = Math.min(amt, s.cash);
        s.cash -= amt;
        s.charity += amt;
        s.fame = clamp(s.fame + (i === 0 ? 20 : 6), 0, 100);
        s.network = clamp(s.network + (i === 0 ? 10 : 3), 0, 100);
        s.mood = clamp(s.mood + 6, 0, 100);
        return res('楼盖起来了', '捐出 ' + amt.toLocaleString() + ' MOP。你的名字刻在门口，路过的小孩不认识你。', 'in');
      }
    },
    {
      id: 'exitOffer', w: 6,
      when: function (s) {
        for (var i = 0; i < s.assets.length; i++) if (s.assets[i].risky) return true;
        return false;
      },
      build: function (s) {
        var a = null;
        s.assets.forEach(function (x) { if (x.risky && !a) a = x; });
        return {
          title: '有人要收购你手上的股份',
          text: '标的：' + a.name + '，当前估值 ' + Math.round(a.value).toLocaleString() + ' MOP。对方出价溢价四成，现金一次付清。',
          opts: [opt('卖掉', '按估值 140% 变现，失去这份分红'),
                 opt('继续持有', '心情 +3，赌它还能涨')]
        };
      },
      apply: function (s, i) {
        var idx = -1;
        for (var k = 0; k < s.assets.length; k++) if (s.assets[k].risky) { idx = k; break; }
        if (idx < 0) return res('交易黄了', '标的已经不在了。');
        var a = s.assets[idx];
        if (i === 0) {
          var got = Math.round(a.value * 1.4);
          s.cash += got;
          s.assets.splice(idx, 1);
          s.fame = clamp(s.fame + 4, 0, 100);
          return res('你在最高点签了字', '「' + a.name + '」作价 ' + got.toLocaleString() + ' MOP 出手。声望 +4。', 'in');
        }
        s.mood = clamp(s.mood + 3, 0, 100);
        return res('你说再拿一阵', '对方留了名片。你把它压在了茶杯下面。');
      }
    },
    {
      id: 'temple', w: 5,
      when: function (s) { return s.mood < 25 && s.age > 45 && !s.flags.hermit; },
      build: function () {
        return {
          title: '路环的老和尚留你住一个月',
          text: '没有牌桌，没有手机，早上四点起床扫院子。他说：「你不是输钱，你是停不下来。」',
          opts: [opt('上山住一个月', '心情 +20，赌瘾 −15，健康 +8'),
                 opt('摇头下山', '什么也不会改变')]
        };
      },
      apply: function (s, i) {
        if (i === 0) {
          s.flags.hermit = true;
          s.mood = clamp(s.mood + 20, 0, 100);
          s.addiction = clamp(s.addiction - 15, 0, 100);
          s.health = clamp(s.health + 8, 0, 100);
          return res('你扫了一个月的院子', '下山那天你没有回头看赌场的方向。心情 +20，赌瘾 −15。', 'in');
        }
        return res('你说没时间', '老和尚没送你，只把扫帚靠在墙边。');
      }
    },
    {
      id: 'headhunt', w: 6,
      when: function (s) { return s.career.lv >= 3 && s.income > 0; },
      build: function (s) {
        return {
          title: '猎头打来电话',
          text: '对面开价比你现在高 25%，但要你从头证明自己。当前职位：' + careerTitle(s) + '。',
          opts: [opt('跳槽', '固定收入 +25%，资历清零重新累积，人脉 +5'),
                 opt('留下', '声望 +2，资历 +2，离升职更近')]
        };
      },
      apply: function (s, i) {
        if (i === 0) {
          s.income = Math.round(s.income * 1.25);
          s.career.exp = 0;
          s.network = clamp(s.network + 5, 0, 100);
          s.mood = clamp(s.mood + 5, 0, 100);
          return res('你换了工牌', '固定收入涨到 ' + s.income.toLocaleString() + ' MOP，资历从头算起。', 'in');
        }
        s.fame = clamp(s.fame + 2, 0, 100);
        s.career.exp += 2;
        return res('你留了下来', '老板记住了你没走。声望 +2，资历 +2。');
      }
    }
  ];

  function rollChoice(s) {
    if (s.pending) return s.pending;
    var seen = s.flags.choiceLog || (s.flags.choiceLog = {});
    var pool = CHOICES.filter(function (c) {
      if (c.once && seen[c.id] !== undefined) return false;
      if (seen[c.id] !== undefined && s.months - seen[c.id] < 18) return false;
      return !c.when || c.when(s);
    });
    if (!pool.length) return null;
    if (Math.random() > 0.45) return null;
    var total = pool.reduce(function (n, c) { return n + c.w; }, 0);
    var r = Math.random() * total;
    var chosen = pool[pool.length - 1];
    for (var i = 0; i < pool.length; i++) {
      r -= pool[i].w;
      if (r <= 0) { chosen = pool[i]; break; }
    }
    seen[chosen.id] = s.months;
    var b = chosen.build(s);
    s.pending = { id: chosen.id, title: b.title, text: b.text, opts: b.opts };
    return s.pending;
  }

  function resolveChoice(i) {
    var s = load();
    if (!s || !s.pending) return { ok: false, msg: '当前没有待决事件' };
    var id = s.pending.id, n = s.pending.opts.length, c = null;
    for (var k = 0; k < CHOICES.length; k++) if (CHOICES[k].id === id) c = CHOICES[k];
    if (!c) { s.pending = null; save(s); return { ok: false, msg: '事件已失效' }; }
    s.pending = null;
    var r = c.apply(s, Math.max(0, Math.min(n - 1, i | 0)));
    if (s.cash < 0) {
      s.debts.push({ name: '信用卡透支', amount: -s.cash, rate: 0.025 });
      s.cash = 0;
    }
    log(s, r.title + '：' + r.text, r.tone === 'in' ? 'in' : r.tone === 'out' ? 'out' : 'event');
    if (!s.ending) {
      var end = endingOf(s);
      if (end) setEnding(s, end);
    }
    var got = grantAch(s);
    save(s);
    return { ok: true, title: r.title, text: r.text, tone: r.tone, ending: s.ending, ach: got };
  }

  /* ---------------- 月度结算 ---------------- */
  function endMonth() {
    var s = load();
    if (!s || s.ending) return null;
    var o = origin(s);
    var rep = {
      period: monthLabel(s), lines: [], income: 0, expense: 0, interest: 0,
      event: null, ending: null, choice: null, promo: null, ach: []
    };

    var salary = Math.round(s.income * (1 + s.skills.work * 0.06) *
      (o.eff.fragile && s.health < 40 ? 0.5 : 1));
    s.cash += salary;
    rep.income += salary;
    rep.lines.push({ k: 'in', txt: '工资 / 固定收入', val: salary });

    s.assets.forEach(function (a) {
      if (a.risky) {
        var r = Math.random();
        var pl = 0;
        if (r < 0.45) pl = Math.round(a.value * rnd(0.01, 0.04));
        else if (r < 0.7) pl = -Math.round(a.value * rnd(0.01, 0.03));
        s.cash += pl;
        if (pl) {
          if (pl > 0) rep.income += pl; else rep.expense += -pl;
          rep.lines.push({ k: pl > 0 ? 'in' : 'out', txt: a.name + (pl > 0 ? ' 分红' : ' 亏损'), val: pl });
        }
      } else if (a.income) {
        s.cash += a.income;
        rep.income += a.income;
        rep.lines.push({ k: 'in', txt: a.name + ' 租金', val: a.income });
      }
      if (a.dep) a.value = Math.max(0, Math.round(a.value * (1 - a.dep)));
    });

    var living = Math.round(o.expense * ((o.eff.expense || 1) + s.assets.length * 0.06));
    s.cash -= living;
    rep.expense += living;
    rep.lines.push({ k: 'out', txt: '生活开销', val: -living });

    var fc = familyCost(s);
    if (fc > 0) {
      s.cash -= fc;
      rep.expense += fc;
      rep.lines.push({ k: 'out', txt: s.family.kids > 0 ? '家庭与孩子开销' : '家庭开销', val: -fc });
      s.mood = clamp(s.mood + 1, 0, 100);
    }
    if (s.family.state !== 'single') s.family.months++;

    s.debts.forEach(function (d) {
      var interest = Math.round(d.amount * d.rate);
      /* 利息优先用现金支付；付不起的部分才资本化进本金，避免双重计账 */
      var paid = Math.min(Math.max(0, s.cash), interest);
      s.cash -= paid;
      if (interest - paid > 0) d.amount += interest - paid;
      rep.interest += interest;
      rep.lines.push({ k: 'out', txt: d.name + ' 利息', val: -interest });
    });

    var hLoss = 2 + (s.addiction > 60 ? 2 : 0) + (s.age > 50 ? 1 : 0) + (o.eff.fragileHealth ? 1 : 0);
    s.health = clamp(s.health - hLoss, 0, 100);
    s.addiction = clamp(s.addiction + 1 * (o.eff.addiction || 1), 0, 100);
    rep.lines.push({ k: 'up', txt: '健康自然消耗', val: -hLoss });

    /* 职业：在职累积资历，够了就升职加薪 */
    if (s.income > 0) s.career.exp += 0.5;
    if (s.career.lv < CAREER.length - 1 && s.career.exp >= careerNeed(s.career.lv) && s.health >= 25) {
      s.career.lv++;
      s.career.exp = 0;
      /* 按职级倍率比例调整现有收入，保留跳槽加成等修正 */
      s.income = Math.round(s.income * CAREER[s.career.lv].m / CAREER[s.career.lv - 1].m);
      s.mood = clamp(s.mood + 6, 0, 100);
      s.fame = clamp(s.fame + 2, 0, 100);
      rep.promo = { title: careerTitle(s), income: s.income };
      rep.lines.push({ k: 'up', txt: '升职 · ' + careerTitle(s), val: 0 });
      log(s, '升职为「' + careerTitle(s) + '」，固定收入调整为 ' + s.income.toLocaleString() + ' MOP', 'in');
    }

    var ev = rollEvent(s);
    if (ev) { rep.event = ev; rep.lines.push({ k: 'event', txt: ev.title, val: 0 }); }

    /* 事件也可能把现金打成负数，统一在月末转成透支卡债 */
    if (s.cash < 0) {
      var cc = null;
      for (var ci = 0; ci < s.debts.length; ci++) if (s.debts[ci].name === '信用卡透支') cc = s.debts[ci];
      if (cc) cc.amount += -s.cash;
      else s.debts.push({ name: '信用卡透支', amount: -s.cash, rate: 0.025 });
      rep.lines.push({ k: 'out', txt: '现金透支转为卡债', val: s.cash });
      s.cash = 0;
    }

    s.months++;
    s.month++;
    if (s.month > 12) { s.month = 1; s.year++; s.age++; }
    s.ap = AP_PER_MONTH;
    s.session = null;
    s.flags.gambleThisMonth = false;

    var end = endingOf(s);
    if (end) {
      rep.ending = setEnding(s, end);
    }
    if (!s.ending) rep.choice = rollChoice(s);
    if (debtTotal(s) > 0) s.flags.hadDebt = true;
    rep.ach = grantAch(s);
    rep.lines.push({ k: 'balance', txt: '月末现金', val: Math.round(s.cash) });
    save(s);
    return rep;
  }

  /* ---------------- 结局 ---------------- */
  var ENDINGS = {
    bankrupt: { id: 'bankrupt', name: '破产清算', kind: 'bad', desc: '债务吞掉最后一枚筹码，法院封了你的门。' },
    addict: { id: 'addict', name: '赌徒末路', kind: 'bad', desc: '健康与理智同时见底，牌桌成了唯一的家。' },
    legend: { id: 'legend', name: '赌王传奇', kind: 'best', desc: '你的名字被写进贵宾厅的传说，连庄家都记得你的下注方式。' },
    tycoon: { id: 'tycoon', name: '商业帝国', kind: 'good', desc: '赌场只是起点，你把筹码换成了整座城市的股份。' },
    richRetire: { id: 'richRetire', name: '富足退休', kind: 'good', desc: '在还能体面的时候离场，海景房的阳台正对南湾。' },
    stable: { id: 'stable', name: '安稳一生', kind: 'good', desc: '没有暴富，也没有崩塌。你把日子过成了自己的。' },
    poor: { id: 'poor', name: '清贫晚年', kind: 'meh', desc: '钱不多，但每天早上还能自己煮一杯咖啡。' },
    debtRetire: { id: 'debtRetire', name: '负债余生', kind: 'bad', desc: '你停下来了，但账单没有。' },
    dynasty: { id: 'dynasty', name: '家族复兴', kind: 'best', desc: '当年赶你出门的人，如今在你的年报里被写成「早期支持者」。' },
    philanthropist: { id: 'philanthropist', name: '慈善家', kind: 'good', desc: '城市里有三栋楼刻着你的名字，却没有一张你的赌桌照片。' },
    sober: { id: 'sober', name: '戒赌重生', kind: 'good', desc: '你把最难的那一局赢了：对手是自己，赌注是余生。' },
    hermit: { id: 'hermit', name: '淡泊余生', kind: 'meh', desc: '路环的小屋，一把扫帚，一壶茶。你再没算过赔率。' },
    jail: { id: 'jail', name: '牢狱之灾', kind: 'bad', desc: '洗过的钱终究留下了痕迹。铁门合上的声音，比任何一次开牌都干脆。' },
    runaway: { id: 'runaway', name: '跑路失踪', kind: 'bad', desc: '你换了三张电话卡和一个名字，从此再没人见过你。' }
  };
  function endingOf(s) {
    var nw = netWorth(s);
    if (s.flags.jail) return ENDINGS.jail;
    if (nw <= -2000000) return ENDINGS.bankrupt;
    if (s.addiction >= 96 && s.health <= 15) return ENDINGS.addict;
    if (origin(s).id === 'heir' && nw >= 50000000) return ENDINGS.dynasty;
    if (nw >= 100000000) return ENDINGS.legend;
    if (s.fame >= 92 && s.charity >= 5000000 && nw >= 20000000) return ENDINGS.philanthropist;
    if (nw >= 30000000) return ENDINGS.tycoon;
    if (s.flags.rehabDone && s.addiction <= 8 && nw >= 1000000 && s.months >= 36) return ENDINGS.sober;
    if (s.age >= 65) {
      if (nw >= 10000000) return ENDINGS.richRetire;
      if (nw >= 1000000) return ENDINGS.stable;
      if (nw >= 0) return ENDINGS.poor;
      return ENDINGS.debtRetire;
    }
    return null;
  }
  /* 主动收手：提前退休 */
  function finish() {
    var s = load();
    if (!s || s.ending) return null;
    var nw = netWorth(s);
    var end = s.flags.hermit && s.addiction <= 12 ? ENDINGS.hermit
      : nw >= 10000000 ? ENDINGS.richRetire : nw >= 1000000 ? ENDINGS.stable
      : nw >= 0 ? ENDINGS.poor : ENDINGS.debtRetire;
    setEnding(s, end);
    grantAch(s);
    save(s);
    return end;
  }
  function allEndings() { return Object.keys(ENDINGS).map(function (k) { return ENDINGS[k]; }); }

  /* ---------------- 成就 ---------------- */
  var ACHS = [
    { id: 'firstWin', name: '开门红', desc: '在赌场赢下第一局', check: function (s) { return s.casino.biggestWin > 0; } },
    { id: 'highRoller', name: '一注千金', desc: '单局净赢超过 500,000 MOP', check: function (s) { return s.casino.biggestWin >= 500000; } },
    { id: 'grinder', name: '常客', desc: '累计玩满 300 局', check: function (s) { return s.casino.rounds >= 300; } },
    { id: 'debtFree', name: '无债一身轻', desc: '背过债，并把它们全部还清', check: function (s) { return s.flags.hadDebt && debtTotal(s) <= 0; } },
    { id: 'million', name: '第一桶金', desc: '净资产达到 100 万', check: function (s) { return netWorth(s) >= 1000000; } },
    { id: 'tenM', name: '千万身家', desc: '净资产达到 1,000 万', check: function (s) { return netWorth(s) >= 10000000; } },
    { id: 'hundredM', name: '亿级玩家', desc: '净资产达到 1 亿', check: function (s) { return netWorth(s) >= 100000000; } },
    { id: 'landlord', name: '包租公', desc: '同时持有 3 处收租物业', check: function (s) {
      return s.assets.filter(function (a) { return a.income > 0; }).length >= 3; } },
    { id: 'collector', name: '八样齐全', desc: '同时持有全部 8 种资产', check: function (s) {
      var ids = {}; s.assets.forEach(function (a) { ids[a.id] = 1; });
      return ASSETS.every(function (a) { return ids[a.id]; }); } },
    { id: 'scholar', name: '术业专攻', desc: '任意一项能力练到 9 级', check: function (s) {
      return s.skills.work >= 9 || s.skills.invest >= 9 || s.skills.social >= 9; } },
    { id: 'boss', name: '坐上主位', desc: '职业晋升到合伙人', check: function (s) { return s.career.lv >= CAREER.length - 1; } },
    { id: 'familyMan', name: '有人等你回家', desc: '结婚并有了孩子', check: function (s) { return s.family.kids > 0; } },
    { id: 'sober', name: '回头是岸', desc: '完成戒断且赌瘾降到 10 以下', check: function (s) { return s.flags.rehabDone && s.addiction <= 10; } },
    { id: 'survivor', name: '硬撑过来', desc: '健康跌破 10 仍然活着', check: function (s) { return s.health <= 10 && !s.ending; } },
    { id: 'decade', name: '十年一觉', desc: '同一世活满 120 个月', check: function (s) { return s.months >= 120; } },
    { id: 'giver', name: '散财有道', desc: '累计捐出 500 万', check: function (s) { return s.charity >= 5000000; } }
  ];
  function allAchs() { return ACHS; }

  window.BJLife = {
    VERSION: VERSION, ORIGINS: ORIGINS, ASSETS: ASSETS, ENDINGS: ENDINGS,
    CAREER: CAREER, ACHS: ACHS, FAMILY_LABEL: FAMILY_LABEL,
    user: user, key: key, dexKey: dexKey, achKey: achKey,
    load: load, save: save, hasSave: hasSave, create: create, reset: reset,
    dex: dex, allEndings: allEndings, ach: ach, allAchs: allAchs,
    origin: origin, netWorth: netWorth, debtTotal: debtTotal, assetTotal: assetTotal,
    monthLabel: monthLabel, act: act, gambleOpen: gambleOpen, recordGamble: recordGamble,
    persistBank: persistBank,
    borrow: borrow, session: session, endMonth: endMonth, finish: finish,
    careerTitle: careerTitle, careerNeed: careerNeed, familyLabel: familyLabel,
    familyCost: familyCost, loanLimit: loanLimit, resolveChoice: resolveChoice
  };
})();