import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import assert from 'node:assert/strict';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:4321';
const output = path.resolve('reports/browser');
await mkdir(output, { recursive: true });
const report = {
  startedAt: new Date().toISOString(), base, browser: null,
  fixtureNotice: '实验室测试使用仅存在于自动化会话的合成夹具。它们不是实际网络测量，不写入公开测试数据。',
  checks: [], accessibility: [], consoleErrors: [], pageErrors: [], localResourceFailures: [], screenshots: [], screenshotNote: null,
};
let browser;
const browserAttempts = [];
for (const channel of ['msedge', 'chrome', null]) {
  try {
    browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
    report.browser = { channel: channel || 'playwright-chromium', version: browser.version() };
    break;
  } catch (error) { browserAttempts.push({ channel, message: error.message.split('\n')[0] }); }
}
if (!browser) {
  report.browserAttempts = browserAttempts;
  report.checks.push({ name: '浏览器启动', passed: false, error: '已安装浏览器均不可用；未安装或下载额外浏览器。' });
  await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  throw new Error('浏览器启动失败，详见 reports/browser/report.json');
}

const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', locale: 'zh-CN', timezoneId: 'Asia/Shanghai' });
await context.addInitScript(() => {
  window.__labMetrics = { lcpMs: null, cls: 0, lcpSupported: false, clsSupported: false };
  try {
    new PerformanceObserver(list => {
      const entries = list.getEntries();
      if (entries.length) window.__labMetrics.lcpMs = entries[entries.length - 1].startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    window.__labMetrics.lcpSupported = true;
  } catch {}
  try {
    let first = 0, last = 0, current = 0, maximum = 0;
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        if (entry.startTime - last < 1000 && entry.startTime - first < 5000) current += entry.value;
        else { first = entry.startTime; current = entry.value; }
        last = entry.startTime;
        maximum = Math.max(maximum, current);
      }
      window.__labMetrics.cls = maximum;
    }).observe({ type: 'layout-shift', buffered: true });
    window.__labMetrics.clsSupported = true;
  } catch {}
});
const page = await context.newPage();
function observe(target) {
  target.on('console', message => { if (message.type() === 'error') report.consoleErrors.push({ page: target.url(), text: message.text() }); });
  target.on('pageerror', error => report.pageErrors.push({ page: target.url(), text: error.message }));
  target.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(base) && response.request().resourceType() !== 'document') {
      report.localResourceFailures.push({ page: target.url(), url: response.url(), status: response.status() });
    }
  });
}
observe(page);
async function check(name, run) {
  try {
    const details = await run();
    report.checks.push({ name, passed: true, ...(details === undefined ? {} : { details }) });
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    report.checks.push({ name, passed: false, error: error.stack || error.message });
    process.stdout.write(`FAIL ${name}: ${error.message}\n`);
  }
}
async function visit(route) {
  const response = await page.goto(base + route, { waitUntil: 'networkidle' });
  assert.equal(response?.status(), 200, `Expected 200 for ${route}`);
  return response;
}
const submit = form => form.locator('button[type="submit"]').click();
async function fullPageScreenshot(target) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  if (height <= 16000) return page.screenshot({ path: target, fullPage: true });
  // Edge/Chromium can repeat compositor tiles beyond 16384px. Capture real
  // viewport tiles and assemble them without modifying the product files.
  const { default: sharp } = await import('sharp');
  const style = await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}.header{position:static!important}' });
  const viewport = page.viewportSize();
  const tiles = [];
  try {
    for (let desired = 0; desired < height; desired += viewport.height) {
      const actual = await page.evaluate(y => { window.scrollTo(0, y); return window.scrollY; }, desired);
      await page.waitForTimeout(30);
      const top = Math.round(desired - actual);
      const sliceHeight = Math.min(viewport.height - top, height - desired);
      const input = await sharp(await page.screenshot({ fullPage: false })).extract({ left: 0, top, width: viewport.width, height: sliceHeight }).toBuffer();
      tiles.push({ input, left: 0, top: desired });
    }
    await sharp({ create: { width: viewport.width, height, channels: 4, background: '#f5f7fa' } }).composite(tiles).png().toFile(target);
    report.screenshotNote = '移动长页超过16000px，按真实viewport截图拼接避免Edge合成器重复首屏；仅截图时将sticky导航设为static，随后恢复。';
  } finally {
    await style.evaluate(el => el.remove());
    await page.evaluate(() => window.scrollTo(0, 0));
  }
}
async function captureScreenshots() {
  report.screenshots = [];
  for (const [name, width, height] of [['home-desktop', 1440, 1000], ['home-mobile', 390, 844]]) {
    await page.setViewportSize({ width, height });
    await visit('/');
    const screenshot = path.join(output, `${name}.png`);
    await fullPageScreenshot(screenshot);
    report.screenshots.push(screenshot);
    const viewportScreenshot = path.join(output, `${name}-viewport.png`);
    await page.screenshot({ path: viewportScreenshot, fullPage: false });
    report.screenshots.push(viewportScreenshot);
  }
}
async function evidenceRegressions() {
  await check('设备权限回归：申请第三方订阅不等于Clash或Shadowrocket具体格式授权', async () => {
    await visit('/tools/');
    const form = page.locator('[data-assistant]');
    await form.locator('[name="budget"]').fill('2000');
    await form.locator('[name="traffic"]').fill('0');
    await form.locator('[name="cycle"]').selectOption('monthly');
    await form.locator('[name="line"]').selectOption('any');
    await form.locator('[name="region"]').selectOption('');
    for (const device of ['clash', 'shadowrocket']) {
      await form.locator('[name="device"]').selectOption(device);
      await submit(form);
      assert.match(await form.locator('[data-result]').innerText(), /无匹配/);
      assert.equal(await form.locator('[data-result] a').count(), 0);
    }
    return { budget: 2000, minimumTraffic: 0, line: 'any', region: null, devices: ['clash', 'shadowrocket'], expected: '无匹配' };
  });
  await check('历史截图人工复核回归：首页与测试页延迟共源107.85ms', async () => {
    for (const route of ['/', '/tests/']) {
      await visit(route);
      const text = await page.locator('main').innerText();
      assert.match(text, /107\.85/);
      assert.doesNotMatch(text, /197\.85/);
    }
    return { expectedLatencyMs: 107.85, rejectedMisreadMs: 197.85, routes: ['/', '/tests/'] };
  });
  await check('流量冲突回归：1TB另有500GB记录不满足最低750GB', async () => {
    await visit('/tools/');
    const form=page.locator('[data-assistant]');
    for(const [name,value] of Object.entries({budget:'600',traffic:'750'}))await form.locator(`[name="${name}"]`).fill(value);
    for(const [name,value] of Object.entries({cycle:'oneTime',line:'any',region:'',device:''}))await form.locator(`[name="${name}"]`).selectOption(value);
    await submit(form);assert.doesNotMatch(await form.locator('[data-result]').innerText(),/不限时1TB档/);
    await form.locator('[name="budget"]').fill('100');await form.locator('[name="traffic"]').fill('65');await form.locator('[name="cycle"]').selectOption('yearly');await submit(form);
    assert.equal(await form.locator('[data-result] a[href="/brands/lightspeed/"]').count(),0);
    return {conflictingRecordsExcluded:['星岛梦1TB/500GB','光速云69GB/59GB']};
  });
  const fixture=Array.from({length:20},(_,i)=>({testedAt:'2026-12-01T20:00:00+08:00',tool:'AUTOMATION FIXTURE 1.0',localISP:'SYNTHETIC',target:'synthetic-probe',latencyMs:i+10,downloadMbps:i+100,uploadMbps:i+10}));
  fixture.push({...fixture[0],latencyMs:null,downloadMbps:null,uploadMbps:null});
  await check('吞吐JSON回归：下载上传独立统计且失败不记零', async () => {
    const form=page.locator('[data-lab]');await form.locator('textarea').fill(JSON.stringify(fixture));await submit(form);
    const text=await form.locator('[data-result]').innerText();
    assert.match(text,/总样本 21，有效 20，失败 1/);assert.match(text,/下载：记录21，有效20，失败1，有效中位数109\.50 Mbps；P95 118\.00/);assert.match(text,/上传：记录21，有效20，失败1，有效中位数19\.50 Mbps；P95 28\.00/);
    return {fixtureOnly:true,publicNetworkMeasurement:false};
  });
  await check('吞吐CSV回归：独立Mbps与空失败值', async () => {
    const form=page.locator('[data-lab]');const header='testedAt,tool,localISP,target,latencyMs,downloadMbps,uploadMbps';
    const csv=[header,'2026-12-01T20:00:00+08:00,FIXTURE,SYNTHETIC,synthetic-probe,10,10,1','2026-12-01T20:00:00+08:00,FIXTURE,SYNTHETIC,synthetic-probe,20,20,2','2026-12-01T20:00:00+08:00,FIXTURE,SYNTHETIC,synthetic-probe,,,'].join('\n');
    await form.locator('textarea').fill(csv);await submit(form);const text=await form.locator('[data-result]').innerText();
    assert.match(text,/下载：记录3，有效2，失败1，有效中位数15\.00 Mbps/);assert.match(text,/上传：记录3，有效2，失败1，有效中位数1\.50 Mbps/);
  });
  await check('吞吐缺失不由延迟推算且拒绝负数和单位字符串', async () => {
    const form=page.locator('[data-lab]');const latencyOnly={...fixture[0]};delete latencyOnly.downloadMbps;delete latencyOnly.uploadMbps;
    await form.locator('textarea').fill(JSON.stringify([latencyOnly]));await submit(form);assert.match(await form.locator('[data-result]').innerText(),/上传：未提供独立吞吐样本，不推算/);
    for(const invalid of [-1,'12 Mbps']){await form.locator('textarea').fill(JSON.stringify([{...fixture[0],downloadMbps:invalid}]));await submit(form);assert.match(await form.locator('[data-result]').innerText(),/非负Mbps数值或null/);}
  });
  await check('回归过程无脚本与本地资源错误', async()=>{assert.equal(report.pageErrors.length,0);assert.equal(report.localResourceFailures.length,0);assert.equal(report.consoleErrors.length,0);});
}
if (process.argv.includes('--regression-only')) {
  const previous = JSON.parse(await readFile(path.join(output, 'report-second-pass.json'), 'utf8'));
  Object.assign(report, previous);
  report.regressionStartedAt = new Date().toISOString();
  report.regressionScope = '保留第二轮65项原始结果；后续重测设备权限、截图数值、冲突流量筛选和新增JSON/CSV吞吐分析，刷新截图。原有性能及axe结果保留各自测量时间，不当作后续重测。';
  report.checks = report.checks.filter(c => c.name !== '保存桌面与移动端真实浏览器截图');
  await evidenceRegressions();
  await check('保存桌面与移动端真实浏览器截图', captureScreenshots);
  await browser.close();
  report.completedAt = new Date().toISOString();
  report.passed = report.checks.filter(c => c.passed).length;
  report.failed = report.checks.filter(c => !c.passed).length;
  await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  process.stdout.write(`Browser checks across recorded runs: ${report.passed} passed, ${report.failed} failed.\n`);
  if (report.failed) process.exitCode = 1;
  process.exit(process.exitCode || 0);
}

await check('生产预览可访问', async () => { const response = await visit('/'); return { status: response.status(), title: await page.title() }; });
await check('首页本地实验室性能记录', async () => {
  await page.waitForTimeout(500);
  const measured = await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource').map(r => ({ url: r.name, initiatorType: r.initiatorType, transferSize: r.transferSize, encodedBodySize: r.encodedBodySize, decodedBodySize: r.decodedBodySize, duration: r.duration }));
    return { ...window.__labMetrics, navigation: navigation?.toJSON(), resources };
  });
  const scripts = measured.resources.filter(r => r.initiatorType === 'script' || /\.m?js(?:\?|$)/.test(r.url));
  const gzipEstimates = [];
  for (const resource of scripts) {
    if (!resource.url.startsWith(base)) continue;
    const file = path.resolve('dist', decodeURIComponent(new URL(resource.url).pathname).replace(/^\/+/, ''));
    const contents = await readFile(file);
    gzipEstimates.push({ url: resource.url, rawBytes: contents.length, gzipEstimatedBytes: gzipSync(contents).length });
  }
  report.performance = {
    scope: '单次本机无节流实验室测量，1440×1000，系统浏览器headless；不代表真实用户第75百分位或移动网络',
    inp: null, inpNote: '没有真实用户交互样本，未测量或宣称INP达标。',
    observedAt: new Date().toISOString(), ...measured,
    totalTransferBytes: (measured.navigation?.transferSize || 0) + measured.resources.reduce((sum, r) => sum + r.transferSize, 0),
    totalEncodedBodyBytes: (measured.navigation?.encodedBodySize || 0) + measured.resources.reduce((sum, r) => sum + r.encodedBodySize, 0),
    scriptEncodedBodyBytes: scripts.reduce((sum, r) => sum + r.encodedBodySize, 0),
    scriptGzipEstimatedBytes: gzipEstimates.reduce((sum, r) => sum + r.gzipEstimatedBytes, 0),
    gzipNote: 'gzip字节为本地静态文件计算值；实际HTTP编码以资源encodedBodySize为准，不宣称生产服务器已启用gzip。',
    gzipEstimates,
  };
  assert.ok(measured.lcpSupported && measured.lcpMs !== null, '浏览器未提供LCP记录');
  assert.ok(measured.lcpMs <= 2500, `本地LCP ${measured.lcpMs}ms超过目标2500ms`);
  assert.ok(measured.clsSupported && measured.cls <= 0.1, `本地CLS ${measured.cls}超过目标0.1`);
  return { lcpMs: measured.lcpMs, cls: measured.cls, totalTransferBytes: report.performance.totalTransferBytes, scriptGzipEstimatedBytes: report.performance.scriptGzipEstimatedBytes };
});

for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
  for (const route of ['/', '/knowledge/verification/', '/prices/', '/tools/']) {
    await check(`响应式 ${width}px ${route}`, async () => {
      await page.setViewportSize({ width, height: 1000 });
      await visit(route);
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
        overflowing: [...document.querySelectorAll('body *')].filter(el => {
          if (el.closest('.table-scroll') || el.closest('svg') || el.closest('.skip')) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.right > document.documentElement.clientWidth + 2 || r.left < -2);
        }).slice(0, 12).map(el => ({ tag: el.tagName, class: el.className, text: el.textContent.slice(0, 50) })),
      }));
      assert.ok(dimensions.document <= dimensions.viewport + 2, `页面横向溢出 ${JSON.stringify(dimensions)}`);
      assert.equal(await page.locator('h1').count(), 1);
      return dimensions;
    });
  }
}

await check('移动菜单、导航链接与 Escape', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit('/');
  const menu = page.locator('.menu-button');
  await menu.click();
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  assert.ok(await page.locator('#site-nav').isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#site-nav').isVisible(), false);
  await menu.click();
  await page.locator('#site-nav a[href="/prices/"]').click();
  assert.equal(new URL(page.url()).pathname, '/prices/');
});

await check('键盘跳至正文链接', async () => {
  await visit('/');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('.skip').evaluate(el => document.activeElement === el), true);
  await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).hash, '#main');
});

await page.setViewportSize({ width: 1440, height: 1000 });
await check('中文搜索、别名与查询页面 noindex', async () => {
  await visit('/search/');
  const field = page.locator('input[name="q"]');
  await field.fill('灵动');
  await field.press('Enter');
  await page.waitForTimeout(250);
  assert.match(await page.locator('main').innerText(), /灵动云/);
  assert.match(await page.locator('meta[name="robots"]').getAttribute('content'), /noindex/);
  return { url: page.url() };
});
await check('搜索无结果与空查询', async () => {
  await visit('/search/');
  const field = page.locator('input[name="q"]');
  await field.fill('完全不存在的测试词ZZZZZZ987654');
  await field.press('Enter');
  await page.waitForTimeout(200);
  assert.match(await page.locator('main').innerText(), /无|没有|未找到/);
  await page.locator('input[name="q"]').fill('');
  await page.locator('input[name="q"]').press('Enter');
  await page.waitForTimeout(100);
  assert.ok((await page.locator('main').innerText()).length > 50);
});

await visit('/tools/');
await check('流量预算 8Mbps × 2小时 × 30天 × 1倍', async () => {
  const form = page.locator('[data-traffic]');
  for (const [name, value] of Object.entries({ mbps: '8', hours: '2', days: '30', multiplier: '1' })) await form.locator(`[name="${name}"]`).fill(value);
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /216\.00 GB/);
});
await check('优惠计算：星岛梦折扣未知', async () => {
  const form = page.locator('[data-coupon]');
  await form.locator('[name="brand"]').selectOption('stardream');
  await form.locator('[name="price"]').fill('100');
  await form.locator('[name="applicable"]').check();
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /比例未确认/);
});
await check('优惠计算：明确适用的灵动云100元8折为80元', async () => {
  const form = page.locator('[data-coupon]');
  await form.locator('[name="brand"]').selectOption('lingdong');
  await form.locator('[name="price"]').fill('100');
  await form.locator('[name="months"]').selectOption('12');
  await form.locator('[name="applicable"]').check();
  await submit(form);
  const text = await form.locator('[data-result]').innerText();
  assert.match(text, /实付 ¥80/);
  assert.match(text, /折月 ¥6\.67/);
});
await check('未确认优惠适用时不计算', async () => {
  const form = page.locator('[data-coupon]');
  await form.locator('[name="applicable"]').uncheck();
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /当前不计算/);
});
await check('需求助手：10元月付无匹配', async () => {
  const form = page.locator('[data-assistant]');
  await form.locator('[name="budget"]').fill('10');
  await form.locator('[name="cycle"]').selectOption('monthly');
  await form.locator('[name="traffic"]').fill('0');
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /无匹配/);
});
await check('需求助手：独立验证要求不会强行推荐', async () => {
  const form = page.locator('[data-assistant]');
  await form.locator('[name="budget"]').fill('100000');
  await form.locator('[name="line"]').selectOption('verified');
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /无匹配/);
});
await check('需求助手：普通历史候选可返回', async () => {
  const form = page.locator('[data-assistant]');
  await form.locator('[name="line"]').selectOption('any');
  await form.locator('[name="budget"]').fill('30');
  await form.locator('[name="traffic"]').fill('100');
  await submit(form);
  assert.ok(await form.locator('[data-result] a').count() > 0);
});
await check('需求助手：定制起价套餐不进入精确预算匹配', async () => {
  const catalog = JSON.parse(await readFile(path.resolve('src/data/plans.json'), 'utf8'));
  const fromPrices = catalog.filter(p => p.priceFrom);
  assert.equal(fromPrices.length, 5, '应保留5款定制起价档');
  const form = page.locator('[data-assistant]');
  await form.locator('[name="budget"]').fill('100000');
  await form.locator('[name="traffic"]').fill('0');
  await submit(form);
  const entries = await form.locator('[data-result] li a').evaluateAll(links => links.map(a => ({ href: a.getAttribute('href'), text: a.textContent })));
  for (const plan of fromPrices) assert.equal(entries.some(e => e.href === `/brands/${plan.brandId}/` && e.text.includes(` · ${plan.name} · `)), false, `起价档${plan.id}不能按精确报价匹配`);
});
await check('套餐兼容性查询保留申请与历史范围', async () => {
  const select = page.locator('[data-compatibility]');
  const id = await select.locator('option').evaluateAll(options => options.find(o => o.textContent.includes('灵动云') && o.textContent.includes('破晓'))?.value);
  assert.ok(id, '缺少灵动云破晓套餐');
  await select.selectOption(id);
  assert.match(await page.locator('[data-compat-result]').innerText(), /申请/);
  assert.match(await page.locator('[data-compat-result]').innerText(), /历史|当前/);
});
await check('2–4款套餐比较与去重', async () => {
  const form = page.locator('[data-compare]');
  const values = await form.locator('[name="plan0"] option').evaluateAll(options => options.map(o => o.value).filter(Boolean).slice(0, 4));
  assert.equal(values.length, 4);
  await form.locator('[name="plan0"]').selectOption(values[0]);
  await form.locator('[name="plan1"]').selectOption(values[0]);
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /2–4款不同/);
  await form.locator('[name="plan1"]').selectOption(values[1]);
  await submit(form);
  assert.equal(await form.locator('[data-result] thead th').count(), 3);
  await form.locator('[name="plan2"]').selectOption(values[2]);
  await form.locator('[name="plan3"]').selectOption(values[3]);
  await submit(form);
  assert.equal(await form.locator('[data-result] thead th').count(), 5);
  assert.match(await form.locator('[data-result]').innerText(), /未取得/);
});
await check('定制起价套餐比较保留起价说明', async () => {
  const catalog = JSON.parse(await readFile(path.resolve('src/data/plans.json'), 'utf8'));
  const fromPrice = catalog.find(p => p.priceFrom);
  const ordinary = catalog.find(p => !p.priceFrom);
  assert.ok(fromPrice && ordinary);
  const form = page.locator('[data-compare]');
  await form.locator('[name="plan0"]').selectOption(fromPrice.id);
  await form.locator('[name="plan1"]').selectOption(ordinary.id);
  await form.locator('[name="plan2"]').selectOption('');
  await form.locator('[name="plan3"]').selectOption('');
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /起价 · 最终价待核/);
});

const fixture = Array.from({ length: 21 }, (_, i) => ({ testedAt: '2026-12-01T00:00:00+08:00', tool: 'AUTOMATION_FIXTURE_NOT_A_MEASUREMENT', localISP: 'synthetic-fixture', target: 'synthetic-fixture', latencyMs: i < 20 ? i + 1 : null }));
await check('性能实验室：合成夹具的中位数、P95、失败分母', async () => {
  const form = page.locator('[data-lab]');
  await form.locator('textarea').fill(JSON.stringify(fixture));
  await submit(form);
  const text = await form.locator('[data-result]').innerText();
  for (const pattern of [/总样本 21/, /有效 20/, /失败 1/, /4\.76%/, /10\.50 ms/, /19\.00 ms/]) assert.match(text, pattern);
  return { fixture: report.fixtureNotice, output: text };
});
await check('性能实验室：有效样本不足20不计算P95', async () => {
  const form = page.locator('[data-lab]');
  await form.locator('textarea').fill(JSON.stringify(fixture.slice(0, 19)));
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /样本不足20/);
});
await check('性能实验室：拒绝不同条件合并', async () => {
  const form = page.locator('[data-lab]');
  await form.locator('textarea').fill(JSON.stringify([fixture[0], { ...fixture[1], tool: 'OTHER_SYNTHETIC_FIXTURE' }]));
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /条件不一致/);
});
await check('性能实验室：CSV留空超时可导入', async () => {
  const form = page.locator('[data-lab]');
  await form.locator('textarea').fill('testedAt,tool,localISP,target,latencyMs\n2026-12-01T00:00:00+08:00,SYNTHETIC_FIXTURE,fixture,fixture,10\n2026-12-01T00:00:00+08:00,SYNTHETIC_FIXTURE,fixture,fixture,');
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /总样本 2，有效 1，失败 1/);
});
await check('性能实验室：敏感网址输入拒绝', async () => {
  const form = page.locator('[data-lab]');
  await form.locator('textarea').fill(JSON.stringify([{ ...fixture[0], target: 'https://example.invalid' }]));
  await submit(form);
  assert.match(await form.locator('[data-result]').innerText(), /请先脱敏/);
  await form.locator('textarea').fill('');
});

await check('套餐证据筛选：独立验证为空', async () => {
  await visit('/prices/');
  const explorer = page.locator('[data-plan-explorer]').first();
  await explorer.locator('[data-line-filter]').selectOption('verified');
  assert.equal(await explorer.locator('[data-plan-row]:visible').count(), 0);
  assert.match(await explorer.locator('[data-filter-result]').innerText(), /无匹配/);
});
await check('套餐筛选品牌、周期与重置', async () => {
  const explorer = page.locator('[data-plan-explorer]').first();
  await explorer.locator('[data-reset-filters]').click();
  const total = await explorer.locator('[data-plan-row]:visible').count();
  await explorer.locator('[data-brand-filter]').selectOption('lingdong');
  await explorer.locator('[data-cycle-filter]').selectOption('oneTime');
  const filtered = await explorer.locator('[data-plan-row]:visible').count();
  assert.ok(filtered > 0 && filtered < total);
  const attrs = await explorer.locator('[data-plan-row]:visible').evaluateAll(rows => rows.map(row => [row.dataset.brand, row.dataset.onetime]));
  assert.ok(attrs.every(([brand, once]) => brand === 'lingdong' && once === 'true'));
  await explorer.locator('[data-reset-filters]').click();
  assert.equal(await explorer.locator('[data-plan-row]:visible').count(), total);
});

await check('原始HTML含正文、canonical与唯一H1', async () => {
  const response = await context.request.get(base + '/knowledge/verification/');
  const html = await response.text();
  assert.equal(response.status(), 200);
  assert.ok((html.match(/<h1(?:\s|>)/g) || []).length === 1);
  assert.match(html, /如何判断|线路证据/);
  assert.match(html, /https:\/\/zxjichangtuijian\.blog\/knowledge\/verification\//);
  assert.ok(html.replace(/<[^>]+>/g, '').length > 1000);
});
await check('禁用JavaScript仍可阅读与导航', async () => {
  const noJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const noJsPage = await noJs.newPage();
  observe(noJsPage);
  await noJsPage.goto(base + '/knowledge/verification/');
  assert.ok((await noJsPage.locator('main').innerText()).length > 900);
  assert.ok(await noJsPage.locator('main a[href]').count() > 0);
  await noJsPage.goto(base + '/prices/');
  assert.ok(await noJsPage.locator('[data-plan-row]').count() > 20);
  await noJs.close();
});
await check('不存在路径返回真实404', async () => {
  const response = await context.request.get(base + '/this-path-does-not-exist-browser-test/');
  assert.equal(response.status(), 404);
});
await check('全站route-manifest公开路径HTTP状态200', async () => {
  const manifestResponse = await context.request.get(base + '/route-manifest.json');
  assert.equal(manifestResponse.status(), 200);
  const manifest = await manifestResponse.json();
  assert.ok(Array.isArray(manifest) && manifest.length > 50);
  const results = [];
  for (let start = 0; start < manifest.length; start += 8) {
    results.push(...await Promise.all(manifest.slice(start, start + 8).map(async route => {
      const response = await context.request.get(base + route.path);
      return { path: route.path, status: response.status() };
    })));
  }
  report.httpRoutes = results;
  assert.ok(results.every(r => r.status === 200), JSON.stringify(results.filter(r => r.status !== 200)));
  return { paths: results.length, allStatus: 200 };
});
await check('375px品牌全周期表格仅容器横向滚动', async () => {
  await page.setViewportSize({ width: 375, height: 844 });
  await visit('/brands/lingdong/');
  const wrap = page.locator('[data-plan-explorer] .table-scroll').first();
  const text = await wrap.innerText();
  for (const column of ['季付', '半年付', '两年付', '三年付']) assert.ok(text.includes(column));
  const size = await wrap.evaluate(el => ({ client: el.clientWidth, scroll: el.scrollWidth, document: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
  assert.ok(size.scroll > size.client, '窄屏表格应允许横向滚动');
  assert.ok(size.document <= size.viewport + 2, `全页面发生横向溢出${JSON.stringify(size)}`);
  await wrap.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  assert.ok(await wrap.evaluate(el => el.scrollLeft > 0));
  return size;
});
await check('2026和2027独立canonical且搜索页noindex', async () => {
  const canonicals = [];
  for (const year of [2026, 2027]) {
    await visit(`/annual/${year}/`);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    assert.equal(canonical, `https://zxjichangtuijian.blog/annual/${year}/`);
    canonicals.push(canonical);
  }
  assert.notEqual(canonicals[0], canonicals[1]);
  await visit('/search/?q=灵动');
  assert.match(await page.locator('meta[name="robots"]').getAttribute('content'), /noindex/);
  await page.setViewportSize({ width: 1440, height: 1000 });
  return { canonicals, searchNoindex: true };
});

for (const route of ['/', '/knowledge/verification/', '/prices/', '/tools/', '/search/']) {
  await check(`WCAG 2 A/AA 自动扫描 ${route}`, async () => {
    await visit(route);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const violations = result.violations.map(v => ({ id: v.id, impact: v.impact, description: v.description, help: v.help, helpUrl: v.helpUrl, nodes: v.nodes.map(n => ({ target: n.target, html: n.html, failureSummary: n.failureSummary })) }));
    report.accessibility.push({ route, violations, passes: result.passes.length, incomplete: result.incomplete.map(v => ({ id: v.id, nodes: v.nodes.length })) });
    assert.equal(violations.length, 0, JSON.stringify(violations));
    return { passes: result.passes.length, violations: 0 };
  });
}

await evidenceRegressions();
await check('保存桌面与移动端真实浏览器截图', captureScreenshots);

await check('无浏览器脚本异常和本地资源错误', async () => {
  assert.equal(report.pageErrors.length, 0, JSON.stringify(report.pageErrors));
  assert.equal(report.localResourceFailures.length, 0, JSON.stringify(report.localResourceFailures));
  assert.equal(report.consoleErrors.length, 0, JSON.stringify(report.consoleErrors));
});
await browser.close();
report.completedAt = new Date().toISOString();
report.passed = report.checks.filter(c => c.passed).length;
report.failed = report.checks.filter(c => !c.passed).length;
await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
process.stdout.write(`Browser checks: ${report.passed} passed, ${report.failed} failed.\n`);
if (report.failed) process.exitCode = 1;
