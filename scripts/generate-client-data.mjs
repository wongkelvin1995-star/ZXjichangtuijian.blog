import {readFile,writeFile} from 'node:fs/promises';
const read=async name=>JSON.parse(await readFile(`src/data/${name}.json`,'utf8'));
const brands=(await read('brands')).map(({id,name,discount,coupon,clients,observedAt})=>({id,name,discount,coupon,clients,observedAt}));
const plans=(await read('plans')).map(({id,brandId,name,prices,priceFrom,priceVerification,trafficGb,trafficKind,trafficLabel,evidenceType,evidenceStatus,clientEntitlement})=>({id,brandId,name,prices,priceFrom,priceConfirmed:priceVerification.status==='user-confirmed',trafficGb,trafficKind,trafficLabel,trafficConflicting:/另有|冲突|约定|不明/.test(trafficLabel),evidenceType,evidenceStatus,clientEntitlement}));
await writeFile('src/data/client-catalog.json',JSON.stringify({brands,plans}));
console.log('Generated minimal client tool catalog.');
