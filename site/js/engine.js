/* 역림만세력 계산 엔진 (브라우저 전용, 서버 전송 없음)
 * 절기·음양력·사주·대운: manseryeok v2.0.0 (MIT) — KASI 정본 데이터 기반
 * 십신·지장간·12운성·신살·세운·월운·오행 분포: 자체 구현
 */
(function (global) {
  'use strict';

  var M = global.Manseryeok;
  if (!M) throw new Error('manseryeok bundle 미로드');

  var GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var GAN_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var JI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var JI_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var GAN_ELEM = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
  var JI_ELEM = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  var ELEMS = ['목', '화', '토', '금', '수'];
  var WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
  var MOD = 12;
  var MS_MIN = 60000;

  var HIDDEN = {
    '子': ['癸'],
    '丑': ['癸', '辛', '己'],
    '寅': ['戊', '丙', '甲'],
    '卯': ['乙'],
    '辰': ['乙', '癸', '戊'],
    '巳': ['戊', '庚', '丙'],
    '午': ['丙', '己', '丁'],
    '未': ['丁', '乙', '己'],
    '申': ['戊', '壬', '庚'],
    '酉': ['辛'],
    '戌': ['辛', '丁', '戊'],
    '亥': ['戊', '甲', '壬']
  };
  var HIDDEN_LABEL = { 0: '정기', 1: '중기', 2: '여기' }; // index counted from the END of HIDDEN

  var UNSEONG = ['장생', '목욕', '관대', '임관', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
  var UNSEONG_HANJA = ['長生', '沐浴', '冠帶', '臨官', '帝旺', '衰', '病', '死', '墓', '絶', '胎', '養'];
  /* 천간별 장생 지지 인덱스와 진행 방향 */
  var UNSEONG_START = {
    '甲': [11, 1], '乙': [6, -1], '丙': [2, 1], '丁': [9, -1], '戊': [2, 1],
    '己': [9, -1], '庚': [5, 1], '辛': [0, -1], '壬': [8, 1], '癸': [3, -1]
  };

  /* 출생 지역 (동경 경도). offsetMin = (경도 − 135) × 4 */
  var REGIONS = [
    { id: 'none', name: '보정 없음 (표준시 그대로)', lon: null },
    { id: 'seoul', name: '서울', lon: 126.978 },
    { id: 'incheon', name: '인천', lon: 126.705 },
    { id: 'suwon', name: '수원', lon: 127.01 },
    { id: 'chuncheon', name: '춘천', lon: 127.73 },
    { id: 'gangneung', name: '강릉', lon: 128.88 },
    { id: 'daejeon', name: '대전', lon: 127.38 },
    { id: 'cheongju', name: '청주', lon: 127.49 },
    { id: 'jeonju', name: '전주', lon: 127.15 },
    { id: 'gwangju', name: '광주', lon: 126.85 },
    { id: 'mokpo', name: '목포', lon: 126.39 },
    { id: 'daegu', name: '대구', lon: 128.60 },
    { id: 'pohang', name: '포항', lon: 129.37 },
    { id: 'ulsan', name: '울산', lon: 129.31 },
    { id: 'busan', name: '부산', lon: 129.075 },
    { id: 'changwon', name: '창원', lon: 128.68 },
    { id: 'jeju', name: '제주', lon: 126.53 },
    { id: 'pyongyang', name: '평양', lon: 125.75 },
    { id: 'std1275', name: '표준 경도 127.5°', lon: 127.5 }
  ];

  var DAY_BOUNDARY = {
    tong: 'jasi',      // 통자시: 23:00부터 다음날 일주·시주
    ya: 'splitJasi',   // 야자시: 23:00~24:00은 당일 일주, 시주 천간은 다음날 기준
    jo: 'midnight'     // 조자시: 자정(00:00) 기준
  };
  var DAY_BOUNDARY_LABEL = {
    tong: '통자시 (23:00부터 다음날)',
    ya: '야자시 (23:00~24:00 당일 일주 · 시주 천간은 다음날)',
    jo: '조자시 (자정 00:00 기준)'
  };

  /* 한국 표준시 변천 (IANA tzdb Asia/Seoul) */
  var STD_EPOCHS = [
    { y: 1908, mo: 4, d: 1, off: 510 },   // +8:30 (동경 127.5°)
    { y: 1912, mo: 1, d: 1, off: 540 },   // +9:00 (동경 135°)
    { y: 1954, mo: 3, d: 21, off: 510 },  // +8:30
    { y: 1961, mo: 8, d: 10, off: 540 }   // +9:00
  ];
  var DST_INTERVALS = [
    [1948, 6, 1, 0, 1948, 9, 13, 0], [1949, 4, 3, 0, 1949, 9, 11, 0],
    [1950, 4, 1, 0, 1950, 9, 10, 0], [1951, 5, 6, 0, 1951, 9, 9, 0],
    [1955, 5, 5, 0, 1955, 9, 9, 0], [1956, 5, 20, 0, 1956, 9, 30, 0],
    [1957, 5, 5, 0, 1957, 9, 22, 0], [1958, 5, 4, 0, 1958, 9, 21, 0],
    [1959, 5, 3, 0, 1959, 9, 20, 0], [1960, 5, 1, 0, 1960, 9, 18, 0],
    [1987, 5, 10, 2, 1987, 10, 11, 3], [1988, 5, 8, 2, 1988, 10, 9, 3]
  ];

  function dateKey(y, mo, d, h) {
    return ((y * 12 + (mo - 1)) * 31 + (d - 1)) * 24 + h;
  }
  function standardOffsetMin(y, mo, d) {
    var k = dateKey(y, mo, d, 0), off = 540;
    for (var i = 0; i < STD_EPOCHS.length; i++) {
      var e = STD_EPOCHS[i];
      if (k >= dateKey(e.y, e.mo, e.d, 0)) off = e.off; else break;
    }
    return off;
  }
  function isDstAt(y, mo, d, h) {
    var k = dateKey(y, mo, d, h);
    for (var i = 0; i < DST_INTERVALS.length; i++) {
      var iv = DST_INTERVALS[i];
      if (k >= dateKey(iv[0], iv[1], iv[2], iv[3]) && k < dateKey(iv[4], iv[5], iv[6], iv[7])) return true;
    }
    return false;
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function kstParts(ms) {
    var d = new Date(ms + 9 * 3600000);
    return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), wd: d.getUTCDay() };
  }
  function kstDateText(ms) { var p = kstParts(ms); return p.y + '.' + pad2(p.mo) + '.' + pad2(p.d) + ' ' + pad2(p.h) + ':' + pad2(p.mi); }
  function kstShort(ms) { var p = kstParts(ms); return (p.mo) + '/' + p.d; }

  function stemIdx(ko) { return M.HEAVENLY_STEMS.indexOf(ko); }
  function branchIdx(ko) { return M.EARTHLY_BRANCHES.indexOf(ko); }
  function tenGod(dayStemKo, targetStemKo) { return M.getTenGod(dayStemKo, targetStemKo); }
  function branchTenGod(dayStemKo, branchKo) { return M.getBranchTenGod(dayStemKo, branchKo); }

  function makePillar(koStem, koBranch) {
    var si = stemIdx(koStem), bi = branchIdx(koBranch);
    return { si: si, bi: bi, stemH: GAN[si], branchH: JI[bi], stemKo: GAN_KO[si], branchKo: JI_KO[bi], elemStem: GAN_ELEM[si], elemBranch: JI_ELEM[bi] };
  }

  function unseongOf(stemH, branchH) {
    var st = UNSEONG_START[stemH];
    var bi = JI.indexOf(branchH);
    var k = ((bi - st[0]) * st[1] % 12 + 12) % 12;
    return { ko: UNSEONG[k], hanja: UNSEONG_HANJA[k], idx: k };
  }

  /* ───────── 신살 ───────── */
  var CHEONEUL = { '甲': ['丑', '未'], '戊': ['丑', '未'], '庚': ['丑', '未'], '乙': ['子', '申'], '己': ['子', '申'], '丙': ['亥', '酉'], '丁': ['亥', '酉'], '壬': ['卯', '巳'], '癸': ['卯', '巳'], '辛': ['午', '寅'] };
  var TAEGEUK = { '甲': ['子', '午'], '乙': ['子', '午'], '丙': ['卯', '酉'], '丁': ['卯', '酉'], '戊': ['辰', '戌', '丑', '未'], '己': ['辰', '戌', '丑', '未'], '庚': ['寅', '亥'], '辛': ['寅', '亥'], '壬': ['巳', '申'], '癸': ['巳', '申'] };
  var MUNCHANG = { '甲': '巳', '乙': '午', '丙': '申', '丁': '酉', '戊': '申', '己': '酉', '庚': '亥', '辛': '子', '壬': '寅', '癸': '卯' };
  var CHEONDEOK = { '寅': '丁', '卯': '申', '辰': '壬', '巳': '辛', '午': '亥', '未': '甲', '申': '癸', '酉': '寅', '戌': '丙', '亥': '乙', '子': '巳', '丑': '庚' };
  var WOLDEUK = { '寅': '丙', '午': '丙', '戌': '丙', '申': '壬', '子': '壬', '辰': '壬', '亥': '甲', '卯': '甲', '未': '甲', '巳': '庚', '酉': '庚', '丑': '庚' };
  var AMROK = { '甲': '亥', '乙': '戌', '丙': '申', '丁': '未', '戊': '申', '己': '未', '庚': '巳', '辛': '辰', '壬': '寅', '癸': '丑' };
  var GEUMYEO = { '甲': '辰', '乙': '巳', '丙': '未', '丁': '申', '戊': '未', '己': '申', '庚': '戌', '辛': '亥', '壬': '丑', '癸': '寅' };
  var YANGIN = { '甲': '卯', '乙': '寅', '丙': '午', '丁': '巳', '戊': '午', '己': '巳', '庚': '酉', '辛': '申', '壬': '子', '癸': '亥' };
  var HONGYEOM = { '甲': '午', '乙': '午', '丙': '寅', '丁': '未', '戊': '辰', '己': '辰', '庚': '戌', '辛': '酉', '壬': '子', '癸': '申' };
  var SAMHAP = [
    { members: ['申', '子', '辰'], start: '申' },
    { members: ['寅', '午', '戌'], start: '寅' },
    { members: ['巳', '酉', '丑'], start: '巳' },
    { members: ['亥', '卯', '未'], start: '亥' }
  ];
  var SHINSAL_ORDER = ['천을귀인', '태극귀인', '문창귀인', '천덕귀인', '월덕귀인', '금여', '암록', '양인', '홍염', '역마', '도화', '화개', '장성살', '반안살', '지살', '간여지동', '겁살', '재살', '천살', '망신살', '월살', '육해살', '공망'];
  var TWELVE_NAMES = ['지살', '도화', '월살', '망신살', '장성살', '반안살', '역마', '육해살', '화개', '겁살', '재살', '천살'];

  function samhapGroupOf(branchH) {
    for (var i = 0; i < SAMHAP.length; i++) if (SAMHAP[i].members.indexOf(branchH) >= 0) return SAMHAP[i];
    return null;
  }

  function computeShinsal(pillars, voidBranches) {
    var pos = ['year', 'month', 'day', 'hour'];
    var out = { year: [], month: [], day: [], hour: [] };
    function add(p, name) { if (pillars[p] && out[p].indexOf(name) < 0) out[p].push(name); }

    var dayStem = pillars.day.stemH, yearStem = pillars.year.stemH;
    var monthBranch = pillars.month.branchH, yearBranch = pillars.year.branchH, dayBranch = pillars.day.branchH;

    var cheonDeokTarget = CHEONDEOK[monthBranch];
    var wolDeukTarget = WOLDEUK[monthBranch];
    var yearGroup = samhapGroupOf(yearBranch);
    var dayGroup = samhapGroupOf(dayBranch);
    var yearStartIdx = JI.indexOf(yearGroup.start);

    pos.forEach(function (p) {
      if (!pillars[p]) return;
      var b = pillars[p].branchH, s = pillars[p].stemH;
      if (CHEONEUL[dayStem].indexOf(b) >= 0 || CHEONEUL[yearStem].indexOf(b) >= 0) add(p, '천을귀인');
      if (TAEGEUK[yearStem].indexOf(b) >= 0) add(p, '태극귀인');
      if (MUNCHANG[dayStem] === b) add(p, '문창귀인');
      if (GAN.indexOf(cheonDeokTarget) >= 0 ? s === cheonDeokTarget : b === cheonDeokTarget) add(p, '천덕귀인');
      if (s === wolDeukTarget) add(p, '월덕귀인');
      if (GEUMYEO[dayStem] === b) add(p, '금여');
      if (AMROK[dayStem] === b) add(p, '암록');
      if (YANGIN[dayStem] === b) add(p, '양인');
      if (HONGYEOM[dayStem] === b) add(p, '홍염');
      [yearGroup, dayGroup].forEach(function (g) {
        var st = JI.indexOf(g.start);
        if (b === JI[(st + 6) % 12]) add(p, '역마');
        if (b === JI[(st + 1) % 12]) add(p, '도화');
        if (b === JI[(st + 8) % 12]) add(p, '화개');
      });
      /* 12신살: 년지 삼합 기준 */
      var step = ((JI.indexOf(b) - yearStartIdx) + 12) % 12;
      add(p, TWELVE_NAMES[step]);
      if (voidBranches.indexOf(b) >= 0) add(p, '공망');
    });

    pos.forEach(function (p) {
      if (!pillars[p]) return;
      out[p].sort(function (a, b) { return SHINSAL_ORDER.indexOf(a) - SHINSAL_ORDER.indexOf(b); });
    });
    return out;
  }

  /* ───────── 만세력 계산 ───────── */
  function calc(input) {
    var tz = M.__require('astro/solar-terms');
    var warnings = [];
    var gender = input.gender === 'female' ? 'female' : 'male';
    var isLunar = input.calendar === 'lunar';
    var y = parseInt(input.year, 10), mo = parseInt(input.month, 10), d = parseInt(input.day, 10);
    if (!isFinite(y) || !isFinite(mo) || !isFinite(d)) throw new Error('생년월일을 입력해 주세요.');

    var sy = y, sm = mo, sd = d;
    if (isLunar) {
      var conv = M.lunarToSolar(y, mo, d, !!input.leap); // 잘못된 음력 날짜면 RangeError
      sy = conv.year; sm = conv.month; sd = conv.day;
    } else if (!M.isValidSolarDate(y, mo, d)) {
      throw new Error('존재하지 않는 날짜입니다: ' + y + '-' + mo + '-' + d);
    }

    var unknownTime = !!input.unknownTime;
    var hour = unknownTime ? 12 : parseInt(input.hour, 10);
    var minute = unknownTime ? 0 : parseInt(input.minute, 10);
    if (!isFinite(hour) || hour < 0 || hour > 23) hour = 0;
    if (!isFinite(minute) || minute < 0 || minute > 59) minute = 0;

    /* 1) 벽시계 시각 → 절대 순간(UTC) · 지방 진태양시 */
    var useDst = input.dst !== false;
    var useHistStd = input.histStd !== false;
    var baseStd = useHistStd ? standardOffsetMin(sy, sm, sd) : 540;
    var dstApplied = useDst && isDstAt(sy, sm, sd, hour);
    var civilMin = baseStd + (dstApplied ? 60 : 0);
    var shiftMin = 540 - civilMin; // 벽시계를 KST 상당 시각으로 옮기는 분
    var wallMs = Date.UTC(sy, sm - 1, sd, hour, minute);
    var instantUTCms = wallMs - civilMin * MS_MIN;
    var pseudo = new Date(wallMs + shiftMin * MS_MIN);
    var py = pseudo.getUTCFullYear(), pm = pseudo.getUTCMonth() + 1, pd = pseudo.getUTCDate();
    var ph = pseudo.getUTCHours(), pmin = pseudo.getUTCMinutes();

    var region = null;
    for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === input.regionId) region = REGIONS[i];
    if (!region) region = REGIONS[0];

    var useEoT = input.eot !== false;
    var lonMin = 0;
    var eotMin = 0;
    var tst;
    if (region.lon != null) {
      lonMin = (region.lon - 135) * 4;
      if (useEoT) eotMin = M.equationOfTimeMinutes(instantUTCms);
      tst = { longitude: region.lon, applyEquationOfTime: useEoT, applyHistoricalDst: false };
    }
    var apparentMs = instantUTCms + (region.lon != null ? region.lon * 4 + eotMin : 135 * 4) * MS_MIN;
    var apparent = kstParts(apparentMs - 9 * 3600000 + 0); // 지방 겉보기 태양시를 '시계 표시'로 읽는다
    var effective = { y: apparent.y, mo: apparent.mo, d: apparent.d, h: apparent.h, mi: apparent.mi };

    var dayBoundaryKey = input.dayBoundary && DAY_BOUNDARY[input.dayBoundary] ? input.dayBoundary : 'jo';
    var dayBoundary = DAY_BOUNDARY[dayBoundaryKey];

    /* 2) 사주 계산 (manseryeok) */
    var res = M.calculateFourPillars({
      year: py, month: pm, day: pd, hour: ph, minute: pmin,
      isLunar: false,
      trueSolarTime: tst,
      dayBoundary: dayBoundary,
      gender: gender
    });

    var dayStemKo = res.day.heavenlyStem;
    var dayStemH = GAN[stemIdx(dayStemKo)];

    var pillars = {};
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      if (k === 'hour' && unknownTime) { pillars.hour = null; return; }
      var p = makePillar(res[k].heavenlyStem, res[k].earthlyBranch);
      p.tenGodStem = k === 'day' ? '일간' : tenGod(dayStemKo, p.stemKo);
      p.tenGodBranch = branchTenGod(dayStemKo, p.branchKo);
      var hid = HIDDEN[p.branchH];
      p.hidden = hid.map(function (h, idx) {
        var hKo = GAN_KO[GAN.indexOf(h)];
        var fromMain = hid.length - 1 - idx; // 0 = 정기
        return { hanja: h, ko: hKo, tenGod: tenGod(dayStemKo, hKo), role: HIDDEN_LABEL[fromMain], isMain: fromMain === 0, elem: GAN_ELEM[GAN.indexOf(h)] };
      });
      p.unseong = unseongOf(dayStemH, p.branchH);
      pillars[k] = p;
    });

    var voidBranches = res.voidBranches.map(function (ko) { return JI[branchIdx(ko)]; });
    var shinsal = computeShinsal(pillars, voidBranches);
    ['year', 'month', 'day', 'hour'].forEach(function (k) { if (pillars[k]) pillars[k].shinsal = shinsal[k]; });

    /* 3) 오행·음양 분포 (8글자 = 천간 4 + 지지 4) */
    var elements = { '목': 0, '화': 0, '토': 0, '금': 0, '수': 0 };
    var yinYang = { '양': 0, '음': 0 };
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      var p = pillars[k]; if (!p) return;
      elements[p.elemStem] += 1; elements[p.elemBranch] += 1;
      yinYang[p.si % 2 === 0 ? '양' : '음'] += 1;
      yinYang[p.bi % 2 === 0 ? '양' : '음'] += 1;
    });

    /* 4) 대운 */
    var lp = res.luckPillars;
    var luck = {
      forward: lp.forward, startAge: lp.startAge,
      startYears: lp.startYears, startMonths: lp.startMonths, startDays: lp.startDays,
      pillars: lp.pillars.map(function (p) {
        var pp = makePillar(p.pillar.heavenlyStem, p.pillar.earthlyBranch);
        return {
          age: p.age, startYear: sy + p.age - 1, endYear: sy + p.age + 8,
          si: pp.si, bi: pp.bi, stemH: pp.stemH, branchH: pp.branchH,
          tenGodStem: tenGod(dayStemKo, pp.stemKo), tenGodBranch: branchTenGod(dayStemKo, pp.branchKo),
          unseong: unseongOf(dayStemH, pp.branchH).ko
        };
      })
    };

    /* 5) 대운수 근거: 출생 순간에서 가장 가까운 절(節) */
    var birthInstantUTC = instantUTCms;
    var jeolList = [];
    [sy - 1, sy, sy + 1].forEach(function (yy) {
      [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22].forEach(function (idx) {
        jeolList.push({ idx: idx, ms: tz.solarTermInstantMs(yy, idx) });
      });
    });
    jeolList.sort(function (a, b) { return a.ms - b.ms; });
    var prevJeol = null, nextJeol = null;
    for (var j = 0; j < jeolList.length; j++) {
      if (jeolList[j].ms <= birthInstantUTC) prevJeol = jeolList[j];
      else if (!nextJeol) { nextJeol = jeolList[j]; break; }
    }
    var usedJeol = luck.forward ? nextJeol : prevJeol;
    var usedDays = Math.abs(usedJeol.ms - birthInstantUTC) / 86400000;
    var terms = {
      prev: { name: tz.SOLAR_TERM_NAMES[prevJeol.idx], hanja: tz.SOLAR_TERM_NAMES_HANJA[prevJeol.idx], kst: kstDateText(prevJeol.ms), ms: prevJeol.ms },
      next: { name: tz.SOLAR_TERM_NAMES[nextJeol.idx], hanja: tz.SOLAR_TERM_NAMES_HANJA[nextJeol.idx], kst: kstDateText(nextJeol.ms), ms: nextJeol.ms },
      luckTerm: { name: tz.SOLAR_TERM_NAMES[usedJeol.idx], hanja: tz.SOLAR_TERM_NAMES_HANJA[usedJeol.idx], kst: kstDateText(usedJeol.ms) },
      luckDays: usedDays
    };

    /* 6) 음력 정보 */
    var lunar = null;
    try {
      if (isLunar) lunar = { year: y, month: mo, day: d, isLeapMonth: !!input.leap };
      else lunar = M.solarToLunar(sy, sm, sd);
    } catch (e) { lunar = null; }
    if (isLunar) {
      try { var back = M.solarToLunar(sy, sm, sd); lunar = back; } catch (e2) { /* 유지 */ }
    }

    var weekday = WEEKDAY[new Date(Date.UTC(sy, sm - 1, sd)).getUTCDay()];

    if (unknownTime) warnings.push('출생 시간을 모르므로 시주는 계산하지 않았습니다. 대운수는 정오(12:00) 기준 근사치입니다.');
    if (effective.d !== sd || effective.mo !== sm || effective.y !== sy) warnings.push('보정된 시각이 날짜 경계를 넘어 ' + effective.y + '-' + pad2(effective.mo) + '-' + pad2(effective.d) + '로 계산했습니다.');
    if (dayBoundaryKey !== 'jo' && (effective.h === 23 || (unknownTime === false && hour === 23))) warnings.push('자시 구분(' + DAY_BOUNDARY_LABEL[dayBoundaryKey].split(' ')[0] + ')이 적용되었습니다.');

    var letterCount = unknownTime ? 6 : 8;

    return {
      ok: true,
      letterCount: letterCount,
      input: {
        name: (input.name || '').trim(), gender: gender, calendar: isLunar ? 'lunar' : 'solar', leap: !!input.leap,
        year: y, month: mo, day: d, hour: parseInt(input.hour, 10), minute: parseInt(input.minute, 10),
        unknownTime: unknownTime, regionId: region.id, eot: useEoT, dst: useDst, histStd: useHistStd, dayBoundary: dayBoundaryKey
      },
      gender: gender,
      solar: { y: sy, mo: sm, d: sd, weekday: weekday, hour: hour, minute: minute },
      lunar: lunar,
      isLunarInput: isLunar,
      dayMaster: { stemH: dayStemH, stemKo: dayStemKo, elem: GAN_ELEM[stemIdx(dayStemKo)], yinYang: stemIdx(dayStemKo) % 2 === 0 ? '양' : '음' },
      pillars: pillars,
      voidBranches: voidBranches,
      elements: elements,
      yinYang: yinYang,
      luck: luck,
      terms: terms,
      region: region,
      trueSolar: {
        applied: region.lon != null, lonMin: lonMin, eotMin: eotMin, dstApplied: dstApplied,
        histOffsetMin: baseStd, civilOffsetMin: civilMin, shiftMin: shiftMin
      },
      effective: effective,
      dayBoundaryKey: dayBoundaryKey,
      dayBoundaryLabel: DAY_BOUNDARY_LABEL[dayBoundaryKey],
      warnings: warnings
    };
  }

  /* 세운: 선택한 대운(age)의 10년 */
  function sewunForLuck(chart, luckIndex) {
    var dayStemKo = chart.pillars.day.stemKo;
    var dayStemH = chart.pillars.day.stemH;
    var lp = chart.luck.pillars[luckIndex];
    var arr = [];
    for (var i = 0; i < 10; i++) {
      var year = lp.startYear + i;
      var si = ((year - 4) % 10 + 10) % 10, bi = ((year - 4) % 12 + 12) % 12;
      arr.push({
        year: year, si: si, bi: bi, stemH: GAN[si], branchH: JI[bi], stemKo: GAN_KO[si], branchKo: JI_KO[bi],
        tenGodStem: tenGod(dayStemKo, GAN_KO[si]), tenGodBranch: branchTenGod(dayStemKo, JI_KO[bi]),
        unseong: unseongOf(dayStemH, JI[bi]).ko,
        age: lp.age + i
      });
    }
    return arr;
  }

  /* 월운: 사주 연도(year, 입춘 기준)의 12절기 월 */
  function wolunForYear(chart, sajuYear) {
    var tz = M.__require('astro/solar-terms');
    var dayStemKo = chart.pillars.day.stemKo;
    var dayStemH = chart.pillars.day.stemH;
    var ys = ((sajuYear - 4) % 10 + 10) % 10;
    var arr = [];
    for (var m = 1; m <= 12; m++) {
      var startMs, endMs, startIdx, endIdx, endYear;
      if (m <= 10) { startMs = tz.solarTermInstantMs(sajuYear, 2 * m); endMs = tz.solarTermInstantMs(sajuYear, 2 * m + 2); startIdx = 2 * m; endIdx = 2 * m + 2; endYear = sajuYear; }
      else if (m === 11) { startMs = tz.solarTermInstantMs(sajuYear, 22); endMs = tz.solarTermInstantMs(sajuYear + 1, 0); startIdx = 22; endIdx = 0; endYear = sajuYear + 1; }
      else { startMs = tz.solarTermInstantMs(sajuYear + 1, 0); endMs = tz.solarTermInstantMs(sajuYear + 1, 2); startIdx = 0; endIdx = 2; endYear = sajuYear + 1; }
      var mStem = ((ys % 5) * 2 + m + 1) % 10;
      var mBranch = (m + 1) % 12;
      arr.push({
        m: m, name: JI[mBranch] + '월', branchH: JI[mBranch], stemH: GAN[mStem], branchKo: JI_KO[mBranch], stemKo: GAN_KO[mStem],
        tenGodStem: tenGod(dayStemKo, GAN_KO[mStem]), tenGodBranch: branchTenGod(dayStemKo, JI_KO[mBranch]),
        unseong: unseongOf(dayStemH, JI[mBranch]).ko,
        startMs: startMs, endMs: endMs,
        from: kstShort(startMs), to: kstShort(endMs),
        startTerm: tz.SOLAR_TERM_NAMES[startIdx], endTerm: tz.SOLAR_TERM_NAMES[endIdx],
        y: kstParts(startMs).y
      });
    }
    return arr;
  }

  /* 지금(한국 표준시) 기준 세는나이·현재 세운·현재 월운 인덱스 */
  function currentContext(chart, nowMs) {
    var now = nowMs == null ? Date.now() : nowMs;
    var p = kstParts(now);
    var curAge = p.y - chart.solar.y + 1; // 세는나이
    var luckIndex = -1;
    for (var i = 0; i < chart.luck.pillars.length; i++) {
      var lp = chart.luck.pillars[i];
      if (curAge >= lp.age && curAge <= lp.age + 9) { luckIndex = i; break; }
    }
    if (luckIndex < 0) luckIndex = curAge < chart.luck.pillars[0].age ? 0 : chart.luck.pillars.length - 1;
    var curYear = p.y;
    var sajuYearNow = now < M.__require('astro/solar-terms').solarTermInstantMs(p.y, 2) ? p.y - 1 : p.y;
    var monthIdx = -1;
    var wl = wolunForYear(chart, sajuYearNow);
    for (var k = 0; k < wl.length; k++) if (now >= wl[k].startMs && now < wl[k].endMs) { monthIdx = k; break; }
    return { now: p, curAge: curAge, curYear: curYear, sajuYearNow: sajuYearNow, luckIndex: luckIndex, monthIndex: monthIdx, monthYear: sajuYearNow };
  }

  /* ───────── AI 사주 프롬프트 ───────── */
  function buildPrompt(chart, sel) {
    var posLabel = { year: '년주', month: '월주', day: '일주', hour: '시주' };
    var L = [];
    var name = chart.input.name || '(이름 없음)';
    L.push('[역림만세력 사주 정보]');
    L.push('이름: ' + name + ' / 성별: ' + (chart.gender === 'male' ? '남' : '여'));
    var t = pad2(chart.solar.hour) + ':' + pad2(chart.solar.minute);
    var solLine = '양력 ' + chart.solar.y + '년 ' + chart.solar.mo + '월 ' + chart.solar.d + '일 (' + chart.solar.weekday + ') ' + (chart.input.unknownTime ? '시간 모름' : t);
    if (chart.lunar) solLine += ' / 음력 ' + chart.lunar.year + '년 ' + (chart.lunar.isLeapMonth ? '윤' : '') + chart.lunar.month + '월 ' + chart.lunar.day + '일';
    L.push(solLine);
    var corr = [];
    if (chart.trueSolar.applied) {
      corr.push(chart.region.name + ' 진태양시(경도 ' + chart.region.lon + '°): 경도 ' + (chart.trueSolar.lonMin >= 0 ? '+' : '') + chart.trueSolar.lonMin.toFixed(1) + '분' + (chart.input.eot ? ' + 균시차 ' + (chart.trueSolar.eotMin >= 0 ? '+' : '') + chart.trueSolar.eotMin.toFixed(1) + '분' : ' (균시차 미적용)'));
    } else {
      corr.push('경도 보정 없음(표준시 기준)');
    }
    corr.push('자시 구분 ' + chart.dayBoundaryLabel.split(' ')[0]);
    corr.push('서머타임 보정 ' + (chart.input.dst ? '적용' : '미적용'));
    corr.push('과거 표준시(+8:30) 보정 ' + (chart.input.histStd ? '적용' : '미적용'));
    var eff = chart.effective;
    L.push('보정: ' + corr.join(' · ') + ' → 적용 시각 ' + eff.y + '-' + pad2(eff.mo) + '-' + pad2(eff.d) + ' ' + pad2(eff.h) + ':' + pad2(eff.mi));
    var order = ['year', 'month', 'day', 'hour'];
    L.push('사주: ' + order.map(function (k) { return posLabel[k] + ' ' + (chart.pillars[k] ? chart.pillars[k].stemH + chart.pillars[k].branchH : '時間未知'); }).join(' / '));
    L.push('일간: ' + chart.dayMaster.stemH + '(' + chart.dayMaster.stemKo + ') ' + chart.dayMaster.elem + ' · ' + chart.dayMaster.yinYang);
    L.push('십신: ' + order.map(function (k) {
      var p = chart.pillars[k];
      return posLabel[k] + ' ' + (p ? p.tenGodStem + '/' + p.tenGodBranch : '—');
    }).join(' | '));
    L.push('지장간: ' + order.map(function (k) {
      var p = chart.pillars[k];
      return posLabel[k] + ' ' + (p ? p.hidden.map(function (h) { return h.hanja + '(' + h.tenGod + ')'; }).join(' ') : '—');
    }).join(' | '));
    L.push('12운성: ' + order.map(function (k) { return posLabel[k] + ' ' + (chart.pillars[k] ? chart.pillars[k].unseong.ko : '—'); }).join(' | '));
    L.push('신살: ' + order.map(function (k) { var p = chart.pillars[k]; return posLabel[k] + ' ' + (p ? (p.shinsal.join(', ') || '없음') : '—'); }).join(' | '));
    L.push('공망: ' + chart.voidBranches.join(' '));
    L.push('오행 분포(8글자): ' + ELEMS.map(function (e) { return e + ' ' + chart.elements[e]; }).join(' · ') + ' / 음양: 양 ' + chart.yinYang['양'] + ' · 음 ' + chart.yinYang['음']);
    var lp = chart.luck;
    L.push('대운: ' + (lp.forward ? '순행' : '역행') + ', 대운수 ' + lp.startAge + '세(세는나이, ' + lp.startYears + '년 ' + lp.startMonths + '개월 ' + lp.startDays + '일), ' + lp.pillars.map(function (p) { return p.age + ' ' + p.stemH + p.branchH + '(' + p.startYear + '~' + p.endYear + ')'; }).join(' / '));
    if (sel) {
      var curLuck = chart.luck.pillars[sel.luckIndex];
      if (curLuck) L.push('선택 대운: ' + curLuck.age + '세 ' + curLuck.stemH + curLuck.branchH + ' (' + curLuck.startYear + '~' + curLuck.endYear + '), ' + curLuck.tenGodStem + '/' + curLuck.tenGodBranch);
      if (sel.sewun && sel.sewun.length) {
        L.push('세운(' + sel.sewun[0].age + '~' + sel.sewun[sel.sewun.length - 1].age + '세): ' + sel.sewun.map(function (s) { return s.year + ' ' + s.stemH + s.branchH + '(' + s.tenGodStem + '/' + s.tenGodBranch + ')'; }).join(' · '));
      }
      if (sel.selectedYear != null) {
        var wl = wolunForYear(chart, sel.selectedYear);
        L.push('월운(' + sel.selectedYear + '년): ' + wl.map(function (w) { return w.name + ' ' + w.stemH + w.branchH + '(' + w.tenGodStem + '/' + w.tenGodBranch + ', ' + w.from + '~' + w.to + ')'; }).join(' · '));
      }
    }
    L.push('');
    L.push('위 명식으로 사주를 해석해 주세요. 1) 일간의 기운과 오행 분포(강약, 부족·과다한 오행) 2) 십신 구성으로 본 성향과 일·재물·관계의 특징 3) 대운·세운의 흐름에서 주의할 시기와 활용할 시기 4) 실생활에서 참고할 점을 순서대로 정리해 주세요.');
    return L.join('\n');
  }

  global.YeokrimEngine = {
    GAN: GAN, GAN_KO: GAN_KO, JI: JI, JI_KO: JI_KO, ELEMS: ELEMS, REGIONS: REGIONS,
    DAY_BOUNDARY_LABEL: DAY_BOUNDARY_LABEL, HIDDEN: HIDDEN,
    calc: calc, sewunForLuck: sewunForLuck, wolunForYear: wolunForYear,
    currentContext: currentContext, buildPrompt: buildPrompt,
    // 테스트용 내부 노출
    _internal: { unseongOf: unseongOf, computeShinsal: computeShinsal, standardOffsetMin: standardOffsetMin, isDstAt: isDstAt, kstParts: kstParts, kstDateText: kstDateText, kstShort: kstShort }
  };
})(typeof window !== 'undefined' ? window : globalThis);
