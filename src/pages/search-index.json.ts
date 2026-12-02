import {articles,brands,plans,brandById} from '../lib/site';
export const GET=()=>new Response(JSON.stringify([
 ...articles.map(a=>({path:a.path,title:a.title,description:a.description,text:a.lead+' '+a.sections.flatMap(s=>[s.title,...s.paragraphs]).join(' ')})),
 ...brands.map(b=>({path:`/brands/${b.id}/`,title:b.name+'品牌档案',description:b.positioning,text:[b.name,b.alias,b.id,b.positioning,b.lineClaim,b.clients,b.coupon].join(' ')})),
 ...plans.map(p=>({path:`/brands/${p.brandId}/`,title:brandById(p.brandId).name+' · '+p.name,description:p.trafficLabel+' · 用户已核实标价，具体线路与订阅权益另核',text:p.name+' '+p.trafficLabel+' '+brandById(p.brandId).name}))
]),{headers:{'Content-Type':'application/json; charset=utf-8'}});
