# 本地构建与后续发布指南

本文是后续由运营者使用的操作指南。本轮仅获得向 `https://github.com/wongkelvin1995-star/ZXjichangtuijian.blog` 推送源码的授权；网站部署、DNS修改和生产IndexNow通知仍需另行授权。本次没有执行这些发布操作。域名为 `https://zxjichangtuijian.blog/`；同步源码或本地生成正式静态文件不等于已上线。

## 一、确认本地交付状态

项目使用Astro静态输出与TypeScript，`package.json` 当前声明Astro `^7.4.13`，安装版本以锁文件为准。开发环境基线为Node.js 26.13.0、npm 11.20.0。

在项目根目录安装并检查：

```powershell
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run audit
```

每条命令应检查退出码；有失败先修复再运行受影响检查。真实结果查看 `IMPLEMENTATION_REPORT.md`、`SEO_AUDIT.md` 和 `reports/`，不要把本指南列出命令视为执行成功证明。

默认构建是预览模式：所有HTML含 `noindex, follow`，`sitemap.xml` 不列URL。不要把默认预览产物直接当正式站点发布。搜索页和404页在正式模式也应保持noindex。

## 二、配置真实Bing验证值

将 `.env.example` 复制为 `.env`，保留 `PUBLIC_SITE_ENV=preview`。运营者从Bing Webmaster Tools取得真实HTML meta验证值后，把该值填入 `BING_VERIFICATION`。重新构建后，页面head中会输出 `msvalidate.01` 验证meta。

当前没有提供真实验证值，因此不生成伪造的Bing验证字符串。若改用XML验证文件，只能按Bing实际返回的文件名与内容准备，确认后放入公开根目录并重新构建；不要猜测或自行编造XML内容。Bing验证值是公开站点所有权验证资料，账户凭据及后台密钥仍须私有保存。

## 三、生成正式候选产物

仅在本地准备正式模式静态文件，可以执行以下PowerShell顺序；它不会部署或通知搜索引擎：

```powershell
$env:PUBLIC_SITE_ENV='production'
npm run build
node scripts/audit.mjs --production
Remove-Item Env:PUBLIC_SITE_ENV
```

先确认构建成功，再运行审计；审计失败时停止后续发布准备并修复。即使命令失败，也要清除当前会话的 `PUBLIC_SITE_ENV`，避免后续预览误用正式模式。若会话已有其他业务环境配置，运行前先记录并在完成后恢复。

正式模式构建会为已完成、可索引且自引用Canonical的页面生成Sitemap，保留站内搜索与404的noindex。Canonical使用正式HTTPS域名，不会因为在localhost预览而改为本地域名。XML中的日期应对应真实内容更新；不要为日更批量刷新全部页面日期。

构建输出是 `dist/`。**只有审核后的 `dist/` 可以作为静态发布目录。** 不发布项目根目录、原始MD、`sources/`、`reports/`、原始测试截图、`.env`、账号资料或密钥。经隐私审核且已明确进入 `public/` 的资源会由构建复制进产物，也需在正式发布前复核。

## 四、本地验证正式产物

`npm run preview` 直接读取现有 `dist/`，不自动重新构建。默认监听 `127.0.0.1:4321` 并附加预览 `X-Robots-Tag: noindex, follow`。因此HTML已经是正式模式，响应头仍可能主动阻止本地预览被索引，这是两层独立配置。

常规本地浏览器验收使用：

```powershell
npm run preview
```

保持服务运行，在另一个PowerShell窗口执行：

```powershell
npm run test:browser
```

需要检查正式响应头行为时，可在仅绑定127.0.0.1的本地预览会话临时设置正式环境；这依然不是部署操作：

```powershell
$env:PUBLIC_SITE_ENV='production'
npm run preview
# 用Ctrl+C停止预览后再清除环境变量
Remove-Item Env:PUBLIC_SITE_ENV
```

不要同时在4321启动 `dev` 和 `preview`。若原预览正在运行，先停止或使用 `npm run preview -- --port 4322`；相应浏览器测试设置 `TEST_BASE_URL=http://127.0.0.1:4322`。自动化报告位于 `reports/browser/`，截图用于本地验收，不作为网络性能测量证据。

## 五、获得后续发布授权后的托管要求

本项目没有执行此步骤。运营者选定静态托管商、明确授权后，再将已审计的 `dist/` 上传到该服务的静态发布目录，并按托管商实际流程绑定域名。只有取得单独授权后才修改DNS或推送代码。

正式托管应满足以下要求：

1. HTTPS主机统一为 `zxjichangtuijian.blog`，HTTP及www按实际配置单跳301到规范地址。
2. HTML路径采用小写与尾斜杠策略；不要把所有未知请求重写成首页200。真实不存在路径应返回404，删除页面返回404或410。
3. 正式可索引页面不含预览noindex响应头；搜索页及404继续保持noindex。不要用robots阻断搜索页，导致搜索引擎读不到noindex。
4. `robots.txt` 可访问，并指向 `https://zxjichangtuijian.blog/sitemap.xml`。Sitemap只包含已完成Canonical页面，不含计划页、筛选参数、搜索结果或重定向。
5. 为HTML、JS、CSS、SVG及XML配置正确MIME类型和UTF-8；对带内容指纹的静态资源可长缓存，内容页面按实际更新策略缓存。
6. 不开放源码资料目录与敏感文件，补充托管日志、保留期限、真实隐私说明及联系渠道。

上线后应实际检查首页、IEPL、IPLC、价格、年度、品牌、搜索与404的状态码、Canonical、robots meta及响应头，检查手机宽度、表格滚动、搜索和工具。生产域名重定向、HTTPS证书、缓存和网络性能必须在真实托管上验证，不能由localhost检查替代。

## 六、Bing站长平台后续操作

获得授权并完成真实上线后，由有权限的运营者登录Bing Webmaster Tools验证站点，确认真实meta或XML文件可读取，再提交正式Sitemap。使用URL检查查看首页、IEPL、IPLC及价格等重点页的抓取与索引状态。

观察数据时记录目标地区、设备和时间范围，逐步核对展现、点击、CTR及平均排名。2026归档不跳转到2027；2027尚未发生的评测不能提前发布。11个原关键词主URL和2027线别子页仍是计划状态，未生成静态文件，也不应手工加入Sitemap或变化清单。

站点验证、提交Sitemap及IndexNow通知都不代表已收录。自然搜索前三是竞争目标，不能作为本地技术验收已达成的结论。

## 七、IndexNow：默认只做dry-run

脚本默认不发送网络请求：

```powershell
npm run indexnow
```

结果写入 `reports/indexnow-report.json`。没有真实key或变化清单时会明确记录未配置，不生成假key或虚构提交成功。

为一次真实变更准备JSON对象数组，例如在本地创建 `indexnow-changes.json`：

```json
[
  {"url":"https://zxjichangtuijian.blog/iepl/","action":"updated"},
  {"url":"https://zxjichangtuijian.blog/annual/2026/iepl/","action":"added"}
]
```

示例仅说明格式，不能据此认为这些页面刚刚上线或已经发生变更。实际清单只列本次已经部署的新增、实质更新或已删除URL；操作取值为 `added`、`updated`、`deleted`。不提交测试域名、参数页、锚点URL、大小写别名、计划页或未部署URL。无需每次重复提交全站。

先运行带清单的本地格式检查：

```powershell
npm run indexnow -- --changes indexnow-changes.json
```

dry-run只校验格式与配置，不声称已经检查真实部署状态。正式key使用8–128位字母、数字或连字符，`INDEXNOW_KEY_LOCATION` 必须与正式站点同域。运营者须在获得后续授权后，先把内容为真实key的UTF-8文本文件部署到同域根目录，例如根目录中的“真实key值.txt”，并确认公开读取结果完全一致。

`INDEXNOW_KEY`、`INDEXNOW_KEY_LOCATION` 和授权开关仅用于运行脚本的后台环境，不添加 `PUBLIC_` 前缀，不导入前端代码，不写入公开客户端JSON。IndexNow脚本直接读取进程环境，不自动加载 `.env`；应在受控的后台或当前PowerShell会话配置真实值。不要把真实密钥写入命令示例、报告或源码。

**只有用户后续明确授权实发，且正式文件和URL已经部署后**，才允许同时设置以下条件并使用 `--submit`：

- `INDEXNOW_AUTHORIZED=yes`。
- `PUBLIC_SITE_ENV=production`。
- `INDEXNOW_KEY` 为真实key，`INDEXNOW_KEY_LOCATION` 指向已经部署的同域验证文件。
- 变化清单对应本次真实部署，新增及更新URL返回200、Canonical完全匹配且不含noindex；删除URL返回404或410。

获得上述授权后的命令形式为：

```powershell
npm run indexnow -- --changes indexnow-changes.json --submit
```

当前任务未授权执行此命令。脚本会先核对公开key文件及变化URL状态，拒绝未部署、重定向或noindex页面；成功记录包含HTTP状态、时间及部署内容指纹，位于 `reports/indexnow-report.json` 和 `reports/indexnow-ledger.json`。相同内容与清单已成功提交时跳过重复通知。HTTP 200或202只表示通知被接收，不保证搜索收录。

运行后应清除会话中的真实key和授权开关，或由后台秘密管理设施控制生命周期。不要把本地报告目录复制到公开网站。

## 八、尚需运营者完成的事项

| 项目 | 当前边界与后续动作 |
|---|---|
| Bing验证 | 未提供真实值；取得后构建并在正式域名验证 |
| 联系方式 | 真实联系邮箱待配置；当前没有宣称可提交成功的后端表单 |
| 托管与日志 | 未选择或部署；上线前补充真实托管商、日志和隐私规则 |
| 推广入口 | 20个指定URL已保留；目的品牌与登录后实际页面仍需逐个现场复核，梯子云购买入口停用 |
| 线路证明 | 主要为品牌声明及第三方历史参考；缺少覆盖具体范围的独立专线验证 |
| 性能原始样本 | 缺少完整同条件、多日期与峰谷时段原始样本，不制作虚构稳定榜或实时在线率 |
| 未发布主题 | 原映射11主URL及2027 IEPL/IPLC子页留内部计划，取得独立内容与证据后再上线 |
| 生产验收 | HTTPS、域名重定向、缓存、真实响应头、Bing抓取与真实用户性能必须上线后实查 |

可控交付标准是可抓取HTML、独立有用正文、来源透明、构建和功能检查真实执行。没有授权与真实数据的步骤明确保留待办，不以模拟数据、伪造验证值或“已上线”表述代替。
