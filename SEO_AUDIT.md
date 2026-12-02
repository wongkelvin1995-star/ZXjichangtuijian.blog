# SEO实际验收报告

> 后续更新：价格确认与新版首页首屏见 [PRICE_TITLE_UPDATE.md](PRICE_TITLE_UPDATE.md)；本文件其他验收数字保留首发基线语境。

验收日期：2026-12-01。对象为本地生产模式 `dist/`，正式域名canonical为 `https://zxjichangtuijian.blog/`。本报告不表示已部署、已收录或已取得搜索排名。

## 关键词与URL归属检查

- 181个去重关键词，43组主URL，每词只有一个主归属；首页独占“专线机场推荐”主题。
- 32组已有独立正文，11组仍为内部计划，详见 `reports/seo-status.json`。
- 首发30篇直接承接主URL；没有另建同主题文章页。地区与场景证据不足时不生成空页。
- 2026总归档及IEPL/IPLC子专题长期保留；2027独立页面仅为选购展望。各年度自引用canonical，未重定向或跨年度合并。

## 生产HTML与抓取检查

实际命令：

```powershell
$env:PUBLIC_SITE_ENV='production'
npm run build
node scripts/audit.mjs --production
Remove-Item Env:PUBLIC_SITE_ENV
```

| 检查 | 实际结果 |
|---|---|
| HTML | 64个，正文存在于原始HTML |
| 可索引页 / Sitemap URL | 62 / 62，全部独立200路径 |
| 唯一H1、Title、Description | 全部通过 |
| 自引用canonical、正式域名 | 全部通过 |
| UTF-8、zh-CN、viewport | 全部通过，未发现乱码 |
| 语义结构、图片alt与尺寸 | 全部通过 |
| JSON-LD | WebSite、BreadcrumbList及适用文章Article解析通过，无虚构Review/AggregateRating |
| 内部链接 | 3957处引用检查通过 |
| 本地资源 | 150处引用检查通过 |
| 锚点 | 441处检查通过 |
| Sitemap | 无搜索页、404、noindex、查询参数或计划空页 |
| Robots | 允许公开正文抓取，声明正式Sitemap |
| 结构审计总结果 | 0错误、0警告 |

XML的lastmod为实际首发/资料整理日2026-12-01，不按构建时间每日刷新。未来内容发生实质变更时须同步相应日期；不因机械重编译改变时间。

## 搜索、筛选与预览环境检查

站内搜索固定由 `/search/` 承接，查询参数页noindex。套餐筛选和比较保持页面内状态，不创建可索引筛选URL。关闭JavaScript后正文、品牌表格、导航与目录仍可读取。

默认 `npm run build` 为preview，所有HTML noindex、空Sitemap；该模式已实际通过审计。正式候选产物需明确设置production。本地静态预览默认再加 `X-Robots-Tag: noindex, follow`，即使磁盘产物为production，避免把本地验收当上线。

Playwright实际访问route-manifest中的63条公开路径均为200，未知路径返回真实404。搜索页及2026/2027独立canonical已浏览器验证。正式托管后的状态和跳转还需再次检查。

## Bing与IndexNow配置检查

`BING_VERIFICATION`支持构建时输出真实Bing meta；用户未提供值时不输出模拟验证字符串。缺少真实值是待配置项，不标验证完成。

实际执行 `npm run indexnow`：dry-run，未配置key，网络请求0，未提交。脚本支持变化清单去重、同域keyLocation、生产环境与显式授权门槛；实发前检查已部署key内容、页面状态、canonical和noindex，成功部署内容指纹避免重复提交。没有执行生产提交，也没有把接口接收等同收录。

## 数据与商业披露检查

20家原指定推广链接、优惠码及前12家顺序通过数据测试。19家8折与星岛梦未知比例分开，梯子云停用。原历史价格、套餐范围、来源及优惠排除项保留。独立专线验证数为0，未伪造速度榜、实时节点数、运营历史或评价。

公开HTML未发现私人节点URI，原始MD和含完整IP的图片没有进入 `dist/`。外部推广目的地与实时结算信息未完成现场复核，不能把本地内部链接检查扩展成全部外部网站可达性保证。

## 待生产环境验证

真实域名绑定与HTTPS；www/大小写/尾斜杠的单跳301；正式404而非SPA回退；压缩缓存和安全响应头；移除预览noindex；Bing站点所有权验证与Sitemap提交；核心URL抓取/索引检查；按实际地区、设备和时间窗观察展现、点击与排名。

当前没有Bing账户数据、站点收录状态、真实用户Core Web Vitals或首页前三证明。上述事项需授权发布后依据真实结果执行，指南见 `DEPLOYMENT.md`。
