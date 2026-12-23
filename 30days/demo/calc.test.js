const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./calc.js');
const D = require('./data.js');

const plan = { weekdays: 18, weekends: 8 };
const near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const args = s => ({ price: 2.5, variableRate: 0.45, fee: 330, utility: 20, setup: 30, manage: 10, labor: 200,
  rent: s.rent, payback: C.ownLease(s.rent, s.deposit).payback, drop: 0.1 });
const jeonpo = D.STORES[0];
const run = (id, scenario) => {
  const s = D.STORES.find(x => x.id === id);
  const sum = C.summarize(D.makeDays(s.factor, scenario), plan);
  const r = C.evaluate(sum.daily, 26, args(s));
  return { sum, r, v: C.verdict(sum, r) };
};

test("손익표 v3 '점포손익' 시트와 일치", () => {
  const o = { occupancy: 0.8, fee: 330, rent: 140, deposit: 2000 };
  // [건물주 수령, 점포 손익, 손익 0 가동률, 필요 점포, 최대 손실]
  const want = { A: [140, -3.048, 0.812, Infinity, 2664], B: [116.667, 20.286, 0.72, 15, 2384],
    C: [115.257, 21.695, 0.689, 14, 1824], D: [90.514, 46.438, 0.468, 7, 984] };
  C.CONTRACTS.forEach(c => {
    const r = C.operator(c, o), w = want[c.id];
    near(r.revenue, 226.286, 0.001); near(r.landlord, w[0], 0.001); near(r.profit, w[1], 0.001);
    near(r.breakevenOccupancy, w[2], 0.001); assert.equal(r.stores, w[3]); near(r.maxLoss, w[4], 0.001);
  });
  near(C.operator(C.CONTRACTS[3], { ...o, occupancy: 0.6 }).profit, 18.495, 0.001);
});
test("손익표 v3 '창업자' 시트와 일치", () => {
  const own = C.ownLease(140, 2000);
  near(own.broker, 144); near(own.spend, 2544); near(own.total, 4544); near(own.payback, 45.333, 0.001);
  const r = C.evaluate(12, 26, args(jeonpo));
  near(r.testBreakeven, 10.629, 0.001); near(r.testBreakevenLabor, 16.224, 0.001);
});
test('전포 기본 표본은 하루 12건, 영업 26일', () => {
  const { sum, r, v } = run('jeonpo', 1);
  near(sum.daily, 12, 0.001); assert.equal(sum.openDays, 26); assert.equal(v, 'negotiate');
  near(r.testCash, 49); near(r.test, -151); near(r.base, 13.67, 0.01); near(r.down, -29.23, 0.01);
  near(r.rentCapDown, 110.77, 0.01);
});
test('시나리오별 판정', () => {
  assert.equal(run('jeonpo', 1.15).v, 'consider');
  assert.equal(run('jeonpo', 0.8).v, 'hold');
  assert.equal(run('deokcheon', 1).v, 'consider');
});
test('첫 주와 할인·지인 주문은 평균에 영향이 없다', () => {
  const days = D.makeDays(1, 1);
  days[0].normal = 999; days[10].discount = 999; days[10].friend = 999;
  near(C.summarize(days, plan).daily, 12, 0.001);
});
test('표본이 부족하면 판단을 유보한다', () => {
  const days = D.makeDays(1, 1);
  days.forEach(d => { if (d.weekend) d.open = false; });
  const s = C.summarize(days, plan);
  assert.equal(C.verdict(s, C.evaluate(s.daily, 26, args(jeonpo))), 'insufficient');
});
test('홈 화면 비용 비교', () => {
  const c = C.compare(140, 2000);
  near(c.open.own, 2694); near(c.open.ours, 430);
  near(c.exit.own, C.ownLease(140, 2000).spend); near(c.exit.ours, 330);
  near(c.month.own, 150); near(c.month.ours, 330); near(c.exitMin, 894);
});
