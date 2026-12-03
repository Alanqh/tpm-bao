# TPM 保障包项目长期笔记

## 项目概述
硅基流动（SiliconFlow）「预留 vTPM / 在线文本」商品管理前端原型（纯 HTML + Tailwind CDN + 内联 JS mock，静态可部署）。仓库根：`/Users/lqh/Documents/ChatGPT/TPM保障包/`，页面在 `prototype/` 下。**第60轮 fix2/fix3 + 本地第61轮（停用级联）已完成**：main b19f753 / gh-pages 26c518d，33 套 1328 项全绿。

## 分线合并事件（2026-12-03）
- 远程另一会话完成了并行的「第60~64轮」（编号撞车）：61=admin-workgroups.html 工作组管理页+交付页改直接输入购买量；62=工作组 Serverless 模型列表配置三相；63=手动交付独立成页（被 revert 后 64 重做）；64=交付页真页面布局+列表页统一预留 vTPM 包口径。
- 本地第60轮（时效状态+甘特图）push 时 non-fast-forward → `git fetch` 后 `git pull --rebase origin main` 一次成功（唯一交集文件 admin-products.html，git 自动合并语义正确，全套回归验证）。
- **远程线遗留测试债务**：r14 仍测旧弹窗 #modal-grant（交付已拆到 admin-grant.html，admin-packages 只剩列表/详情）→ 本轮重写 r14 为双页面版 43 项。
- **教训：push 被拒不一定是网络，先 fetch 看远程是否分线；合并后须跑全套回归验证语义**；worktree 里的 gh-pages 也是旧的需先 `git pull --rebase origin gh-pages`。

## 第60轮（本地线，现行）：时效状态列 + 空间甘特图视图
- **①时效状态（effStatus）**：后端为已发布空间/计划返回（待生效/生效中/已失效），未返回显示 -。发布时前端用 `spaceEffStatusOf`/`planEffStatusOf` 本地推导（now<effStart=待生效；档期内=生效中；>effEnd=已失效），停用后 `delete effStatus`；renderPlan 仅 published 行渲染。计划 Tab 20→21 列（第 8 列，售卖单元=cells[8]）——注意第57轮已删操作列，此为 8/20 基础上的插列。**fix3 后空间列表回到 8 列：时效徽标并入状态列两行堆叠（状态徽标上/时效下，未返回小灰 -），Function 列回 cells[6]**。
- mock：std/pro sp1=生效中、pre 故意不返回（演示 -）、glm4 加第二个空 units 早鸟计划（已失效，priority 50，档期 2026-10）。
- **②甘特图**（renderSpaceGantt + switchSpaceView('list'|'chart')）：横轴时间（档期 min/max ±3% + 整月刻度 + 红 now 线）、纵轴优先级降序每行 44px；色块紫渐变 #7c3aed（已发布）/灰 #cbd5e1（待发布/停用），绿 ring #4ade80+「生效」标=当前 fn 仲裁冠军；顶部当前应用空间=per-fn effectiveSpaceAt 冠军集合（可为空「无」）。**fix2：点击色块=showSpaceBarCard 悬浮信息卡（非直接跳详情；卡内按钮跳 openSpacePlanDetail；点空白/滚动/切视图/重渲关闭）**；主体区竖线用独立 gridLinesHtml 模板（**勿用正则从 gridHtml 剥标签——曾撕裂 open tag 致布局错乱，9e6c67f 修复**）。
- **fix2 富示例（std）**：sp2 已停用双11档（300，2026-11-01~15）/sp3 待发布 618 档（60，2027-05~06）/sp4 已发布待生效国庆档（150，2027-09~10）；fnDims={} 空=不参与仲裁/不生成单元，**fix3 起仍入空间列表（列表与甘特图全量一致性：Function=未配置/维度组合=未配置 fn（不参与仲裁））**。std 建/复制空间编号从 sp5 起。
- **fix3 甘特图改造**：时间轴移底部（axisRow=gridHtml.replace(/top:100%/g,'top:2px')，**必须 g 标志**）；新增顶部「当前应用」泳道（浅绿 #f0fdF4 背景横行，champSet 绿渐变条 #4ade80→#22c55e 可点弹信息卡，无冠军「—（无生效空间）」）；删除 #space-chart-current 元素（测试用 curSwimTxt 辅助函数按 background:#f0fdf4 定位）；组装序：泳道→主体→底部时间轴。
- **③跨日 flaky 第三次踩**：测试写死 2026-11-12/2026-12-01 相继过期被「+10min」拦截 → 全部推远 2026-12-20~2027-12；r49/r51 还须确保在空间档期内（超档期被三重校验拦截）。
- 测试：r60 套件 58 项（fix2 信息卡+fix3 泳道+第61轮异步 loading）；适配 12+5+7 套。

## 本地第61轮（现行）：停用空间级联停用 + 停用中 loading
- **语义反转**：删「有生效计划先停用」alert 拦截——停用空间**同时停用其下所有售卖计划**（status→stopped+delete effStatus）；activePlansInSpace 保留。
- 两段式 confirm：原提示+「\n\n注意：停用售卖空间会同时停用该空间下的所有售卖计划（共 N 个：名列表），请谨慎操作。」（无计划时「当前空间下无售卖计划」）。
- 「停用中」loading：#space-stop-loading 遮罩（body 尾，**inline style display 控制——jsdom 无 Tailwind**）；mock 接口 400ms/个×（空间+每个非停用态计划）Promise.all 全完毕才统一收尾（改状态+清 effStatus+重渲+关遮罩+复位钩子）。
- **测试钩子**：window.__stopDelayOverride__=0 → 同步快路径（立即 finish，兼容同步断言）；异步暴露顶层 let __spaceStopInflight__（Promise，**非 window 属性，jsdom 用 w.eval() 取**）。
- 适配 7 套：smoke-r26/r29（confirm=false 只验文案避免级联破坏后续断言）/r38（sp1 级联停 3 计划+恢复现场 planRowStatuses[2]=pending_publish）/r52/r25/r28/r60（尾部 11 项异步用例，47→58）。**全套 33 套 1328 项全绿**。踩坑：macOS 无 timeout 命令（exit 127）。

## 远程线第61~64轮（现行，另一会话；编号与本地第61轮撞车）
- **admin-workgroups.html**（849 行）：subject→工作组列表/详情/配置修改弹窗；实体=workgroup_id/subject_id/code(Regex ^[a-z][a-z0-9-]{0,31}$)/超量路由/备注；default 组 code+路由只读；Sl 模型列表三相 none/all/partial；生效模型=vTPM 包 ∪ Serverless，同模型 vTPM 优先；测试 r62（tests/test-this-round-r62.js）。
- **admin-grant.html**（555 行）：手动交付独立页——subject→工作组查询（subjectPools：智象科技2组/星河互娱1组，含超量路由徽标）→SKU（仅在售）→直接输购买量+选周期→matchUnit 自动命中在售区间（parseRange 'X～Y'/'X+'，fallback=量程命中但标签不匹配）→右侧摘要卡实时联动（sum-product/qty/range/price/period/total）→confirmGrant alert+跳回列表页。
- **admin-packages.html 瘦身（586 行）**：只剩列表（已交付 tab）+详情弹窗（showDetail/detailData），交付入口跳 admin-grant.html；文案 Pool→工作组。
- mock 数据三页对齐口径：std su-1/2 在售 su-3 禁售；pro su-1/su-3 在售；pre 全禁售不上架；计费价 0.0084/0.0077/0.0075/0.0062/0.0058/0.0081。

## 第59轮：fnPool 加—（空 fn）+ glm4 四 fn
- fnPool=[''].concat(input/output/cache)；glm4 sp1 fnDims 键序 {'',input,output,cache}，su-1(—)→su-2/3(input)→su-4(output)→su-5(cache) 5 单元。**功能加选项须三处同步：fnPool 候选池、mock 数据、UI 渲染排序**。第58轮：空 fn 固定排空间内首行。

## 第55~57轮要点（现行口径）
- **第57轮**：空间列表 8 列（无操作列）、计划 Tab 20 列（末列=优先级）；复制入口收敛至详情页；计划项 code 小复制按钮恢复。「复制按钮」指向多处，改前先确认。
- **第56轮**：列表加「计费项标签」列（maas 9/vtpm 15）；配额项列隐藏（col-quota）；文案统一「生效时间/失效时间」。
- **第55轮**：空间列表列序=code/状态/名称(详情跳转)/生效(档期徽标)/失效/优先级/Function/维度组合；r38 教训：测试未来时间用远未来。

## 第49~54轮要点（现行口径）
- 五视图：list/detail/plan-detail/spaceplan-detail/plan-create + 第53轮 spaceplan-create-view（**必须插在 main 内**）；创建空间默认 effStart=本地现在/effEnd=2099；计划 effStart=下一整 30 分钟/effEnd 留空；本地拼串（非 toISOString UTC），**earliest 空格口径**防字典序比较 bug。
- 提交校验：新计划/复制生效开始>当前+10min；publish/stop 前置 confirm（测试 confirm=()=>true）；复制=预填不落库+须持锁（canEdit）。
- 列表四 Tab（类型×上架状态）；只统计当前生效空间（published∧档期内 priority→seq 仲裁）内单元；计划 Tab 空间筛选无「全部」默认当前生效；online-text 隐藏 vTPM 专属列、计划仅计费+配额、modes 五键强制 unified。
- 第51轮：maas 紧凑化 compact-cells；计划创建页 onPlanSpaceChange 须整页重渲 renderPlanCreatePage()。

## 第38~48轮核心模型（现行）
- **空间聚合根**：spaces[k]={seq,name,priority,effStart,effEnd,status,fnDims,fnMeasures}；fnDims={'',input,...}；measureOptions/productDimSpecs（vtpm=购买量区间/周期，online-text=输入区间/费用日/费用时间,hasFn:true）。
- **仲裁**：effectiveSpaceAt(fn,t)=published∧档期内∧含 fn→priority→seq；unitStatusOf 三态（禁售/未配置/在售）。
- 创建空间嵌套式两步：勾 fn→per-fn 勾度量（spMeasDraft）；genSaleUnitsForSpace 纯叉乘。计划锁定空间三重校验（必选/units 属空间/时间⊆档期）；editSpacePlan 仅 pending_publish。
- 第47轮 fnPool 候选池、第48轮纯叉乘、第58/59轮空 fn 排序。

## 核心业务概念
- 预留 vTPM 资源包：购买量（万 vTPM step）×购买周期；超量路由=限流429或 Serverless 按量；折算系数 YAML；SLO A类违约按分钟/月分档赔付。
- 实体链：商品→售卖空间→fn 生效空间（仲裁）→售卖单元（叉乘）→售卖计划（七字段组）→手动交付（admin-grant）→资源包→监控；工作组=subject 下资源分组+Serverless 模型列表。
- 后台菜单：预留vTPM管理挂「活动运营」（工作组管理/手动交付/监控）；商品管理挂「商品定价中心」。

## 页面地图（prototype/）
index.html 官网 / terms.html 购买须知 / wallet.html 充值（packages.html 跳转壳）/ monitor.html+monitor-component.html 前台+共用监控 / admin-monitor.html 后台监控 / admin-packages.html 交付列表+详情 / **admin-grant.html 手动交付独立页（63/64轮）** / **admin-workgroups.html 工作组管理（61/62轮）** / admin-products.html 商品管理后台（主战场）。

## admin-products.html 实现要点
- 六视图同级切换：#list-view / #detail-view / #plan-detail-view / #spaceplan-detail-view / #plan-create-view / #spaceplan-create-view。
- 空间/计划三态 pending_publish/published/stopped + effStatus（发布态后端/本地推导字段）。
- planRow schema：{name,spaceKey,priority,effStart,effEnd,units,unitStates,chargeCodes/quotaCodes/inventoryCodes,modes{7键},factor|factors,slo|slos,payloadId|payloads,minQty/maxQty/stepQty|qtys}。
- planDraft{key:{unified,units{}}}；renderPlanCreateSections(skipCollect)；含 ${} 模板字符串行用 Edit 小心吞字符。编辑锁 editLocks（pro 张三）。
- 空间 Tab：列表/甘特图两视图切换（第60轮）；renderSpaceTab/renderSpaceGantt/switchSpaceView。

## 已废弃链路（防止复建）
弹窗式交付 #modal-grant（63/64轮起拆为 admin-grant.html 独立页）；admin-packages 弹窗交付流程；「Pool」文案（现=工作组）；第59轮前 glm4 三 fn/4 单元（现=含—四 fn/5 单元）；第53轮前空间创建用弹窗；第52轮前复制直接落库/豁免编辑锁/无 confirm；第49轮前列表两 Tab；第47轮前缺省完整叉乘；第37轮前手动 SU；**第61轮前「停用空间被生效计划拦截」（现已改级联停用）**；fix3 前时效状态独立列/#space-chart-current 顶部文字。其余更早口径见历史日志。

## 技术约定与部署
- 每页顶部深色「原型导航」栏；后台紫色主色 #7C3AED；管理员「吕」。数据全 JS mock。
- **部署（Pages legacy 分支部署）**：gh-pages=HTML 根直出+.nojekyll。`git worktree add /tmp/gh-pages-deploy gh-pages` → **先 `git pull --rebase origin gh-pages`（分支可能分线）** → cp prototype/*.html → commit+push → sleep~105s → curl 验证 md5 → worktree remove。URL：https://alanqh.github.io/tpm-bao/admin-products.html
- **测试（tests/，NODE_PATH=/Users/lqh/.workbuddy/binaries/node/workspace/node_modules；从仓库根跑；macOS 无 timeout 命令）**：33 套 1328 项全绿（fix3+本地第61轮口径）——this-round/r9~r29 系/r38/r45/r47~r53/r60(58)/r62/smoke-r26(50)/plan-page/data-consistency/su-dim-validate。r14=拆页双页面版 43 项。断言口径：空间列表 8 列 Function=cells[6]（时效并入状态列）、计划 Tab 21 列 cells[8]=售卖单元、glm4 5 单元、详情单元表序 su-1(—)→su-5→su-2/3→su-4；stopSpacePlan 相关套均需 w.__stopDelayOverride__=0。
- **jsdom 踩坑**：runScripts:'dangerously'；confirm/alert 打桩；顶层 const/let 用 window.eval（**顶层 let 不是 window 属性**）；rowspan 续行 cells 索引偏移；勾选联动 dispatchEvent(change,{bubbles:true})；datetime-local 丢秒；测试未来时间用**远未来**（防当前时间窗口 ±10min）；测试时间还须在空间档期内；异步 loading 用顶层 Promise 钩子 await；jsdom 跳转链接报 "Not implemented: navigation" 是正常噪音。**遮罩/显示控制用 inline style 勿依赖 Tailwind class**。
- 语法校验：new Function() 提取 script。网络偶发 502 等 1-2 分钟重试。
