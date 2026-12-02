import {routes} from '../lib/registry';
import {SITE,DATE} from '../lib/site';
const escape=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
export const GET=()=>new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${import.meta.env.PUBLIC_SITE_ENV==='production'?routes.filter(r=>r.path!=='/search/').map(r=>`<url><loc>${escape(SITE+r.path)}</loc><lastmod>${'modifiedAt' in r?r.modifiedAt:DATE}</lastmod></url>`).join(''):''}</urlset>`,{headers:{'Content-Type':'application/xml; charset=utf-8'}});
