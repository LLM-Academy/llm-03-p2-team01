(function () {
  var D = window.DemoData, C = window.DemoCalc;
  var PLAN = { weekdays: 18, weekends: 8 };
  var state = { step: 1, store: null, scenario: 1, days: [], a: null, customer: 'first', compare: 'open',
    op: { occupancy: C.BASE.occupancy * 100, fee: C.BASE.fee, rent: 140 } };
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.from(document.querySelectorAll(s)); };

  function num(n, digits) {
    if (!isFinite(n)) return '계산 불가';
    var d = digits === undefined ? 1 : digits;
    var v = Number(n.toFixed(d));
    return (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('ko-KR', { maximumFractionDigits: d });
  }
  function stat(label, value) { return '<div><span>' + label + '</span><b>' + value + '</b></div>'; }
  function ready(s) { return D.CHECKS.every(function (c) { return s.checks[c.id]; }); }

  function go(step) {
    if ((step === 2 || step === 3) && !state.store) return;
    state.step = step;
    document.body.dataset.step = step;
    [1, 2, 3, 4].forEach(function (n) { $('#step' + n).hidden = n !== step; });
    render();
    window.scrollTo(0, 0);
    $('#step' + step + ' h1').focus({ preventScroll: true });
  }

  function pick(id) {
    var s = D.STORES.find(function (x) { return x.id === id; });
    if (!s || !ready(s)) return;
    state.store = s;
    state.scenario = 1;
    state.days = D.makeDays(s.factor, 1);
    state.a = { rent: s.rent, priceWon: 25000, variablePct: 45, labor: 200, dropPct: 10, current: 15 };
    Object.keys(state.a).forEach(function (k) { $('#assumptions').elements[k].value = state.a[k]; });
    drawRows();
    go(2);
  }

  function drawStores() {
    $('#stores').innerHTML = D.STORES.map(function (s) {
      var ok = ready(s);
      return '<article class="store"><div><h2>' + s.name + '</h2><p>' + s.area + ' · ' + s.size + '평</p></div>' +
        '<dl class="price"><dt>30일 이용료</dt><dd>' + C.BASE.fee + '만원</dd></dl>' +
        '<dl><dt>이용 보증금 (반환)</dt><dd>' + C.BASE.testDeposit + '만원</dd><dt>직접 임차 시 월세</dt><dd>' + s.rent +
        '만원</dd><dt>직접 임차 시 오픈 비용</dt><dd>' + num(C.compare(s.rent, s.deposit).open.own, 0) +
        '만원</dd></dl><p>제공 집기: ' + s.fixtures + '</p><ul class="checks">' +
        D.CHECKS.map(function (c) {
          return s.checks[c.id] ? '<li>✓ ' + c.name + ' 확인</li>'
            : '<li class="no">! ' + c.name + ' 미결: ' + c.proof + '</li>';
        }).join('') + '</ul><button class="primary" data-store="' + s.id + '"' + (ok ? '' : ' disabled') + '>' +
        (ok ? '이 점포에서 30일 열기' : '예약 불가') + '</button></article>';
    }).join('');
  }

  function drawRows() {
    $('#dayRows').innerHTML = state.days.map(function (d, i) {
      var cell = function (k, label) {
        return '<td><input type="number" min="0" data-i="' + i + '" data-k="' + k + '" value="' + d[k] +
          '" aria-label="' + d.day + '일차 ' + label + '"' + (d.open ? '' : ' disabled') + '></td>';
      };
      return '<tr><th scope="row">' + d.day + '일 (' + d.dow + ')</th><td><input type="checkbox" data-i="' + i +
        '" data-k="open" aria-label="' + d.day + '일차 영업"' + (d.open ? ' checked' : '') + '></td>' +
        cell('normal', '정상 주문') + cell('discount', '할인 주문') + cell('friend', '지인·초대 주문') +
        '<td>' + (d.note || (d.day <= 7 ? '첫 주 제외' : '')) + '</td></tr>';
    }).join('');
  }

  function describe(d) {
    if (!d.open) return d.day + '일 (' + d.dow + ') 휴업' + (d.note ? ' · ' + d.note : '');
    return d.day + '일 (' + d.dow + ') 정상 ' + d.normal + ', 할인 ' + d.discount + ', 지인·초대 ' + d.friend +
      (d.note ? ' · ' + d.note : '') + (d.day <= 7 ? ' · 첫 주라 판단에서 제외' : '');
  }

  function drawRecord(sum) {
    $('#recordLead').textContent = state.store.name + '에서 ' + sum.openDays +
      '일 영업한 가상 기록입니다. 개업 효과를 걷어내고 평소 판매량을 구합니다.';
    $$('[data-scenario]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.scenario) === state.scenario));
    });
    $('#recordStats').innerHTML = stat('모든 주문의 하루 평균', num(sum.rawAvg) + '건') +
      stat('정상 주문의 하루 평균', num(sum.daily) + '건') +
      stat('평일 / 주말 평균', num(sum.weekdayAvg) + ' / ' + num(sum.weekendAvg) + '건');
    var max = Math.max.apply(null, state.days.map(function (d) {
      return d.open ? d.normal + d.discount + d.friend : 0; }).concat(1));
    $('#chart').innerHTML = state.days.map(function (d, i) {
      var used = d.day > 7 ? d.normal : 0;
      var out = d.discount + d.friend + (d.day <= 7 ? d.normal : 0);
      var bar = function (cls, v) { return v ? '<i class="' + cls + '" style="height:' + (v / max * 172) + 'px"></i>' : ''; };
      return '<button type="button" class="bar' + (d.weekend ? ' we' : '') + '" data-bar="' + i + '" aria-label="' + describe(d) +
        '"><span class="stack">' + (d.open ? bar('out', out) + bar('used', used) : '<span class="closed">휴</span>') +
        '</span><small>' + d.day + '</small></button>';
    }).join('');
  }

  var VERDICTS = {
    consider: ['✓ 계약 검토 가능', function (r, a) {
      return '판매가 ' + a.dropPct + '% 줄어도 월 ' + num(r.down) + '만원이 남습니다. 빠진 비용을 확인한 뒤 정식 임차를 검토하세요.'; }],
    negotiate: ['△ 월세 인하 협상 후 재검토', function (r, a) {
      return '지금 판매량은 정식 월세를 감당하지만, ' + a.dropPct + '% 줄면 월 ' + num(-r.down) + '만원이 부족합니다. ' +
        (r.rentCapDown > 0 ? '월세를 ' + num(Math.floor(r.rentCapDown), 0) + '만원 이하로 협상해 보세요.' : '월세를 낮춰도 부족분을 메울 수 없습니다.'); }],
    hold: ['✕ 계약 보류', function (r) {
      return '지금 판매량으로는 정식 영업에서 월 ' + num(-r.base) + '만원이 부족합니다. 큰 투자를 하기 전에 멈출 수 있습니다. ' +
        (isFinite(r.breakeven) ? '하루 ' + num(r.breakeven) + '건을 팔아야 손익이 0이 됩니다.' : '팔아도 남는 금액이 없어 손익분기점을 구할 수 없습니다.'); }],
    insufficient: ['? 판단 유보', function () {
      return '첫 주를 뺀 표본이 부족합니다. 이 데모는 평일 ' + C.MIN_WEEKDAYS + '일, 주말 ' + C.MIN_WEEKENDS + '일 이상을 기준으로 봅니다.'; }]
  };

  function drawReport(sum) {
    var a = state.a, s = state.store, B = C.BASE, drop = a.dropPct / 100;
    var payback = C.ownLease(a.rent, s.deposit).payback;
    var r = C.evaluate(sum.daily, sum.planDays, { price: a.priceWon / 10000, variableRate: a.variablePct / 100,
      fee: B.fee, utility: B.utility, setup: B.setup, manage: B.manage, rent: a.rent, labor: a.labor, payback: payback, drop: drop });
    var v = C.verdict(sum, r), cap = function (n) { return n > 0 ? num(n) + '만원' : '감당 불가'; };
    $('#reportLead').textContent = s.name + ' · 정상 주문 하루 ' + num(sum.daily) + '건 · 월 ' + sum.planDays +
      '일 영업 (평일 ' + PLAN.weekdays + '일, 주말 ' + PLAN.weekends + '일)';
    $('#verdict').className = 'verdict ' + v;
    $('#verdict').innerHTML = '<b>' + VERDICTS[v][0] + '</b><p>' + VERDICTS[v][1](r, a) + '</p>';
    $('#currentField').hidden = state.customer !== 'move';
    $('#reportStats').innerHTML = (state.customer === 'move' ? stat('기존 매장 대비 판매량', a.current > 0 ? num(sum.daily / a.current * 100, 0) + '%' : '계산 불가') : '') +
      stat('정식 영업 손익분기', num(r.breakeven) + (isFinite(r.breakeven) ? '건/일' : '')) +
      stat('월세 상한 · 현재 판매량', cap(r.rentCapBase)) +
      stat('월세 상한 · 판매 ' + a.dropPct + '% 감소', cap(r.rentCapDown));
    $('#downHead').textContent = '판매 ' + a.dropPct + '% 감소';
    var k = 1 - drop;
    $('#pnlRows').innerHTML = [
      ['매출', r.revenue, r.revenue, r.revenue * k],
      ['변동비', -r.variable, -r.variable, -r.variable * k],
      ['이용료 또는 월세·관리비', -B.fee, -a.rent - B.manage, -a.rent - B.manage],
      ['공과금', -B.utility, -B.utility, -B.utility],
      ['이동·진열비 또는 투자 회수', -B.setup, -payback, -payback],
      ['본인 노동비 빼기 전', r.testCash, r.base + a.labor, r.down + a.labor],
      ['본인 노동비', -a.labor, -a.labor, -a.labor],
      ['남는 금액', r.test, r.base, r.down]
    ].map(function (row) {
      return '<tr><th scope="row">' + row[0] + '</th>' + row.slice(1).map(function (n) { return '<td>' + num(n) + '</td>'; }).join('') + '</tr>';
    }).join('');
  }

  function dots(n, cls) {
    var out = '';
    for (var i = 0; i < Math.round(n / 20); i++) out += '<i class="' + cls + '"></i>';
    return out;
  }

  function drawCompare() {
    var s = D.STORES[0], all = C.compare(s.rent, s.deposit), k = state.compare, r = all[k], diff = r.own - r.ours;
    var man = function (n) { return num(n, 0) + '만원'; };
    var text = {
      open: ['문을 열기까지 필요한 돈', '덜 들이고 시작', '이 중 ' + C.BASE.testDeposit + '만원은 돌려받아요', '이 중 ' + num(s.deposit) + '만원은 돌려받아요',
        '보증금을 빼도 직접 임차는 ' + man(r.own - s.deposit) + ', 30일 테스트는 ' + man(C.BASE.fee) + '입니다.'],
      exit: ['안 맞아서 접을 때 돌려받지 못하는 돈', '덜 잃어요', '이용료로 끝나요', '1년 약정을 다 부담할 때',
        '직접 임차는 가장 많이 부담하는 경우입니다. 한 달 만에 다음 임차인을 구하면 약 ' + man(all.exitMin) + '까지 줄어듭니다. 집기를 되판 돈은 넣지 않았습니다.'],
      month: ['한 달만 놓고 보면', '더 내요', '집기 포함, 30일 뒤 종료', '집기 별도, 1년 약정',
        '한 달 비용은 30일 테스트가 더 비쌉니다. 이 차액으로 큰 보증금, 집기 구매, 1년 약정을 미룹니다. 오래 운영할 자리가 정해졌다면 직접 임차가 유리합니다.']
    }[k];
    $$('[data-compare]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.compare === k)); });
    $('#cmpLabel').textContent = text[0];
    $('#cmpDiff').textContent = man(Math.abs(diff));
    $('#cmpDiffNote').textContent = text[1];
    $('#cmpOurs').textContent = man(r.ours); $('#cmpOursNote').textContent = text[2];
    $('#cmpOwn').textContent = man(r.own); $('#cmpOwnNote').textContent = text[3];
    $('#cmpNote').textContent = s.area + ' ' + s.size + '평 기준. ' + text[4];
    $('#cmpDots').setAttribute('aria-label', '30일 먼저 열기 ' + man(r.ours) + ', 직접 임차 ' + man(r.own));
    $('#cmpDots').innerHTML = '<div><span>30일 먼저<b>' + man(r.ours) + '</b></span><div class="field">' + dots(r.ours, 'on') + '</div></div>' +
      '<div><span>직접 임차<b>' + man(r.own) + '</b></span><div class="field">' + dots(r.own, '') + '</div></div>';
    $('#cmpRows').innerHTML = r.items.concat([['합계', r.own, r.ours]]).map(function (x) {
      return '<tr><th scope="row">' + x[0] + '</th><td>' + num(x[1], 0) + '</td><td>' + num(x[2], 0) + '</td></tr>';
    }).join('');
  }

  function drawOperator() {
    var o = { occupancy: state.op.occupancy / 100, fee: state.op.fee, rent: state.op.rent, deposit: 2000 };
    var rows = C.CONTRACTS.map(function (c) { return { c: c, r: C.operator(c, o) }; });
    var best = rows.reduce(function (x, y) { return y.r.profit > x.r.profit ? y : x; });
    var pct = function (n) { return n <= 1 ? num(n * 100, 0) + '%' : '달성 불가'; };
    $('#occOut').textContent = state.op.occupancy + '%';
    var win = best.r.profit > 0;
    $('#opVerdict').className = 'verdict ' + (win ? '' : 'hold');
    $('#opVerdict').innerHTML = '<b>' + (win ? best.c.name + ': 점포당 월 ' + num(best.r.profit) + '만원' : '모든 계약 방식이 적자') + '</b><p>' +
      '정액 월세로 임차하면 점포당 월 ' + num(rows[0].r.profit) + '만원입니다. ' +
      (win ? '본사 고정비까지 회수하려면 ' + best.c.name + ' 계약으로 점포 ' + num(best.r.stores, 0) + '곳이 필요합니다.' : '가동률이나 이용료를 높이지 않으면 점포를 열지 않습니다.') + '</p>';
    $('#opRows').innerHTML = rows.map(function (x) {
      return '<tr' + (win && x === best ? ' class="best"' : '') + '><th scope="row">' + x.c.name + '</th><td>' + num(x.r.landlord) + '</td><td' +
        (x.r.profit < 0 ? ' class="neg"' : '') + '>' + num(x.r.profit) + '</td><td>' + pct(x.r.breakevenOccupancy) + '</td><td>' +
        (isFinite(x.r.stores) ? num(x.r.stores, 0) + '곳' : '불가') + '</td><td>' + num(x.r.maxLoss, 0) + '</td></tr>';
    }).join('');
  }

  function render() {
    $$('[data-step]').forEach(function (b) {
      var n = Number(b.dataset.step);
      b.disabled = (n === 2 || n === 3) && !state.store;
      if (n === state.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    $$('[data-customer]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.customer === state.customer));
    });
    $('#question').textContent = D.CUSTOMERS[state.customer].question;
    drawCompare();
    drawOperator();
    if (!state.store) return;
    var sum = C.summarize(state.days, PLAN);
    drawRecord(sum);
    drawReport(sum);
  }

  function showTip(e) {
    var b = e.target.closest('[data-bar]');
    if (b) $('#tip').textContent = describe(state.days[Number(b.dataset.bar)]);
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.step) go(Number(b.dataset.step));
    else if (b.dataset.go) go(Number(b.dataset.go));
    else if (b.dataset.compare) { state.compare = b.dataset.compare; render(); }
    else if (b.id === 'toStores') {
      $('#question').focus({ preventScroll: true });
      $('#pickArea').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    } else if (b.dataset.customer) { state.customer = b.dataset.customer; render(); }
    else if (b.dataset.store) pick(b.dataset.store);
    else if (b.dataset.scenario) {
      state.scenario = Number(b.dataset.scenario);
      state.days = D.makeDays(state.store.factor, state.scenario);
      drawRows(); render();
    } else if (b.id === 'print') window.print();
  });
  ['mouseover', 'focusin', 'click'].forEach(function (t) { $('#chart').addEventListener(t, showTip); });

  $('#dayRows').addEventListener('change', function (e) {
    var i = Number(e.target.dataset.i), k = e.target.dataset.k;
    if (k === 'open') { state.days[i].open = e.target.checked; drawRows(); }
    else {
      state.days[i][k] = Math.max(0, Math.round(Number(e.target.value) || 0));
      e.target.value = state.days[i][k];
    }
    state.scenario = null;
    render();
    if (k === 'open') $('#dayRows [data-i="' + i + '"][data-k="open"]').focus();
  });

  $('#assumptions').addEventListener('input', function (e) {
    var el = e.target;
    var v = Math.max(0, Number(el.value) || 0);
    state.a[el.name] = el.max ? Math.min(Number(el.max), v) : v;
    render();
  });
  $('#assumptions').addEventListener('change', function (e) { e.target.value = state.a[e.target.name]; });
  $('#assumptions').addEventListener('submit', function (e) { e.preventDefault(); });

  Object.keys(state.op).forEach(function (k) { $('#operator').elements[k].value = state.op[k]; });
  $('#operator').addEventListener('input', function (e) {
    state.op[e.target.name] = Math.max(0, Number(e.target.value) || 0);
    render();
  });
  $('#operator').addEventListener('change', function (e) { e.target.value = state.op[e.target.name]; });
  $('#operator').addEventListener('submit', function (e) { e.preventDefault(); });

  drawStores();
  render();
})();
