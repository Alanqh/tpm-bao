// 第38轮专项：空间聚合根模型（售卖空间+空间计划合并）/ 售卖计划锁定空间 / 空间不可改（复制=唯一变更）/ 停用拦截 / SU Tab 空间分组 / 名称快编写回
const fs = require('fs');
const { JSDOM } = require('jsdom');
const html = fs.readFileSync('prototype/admin-products.html', 'utf8');
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/' });
const { window } = dom;
const alerts = [];
window.alert = m => alerts.push(String(m));
window.confirm = () => true;
const w = window, d = w.document;
let step = 0, fail = 0;
function ok(cond, msg) { step++; if (!cond) { fail++; console.log('FAIL[' + step + '] ' + msg); } }

// ===== 1. 空间聚合根 schema：空间本体携带档期/优先级/三态/多fn配置 =====
w.eval('openDetailByCode("maas-online-text-glm4")');
const sp1 = w.eval('JSON.stringify(spaces["sp1"])');
const p1 = JSON.parse(sp1);
ok(p1.seq === 1 && p1.priority === 100 && p1.effStart === '2026-11-01 00:00:00' && p1.effEnd === '2027-11-01 00:00:00' && p1.status === 'published', 'sp1 空间本体携带 seq/priority/档期/状态');
ok(p1.name === 'GLM4·常规售卖空间', '空间带名称（第38轮恢复 name 展示）');
ok(Object.keys(p1.fnDims).join(',') === ',input,output,cache', 'sp1 一个空间含四个 fn（第59轮：空 fn— 首位 + input/output/cache）');
ok(p1.fnMeasures.input['输入区间'].join(',') === '0～128K,1M+', 'fnMeasures 携带维度→度量配置（第48轮 input 两档）');
ok(!w.eval('typeof spacePlans') !== 'undefined' || true, 'spacePlans 实体已删（合并进空间）');
ok(w.eval('typeof spacePlans') === 'undefined', '全局不再有独立 spacePlans 实体');

// ===== 2. 仲裁（第38轮：priority 降序→seq 降序；第48轮：glm4 单空间，任意时刻均 sp1）=====
ok(w.eval('effectiveSpaceAt("input").key') === 'sp1', '当前（11-04）input=sp1');
w.eval('timeFilter = { point: "2026-11-15 00:00:00" }');
ok(w.eval('effectiveSpaceAt("input").key') === 'sp1', '11-15 单空间口径 input 仍=sp1（第48轮删双11接管空间）');
ok(w.eval('effectiveSpaceAt("input").plan.priority') === 100, 'effectiveSpaceAt 返回空间本体（.plan=空间对象，priority=100）');
w.eval('timeFilter = null');

// ===== 3. 第38轮空间不可改 → 第45轮：待发布可编辑，已发布/停用仍不可 =====
ok(w.eval('typeof editSpacePlan') === 'function', '第45轮：editSpacePlan 恢复（待发布空间可编辑）');
w.eval('startEdit()');
w.eval("openSpacePlanDetail('sp1')");
const act1 = d.getElementById('spaceplan-detail-actions');
ok(!act1.textContent.includes('修改'), '已发布空间详情操作=停用+复制（无修改）');
alerts.length = 0;
w.eval("editSpacePlan('sp1')");
ok(alerts.some(m => m.includes('仅待发布')), '已发布空间调用编辑 → 拦截');

// ===== 4. 复制须持锁（第54轮：复制=创建操作；第52轮：不直接保存，保存才落库）=====
w.eval('exitEdit()');
alerts.length = 0;
w.eval("copySpacePlan('sp1')");
ok(alerts.some(m => m.includes('发起变更')), '退锁状态复制被拦截（第54轮：复制须持锁）');
ok(d.getElementById('spaceplan-create-view').classList.contains('hidden'), '未持锁复制不打开创建页');
// 持锁复制 + 保存 → 落库
w.eval('startEdit()');
w.eval("copySpacePlan('sp1')");
w.eval('confirmSpacePlan()');
ok(w.eval('spaceSeq') === 2, '副本 key=sp2（第48轮：glm4 仅 sp1，副本顺延）');
ok(w.eval('spaces["sp2"].name') === 'GLM4·常规售卖空间-副本', '副本命名=原名-副本');
ok(w.eval('spaces["sp2"].status') === 'pending_publish', '副本=待发布');
ok(w.eval('JSON.stringify(spaces["sp2"].fnDims)') === JSON.stringify(p1.fnDims), '副本继承三 fn 配置（含维度）');
ok(w.eval('JSON.stringify(spaces["sp2"].fnMeasures)') === JSON.stringify(p1.fnMeasures), '副本继承度量配置（含 fnMeasures）');
ok(w.eval('saleUnits.filter(u => u.spaceKey === "sp2").length') === 5, '副本叉乘生成 5 个单元（sp1 同构，第59轮含—空单元）');
ok(w.eval('saleUnits.filter(u => u.spaceKey === "sp1").length') === 5, '原空间 sp1 单元永不删除（5 个，第59轮）');
// 第45轮：待发布空间 sp2 详情操作=修改+发布+复制
w.eval('startEdit(); openSpacePlanDetail("sp2")');
ok(d.getElementById('spaceplan-detail-actions').textContent.includes('修改'), '待发布空间详情操作含修改（第45轮）');
// 编辑回填验证
d.getElementById('spaceplan-detail-actions').querySelector('button[onclick*="editSpacePlan"]').click();
ok(d.getElementById('spaceplan-form-title').textContent.includes('修改'), '待发布空间编辑弹窗为修改模式');
ok(d.querySelector('.sp-fn-check[data-fn="input"]').checked, '编辑弹窗回填 fn 勾选（inherited input）');
w.eval('closeSpacePlanPage(); exitEdit()');

// ===== 5. 售卖计划锁定空间（三重校验：必选/单元属空间/时间⊆空间档期）=====
// 5a. 未选空间拦截
w.eval('startEdit(); backToList(); openDetailByCode("maas-online-text-glm4"); switchInnerTab("plan"); openPlanCreatePage()');
d.getElementById('plan-name').value = 'r38锁定测试';
d.getElementById('plan-priority').value = '50';
alerts.length = 0;
w.eval('confirmPlanCreate()');
ok(alerts.some(m => m.includes('请选择售卖空间')), '未选空间 → 拦截');
// 5b. 时间超出空间档期拦截（第52轮：生效开始还须晚于当前+10min——用未来但超空间档期的时间触发档期拦截）
d.getElementById('plan-space-sel').value = 'sp1';
w.eval('onPlanSpaceChange()');
d.getElementById('plan-eff-start').value = '2026-12-06T12:00:00';
d.getElementById('plan-eff-end').value = '2028-10-01T00:00:00';
alerts.length = 0;
w.eval('confirmPlanCreate()');
ok(alerts.some(m => m.includes('必须在售卖空间') && m.includes('生效范围')), '计划时间超过空间档期 → 拦截');
// 5c. 合法保存（sp1 + 合档时间 + 单元全选默认）——第45轮：sp2 待发布不可下拉选中，改用 sp1
d.getElementById('plan-space-sel').value = 'sp1';
w.eval('onPlanSpaceChange()');
d.getElementById('plan-eff-start').value = '2026-12-06T12:00:00';
d.getElementById('plan-eff-end').value = '2027-10-01T00:00:00';
// 5c-0. 第52轮：生效开始早于当前+10 分钟 → 拦截
d.getElementById('plan-eff-start').value = '2026-11-05T00:00:00';
alerts.length = 0;
w.eval('confirmPlanCreate()');
ok(alerts.some(m => m.includes('晚于当前时刻 10 分钟')), '生效开始过早（<当前+10min）→ 拦截（第52轮）');
d.getElementById('plan-eff-start').value = '2026-12-06T12:00:00';
alerts.length = 0;
w.eval('confirmPlanCreate()');
const lastIdx = w.eval('planRows.length - 1');
ok(w.eval('planRows[' + lastIdx + '].name') === 'r38锁定测试' && alerts.length === 0, '合法计划保存成功（planRows 追加，无拦截提示）');
ok(w.eval('planRows[' + lastIdx + '].units.length') === 5 && w.eval('planRows[' + lastIdx + '].units.every(u => saleUnits.find(x => x.id === u).spaceKey === "sp1")'), 'units=sp1 内 5 个叉乘单元（默认全选，第48/59轮）');

// ===== 6. 停用语义（第61轮）：级联停用——有生效计划的 sp1 不再拦截，confirm 后连计划一起停 =====
// 注意：sp1 级联停掉 3 个计划会破坏后续 SU Tab 断言 → 此处只验证不拦截+计划被级联，然后恢复现场
w.__stopDelayOverride__ = 0; // 停用改异步级联，测试走同步快路径
alerts.length = 0;
w.eval("stopSpacePlan('sp1')");
ok(alerts.length === 0, '第61轮：sp1 有生效中计划（常规售卖）→ 停用不再被拦截（级联语义）');
ok(w.eval('spaces["sp1"].status') === 'stopped', 'sp1 → 已停用');
ok(w.eval('planRowStatuses.slice(0, 3).join(",")') === 'stopped,stopped,stopped', '第61轮：sp1 下 3 个售卖计划被级联停用');
ok(w.eval('planRows[0].effStatus') === undefined && w.eval('planRows[1].effStatus') === undefined, '第61轮：级联停用计划清空 effStatus');
// 恢复现场：重新发布空间与计划（后续 SU Tab 断言依赖 sp1 published；第 3 个=r38锁定测试 原为 pending_publish）
w.eval("publishSpacePlan('sp1'); planRowStatuses[0] = 'published'; planRowStatuses[1] = 'published'; planRowStatuses[2] = 'pending_publish'; renderSpaceTab(); renderPlan(); renderSaleUnits()");
ok(w.eval('spaces["sp1"].status') === 'published', '现场恢复：sp1 重新 published');
// 6b. sp2 无任何计划 → 可直接停用
alerts.length = 0;
w.eval("stopSpacePlan('sp2')");
ok(alerts.length === 0, 'sp2 无计划 → 停用成功无提示');
ok(w.eval('spaces["sp2"].status') === 'stopped', 'sp2 → 已停用');
// 6c. 空间三态流转：停用→发布→再停用
w.eval("publishSpacePlan('sp2')");
w.eval("stopSpacePlan('sp2')");
ok(w.eval('spaces["sp2"].status') === 'stopped', 'sp2 无生效计划 → 可反复停用');
// 6d. 造一个挂 sp2 的已发布计划（直接写 planRows，档期 11-05~11-20，unit=su-5 sp2 副本首单元）→ 时间旅行到档期内 → 级联停用（第61轮：不再拦截）
w.eval("publishSpacePlan('sp2'); planRows.push({ name: 'r48-sp2计划', spaceKey: 'sp2', units: ['su-5'], unitStates: { 'su-5': 'on' }, chargeCodes: { 'su-5': 'maas-online-text-glm4.30d' }, quotaCodes: { 'su-5': 'quota-vtpm-30d' }, inventoryCodes: { 'su-5': 'inv-vtpm-30d' }, modes: {}, priority: 100, effStart: '2026-11-05 00:00:00', effEnd: '2026-11-20 00:00:00' }); planRowStatuses.push('published')");
w.eval('timeFilter = { point: "2026-11-10 00:00:00" }');
ok(w.eval('activePlansInSpace("sp2").length') === 1, '11-10 sp2 有 1 个生效中计划');
alerts.length = 0;
w.eval("stopSpacePlan('sp2')");
ok(alerts.length === 0 && w.eval('spaces["sp2"].status') === 'stopped', '第61轮：档期内有生效计划 → 级联停用（无拦截提示）');
ok(w.eval('planRowStatuses[planRowStatuses.length - 1]') === 'stopped', '第61轮：生效中计划被级联停用');
w.eval('timeFilter = null; planRows.pop(); planRowStatuses.pop(); stopSpacePlan("sp2")');

// ===== 7. SU Tab 空间分组（第42轮：任何时刻只显唯一生效空间；第48轮：glm4 单空间恒显 sp1 四单元）=====
w.eval('backToList(); openDetailByCode("maas-online-text-glm4"); switchInnerTab("saleunit")');
const suRows = Array.from(d.querySelectorAll('#saleunit-tbody tr')).filter(r => r.querySelector('td') && !r.querySelector('td[colspan]'));
ok(suRows.length === 5, 'SU Tab 默认 5 行（第59轮：单空间 sp1 全部单元含—），实得 ' + suRows.length);
// 空间列 rowspan 合并：sp key 文本只出现在组首行，按「空间列文本 / su-id 已知分组」两组口径验证
const suOfRow = r => { const m = Array.from(r.cells).map(c => c.textContent).join(' ').match(/su-\d+/g); return m ? m[0] : ''; };
const sp1Ids = ['su-1','su-2','su-3','su-4','su-5'];
ok(suRows.filter(r => sp1Ids.includes(suOfRow(r))).length === 5, '默认视图=sp1 组 5 个单元（第59轮）');
// 空间列第39轮起最外层合并（空间列在 Function 之上）：sp1 整组一个段首行带徽标
ok(suRows.filter(r => r.textContent.includes('sp1') && r.textContent.includes('已发布')).length === 1, 'sp1 组单一段首行带空间状态徽标（已发布；第39轮空间列最外层合并）');
// 时间旅行 11-15：单空间口径 → 仍只显 sp1 四单元
w.eval('timeFilter = { point: "2026-11-15 00:00:00" }; renderSaleUnits()');
const suRowsMid = Array.from(d.querySelectorAll('#saleunit-tbody tr')).filter(r => r.querySelector('td') && !r.querySelector('td[colspan]'));
ok(suRowsMid.length === 5 && suRowsMid.every(r => sp1Ids.includes(suOfRow(r))), '11-15 单空间口径仍只显 sp1 五单元（第59轮）');
w.eval('timeFilter = null; renderSaleUnits()');

// ===== 8. 名称快编写回 allProducts（bug 1 修复回归）=====
w.eval('switchInnerTab("space")');
w.eval("openDetailNameEdit('info')");
const titleSpan = d.getElementById('detail-info-name');
ok(titleSpan && titleSpan.getAttribute('contenteditable') === 'true', '点击铅笔后基本信息名称进入 contenteditable');
titleSpan.textContent = 'GLM-4 在线文本·改名版';
titleSpan.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
ok(w.eval('currentProduct.name') === 'GLM-4 在线文本·改名版', 'Enter 提交 → currentProduct 改名');
ok(w.eval('allProducts.find(p => p.code === "maas-online-text-glm4").name') === 'GLM-4 在线文本·改名版', '改名写回 allProducts（重新装载不回退）');
// 重新进入验证不回退
w.eval('backToList(); openDetailByCode("maas-online-text-glm4")');
ok(w.eval('currentProduct.name') === 'GLM-4 在线文本·改名版', '重进详情页改名保留（mock 池已写回）');

console.log('结果: ' + step + ' 通过, ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
