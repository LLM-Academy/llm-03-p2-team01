/* 데모용 가상 데이터. 실제 점포나 실적이 아니다. 금액 단위: 만원 */
(function (root) {
  var STORES = [
    {
      id: 'jeonpo', name: '전포 골목 카페', area: '부산진구 전포동', size: 15,
      spaceFee: 200, rent: 200, deposit: 2000, labor: 300, payback: 60, factor: 1,
      equipment: '에스프레소 머신, 그라인더, 제빙기, 냉난방기',
      checks: { term: true, broker: true, food: true, asset: true }
    },
    {
      id: 'deokcheon', name: '덕천역 이면 카페', area: '북구 덕천동', size: 12,
      spaceFee: 110, rent: 110, deposit: 1000, labor: 280, payback: 60, factor: 0.85,
      equipment: '에스프레소 머신, 쇼케이스, 냉난방기',
      checks: { term: true, broker: true, food: true, asset: true }
    },
    {
      id: 'gwangalli', name: '광안리 2층 카페', area: '수영구 광안동', size: 20,
      spaceFee: 300, rent: 300, deposit: 3000, labor: 350, payback: 80, factor: 1.2,
      equipment: '에스프레소 머신, 오븐, 제빙기',
      checks: { term: true, broker: true, food: false, asset: true }
    }
  ];

  var CHECKS = [
    { id: 'term', name: '기간과 반환', proof: '반환·갱신 조항 검토 의견' },
    { id: 'broker', name: '중개 행위', proof: '등록 중개사의 중개 계약' },
    { id: 'food', name: '식품 영업', proof: '실제 영업자 신고와 시설 요건' },
    { id: 'asset', name: '재산·사고', proof: '사용승낙서, 보험, 장비 대장' }
  ];

  // 1일차는 화요일. [정상, 할인, 지인·초대, 메모]. null이면 휴업.
  var BASE = [
    [48, 35, 28, '개업 할인'], [46, 30, 20, ''], [50, 28, 14, ''], [53, 25, 10, ''],
    [68, 30, 12, ''], [70, 26, 10, ''], [null, 0, 0, '정기 휴무'],
    [56, 8, 3, ''], [58, 6, 2, ''], [61, 5, 2, ''], [65, 7, 1, ''],
    [76, 9, 3, ''], [72, 8, 2, ''], [null, 0, 0, '정기 휴무'],
    [null, 0, 0, '제빙기 고장 휴업'], [55, 6, 1, ''], [59, 5, 1, ''], [64, 6, 0, ''],
    [84, 10, 2, '골목 행사'], [73, 7, 1, ''], [null, 0, 0, '정기 휴무'],
    [57, 5, 1, ''], [58, 4, 0, ''], [60, 5, 1, ''], [66, 6, 0, ''],
    [75, 8, 1, ''], [70, 7, 1, ''], [null, 0, 0, '정기 휴무'],
    [61, 5, 0, ''], [null, 0, 0, '재고·장비 확인']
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

  var api = { STORES: STORES, CHECKS: CHECKS, makeDays: makeDays };
  if (typeof module !== 'undefined') module.exports = api; else root.DemoData = api;
})(this);
