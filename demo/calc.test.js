const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./calc.js');
const D = require('./data.js');

const plan = { weekdays: 16, weekends: 8 };
const A = { price: 0.6, variableRate: 0.35, spaceFee: 200, rent: 200, labor: 300,
  setup: 60, payback: 60, fee: 49, drop: 0.1 };
const near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const run = (id, scenario) => {
  const s = D.STORES.find(x => x.id === id);
  const sum = C.summarize(D.makeDays(s.factor, scenario), plan);
  const r = C.evaluate(sum.daily, 24, { ...A, spaceFee: s.spaceFee, rent: s.rent, labor: s.labor, payback: s.payback });
  return { sum, r, v: C.verdict(sum, r) };
};

test('사업계획서 5쪽 수치와 일치', () => {
  const r = C.evaluate(65, 24, A);
  near(r.revenue, 936); near(r.variable, 327.6); near(r.test, -0.6);
  near(r.base, 48.4); near(r.down, -12.4); near(r.breakeven, 59.83, 0.01);
  near(r.rentCapDown, 187.56, 0.01); near(r.rentCapBase, 248.4);
  near(C.evaluate(65, 24, { ...A, fee: 79 }).test, -30.6);
});
test('전포 기본 표본은 하루 65건, 영업 24일', () => {
  const { sum, v } = run('jeonpo', 1);
  near(sum.daily, 65, 0.001); assert.equal(sum.openDays, 24); assert.equal(v, 'negotiate');
});
test('시나리오별 판정', () => {
  assert.equal(run('jeonpo', 1.15).v, 'consider');
  assert.equal(run('jeonpo', 0.8).v, 'hold');
  assert.equal(run('deokcheon', 1).v, 'consider');
});
test('첫 주와 할인·지인 주문은 평균에 영향이 없다', () => {
  const days = D.makeDays(1, 1);
  days[0].normal = 999; days[10].discount = 999; days[10].friend = 999;
  near(C.summarize(days, plan).daily, 65, 0.001);
});
test('표본이 부족하면 판단을 유보한다', () => {
  const days = D.makeDays(1, 1);
  days.forEach(d => { if (d.weekend) d.open = false; });
  const s = C.summarize(days, plan);
  assert.equal(C.verdict(s, C.evaluate(s.daily, 24, A)), 'insufficient');
});
