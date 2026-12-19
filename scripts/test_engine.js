const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.resolve(__dirname, '..');
const ctx = { console, Date, Math, Map, Set, RangeError, TypeError, Error, Number, Array, Object, String, Boolean, JSON, isFinite, parseFloat, parseInt };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'site/js/vendor/manseryeok.bundle.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'site/js/engine.js'), 'utf8'), ctx);
const E = ctx.YeokrimEngine, M = ctx.Manseryeok;
let pass = 0, fail = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++; else { fail++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); }
}
function four(c) { return ['year','month','day','hour'].map(k => c.pillars[k] ? c.pillars[k].stemH + c.pillars[k].branchH : '—'); }
function base(over) { return Object.assign({ gender:'male', calendar:'solar', year:1982, month:4, day:22, hour:14, minute:45, regionId:'none' }, over); }

// 1) 필수 케이스: 1982-04-22 14:45 남
{
  const c = E.calc(base({ name:'테스트' }));
  eq('1982 vier', four(c), ['壬戌','甲辰','乙亥','癸未']);
  eq('1982 luck', c.luck.pillars.slice(0,6).map(p => p.age + ' ' + p.stemH + p.branchH), ['5 乙巳','15 丙午','25 丁未','35 戊申','45 己酉','55 庚戌']);
  eq('1982 forward', c.luck.forward, true);
  const cc = E.currentContext(c, Date.UTC(2026, 5, 1, 3, 0));
  eq('1982 age2026', cc.curAge, 45);
  eq('1982 luck2026', c.luck.pillars[cc.luckIndex].stemH + c.luck.pillars[cc.luckIndex].branchH, '己酉');
  // 서울 진태양시
  const s = E.calc(base({ regionId:'seoul' }));
  eq('seoul vier', four(s), ['壬戌','甲辰','乙亥','癸未']);
  eq('seoul effective', [s.effective.h, s.effective.mi], [14, 14]);
  // 시간 모름
  const u = E.calc(base({ unknownTime:true }));
  eq('unknown hour null', u.pillars.hour, null);
  eq('unknown 3 pillars', four(u).slice(0,3), ['壬戌','甲辰','乙亥']);
}
// 2) 음력 입력
{
  const c = E.calc(base({ calendar:'lunar', year:1982, month:3, day:29 }));
  eq('lunar->solar', [c.solar.y, c.solar.mo, c.solar.d], [1982,4,22]);
  eq('lunar vier', four(c), ['壬戌','甲辰','乙亥','癸未']);
  const c2 = E.calc(base({ calendar:'lunar', year:2020, month:4, day:1, leap:true, hour:10 }));
  eq('lunar leap->solar', [c2.solar.y, c2.solar.mo, c2.solar.d], [2020,5,23]);
}
// 3) 절입일 경계: 2024 입춘
{
  const t = M.__require('astro/solar-terms');
  const lc = t.getSolarTerm(2024, 2).date.getTime(); // UTC ms
  const k = new Date(lc + 9 * 3600e3);
  const y = k.getUTCFullYear(), mo = k.getUTCMonth() + 1, d = k.getUTCDate(), h = k.getUTCHours(), mi = k.getUTCMinutes();
  const before = new Date(lc - 2 * 60000 + 9 * 3600e3); // 절입 2분 전, KST 벽시계 성분
  const after = new Date(lc + 2 * 60000 + 9 * 3600e3);
  const fmt = dt => ({ year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate(), hour: dt.getUTCHours(), minute: dt.getUTCMinutes() });
  const b = E.calc(base(Object.assign({ gender:'female' }, fmt(before))));
  const a = E.calc(base(Object.assign({ gender:'female' }, fmt(after))));
  console.log('입춘 2024 KST', k.toISOString().slice(0, 16), 'before', four(b)[0], b.pillars.year.stemH + b.pillars.year.branchH, 'after', four(a)[0]);
  eq('lichun before year', b.pillars.year.stemH + b.pillars.year.branchH, '癸卯');
  eq('lichun after year', a.pillars.year.stemH + a.pillars.year.branchH, '甲辰');
  eq('lichun before month 丑', b.pillars.month.branchH, '丑');
  eq('lichun after month 寅', a.pillars.month.branchH, '寅');
  // 절입 1분 전후가 2분 차이면 시주는 같은 申시 근처인지 확인 (17:30)
  // 2024 청명(4월) 경계: 월주 卯 -> 辰
  const cm = t.getSolarTerm(2024, 6).date.getTime();
  const cmk = new Date(cm + 9 * 3600e3);
  console.log('청명 2024 KST', cmk.toISOString().slice(0, 16));
  const mb = E.calc(base({ gender:'female', year:2024, month: cmk.getUTCMonth()+1, day: cmk.getUTCDate(), hour: cmk.getUTCHours(), minute: cmk.getUTCMinutes() - 3 < 0 ? 0 : cmk.getUTCMinutes() - 3 }));
  const ma = E.calc(base({ gender:'female', year:2024, month: cmk.getUTCMonth()+1, day: cmk.getUTCDate(), hour: cmk.getUTCHours(), minute: cmk.getUTCMinutes() + 3 }));
  eq('cheongmyeong before month', mb.pillars.month.branchH, '卯');
  eq('cheongmyeong after month', ma.pillars.month.branchH, '辰');
}
// 4) 자시 경계 (2024-03-10 23:30) — manseryeok README 기준
{
  const in23 = { year:2024, month:3, day:10, hour:23, minute:30, regionId:'none' };
  const jo = E.calc(base(Object.assign({}, in23, { dayBoundary:'jo' })));
  const ya = E.calc(base(Object.assign({}, in23, { dayBoundary:'ya' })));
  const tong = E.calc(base(Object.assign({}, in23, { dayBoundary:'tong' })));
  eq('jo day/hour', [jo.pillars.day.stemKo + jo.pillars.day.branchKo, jo.pillars.hour.stemKo + jo.pillars.hour.branchKo], ['계유','임자']);
  eq('ya day/hour', [ya.pillars.day.stemKo + ya.pillars.day.branchKo, ya.pillars.hour.stemKo + ya.pillars.hour.branchKo], ['계유','갑자']);
  eq('tong day/hour', [tong.pillars.day.stemKo + tong.pillars.day.branchKo, tong.pillars.hour.stemKo + tong.pillars.hour.branchKo], ['갑술','갑자']);
  // 00:30 은 세 관법 모두 다음날(계유일) 자시
  const in00 = E.calc(base({ year:2024, month:3, day:11, hour:0, minute:30, regionId:'none', dayBoundary:'tong' }));
  eq('00:30 day', in00.pillars.day.stemKo + in00.pillars.day.branchKo, '갑술');
  console.log('자시 23:30 jo/ya/tong:', four(jo), four(ya), four(tong));
}
// 5) 서머타임 / 과거 표준시
{
  const off = E.calc(base({ year:1988, month:6, day:15, hour:15, minute:0, regionId:'none', dst:false }));
  const on = E.calc(base({ year:1988, month:6, day:15, hour:15, minute:0, regionId:'none', dst:true }));
  eq('dst off hour 申', off.pillars.hour.branchH, '申');
  eq('dst on hour 15:00→14:00 未', on.pillars.hour.branchH, '未');
  eq('dst effective', [on.effective.h, on.effective.mi], [14, 0]);
  const w = E.calc(base({ year:1988, month:12, day:15, hour:14, minute:0, regionId:'none', dst:true }));
  eq('dst winter no shift', [w.effective.h, w.effective.mi], [14, 0]);
  // 1955-06-15: 표준시 +8:30 & DST → civil 9:30 → shift -30
  const h55 = E.calc(base({ year:1955, month:6, day:15, hour:14, minute:0, regionId:'none', dst:true, histStd:true }));
  eq('1955 eff', [h55.effective.h, h55.effective.mi], [13, 30]);
  const h55b = E.calc(base({ year:1955, month:6, day:15, hour:14, minute:0, regionId:'none', dst:false, histStd:true }));
  eq('1955 no dst eff', [h55b.effective.h, h55b.effective.mi], [14, 30]);
}
// 6) 12운성 표 검산 + 신살 일부
{
  const U = E._internal.unseongOf;
  eq('unseong 甲亥', U('甲','亥').ko, '장생');
  eq('unseong 甲子', U('甲','子').ko, '목욕');
  eq('unseong 乙午', U('乙','午').ko, '장생');
  eq('unseong 丙寅', U('丙','寅').ko, '장생');
  eq('unseong 壬申', U('壬','申').ko, '장생');
  eq('unseong 癸卯', U('癸','卯').ko, '장생');
  eq('unseong 庚巳', U('庚','巳').ko, '장생');
  eq('unseong 丁酉', U('丁','酉').ko, '장생');
  const c = E.calc(base({}));
  // 乙亥년? no. 壬戌 year, 甲辰 month, 乙亥 day, 癸未 hour
  eq('shin year', c.pillars.year.shinsal.includes('화개'), true);
  eq('shin hour 화개(day 亥 group)', c.pillars.hour.shinsal.includes('화개'), true);
  eq('shin day 도화(day 亥 → 子? no)', c.pillars.day.shinsal.includes('도화'), false);
  eq('shin void', c.voidBranches, ['申','酉']);
  // 子 day 申 branch → 천을귀인 (乙己 子申? day stem 乙 → 子申)
  const c2 = E.calc(base({ year:2000, month:1, day:5, hour:10 }));
  console.log('sample', four(c2), c2.pillars.day.stemH, c2.pillars.year.shinsal.join(','), '|', c2.pillars.month.shinsal.join(','), '|', c2.pillars.day.shinsal.join(','), '|', c2.pillars.hour.shinsal.join(','));
}
// 7) 세운/월운 구조
{
  const c = E.calc(base({}));
  const sw = E.sewunForLuck(c, 4);
  eq('sewun 2026', [sw[0].year, sw[0].stemH + sw[0].branchH], [2026, '丙午']);
  eq('sewun len', sw.length, 10);
  const wl = E.wolunForYear(c, 2026);
  eq('wolun len', wl.length, 12);
  eq('wolun m1', [wl[0].name, wl[0].stemH + wl[0].branchH], ['寅월', '庚寅']);
  eq('wolun m12', [wl[11].name, wl[11].stemH + wl[11].branchH], ['丑월', '辛丑']);
  // 월운 2026년 1월(축월)은 2026 사주년의 12번째 달이 아니라 2025 사주년의 12번째 달
  const wl2025 = E.wolunForYear(c, 2025);
  eq('wolun 2025 m12', [wl2025[11].name, wl2025[11].stemH + wl2025[11].branchH], ['丑월', '己丑']);
}
console.log('PASS', pass, 'FAIL', fail);
process.exit(fail ? 1 : 0);
