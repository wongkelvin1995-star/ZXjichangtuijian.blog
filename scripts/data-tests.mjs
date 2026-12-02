import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const read = name => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`,import.meta.url),'utf8'));
const brands=read('brands'),plans=read('plans'),evidence=read('line-evidence'),seo=read('seo-map'),faq=read('faq'),plan=read('content-plan');
const expected = [
 ['lingdong','ld888','https://varnexa.lingdongaff.com/#/?code=cRtb57aR'],
 ['twilight','mm88','https://varnexa.twilightaff.com/#/?code=luS59IhK'],
 ['breezenet','weifeng90','https://edp01.breezenetaff.com/#/?code=F0crqQRA'],
 ['flycat','flycat888','https://flycat1.flycatvipaff.cc/#/?code=SK6P7LMM'],
 ['dalaoyun','dly88','https://a01vipaff.dalaoyunaff.com/#/?code=RNCroNb4'],
 ['flyv','fly20','https://varnexa.flyvaff.com/#/?code=1SNK0si6'],
 ['wavenet','lw888','https://varnexa.wavenetaff.com/#/?code=83nv1H9D'],
 ['invisible','yxr888','https://varnexa.invisibleaff.com/#/?code=sFTDwta2'],
 ['tiziyun','tzy888','https://tizi2.lingdongaff.com/#/?code=NSTRhs22'],
 ['worryfree','woyou666','https://wep01.worryfreeaff.com/#/?code=DZHPwBkv'],
 ['firefly','firefly','https://vip02.fireflyaff.com/#/?code=qISCW40b'],
 ['quanqiuyun','qq88','https://n3oplhjnm.quanqiugttt1.club/#/?code=0S8ZW2TQ'],
 ['v2yun','rabbit','https://fast.v2yunvipaff.com/#/?code=oRLBciX6'],
 ['u1s1','U1S1','https://pkdj7.vipaff.cc/#/?code=BTu09GMB'],
 ['sogo','SOGO10000','https://jbvfh.sogotztz2.sbs/#/?code=N5RI4FQU'],
 ['kuajie','kuajie','https://vip02.kuajieaff.com/#/?code=JwJ3erLP'],
 ['flashleap','shanyue','https://vip02.flashleapaff.com/#/?code=3davlewm'],
 ['civet','lingmao','https://vip02.civetaff.com/#/?code=hYsychWj'],
 ['lightspeed','AMM','https://mdlky.gsyaff.com/#/?code=F7n0RNQb'],
 ['stardream','nmw888','https://vip05.xdmaffvip.com/#/?code=8OfXD5OF'],
];
test('20品牌原样推广地址、优惠码及固定编辑顺序',()=>{
 assert.equal(brands.length,20);
 assert.deepEqual(brands.map(b=>[b.id,b.coupon,b.promoUrl]),expected);
 assert.deepEqual(brands.map(b=>b.order),Array.from({length:20},(_,i)=>i+1));
 assert.equal(brands[0].name,'灵动云');
});
test('19家折扣与星岛梦例外、梯子云购买门槛',()=>{
 assert.equal(brands.filter(b=>b.discount===0.8).length,19);
 assert.equal(brands.find(b=>b.id==='stardream').discount,null);
 assert.equal(brands.find(b=>b.id==='tiziyun').promoEnabled,false);
 assert.match(brands.find(b=>b.id==='lingdong').discountNote,/穿云、闲云、惊云、飞云、私人定制不适用/);
});
test('160套餐保留周期价格；一次性不作为月流量',()=>{
 assert.equal(plans.length,160);
 assert.equal(new Set(plans.map(p=>p.id)).size,160);
 const lingdong=plans.find(p=>p.brandId==='lingdong'&&p.name==='拂风');
 assert.deepEqual(lingdong.prices,{monthly:20,quarterly:57,halfYear:108,yearly:204,twoYear:384,threeYear:540,oneTime:null});
 const annual=plans.find(p=>p.brandId==='lingdong'&&p.name==='穿云');
 assert.equal(annual.prices.yearly,99);assert.equal(annual.prices.monthly,null);assert.equal(annual.prices.yearly/12,8.25);
 const total=plans.find(p=>p.brandId==='lingdong'&&p.name==='闲云');
 assert.equal(total.trafficKind,'total');assert.equal(total.trafficGb,150);assert.equal(total.prices.oneTime,199);assert.equal(total.prices.monthly,null);
 for(const p of plans){assert.ok(brands.some(b=>b.id===p.brandId));assert.equal(p.discountApplicable,null);for(const v of Object.values(p.prices))assert.ok(v===null||(typeof v==='number'&&Number.isFinite(v)&&v>0));}
});
test('缺失或冲突数据不伪装独立专线验证',()=>{
 assert.equal(evidence.length,180);
 assert.equal(evidence.filter(e=>e.status==='independent-verified').length,0);
 assert.equal(evidence.filter(e=>e.scope==='plan'&&e.type==='IPLC').length,2);
 assert.equal(evidence.filter(e=>e.scope==='plan'&&e.type==='unknown').length,149);
 assert.equal(brands.find(b=>b.id==='lightspeed').evidenceStatus,'conflicting');
 for(const b of brands){assert.equal(b.liveStatus,null);assert.equal(b.nodeCount,null);assert.equal(b.operatingHistory,null);assert.ok(b.lineClaim&&b.sourceUrls.length);}
});
test('灵动云现有9套餐IEPL来自用户确认，其他品牌与独立验证不被升级',()=>{
 const confirmations=JSON.parse(readFileSync(new URL('../sources/line-confirmations.json',import.meta.url),'utf8'));
 const confirmation=confirmations.find(c=>c.brandId==='lingdong');
 const ownPlans=plans.filter(p=>p.brandId==='lingdong');
 assert.equal(ownPlans.length,9);assert.deepEqual(new Set(confirmation.planIds),new Set(ownPlans.map(p=>p.id)));
 assert.ok(ownPlans.every(p=>p.evidenceType==='IEPL'&&p.evidenceStatus==='user-confirmed'));
 assert.equal(brands.find(b=>b.id==='lingdong').lineType,'IEPL');
 assert.equal(evidence.filter(e=>e.status==='user-confirmed').length,10);
 assert.ok(evidence.filter(e=>e.status==='user-confirmed').every(e=>e.brandId==='lingdong'&&e.sourceType==='user-confirmation'&&e.sourceFile==='sources/line-confirmations.json'));
 assert.equal(evidence.filter(e=>e.status==='independent-verified').length,0);
 assert.ok(plans.filter(p=>p.brandId!=='lingdong').every(p=>p.evidenceStatus!=='user-confirmed'));
});
test('用户确认绑定现有标价指纹，价格与线路及优惠权限分别记录',()=>{
 const confirmation=JSON.parse(readFileSync(new URL('../sources/price-confirmation.json',import.meta.url),'utf8'));
 const snapshots=new Map(confirmation.plans.map(p=>[p.planId,p.pricesSha256]));
 assert.equal(confirmation.sourceExcerpt,'价钱已核实');assert.equal(snapshots.size,160);
 for(const p of plans){
  const digest=prices=>createHash('sha256').update(JSON.stringify({prices,rawPriceLabels:p.rawPriceLabels})).digest('hex');
  assert.equal(digest(p.prices),snapshots.get(p.id));assert.equal(p.priceVerification.status,'user-confirmed');
  assert.equal(p.priceVerification.confirmedAt,'2026-12-01');assert.equal(p.discountApplicable,null);
  const changed={...p.prices,monthly:(p.prices.monthly??0)+1};assert.notEqual(digest(changed),snapshots.get(p.id));
 }
 assert.equal(evidence.filter(e=>e.status==='independent-verified').length,0);
});
test('181关键词唯一归属43组主URL且首页独占核心意图',()=>{
 assert.equal(seo.length,43);assert.equal(new Set(seo.map(s=>s.url)).size,43);
 const words=seo.flatMap(s=>s.keywords);assert.equal(words.length,181);assert.equal(new Set(words).size,181);
 assert.deepEqual(seo.find(s=>s.url==='/').keywords,['专线机场推荐']);
 assert.equal(seo.filter(s=>s.keywords.includes('IEPL机场推荐')).length,1);
 assert.ok(seo.every(s=>/^\/(?:[a-z0-9-]+\/)*$/.test(s.url)));
});
test('60FAQ与首发30/未来90选题保持独立',()=>{
 assert.equal(faq.length,60);assert.equal(new Set(faq.map(f=>f.question)).size,60);
 assert.ok(faq.every(f=>f.question.length>3&&f.answer.length>0));
 assert.equal(plan.length,120);assert.equal(plan.filter(p=>p.phase==='launch').length,30);assert.equal(plan.filter(p=>p.phase==='future').length,90);
 assert.ok(plan.filter(p=>p.phase==='future').every(p=>p.url===null));
 assert.ok(plan.find(p=>p.url==='/annual/2027/').title.includes('展望'));
});
test('原始来源指纹校验，源资料变更必须重新导入',()=>{
 for(const item of read('source-manifest')){
  const actual=createHash('sha256').update(readFileSync(new URL(`../${item.name}`,import.meta.url))).digest('hex');
  assert.equal(actual,item.sha256,item.name);
 }
});
test('历史测速摘要不冒充本地测量或统计排名',()=>{
 for(const t of read('tests')){
  assert.equal(t.sourceType,'third-party-history');assert.equal(t.rankingEligible,false);assert.equal(t.verificationStatus,'summary-only');
  for(const field of ['latencyMs','jitterMs','lossPct','downloadMbps','uploadMbps','attempts','timeouts'])assert.equal(t[field],null);
  assert.ok(t.notes&&t.sourceUrl);
 }
});
