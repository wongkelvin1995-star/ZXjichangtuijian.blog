import http from 'node:http';
import path from 'node:path';
import { stat, readFile, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const preview = process.env.PUBLIC_SITE_ENV !== 'production';
const portArg = process.argv.find(a=>a.startsWith('--port='))?.slice(7) ?? (process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port')+1] : null);
const port=Number(portArg ?? process.env.PORT ?? 4321);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT必须为1–65535的整数');
const root=await realpath(dist).catch(()=>{throw new Error('缺少dist，请先执行npm run build');});
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.ico':'image/x-icon','.woff2':'font/woff2','.woff':'font/woff','.pdf':'application/pdf'};
const inside=p=>p===root||p.startsWith(root+path.sep);
async function fileFor(route){
 const candidate=path.resolve(root,`.${route}`);
 if(!inside(candidate))return null;
 const info=await stat(candidate).catch(()=>null);
 if(!info)return null;
 const target=info.isDirectory()?path.join(candidate,'index.html'):candidate;
 const resolved=await realpath(target).catch(()=>null);
 if(!resolved||!inside(resolved)||(await stat(resolved)).isDirectory())return null;
 return {path:resolved,directory:info.isDirectory()};
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
 if(preview)res.setHeader('X-Robots-Tag','noindex, follow');
 res.setHeader('Cache-Control','no-store');
 if(!['GET','HEAD'].includes(req.method??'')){res.writeHead(405,{Allow:'GET, HEAD'});res.end('Method not allowed');return;}
 let route;
 try{
  const raw=(req.url??'/').split('?')[0];
  route=decodeURIComponent(raw);
  if(!route.startsWith('/')||/[\\\0]/.test(route)||route.split('/').includes('..'))throw new Error('invalid path');
 }catch{res.writeHead(400,{'Content-Type':'text/plain; charset=utf-8'});res.end('无效请求路径');return;}
 try{
  const file=await fileFor(route);
  if(file?.directory&&!route.endsWith('/')){
   res.writeHead(301,{Location:`${encodeURI(route)}/${(req.url??'').includes('?')?'?'+(req.url??'').split('?').slice(1).join('?'):''}`});res.end();return;
  }
  const target=file??await fileFor('/404.html');
  const status=file?200:404;
  if(!target){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end(req.method==='HEAD'?undefined:'页面不存在');return;}
  const data=await readFile(target.path);
  res.setHeader('Content-Type',mime[path.extname(target.path).toLowerCase()]??'application/octet-stream');
  res.setHeader('Content-Length',data.length);
  if(!preview&&route.startsWith('/_astro/'))res.setHeader('Cache-Control','public, max-age=31536000, immutable');
  res.writeHead(status);res.end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'});res.end('预览服务读取失败');}
});
server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({url:`http://127.0.0.1:${port}`,environment:preview?'preview':'production',previewNoindex:preview})));
process.on('SIGINT',()=>server.close(()=>process.exit(0)));
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
