import type {Brand,Plan} from './site';
import {researchByBrandId} from './brand-research';

const descriptions:Record<string,{title:string;benefit:string;scenario:string}>={
  lingdong:{
    title:'IEPL 的价值：跨境承载更可控',
    benefit:'IEPL 以专用以太网链路承载流量，设计上减少对共享跨境公网路径的依赖。',
    scenario:'重视办公协作、视频通话与文件传输连续性的用户可重点比较。'
  },
  twilight:{
    title:'按周期看线路，按用途选套餐',
    benefit:'IPLC 的技术价值在于专用电路承载；BGP 调度与专线出口属于不同环节，月档不能直接等同年包。',
    scenario:'轻量年包与日常月付应分别核对线路，持续使用可重点比较晚高峰连接情况。'
  },
  breezenet:{
    title:'大流量之外，也要看传输连续性',
    benefit:'IPLC 以专用电路连接两端，其价值在于让跨境承载条件更可预期；本品牌仍属宣传资料。',
    scenario:'较大月用量或按量备用，可在核对容量后观察持续下载与连接中断情况。'
  },
  flycat:{
    title:'套餐线路比节点名称更重要',
    benefit:'专线的技术价值在于提高跨境承载可控性；历史 IEPL 节点标签不能单独证明当前套餐线路。',
    scenario:'学生年包与日常月付应分别核对，视频学习和资料下载可关注连续传输表现。'
  },
  dalaoyun:{
    title:'多种套餐，逐项核对专线范围',
    benefit:'IEPL 与 IPLC 的交付方式不同，共同价值是提供更可控的跨境承载；类型名称不代表性能高低。',
    scenario:'办公常用与低频备用，应结合周期包、按量包的流量和实际承载范围选择。'
  },
  flyv:{
    title:'按地区看线路，按用途选出口',
    benefit:'IEPL 与 IPLC 的专用承载价值应落实到具体地区；BGP 直连优化属于不同的线路安排，不能合并理解为全线专线。',
    scenario:'会议协作与大文件传输可关注抖动和连接连续性，再比较常规档与定制档条件。'
  }
};

export const hasLineValue=(brandId:string)=>Object.hasOwn(descriptions,brandId);

export function lineValueForBrand(brand:Brand,records:Plan[]){
  const description=descriptions[brand.id];
  if(!description)return null;
  const research=researchByBrandId(brand.id);
  let scope=research?.lineSummary??brand.lineClaim;
  let source='品牌说明 / 第三方记录 · 非独立线路验证';
  if(brand.id==='lingdong'){
    const current=records.filter(p=>p.brandId===brand.id);
    const confirmed=current.filter(p=>p.evidenceType==='IEPL'&&p.evidenceStatus==='user-confirmed');
    const allConfirmed=brand.evidenceStatus==='user-confirmed'&&current.length>0&&confirmed.length===current.length;
    scope=allConfirmed
      ?`当前收录${current.length}款套餐均为 IEPL 专线（用户确认${brand.lineConfirmedAt?'，'+brand.lineConfirmedAt:''}）。`
      :confirmed.length>0
        ?`当前收录${current.length}款套餐，其中${confirmed.length}款已由用户确认为 IEPL；新增或变更套餐需逐项核对。`
        :'当前收录套餐的 IEPL 线路范围待核对，未继承历史全套餐确认。';
    source=confirmed.length>0?'来源：用户确认 · 非独立技术验证':'线路资料范围待核';
  }
  return {...description,scope,source,sourceUrl:research?.sourceUrl};
}
