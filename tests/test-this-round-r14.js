// 第65轮验证（r14 套件重写）：手动交付页改「选商品 → 选当前时刻应用售卖空间下的在售售卖单元 → 填购买量+开始生效时间 → 自动算总价与生效时间范围」
// ①工作组查询（不变）②SKU 数据一致性（std/pro 可选、pre 未上架不出现）③售卖空间仲裁（当前时刻=published 且档期内，优先级降序；12-20 起 sp4 国庆档接管）
// ④售卖单元下拉仅当前空间内在售单元 ⑤单价=命中单元计费项价 ⑥量程/步长校验 ⑦开始生效时间不可追溯 ⑧有效期=开始+cycleDays+1 天 ⑨摘要实时联动 ⑩确认交付
const fs = require('fs');
const { JSDOM } = require('jsdom');

let pass = 0, fail = 0;
let alertMsg = '';
const ok = (c, msg) => { c ? (pass++, console.log('  ✓ ' + msg)) : (fail++, console.log('  ✗ ' + msg)); };
const section = (t) => console.log('\n== ' + t + ' ==');

// 工具函数
function addDaysStr(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// ---------- 加载交付页 ----------
const grantHtml = fs.readFileSync('/Users/lqh/Documents/ChatGPT/TPM保障包/prototype/admin-grant.html', 'utf8');
const gdom = new JSDOM(grantHtml, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/' });
const gw = gdom.window;
const gd = gw.document;
gw.alert = (m) => { alertMsg = m; };
gw.confirm = () => true;
const evalInPage = (expr) => gw.eval(expr);

// ===== 0. 结构 =====
section('0. 结构');
ok(!gd.getElementById('modal-grant'), '交付流程为独立页（无旧 #modal-grant 弹窗）');
ok(!!gd.getElementById('grant-subject'), '页面含 subject 输入');
ok(!!gd.getElementById('grant-sku'), '页面含 SKU 下拉');
ok(!!gd.getElementById('grant-unit'), '页面含售卖单元下拉（第65轮：显式选售卖单元）');
ok(!!gd.getElementById('grant-qty-input'), '页面含购买量输入');
ok(!!gd.getElementById('grant-start-date'), '页面含开始生效时间输入（第65轮）');
ok(!!gd.getElementById('sum-product') && !!gd.getElementById('sum-space') && !!gd.getElementById('sum-unit') && !!gd.getElementById('sum-period'), '右侧交付摘要卡（商品/售卖空间/售卖单元/生效时间范围）');
ok(!!gd.querySelector('a[href="admin-packages.html"]'), '页面含返回列表页入口');

// ===== 1. 工作组查询 =====
section('1. 工作组查询');
gd.getElementById('grant-subject').value = 'sub_3x9a2b1c';
gw.flushPoolQuery(true);
ok(!gd.getElementById('grant-pool-block').classList.contains('hidden'), '查询后工作组区块显示');
ok(gd.querySelectorAll('#grant-pool-list label').length === 2, '智象科技查询到 2 个工作组（proj-alpha/proj-beta）');
const poolListTxt = gd.getElementById('grant-pool-list').textContent;
ok(poolListTxt.includes('超量限流') || poolListTxt.includes('超量路由 Serverless'), '工作组展示超量路由徽标');

// ===== 2. SKU 数据与 admin-products 一致（仅已上架商品可选）=====
section('2. 数据一致性');
const skuSel = gd.getElementById('grant-sku');
ok(skuSel.options.length === 2, 'SKU 下拉仅 2 个已上架商品（std/pro；pre 未上架不出现）');
ok(skuSel.options[0].textContent.includes('vTPM 预留资源包（标准）'), 'SKU 名称与 admin-products 一致：标准');
const optVals = Array.from(skuSel.options).map(o => o.value);
ok(!optVals.includes('003'), '未上架商品 pre 不在 SKU 下拉');

// ===== 3. 售卖空间仲裁 + 售卖单元下拉（当前时刻应用空间内、在售）=====
section('3. 售卖空间与售卖单元');
skuSel.value = '001';
gw.onSkuChange();
ok(!gd.getElementById('grant-unit-block').classList.contains('hidden'), '选 std 后售卖单元下拉显示');
const spaceHint = gd.getElementById('grant-space-hint').textContent;
ok(spaceHint.includes('当前时刻应用售卖空间') && spaceHint.includes('标准·常驻售卖空间'), '提示当前应用售卖空间=标准·常驻（sp1，优先级 100）');
ok(spaceHint.includes('2026-12-20') && spaceHint.includes('接管'), '提示未来空间切换预告（12-20 国庆档接管）');
const unitSel = gd.getElementById('grant-unit');
const unitOpts = Array.from(unitSel.options).map(o => o.value).filter(Boolean);
ok(unitOpts.join(',') === 'su-1,su-2', 'std 售卖单元下拉=su-1/su-2（su-3 禁售、su-4 归属 sp4 非当前时刻应用空间）: ' + unitOpts.join(','));
ok(unitSel.options[1].textContent.includes('100～10000 / 30天'), '售卖单元选项展示维度组合（su-1 100～10000 / 30天）');
// pro：su-1/su-3 在售
skuSel.value = '002';
gw.onSkuChange();
const proOpts = Array.from(gd.getElementById('grant-unit').options).map(o => o.value).filter(Boolean);
ok(proOpts.join(',') === 'su-1,su-3', 'pro 售卖单元下拉=su-1/su-3（su-2/su-4 计划待发布禁售）: ' + proOpts.join(','));

// ===== 3b. 空间仲裁：国庆档接管（12-20 起 sp4 优先级 150 > sp1 100）=====
section('3b. 未来空间接管（__grantNowOverride__）');
skuSel.value = '001';
gw.onSkuChange();
gw.__grantNowOverride__ = '2026-12-25 10:00:00';
gw.onSkuChange();
ok(gd.getElementById('grant-space-hint').textContent.includes('标准·国庆大促档'), '12-25 当前应用售卖空间切换为国庆档 sp4（优先级 150 接管）: ' + gd.getElementById('grant-space-hint').textContent);
const sp4Opts = Array.from(gd.getElementById('grant-unit').options).map(o => o.value).filter(Boolean);
ok(sp4Opts.join(',') === 'su-4', '接管后售卖单元下拉仅 sp4 的 su-4: ' + sp4Opts.join(','));
gw.__grantNowOverride__ = '2027-12-01 10:00:00'; // sp1 档期 2027-11-01 截止
gw.onSkuChange();
ok(gd.getElementById('grant-sku-hint').textContent.includes('无生效售卖空间'), '档期外（2027-12-01，sp1 已于 2027-11-01 截止）无生效售卖空间报错提示');
gw.__grantNowOverride__ = null;
gw.onSkuChange();
ok(gd.getElementById('grant-space-hint').textContent.includes('标准·常驻售卖空间'), '恢复正常时刻后回到常驻空间');

// ===== 4. 购买量 + 开始生效时间 → 摘要（单价/总价/时间范围）=====
section('4. 摘要计算');
skuSel.value = '001';
gw.onSkuChange();
unitSel.value = 'su-1';
gw.onUnitChange();
ok(!gd.getElementById('grant-dims-block').classList.contains('hidden'), '选售卖单元后购买量/生效时间输入区显示');
ok(!!gd.getElementById('grant-start-date').value && !!gd.getElementById('grant-start-date').min, '开始生效时间默认今日且有 min 限制（不可追溯）');
const today = evalInPage('todayStr()');
gd.getElementById('grant-qty-input').value = '3000';
gw.renderGrantSummary();
ok(!gd.getElementById('grant-summary').classList.contains('hidden'), '填购买量后摘要卡显示');
const sumTxt = gd.getElementById('grant-summary').textContent;
ok(sumTxt.includes('标准·常驻售卖空间'), '摘要含售卖空间');
ok(sumTxt.includes('su-1（100～10000 / 30天）'), '摘要含售卖单元与维度');
ok(sumTxt.includes('0.0084'), '摘要单价=std.30d 刊例价 0.0084');
ok(sumTxt.includes('25.2'), '摘要总价=0.0084×3000=¥25.2');
ok(sumTxt.includes(today + ' 00:00'), '生效时间范围从开始生效时间起算: ' + today);
// 结束 = 开始 + 30 + 1 天
const periodTxt = gd.getElementById('sum-period').textContent;
const m = periodTxt.match(/(\d{4})-(\d{2})-(\d{2}) 00:00 ~ (\d{4})-(\d{2})-(\d{2}) 00:00/);
if (m) {
  const s = new Date(m[1] + '/' + m[2] + '/' + m[3]);
  const e = new Date(m[4] + '/' + m[5] + '/' + m[6]);
  ok(Math.round((e - s) / 86400000) === 31, '结束=开始+30天+1天');
} else { ok(false, '生效时间范围解析失败: ' + periodTxt); }
// 换开始日期 → 时间范围联动
gd.getElementById('grant-start-date').value = addDaysStr(today, 3);
gw.renderGrantSummary();
ok(gd.getElementById('sum-period').textContent.includes(addDaysStr(today, 3) + ' 00:00'), '修改开始日期后生效时间范围联动');
// 换 su-2（60 天）→ 单价变 0.0077
unitSel.value = 'su-2';
gw.onUnitChange();
gd.getElementById('grant-qty-input').value = '1100';
gw.renderGrantSummary();
ok(gd.getElementById('grant-summary').textContent.includes('0.0077'), '选 su-2（60天）单价=0.0077');
ok(gd.getElementById('grant-summary').textContent.includes('8.47'), 'su-2 总价=0.0077×1100=¥8.47');

// ===== 5. 校验：量程 / 步长 / 追溯 =====
section('5. 校验');
unitSel.value = 'su-1';
gw.onUnitChange();
gd.getElementById('grant-qty-input').value = '99999';
gw.renderGrantSummary();
ok(!gd.getElementById('grant-summary-error').classList.contains('hidden'), '购买量超量程 → 错误提示显示');
ok(gd.getElementById('grant-summary-error').textContent.includes('量程'), '错误提示含量程说明');
gd.getElementById('grant-qty-input').value = '150'; // su-1 步长 100，150 不命中
gw.renderGrantSummary();
ok(gd.getElementById('grant-summary-error').textContent.includes('步长'), '步长不命中 → 错误提示（150 非步长 100 倍数）');
gd.getElementById('grant-qty-input').value = '300';
gd.getElementById('grant-start-date').value = addDaysStr(today, -1);
gw.renderGrantSummary();
ok(gd.getElementById('grant-summary-error').textContent.includes('不得早于今日'), '开始生效时间早于今日 → 拦截（不可追溯）');

// ===== 6. 确认交付 =====
section('6. 确认交付');
gw.__grantNowOverride__ = null;
skuSel.value = '001';
gw.onSkuChange();
gd.getElementById('grant-unit').value = 'su-1';
gw.onUnitChange();
gd.getElementById('grant-qty-input').value = '3000';
gd.getElementById('grant-start-date').value = today;
gw.renderGrantSummary();
gd.getElementById('grant-note').value = '第65轮备注';
gd.querySelectorAll('#grant-pool-list input[name="grant-pool"]').forEach(cb => { cb.checked = true; });
alertMsg = '';
gw.confirmGrant();
ok(alertMsg.includes('标准·常驻售卖空间'), '交付摘要含售卖空间');
ok(alertMsg.includes('su-1') && alertMsg.includes('100～10000 / 30天'), '交付摘要含售卖单元');
ok(alertMsg.includes('3,000 万 vTPM'), '交付摘要含购买量 3000 万 vTPM');
ok(alertMsg.includes('25.2'), '交付摘要总价=¥25.2');
ok(alertMsg.includes(today + ' 00:00 ~ '), '交付摘要含生效时间范围');
ok(alertMsg.includes('proj-alpha') && alertMsg.includes('proj-beta'), '交付摘要含关联工作组');
// 拦截：未选售卖单元
gd.getElementById('grant-unit').value = '';
alertMsg = '';
gw.confirmGrant();
ok(alertMsg.includes('请先'), '未选售卖单元时拦截');

// ===== 7. 列表页数据对齐（admin-packages.html）=====
section('7. 列表页对齐');
const pkgHtml = fs.readFileSync('/Users/lqh/Documents/ChatGPT/TPM保障包/prototype/admin-packages.html', 'utf8');
const pdom = new JSDOM(pkgHtml, { runScripts: 'dangerously', pretendToBeVisual: true });
const pw = pdom.window;
const pd = pw.document;
const p1row = Array.from(pd.querySelectorAll('#tab-sold tbody tr'))[0];
ok(p1row.textContent.includes('maas-product-vtpm-std') && p1row.textContent.includes('vTPM 预留资源包（标准）'), '列表 P001 行对齐 admin-products 商品');
ok(p1row.textContent.includes('3,000 万 vTPM'), '列表 P001 购买量 3000 万 vTPM');
pw.showDetail('P001');
const dTxt = pd.getElementById('detail-body').textContent;
ok(dTxt.includes('vTPM 预留资源包（标准）') && dTxt.includes('maas-product-vtpm-std'), '详情含商品与 code');
ok(dTxt.includes('0.0084') && dTxt.includes('maas-product-vtpm-std.30d'), '详情单价=刊例价口径');
ok(dTxt.includes('超量限流'), '详情工作组含超量路由徽标');

console.log('\n结果: ' + pass + ' 通过, ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
