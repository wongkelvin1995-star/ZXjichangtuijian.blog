import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const sourceName = '20家机场核心资料_推广链接完整版.md';
const instructionName = 'zxjichangtuijian.blog_Codex全站开发与BingSEO执行指令.md';
const read = name => readFileSync(path.join(root, name), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const source = read(sourceName);
const instructions = read(instructionName);
const keywords = read('SEO关键词_无编号.md');
const out = path.join(root, 'src/data');
mkdirSync(out, { recursive: true });
const save = (name, value) => writeFileSync(path.join(out, `${name}.json`), `${JSON.stringify(value, null, 2)}\n`, 'utf8');
const required = (value, label) => { if (!value) throw new Error(`源资料缺失字段：${label}`); return value; };
const match = (text, re, label) => required(text.match(re)?.[1]?.trim(), label);
const field = (text, name) => text.match(new RegExp(`^- ${name}：(.+)$`, 'm'))?.[1]?.trim() ?? '';
const section = (text, start, end) => text.split(start)[1]?.split(end)[0]?.trim() ?? '';
const urls = text => [...new Set((text.match(/https:\/\/[^\s()（）|]+/g) ?? []).map(s => s.replace(/[。，；]+$/, '')))];
const url = text => required(urls(text)[0], 'URL');
const stripBullet = text => text.split('\n').filter(x=>x.startsWith('- ')).map(x=>x.slice(2)).join('\n');
const typeFor = claim => {
  const iepl = /IEPL/i.test(claim), iplc = /IPLC/i.test(claim);
  if ((iepl && iplc) || /BGP|中转|直连/.test(claim)) return 'mixed';
  if (iepl) return 'IEPL';
  if (iplc) return 'IPLC';
  return 'unknown';
};
const regionAliases = { 港:'香港', 台:'台湾', 日:'日本', 新:'新加坡', 美:'美国', 韩:'韩国', 马:'马来西亚', 越:'越南', 菲:'菲律宾', 泰:'泰国', 印:'印度', 英:'英国', 德:'德国', 法:'法国', 俄:'俄罗斯' };
function regionsFrom(text, id) {
  if (id === 'lightspeed') return ['香港','台湾','日本','新加坡','美国','马来西亚','英国','法国','德国','土耳其','泰国','巴西'];
  if (id === 'stardream') return ['香港','美国','日本','台湾','新加坡','马来西亚','英国','德国','土耳其','泰国'];
  let clean = text.replace(/（.*$/, '').replace(/历史后台：/, '').replace(/宣传另含/, '').replace(/；更多地区未确认/, '').replace(/等$/, '');
  return [...new Set(clean.split(/[、；,]/).map(v=>v.trim()).filter(Boolean).map(v=>regionAliases[v] ?? v))];
}
const blocks = [...source.matchAll(/^# (.+)｜核心资料\n([\s\S]*?)(?=\n# .+｜核心资料|(?![\s\S]))/gm)];
if (blocks.length !== 20) throw new Error(`品牌段落应为20，得到${blocks.length}`);
const brands = [], plans = [], evidence = [], tests = [];
for (const block of blocks) {
  const body = block[2];
  const id = match(body, /ID：([a-z0-9]+)/, block[1]+' ID');
  const name = match(body, /- 品牌：([^；\n]+)/, id+' name');
  const order = Number(match(body, /编辑展示顺序：(\d+)/, id+' order'));
  const promoUrl = url(field(body,'指定推广链接'));
  const coupon = match(body, /- 优惠码：`([^`]+)`/, id+' coupon');
  const lineClaim = field(body,'线路');
  const testsNote = stripBullet(section(body,'## 04 测试证据','## 05 推荐场景'));
  const sourceSection = section(body,'## 07 来源及发布约束','---');
  const sourceUrls = urls(sourceSection);
  const notes = [field(body,'注意'), ...body.split('\n').filter(x=>/^- (?:其他历史档案|其他公开资料|长周期折扣)/.test(x)).map(x=>x.slice(2))].filter(Boolean).join('\n');
  const lineType = typeFor(lineClaim);
  const brand = {
    id, name, alias: (body.match(/别名：([^；\n]+)/)?.[1] ?? body.match(/英文：([^；\n]+)/)?.[1] ?? '').replace(/^—$/, ''), order,
    positioning: field(body,'定位'), promoUrl, promoEnabled: id !== 'tiziyun', promoStatus: id==='tiziyun'?'destination-review-required':'user-specified-unverified',
    coupon, discount: id === 'stardream' ? null : 0.8, discountNote: field(body,'优惠码').replace(/`/g,''),
    lineClaim, lineType, evidenceStatus: id==='lightspeed'?'conflicting':'third-party-reference',
    regions: regionsFrom(field(body,'地区') || field(body,'节点'), id), regionNote: field(body,'地区') || field(body,'节点'),
    protocols: field(body,'协议'), clients: field(body,'客户端与订阅') || field(body,'客户端'), deviceNote: field(body,'设备/速率') || '设备权限及速率限制未统一确认，以具体套餐条款为准。',
    notes, sourceUrls, observedAt:'2026-12-01', testsNote,
    operatingHistory: null, nodeCount: null, liveStatus: null,
    sourceFile:sourceName, sourceLine:source.slice(0, block.index).split('\n').length,
    purchaseNote:'历史公开标价，不保证当前在售；线路、客户端、优惠适用范围与退款规则须在付款前逐项确认。',
    candidateNote:field(body,'候选用户') || stripBullet(section(body,'## 05 推荐场景','## 06 SEO 素材')),
  };
  brands.push(brand);
  evidence.push({ id:`${id}-brand-claim`, brandId:id, planId:null, nodeId:null, type:lineType, scope:'brand-claim', status:brand.evidenceStatus, sourceUrl:sourceUrls[0] ?? null, sourceExcerpt:lineClaim, observedAt:'2026-12-01', checkedAt:null, notes:'来自用户提供的第三方档案，未独立验证物理承载线路；不继承到全部套餐。' });
  const priceSection = section(body,'## 02 套餐与优惠','## 03 网络与服务');
  const table = priceSection.split('\n').filter(x=>x.startsWith('|'));
  const headers = required(table[0],id+' 套餐表').split('|').slice(1,-1).map(x=>x.trim().replace(/（.*$/, ''));
  const priceKeys = {'月付':'monthly','季付':'quarterly','半年':'halfYear','年付':'yearly','两年':'twoYear','三年':'threeYear','一次性':'oneTime'};
  let n=0;
  for(const line of table.slice(2)) {
    const cells=line.split('|').slice(1,-1).map(x=>x.trim());
    if(cells.length!==headers.length) throw new Error(`${id}套餐表列数不匹配`);
    const prices = Object.fromEntries(Object.values(priceKeys).map(k=>[k,null]));
    const rawPriceLabels={};
    for(let i=2;i<headers.length;i++) {
      const key=priceKeys[headers[i]];
      if(!key) throw new Error(`${id}未知价格列${headers[i]}`);
      if (/^\d+(\.\d+)?\+?$/.test(cells[i])) prices[key]=Number(cells[i].replace('+',''));
      else if(!/^[—–-]$/.test(cells[i])) throw new Error(`${id}价格未识别${cells[i]}`);
      rawPriceLabels[key]=cells[i];
    }
    const traffic = cells[1].match(/([\d.]+)\s*(GB|TB)/i);
    n++;
    const planId=`${id}-${createHash('sha256').update(cells[0]).digest('hex').slice(0,10)}`;
    let evidenceType='unknown', evidenceScope='unknown';
    // Only the source explicitly links these annual plans to IPLC. This is a historical declaration, never independent verification.
    if ((id==='twilight' && cells[0]==='年付轻量版') || (id==='wavenet' && cells[0]==='年付标准')) { evidenceType='IPLC'; evidenceScope='third-party-reference'; }
    plans.push({id:planId,brandId:id,name:cells[0],trafficLabel:cells[1],trafficGb:traffic?Number(traffic[1])*(traffic[2].toUpperCase()==='TB'?1000:1):null,trafficKind:/总量/.test(cells[1])?'total':/\/月/.test(cells[1])?'monthly':'unknown',prices,rawPriceLabels,priceFrom:Object.values(rawPriceLabels).some(v=>v.includes('+')),evidenceType,evidenceStatus:evidenceScope,sourceNote:`${sourceName} / ${name} / 套餐与优惠；所选历史公开档案标价，2026-12-01整理。`,sourceUrl:sourceUrls[0]??null,observedAt:'2026-12-01',notes:[notes,/另有/.test(cells[1])?'流量口径存在历史冲突，按表中主口径展示，购买前核对。':''].filter(Boolean).join('\n'),discountApplicable:null,clientEntitlement:id==='lingdong'?(['破晓','凌霄'].includes(cells[0])?'第三方订阅须联系客服申请；当前门槛待核对。':'按原资料使用官方客户端；未确认第三方订阅权限。'):'具体套餐订阅权限未确认。'});
    evidence.push({id:`${planId}-evidence`,brandId:id,planId,nodeId:null,type:evidenceType,scope:'plan',status:evidenceScope,sourceUrl:evidenceType==='unknown'?null:sourceUrls[0]??null,sourceExcerpt:evidenceType==='unknown'?'未找到足以指向该具体套餐的线路类型证据。':lineClaim,observedAt:evidenceType==='unknown'?null:'2026-12-01',checkedAt:null,notes:evidenceType==='unknown'?'不从品牌声明或套餐名称推定底层专线。':'第三方档案中的年包IPLC声明，未取得独立技术或合同证据。'});
  }
  tests.push({id:`${id}-history`,brandId:id,planId:null,nodeLabel:null,region:null,testedAt:null,localISP:null,localRegion:null,tool:null,version:null,testTarget:null,metricDefinition:'原始资料中的历史报告摘要；非标准化逐节点测量数据。',latencyMs:null,jitterMs:null,lossPct:null,downloadMbps:null,uploadMbps:null,attempts:null,timeouts:null,sourceType:'third-party-history',sourceUrl:urls(testsNote)[0]??sourceUrls[0]??null,approvedImage:null,verificationStatus:'summary-only',notes:testsNote,rankingEligible:false});
}
brands.sort((a,b)=>a.order-b.order);
const lineConfirmations=JSON.parse(read('sources/line-confirmations.json'));
for(const confirmation of lineConfirmations){
 if(confirmation.status!=='user-confirmed'||confirmation.type!=='IEPL'||confirmation.scope!=='all-listed-plans'||!confirmation.confirmedAt||!confirmation.planIds?.length)throw new Error('线路用户确认记录格式不完整');
 const brand=brands.find(b=>b.id===confirmation.brandId);
 if(!brand)throw new Error('线路确认指向不存在品牌');
 const confirmedIds=new Set(confirmation.planIds);
 const ownPlans=plans.filter(p=>p.brandId===brand.id);
 if(confirmation.planIds.some(id=>!ownPlans.some(p=>p.id===id)))throw new Error('线路确认包含不属于该品牌的套餐');
 const allListed=ownPlans.every(p=>confirmedIds.has(p.id));
 brand.historicalLineClaim=brand.lineClaim;
 brand.lineClaim=allListed?'全套餐 IEPL 专线（用户确认，'+confirmation.confirmedAt+'）。':'已列套餐 IEPL 专线（用户确认，新增套餐范围待核）。';
 brand.lineType=allListed?'IEPL':'mixed';brand.evidenceStatus='user-confirmed';brand.lineConfirmedAt=confirmation.confirmedAt;
 for(const plan of ownPlans.filter(p=>confirmedIds.has(p.id))){plan.evidenceType='IEPL';plan.evidenceStatus='user-confirmed';plan.lineConfirmedAt=confirmation.confirmedAt;}
 for(const record of evidence.filter(e=>e.brandId===brand.id&&(!e.planId||confirmedIds.has(e.planId)))){
  record.historicalEvidence={type:record.type,status:record.status,sourceUrl:record.sourceUrl,sourceExcerpt:record.sourceExcerpt};
  Object.assign(record,{type:'IEPL',status:'user-confirmed',sourceUrl:null,sourceFile:'sources/line-confirmations.json',sourceType:'user-confirmation',sourceExcerpt:confirmation.sourceExcerpt,observedAt:confirmation.confirmedAt,confirmedAt:confirmation.confirmedAt,checkedAt:null,notes:confirmation.notes});
 }
}
// Price confirmation is user evidence, separate from the untouched MD and line evidence.
// Bind it to the exact listed price values so edits/new plans never inherit confirmation.
const priceConfirmation=JSON.parse(read('sources/price-confirmation.json'));
if(priceConfirmation.status!=='user-confirmed'||priceConfirmation.scope!=='current-listed-primary-prices'||!priceConfirmation.confirmedAt||!Array.isArray(priceConfirmation.plans))throw new Error('价格确认记录格式错误');
const confirmedPriceHashes=new Map(priceConfirmation.plans.map(p=>[p.planId,p.pricesSha256]));
for(const plan of plans){
 const priceHash=createHash('sha256').update(JSON.stringify({prices:plan.prices,rawPriceLabels:plan.rawPriceLabels})).digest('hex');
 plan.priceVerification={status:confirmedPriceHashes.get(plan.id)===priceHash?'user-confirmed':'needs-review',confirmedAt:confirmedPriceHashes.get(plan.id)===priceHash?priceConfirmation.confirmedAt:null,confirmationId:priceConfirmation.id,scope:priceConfirmation.scope};
}
for(const brand of brands){
 const ownPlans=plans.filter(p=>p.brandId===brand.id);
 brand.priceVerification={status:ownPlans.every(p=>p.priceVerification.status==='user-confirmed')?'user-confirmed':'needs-review',confirmedAt:ownPlans.every(p=>p.priceVerification.status==='user-confirmed')?priceConfirmation.confirmedAt:null};
}

const seoMap = [];
for (const block of keywords.split(/^## /m).slice(1)) {
  const [route,...lines]=block.split('\n');
  seoMap.push({url:route.trim(),keywords:lines.filter(x=>x.startsWith('- ')).map(x=>x.slice(2).trim()),status:'planned',reason:'发布状态由页面构建清单审查，不因关键词自动生成页面。'});
}
const faqSection=section(instructions,'## 60条FAQ素材','## 技术 SEO 与代码实施');
const faq=[...faqSection.matchAll(/\*\*([^\n]+)\*\*\n\n([^\n]+)/g)].map((m,i)=>({id:`faq-${String(i+1).padStart(2,'0')}`,question:m[1],answer:m[2],category:i<20?'knowledge':i<30?'prices':i<40?'tests':i<47?'clients':i<53?'scenarios':'governance'}));
const firstSection=section(instructions,'## 首批30篇原创内容','## 长期90篇拓展选题');
const launch=[...firstSection.matchAll(/^\| (\/[^|]+) \| ([^|]+) \| ([^|]+) \|$/gm)].map(m=>({title:m[2].trim(),url:m[1].trim(),value:m[3].trim(),phase:'launch',status:'planned',evidenceGate:'原创正文审查完成并通过构建/SEO验收后发布。'}));
const futureSection=section(instructions,'## 长期90篇拓展选题（共120篇含首批）','## 60条FAQ素材');
let topic='';
const future=[];
for(const line of futureSection.split('\n')) {
  if(line.startsWith('### ')) topic=line.slice(4);
  if(line.startsWith('- ')) future.push({title:line.slice(2),url:null,category:topic,phase:'future',status:'planned',evidenceGate:topic==='年度与行业'?'真实时期结束且有可复核数据后审查；不得发布未来测试。':'核对搜索意图、独立价值、来源及与现有正文差异后决定新增或合并。'});
}
if(brands.length!==20||launch.length!==30||future.length!==90||faq.length!==60||seoMap.length!==43||seoMap.flatMap(x=>x.keywords).length!==181) throw new Error('导入数量不符合规格');
const sourceManifest=[sourceName,instructionName,'SEO关键词_无编号.md','AGENTS.md'].map(name=>({name,sha256:createHash('sha256').update(readFileSync(path.join(root,name))).digest('hex')}));
save('brands',brands);save('plans',plans);save('line-evidence',evidence);save('tests',tests);save('seo-map',seoMap);save('faq',faq);save('content-plan',[...launch,...future]);save('source-manifest',sourceManifest);
console.log(JSON.stringify({brands:brands.length,plans:plans.length,lineEvidence:evidence.length,keywords:181,seoGroups:43,faq:faq.length,contentPlan:launch.length+future.length}));
