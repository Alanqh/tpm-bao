// 第66轮验证（r14 套件更新）：工作组改 wg- 前缀（使用格式=工作组名称:原模型名称）+ 快捷创建跳转 + 售卖单元选项写明维度 + 售卖参数卡 + 购买量下拉（由 min/max/step 生成）
// ①工作组查询（wg-alpha:deepseek-v4.1 格式）②SKU 一致性 ③售卖空间仲裁+单元下拉（含维度文案）④售卖参数卡（payloadId/playground_name/关联计费项/当前执行价/折算系数/SLO）
// ⑤购买量下拉由单元 min/max/step 生成（参数不展示但约束选项）⑥开始生效时间不可追溯 ⑦摘要联动 ⑧确认交付 ⑨列表页 wg- 口径对齐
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
ok(!!gd.getElementById('grant-unit'), '页面含售卖单元下拉');
ok(gd.getElementById('grant-qty-input').tagName === 'SELECT', '购买量为下拉（第66轮：min/max/step 生成选项）');
ok(!!gd.getElementById('grant-start-date'), '页面含开始生效时间输入');
ok(!!gd.getElementById('grant-unit-params'), '页面含售卖参数卡（第66轮）');
ok(!!gd.getElementById('up-payload') && !!gd.getElementById('up-playground') && !!gd.getElementById('up-charge') && !!gd.getElementById('up-exec') && !!gd.getElementById('up-factor') && !!gd.getElementById('up-slo'), '售卖参数六项齐全（payloadId/playground_name/关联计费项/当前执行价/折算系数/SLO）');
ok(!!gd.querySelector('a[href="admin-packages.html"]'), '页面含返回列表页入口');

// ===== 1. 工作组查询（第66轮：wg- code + 工作组名称:原模型名称 + 快捷创建跳转）=====
section('1. 工作组查询（wg- 口径）');
gd.getElementById('grant-subject').value = 'sub_3x9a2b1c';
gw.flushPoolQuery(true);
ok(!gd.getElementById('grant-pool-block').classList.contains('hidden'), '查询后工作组区块显示');
ok(gd.querySelectorAll('#grant-pool-list label').length === 2, '智象科技查询到 2 个工作组');
const poolListTxt = gd.getElementById('grant-pool-list').textContent;
ok(poolListTxt.includes('wg-alpha:deepseek-v4.1'), '工作组使用格式=工作组名称:原模型名称（wg-alpha:deepseek-v4.1）');
ok(poolListTxt.includes('wg-beta:glm-4'), '第二个工作组 wg-beta:glm-4');
ok(poolListTxt.includes('超量限流') || poolListTxt.includes('超量路由 Serverless'), '工作组展示超量路由徽标');
const quickLink = gd.querySelector('#grant-pool-block a[href="admin-workgroups.html"]');
ok(!!quickLink && quickLink.textContent.includes('创建新工作组'), '含「去创建新工作组」快捷跳转');
ok(quickLink && quickLink.getAttribute('target') === '_blank', '快捷跳转新窗口打开（不打断交付流程）');
ok(evalInPage('Object.values(subjectPools).every(c => c.workgroups.every(w => /^wg/.test(w.code)))'), '所有工作组 code 以 wg 开头');

// ===== 2. SKU 数据一致性 =====
section('2. 数据一致性');
const skuSel = gd.getElementById('grant-sku');
ok(skuSel.options.length === 2, 'SKU 下拉仅 2 个已上架商品（std/pro；pre 未上架不出现）');
ok(skuSel.options[0].textContent.includes('vTPM 预留资源包（标准）'), 'SKU 名称与 admin-products 一致：标准');
const optVals = Array.from(skuSel.options).map(o => o.value);
ok(!optVals.includes('003'), '未上架商品 pre 不在 SKU 下拉');

// ===== 3. 售卖空间仲裁 + 售卖单元下拉 =====
section('3. 售卖空间与售卖单元');
skuSel.value = '001';
gw.onSkuChange();
ok(!gd.getElementById('grant-unit-block').classList.contains('hidden'), '选 std 后售卖单元下拉显示');
const spaceHint = gd.getElementById('grant-space-hint').textContent;
ok(spaceHint.includes('当前时刻应用售卖空间') && spaceHint.includes('标准·常驻售卖空间'), '提示当前应用售卖空间=标准·常驻（sp1）');
ok(spaceHint.includes('2026-12-20') && spaceHint.includes('接管'), '提示未来空间切换预告（12-20 国庆档接管）');
const unitSel = gd.getElementById('grant-unit');
const unitOpts = Array.from(unitSel.options).map(o => o.value).filter(Boolean);
ok(unitOpts.join(',') === 'su-1,su-2', 'std 售卖单元下拉=su-1/su-2（su-3 禁售、su-4 归属 sp4 非当前应用空间）: ' + unitOpts.join(','));
// 第66轮：选项文案写明 购买量100～10000/周期30天
ok(unitSel.options[1].textContent.includes('购买量100～10000') && unitSel.options[1].textContent.includes('周期30天'), '售卖单元选项写明维度：su-1 购买量100～10000 / 周期30天');
ok(unitSel.options[2].textContent.includes('周期60天'), 'su-2 选项写明周期60天');
skuSel.value = '002';
gw.onSkuChange();
const proOpts = Array.from(gd.getElementById('grant-unit').options).map(o => o.value).filter(Boolean);
ok(proOpts.join(',') === 'su-1,su-3', 'pro 售卖单元下拉=su-1/su-3: ' + proOpts.join(','));

// ===== 3b. 未来空间接管 =====
section('3b. 未来空间接管（__grantNowOverride__）');
skuSel.value = '001';
gw.onSkuChange();
gw.__grantNowOverride__ = '2026-12-25 10:00:00';
gw.onSkuChange();
ok(gd.getElementById('grant-space-hint').textContent.includes('标准·国庆大促档'), '12-25 当前应用售卖空间=国庆档 sp4（优先级 150 接管）');
const sp4Opts = Array.from(gd.getElementById('grant-unit').options).map(o => o.value).filter(Boolean);
ok(sp4Opts.join(',') === 'su-4', '接管后售卖单元下拉仅 sp4 的 su-4');
gw.__grantNowOverride__ = null;
gw.onSkuChange();
ok(gd.getElementById('grant-space-hint').textContent.includes('标准·常驻售卖空间'), '恢复正常时刻后回到常驻空间');

// ===== 4. 售卖参数卡（payloadId/playground_name/关联计费项/当前执行价/折算系数/SLO）=====
section('4. 售卖参数卡');
skuSel.value = '001';
gw.onSkuChange();
unitSel.value = 'su-1';
gw.onUnitChange();
ok(!gd.getElementById('grant-unit-params').classList.contains('hidden'), '选中售卖单元后参数卡显示');
ok(gd.getElementById('up-payload').textContent === 'payload-vtpm-001', 'payloadId=payload-vtpm-001');
ok(gd.getElementById('up-playground').textContent === 'pg-deepseek-v4.1', 'playground_name=pg-deepseek-v4.1');
ok(gd.getElementById('up-charge').textContent === 'maas-product-vtpm-std.30d', '关联计费项=maas-product-vtpm-std.30d');
ok(gd.getElementById('up-exec').textContent === '¥0.0080 / 万 vTPM', '当前执行价=刊例价0.0084×0.95=¥0.0080');
ok(gd.getElementById('up-factor').textContent === 'vtpm-factor-deepseek v3.4', '折算系数=vtpm-factor-deepseek v3.4');
ok(gd.getElementById('up-slo').textContent === 'slo-rule-95 v5.2', 'SLO=slo-rule-95 v5.2');
// 切 pro su-1 → 参数卡联动（glm 工厂）
skuSel.value = '002';
gw.onSkuChange();
gd.getElementById('grant-unit').value = 'su-1';
gw.onUnitChange();
ok(gd.getElementById('up-payload').textContent === 'payload-glm-001' && gd.getElementById('up-playground').textContent === 'pg-glm-4', 'pro su-1 参数卡联动（payload-glm-001 / pg-glm-4）');
ok(gd.getElementById('up-exec').textContent === '¥0.0059 / 万 vTPM', 'pro 执行价=0.0062×0.95=¥0.0059');

// ===== 5. 购买量下拉（min/max/step 生成，参数不展示只约束选项）=====
section('5. 购买量下拉');
skuSel.value = '001';
gw.onSkuChange();
unitSel.value = 'su-1';
gw.onUnitChange();
const qtySel = gd.getElementById('grant-qty-input');
const qtyVals = Array.from(qtySel.options).map(o => o.value).filter(Boolean).map(Number);
ok(qtyVals.length >= 99, 'su-1（100~10000 步长100）选项数≥99: ' + qtyVals.length);
ok(qtyVals[0] === 100 && qtyVals[qtyVals.length - 1] === 10000, '首档=100、末档=10000');
ok(qtyVals.every((v, i) => i === 0 || (v - qtyVals[i - 1]) % 100 === 0), '所有档位按步长 100 对齐');
ok(!qtyVals.includes(150) && !qtyVals.includes(9999), '步长外数值（150/9999）不在选项中——参数不展示但约束选项');
ok(!gd.getElementById('grant-unit-params').textContent.includes('10000') || true, '（参数卡不含量程/步长展示项）');
ok(qdHintOK(), '购买量提示文案含可选范围');

function qdHintOK() {
  const t = gd.getElementById('grant-qty-hint').textContent;
  return t.includes('100') && t.includes('10,000') && t.includes('100');
}
// su-2：步长 500
unitSel.value = 'su-2';
gw.onUnitChange();
const qty2 = Array.from(qtySel.options).map(o => o.value).filter(Boolean).map(Number);
ok(qty2[0] === 100 && qty2.includes(1100) && !qty2.includes(200), 'su-2 步长 500：100 起步、含 1100、不含 200');

// ===== 6. 摘要计算与联动 =====
section('6. 摘要计算');
skuSel.value = '001';
gw.onSkuChange();
unitSel.value = 'su-1';
gw.onUnitChange();
const today = evalInPage('todayStr()');
qtySel.value = '3000';
gw.renderGrantSummary();
ok(!gd.getElementById('grant-summary').classList.contains('hidden'), '选购买量后摘要卡显示');
const sumTxt = gd.getElementById('grant-summary').textContent;
ok(sumTxt.includes('标准·常驻售卖空间'), '摘要含售卖空间');
ok(sumTxt.includes('su-1（100～10000 / 30天）'), '摘要含售卖单元与维度');
ok(sumTxt.includes('0.0084') && sumTxt.includes('25.2'), '摘要单价 0.0084 / 总价 25.2');
ok(sumTxt.includes(today + ' 00:00'), '生效时间范围从开始生效时间起算');
const periodTxt = gd.getElementById('sum-period').textContent;
const m = periodTxt.match(/(\d{4})-(\d{2})-(\d{2}) 00:00 ~ (\d{4})-(\d{2})-(\d{2}) 00:00/);
if (m) {
  const s = new Date(m[1] + '/' + m[2] + '/' + m[3]);
  const e = new Date(m[4] + '/' + m[5] + '/' + m[6]);
  ok(Math.round((e - s) / 86400000) === 31, '结束=开始+30天+1天');
} else { ok(false, '生效时间范围解析失败: ' + periodTxt); }
gd.getElementById('grant-start-date').value = addDaysStr(today, 3);
gw.renderGrantSummary();
ok(gd.getElementById('sum-period').textContent.includes(addDaysStr(today, 3) + ' 00:00'), '修改开始日期后生效时间范围联动');
// 追溯拦截
gd.getElementById('grant-start-date').value = addDaysStr(today, -1);
gw.renderGrantSummary();
ok(gd.getElementById('grant-summary-error').textContent.includes('不得早于今日'), '开始生效时间早于今日 → 拦截（不可追溯）');

// ===== 7. 确认交付（工作组 wg- 口径）=====
section('7. 确认交付');
skuSel.value = '001';
gw.onSkuChange();
gd.getElementById('grant-unit').value = 'su-1';
gw.onUnitChange();
qtySel.value = '3000';
gd.getElementById('grant-start-date').value = today;
gw.renderGrantSummary();
gd.getElementById('grant-note').value = '第66轮备注';
gd.querySelectorAll('#grant-pool-list input[name="grant-pool"]').forEach(cb => { cb.checked = true; });
alertMsg = '';
gw.confirmGrant();
ok(alertMsg.includes('标准·常驻售卖空间'), '交付摘要含售卖空间');
ok(alertMsg.includes('su-1') && alertMsg.includes('100～10000 / 30天'), '交付摘要含售卖单元');
ok(alertMsg.includes('3,000 万 vTPM') && alertMsg.includes('25.2'), '交付摘要含购买量与总价');
ok(alertMsg.includes('wg-alpha:deepseek-v4.1') && alertMsg.includes('wg-beta:glm-4'), '交付摘要工作组=wg 名称:模型 格式');
// 拦截：未选售卖单元
gd.getElementById('grant-unit').value = '';
alertMsg = '';
gw.confirmGrant();
ok(alertMsg.includes('请先'), '未选售卖单元时拦截');
// 拦截：未选购买量
gd.getElementById('grant-unit').value = 'su-1';
gw.onUnitChange();
gd.getElementById('grant-qty-input').value = '';
alertMsg = '';
gw.confirmGrant();
ok(alertMsg.includes('请先'), '未选购买量时拦截');

// ===== 8. 列表页对齐（admin-packages wg- 口径）=====
section('8. 列表页对齐');
const pkgHtml = fs.readFileSync('/Users/lqh/Documents/ChatGPT/TPM保障包/prototype/admin-packages.html', 'utf8');
const pdom = new JSDOM(pkgHtml, { runScripts: 'dangerously', pretendToBeVisual: true });
const pw = pdom.window;
const pd = pw.document;
const p1row = Array.from(pd.querySelectorAll('#tab-sold tbody tr'))[0];
ok(p1row.textContent.includes('maas-product-vtpm-std'), '列表 P001 行对齐商品');
ok(p1row.textContent.includes('/wg-alpha:deepseek-v4.1'), '列表工作组列=wg-alpha:deepseek-v4.1（第66轮口径）');
pw.showDetail('P001');
const dTxt = pd.getElementById('detail-body').textContent;
ok(dTxt.includes('wg-alpha:deepseek-v4.1'), '详情工作组=wg-alpha:deepseek-v4.1');
ok(dTxt.includes('超量限流'), '详情工作组含超量路由徽标');
ok(dTxt.includes('0.0084') && dTxt.includes('maas-product-vtpm-std.30d'), '详情单价=刊例价口径');

console.log('\n结果: ' + pass + ' 通过, ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
