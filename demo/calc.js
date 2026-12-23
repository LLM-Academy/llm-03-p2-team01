/* 손익 계산. 식은 사업계획서 5쪽과 손익표 '참여자' 시트를 따른다. 금액 단위: 만원 */
(function (root) {
  var FEES = { basic: 49, focus: 79 };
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

  function evaluate(daily, planDays, a) {
    var unit = a.price * (1 - a.variableRate);
    var margin = daily * planDays * unit;
    var fixed = a.rent + a.labor + a.payback;
    var down = margin * (1 - a.drop);
    var perMonth = unit * planDays;
    return {
      revenue: daily * planDays * a.price,
      variable: daily * planDays * a.price * a.variableRate,
      margin: margin,
      test: margin - a.spaceFee - a.labor - a.setup - a.fee,
      base: margin - fixed,
      down: down - fixed,
      breakeven: perMonth > 0 ? fixed / perMonth : Infinity,
      safeDaily: perMonth > 0 && a.drop < 1 ? fixed / perMonth / (1 - a.drop) : Infinity,
      rentCapBase: margin - a.labor - a.payback,
      rentCapDown: down - a.labor - a.payback
    };
  }

  function verdict(summary, r) {
    if (!summary.enough) return 'insufficient';
    if (r.base < 0) return 'hold';
    if (r.down < 0) return 'negotiate';
    return 'consider';
  }

  var api = { FEES: FEES, MIN_WEEKDAYS: MIN_WEEKDAYS, MIN_WEEKENDS: MIN_WEEKENDS,
    summarize: summarize, evaluate: evaluate, verdict: verdict };
  if (typeof module !== 'undefined') module.exports = api; else root.DemoCalc = api;
})(this);
