// 第68轮验证：折算系数弹窗拆分为三个 Tab（输入未命中系数 / 输入命中系数 / 输出系数）
// 第68轮-fix1：三个 Tab 改用 JSON 结构数据（deepseek_v41_flash_factors.json：9/9/24 条）渲染
const fs = require('fs');
const { JSDOM } = require('jsdom');

let pass = 0, fail = 0;
const ok = (c, msg) => { c ? (pass++, console.log('  ✓ ' + msg)) : (fail++, console.log('  ✗ ' + msg)); };
const section = (t) => console.log('\n== ' + t + ' ==');

const html = fs.readFileSync(__dirname + '/../prototype/wallet.html', 'utf8');
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/wallet.html?tab=package' });
const w = dom.window;
const d = w.document;

w.eval("openDetail('pkg-fd7bdf8czadffz4b08zba08zd0f1891aa1fd')");
w.eval("openRulePreview('factors')");

section('1. Tab 结构');
const bar = d.getElementById('factor-tab-bar');
ok(!!bar, '存在 factor-tab-bar 容器');
const tabs = Array.from(d.querySelectorAll('.factor-tab'));
ok(tabs.length === 3, '三个 Tab 按钮,实得 ' + tabs.length);
ok(tabs.map(t => t.dataset.factorTab).join(',') === 'miss,hit,output', 'Tab data 顺序 = miss,hit,output');
ok(tabs.map(t => t.textContent.trim()).join(',') === '输入未命中系数,输入命中系数,输出系数', 'Tab 文案正确');
ok(tabs[0].classList.contains('active'), '默认激活第一个 Tab（输入未命中系数）');

section('2. Tab 1 输入未命中系数（JSON 9 条）');
let table = d.getElementById('factor-tab-body').querySelector('table');
let th = Array.from(table.querySelectorAll('thead th')).map(x => x.textContent.trim());
ok(th.join('|') === '输入长度区间|Cache 命中区间|输入未命中系数', 'Tab1 表头正确,实得 ' + th.join('|'));
let rows = table.querySelectorAll('tbody tr');
ok(rows.length === 9, 'Tab1 共 9 行（原表粒度）,实得 ' + rows.length);
let r0 = Array.from(rows[0].querySelectorAll('td')).map(x => x.textContent.trim());
ok(r0[0] === '0 ~ 128K' && r0[1] === '0% ~ 60%' && r0[2] === '12', 'Tab1 首行 = 0~128K / 0%~60% / 12,实得 ' + r0.join(' | '));
ok(Array.from(rows[0].querySelectorAll('td')).length === 3, 'Tab1 行只有 3 列（无输出长度列）');
let r8 = Array.from(rows[8].querySelectorAll('td')).map(x => x.textContent.trim());
ok(r8[0] === '256K+' && r8[1] === '90%+' && r8[2] === '18', 'Tab1 末行 = 256K+ / 90%+ / 18,实得 ' + r8.join(' | '));

section('3. Tab 2 输入命中系数（JSON 9 条）');
w.eval("switchFactorTab('hit')");
table = d.getElementById('factor-tab-body').querySelector('table');
th = Array.from(table.querySelectorAll('thead th')).map(x => x.textContent.trim());
ok(th.join('|') === '输入长度区间|Cache 命中区间|输入命中系数', 'Tab2 表头正确,实得 ' + th.join('|'));
rows = table.querySelectorAll('tbody tr');
ok(rows.length === 9, 'Tab2 共 9 行,实得 ' + rows.length);
r0 = Array.from(rows[0].querySelectorAll('td')).map(x => x.textContent.trim());
ok(r0[2] === '1', 'Tab2 首行系数 = 1,实得 ' + r0[2]);
ok(Array.from(rows[6].querySelectorAll('td')).map(x => x.textContent.trim())[2] === '2', 'Tab2 第7行(256K+/0~60%) = 2');
ok(d.querySelector('.factor-tab[data-factor-tab="hit"]').classList.contains('active'), 'hit Tab 激活');
ok(!d.querySelector('.factor-tab[data-factor-tab="miss"]').classList.contains('active'), 'miss Tab 取消激活');

section('4. Tab 3 输出系数（JSON 24 条）');
w.eval("switchFactorTab('output')");
table = d.getElementById('factor-tab-body').querySelector('table');
th = Array.from(table.querySelectorAll('thead th')).map(x => x.textContent.trim());
ok(th.join('|') === '输入长度区间|Cache 命中区间|输出长度区间|输出系数', 'Tab3 表头含输出长度区间,实得 ' + th.join('|'));
rows = table.querySelectorAll('tbody tr');
ok(rows.length === 24, 'Tab3 共 24 行（4输入×3命中×2输出）,实得 ' + rows.length);
r0 = Array.from(rows[0].querySelectorAll('td')).map(x => x.textContent.trim());
ok(r0[0] === '0 ~ 32K' && r0[1] === '90%+' && r0[2] === '0 ~ 1K' && r0[3] === '200', 'Tab3 首行 = 0~32K/90%+/0~1K/200,实得 ' + r0.join(' | '));
const rlast = Array.from(rows[23].querySelectorAll('td')).map(x => x.textContent.trim());
ok(rlast[0] === '128K+' && rlast[2] === '1K+' && rlast[3] === '8500', 'Tab3 末行 = 128K+/1K+/8500,实得 ' + rlast.join(' | '));

section('5. 关闭/重开状态');
w.eval("closeRulePreview()");
w.eval("openRulePreview('factors')");
ok(d.getElementById('factor-tab-body').querySelector('table') !== null, '重开因子弹窗正常渲染');
ok(d.querySelector('.factor-tab[data-factor-tab="miss"]').classList.contains('active'), '重开后默认回到第一个 Tab');

section('6. SLO 弹窗不受影响');
w.eval("openRulePreview('slo')");
ok(d.getElementById('rule-title').textContent === 'SLO 赔付规则', 'SLO 预览标题正常');
ok(!d.getElementById('factor-tab-bar'), 'SLO 弹窗无 factor tab bar');

console.log('\n结果: ' + pass + ' 通过, ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
