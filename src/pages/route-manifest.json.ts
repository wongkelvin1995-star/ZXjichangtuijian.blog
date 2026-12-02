import {routes} from '../lib/registry';
export const GET=()=>new Response(JSON.stringify(routes.map(r=>({path:r.path,title:r.title,indexable:r.path!=='/search/',isArticle:'sections' in r}))),{headers:{'Content-Type':'application/json'}});
