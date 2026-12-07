// 第62轮测试：后台账户详情页 › 工作组 Tab
// 覆盖：账户详情页结构 / Tab 行 / 工作组列表 / code 校验 / 创建弹窗 / 编辑页（仅 fallback）
// 跑法：node tests/test-this-round-r62.js
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'prototype', 'admin-workgroups.html');
const html = fs.readFileSync(FILE, 'utf8');

let pass = 0, fail = 0;
const failures = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; failures.push(name + (extra ? ' — ' + extra : '')); console.log('  ✗ ' + name + (extra ? ' — ' + extra : '')); }
}
function eq(name, actual, expected) {
  ok(name, actual === expected, 'got ' + JSON.stringify(actual) + ', want ' + JSON.stringify(expected));
}
function section(t) { console.log('\n== ' + t + ' =='); }

const vc = new VirtualConsole();
vc.on('jsdomError', () => {});
const dom = new JSDOM(html, { runScripts: 'dangerously', virtualConsole: vc, url: 'https://alanqh.github.io/tpm-bao/admin-workgroups.html', pretendToBeVisual: true });
const { window } = dom;
const doc = window.document;
const $ = id => doc.getElementById(id);

const alerts = [];
window.alert = msg => alerts.push(String(msg));
window.confirm = () => true;

// const/let 声明不会挂到 window 上（只有 function 声明会），用 eval 取全局词法绑定
const G = expr => window.eval(expr);
const wgs = () => G('workgroups');

section('1. 页面基础结构');
eq('页面标题', doc.title, '后台-账户详情-工作组');
ok('jsdom 执行 JS 无异常，workgroups 存在', Array.isArray(wgs()));
ok('原型导航存在', !!doc.querySelector('.switcher-tab'));
const navLinks = [...doc.querySelectorAll('.switcher-tab')].map(a => a.textContent.trim());
ok('导航含工作组自身入口', navLinks.some(t => t.includes('工作组')), navLinks.join(' | '));
ok('导航自身标记 active', !!doc.querySelector('.switcher-tab.active'));

section('2. 账户详情页头部');
ok('账户ID 展示正确', doc.body.textContent.includes('d7g9059719ns73b5t5d0'));
ok('账户名称展示 个人', doc.body.textContent.includes('账户名称') && doc.body.textContent.includes('个人'));
ok('账户状态 pill 存在', !!$('acc-status-pill'));
eq('账户状态初始为启用', $('acc-status-pill').textContent.trim(), '启用');
ok('账户状态开关存在', !!$('acc-status-toggle'));
ok('品牌字标 硅基流动', doc.body.textContent.includes('硅基流动'));
ok('无 SF 方块假 logo 残留', !doc.body.textContent.includes('SF'));

section('3. Tab 行');
const tabs = [...doc.querySelectorAll('.acc-tab')];
eq('Tab 数量 8 个', tabs.length, 8);
const tabTexts = tabs.map(t => t.textContent.replace(/\s+/g, ''));
['基础信息', '财务信息', '费用明细', '用量信息', '钱包操作', '特殊Ratelimit配置', '用量等级', '工作组']
  .forEach(name => ok('含 Tab「' + name + '」', tabTexts.includes(name), tabTexts.join(' | ')));
eq('默认只有 1 个 active', tabs.filter(t => t.classList.contains('active')).length, 1);
ok('active 的是工作组 Tab', $('tab-wg').classList.contains('active'));

section('4. 工作组列表');
const rows = () => [...$('wg-tbody').querySelectorAll('tr')];
eq('初始 3 行数据', rows().length, 3);
ok('列表中不含 wg-default', !wgs().some(w => w.code === 'wg-default'), wgs().map(w=>w.code).join(','));
const shownCodes = rows().map(tr => tr.querySelectorAll('td')[1].textContent.trim());
const shownTimes = rows().map(tr => tr.querySelectorAll('td')[3].textContent.trim());
ok('列表按创建时间逆序（新→旧）',
   shownTimes.every((t, i) => i === 0 || shownTimes[i-1] >= t), shownTimes.join(' | '));
eq('首行为最新 wg-research', shownCodes[0], 'wg-research');
eq('末行为最旧 wg-growth', shownCodes[shownCodes.length-1], 'wg-growth');
const codes = wgs().map(w => w.code);
ok('所有 code 以 wg 开头', codes.every(c => /^wg/.test(c)), codes.join(','));
ok('实体 ID 均以 wg_ 开头', wgs().every(w => /^wg_/.test(w.id)));
eq('列表表头 5 列', doc.querySelectorAll('thead th').length, 5);
const thTexts = [...doc.querySelectorAll('thead th')].map(t => t.textContent.trim());
['实体 ID', 'code', 'Fallback 到 Serverless', '创建时间', '操作']
  .forEach(name => ok('含表头「' + name + '」', thTexts.includes(name), thTexts.join(' | ')));
ok('fallback 有开启状态行', $('wg-tbody').innerHTML.includes('开启'));
ok('fallback 有关闭状态行', $('wg-tbody').innerHTML.includes('关闭'));
ok('空态默认隐藏', $('wg-empty').classList.contains('hidden'));
ok('列表区有创建工作组按钮', /创建工作组/.test($('wg-list-view').textContent));
ok('code 列可点击进入编辑', /openEdit\(/.test($('wg-tbody').innerHTML));

section('5. code 校验 validateCode');
const v = window.validateCode;
eq('空值报错', v(''), '请填写工作组 code。');
eq('全空白报错', v('   '), '请填写工作组 code。');
eq('大写报错', v('WG-foo'), 'code 只能使用小写字母。');
eq('不以 wg 开头报错', v('test-foo'), 'code 必须以 wg 开头。');
eq('含下划线报错', v('wg_foo'), 'code 只能包含小写字母、数字和连字符。');
eq('含空格报错', v('wg fo'), 'code 只能包含小写字母、数字和连字符。');
eq('仅 wg 报错', v('wg'), 'code 在 wg 之后至少需要 1 个字符。');
eq('连字符结尾报错', v('wg-foo-'), 'code 不能以连字符结尾。');
eq('超长报错', v('wg-' + 'a'.repeat(31)), 'code 不能超过 32 个字符。');
eq('合法 wg-marketing', v('wg-marketing'), null);
eq('合法 wg123', v('wg123'), null);
eq('合法恰 32 字符', v('wg' + 'a'.repeat(30)), null);
eq('前后空格 trim 后合法', v('  wg-abc  '), null);

section('6. 创建弹窗');
const modal = $('modal-create-wg');
ok('弹窗初始隐藏', modal.classList.contains('hidden'));
window.openCreateWgModal();
ok('打开后移除 hidden', !modal.classList.contains('hidden'));
ok('打开后加 flex', modal.classList.contains('flex'));
eq('code 输入框清空', $('create-code').value, '');
eq('fallback 默认开启', $('create-fallback').checked, true);
ok('fallback 文案同步为开启', $('create-fallback-text').textContent.includes('开启'));
$('create-fallback').checked = false;
window.syncCreateFallbackText();
ok('fallback 文案同步为关闭', $('create-fallback-text').textContent.includes('关闭'));
ok('错误提示初始隐藏', $('create-error').classList.contains('hidden'));

$('create-code').value = 'bad-code';
window.confirmCreateWg();
eq('非法 code 不新增', wgs().length, 3);
ok('非法 code 显示错误', !$('create-error').classList.contains('hidden'));
ok('错误信息含「必须以 wg 开头」', $('create-error').textContent.includes('必须以 wg 开头'), $('create-error').textContent);
ok('非法 code 时弹窗保持打开', !modal.classList.contains('hidden'));

$('create-code').value = 'wg-marketing';
window.confirmCreateWg();
eq('重复 code 不新增', wgs().length, 3);
ok('重复 code 提示已存在', $('create-error').textContent.includes('已存在'), $('create-error').textContent);

$('create-code').value = 'wg-newteam';
$('create-fallback').checked = true;
const before = wgs().length;
window.confirmCreateWg();
eq('合法 code 新增 1 条', wgs().length, before + 1);
const created = wgs()[wgs().length - 1];
eq('新建 code 正确', created.code, 'wg-newteam');
eq('新建 fallback 正确', created.fallback, true);
ok('新建实体 ID 以 wg_ 开头', /^wg_/.test(created.id));
ok('新建有时间戳', /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(created.createdAt), created.createdAt);
ok('弹窗已关闭', modal.classList.contains('hidden'));
eq('列表刷新为 4 行', rows().length, 4);
ok('列表含新建 code', $('wg-tbody').innerHTML.includes('wg-newteam'));
ok('创建有成功提示', alerts.some(a => a.includes('已创建工作组')), alerts.join(' / '));

window.openCreateWgModal();
window.closeCreateWgModal();
ok('关闭后重新隐藏', modal.classList.contains('hidden'));

section('7. 编辑页（仅可改 fallback）');
const target = wgs()[0];
window.openEdit(target.id);
eq('进入编辑页 editingId', G('editingId'), target.id);
ok('列表视图隐藏', $('wg-list-view').classList.contains('hidden'));
ok('编辑视图显示', !$('wg-edit-view').classList.contains('hidden'));
eq('编辑页 实体ID 回填', $('edit-id').textContent, target.id);
eq('编辑页 code 回填', $('edit-code').textContent, target.code);
eq('编辑页 fallback 回填', $('edit-fallback').checked, target.fallback);
ok('编辑页 code 有锁标记', /创建后不可修改/.test($('wg-edit-view').textContent));
ok('编辑页无 code 输入框', !$('wg-edit-view').querySelector('input#edit-code'));
eq('编辑页只有一个 input', $('wg-edit-view').querySelectorAll('input').length, 1);
eq('编辑页唯一 input 是 fallback', $('wg-edit-view').querySelector('input').id, 'edit-fallback');

$('edit-fallback').checked = !target.fallback;
window.onEditFallbackChange();
const onNow = $('edit-fallback').checked;
eq('开关标题联动', $('edit-fallback-title').textContent, onNow ? '开启' : '关闭');
ok('开关描述联动', onNow ? $('edit-fallback-desc').textContent.includes('降级') : $('edit-fallback-desc').textContent.includes('429'));

const flipped = $('edit-fallback').checked;
window.confirmEditWg();
eq('保存后 fallback 落库', target.fallback, flipped);
eq('保存后回列表', G('editingId'), null);
ok('保存后列表视图恢复', !$('wg-list-view').classList.contains('hidden'));
ok('保存后编辑视图隐藏', $('wg-edit-view').classList.contains('hidden'));
ok('保存有提示', alerts.some(a => a.includes('已保存工作组')), alerts.join(' / '));
ok('列表反映新的 fallback', $('wg-tbody').innerHTML.includes(flipped ? '开启' : '关闭'));

const t2 = wgs()[1];
const origFlag = t2.fallback;
window.openEdit(t2.id);
$('edit-fallback').checked = !origFlag;
window.backToList();
eq('取消不落库', t2.fallback, origFlag);

section('8. Tab 切换');
window.switchTab('basic');
ok('切到基础信息：工作组列表隐藏', $('wg-list-view').classList.contains('hidden'));
ok('切到基础信息：占位显示', !$('tab-placeholder').classList.contains('hidden'));
ok('占位文案含 Tab 名', $('tab-placeholder-text').textContent.includes('基础信息'), $('tab-placeholder-text').textContent);
eq('active 转移至基础信息', doc.querySelector('.acc-tab.active').textContent.replace(/\s+/g, ''), '基础信息');

window.switchTab('wg');
ok('切回工作组：列表显示', !$('wg-list-view').classList.contains('hidden'));
ok('切回工作组：占位隐藏', $('tab-placeholder').classList.contains('hidden'));
ok('切回工作组：active 回到工作组', $('tab-wg').classList.contains('active'));
eq('切回后仍是 1 个 active', tabs.filter(t => t.classList.contains('active')).length, 1);

window.switchTab('ratelimit');
ok('切到 ratelimit 占位文案正确', $('tab-placeholder-text').textContent.includes('特殊 Ratelimit 配置'), $('tab-placeholder-text').textContent);

section('9. 账户状态开关');
$('acc-status-toggle').checked = false;
window.toggleAccStatus();
eq('停用后 pill 文案', $('acc-status-pill').textContent.trim(), '停用');
ok('停用后 pill 变灰', $('acc-status-pill').className.includes('bg-slate-400'));
$('acc-status-toggle').checked = true;
window.toggleAccStatus();
eq('恢复启用 pill 文案', $('acc-status-pill').textContent.trim(), '启用');


section('11. 开关可点击性（防止 slider 吃事件）');
// 所有 toggle 的 input 必须铺满轨道，slider 必须 pointer-events:none
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
ok('slider 设了 pointer-events:none', /\.toggle \.slider\{[^}]*pointer-events:none/.test(css.replace(/\n/g,'').replace(/ /g,'')) || /pointer-events:none/.test(css));
ok('input 不再是 0x0 塌陷', !/\.toggle input\{opacity:0;width:0;height:0/.test(css.replace(/\n/g,'')));
const cssFlat = css.replace(/\n/g,'').replace(/\s+/g,'');
ok('input 铺满轨道（position:absolute + inset:0 + 100%）',
   /\.toggleinput\{position:absolute/.test(cssFlat) && /\.toggleinput\{[^}]*inset:0/.test(cssFlat) && /\.toggleinput\{[^}]*width:100%/.test(cssFlat), cssFlat.match(/\.toggleinput\{[^}]*\}/)?.[0] || 'no match');
// markup 层面：input 必须带 change 钩子，且外层是 label（整块可点）
['theme-toggle','acc-status-toggle','create-fallback','edit-fallback'].forEach(id => {
  const el = $(id);
  ok('#'+id+' 存在且是 input', el && el.tagName === 'INPUT', el ? el.tagName : 'null');
  if (el) {
    const wrap = el.closest('label');
    ok('#'+id+' 外层是 label（整块可点）', !!wrap, wrap ? wrap.tagName : 'no label');
  }
});
ok('account 状态开关有 onchange', !!$('acc-status-toggle').getAttribute('onchange'));
ok('create fallback 有 onchange', !!$('create-fallback').getAttribute('onchange'));
ok('edit fallback 有 onchange', !!$('edit-fallback').getAttribute('onchange'));

// 模拟点击 label 内部的 slider：label 会把点击转发给 input，进而触发 onchange 逻辑
const pillBefore = $('acc-status-pill').textContent.trim();
$('acc-status-toggle').checked = false;
$('acc-status-toggle').dispatchEvent(new window.Event('change'));
eq('模拟 change 后 pill 变停用（事件链通）', $('acc-status-pill').textContent.trim(), '停用');
$('acc-status-toggle').checked = true;
$('acc-status-toggle').dispatchEvent(new window.Event('change'));
eq('再切回启用', $('acc-status-pill').textContent.trim(), '启用');

section('12. 列表排序与 default 组排除');
// 新增一条最新时间的工作组，应排到首位
window.openCreateWgModal();
$('create-code').value = 'wg-newest';
window.confirmCreateWg();
const topCode = rows()[0].querySelectorAll('td')[1].textContent.trim();
eq('新建工作组排到首位', topCode, 'wg-newest');
ok('排序后仍无 wg-default', !rows().some(tr => tr.textContent.includes('wg-default')));
const times2 = rows().map(tr => tr.querySelectorAll('td')[3].textContent.trim());
ok('新建后仍严格逆序', times2.every((t,i) => i===0 || times2[i-1] >= t), times2.join(' | '));

section('10. 源码结构完整性');
ok('DOCTYPE 存在', html.trim().startsWith('<!DOCTYPE html>'));
eq('只有一个 </html>', (html.match(/<\/html>/g) || []).length, 1);
ok('无残留 </proto-nav>', !html.includes('</proto-nav>'));
ok('无 node_modules 引用', !html.includes('node_modules'));
ok('Tailwind CDN 引入', html.includes('cdn.tailwindcss.com'));
ok('Font Awesome 引入', html.includes('font-awesome'));
ok('未把函数定义写进 HTML 属性导致污染', !/onclick="[^"]*function/.test(html));

console.log('\n========================================');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail) { console.log('\n失败明细：'); failures.forEach(f => console.log('  - ' + f)); }
console.log('========================================\n');
process.exit(fail ? 1 : 0);
