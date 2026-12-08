import {readFile,readdir,stat} from 'node:fs/promises';
import path from 'node:path';
const walk=async dir=>(await Promise.all((await readdir(dir,{withFileTypes:true})).map(x=>x.isDirectory()?walk(path.join(dir,x.name)):path.join(dir,x.name)))).flat();
const files=await walk('public'),errors=[],external=new Set();
for(const file of files.filter(x=>x.endsWith('.html'))){const html=await readFile(file,'utf8');if((html.match(/<h1[ >]/g)||[]).length!==1)errors.push(`${file}: exactly one h1 required`);if(!html.includes('lang="sv"'))errors.push(`${file}: missing language`);for(const [,url]of html.matchAll(/(?:href|src)="([^"#]+)"/g)){if(/^https?:\/\/bullerbyn1\.bostadsratterna\.se/.test(url))external.add(url);if(!url.startsWith('/')||url.startsWith('//'))continue;const local='public'+decodeURIComponent(url.split(/[?#]/)[0]);let exists=false;for(const p of [local,local+'/index.html']){try{if((await stat(p)).isFile())exists=true;}catch{}}if(!exists)errors.push(`${file}: missing ${url}`);}}
console.log(`Checked ${files.filter(x=>x.endsWith('.html')).length} HTML files. ${external.size} legacy URLs still require migration.`);
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
