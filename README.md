# 专线机场推荐 · 本地项目交付

> GitHub源码仓库：[wongkelvin1995-star/ZXjichangtuijian.blog](https://github.com/wongkelvin1995-star/ZXjichangtuijian.blog)。源码、资料与文字验收报告入库；缓存、静态构建目录、压缩包、验收截图及本地预览进程文件保留在本地。源码推送与网站部署分别授权，历史报告中的“未推送”描述保留当时的验收语境。

> 最新界面更新：搜索框与顶部搜索入口旁加入Telegram图标，见 [TG_ICON_UPDATE.md](TG_ICON_UPDATE.md)。

> 最新内容更新：6家机场卡片、注册入口与指定博客线路解读，见 [CARD_CONTENT_UPDATE.md](CARD_CONTENT_UPDATE.md)。

> 最新界面更新：首页机场卡片推广入口，见 [HOME_PROMO_UPDATE.md](HOME_PROMO_UPDATE.md)。

> 最新线路更新：灵动云全套餐IEPL用户确认，见 [LINGDONG_IEPL_UPDATE.md](LINGDONG_IEPL_UPDATE.md)。

> 后续更新：价格确认与新版首页首屏见 [PRICE_TITLE_UPDATE.md](PRICE_TITLE_UPDATE.md)；本文件其他验收数字保留首发基线语境。

博客域名为 `https://zxjichangtuijian.blog/`，项目名称为“专线机场推荐”。视觉与信息体系采用 Dedicated Network WORLD ULTIMATE / Imperial Global Fiber Ecosystem MAX，融合线路观测、性能研究、套餐比较和知识中心。

这是可构建的 Astro + TypeScript 静态网站源码。`package.json` 当前声明 Astro `^7.4.13`、TypeScript `^6.0.3`，具体安装版本由 `package-lock.json` 锁定。开发环境基线为 Node.js 26.13.0、npm 11.20.0；使用锁文件安装依赖。

本轮已获得向上述GitHub仓库推送源码的授权。没有执行网站部署、DNS修改或生产 IndexNow 通知。生成生产产物或同步仓库不表示网站已经上线或被 Bing 收录。

## 启动本地开发

在项目目录打开 PowerShell：

```powershell
npm ci
npm run dev
```

开发页面默认使用 `http://127.0.0.1:4321/`。如端口已占用，先停止原进程，或者为新进程明确指定其他端口；不要同时在4321运行开发服务与产物预览。

首次配置可将 `.env.example` 复制为 `.env`。默认 `PUBLIC_SITE_ENV=preview`；没有真实 Bing 验证值时保留 `BING_VERIFICATION` 为空，不填写模拟验证值。`.env` 不应提交或发布。

## 本地构建与检查

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run audit
```

`build` 会读取原始MD导入品牌和套餐、生成客户端数据，再执行 Astro 静态构建。源文件缺失或数据不符合校验时应修复实际错误，不能用空白默认数据绕过检查。构建输出位于 `dist/`。

默认预览模式下，所有HTML带 `noindex, follow`，XML Sitemap为空。`robots.txt` 仍允许读取正文，使抓取方能够看到 `noindex`。这是预览配置；正式候选产物的生成方式见 [DEPLOYMENT.md](DEPLOYMENT.md)。

## 生产产物的本地预览

先运行一次构建，再执行：

```powershell
npm run preview
```

`preview` 读取 `dist/`，默认只监听 `127.0.0.1:4321`，不是托管或发布操作。服务环境不是 `production` 时还会增加 `X-Robots-Tag: noindex, follow`，即使当前磁盘上放着生产模式构建产物。

浏览器测试需要这个预览服务保持运行。在另一个 PowerShell 窗口执行：

```powershell
npm run test:browser
```

自动化依次尝试已安装的 Edge、Chrome及Playwright Chromium；没有可用浏览器时会写入失败报告，不把未执行当作通过。需要其他端口时，可以这样配对：

```powershell
# 预览窗口
npm run preview -- --port 4322
```

```powershell
# 测试窗口
$env:TEST_BASE_URL='http://127.0.0.1:4322'
npm run test:browser
Remove-Item Env:TEST_BASE_URL
```

## 命令说明

| 命令 | 作用 |
|---|---|
| `npm ci` | 按锁文件安装依赖 |
| `npm run dev` | 启动Astro开发服务 |
| `npm run build` | 导入资料并构建静态HTML |
| `npm run typecheck` | 执行Astro类型检查 |
| `npm run lint` | 执行项目源码与规则检查 |
| `npm test` | 执行数据导入校验与核心功能测试 |
| `npm run audit` | 检查构建HTML、链接、SEO及数据数量 |
| `npm run test:browser` | 对正在运行的本地页面执行浏览器、响应式与功能检查 |
| `npm run preview` | 预览现有 `dist/`，默认附加预览noindex响应头 |
| `npm run indexnow` | 默认只做本地dry-run，不发送生产通知 |

`npm run audit` 是本项目的HTML与SEO审计，不等同于 npm 的依赖漏洞审计。实际执行结果以交付报告和对应JSON为准，不以命令表作为通过证明。

## 代码与资料入口

| 位置 | 内容 |
|---|---|
| `src/pages/` | 静态页面路由、Sitemap与Robots |
| `src/layouts/`、`src/components/` | 语义页面、门户模块、文章和工具组件 |
| `src/lib/` | 站点常量、路由注册、核心计算与交互逻辑 |
| `src/data/brands.json`、`plans.json` | 从原始MD导入的20品牌与具体套餐 |
| `src/data/line-evidence.json`、`tests.json` | 声明范围、来源等级和历史测试记录 |
| `src/data/articles-a.json`、`articles-b.json` | 首发30篇原创正文，共用已有主URL |
| `src/data/supplemental.json` | 额外的2026 IEPL/IPLC年度专题 |
| `src/data/seo-map.json`、`content-plan.json`、`faq.json` | 181词43组URL映射、120篇规划和60条FAQ |
| `scripts/` | 导入、测试、审计、预览与IndexNow脚本 |
| `public/` | 经审核允许进入静态产物的资源 |
| `reports/` | 实际检查输出、内容复核与本地浏览器报告 |

原始MD留在项目中供追溯与重新导入，不放入公开静态目录。报告及原始截图属于本地交付材料，不能将整个项目根目录当作网站根目录发布。只发布审核后的 `dist/`；具体步骤见发布指南。

## 内容与证据约定

灵动云保持编辑推荐第一，前12家固定展示顺序；编辑推荐包含商业推广关系，与性能排序独立。20家指定推广链接和优惠码原样保留，梯子云目的品牌待核对，购买入口停用。19家8折为用户确认代码资料，具体套餐是否适用仍需结算；星岛梦仅确认 `nmw888`，比例未知。

品牌声明、套餐级证据与实际测试分列。未知字段不填零；历史节点数不当实时在线数；代理协议、地名或低延迟不证明底层专线。当前未获得足以覆盖全部品牌的独立专线验证或完整同条件多时段原始样本，因此不制作虚构性能榜。

2026年度资料永久保留独立URL，截止日为2026年12月1日；2027独立页是选购展望。原43组映射中的11个主URL，以及2027 IEPL/IPLC年度子页，因缺少独立资料继续留在内部计划，不生成空页、死链接或Sitemap入口。

## 交付报告与待配置项

阅读 [IMPLEMENTATION_REPORT.md](IMPLEMENTATION_REPORT.md)、[SEO_AUDIT.md](SEO_AUDIT.md) 和 [DEPLOYMENT.md](DEPLOYMENT.md)，了解实际完成数量、测试结果、生产验证步骤和限制。内容检查明细见 `reports/content-review.json`。

正式发布前仍需运营者提供真实 Bing 验证值、可用联系邮箱及托管日志说明，完成20家推广入口的目的品牌现场复核，并根据实际服务与授权补充线路和性能证据。没有后端联系表单时不会宣称已成功发送反馈。

可控验收是正文可抓取、内容具有独立价值、数据来源清楚、构建与功能检查真实通过。Bing收录、自然搜索首页及前三属于运营竞争目标，技术配置和本站内容均不能保证结果。
