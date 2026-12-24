/* 손익 계산. 식은 사업계획서 v3와 손익표 v3를 따른다. 금액 단위: 만원 */
(function (root) {
  // 손익표 v3 '가정' 시트와 같은 값
  var BASE = { fee: 330, testDeposit: 100, manage: 10, cycle: 35, occupancy: 0.8, fixtures: 400, fixtureMonths: 24,
    restore: 200, leaseMonths: 12, insurance: 10, direct: 35, hq: 300, utility: 20, setup: 30 };
  var CONTRACTS = [
    { id: 'A', name: '정액 월세', fixed: 1, share: 0, free: 0 },
    { id: 'B', name: '정액 + 2개월 무상', fixed: 1, share: 0, free: 2 },
    { id: 'C', name: '최소 월세 절반 + 이용료 20%', fixed: 0.5, share: 0.2, free: 0 },
    { id: 'D', name: '매출 연동 40%', fixed: 0, share: 0.4, free: 0 }
  ];
  // 표본 최소 기준은 계획서에 수치가 없어 데모에서 정한 값이다.
  var MIN_WEEKDAYS = 8, MIN_WEEKENDS = 4;

  function avg(list) {
    return list.length ? list.reduce(function (s, d) { return s + d.normal; }, 0) / list.length : 0;
  }

  // 첫 주와 휴업일을 빼고, 할인·지인 주문을 제외한 정상 주문만 평균 낸다.
  function summarize(days, plan) {
    var open = days.filter(function (d) { return d.open; });
    var used = open.filter(function (d) { return d.day > 7; });
    var wd = used.filter(function (d) { return !d.weekend; });
    var we = used.filter(function (d) { return d.weekend; });
    var total = plan.weekdays + plan.weekends;
    var raw = open.reduce(function (s, d) { return s + d.normal + d.discount + d.friend; }, 0);
    return {
      weekdayAvg: avg(wd), weekendAvg: avg(we),
      weekdayCount: wd.length, weekendCount: we.length,
      openDays: open.length, planDays: total,
      rawAvg: open.length ? raw / open.length : 0,
      daily: total ? (avg(wd) * plan.weekdays + avg(we) * plan.weekends) / total : 0,
      enough: wd.length >= MIN_WEEKDAYS && we.length >= MIN_WEEKENDS
    };
  }

  // 직접 1년 임차할 때 묶이거나 나가는 돈
  function ownLease(rent, deposit) {
    var broker = (deposit + rent * 100) * 0.009;
    var spend = (rent + BASE.manage) * 12 + BASE.fixtures + broker + BASE.restore;
    return { broker: broker, spend: spend, total: spend + deposit,
      payback: BASE.fixtures / BASE.fixtureMonths + (broker + BASE.restore) / BASE.leaseMonths };
  }

  // 홈 화면 비교. items: [항목, 직접 임차, 30일 테스트]
  function compare(rent, deposit) {
    var B = BASE, broker = ownLease(rent, deposit).broker, month = rent + B.manage;
    var sum = function (items) {
      return { items: items,
        own: items.reduce(function (s, x) { return s + x[1]; }, 0),
        ours: items.reduce(function (s, x) { return s + x[2]; }, 0) };
    };
    return {
      open: sum([['보증금 (돌려받는 돈)', deposit, B.testDeposit], ['집기', B.fixtures, 0],
        ['중개보수 상한', broker, 0], ['첫 달 월세·관리비 / 이용료', month, B.fee]]),
      exit: sum([['1년 치 월세·관리비 / 이용료', month * 12, B.fee], ['집기', B.fixtures, 0],
        ['중개보수 상한', broker, 0], ['원상복구', B.restore, 0]]),
      month: sum([['월세·관리비 / 이용료', month, B.fee]]),
      // 한 달 만에 다음 임차인을 구한 경우의 직접 임차 비용
      exitMin: month + B.fixtures + broker + B.restore
    };
  }

  // 창업자: 30일 테스트와 정식 영업의 한 달 손익
  function evaluate(daily, planDays, a) {
    var unit = a.price * (1 - a.variableRate);
    var margin = daily * planDays * unit;
    var other = a.manage + a.labor + a.utility + a.payback;
    var fixed = a.rent + other;
    var down = margin * (1 - a.drop);
    var perMonth = unit * planDays;
    var testCost = a.fee + a.utility + a.setup;
    var per = function (n) { return perMonth > 0 ? n / perMonth : Infinity; };
    return {
      revenue: daily * planDays * a.price,
      variable: daily * planDays * a.price * a.variableRate,
      margin: margin,
      testCash: margin - testCost,
      test: margin - testCost - a.labor,
      base: margin - fixed,
      down: down - fixed,
      testBreakeven: per(testCost),
      testBreakevenLabor: per(testCost + a.labor),
      breakeven: per(fixed),
      rentCapBase: margin - other,
      rentCapDown: down - other
    };
  }

  function verdict(summary, r) {
    if (!summary.enough) return 'insufficient';
    if (r.base < 0) return 'hold';
    if (r.down < 0) return 'negotiate';
    return 'consider';
  }

  // 운영사: 건물주 계약 방식별 점포 1곳의 월 손익 (본사 고정비 차감 전)
  function operator(contract, o) {
    var turns = 30 / BASE.cycle * o.occupancy;
    var rent = o.rent * contract.fixed * (BASE.leaseMonths - contract.free) / BASE.leaseMonths;
    var own = ownLease(o.rent, o.deposit);
    var costs = rent + BASE.manage + BASE.insurance + own.payback;
    var perTeam = o.fee * (1 - contract.share) - BASE.direct;
    var profit = turns * perTeam - costs;
    return {
      revenue: turns * o.fee,
      landlord: rent + turns * o.fee * contract.share,
      profit: profit,
      breakevenOccupancy: perTeam > 0 ? costs / (30 / BASE.cycle * perTeam) : Infinity,
      stores: profit > 0 ? Math.ceil(BASE.hq / profit) : Infinity,
      maxLoss: (rent + BASE.manage + BASE.insurance) * BASE.leaseMonths + BASE.fixtures + own.broker + BASE.restore
    };
  }

  var api = { BASE: BASE, CONTRACTS: CONTRACTS, MIN_WEEKDAYS: MIN_WEEKDAYS, MIN_WEEKENDS: MIN_WEEKENDS,
    summarize: summarize, ownLease: ownLease, compare: compare, evaluate: evaluate, verdict: verdict, operator: operator };
  if (typeof module !== 'undefined') module.exports = api; else root.DemoCalc = api;
})(this);
