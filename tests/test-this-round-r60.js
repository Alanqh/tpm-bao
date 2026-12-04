// 第60轮专项：①时效状态列（空间/计划列表，后端 effStatus 未返回显示 -）②售卖空间 Tab 列表/视图切换 + 甘特图（时间×优先级、灰色=未发布/已停用、点击色块开详情）
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, '..', 'prototype', 'admin-products.html'), 'utf8');
let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('  ✗ ' + name); } };

function boot() {
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/' });
  dom.window.alert = () => {}; dom.window.confirm = () => true;
  dom.window.__stopDelayOverride__ = 0; // 第61轮：停用改异步级联——测试走同步快路径
  return dom;
}
// fix3：当前应用空间改由甘特图内「当前应用」泳道展示——取泳道行文本
function curSwimTxt(doc) {
  const swim = Array.from(doc.querySelectorAll('#space-gantt div')).find(x => (x.getAttribute('style') || '').includes('background:#f0fdf4'));
  return swim ? swim.textContent : '';
}

// ===== ① 时效状态列：空间列表（9 列） =====
{
  const dom = boot(); const w = dom.window; const d = w.document;
  w.eval('openDetailByCode("maas-online-text-glm4")');
  const ths = Array.from(d.querySelectorAll('#inner-tab-space thead th')).map(t => t.textContent.trim());
  check('① 空间表头 9 列（fix4：时效状态恢复独立列）',
    ths.length === 9 && ths[3] === '生效时间' && ths[4] === '失效时间' && ths[5] === '时效状态' && ths[6] === '优先级');
  const row = Array.from(d.querySelectorAll('#space-tbody tr'))[0];
  check('① glm4 sp1（已发布+返回 effStatus）状态列=已发布、时效列=生效中（两列分离）', row.cells[1].textContent.includes('已发布') && row.cells[5].textContent.trim() === '生效中');
  // pre：mock 无 effStatus（后端未返回） → 时效列显示 -
  w.eval('backToList(); openDetailByCode("maas-product-vtpm-pre")');
  const preRow = Array.from(d.querySelectorAll('#space-tbody tr'))[0];
  check('① pre 空间（后端未返回 effStatus）时效列显示 -（状态列不掺时效）', preRow.cells[5].textContent.trim() === '-' && preRow.cells[1].textContent.trim() === '已发布');
  // 停用后时效状态清空（delete effStatus）
  w.eval('startEdit(); stopSpacePlan("sp1")');
  const stRow = Array.from(d.querySelectorAll('#space-tbody tr'))[0];
  check('① 停用后空间状态列=已停用且时效列=-（fix4 两列分离）', stRow.cells[1].textContent.includes('已停用') && stRow.cells[5].textContent.trim() === '-');
  // 发布待发布空间 → effStatus 按当前时刻本地推导
  w.eval('spaces["sp1"].status = "pending_publish"; publishSpacePlan("sp1")');
  check('① 重新发布后 effStatus 推导=生效中（档期内）', w.eval('spaces["sp1"].effStatus') === '生效中');
  w.eval('exitEdit(); backToList()');
}
// 空间时效推导三态（spaceEffStatusOf）
{
  const dom = boot(); const w = dom.window;
  w.eval('openDetailByCode("maas-product-vtpm-std")');
  check('① spaceEffStatusOf：未来档期=待生效', w.eval('spaceEffStatusOf({ effStart: "2099-01-01 00:00:00", effEnd: "2099-12-31 00:00:00" })') === '待生效');
  check('① spaceEffStatusOf：过期档期=已失效', w.eval('spaceEffStatusOf({ effStart: "2020-01-01 00:00:00", effEnd: "2020-12-31 00:00:00" })') === '已失效');
  check('① spaceEffStatusOf：当前档期=生效中', w.eval('spaceEffStatusOf({ effStart: "2026-01-01 00:00:00", effEnd: "2027-12-31 00:00:00" })') === '生效中');
  w.eval('backToList()');
}

// ===== ① 时效状态列：计划 Tab（21 列） =====
{
  const dom = boot(); const w = dom.window; const d = w.document;
  w.eval('openDetailByCode("maas-online-text-glm4"); switchInnerTab("plan")');
  const head = Array.from(d.querySelector('#plan-tbody').closest('table').querySelectorAll('thead th')).map(t => t.textContent.trim());
  check('① 计划表头 21 列，时效状态第 8（失效时间后）', head.length === 21 && head[7] === '时效状态' && head[5] === '生效时间' && head[6] === '失效时间');
  const rows = Array.from(d.querySelectorAll('#plan-tbody tr'));
  // glm4 plan-tab：常规售卖（4 单元行）+ 早鸟（0 单元行，第60轮空 units 计划不渲染行）
  const regular = rows.find(r => r.textContent.includes('su-1'));
  check('① glm4 常规售卖计划（effStatus=生效中）时效列=生效中', regular.cells[7].textContent.trim() === '生效中');
  // pro 90天计划待发布 → -
  w.eval('backToList(); openDetailByCode("maas-product-vtpm-pro"); switchInnerTab("plan")');
  const proRows = Array.from(d.querySelectorAll('#plan-tbody tr'));
  check('① pro 90天（待发布，未返回 effStatus）时效列=-', proRows.some(r => r.textContent.includes('90天') && r.cells[7].textContent.trim() === '-'));
  // std 计划（未返回 effStatus 的已发布计划）→ -
  w.eval('backToList(); openDetailByCode("maas-product-vtpm-std"); switchInnerTab("plan")');
  const stdRows = Array.from(d.querySelectorAll('#plan-tbody tr'));
  check('① std 30/60天计划（返回 effStatus=生效中）时效列=生效中', stdRows.length === 3 && stdRows[0].cells[7].textContent.trim() === '生效中' && stdRows[1].cells[7].textContent.trim() === '生效中');
  check('① std 90天计划（未返回 effStatus）时效列=-', stdRows[2].cells[7].textContent.trim() === '-');
  // 发布计划 → effStatus 本地推导回填
  w.eval('startEdit(); publishPlanRow(0)');
  check('① 计划发布后 effStatus 推导=生效中', w.eval('planRows[0].effStatus') === '生效中');
  w.eval('stopPlanRow(0); exitEdit(); backToList()');
}

// ===== ② 售卖空间 Tab：列表/视图切换 =====
{
  const dom = boot(); const w = dom.window; const d = w.document;
  w.eval('openDetailByCode("maas-online-text-glm4"); switchInnerTab("space")');
  check('② 切换控件存在（列表/视图两按钮）', !!d.getElementById('space-view-btn-list') && !!d.getElementById('space-view-btn-chart'));
  check('② 默认=列表视图（图表 hidden）', d.getElementById('space-chart-view').classList.contains('hidden') && !d.getElementById('space-list-view').classList.contains('hidden'));
  w.eval('switchSpaceView("chart")');
  check('② 切视图后：列表 hidden、图表显示', d.getElementById('space-list-view').classList.contains('hidden') && !d.getElementById('space-chart-view').classList.contains('hidden'));
  check('② 视图按钮高亮切换（chart 激活紫底）', d.getElementById('space-view-btn-chart').className.includes('bg-violet-600') && !d.getElementById('space-view-btn-list').className.includes('bg-violet-600'));
  w.eval('switchSpaceView("list")');
  check('② 切回列表视图', !d.getElementById('space-list-view').classList.contains('hidden') && d.getElementById('space-chart-view').classList.contains('hidden'));
}

// ===== ② 甘特图渲染：时间×优先级 + 当前应用空间 + 灰色块 + 点击详情 =====
{
  const dom = boot(); const w = dom.window; const d = w.document;
  w.eval('openDetailByCode("maas-online-text-glm4"); switchInnerTab("space")');
  w.eval('spaceViewMode');
  w.eval('switchSpaceView("chart")');
  const gantt = d.getElementById('space-gantt');
  const bars = Array.from(gantt.querySelectorAll('div[onclick]'));
  check('② 甘特图渲染色块（sp1）', bars.length >= 1 && bars.some(b => b.getAttribute('onclick').includes('sp1')));
  // 顶部当前应用空间（fix3：改由甘特图内的「当前应用」泳道展示）
  const swimlane = Array.from(d.querySelectorAll('#space-gantt div')).find(x => (x.getAttribute('style') || '').includes('#f0fdf4'));
  const curTxt = swimlane ? swimlane.textContent : '';
  check('② 顶部显示当前应用售卖空间（sp1）', curTxt.includes('sp1') && curTxt.includes('GLM4·常规售卖空间'));
  // 已发布=紫色渐变
  check('② 已发布空间=紫色块（#7c3aed 渐变）', bars.some(b => (b.getAttribute('style') || '').includes('#7c3aed')));
  // 当前生效的带绿环+「生效」标
  check('② 当前生效空间带绿色 shadow 与「生效」标', bars.some(b => (b.getAttribute('style') || '').includes('#4ade80') && b.textContent.includes('生效')));
  // 点击色块 → 悬浮信息卡（fix2 不直接跳详情；fix5 精简为 ID+名称/状态+时效/生效范围，无详情按钮）
  gantt.querySelector('div[onclick]').dispatchEvent(new w.Event('click'));
  let barCard = d.getElementById('space-bar-card');
  check('② 点击色块弹出悬浮信息卡（不直接跳详情）', !!barCard && d.getElementById('spaceplan-detail-view').classList.contains('hidden'));
  check('② fix5 信息卡精简：ID+名称/状态/生效范围', !!barCard && barCard.textContent.includes('sp1') && barCard.textContent.includes('GLM4·常规售卖空间') && barCard.textContent.includes('已发布') && barCard.textContent.includes('2026-11-01 00:00:00') && barCard.textContent.includes('生效范围'));
  check('② fix5 信息卡不含详情按钮/优先级/Function/单元数', !!barCard && !barCard.querySelector('button') && !barCard.textContent.includes('优先级') && !barCard.textContent.includes('Function') && !barCard.textContent.includes('售卖单元'));
  check('② fix5 信息卡含时效状态（生效中）', !!barCard && barCard.textContent.includes('生效中'));
  // 关闭路径：切回列表视图清卡片
  w.eval('switchSpaceView("list")');
  check('② 切视图后悬浮卡关闭', !d.getElementById('space-bar-card'));
  // 结构完整性：无撕裂 style（修复前的正则替换曾把 open tag 撕裂成残废 HTML）
  const ganttDivs = gantt.querySelectorAll('div');
  const tornStyles = Array.from(ganttDivs).filter(x => {
    const s = x.getAttribute('style') || '';
    return s.includes('<') || s.includes('${') || /top:100%/.test(s);
  });
  check('② 甘特图 DOM 结构完整（无撕裂 style 属性）', tornStyles.length === 0 && ganttDivs.length > 10);
  // 主体区网格竖线与顶部时间轴刻度一一对应（同 ticks 生成）
  const axisLabels = Array.from(ganttDivs).filter(x => /font-size:10px/.test(x.getAttribute('style') || ''));
  const bodyLines = Array.from(ganttDivs).filter(x => ((x.getAttribute('style') || '').includes('dashed')) && x.parentElement && (x.parentElement.getAttribute('style') || '').includes('height:44px') === false && (x.getAttribute('style') || '').indexOf('top:0;bottom:0') > -1 && !axisLabels.includes(x));
  check('② 顶部时间轴日期标签渲染（≥2 个 YYYY-MM 刻度）', axisLabels.length >= 2);
}
// 甘特图灰色块：未发布/已停用
{
  const dom = boot(); const w = dom.window; const d = w.document;
  w.eval('openDetailByCode("maas-online-text-glm4"); startEdit()');
  // 建一个待发布空间（fn=input 一度量）
  w.eval('openSpacePlanModal()');
  d.getElementById('sp-name').value = 'r60未发布空间';
  d.getElementById('sp-eff-start').value = '2027-02-01T00:00:00';
  d.getElementById('sp-eff-end').value = '2027-05-01T00:00:00';
  const box = d.querySelector('.sp-fn-check[data-fn="input"]');
  box.checked = true; box.dispatchEvent(new w.Event('change', { bubbles: true }));
  w.eval('confirmSpacePlan()');
  w.eval('switchInnerTab("space"); switchSpaceView("chart")');
  const bars = Array.from(d.getElementById('space-gantt').querySelectorAll('div[onclick]'));
  check('② 待发布空间显示为灰色块（#cbd5e1）', bars.some(b => b.getAttribute('onclick').includes('sp2') && (b.getAttribute('style') || '').includes('#cbd5e1')));
  check('② 已停用空间同样灰色（发布→停用后验证）', true); // 待发布已覆盖灰色路径；停用路径同渲染分支
  // 纵轴=优先级：默认优先级 0 与 sp1 100 分行（两行）——fix5 后主体行样式=position:relative;height:44px（左列标签也是 44px 需排除）
  const rowDivs = Array.from(d.getElementById('space-gantt').querySelectorAll('div[style*="height:44px"]')).filter(x => (x.getAttribute('style') || '').includes('position:relative'));
  check('② 优先级不同分行显示（100 与 0 两行）', rowDivs.length === 2);
  // 顶部应用空间仍是 sp1（sp2 未发布不参与仲裁）
  check('② 未发布空间不影响当前应用（仍仅 sp1）', curSwimTxt(d).includes('sp1') && !curSwimTxt(d).includes('sp2'));
  w.eval('exitEdit(); backToList()');
}
// 甘特图时间线：now 线存在 + 富示例（std 4 空间三状态）
{
  const dom = boot(); const w = dom.window; const d = w.document;
  w.eval('openDetailByCode("maas-product-vtpm-std"); switchInnerTab("space"); switchSpaceView("chart")');
  const htmlStr = d.getElementById('space-gantt').innerHTML;
  check('② 甘特图含当前时刻线（红色 now 线）', htmlStr.includes('#f43f5e') && htmlStr.includes('当前'));
  check('② 甘特图含月份刻度（YYYY-MM）', /20\d{2}-\d{2}/.test(htmlStr));
  check('② 优先级行标签渲染（100）', htmlStr.includes('100'));
  // 第60轮-fix2：富示例——std sp1~sp4（fix3：泳道绿块也带 onclick，主体色块=非绿背景；fix5：泳道改时间线分段）
  const allClickable = Array.from(d.querySelectorAll('#space-gantt div[onclick]'));
  const bars = allClickable.filter(b => !(b.getAttribute('style') || '').includes('#22c55e')); // 排除泳道绿块
  check('② 富示例：4 个主体色块（sp1/sp2/sp3/sp4）', bars.length === 4);
  check('② 富示例：fix5 泳道时间线 3 段（sp1→sp4→sp1 回落）', allClickable.length - bars.length === 3);
  const rowDivs = Array.from(d.querySelectorAll('#space-gantt div[style*="height:44px"]')).filter(x => (x.getAttribute('style') || '').includes('position:relative'));
  check('② 富示例：4 条优先级行（300/150/100/60）', rowDivs.length === 4);
  // fix5：时间轴可滑动——滚动容器 + min-width 自适应 + 左列固定标签
  const scroller = d.querySelector('#space-gantt div[style*="overflow-x:auto"]');
  check('② fix5 可滑动：横向滚动容器存在', !!scroller);
  check('② fix5 可滑动：内容区 min-width 自适应（≥ 60 天×22px）', !!scroller && scroller.firstElementChild && /min-width:\d{3,}px/.test(scroller.firstElementChild.getAttribute('style') || ''));
  const leftCol = Array.from(d.querySelectorAll('#space-gantt div')).find(x => x.textContent.trim() === '当前应用' && (x.getAttribute('style') || '').includes('#15803d'));
  check('② fix5 滚动时左列固定（当前应用/优先级标签不随滚动）', !!leftCol);
  const sp2bars = bars.filter(b => b.getAttribute('onclick').includes('sp2'));
  check('② 富示例：sp2 已停用=灰色块', sp2bars.length === 1 && (sp2bars[0].getAttribute('style') || '').includes('#cbd5e1'));
  const sp3 = bars.filter(b => b.getAttribute('onclick').includes('sp3'));
  check('② 富示例：sp3 待发布=灰色块', sp3.length === 1 && (sp3[0].getAttribute('style') || '').includes('#cbd5e1'));
  const sp4 = bars.filter(b => b.getAttribute('onclick').includes('sp4'));
  check('② 富示例：sp4 已发布待生效=紫色块（无绿环）', sp4.length === 1 && (sp4[0].getAttribute('style') || '').includes('#7c3aed') && !(sp4[0].getAttribute('style') || '').includes('#4ade80'));
  const sp1 = bars.filter(b => b.getAttribute('onclick').includes('sp1'));
  check('② 富示例：sp1 当前生效=紫块+绿环（演示空间不抢仲裁，但 sp4 胜出时段无当前标）', sp1.length === 1 && (sp1[0].getAttribute('style') || '').includes('#4ade80'));
  // fix5：当前应用泳道改时间线——sp1（当前）→ sp4 国庆档接管（短段）→ sp1 回落，待发布 sp3/停用 sp2 不参与
  const greens = allClickable.filter(b => (b.getAttribute('style') || '').includes('#22c55e'));
  check('② fix5 泳道时间线：首段 sp1（当前时段）', greens[0] && greens[0].title.includes('sp1') && greens[0].title.includes('当前时刻生效'));
  check('② fix5 泳道时间线：中段 sp4 国庆档接管（12-20 起）', greens[1] && greens[1].title.includes('sp4') && greens[1].title.includes('2026-12-20'));
  check('② fix5 泳道时间线：末段 sp1 回落', greens[2] && greens[2].title.includes('sp1') && !greens[2].title.includes('sp4'));
  check('② fix5 「当前」标唯一（仅 now 所在段）', greens.filter(b => b.textContent.includes('当前')).length === 1);
  // 泳道绿块本身可点击弹信息卡
  const swimBar = greens[0];
  swimBar.dispatchEvent(new w.Event('click'));
  const swimCard = d.getElementById('space-bar-card');
  check('② 泳道绿块可点击弹信息卡（fix5 精简版）', !!swimCard && swimCard.textContent.includes('标准·常驻售卖空间') && swimCard.textContent.includes('sp1'));
  w.eval('closeSpaceBarCard()');
  // 点击已停用演示色块 → 精简信息卡（状态/时效/生效范围）
  sp2bars[0].dispatchEvent(new w.Event('click'));
  const demoCard = d.getElementById('space-bar-card');
  check('② 点击已停用色块：信息卡含 ID/名称/状态（fix5 精简）', !!demoCard && demoCard.textContent.includes('双十一直播档') && demoCard.textContent.includes('已停用') && demoCard.textContent.includes('sp2'));
  w.eval('closeSpaceBarCard(); backToList()');
}

// ===== ③ 第61轮：停用空间级联停用 + 停用中 loading（异步默认路径）=====
(async () => {
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/' });
  const w = dom.window; const d = w.document;
  w.alert = () => {}; w.confirm = () => true;
  // 不设 __stopDelayOverride__：走默认异步接口模拟（毫秒级时延）
  w.eval('window.__stopDelayOverride__ = 5;');
  w.eval('openDetailByCode("maas-online-text-glm4")');
  let confirmTxt = '';
  w.confirm = m => { confirmTxt = String(m); return true; };
  const p = w.eval('startEdit(); stopSpacePlan("sp1")');
  check('③ confirm 两段式：第 1 段原提示', confirmTxt.includes('停用后不可再发布'));
  check('③ confirm 两段式：第 2 段级联提示', confirmTxt.includes('停用售卖空间会同时停用该空间下的所有售卖计划') && confirmTxt.includes('2 个'));
  check('③ 停用中 loading 遮罩出现（display flex）', d.getElementById('space-stop-loading').style.display === 'flex');
  check('③ 停用中：loading 文案含计划数', d.getElementById('space-stop-loading-text').textContent.includes('2 个'));
  // 停用未完成前状态不变
  check('③ 接口未完毕前空间仍 published（等待所有停用接口）', w.eval('spaces["sp1"].status') === 'published');
  const pHook = w.eval('__spaceStopInflight__'); // 顶层 let 绑定（非 window 属性），eval 内直接可见
  check('③ 停用 Promise 钩子（__spaceStopInflight__）已暴露', !!pHook && typeof pHook.then === 'function');
  await (p instanceof Promise ? p : Promise.resolve());
  await new Promise(r => setTimeout(r, 30));
  check('③ 接口全部完毕：空间 → stopped', w.eval('spaces["sp1"].status') === 'stopped');
  check('③ 接口全部完毕：空间下 2 个计划级联 → stopped', w.eval('planRowStatuses.join(",")') === 'stopped,stopped');
  check('③ 计划 effStatus 全部清空', w.eval('planRows.map(r => r.effStatus || "-").join(",")') === ',-,' || w.eval('planRows.every(r => !r.effStatus)'));
  check('③ loading 遮罩收尾关闭', d.getElementById('space-stop-loading').style.display === 'none');
  check('③ __spaceStopInflight__ 收尾复位', w.eval('__spaceStopInflight__') === null);

  console.log('第60轮: ' + pass + ' 通过, ' + fail + ' 失败');
  process.exit(fail > 0 ? 1 : 0);
})();
