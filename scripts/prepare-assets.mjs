import sharp from 'sharp';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const source='C:/Users/USERR/Downloads/灵动云_实测报告_浅色版.png';
const bytes=await readFile(source);
await mkdir('public/evidence',{recursive:true});await mkdir('sources',{recursive:true});
await sharp(bytes).resize({width:2000,withoutEnlargement:true}).webp({quality:85}).toFile('public/evidence/lingdong-2026-11-10.webp');
await writeFile('sources/asset-review.json',JSON.stringify({reviewedAt:'2026-12-01',published:[{source,sha256:createHash('sha256').update(bytes).digest('hex'),output:'/evidence/lingdong-2026-11-10.webp',type:'user-supplied-derived-summary',privacyReview:'人工查看：未发现完整IP、账号、令牌、二维码；不含逐条原始样本。',limitations:'汇总图不是原始可重算数据。图中状态及场景评价不继承为本站当前结论。'}],excluded:[{source:'ipcheck.ing_.png',reason:'含完整出口IP与WebRTC地址，不进入公开产物。'},{source:'34家机场测速记录总览.png',reason:'图中所有指标待测，是空模板，不是实测记录。'},{source:'机场网速测试-20261025-2022.png',reason:'无可确认品牌及套餐映射，不用于品牌实测。'},{source:'jichangshice.com.cn_speedtest_.png',reason:'无可确认品牌、套餐和时间，不用于品牌实测。'}],uiReferences:['首页-电脑.png','首页-手机.png'],unimported:'其他图未确认本项目关联、原始样本及来源，不自动发布。'},null,2));
console.log('Approved historical summary optimized; privacy exclusions recorded.');
