// 第14轮修正验证（第64轮架构适配版）：手动交付独立页 admin-grant.html + 列表页 admin-packages.html
// 架构（第63/64轮）：admin-packages 拆为「列表页」+「交付独立页 admin-grant.html」；旧弹窗 #modal-grant 已废弃
// ①工作组查询（subject→工作组，替代旧 Pool）②数据与 admin-products 一致（std/pro；pre 未上架不出现）
// ③单价=命中单元计费项价 ④直接输入购买量自动匹配在售单元（不选区间下拉）⑤摘要实时联动 ⑥确认交付
// ⑦未选完整拦截 / 区间未命中拦截 ⑧在售单元口径（禁售单元无法命中）
const fs = require('fs');
const { JSDOM } = require('jsdom');

let pass = 0, fail = 0;
let alertMsg = '';
const ok = (c, msg) => { c ? (pass++, console.log('  ✓ ' + msg)) : (fail++, console.log('  ✗ ' + msg)); };
const section = (t) => console.log('\n== ' + t == ' == ' ? '' : '\n== ' + t + ' ==');

// ---------- 加载交付页 ----------
const grantHtml = fs.readFileSync('/Users/lqh/Documents/ChatGPT/TPM保障包/prototype/admin-grant.html', 'utf8');
const gdom = new JSDOM(grantHtml, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/' });
const gw = gdom.window;
const gd = gw.document;
gw.alert = (m) => { alertMsg = m; };
gw.confirm = () => true;
const evalInPage = (expr) => gw.eval(expr);

// ===== 0. 结构：独立页面（非弹窗）=====
section('0. 结构');
ok(!gd.getElementById('modal-grant'), '交付流程已独立成页（旧 #modal-grant 弹窗已移除）');
ok(!!gd.getElementById('grant-subject'), '页面含 subject 输入');
ok(!!gd.getElementById('grant-sku'), '页面含 SKU 下拉');
ok(!!gd.getElementById('grant-qty-input'), '页面含购买量输入（第61轮：直接输入量，非区间下拉）');
ok(gd.querySelectorAll('#grant-summary dt, #grant-summary .text-slate-500').length >= 5 || !!gd.getElementById('sum-product'), '右侧交付摘要卡（sum-product 等元素）');
ok(!!gd.querySelector('a[href="admin-packages.html"]') || (grantHtml.includes('admin-packages.html')), '页面含返回列表页入口');

// ===== 1. Step 1：工作组查询（替代旧 Pool 查询）=====
section('1. 工作组查询');
gd.getElementById('grant-subject').value = 'sub_3x9a2b1c';
gw.flushPoolQuery(true);
ok(!gd.getElementById('grant-pool-block').classList.contains('hidden'), '查询后工作组区块显示');
ok(gd.querySelectorAll('#grant-pool-list label').length === 2, '智象科技查询到 2 个工作组（proj-alpha/proj-beta）');
const poolListTxt = gd.getElementById('grant-pool-list').textContent;
ok(poolListTxt.includes('超量限流') || poolListTxt.includes('超量路由 Serverless'), '工作组展示超量路由徽标');
ok(poolListTxt.includes('proj-alpha') && poolListTxt.includes('proj-beta'), '工作组名称正确');

// ===== 2. SKU 数据与 admin-products 一致（仅在售商品可选）=====
section('2. 数据一致性');
const skuSel = gd.getElementById('grant-sku');
ok(skuSel.options.length === 2, 'SKU 下拉仅 2 个已上架商品（std/pro；pre 未上架不出现）');
ok(skuSel.options[0].textContent.includes('vTPM 预留资源包（标准）'), 'SKU 名称与 admin-products 一致：标准');
// std：周期下拉 = 在售单元周期并集
skuSel.value = '001';
gw.onSkuChange();
ok(!gd.getElementById('grant-dims-block').classList.contains('hidden'), '选 std 后输入区显示');
const cycleSel = gd.getElementById('grant-cycle');
const stdCycles = Array.from(cycleSel.options).map(o => o.value).filter(Boolean);
ok(stdCycles.join(',') === '30天,60天', 'std 购买周期并集=30/60 天（su-3 90天禁售不出现）: ' + stdCycles.join(','));
// pro：30天计划 on / 90天待发布
skuSel.value = '002';
gw.onSkuChange();
const proCycles = Array.from(gd.getElementById('grant-cycle').options).map(o => o.value).filter(Boolean);
ok(proCycles.join(',') === '30天', 'pro 周期仅 30天（su-2/su-4 的 90 天计划待发布 → 禁售不出现）: ' + proCycles.join(','));

// ===== 3. 购买量自动匹配在售单元 =====
section('3. 购买量匹配');
skuSel.value = '001';
gw.onSkuChange();
// 输入 3000 万 vTPM + 30 天 → 命中 su-1 区间 100～10000
gd.getElementById('grant-qty-input').value = '3000';
cycleSel.value = '30天';
gw.onQtyInput();
ok(!gd.getElementById('grant-summary').classList.contains('hidden'), '输入量+周期后摘要卡显示');
const sumTxt = gd.getElementById('grant-summary').textContent;
ok(sumTxt.includes('0.0084'), '摘要单价=std.30d 刊例价 0.0084');
ok(sumTxt.includes('3,000 万 vTPM · 30天'), '摘要含购买量与周期');
ok(sumTxt.includes('0.0084') && sumTxt.includes('25.2'), '摘要总价=0.0084×3000=¥25.2');
ok(sumTxt.includes('100～10000'), '摘要命中区间展示（su-1）');
// 切 60 天 → 单价变 0.0077
cycleSel.value = '60天';
gw.onQtyInput();
ok(gd.getElementById('grant-summary').textContent.includes('0.0077'), '切 60 天周期单价=0.0077（随周期变化的刊例价）');
// 区间未命中：std 量程外
gd.getElementById('grant-qty-input').value = '99999';
gw.onQtyInput();
ok(!gd.getElementById('grant-summary-error').classList.contains('hidden'), '购买量超出量程 → 错误提示显示');
ok(gd.getElementById('grant-summary-error').textContent.includes('未命中'), '错误提示含「未命中」');

// ===== 4. 有效期推导（周期天数+1）=====
section('4. 有效期');
gd.getElementById('grant-qty-input').value = '500';
cycleSel.value = '60天';
gw.onQtyInput();
const periodTxt = gd.getElementById('sum-period').textContent;
ok(/\d{4}-\d{2}-\d{2} 00:00 ~ \d{4}-\d{2}-\d{2} 00:00/.test(periodTxt), '有效期格式正确: ' + periodTxt);
const days = periodTxt.match(/(\d{4})-(\d{2})-(\d{2}) 00:00 ~ (\d{4})-(\d{2})-(\d{2})/);
if (days) {
  const startDT = new Date(days[1] + '/' + days[2] + '/' + days[3]);
  const endDT = new Date(days[4] + '/' + days[5] + '/' + days[6]);
  ok(Math.round((endDT - startDT) / 86400000) === 61, '结束=开始+60天+1天');
} else {
  ok(false, '有效期解析失败');
}

// ===== 5. 确认交付摘要 =====
section('5. 确认交付');
gd.getElementById('grant-qty-input').value = '1100';
cycleSel.value = '60天';
gw.onQtyInput();
gd.getElementById('grant-note').value = '一致性修正备注';
gd.querySelectorAll('#grant-pool-list input[name="grant-pool"]').forEach(cb => { cb.checked = true; });
alertMsg = '';
gw.confirmGrant();
ok(alertMsg.includes('60天'), '摘要含周期（alert 无单价字段，单价由摘要卡断言覆盖）');
ok(alertMsg.includes('1,100 万 vTPM'), '摘要含购买量 1100 万 vTPM');
ok(alertMsg.includes('8.47'), '摘要费用=0.0077×1100=¥8.47');
ok(alertMsg.includes('proj-alpha') && alertMsg.includes('proj-beta'), '摘要含关联工作组');

// ===== 6. 拦截：未完整选择 =====
section('6. 拦截');
gd.getElementById('grant-qty-input').value = '';
cycleSel.value = '';
alertMsg = '';
gw.confirmGrant();
ok(alertMsg.includes('请先'), '购买量/周期未选完整时拦截');

// ===== 7. 在售单元口径（mock 与 admin-products 推导一致）=====
section('7. 在售口径');
ok(evalInPage("products.find(p=>p.code==='maas-product-vtpm-std').sellUnits.filter(u=>u.status==='on').map(u=>u.id).join()==='su-1,su-2'"), 'std su-1/su-2 在售（su-3 第48轮起禁售）');
ok(evalInPage("products.find(p=>p.code==='maas-product-vtpm-pro').sellUnits.filter(u=>u.status==='on').map(u=>u.id).join()==='su-1,su-3'"), 'pro su-1/su-3 在售');
ok(evalInPage("products.find(p=>p.code==='maas-product-vtpm-pre').sellUnits.every(u=>u.status==='off')"), 'pre 全部禁售（计划待发布）');
const optVals = Array.from(gd.querySelectorAll('#grant-sku option')).map(o => o.value);
ok(!optVals.includes('003'), '未上架商品 pre 不在 SKU 下拉');

// ===== 8. 列表页数据对齐（admin-packages.html）=====
section('8. 列表页对齐');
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
ok(dTxt.includes('3,000 万 vTPM / 30 天'), '详情购买量/周期');
ok(dTxt.includes('0.0084') && dTxt.includes('maas-product-vtpm-std.30d'), '详情单价=刊例价口径');
ok(dTxt.includes('超量限流'), '详情工作组含超量路由徽标');
ok(dTxt.includes('1～100 / 30天'), '详情售卖单元维度:度量');
pw.showDetail('P002');
ok(pd.getElementById('detail-body').textContent.includes('超量路由 Serverless'), 'P002 详情工作组路由=Serverless');
ok(pd.getElementById('detail-body').textContent.includes('1～100 / 30天') && pd.getElementById('detail-body').textContent.includes('0.0062'), 'P002 详情=pro 在售单元 su-1（30天/0.0062）');

console.log('\n结果: ' + pass + ' 通过, ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
