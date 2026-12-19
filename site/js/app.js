/* 역림만세력 UI — 폼·원국표·대운/세운/월운·저장·프롬프트·간명지 인쇄 */
(function () {
  'use strict';

  var E = window.YeokrimEngine;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var CHAR_SRC = {
    '甲': 'img/chars/gan_01.png', '乙': 'img/chars/gan_02.png', '丙': 'img/chars/gan_03.png', '丁': 'img/chars/gan_04.png', '戊': 'img/chars/gan_05.png',
    '己': 'img/chars/gan_06.png', '庚': 'img/chars/gan_07.png', '辛': 'img/chars/gan_08.png', '壬': 'img/chars/gan_09.png', '癸': 'img/chars/gan_10.png',
    '子': 'img/chars/ji_01.png', '丑': 'img/chars/ji_02.png', '寅': 'img/chars/ji_03.png', '卯': 'img/chars/ji_04.png', '辰': 'img/chars/ji_05.png', '巳': 'img/chars/ji_06.png',
    '午': 'img/chars/ji_07.png', '未': 'img/chars/ji_08.png', '申': 'img/chars/ji_09.png', '酉': 'img/chars/ji_10.png', '戌': 'img/chars/ji_11.png', '亥': 'img/chars/ji_12.png'
  };
  var ELEM_CLASS = { '목': 'el-mok', '화': 'el-hwa', '토': 'el-to', '금': 'el-geum', '수': 'el-su' };
  var ELEM_HANJA = { '목': '木', '화': '火', '토': '土', '금': '金', '수': '水' };
  var ELEM_KEY = { '목': 'mok', '화': 'hwa', '토': 'to', '금': 'geum', '수': 'su' };
  var POS = [
    { key: 'hour', ko: '시주', hanja: '時柱' },
    { key: 'day', ko: '일주', hanja: '日柱' },
    { key: 'month', ko: '월주', hanja: '月柱' },
    { key: 'year', ko: '년주', hanja: '年柱' }
  ];
  var KEY_SHINSAL = ['천을귀인', '태극귀인', '문창귀인', '천덕귀인', '월덕귀인', '역마', '도화', '화개', '공망'];
  var STORE_KEY = 'yeokrim.saved.v1';
  var DEFAULTS = { name: '', gender: 'male', calendar: 'solar', leap: false, year: 1990, month: 1, day: 1, hour: 12, minute: 0, unknownTime: false, regionId: 'none', eot: true, dst: true, histStd: true, dayBoundary: 'jo' };

  var state = {
    chart: null, ctx: null, luckIndex: 0, selectedYear: null, sewun: [], wolun: []
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function glyph(hanja, cls) {
    return '<img class="glyph' + (cls ? ' ' + cls : '') + '" src="' + CHAR_SRC[hanja] + '" alt="' + hanja + '" width="320" height="320">';
  }
  function signed(v, digits) {
    var n = digits ? Number(v.toFixed(digits)) : Math.round(v);
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + '분';
  }
  function offsetText(lon) {
    var n = Math.round((lon - 135) * 4);
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + '분';
  }

  /* ───────── 폼 초기화 ───────── */
  function opt(value, label) { return '<option value="' + value + '">' + label + '</option>'; }

  function buildSelects() {
    var monthSel = $('#f-month'), daySel = $('#f-day'), hourSel = $('#f-hour'), minSel = $('#f-minute'), regionSel = $('#f-region');
    var html = '', m, d, h, mi;
    for (m = 1; m <= 12; m++) html += opt(m, m + '월');
    monthSel.innerHTML = html;
    html = '';
    for (d = 1; d <= 31; d++) html += opt(d, d + '일');
    daySel.innerHTML = html;
    html = '';
    for (h = 0; h <= 23; h++) {
      var b = Math.floor(((h * 60 + 60) % 1440) / 120);
      html += opt(h, pad2(h) + '시 ' + E.JI[b] + '시');
    }
    hourSel.innerHTML = html;
    html = '';
    for (mi = 0; mi <= 59; mi++) html += opt(mi, pad2(mi) + '분');
    minSel.innerHTML = html;

    html = '';
    E.REGIONS.forEach(function (r) {
      html += opt(r.id, r.lon == null ? r.name : r.name + ' (' + offsetText(r.lon) + ')');
    });
    regionSel.innerHTML = html;
  }

  function calendarValue() { var el = $('input[name="calendar"]:checked'); return el ? el.value : 'solar'; }

  function refreshDayOptions() {
    var y = parseInt($('#f-year').value, 10), m = parseInt($('#f-month').value, 10);
    var daySel = $('#f-day');
    var cur = parseInt(daySel.value, 10) || 1;
    var max = 31;
    if (calendarValue() === 'solar') {
      if (isFinite(y) && y >= 1800 && y <= 2300) max = new Date(Date.UTC(y, m, 0)).getUTCDate();
    } else {
      max = 30;
    }
    var html = '';
    for (var d = 1; d <= max; d++) html += opt(d, d + '일');
    daySel.innerHTML = html;
    daySel.value = String(Math.min(cur, max));
    var leap = $('#f-leap');
    var isLunar = calendarValue() === 'lunar';
    leap.disabled = !isLunar;
    if (!isLunar) leap.checked = false;
  }

  function getInput() {
    var y = parseInt($('#f-year').value, 10);
    var mo = parseInt($('#f-month').value, 10);
    var d = parseInt($('#f-day').value, 10);
    var h = parseInt($('#f-hour').value, 10);
    var mi = parseInt($('#f-minute').value, 10);
    var unknown = $('#f-unknown').checked;
    return {
      name: $('#f-name').value.trim(),
      gender: ($('input[name="gender"]:checked') || {}).value || 'male',
      calendar: calendarValue(),
      leap: $('#f-leap').checked,
      year: y, month: mo, day: d,
      hour: unknown ? 12 : h, minute: unknown ? 0 : mi,
      unknownTime: unknown,
      regionId: $('#f-region').value,
      eot: $('#f-eot').checked,
      dst: $('#f-dst').checked,
      histStd: $('#f-hist').checked,
      dayBoundary: $('#f-jasi').value
    };
  }

  function setInput(v) {
    var x = Object.assign({}, DEFAULTS, v || {});
    $('#f-name').value = x.name || '';
    var g = $('input[name="gender"][value="' + (x.gender === 'female' ? 'female' : 'male') + '"]'); if (g) g.checked = true;
    var cal = $('input[name="calendar"][value="' + (x.calendar === 'lunar' ? 'lunar' : 'solar') + '"]'); if (cal) cal.checked = true;
    $('#f-leap').disabled = x.calendar !== 'lunar';
    $('#f-year').value = x.year;
    $('#f-month').value = String(x.month);
    refreshDayOptions();
    $('#f-day').value = String(x.day);
    $('#f-leap').checked = x.calendar === 'lunar' && !!x.leap;
    $('#f-hour').value = String(x.hour);
    $('#f-minute').value = String(x.minute);
    $('#f-unknown').checked = !!x.unknownTime;
    syncUnknown();
    $('#f-region').value = x.regionId || 'none';
    $('#f-eot').checked = x.eot !== false;
    $('#f-dst').checked = x.dst !== false;
    $('#f-hist').checked = x.histStd !== false;
    $('#f-jasi').value = x.dayBoundary || 'jo';
    syncAdvanced();
  }

  function syncUnknown() {
    var u = $('#f-unknown').checked;
    $('#f-hour').disabled = u;
    $('#f-minute').disabled = u;
  }

  function regionById(id) {
    for (var i = 0; i < E.REGIONS.length; i++) if (E.REGIONS[i].id === id) return E.REGIONS[i];
    return E.REGIONS[0];
  }

  function syncAdvanced() {
    var r = regionById($('#f-region').value);
    $('#f-eot').disabled = r.lon == null;
    var parts = [];
    parts.push(r.lon == null ? '보정 없음' : r.name + ' 진태양시 (' + offsetText(r.lon) + ')');
    parts.push({ jo: '조자시', ya: '야자시', tong: '통자시' }[$('#f-jasi').value] || '조자시');
    var tz = [];
    if ($('#f-dst').checked) tz.push('서머타임');
    if ($('#f-hist').checked) tz.push('과거 표준시');
    parts.push(tz.length ? tz.join('·') + ' 보정' : '과거 시간 보정 없음');
    $('#adv-summary').textContent = parts.join(' · ');
  }

  /* ───────── 계산 & 렌더 ───────── */
  function koreanError(e) {
    var msg = (e && e.message) || String(e);
    return msg.replace(/^RangeError:\s*/, '');
  }

  function computeAndRender(input, shouldScroll) {
    var errEl = $('#form-error');
    errEl.textContent = '';
    var chart;
    try {
      chart = E.calc(input);
    } catch (e) {
      errEl.textContent = koreanError(e);
      return false;
    }
    state.chart = chart;
    state.ctx = E.currentContext(chart);
    state.luckIndex = state.ctx.luckIndex;
    state.sewun = E.sewunForLuck(chart, state.luckIndex);
    var years = state.sewun.map(function (s) { return s.year; });
    state.selectedYear = years.indexOf(state.ctx.curYear) >= 0 ? state.ctx.curYear : years[0];
    state.wolun = E.wolunForYear(chart, state.selectedYear);

    renderSummary(chart);
    renderWonguk(chart);
    renderLuck(chart);
    renderPrintSheet(chart);
    $('#result').hidden = false;
    document.body.classList.add('is-result');
    if (shouldScroll) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    return true;
  }

  function renderSummary(c) {
    var s = c.solar;
    var nameHtml = c.input.name ? esc(c.input.name) : '<span class="none">이름 없음</span>';
    var birth = '양력 ' + s.y + '년 ' + s.mo + '월 ' + s.d + '일 (' + s.weekday + ') ' + (c.input.unknownTime ? '시간 모름' : pad2(s.hour) + ':' + pad2(s.minute));
    var lunarText = '';
    if (c.lunar) lunarText = '음력 ' + c.lunar.year + '년 ' + (c.lunar.isLeapMonth ? '윤' : '') + c.lunar.month + '월 ' + c.lunar.day + '일' + (c.lunar.isLeapMonth ? ' (윤달)' : '');
    var chips = [];
    if (c.input.calendar === 'lunar') chips.push('<li class="chip-strong">음력 입력 → 양력 ' + s.y + '.' + pad2(s.mo) + '.' + pad2(s.d) + ' 변환</li>');
    if (c.trueSolar.applied) {
      var eff = c.effective;
      chips.push('<li class="chip-strong">' + esc(c.region.name) + ' 진태양시 ' + signed(c.trueSolar.lonMin, 1) + (c.input.eot ? ' + 균시차 ' + signed(c.trueSolar.eotMin, 1) : ' (균시차 미적용)') + ' → ' + pad2(eff.h) + ':' + pad2(eff.mi) + '</li>');
    } else {
      chips.push('<li>경도 보정 없음 (표준시 기준)</li>');
    }
    chips.push('<li>자시 구분 ' + ({ jo: '조자시', ya: '야자시', tong: '통자시' }[c.dayBoundaryKey]) + '</li>');
    var tzApplied = 0;
    if (c.input.dst && c.trueSolar.dstApplied) { chips.push('<li class="chip-strong">서머타임 적용 (+1시간)</li>'); tzApplied++; }
    if (c.input.histStd && c.trueSolar.histOffsetMin === 510) { chips.push('<li class="chip-strong">과거 표준시 +8:30 적용</li>'); tzApplied++; }
    if (tzApplied === 0) {
      if (c.input.dst || c.input.histStd) chips.push('<li>서머타임·과거 표준시 보정 켜짐 (해당 없음)</li>');
      else chips.push('<li>과거 시간 보정 꺼짐</li>');
    }

    var t = c.terms;
    var monthBranch = c.pillars.month.branchH;
    var termLine = '절기 경계: ' + t.prev.name + ' ' + t.prev.kst + ' ~ ' + t.next.name + ' ' + t.next.kst + ' 사이 출생 → 월지 <b>' + monthBranch + '</b>. ';
    termLine += '대운수: ' + (c.luck.forward ? '다음 절 ' : '이전 절 ') + t.luckTerm.name + ' ' + t.luckTerm.kst + (c.luck.forward ? '까지 ' : '로부터 ') + t.luckDays.toFixed(2) + '일 ÷ 3 = ' + c.luck.startYears + '년 ' + c.luck.startMonths + '개월 ' + c.luck.startDays + '일 → 세는나이 <b>' + c.luck.startAge + '세</b>부터 (' + (c.luck.forward ? '순행' : '역행') + ').';
    if (c.input.unknownTime) termLine += ' 시간을 모르므로 정오(12:00) 기준 근사치입니다.';

    var warnHtml = '';
    if (c.warnings && c.warnings.length) {
      warnHtml = '<p class="summary-warnings">' + c.warnings.map(function (w) { return esc(w); }).join('<br>') + '</p>';
    }

    $('#summary-card').innerHTML =
      '<div class="verdict-head">' +
        '<span class="verdict-name">' + nameHtml + '</span>' +
        '<span class="verdict-gender">' + (c.gender === 'male' ? '남' : '여') + '</span>' +
        '<span class="verdict-birth">' + birth + (lunarText ? '<span class="alt">· ' + lunarText + '</span>' : '') + '</span>' +
      '</div>' +
      '<ul class="chips">' + chips.join('') + '</ul>' +
      '<p class="term-line">' + termLine + '</p>' +
      warnHtml;
  }

  function shinsalHtml(list) {
    if (!list || !list.length) return '<span class="shinsal-none">없음</span>';
    return '<ul class="shinsal-list">' + list.map(function (n) {
      return '<li' + (KEY_SHINSAL.indexOf(n) >= 0 ? ' class="is-key"' : '') + '>' + n + '</li>';
    }).join('') + '</ul>';
  }

  function renderWonguk(c) {
    var dm = c.dayMaster;
    var countNote = c.input.unknownTime ? ' · 시간 미상: ' + c.letterCount + '글자 기준' : '';
    $('#wonguk-sub').textContent = '일간 ' + dm.stemH + '(' + dm.stemKo + ') · ' + dm.elem + ' · ' + dm.yinYang + ' · 일주 ' + c.pillars.day.stemH + c.pillars.day.branchH + countNote;

    var rows = [];
    rows.push('<div class="wk-row wk-head" role="row">' +
      '<div class="wk-label" role="columnheader"></div>' +
      POS.map(function (p) {
        return '<div class="wk-cell' + (p.key === 'day' ? ' is-day' : '') + '" role="columnheader"><span class="pos-ko">' + p.ko + '</span><span class="pos-hanja">' + p.hanja + '</span></div>';
      }).join('') + '</div>');

    rows.push('<div class="wk-row wk-stem" role="row"><div class="wk-label">천간<span>天干</span></div>' + POS.map(function (pos) {
      var p = c.pillars[pos.key];
      if (!p) return '<div class="wk-cell is-unknown">時間未知</div>';
      return '<div class="wk-cell"><span class="tg' + (pos.key === 'day' ? ' is-day' : '') + '">' + p.tenGodStem + '</span>' + glyph(p.stemH) + '<span class="el ' + ELEM_CLASS[p.elemStem] + '">' + p.elemStem + ' ' + ELEM_HANJA[p.elemStem] + '</span></div>';
    }).join('') + '</div>');

    rows.push('<div class="wk-row wk-branch" role="row"><div class="wk-label">지지<span>地支</span></div>' + POS.map(function (pos) {
      var p = c.pillars[pos.key];
      if (!p) return '<div class="wk-cell is-unknown">—</div>';
      return '<div class="wk-cell"><span class="tg">' + p.tenGodBranch + '</span>' + glyph(p.branchH) + '<span class="el ' + ELEM_CLASS[p.elemBranch] + '">' + p.elemBranch + ' ' + ELEM_HANJA[p.elemBranch] + '</span></div>';
    }).join('') + '</div>');

    rows.push('<div class="wk-row wk-hidden" role="row"><div class="wk-label">지장간<span>藏干</span></div>' + POS.map(function (pos) {
      var p = c.pillars[pos.key];
      if (!p) return '<div class="wk-cell is-unknown">—</div>';
      return '<div class="wk-cell"><ul class="hidden-list">' + p.hidden.map(function (h) {
        return '<li' + (h.isMain ? ' class="is-main"' : '') + '><span class="h-hanja">' + h.hanja + '</span><span class="h-tg">' + h.tenGod + '</span></li>';
      }).join('') + '</ul></div>';
    }).join('') + '</div>');

    rows.push('<div class="wk-row wk-unseong" role="row"><div class="wk-label">12운성<span>十二運星</span></div>' + POS.map(function (pos) {
      var p = c.pillars[pos.key];
      if (!p) return '<div class="wk-cell is-unknown">—</div>';
      return '<div class="wk-cell"><span class="unseong-val">' + p.unseong.ko + '<small>' + p.unseong.hanja + '</small></span></div>';
    }).join('') + '</div>');

    rows.push('<div class="wk-row wk-shinsal" role="row"><div class="wk-label">신살<span>神煞</span></div>' + POS.map(function (pos) {
      var p = c.pillars[pos.key];
      if (!p) return '<div class="wk-cell is-unknown">—</div>';
      return '<div class="wk-cell">' + shinsalHtml(p.shinsal) + '</div>';
    }).join('') + '</div>');

    var max = 1;
    E.ELEMS.forEach(function (e) { if (c.elements[e] > max) max = c.elements[e]; });
    var bars = E.ELEMS.map(function (e) {
      var n = c.elements[e];
      var pct = Math.round((n / max) * 100);
      return '<div class="ob-row ' + ELEM_KEY[e] + '"><span class="ob-name">' + e + '<small>' + ELEM_HANJA[e] + '</small></span>' +
        '<span class="ob-track"><span class="ob-fill" style="width:' + pct + '%"></span></span>' +
        '<span class="ob-count">' + n + '</span></div>';
    }).join('');
    var maxElems = E.ELEMS.filter(function (e) { return c.elements[e] === max; });
    var zeroElems = E.ELEMS.filter(function (e) { return c.elements[e] === 0; });
    var side = '<strong>가장 많은 오행 ' + maxElems.join('·') + ' (' + max + ')</strong>' +
      (zeroElems.length ? '없는 오행: ' + zeroElems.join('·') + '<br>' : '모든 오행이 있습니다<br>') +
      '음양: 양 ' + c.yinYang['양'] + ' · 음 ' + c.yinYang['음'] + ' (' + c.letterCount + '글자 기준)<br>' +
      '공망(空亡): ' + c.voidBranches.join(' ');

    $('#wonguk-body').innerHTML =
      '<div class="wonguk" role="table" aria-label="사주 원국표">' + rows.join('') + '</div>' +
      '<div class="ohaeng">' +
        '<div class="ohaeng-bars" aria-label="오행 분포">' + bars + '</div>' +
        '<div class="ohaeng-side">' + side + '</div>' +
      '</div>';
  }

  /* ───────── 대운·세운·월운 ───────── */
  function luckCellHtml(lp, idx) {
    var cls = 'luck-cell';
    if (idx === state.ctx.luckIndex) cls += ' is-now';
    if (idx === state.luckIndex) cls += ' is-selected';
    return '<button type="button" class="' + cls + '" data-luck="' + idx + '" aria-pressed="' + (idx === state.luckIndex) + '" aria-label="' + lp.age + '세 ' + lp.stemH + lp.branchH + ' 대운">' +
      '<span class="lc-age">' + lp.age + '세</span>' +
      '<span class="lc-ganji" aria-hidden="true"><img src="' + CHAR_SRC[lp.stemH] + '" alt="" width="320" height="320"><img src="' + CHAR_SRC[lp.branchH] + '" alt="" width="320" height="320"></span>' +
      '<span class="lc-year">' + lp.startYear + '–' + lp.endYear + '</span>' +
      '<span class="lc-tg">' + lp.tenGodStem + '</span>' +
    '</button>';
  }

  function yearCellHtml(s) {
    var cls = 'year-cell';
    if (s.year === state.ctx.curYear) cls += ' is-now';
    if (s.year === state.selectedYear) cls += ' is-selected';
    return '<button type="button" class="' + cls + '" data-year="' + s.year + '" aria-pressed="' + (s.year === state.selectedYear) + '">' +
      '<span class="yc-year">' + s.year + '</span>' +
      '<span class="yc-ganji">' + s.stemH + s.branchH + '</span>' +
      '<span class="yc-tg">' + s.tenGodStem + '/' + s.tenGodBranch + '</span>' +
    '</button>';
  }

  function monthCellHtml(w, idx, nowMs) {
    var cls = 'month-cell';
    if (state.selectedYear === state.ctx.monthYear && idx === state.ctx.monthIndex) cls += ' is-now';
    else if (w.endMs < nowMs) cls += ' is-past';
    return '<div class="' + cls + '">' +
      '<span class="mc-name">' + w.name + '</span>' +
      '<span class="mc-date">' + w.from + '–' + w.to + '</span>' +
      '<span class="mc-ganji">' + w.stemH + w.branchH + '</span>' +
      '<span class="mc-tg">' + w.tenGodStem + '/' + w.tenGodBranch + '</span>' +
    '</div>';
  }

  function renderLuck(c) {
    var lp = c.luck;
    $('#luck-sub').textContent = '대운수 ' + lp.startAge + '세 (' + lp.startYears + '년 ' + lp.startMonths + '개월 ' + lp.startDays + '일 후 시작) · ' + (lp.forward ? '순행' : '역행') + ' · 세는나이 기준';

    var luckHtml = '<div class="luck-strip" role="group" aria-label="대운 10칸">' + lp.pillars.map(function (p, i) { return luckCellHtml(p, i); }).join('') + '</div>';

    var sw = state.sewun;
    var selLuck = lp.pillars[state.luckIndex];
    var sewunHtml = '<div class="sewun-block">' +
      '<div class="sub-head"><h3>세운 <span>歲運</span></h3><p>' + sw[0].age + '세–' + sw[sw.length - 1].age + '세 (' + sw[0].year + '–' + sw[sw.length - 1].year + ') · ' + selLuck.stemH + selLuck.branchH + ' 대운 · 입춘 기준 · 연도를 누르면 월운이 바뀝니다</p></div>' +
      '<div class="sewun-grid" role="group" aria-label="세운 10년">' + sw.map(yearCellHtml).join('') + '</div>' +
    '</div>';

    var selYearItem = null;
    for (var i = 0; i < sw.length; i++) if (sw[i].year === state.selectedYear) selYearItem = sw[i];
    var yearGanji = selYearItem ? selYearItem.stemH + selYearItem.branchH : '';
    var nowMs = Date.now();
    var wolunHtml = '<div class="wolun-block">' +
      '<div class="sub-head"><h3>월운 <span>月運</span></h3><p>' + state.selectedYear + ' ' + yearGanji + '년 · 절기(節) 기준 12달 · 현재 달 강조</p></div>' +
      '<div class="wolun-grid" role="group" aria-label="월운 12달">' + state.wolun.map(function (w, idx) { return monthCellHtml(w, idx, nowMs); }).join('') + '</div>' +
    '</div>';

    $('#luck-body').innerHTML = luckHtml + sewunHtml + wolunHtml;

    $$('#luck-body [data-luck]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectLuck(parseInt(btn.getAttribute('data-luck'), 10));
      });
    });
    $$('#luck-body [data-year]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectYear(parseInt(btn.getAttribute('data-year'), 10));
      });
    });
  }

  function selectLuck(idx) {
    var c = state.chart; if (!c) return;
    state.luckIndex = idx;
    state.sewun = E.sewunForLuck(c, idx);
    var years = state.sewun.map(function (s) { return s.year; });
    if (years.indexOf(state.selectedYear) < 0) {
      state.selectedYear = years.indexOf(state.ctx.curYear) >= 0 ? state.ctx.curYear : years[0];
    }
    state.wolun = E.wolunForYear(c, state.selectedYear);
    renderLuck(c);
    renderPrintSheet(c);
  }

  function selectYear(y) {
    var c = state.chart; if (!c) return;
    state.selectedYear = y;
    state.wolun = E.wolunForYear(c, y);
    renderLuck(c);
    renderPrintSheet(c);
  }

  /* ───────── 간명지 (A4 한 장) ───────── */
  function printShinsal(list) {
    if (!list || !list.length) return '<span style="color:#978b73">없음</span>';
    return list.map(function (n) { return '<span>' + n + '</span>'; }).join('');
  }

  function renderPrintSheet(c) {
    var sheet = $('#print-sheet'); if (!c) { sheet.innerHTML = ''; return; }
    var s = c.solar, dm = c.dayMaster, lp = c.luck;
    var now = new Date();
    var issueDate = now.getFullYear() + '.' + pad2(now.getMonth() + 1) + '.' + pad2(now.getDate());

    var nameText = c.input.name || '이름 없음';
    var birthText = '양력 ' + s.y + '.' + pad2(s.mo) + '.' + pad2(s.d) + ' (' + s.weekday + ') ' + (c.input.unknownTime ? '시간 모름' : pad2(s.hour) + ':' + pad2(s.minute));
    var lunarText = c.lunar ? '음력 ' + c.lunar.year + '.' + pad2(c.lunar.month) + '.' + pad2(c.lunar.day) + (c.lunar.isLeapMonth ? ' 윤달' : ' 평달') : '—';
    var corrParts = [];
    if (c.trueSolar.applied) {
      corrParts.push(c.region.name + ' 진태양시 ' + signed(c.trueSolar.lonMin, 1) + (c.input.eot ? ' + 균시차 ' + signed(c.trueSolar.eotMin, 1) : ' (균시차 미적용)'));
    } else corrParts.push('경도 보정 없음(표준시)');
    corrParts.push({ jo: '조자시', ya: '야자시', tong: '통자시' }[c.dayBoundaryKey]);
    if (c.input.dst && c.trueSolar.dstApplied) corrParts.push('서머타임 +1시간 적용');
    else if (c.input.dst) corrParts.push('서머타임 보정');
    if (c.input.histStd) corrParts.push(c.trueSolar.histOffsetMin === 510 ? '과거 표준시 +8:30 적용' : '과거 표준시 보정');
    var eff = c.effective;
    corrParts.push('적용 시각 ' + eff.y + '.' + pad2(eff.mo) + '.' + pad2(eff.d) + ' ' + pad2(eff.h) + ':' + pad2(eff.mi));

    var infoHtml =
      '<div class="sh-meta"><span>역림만세력 易林萬歲曆</span><span>' + issueDate + ' 작성</span></div>' +
      '<div class="sh-title"><span class="t-hanja">四柱八字 簡明紙</span><span class="t-ko">역림만세력 간명지</span></div>' +
      '<dl class="sh-info">' +
        '<div class="row"><dt>성명</dt><dd><b>' + esc(nameText) + '</b></dd></div>' +
        '<div class="row"><dt>성별</dt><dd>' + (c.gender === 'male' ? '남' : '여') + ' · 일간 ' + dm.stemH + '(' + dm.stemKo + ') ' + dm.elem + ' ' + dm.yinYang + '</dd></div>' +
        '<div class="row"><dt>양력</dt><dd>' + birthText + '</dd></div>' +
        '<div class="row"><dt>음력</dt><dd>' + lunarText + '</dd></div>' +
        '<div class="row wide"><dt>보정</dt><dd>' + esc(corrParts.join(' · ')) + '</dd></div>' +
      '</dl>';

    var wk = [];
    wk.push('<div class="sh-row head"><div class="sh-label"></div>' + POS.map(function (p) {
      return '<div class="sh-cell"><span class="p-ko">' + p.ko + '</span><span class="p-hj">' + p.hanja + '</span></div>';
    }).join('') + '</div>');
    function cell(fn) { return POS.map(function (pos) { var pl = c.pillars[pos.key]; return '<div class="sh-cell">' + (pl ? fn(pl, pos) : '<span style="color:#978b73">—</span>') + '</div>'; }).join(''); }
    wk.push('<div class="sh-row"><div class="sh-label">천간<small>天干</small></div>' + cell(function (p) {
      return '<span class="s-tg">' + p.tenGodStem + '</span><img class="s-glyph" src="' + CHAR_SRC[p.stemH] + '" alt="' + p.stemH + '"><span class="s-el ' + ELEM_CLASS[p.elemStem] + '">' + p.elemStem + '</span>';
    }) + '</div>');
    wk.push('<div class="sh-row"><div class="sh-label">지지<small>地支</small></div>' + cell(function (p) {
      return '<span class="s-tg">' + p.tenGodBranch + '</span><img class="s-glyph" src="' + CHAR_SRC[p.branchH] + '" alt="' + p.branchH + '"><span class="s-el ' + ELEM_CLASS[p.elemBranch] + '">' + p.elemBranch + '</span>';
    }) + '</div>');
    wk.push('<div class="sh-row"><div class="sh-label">지장간<small>藏干</small></div>' + cell(function (p) {
      return '<ul class="sh-hidden">' + p.hidden.map(function (h) { return '<li><span class="h-h">' + h.hanja + '</span><span class="h-t">' + h.tenGod + '</span></li>'; }).join('') + '</ul>';
    }) + '</div>');
    wk.push('<div class="sh-row"><div class="sh-label">12운성<small>十二運星</small></div>' + cell(function (p) { return '<span class="s-unseong">' + p.unseong.ko + '</span>'; }) + '</div>');
    wk.push('<div class="sh-row"><div class="sh-label">신살<small>神煞</small></div>' + cell(function (p) { return '<div class="sh-shin">' + printShinsal(p.shinsal) + '</div>'; }) + '</div>');

    var max = 1;
    E.ELEMS.forEach(function (e) { if (c.elements[e] > max) max = c.elements[e]; });
    var oh = '<div class="sh-ohaeng"><span class="oh-title">오행 분포</span>' + E.ELEMS.map(function (e) {
      var n = c.elements[e];
      return '<span class="oh-item ' + ELEM_KEY[e] + '"><span>' + e + ' ' + n + '</span><span class="oh-bar"><i style="width:' + Math.round(n / max * 100) + '%"></i></span></span>';
    }).join('') + '<span class="oh-yy">음양 양 ' + c.yinYang['양'] + ' · 음 ' + c.yinYang['음'] + ' · 공망 ' + c.voidBranches.join(' ') + ' (' + c.letterCount + '글자' + (c.input.unknownTime ? ', 시간 미상' : '') + ')</span></div>';

    var luckHtml = '<div class="sh-section-title">大運 <small>' + (lp.forward ? '순행' : '역행') + ' · 대운수 ' + lp.startAge + '세(' + lp.startYears + '년 ' + lp.startMonths + '개월 ' + lp.startDays + '일) · 세는나이 기준</small></div>' +
      '<div class="sh-luck">' + lp.pillars.map(function (p, i) {
        var cls = 'lk' + (i === state.ctx.luckIndex ? ' is-now' : '') + (i === state.luckIndex ? ' is-sel' : '');
        return '<div class="' + cls + '"><span class="lk-age">' + p.age + '세</span><span class="lk-gj">' + p.stemH + p.branchH + '</span><span class="lk-yr">' + p.startYear + '–' + p.endYear + '</span><span class="lk-tg">' + p.tenGodStem + '</span></div>';
      }).join('') + '</div>';

    var sw = state.sewun;
    var seunHtml = '<div class="sh-section-title">歲運 <small>' + sw[0].age + '–' + sw[sw.length - 1].age + '세 (' + sw[0].year + '–' + sw[sw.length - 1].year + ') · ' + lp.pillars[state.luckIndex].stemH + lp.pillars[state.luckIndex].branchH + ' 대운 · 입춘 기준</small></div>' +
      '<div class="sh-segun">' + sw.map(function (s2) {
        return '<div class="sg' + (s2.year === state.ctx.curYear ? ' is-now' : '') + '"><span class="g-yr">' + s2.year + '</span><span class="g-gj">' + s2.stemH + s2.branchH + '</span><span class="g-tg">' + s2.tenGodStem + '/' + s2.tenGodBranch + '</span></div>';
      }).join('') + '</div>';

    var selYearItem = null;
    for (var i = 0; i < sw.length; i++) if (sw[i].year === state.selectedYear) selYearItem = sw[i];
    var yg = selYearItem ? selYearItem.stemH + selYearItem.branchH : '';
    var wolunHtml = '<div class="sh-section-title">月運 <small>' + state.selectedYear + ' ' + yg + '년 · 절기 기준 12달</small></div>' +
      '<div class="sh-wolun">' + state.wolun.map(function (w, idx) {
        var cls = 'wm' + (state.selectedYear === state.ctx.monthYear && idx === state.ctx.monthIndex ? ' is-now' : '');
        return '<div class="' + cls + '"><span class="w-nm">' + w.name + '</span><span class="w-dt">' + w.from + '–' + w.to + '</span><span class="w-gj">' + w.stemH + w.branchH + '</span><span class="w-tg">' + w.tenGodStem + '/' + w.tenGodBranch + '</span></div>';
      }).join('') + '</div>';

    var footHtml = '<div class="sh-foot"><span>계산 기준: 한국천문연구원(KASI) 24절기 절입표 · 음양력 변환 manseryeok v2.0 (MIT) · 브라우저 내 계산</span><span>전통 명리 계산 자료 · 참고용</span></div>';

    sheet.innerHTML = infoHtml + '<div class="sh-wonguk">' + wk.join('') + '</div>' + oh + luckHtml + seunHtml + wolunHtml + footHtml;
  }

  /* ───────── 저장 목록 ───────── */
  function loadSaved() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function persistSaved(arr) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(arr)); return true; }
    catch (e) { setStatus('브라우저 저장소에 저장하지 못했습니다.', true); return false; }
  }
  function savedLabel(input) {
    if (input.name) return input.name;
    var cal = input.calendar === 'lunar' ? '음력 ' : '';
    return '이름 없음 · ' + cal + input.year + '-' + pad2(input.month) + '-' + pad2(input.day);
  }
  function savedMetaText(item) {
    try {
      var c = E.calc(item.input);
      var hanja = ['year', 'month', 'day', 'hour'].map(function (k) { return c.pillars[k] ? c.pillars[k].stemH + c.pillars[k].branchH : '—'; }).join(' ');
      var cal = item.input.calendar === 'lunar' ? '음력 ' : '양력 ';
      return cal + item.input.year + '-' + pad2(item.input.month) + '-' + pad2(item.input.day) + (item.input.unknownTime ? ' 시간 모름' : ' ' + pad2(item.input.hour) + ':' + pad2(item.input.minute)) + ' · ' + (item.input.gender === 'female' ? '여' : '남') + ' · <b>' + hanja + '</b>';
    } catch (e) {
      return item.input.year + '-' + item.input.month + '-' + item.input.day;
    }
  }
  function renderSaved() {
    var list = loadSaved();
    var ul = $('#saved-list');
    $('#saved-empty').hidden = list.length > 0;
    ul.innerHTML = list.map(function (item) {
      return '<li class="saved-item" data-id="' + esc(item.id) + '">' +
        '<div class="saved-main"><span class="saved-name">' + esc(item.label) + '</span><span class="saved-meta">' + savedMetaText(item) + '</span></div>' +
        '<div class="saved-actions">' +
          '<button type="button" class="btn btn-small" data-act="load" data-id="' + esc(item.id) + '">불러오기</button>' +
          '<button type="button" class="btn btn-small btn-ghost" data-act="del" data-id="' + esc(item.id) + '">삭제</button>' +
        '</div></li>';
    }).join('');
  }

  function setStatus(msg, isError) {
    var el = $('#tool-status');
    el.textContent = msg || '';
    el.classList.toggle('is-error', !!isError);
  }

  function doSave() {
    if (!state.chart) return;
    var input = Object.assign({}, state.chart.input);
    var label = savedLabel(input);
    var list = loadSaved();
    var idx = -1;
    for (var i = 0; i < list.length; i++) if (list[i].label === label) { idx = i; break; }
    if (idx >= 0) {
      if (!window.confirm('‘' + label + '’ 이름의 저장된 명식이 있습니다. 새 입력으로 덮어쓸까요?')) return;
      list[idx] = { id: list[idx].id, label: label, savedAt: new Date().toISOString(), input: input };
    } else {
      list.unshift({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), label: label, savedAt: new Date().toISOString(), input: input });
    }
    if (persistSaved(list)) {
      renderSaved();
      setStatus('‘' + label + '’ 명식을 저장했습니다. (' + loadSaved().length + '건)');
    }
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function doCopy() {
    if (!state.chart) return;
    var text = E.buildPrompt(state.chart, { luckIndex: state.luckIndex, sewun: state.sewun, selectedYear: state.selectedYear });
    copyToClipboard(text).then(function (ok) {
      if (ok) setStatus('AI 사주 프롬프트를 복사했습니다. (' + text.length + '자 · 대운 ' + state.chart.luck.pillars[state.luckIndex].age + '세 · ' + state.selectedYear + '년)');
      else setStatus('클립보드에 복사하지 못했습니다. 브라우저 권한을 확인해 주세요.', true);
    });
  }

  /* ───────── 간명지 열기/닫기 ───────── */
  function openPrint() {
    if (!state.chart) return;
    renderPrintSheet(state.chart);
    $('#print-overlay').hidden = false;
    document.documentElement.classList.add('print-open');
    fitSheet();
    $('#print-scroll').scrollTop = 0;
  }
  function closePrint() {
    $('#print-overlay').hidden = true;
    document.documentElement.classList.remove('print-open');
    $('#print-sheet').style.zoom = '';
  }
  function fitSheet() {
    var sc = $('#print-scroll'), sheet = $('#print-sheet');
    if (!sc || !sheet) return;
    var avail = sc.clientWidth - 32;
    var sheetW = 794; /* 210mm @ 96dpi */
    var z = avail < sheetW ? Math.max(0.3, avail / sheetW) : 1;
    sheet.style.zoom = z === 1 ? '' : String(z);
  }

  /* ───────── 초기화 & 이벤트 ───────── */
  function init() {
    buildSelects();
    setInput(DEFAULTS);
    renderSaved();

    $$('input[name="calendar"]').forEach(function (r) { r.addEventListener('change', refreshDayOptions); });
    $('#f-year').addEventListener('change', refreshDayOptions);
    $('#f-year').addEventListener('input', refreshDayOptions);
    $('#f-month').addEventListener('change', refreshDayOptions);
    $('#f-unknown').addEventListener('change', syncUnknown);
    ['#f-region', '#f-eot', '#f-jasi', '#f-dst', '#f-hist'].forEach(function (sel) {
      $(sel).addEventListener('change', syncAdvanced);
    });

    $('#chart-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      computeAndRender(getInput(), true);
    });
    $('#btn-reset').addEventListener('click', function () {
      setInput(DEFAULTS);
      $('#form-error').textContent = '';
      setStatus('');
    });
    $('#btn-reinput').addEventListener('click', function () {
      document.body.classList.remove('is-result');
      $('#result').hidden = true;
      window.scrollTo({ top: 0, behavior: 'auto' });
      var fy = $('#f-year'); if (fy && fy.focus) fy.focus({ preventScroll: true });
    });

    $('#btn-copy').addEventListener('click', doCopy);
    $('#btn-save').addEventListener('click', doSave);
    $('#btn-print').addEventListener('click', openPrint);
    $('#btn-print-close').addEventListener('click', closePrint);
    $('#btn-print-do').addEventListener('click', function () { window.print(); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !$('#print-overlay').hidden) closePrint();
    });
    window.addEventListener('resize', fitSheet);
    window.addEventListener('beforeprint', function () { if (state.chart) { renderPrintSheet(state.chart); fitSheet(); } });

    $('#saved-list').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-act]');
      if (!btn) return;
      var id = btn.getAttribute('data-id');
      var list = loadSaved();
      var item = null;
      for (var i = 0; i < list.length; i++) if (list[i].id === id) item = list[i];
      if (!item) return;
      if (btn.getAttribute('data-act') === 'load') {
        setInput(item.input);
        if (computeAndRender(getInput(), true)) setStatus('‘' + item.label + '’ 명식을 불러왔습니다.');
      } else if (btn.getAttribute('data-act') === 'del') {
        if (!window.confirm('‘' + item.label + '’ 명식을 삭제할까요?')) return;
        persistSaved(list.filter(function (x) { return x.id !== id; }));
        renderSaved();
        setStatus('‘' + item.label + '’ 명식을 삭제했습니다.');
      }
    });

    /* 첫 화면은 입력 폼만 보여준다 — 기본 만세력 결과표는 자동 계산하지 않는다. */
    document.body.classList.remove('is-result');
    $('#result').hidden = true;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
