import {readdir,readFile,mkdir,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
const walk=async dir=>(await Promise.all((await readdir(dir,{withFileTypes:true})).map(e=>e.isDirectory()?walk(`${dir}/${e.name}`):`${dir}/${e.name}`))).flat();
const errors=[];let syntaxFiles=0,jsonFiles=0,sourceFiles=0;
for(const f of [...await walk('scripts'),...await walk('src')]){
 const source=await readFile(f,'utf8');
 if(f.endsWith('.mjs')||f.endsWith('.ts')){const result=spawnSync(process.execPath,['--check',f],{encoding:'utf8'});syntaxFiles++;if(result.status)errors.push({file:f,error:result.stderr});}
 if(f.endsWith('.json')){jsonFiles++;try{JSON.parse(source);}catch(error){errors.push({file:f,error:error.message});}}
 if(/\.(astro|ts|css)$/.test(f)){sourceFiles++;if(/\beval\s*\(|new Function\s*\(|\.innerHTML\s*=/.test(source))errors.push({file:f,error:'禁止动态执行或未转义HTML注入'});if(/[\uFFFD]/.test(source))errors.push({file:f,error:'含Unicode替换字符'});}
}
await mkdir('reports',{recursive:true});await writeFile('reports/lint.json',JSON.stringify({passed:!errors.length,syntaxFiles,jsonFiles,sourceFiles,scope:'Node原生语法检查、JSON解析、动态执行/HTML注入与乱码规则；Astro模板类型由astro check检查。',errors},null,2));
console.log(JSON.stringify({passed:!errors.length,syntaxFiles,jsonFiles,sourceFiles,errors}));if(errors.length)process.exitCode=1;
