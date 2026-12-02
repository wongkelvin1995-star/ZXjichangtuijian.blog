export const money = (value: number | null | undefined) => value == null ? '未记录' : `¥${value.toFixed(2).replace(/\.00$/, '')}`;
export function trafficBudget(mbps: number, hours: number, days: number, multiplier: number) {
  if (![mbps, hours, days, multiplier].every(Number.isFinite) || mbps < 0 || hours < 0 || hours > 24 || days < 1 || days > 366 || multiplier <= 0) throw new Error('请填写有效输入：每天0–24小时、1–366天、倍率大于0。');
  return mbps * hours * 3600 * days / 8 / 1000 * multiplier;
}
export function couponPrice(price: number, discount: number | null, applicable: boolean) {
  if (!Number.isFinite(price) || price < 0) throw new Error('请输入有效标价');
  if (!applicable || discount === null) return null;
  if (!Number.isFinite(discount) || discount <= 0 || discount > 1) throw new Error('折扣无效');
  return Math.round(price * discount * 100) / 100;
}
export function summarize(samples: (number | null)[]) {
  const valid = samples.filter((n): n is number => n !== null && Number.isFinite(n) && n >= 0).sort((a,b) => a-b);
  const n = valid.length;
  return { attempts: samples.length, failures: samples.length-n, valid: n, median: n ? n%2 ? valid[(n-1)/2] : (valid[n/2-1]+valid[n/2])/2 : null, p95: n >= 20 ? valid[Math.ceil(n*.95)-1] : null };
}
export function searchScore(query: string, text: string) {
  const normalize = (s: string) => s.normalize('NFKC').toLocaleLowerCase().replace(/小火箭/g, 'shadowrocket').replace(/灵动/g, 'lingdong').replace(/飞猫/g,'flycat').replace(/\s/g,'');
  const q=normalize(query), t=normalize(text);
  if (!q) return 0;
  if (t.includes(q)) return 100;
  const chars=[...new Set(q)];
  const hits=chars.filter(c=>t.includes(c)).length;
  return hits/chars.length >= .7 ? hits/chars.length*50 : 0;
}
