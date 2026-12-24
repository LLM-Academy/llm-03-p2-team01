/* 데모용 가상 데이터. 실제 점포나 실적이 아니다. 금액 단위: 만원 */
(function (root) {
  var STORES = [
    {
      id: 'jeonpo', name: '전포 골목 1층', area: '부산진구 전포동', size: 17, rent: 140, deposit: 2000, factor: 1,
      fixtures: '행거 3, 이동식 진열대 4, 계산대, 전신거울, 조명, 보안 카메라',
      checks: { consent: true, exit: true, tax: true, insurance: true }
    },
    {
      id: 'deokcheon', name: '덕천역 이면 1층', area: '북구 덕천동', size: 12, rent: 80, deposit: 1000, factor: 0.95,
      fixtures: '행거 2, 이동식 진열대 3, 계산대, 조명, 보안 카메라',
      checks: { consent: true, exit: true, tax: true, insurance: true }
    },
    {
      id: 'gwangalli', name: '광안리 이면 1층', area: '수영구 광안동', size: 20, rent: 200, deposit: 3000, factor: 1.2,
      fixtures: '진열 테이블 4, 계산대, 전신거울, 조명',
      checks: { consent: false, exit: true, tax: true, insurance: true }
    }
  ];

  var CHECKS = [
    { id: 'consent', name: '건물주 전대 동의', proof: '반복 전대까지 포함한 서면 동의' },
    { id: 'exit', name: '30일 이용 조건', proof: '종료·퇴거 조항의 변호사 검토' },
    { id: 'tax', name: '사업자등록', proof: '세무서 요구 서류 확인' },
    { id: 'insurance', name: '보험과 사고 책임', proof: '건물주·운영사·창업자별 보장 범위' }
  ];

  var CUSTOMERS = {
    first: { name: '첫 매장을 준비해요', question: '내 상품이 매장에서 팔릴까?' },
    move: { name: '이전이나 2호점을 검토해요', question: '이 동네에서도 팔릴까?' }
  };

  // 1일차는 화요일. [정상, 할인, 지인·초대, 메모]. null이면 휴업.
  var BASE = [
    [9, 8, 7, '개업 할인'], [9, 6, 5, ''], [10, 5, 3, ''], [11, 5, 3, ''],
    [15, 6, 4, ''], [14, 5, 3, ''], [null, 0, 0, '정기 휴무'],
    [8, 2, 1, ''], [9, 1, 1, ''], [10, 1, 0, ''], [12, 2, 0, ''],
    [17, 2, 1, ''], [15, 2, 1, ''], [null, 0, 0, '정기 휴무'],
    [9, 1, 0, ''], [9, 1, 1, ''], [10, 1, 0, ''], [13, 1, 0, ''],
    [19, 3, 1, '골목 행사'], [16, 2, 0, ''], [null, 0, 0, '정기 휴무'],
    [9, 1, 0, ''], [10, 1, 0, ''], [10, 1, 1, ''], [12, 1, 0, ''],
    [17, 2, 0, ''], [15, 2, 0, ''], [null, 0, 0, '정기 휴무'],
    [9, 1, 0, ''], [10, 1, 0, '']
  ];
  var WEEK = ['화', '수', '목', '금', '토', '일', '월'];

  function makeDays(storeFactor, scenarioFactor) {
    var f = storeFactor * scenarioFactor;
    return BASE.map(function (b, i) {
      var dow = WEEK[i % 7];
      return {
        day: i + 1, dow: dow, weekend: dow === '토' || dow === '일',
        open: b[0] !== null,
        normal: b[0] === null ? 0 : Math.round(b[0] * f),
        discount: Math.round(b[1] * f), friend: Math.round(b[2] * f),
        note: b[3]
      };
    });
  }

  var api = { STORES: STORES, CHECKS: CHECKS, CUSTOMERS: CUSTOMERS, makeDays: makeDays };
  if (typeof module !== 'undefined') module.exports = api; else root.DemoData = api;
})(this);
