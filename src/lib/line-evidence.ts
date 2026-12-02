export const isUserConfirmedLine=(status:string|undefined)=>status==='user-confirmed';
export function planLineLabel(type:string,status?:string){
  if(isUserConfirmedLine(status))return `${type}专线`;
  return type==='unknown'?'线路范围待核':`${type}历史声明`;
}
export function planLineSource(status?:string,date?:string){
  return isUserConfirmedLine(status)?`用户已核实${date?' · '+date:''}`:'线路独立验证：未取得';
}
