const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8');
const dom = new JSDOM(html, { url: 'https://yeokrim-manse.pages.dev/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.eval(fs.readFileSync(path.join(root, 'site/js/vendor/manseryeok.bundle.js'), 'utf8'));
w.eval(fs.readFileSync(path.join(root, 'site/js/engine.js'), 'utf8'));
w.eval(fs.readFileSync(path.join(root, 'site/js/app.js'), 'utf8'));
setTimeout(() => run(), 50);
function run() {
const d = w.document;
const $ = s => d.querySelector(s);
function assert(name, cond, extra) { console.log((cond ? 'OK ' : 'FAIL ') + name + (cond ? '' : ' :: ' + (extra || ''))); if (!cond) process.exitCode = 1; }
assert('init shows form view only (no default chart)', $('#result').hidden === true && !d.body.classList.contains('is-result'), 'result should stay hidden at init');
assert('default year select 1990', $('#f-year').value === '1990');
console.log('summary default:', $('#summary-card').textContent.replace(/\s+/g, ' ').slice(0, 200));
// fill 1982-04-22 14:45 male
$('#f-name').value = '테스트';
$('#f-year').value = '1982'; $('#f-year').dispatchEvent(new w.Event('change'));
$('#f-month').value = '4'; $('#f-month').dispatchEvent(new w.Event('change'));
$('#f-day').value = '22';
$('#f-hour').value = '14';
$('#f-minute').value = '45';
$('#chart-form').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
assert('submit switches to result view', $('#result').hidden === false && d.body.classList.contains('is-result'), 'view not switched');
const sum = $('#summary-card').textContent.replace(/\s+/g, ' ');
console.log('SUMMARY:', sum);
const wk = $('#wonguk-body').textContent.replace(/\s+/g, ' ');
console.log('WONGUK:', wk.slice(0, 400));
const luck = $('#luck-body').textContent.replace(/\s+/g, ' ');
console.log('LUCK:', luck.slice(0, 500));
const imgs = [...d.querySelectorAll('#wonguk-body img')].map(i => i.getAttribute('src'));
console.log('glyph imgs', imgs.length, imgs.slice(0,4));
assert('8 main glyphs', imgs.length === 8, imgs.length);
assert('has 壬戌 etc', wk.includes('정인') && wk.includes('겁재'), '');
assert('luck has 45세', luck.includes('45세'), '');
assert('luck selected index', d.querySelector('.luck-cell.is-selected').getAttribute('data-luck') === '4');
assert('selected year 2026', d.querySelector('.year-cell.is-selected').getAttribute('data-year') === '2026', d.querySelector('.year-cell.is-selected') && d.querySelector('.year-cell.is-selected').getAttribute('data-year'));
console.log('PRINT:', $('#print-sheet').textContent.replace(/\s+/g, ' ').slice(0, 300));
assert('print sheet has info', $('#print-sheet').textContent.includes('1982.04.22') && $('#print-sheet').querySelectorAll('img.s-glyph').length === 8);
// click luck idx 2
d.querySelector('[data-luck="2"]').dispatchEvent(new w.Event('click', { bubbles: true }));
assert('luck select 25세', d.querySelector('.luck-cell.is-selected').getAttribute('data-luck') === '2');
console.log('sewun after luck2:', [...d.querySelectorAll('.year-cell')].map(e => e.getAttribute('data-year')).join(','));
// click year 2010
const yc = d.querySelector('[data-year="2010"]'); yc.dispatchEvent(new w.Event('click', { bubbles: true }));
assert('year select 2010', d.querySelector('.year-cell.is-selected').getAttribute('data-year') === '2010');
console.log('wolun after 2010:', [...d.querySelectorAll('.month-cell .mc-ganji')].map(e => e.textContent).join(' '));
// save
w.confirm = () => true;
$('#btn-save').dispatchEvent(new w.Event('click', { bubbles: true }));
console.log('status:', $('#tool-status').textContent);
console.log('saved list:', $('#saved-list').textContent.replace(/\s+/g, ' ').slice(0, 200));
assert('saved in localStorage', (w.localStorage.getItem('yeokrim.saved.v1') || '').includes('테스트'));
// region select + lunar
$('#f-region').value = 'seoul'; $('#f-region').dispatchEvent(new w.Event('change'));
console.log('adv summary:', $('#adv-summary').textContent);
$('#chart-form').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
console.log('SEOUL SUMMARY:', $('#summary-card').textContent.replace(/\s+/g, ' ').slice(0, 300));
// re-input button -> back to form view
$('#btn-reinput').dispatchEvent(new w.Event('click', { bubbles: true }));
assert('reinput returns to form view', $('#result').hidden === true && !d.body.classList.contains('is-result'), 'reinput failed');
// reset
$('#btn-reset').dispatchEvent(new w.Event('click', { bubbles: true }));
assert('reset -> 1990', $('#f-year').value === '1990');
// lunar invalid leap
$('#f-year').value = '1982'; $('#f-year').dispatchEvent(new w.Event('change'));
$('#f-month').value = '3'; $('#f-month').dispatchEvent(new w.Event('change'));
d.querySelector('input[name="calendar"][value="lunar"]').checked = true;
d.querySelector('input[name="calendar"][value="lunar"]').dispatchEvent(new w.Event('change'));
$('#f-leap').checked = true; $('#f-day').value = '29';
$('#chart-form').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
console.log('FORM ERROR (leap):', $('#form-error').textContent);
assert('invalid leap message', $('#form-error').textContent.includes('윤'), '');
$('#f-leap').checked = false;
$('#chart-form').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
console.log('LUNAR SUMMARY:', $('#summary-card').textContent.replace(/\s+/g, ' ').slice(0, 300));
assert('lunar converts to 04-22', $('#summary-card').textContent.includes('4월 22일'));
// unknown time
$('#f-unknown').checked = true; $('#f-unknown').dispatchEvent(new w.Event('change'));
$('#chart-form').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
console.log('UNKNOWN:', $('#summary-card').textContent.replace(/\s+/g, ' ').slice(0, 260));
assert('unknown time shows 時間未知', $('#wonguk-body').textContent.includes('時間未知'));
// print overlay open/close
$('#btn-print').dispatchEvent(new w.Event('click', { bubbles: true }));
assert('overlay open', $('#print-overlay').hidden === false);
$('#btn-print-close').dispatchEvent(new w.Event('click', { bubbles: true }));
assert('overlay closed', $('#print-overlay').hidden === true);
console.log('DONE');
}
