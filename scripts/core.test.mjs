import test from 'node:test';
import assert from 'node:assert/strict';
import { trafficBudget, couponPrice, summarize, searchScore, money } from '../src/lib/core.ts';

test('十进制流量预算按Mbps换算GB且乘倍率',()=>{
 assert.equal(trafficBudget(8,1,30,1),108);
 assert.equal(trafficBudget(8,1,30,2),216);
 assert.equal(trafficBudget(0,0,1,1),0);
 for(const args of [[-1,1,30,1],[8,25,30,1],[8,1,0,1],[8,1,367,1],[8,1,30,0],[NaN,1,30,1],[8,Infinity,30,1]]) assert.throws(()=>trafficBudget(...args));
});
test('折扣仅在明确适用时计算，星岛梦未知比例保持未知',()=>{
 assert.equal(couponPrice(99,.8,true),79.2);
 assert.equal(couponPrice(99,.8,false),null);
 assert.equal(couponPrice(96,null,true),null);
 assert.equal(couponPrice(19.99,.8,true),15.99);
 for(const args of [[-1,.8,true],[Infinity,.8,true],[99,0,true],[99,1.2,true],[99,NaN,true],[99,Infinity,true]]) assert.throws(()=>couponPrice(...args));
});
test('有效延迟独立统计，失败保留总样本分母',()=>{
 assert.deepEqual(summarize([10,null,20,30,null]),{attempts:5,failures:2,valid:3,median:20,p95:null});
 assert.deepEqual(summarize([10,20]),{attempts:2,failures:0,valid:2,median:15,p95:null});
 assert.deepEqual(summarize([null,NaN,-1,Infinity]),{attempts:4,failures:4,valid:0,median:null,p95:null});
 assert.deepEqual(summarize([]),{attempts:0,failures:0,valid:0,median:null,p95:null});
 const measured=summarize([10,null,20,30,null]);
 assert.equal(measured.failures/measured.attempts,.4);
});
test('P95采用nearest-rank，至少20有效样本',()=>{
 assert.equal(summarize(Array.from({length:19},(_,i)=>i+1)).p95,null);
 assert.equal(summarize(Array.from({length:20},(_,i)=>i+1)).p95,19);
 assert.equal(summarize([...Array.from({length:20},(_,i)=>20-i),null,null]).p95,19);
 assert.equal(summarize(Array.from({length:21},(_,i)=>i+1)).p95,20);
});
test('中文别名、全角大小写及无匹配检索',()=>{
 assert.equal(searchScore('小火箭','Shadowrocket兼容指南'),100);
 assert.equal(searchScore('灵动','lingdong 品牌资料'),100);
 assert.equal(searchScore('飞猫','flycat 套餐研究'),100);
 assert.equal(searchScore('ＩＥＰＬ','iepl线路研究'),100);
 assert.equal(searchScore('  ','套餐价格'),0);
 assert.equal(searchScore('完全不存在的服务','IEPL线路'),0);
 assert.ok(searchScore('专线套餐价格对比','专线套餐价格研究')>0);
});
test('未知金额不显示为零，货币保留必要小数',()=>{
 assert.equal(money(null),'未记录');assert.equal(money(undefined),'未记录');
 assert.equal(money(99),'¥99');assert.equal(money(79.9),'¥79.90');assert.equal(money(0),'¥0');
});
