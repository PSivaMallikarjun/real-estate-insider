import {readFile,writeFile,mkdir,cp,readdir} from 'node:fs/promises';
await mkdir('dist/server',{recursive:true});
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',svg:'image/svg+xml'};
const assets={};
for(const f of await readdir('public')){
 const ext=f.split('.').pop();if(types[ext])assets['/'+f]={text:await readFile('public/'+f,'utf8'),type:types[ext]};
}
await writeFile('dist/server/index.js','const ASSETS='+JSON.stringify(assets)+';\n'+await readFile('src/worker.js','utf8'));
await cp('drizzle','dist/drizzle',{recursive:true});
