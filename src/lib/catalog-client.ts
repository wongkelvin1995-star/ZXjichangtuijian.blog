import data from '../data/client-catalog.json';
export const brands=data.brands;
export const plans=data.plans;
export const brandById=(id:string)=>brands.find(b=>b.id===id)!;
