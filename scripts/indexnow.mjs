import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root=fileURLToPath(new URL('../',import.meta.url));
const reportDir=path.join(root,'reports');
const site='https://zxjichangtuijian.blog';
const submitting=process.argv.includes('--submit');
const arg=name=>process.argv.find(v=>v.startsWith(name+'='))?.slice(name.length+1)??(process.argv.includes(name)?process.argv[process.argv.indexOf(name)+1]:null);
const changesArg=arg('--changes');
const key=process.env.INDEXNOW_KEY??'';
const keyLocation=process.env.INDEXNOW_KEY_LOCATION??(key?`${site}/${key}.txt`:null);
const errors=[],notes=[];
let entries=[];
if(changesArg){
 const changesPath=path.resolve(root,changesArg);
 const parsed=JSON.parse(readFileSync(changesPath,'utf8'));
 const array=Array.isArray(parsed)?parsed:parsed.urls;
 if(!Array.isArray(array))throw new Error('变化清单必须为JSON数组或{urls:[]}');
 entries=array.map(item=>typeof item==='string'?{url:item,action:'updated'}:{url:item.url,action:item.action??'updated'});
}else notes.push('尚未提供变化清单；使用 --changes <JSON文件>，每项为URL或{url,action:added|updated|deleted}。');
const inputEntryCount=entries.length;
const unique=new Map();
for(const entry of entries){
 try{
  const u=new URL(entry.url);
  if(u.origin!==site||u.username||u.password||u.hash||u.search)throw new Error('只允许正式同域、无账号、无参数、无锚点的URL');
  if(!['added','updated','deleted'].includes(entry.action))throw new Error('action仅允许added、updated或deleted');
  if(!/^\/(?:[a-z0-9-]+\/)*$/.test(u.pathname))throw new Error('只接受已规范化的小写尾斜杠HTML路径');
  if(unique.has(u.href)&&unique.get(u.href).action!==entry.action)throw new Error('同一URL存在冲突操作');
  unique.set(u.href,{url:u.href,action:entry.action});
 }catch(e){errors.push({url:entry.url??null,error:e.message});}
}
entries=[...unique.values()].sort((a,b)=>a.url.localeCompare(b.url));
if(entries.length>10000)errors.push({error:'单次IndexNow最多10000个URL'});
if(!key)notes.push('未配置真实INDEXNOW_KEY；不生成假key，不发送网络请求。');
else if(!/^[a-zA-Z0-9-]{8,128}$/.test(key))errors.push({error:'INDEXNOW_KEY必须为8–128位字母、数字或连字符'});
if(keyLocation){try{const u=new URL(keyLocation);if(u.origin!==site||u.search||u.hash||u.username||u.password)throw new Error('keyLocation必须位于正式同域，无账号、查询参数和锚点');}catch(e){errors.push({error:e.message});}}
if(submitting){
 if(process.env.INDEXNOW_AUTHORIZED!=='yes')errors.push({error:'实际提交需要用户后续明确授权，并设置INDEXNOW_AUTHORIZED=yes；当前请求仅完成开发。'});
 if(process.env.PUBLIC_SITE_ENV!=='production')errors.push({error:'实际提交仅允许PUBLIC_SITE_ENV=production'});
 if(!key)errors.push({error:'实际提交需要真实INDEXNOW_KEY及已部署的验证文件'});
 if(!entries.length)errors.push({error:'实际提交变化清单不能为空'});
}
const report={mode:submitting?'submit':'dry-run',site,keyConfigured:!!key,changes:entries,duplicatesRemoved:Math.max(0,inputEntryCount-entries.length-errors.filter(e=>e.url).length),networkRequests:0,submitted:false,submittedAt:null,errors,notes};
async function request(url,options={}){
 report.networkRequests++;
 return fetch(url,{...options,redirect:'manual',signal:AbortSignal.timeout(15000)});
}
async function submit(){
 if(errors.length)return;
 const keyResponse=await request(keyLocation);
 if(keyResponse.status!==200)throw new Error(`已部署keyLocation状态应为200，实际${keyResponse.status}`);
 if((await keyResponse.text()).trim()!==key)throw new Error('keyLocation内容与配置key不一致');
 const deployment=[];
 for(const entry of entries){
  const response=await request(entry.url,{headers:{Accept:'text/html'}});
  if(entry.action==='deleted'){
   if(![404,410].includes(response.status))throw new Error(`删除URL应返回404或410：${entry.url}，实际${response.status}`);
   deployment.push({...entry,status:response.status,contentHash:null});
   await response.body?.cancel();
  }else{
   if(response.status!==200)throw new Error(`已更新URL应返回200且无重定向：${entry.url}，实际${response.status}`);
   if(!/text\/html/i.test(response.headers.get('content-type')??''))throw new Error(`变化清单只接受HTML页：${entry.url}`);
   const html=await response.text();
   const meta=[...html.matchAll(/<meta\b([^>]*)>/gi)].map(m=>m[1]);
   if(meta.some(m=>/\bname\s*=\s*["']robots["']/i.test(m)&&/\bcontent\s*=\s*["'][^"']*\bnoindex\b/i.test(m))||/\bnoindex\b/i.test(response.headers.get('x-robots-tag')??''))throw new Error(`页面处于noindex：${entry.url}`);
   const canonical=[...html.matchAll(/<link\b([^>]*)>/gi)].map(m=>m[1]).find(m=>/\brel\s*=\s*["']canonical["']/i.test(m))?.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
   if(canonical!==entry.url)throw new Error(`生产Canonical与提交URL不一致：${entry.url}`);
   deployment.push({...entry,status:response.status,contentHash:createHash('sha256').update(html).digest('hex')});
  }
 }
 const fingerprint=createHash('sha256').update(JSON.stringify(deployment)).digest('hex');
 const ledgerPath=path.join(reportDir,'indexnow-ledger.json');
 const ledger=existsSync(ledgerPath)?JSON.parse(readFileSync(ledgerPath,'utf8')):[];
 if(ledger.some(item=>item.fingerprint===fingerprint)){report.notes.push('同一部署内容及变化清单已成功提交，跳过重复提交。');report.duplicateSubmissionSkipped=true;return;}
 const response=await request('https://api.indexnow.org/indexnow',{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body:JSON.stringify({host:new URL(site).hostname,key,keyLocation,urlList:entries.map(e=>e.url)})});
 report.httpStatus=response.status;
 report.responseBody=(await response.text()).slice(0,1000);
 if(![200,202].includes(response.status))throw new Error(`IndexNow返回HTTP ${response.status}；未写入成功提交记录。`);
 report.submitted=true;
 report.submittedAt=new Date().toISOString();
 report.notes.push('IndexNow接收仅表示通知已接收，不代表URL已被收录。');
 ledger.push({fingerprint,submittedAt:report.submittedAt,httpStatus:response.status,urls:entries.map(e=>e.url)});
 mkdirSync(reportDir,{recursive:true});
 writeFileSync(ledgerPath,JSON.stringify(ledger,null,2)+'\n');
}
try{if(submitting)await submit();else notes.push('dry-run仅本地校验格式；部署状态、key文件和真实HTTP状态将在经授权实发前检查。');}catch(e){errors.push({error:e.message});}
mkdirSync(reportDir,{recursive:true});
writeFileSync(path.join(reportDir,'indexnow-report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(errors.length)process.exitCode=1;
