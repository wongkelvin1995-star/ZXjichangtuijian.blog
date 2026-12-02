import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const read=async name=>JSON.parse(await readFile(`src/data/${name}.json`,'utf8'));
const brands=await read('brands'),plans=await read('plans');
const research=[...await read('brand-research-a'),...await read('brand-research-b')];
const report={date:'2026-12-02',checks:[],pageErrors:[],accessibility:[],externalNavigation:false};
const browser=await chromium.launch({channel:'msedge',headless:true});
report.browser=browser.version();
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',locale:'zh-CN'});
const page=await context.newPage();
page.on('pageerror',e=>report.pageErrors.push(e.message));
const check=async(name,fn)=>{try{await fn();report.checks.push({name,passed:true});}catch(e){report.checks.push({name,passed:false,error:e.message});}};
const base='http://127.0.0.1:4321';
const visit=route=>page.goto(base+route,{waitUntil:'networkidle'});
const validPromo=async(a,b)=>{assert.equal(await a.getAttribute('href'),b.promoUrl);assert.equal(await a.getAttribute('target'),'_blank');for(const token of ['sponsored','nofollow','noopener'])assert((await a.getAttribute('rel')).split(' ').includes(token));};
await visit('/');
await check('首页6家独立线路资料与价值均可抓取',async()=>{const raw=await(await page.request.get(base+'/')).text();assert.equal(await page.locator('[data-line-value]').count(),6);assert(raw.includes('当前收录9款套餐'));for(const b of brands.slice(0,6)){const panel=page.locator(`[data-line-value="${b.id}"]`);assert(await panel.locator('.line-value-benefit').isVisible());assert(await panel.locator('.line-value-scenario').isVisible());assert((await panel.innerText()).includes('专线不等于个人独享带宽'));assert(raw.includes(`data-line-value="${b.id}"`));}assert((await page.locator('[data-line-value="flyv"]').innerText()).includes('BGP'));});
await check('首页推广链接与详情入口准确',async()=>{for(const [i,b] of brands.slice(0,6).entries()){const card=page.locator('.brand-card').nth(i);await validPromo(card.locator('.promo-action'),b);assert.equal(await card.locator('.card-foot a').getAttribute('href'),`/brands/${b.id}/`);}});
await page.locator('.brand-grid').screenshot({path:'reports/card-content-home-desktop.png',style:'.header,.skip{visibility:hidden!important}'});
for(const kind of ['iepl','iplc']){
 await visit(`/${kind}/`);
 const expected=brands.filter(b=>b.lineClaim.includes(kind.toUpperCase())).slice(0,4);
 await check(`${kind}候选顺序、套餐价格流量及订阅说明`,async()=>{assert.deepEqual(await page.locator('[data-line-candidate]').evaluateAll(es=>es.map(e=>e.dataset.lineCandidate)),expected.map(b=>b.id));for(const b of expected){const card=page.locator(`[data-line-candidate="${b.id}"]`),r=research.find(r=>r.brandId===b.id);assert.equal(await card.locator('.candidate-client p').innerText(),r?.clientSummary??b.clients);assert.equal(await card.locator('[data-line-value]').count(),1);for(const [i,cycle] of ['yearly','monthly','oneTime'].entries()){const p=plans.filter(p=>p.brandId===b.id&&p.prices[cycle]!==null).sort((a,b)=>a.prices[cycle]-b.prices[cycle])[0];const dd=card.locator('.candidate-plans dd').nth(i);if(p){assert.equal(Number((await dd.locator('strong').innerText()).replace(/[^0-9.]/g,'')),p.prices[cycle]);assert((await dd.innerText()).includes(p.name));assert((await dd.innerText()).includes(p.trafficLabel));}else assert((await dd.innerText()).includes('未记录'));}}});
 await check(`${kind}注册推广入口链接与标记`,async()=>{for(const b of expected){const card=page.locator(`[data-line-candidate="${b.id}"]`);if(b.promoEnabled===false){assert.equal(await card.locator('.candidate-register').count(),0);continue;}await validPromo(card.locator('.candidate-register'),b);assert((await card.locator('.candidate-register').getAttribute('aria-label')).includes(b.name));assert.equal(await card.locator('.candidate-detail').getAttribute('href'),`/brands/${b.id}/`);}});
 await check(`${kind}原始HTML包含核心资料、注册与真实更新日期`,async()=>{const raw=await(await page.request.get(base+`/${kind}/`)).text();assert(raw.includes('注册入口（推广）'));for(const b of expected)if(b.promoEnabled!==false)assert(raw.includes(b.promoUrl));assert(raw.includes('实质更新 2026-12-02'));});
 if(kind==='iplc')await page.locator('.candidate-grid').screenshot({path:'reports/card-content-candidates-desktop.png',style:'.header,.skip{visibility:hidden!important}'});
}
for(const width of [320,375,390,768,1024,1440,1920]){
 await page.setViewportSize({width,height:1000});
 for(const route of ['/','/iepl/','/iplc/']){
  await visit(route);
  await check(`${route} ${width}px布局及44px触控目标`,async()=>{const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,buttons:[...document.querySelectorAll('.promo-action,.candidate-register,.candidate-detail')].map(a=>({width:a.getBoundingClientRect().width,height:a.getBoundingClientRect().height})),cards:[...document.querySelectorAll('.brand-card,.candidate-card')].map(a=>({left:a.getBoundingClientRect().left,right:a.getBoundingClientRect().right}))}));assert(!layout.overflow);for(const a of layout.buttons){assert(a.height>=44);assert(a.width>=44);}for(const c of layout.cards){assert(c.left>=-1);assert(c.right<=width+1);}});
 }
 if(width===390){await page.locator('.candidate-card').first().screenshot({path:'reports/card-content-candidate-mobile.png',style:'.header,.skip{visibility:hidden!important}'});await visit('/');await page.locator('.brand-card').first().screenshot({path:'reports/card-content-home-mobile.png',style:'.header,.skip{visibility:hidden!important}'});}
}
await page.setViewportSize({width:1440,height:1000});
await check('6品牌档案含可抓取补充解读与来源差异',async()=>{for(const r of research){await visit(`/brands/${r.brandId}/`);const section=page.locator('.brand-research');assert((await section.innerText()).includes(r.interpretation));assert.equal(await section.locator('.research-source').getAttribute('href'),r.sourceUrl);assert.equal(await section.locator('.research-differences li').count(),r.conflicts.length);const raw=await(await page.request.get(base+`/brands/${r.brandId}/`)).text();assert(raw.includes(r.lineSummary));}});
for(const route of ['/','/iepl/','/iplc/','/brands/breezenet/']){
 await visit(route);
 await check(`${route} WCAG A/AA`,async()=>{const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();report.accessibility.push({route,violations:result.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length}))});assert.equal(result.violations.length,0);});
}
await visit('/iplc/');
await check('注册入口键盘可达',async()=>{await page.locator('.candidate-detail').first().focus();await page.keyboard.press('Tab');assert(await page.locator('.candidate-register').first().evaluate(e=>e===document.activeElement));});
await visit('/brands/');
await check('品牌目录不扩大首页价值面板与推广按钮范围',async()=>assert.equal(await page.locator('.line-value,.promo-action').count(),0));
await check('无浏览器脚本异常',async()=>assert.deepEqual(report.pageErrors,[]));
report.passed=report.checks.filter(c=>c.passed).length;report.failed=report.checks.length-report.passed;
report.browserCleanup=await Promise.race([browser.close().then(()=>'closed'),new Promise(resolve=>setTimeout(()=>resolve('timeout-after-checks'),5000))]);
await writeFile('reports/card-content-browser.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({passed:report.passed,failed:report.failed,failures:report.checks.filter(c=>!c.passed),accessibility:report.accessibility,pageErrors:report.pageErrors}));
process.exit(report.failed?1:0);
