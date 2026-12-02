import rawBrands from '../data/brands.json';
import rawPlans from '../data/plans.json';
import first from '../data/articles-a.json';
import second from '../data/articles-b.json';
import rawFaq from '../data/faq.json';
import rawUserEvidence from '../data/user-evidence.json';
export const SITE='https://zxjichangtuijian.blog';
export const DATE='2026-12-01';
export interface PriceVerification {status:'user-confirmed'|'needs-review';confirmedAt:string|null;confirmationId?:string;scope?:string;}
export interface Brand { id:string;name:string;alias:string;order:number;positioning:string;promoUrl:string;promoEnabled?:boolean;coupon:string;discount:number|null;discountNote:string;lineClaim:string;historicalLineClaim?:string;lineType:string;evidenceStatus:string;lineConfirmedAt?:string;regions:string[];protocols:string;clients:string;deviceNote:string;notes:string|string[];sourceUrls:string[];observedAt:string;testsNote:string;priceVerification:PriceVerification; }
export interface Plan { id:string;brandId:string;name:string;trafficLabel:string;trafficGb:number|null;trafficKind:string;prices:{monthly:number|null;quarterly:number|null;halfYear:number|null;yearly:number|null;twoYear:number|null;threeYear:number|null;oneTime:number|null};rawPriceLabels?:Record<string,string>;priceFrom?:boolean;sourceNote:string;notes:string|string[];evidenceType:string;evidenceStatus:string;lineConfirmedAt?:string;priceVerification:PriceVerification; }
export interface Article {path:string;title:string;description:string;template:string;category:string;lead:string;publishedAt:string;modifiedAt:string;sections:{id:string;title:string;paragraphs:string[];bullets?:string[]}[];related:string[];sources?:{title:string;url:string}[];}
export const brands=rawBrands as unknown as Brand[];
export const plans=rawPlans as unknown as Plan[];
export const allPricesConfirmed=plans.length>0&&plans.every(p=>p.priceVerification.status==='user-confirmed');
export const priceConfirmedAt=allPricesConfirmed?plans[0].priceVerification.confirmedAt:null;
export const articles=[...first,...second] as Article[];
export const faq=rawFaq as {question:string;answer:string}[];
export const userEvidence=rawUserEvidence.map(record=>({...record,planId:plans.find(p=>p.brandId===record.brandId&&p.name===record.planName)?.id??null}));
export const brandById=(id:string)=>brands.find(b=>b.id===id)!;
export const brandPlans=(id:string)=>plans.filter(p=>p.brandId===id);
export const yearlyMin=(id:string)=>{const prices=brandPlans(id).map(p=>p.prices.yearly).filter((x):x is number=>x!==null);return prices.length?Math.min(...prices):null;};
export const monthlyMin=(id:string)=>{const prices=brandPlans(id).map(p=>p.prices.monthly).filter((x):x is number=>x!==null);return prices.length?Math.min(...prices):null;};
export const labelType=(type:string)=>({mixed:'混合声明',unknown:'范围待核',transit:'中转声明',direct:'直连声明'}[type]||type);
export const nav=[['研究首页','/'],['IEPL专题','/iepl/'],['IPLC专题','/iplc/'],['品牌档案','/brands/'],['套餐价格','/prices/'],['性能实验室','/tests/'],['知识中心','/knowledge/']];
export const templates=['portal','line','knowledge','brand','price','compare','route','test','client','scenario','annual','governance'];
export const functions=['全站检索','套餐线路证据矩阵','全球线路观测','Titan性能实验室','Enterprise多维比较','价格与优惠计算','需求匹配助手','流量预算工具','兼容性中心','年度与风险档案'];
