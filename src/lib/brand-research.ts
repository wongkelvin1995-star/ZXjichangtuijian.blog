import first from '../data/brand-research-a.json';
import second from '../data/brand-research-b.json';

export const brandResearch=[...first,...second];
export const researchByBrandId=(id:string)=>brandResearch.find(record=>record.brandId===id);
