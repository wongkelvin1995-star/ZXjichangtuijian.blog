import path from 'node:path';
import { readFileSync, readdirSync, statSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=path.join(root,'dist'), reports=path.join(root,'reports');
const site='https://zxjichangtuijian.blog';
const production=process.env.PUBLIC_SITE_ENV==='production'||process.argv.includes('--production');
if(!existsSync(dist))throw new Error('缺少dist，请先构建，再执行HTML审计。');
mkdirSync(reports,{recursive:true});
const errors=[],warnings=[];
const fail=(page,message)=>errors.push({page,message});
const warn=(page,message)=>warnings.push({page,message});
const decode=value=>value.replace(/&(?:amp|lt|gt|quot|apos|#39|#x[0-9a-f]+|#\d+);/gi,m=>({ '&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'" }[m.toLowerCase()]??String.fromCodePoint(m.toLowerCase().startsWith('&#x')?parseInt(m.slice(3,-1),16):parseInt(m.slice(2,-1),10))));
const attrs=text=>Object.fromEntries([...text.matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)].map(m=>[m[1].toLowerCase(),decode(m[2]??m[3]??m[4]??'')]));
const tags=(html,name)=>[...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`,'gi'))].map(m=>attrs(m[1]));
const clean=html=>decode(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')).trim();
const files=[];
function walk(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())walk(file);else if(entry.isFile())files.push(file);}}
walk(dist);
const relative=file=>path.relative(dist,file).replace(/\\/g,'/');
const routeFor=file=>{const rel=relative(file);return rel==='index.html'?'/':rel.endsWith('/index.html')?'/'+rel.slice(0,-10):'/'+rel;};
const load=name=>JSON.parse(readFileSync(path.join(root,'src/data',`${name}.json`),'utf8'));
const pages=new Map(), allTitles=new Map(), allDescriptions=new Map();
for(const file of files.filter(f=>f.endsWith('.html'))){
 const route=routeFor(file),raw=readFileSync(file);
 let html='';
 try{html=new TextDecoder('utf-8',{fatal:true}).decode(raw);}catch{fail(route,'文件不是有效UTF-8');continue;}
 const h1=[...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/gi)];
 const title=[...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/gi)].map(m=>clean(m[1]));
 const metas=tags(html,'meta'),description=metas.filter(m=>m.name?.toLowerCase()==='description');
 const canonicals=tags(html,'link').filter(l=>l.rel?.split(/\s+/).includes('canonical'));
 const robots=metas.find(m=>m.name?.toLowerCase()==='robots')?.content??'';
 const noindex=/\bnoindex\b/i.test(robots);
 const is404=route==='/404.html'||route==='/404/';
 const expected=site+(is404?'/404/':route);
 const ids=[...html.matchAll(/\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map(m=>decode(m[1]??m[2]));
 const text=clean(html),main=clean(html.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i)?.[1]??'');
 const template=tags(html,'body')[0]?.['data-template']??null;
 const record={path:route,file:relative(file),title:title[0]??'',description:description[0]?.content??'',canonical:canonicals[0]?.href??'',noindex,indexable:!noindex&&!is404,status:is404?404:200,template,mainCharacters:main.length,html,ids:new Set(ids)};
 pages.set(route,record);
 if(h1.length!==1)fail(route,`H1应唯一，实际${h1.length}`);
 if(title.length!==1||!title[0])fail(route,'缺少唯一非空Title');
 if(description.length!==1||!description[0]?.content?.trim())fail(route,'缺少唯一非空Description');
 if(canonicals.length!==1||record.canonical!==expected)fail(route,`Canonical不符合自引用：期望${expected}，实际${record.canonical}`);
 if(!/<html\b[^>]*\blang=["']zh-CN["']/i.test(html))fail(route,'缺少lang=zh-CN');
 if(!metas.some(m=>m.charset?.toLowerCase()==='utf-8'))fail(route,'缺少UTF-8 meta');
 if(!metas.some(m=>m.name==='viewport'))fail(route,'缺少viewport');
 if(!/<main\b/i.test(html)||!/<header\b/i.test(html)||!/<nav\b/i.test(html)||!/<footer\b/i.test(html))fail(route,'缺少main/header/nav/footer语义结构');
 if(main.length<30)fail(route,'main原始HTML缺少可阅读正文');
 if(/[\uFFFD]|锟斤拷|Ã¤|Ã©|Â¥/.test(html))fail(route,'发现疑似乱码');
 if(/Lorem ipsum|TODO正文|待补充正文|占位文章|Coming soon/i.test(text))fail(route,'发现占位内容');
 if(/(?:ssr?|vmess|vless|trojan|hysteria2?):\/\//i.test(html))fail(route,'HTML疑似包含私人节点URI，须人工核对');
 if(!production&&!noindex)fail(route,'预览产物必须noindex');
 if(is404&&!noindex)fail(route,'404页面必须noindex');
 if(template===null)fail(route,'缺少data-template审计标识');
 const duplicateIds=ids.filter((v,i)=>ids.indexOf(v)!==i);
 if(duplicateIds.length)fail(route,`重复id：${[...new Set(duplicateIds)].join(',')}`);
 for(const img of tags(html,'img')){
  if(!('alt' in img))fail(route,`图片缺少alt：${img.src??'(unknown)'}`);
  if(!img.width||!img.height)warn(route,`图片未固定宽高：${img.src??'(unknown)'}`);
 }
 for(const [value,map,label] of [[record.title,allTitles,'Title'],[record.description,allDescriptions,'Description']]){
  if(map.has(value))fail(route,`${label}与${map.get(value)}重复`);else map.set(value,route);
 }
 for(const script of [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]){
  try{
   const data=JSON.parse(script[1]);
   if(/"@type"\s*:\s*"(?:AggregateRating|Review)"/.test(script[1]))fail(route,'发现未授权的评价/评分结构化数据');
   if(!data)fail(route,'JSON-LD为空');
  }catch{fail(route,'JSON-LD不是有效JSON');}
 }
}
function targetFor(pathname){
 let decoded;try{decoded=decodeURIComponent(pathname);}catch{return null;}
 const resolved=path.resolve(dist,`.${decoded}`);
 if(!resolved.startsWith(dist+path.sep)&&resolved!==dist)return null;
 if(existsSync(resolved)&&statSync(resolved).isFile())return resolved;
 const index=path.join(resolved,'index.html');
 return existsSync(index)&&statSync(index).isFile()?index:null;
}
let linksChecked=0,assetsChecked=0,anchorsChecked=0;
const knownPromoUrls=new Set(load('brands').map(b=>b.promoUrl));
function checkReference(source,value,kind){
 if(!value?.trim()){fail(source,`${kind}为空`);return;}
 if(/^(?:mailto|tel|data|blob):/i.test(value))return;
 if(/^(?:javascript|file):/i.test(value)){fail(source,`不安全链接协议：${value}`);return;}
 let parsed;try{parsed=new URL(value,site+source);}catch{fail(source,`无效URL：${value}`);return;}
 if(!['http:','https:'].includes(parsed.protocol)){fail(source,`未知链接协议：${value}`);return;}
 if(parsed.origin!==site)return;
 if(parsed.protocol!=='https:')fail(source,`本站链接应使用HTTPS：${value}`);
 const target=targetFor(parsed.pathname);
 if(!target){fail(source,`无效内部${kind}：${value}`);return;}
 if(kind==='链接')linksChecked++;else assetsChecked++;
 if(parsed.hash&&kind==='链接'){
  anchorsChecked++;
  let id;try{id=decodeURIComponent(parsed.hash.slice(1));}catch{fail(source,`无效锚点：${value}`);return;}
  const targetPage=pages.get(routeFor(target));
  if(!targetPage?.ids.has(id))fail(source,`目标锚点不存在：${value}`);
 }
}
for(const [route,page] of pages){
 for(const a of tags(page.html,'a'))checkReference(route,a.href,'链接');
 for(const name of ['img','script','source','video','audio','iframe'])for(const tag of tags(page.html,name))if(tag.src)checkReference(route,tag.src,'资源');
 for(const link of tags(page.html,'link'))if(/\b(?:stylesheet|icon|preload|modulepreload)\b/.test(link.rel??''))checkReference(route,link.href,'资源');
 for(const tag of [...tags(page.html,'img'),...tags(page.html,'source')])if(tag.srcset&&!tag.srcset.startsWith('data:'))for(const src of tag.srcset.split(',').map(x=>x.trim().split(/\s+/)[0]))checkReference(route,src,'资源');
 for(const a of tags(page.html,'a').filter(a=>a.href&&knownPromoUrls.has(a.href)))if(!/\bsponsored\b/.test(a.rel??''))fail(route,`推广链接缺少sponsored：${a.href}`);
}
for(const css of files.filter(f=>f.endsWith('.css'))){
 const text=readFileSync(css,'utf8');
 for(const m of text.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/g))if(!m[1].startsWith('data:')&&!m[1].startsWith('#'))checkReference('/'+relative(css),m[1],'资源');
}
const sitemapPath=path.join(dist,'sitemap.xml');
const sitemapUrls=existsSync(sitemapPath)?[...readFileSync(sitemapPath,'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>decode(m[1])):[];
if(!existsSync(sitemapPath))fail('sitemap.xml','缺少sitemap.xml');
if(new Set(sitemapUrls).size!==sitemapUrls.length)fail('sitemap.xml','重复URL');
for(const entry of sitemapUrls){
 let u;try{u=new URL(entry);}catch{fail('sitemap.xml',`无效URL：${entry}`);continue;}
 if(u.origin!==site||u.search||u.hash)fail('sitemap.xml',`站点地图含异域或参数URL：${entry}`);
 const page=pages.get(u.pathname);
 if(!page)fail('sitemap.xml',`URL没有对应200 HTML：${entry}`);
 else if(!page.indexable||page.canonical!==entry)fail('sitemap.xml',`URL为noindex、404或非canonical：${entry}`);
}
if(production){
 for(const page of pages.values())if(page.indexable&&!sitemapUrls.includes(page.canonical))fail(page.path,'可索引页未包含在sitemap');
 if(sitemapUrls.length===0)fail('sitemap.xml','生产站点地图为空');
}else if(sitemapUrls.length)fail('sitemap.xml','预览产物不应在sitemap发布noindex页面');
const robotsPath=path.join(dist,'robots.txt');
if(!existsSync(robotsPath))fail('robots.txt','缺少robots.txt');
else{
 const robots=readFileSync(robotsPath,'utf8');
 if(production&&/^Disallow:\s*\/$/im.test(robots))fail('robots.txt','生产站被全站屏蔽');
 if(!robots.includes(site+'/sitemap.xml'))warn('robots.txt','未声明正式域名Sitemap');
}
const seoMap=load('seo-map'),brands=load('brands'),faqs=load('faq'),contentPlan=load('content-plan');
const articles=[...load('articles-a'),...load('articles-b')];
const home=pages.get('/');
const modules=home?[...new Set([...home.html.matchAll(/\bdata-module=["']([^"']+)["']/g)].map(m=>decode(m[1])))]:[];
const templates=[...new Set([...pages.values()].filter(p=>p.status===200).map(p=>p.template).filter(Boolean))];
const publishedArticles=articles.filter(a=>pages.has(a.path));
const allText=[...pages.values()].map(p=>clean(p.html)).join('\n');
const visibleFaq=faqs.filter(f=>allText.includes(f.question)&&allText.includes(f.answer));
const counts={keywords:seoMap.flatMap(s=>s.keywords).length,seoGroups:seoMap.length,brands:brands.length,homeModules:modules.length,templates:templates.length,launchArticles:publishedArticles.length,contentPlan:contentPlan.length,faq:faqs.length,visibleFaq:visibleFaq.length,htmlPages:pages.size,indexablePages:[...pages.values()].filter(p=>p.indexable).length,sitemapUrls:sitemapUrls.length};
const features=load('features');counts.coreFunctions=features.length;
if(features.length!==10||new Set(features.map(f=>f.name)).size!==10)fail('features','核心功能系统应有10个不同实现');
for(const feature of features){const page=pages.get(feature.route);if(!page||!page.html.includes(feature.marker))fail('features',`未找到功能实现：${feature.name}`);}
for(const [key,value]of Object.entries({keywords:181,seoGroups:43,brands:20,homeModules:36,templates:12,launchArticles:30,contentPlan:120,faq:60,visibleFaq:60}))if(counts[key]!==value)fail('inventory',`${key}应为${value}，实际${counts[key]}`);
if(new Set(seoMap.flatMap(s=>s.keywords)).size!==181)fail('seo-map','关键词存在重复归属');
if(new Set(articles.map(a=>a.path)).size!==30)fail('content','首发文章路径重复或数量不符');
for(const article of publishedArticles){
 const page=pages.get(article.path);
 const paragraphs=article.sections.flatMap(s=>s.paragraphs??[]);
 if(paragraphs.join('').length<500)fail(article.path,'首发文章正文过短，须人工复核独立阅读价值');
 for(const paragraph of paragraphs)if(!clean(page.html).includes(paragraph))fail(article.path,'原创正文未完整存在于可抓取HTML');
}
for(const brand of brands){
 const page=pages.get(`/brands/${brand.id}/`);
 if(!page)fail('inventory',`缺少品牌档案：${brand.id}`);
 else if(!page.html.includes(brand.promoUrl.replaceAll('&','&amp;'))&&!page.html.includes(brand.promoUrl))fail(page.path,'未保留指定推广地址');
 if(!allText.includes(brand.coupon))fail('inventory',`未展示指定优惠码：${brand.id}`);
}
const timestamp=new Date().toISOString();
const seoStatus=seoMap.map(group=>{const page=pages.get(group.url);return {...group,status:page?'published':'planned',indexable:page?.indexable??false,canonical:page?.canonical??null,reason:page?'已生成独立HTML；是否可索引以环境与meta为准。':'证据或独立正文不足，保留内部规划，不生成空页面或站内死链接。'};});
const contentStatus=contentPlan.map(item=>({...item,status:item.url&&pages.has(item.url)?'published':'planned',indexable:item.url?pages.get(item.url)?.indexable??false:false}));
writeFileSync(path.join(reports,'seo-status.json'),JSON.stringify({environment:production?'production':'preview',groups:seoStatus},null,2)+'\n');
writeFileSync(path.join(reports,'content-status.json'),JSON.stringify({environment:production?'production':'preview',items:contentStatus},null,2)+'\n');
const result={testedAt:timestamp,environment:production?'production':'preview',passed:errors.length===0,counts,checks:{linksChecked,assetsChecked,anchorsChecked,utf8:'fatal decoder',htmlStatus:'filesystem artifact; HTTP browser verification is separate'},modules,templates,errors,warnings,pages:[...pages.values()].map(({html,ids,...p})=>p),limitations:['未将本地审计当作生产HTTP、Bing收录或排名验证。','外部来源及推广目的地的可达性、归属与结算适用性需另行核对。','布局、键盘和交互需要浏览器测试；本审计只检查构建HTML。']};
writeFileSync(path.join(reports,'html-audit.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({environment:result.environment,passed:result.passed,counts,linksChecked,assetsChecked,anchorsChecked,errors:errors.length,warnings:warnings.length,report:'reports/html-audit.json'}));
if(errors.length){console.error(JSON.stringify(errors.slice(0,30),null,2));process.exitCode=1;}
