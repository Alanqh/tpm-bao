// 第67轮验证：钱包页资源包 vTPM 包优化——①可用范围去掉（列表卡/详情弹窗）②Pool 统一改工作组（wg- 口径）③交付详情改使用说明（核心=调用 API 须用新 model_name）
// 第67轮-fix1：使用说明/详情弹窗底部按钮条整体移除（右上角 icon + 遮罩点击可关）；使用说明去掉 Serverless 超量路由提示（429 提示保留）
// 第67轮-fix3：购买按钮（#package-purchase-link 飞书表单入口）去掉
const fs = require('fs');
const { JSDOM } = require('jsdom');

let pass = 0, fail = 0;
const ok = (c, msg) => { c ? (pass++, console.log('  ✓ ' + msg)) : (fail++, console.log('  ✗ ' + msg)); };
const section = (t) => console.log('\n== ' + t + ' ==');

const html = fs.readFileSync(__dirname + '/../prototype/wallet.html', 'utf8');
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/wallet.html?tab=package' });
const w = dom.window;
const d = w.document;
w.confirm = () => true;

// ===== 0. 页面加载默认 = 资源包 Tab =====
section('0. 页面加载');
ok(!d.getElementById('tab-package').classList.contains('hidden'), 'URL ?tab=package 默认展开资源包 Tab');
// 第69轮：资源包顶部卡不再展示计数（数字与「个生效中」文案均已去掉）
ok(!d.getElementById('package-active-count'), '顶部资源包卡无生效中计数元素（第69轮）');
ok(!d.querySelector('[data-tab="package"]').textContent.includes('个生效中'), '顶部资源包卡不再展示「个生效中」文案（第69轮）');
// fix3：购买按钮去掉
ok(!d.getElementById('package-purchase-link'), '购买按钮 #package-purchase-link 已删（fix3）');
ok(!d.querySelector('#tab-package a.sf-btn-primary'), '筛选栏区域无购买入口');

// ===== 1. 类型筛选 → 吞吐保障列表卡 =====
section('1. 列表卡片（vTPM 包）');
// fix2：类型筛选在状态筛选之前 + fix5：状态只分 全部/可用
const filterBarHtml = d.querySelector('#tab-package .flex.flex-wrap.items-center').innerHTML;
ok(filterBarHtml.indexOf('data-filter-type') !== -1 && filterBarHtml.indexOf('data-filter-status') !== -1
  && filterBarHtml.indexOf('data-filter-type') < filterBarHtml.indexOf('data-filter-status'), '筛选栏顺序=类型在前、状态在后（fix2）');
// 第69轮：吞吐保障排在额度抵扣前面
const typeBtns = Array.from(d.querySelectorAll('[data-filter-type]'));
ok(typeBtns.map(b => b.dataset.filterType).join(',') === 'reserved,deduction', '类型筛选顺序=吞吐保障在前、额度抵扣在后（第69轮）,实得 ' + typeBtns.map(b => b.dataset.filterType).join(','));
ok(typeBtns[0].classList.contains('active'), '默认选中吞吐保障（第69轮）');
const statusBtns = Array.from(d.querySelectorAll('[data-filter-status]'));
ok(statusBtns.map(b => b.dataset.filterStatus).join(',') === 'all,active', '状态筛选只分 全部/可用（fix5，used/expired 收敛）,实得 ' + statusBtns.map(b => b.dataset.filterStatus).join(','));
ok(statusBtns[1].textContent.includes('可用'), '第二个状态按钮文案=可用');
d.querySelector('[data-filter-type="reserved"]').click();
const cards = Array.from(d.querySelectorAll('#my-package-grid .package-item'));
ok(cards.length === 3, '吞吐保障筛选后 3 张卡（cancelled 不展示）,实得 ' + cards.length);
ok(cards[0].querySelector('h3').textContent === 'DeepSeek V4.1', '首卡模型名 = DeepSeek V4.1');
// fix5：状态=可用 时只剩 active 包
d.querySelector('[data-filter-status="active"]').click();
const activeCards = Array.from(d.querySelectorAll('#my-package-grid .package-item'));
ok(activeCards.length === 2, '吞吐保障 + 可用 = 2 张卡（P001/P002）,实得 ' + activeCards.length);
ok(activeCards.every(c => c.className.includes('active') || c.textContent.includes('生效中')), '可用状态下均为生效中卡');
d.querySelector('[data-filter-status="all"]').click();

// 1a. 可用范围去掉（列表卡）
const cardTxt = cards[0].textContent;
ok(!cardTxt.includes('可用范围'), '列表卡片不再展示「可用范围」');
ok(!w.eval("packages.some(p => 'scope' in p)"), 'mock 数据不再携带 scope 字段');

// 1b. pool → 工作组（列表卡）
ok(cardTxt.includes('工作组：wg-alpha'), '列表卡片展示「工作组：wg-alpha」');
ok(!cards[0].textContent.includes('proj-'), '列表卡片无 proj- 旧 Pool 口径');
ok(cardTxt.includes('有效期'), '有效期为首个信息行');

// 1c. 交付详情 → 使用说明（列表卡按钮）
const actionsHtml = cards[0].innerHTML;
ok(actionsHtml.includes('>使用说明<'), '列表卡片按钮文案 = 使用说明');
ok(!actionsHtml.includes('交付详情'), '列表卡片无「交付详情」文案');
ok(actionsHtml.includes('monitor.html?pkg=pkg-fd7bdf8czadffz4b08zba08zd0f1891aa1fd'), '列表卡片保留「查看监控」入口');

// 1d. 额度抵扣卡片无工作组行（Tokens 包）
d.querySelector('[data-filter-type="deduction"]').click();
const dedCards = Array.from(d.querySelectorAll('#my-package-grid .package-item'));
ok(dedCards.length === 2, '额度抵扣 2 张卡');
ok(!dedCards[0].textContent.includes('工作组'), '额度抵扣卡片无工作组行');
ok(dedCards[0].textContent.includes('有效期'), '额度抵扣卡片保留有效期');

// ===== 2. 详情弹窗 =====
section('2. 详情弹窗');
w.eval("openDetail('pkg-fd7bdf8czadffz4b08zba08zd0f1891aa1fd')");
const detailTxt = d.getElementById('detail-modal').textContent;
ok(detailTxt.includes('工作组') && !detailTxt.includes('>Pool<'), '详情信息行 Pool → 工作组');
ok(d.getElementById('modal-pool').textContent === 'wg-alpha', '详情工作组值 = wg-alpha');
ok(!detailTxt.includes('可用范围'), '详情弹窗不再展示「可用范围」');
ok(d.getElementById('modal-serverless-row').textContent.includes('超量路由 Serverless'), '超量策略行保留（Serverless）');
ok(detailTxt.includes('资源包 ID') && detailTxt.includes('pkg-fd7bdf8czadffz4b08zba08zd0f1891aa1fd'), '资源包 ID 行保留');
// 折算系数/SLO 预览入口仍可用
ok(!d.getElementById('modal-rule-actions').classList.contains('hidden'), '折算系数/SLO 预览入口保留');
// fix1：底栏按钮整体移除，右上角 icon/遮罩关闭提示替代
ok(!d.getElementById('modal-actions'), '详情弹窗底部按钮条已移除（fix1）');
ok(!detailTxt.includes('查看监控') && !detailTxt.includes('使用说明') && !detailTxt.includes('>关闭<'), '详情弹窗无 关闭/查看监控/使用说明 按钮（fix1）');
ok(!detailTxt.includes('右上角关闭'), 'fix4：无「右上角关闭或点击遮罩区域可关闭」提示行');
ok(!!d.querySelector('#detail-modal .fa-xmark'), '右上角关闭 icon 保留');
w.eval("openRulePreview('factors')");
ok(d.getElementById('rule-title').textContent === '折算系数', '折算系数预览弹窗仍正常打开');
w.eval("closeRulePreview()");
w.eval("closeModal()");

// serverless=false 的包：超量策略显示限流 429
w.eval("openDetail('P002')");
ok(d.getElementById('modal-serverless').textContent.includes('超量限流'), 'P002 超量策略 = 超量限流（429 口径文案）');
w.eval("closeModal()");

// ===== 3. 使用说明弹窗（原交付详情）=====
section('3. 使用说明弹窗');
w.eval("openDelivery('pkg-fd7bdf8czadffz4b08zba08zd0f1891aa1fd')");
const usageTxt = d.getElementById('delivery-modal').textContent;
// 标题
ok(d.getElementById('delivery-modal').querySelector('h3').textContent === '使用说明', '弹窗标题 = 使用说明');
// 核心：新 model_name
ok(d.getElementById('delivery-final').textContent === 'wg-alpha:deepseek-v4.1', '专属 model_name = wg-alpha:deepseek-v4.1（工作组名称:原模型名称）');
ok(usageTxt.includes('专属 model_name'), '强调「专属 model_name」');
ok(usageTxt.includes('替换原模型名') || usageTxt.includes('替换为上方专属 model_name'), '明确提示替换原模型名使用');
ok(usageTxt.includes('格式：工作组名称:原模型名称'), '格式说明 = 工作组名称:原模型名称');
// 使用步骤
ok(usageTxt.includes('使用步骤'), '含「使用步骤」区块');
ok(usageTxt.includes('仅 model_name 变化') || usageTxt.includes('model_name 变化'), '说明其余参数无需调整');
// 旧 grid（接入 Pool/预留吞吐/有效期/超量策略四格）已移除
ok(!d.getElementById('delivery-grid'), '原「交付关键信息」四格已移除');
ok(!usageTxt.includes('接入 Pool'), '无「接入 Pool」字样');
// 示例代码
ok(d.getElementById('delivery-example').textContent.includes('wg-alpha:deepseek-v4.1'), 'cURL 示例的 model 参数 = 新 model_name');
const exBefore = d.getElementById('delivery-example').textContent;
w.eval("switchDeliveryLanguage('python')");
ok(d.getElementById('delivery-example').textContent.includes('wg-alpha:deepseek-v4.1') && d.getElementById('delivery-example').textContent !== exBefore, 'Python 示例同步新 model_name');
w.eval("switchDeliveryLanguage('node')");
ok(d.getElementById('delivery-example').textContent.includes('wg-alpha:deepseek-v4.1'), 'Node.js 示例同步新 model_name');
// fix1：底部按钮条移除（右上角 icon/遮罩可关）
ok(!usageTxt.includes('查看监控') && !usageTxt.includes('>关闭<'), '使用说明弹窗无 关闭/查看监控 底部按钮（fix1）');
ok(!d.getElementById('delivery-usage-link'), ' delivery-usage-link 元素已删（fix1）');
ok(!!d.querySelector('#delivery-modal .fa-xmark'), '右上角关闭 icon 保留');
// 超量提示：Serverless 提示去掉（fix1），429 提示保留
ok(!usageTxt.includes('Serverless'), '无「超量路由 Serverless」提示（fix1）');
ok(!!d.getElementById('delivery-overflow-tip'), '429 提示容器保留（limit 包使用）');
w.eval("closeDelivery()");

// serverless=false 的包超量提示仍为 429
w.eval("openDelivery('P002')");
ok(d.getElementById('delivery-overflow-tip').textContent.includes('429') && !d.getElementById('delivery-overflow-tip').classList.contains('hidden'), 'P002 超量提示 = 429 限流（保留）');
w.eval("closeDelivery()");

// ===== 4. wg- 口径全量一致性 =====
section('4. wg- 口径一致性');
const allBinds = w.eval("packages.filter(p => p.type === 'reserved').map(p => p.bind)");
ok(allBinds.every(b => /^wg[a-z0-9-]*:[a-z0-9.\-]+$/.test(b)), '所有 vTPM 包 bind 均为 工作组名称:原模型名称 格式: ' + JSON.stringify(allBinds));
ok(allBinds.every(b => b.startsWith('wg')), '所有工作组 code 以 wg 开头（第66轮后台口径）');
ok(!html.includes('proj-'), '页面无 proj- 旧 Pool 数据');
ok(!html.includes('/Pool 对象名/'), '无旧格式说明「/Pool 对象名/model」');

console.log('\n结果: ' + pass + ' 通过, ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
