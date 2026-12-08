// Run once the legacy server is available. Copies only publicly accessible material.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {parseHTML} from 'linkedom';
const origin='https://bullerbyn1.bostadsratterna.se';
const existing=JSON.parse(await readFile('content/pages.json','utf8'));
const extra=JSON.parse(await readFile('content/additional.json','utf8'));
const paths=[...new Set([...existing,...extra].map(p=>p.path))].filter(p=>!['/dokument','/sok'].includes(p));
const pages=new Map(existing.map(p=>[p.path,p])), parsed=[],failures=[],assets=new Map();
const aliases={'/hem':'/','/node/9':'/om-foreningen/arsredovisningar','/node/14':'/om-foreningen/maklarinformation','/node/20':'/om-foreningen/stadgar','/node/10':'/om-foreningen/styrelsen','/node/22':'/om-foreningen/arsstammor'};
await mkdir('work/migration',{recursive:true});
async function get(url){const response=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error(`HTTP ${response.status}`);return response;}
for(const path of paths){
 try{
  const html=await (await get(origin+path)).text();const {document}=parseHTML(html);const main=document.querySelector('main');
  if(!main?.querySelector('h1'))throw new Error('Missing page content');
  const node=main.querySelector('[data-history-node-id]')?.getAttribute('data-history-node-id');if(node)aliases['/node/'+node]=path;
  parsed.push({path,main});await writeFile('work/migration/'+(path.replaceAll('/','_')||'home')+'.html',html);console.log('Read',path);
 }catch(error){failures.push({url:origin+path,error:error.message});console.log('Unavailable',path);}
}
function registerAsset(url,kind){url=new URL(url,origin).href;if(!assets.has(url)){const name=decodeURIComponent(new URL(url).pathname.split('/').pop()).replace(/[^a-zA-Z0-9._-]/g,'-');assets.set(url,{local:`/${kind}/${createHash('sha256').update(url).digest('hex').slice(0,10)}-${name}`});}return url;}
for(const {path,main} of parsed){
 const {document}=parseHTML('<div id="body">'+[...main.querySelectorAll('.field--name-body')].map(e=>e.innerHTML).join('')+'</div>');const body=document.querySelector('#body');
 for(const el of body.querySelectorAll('script,style,iframe,form,object,embed'))el.remove();
 for(const el of body.querySelectorAll('*')){
  for(const attr of [...el.attributes])if(!['href','src','alt','colspan','rowspan'].includes(attr.name))el.removeAttribute(attr.name);
  for(const attr of ['href','src'])if(el.hasAttribute(attr)){
   const url=new URL(el.getAttribute(attr),origin);if(!['https:','http:','mailto:','tel:'].includes(url.protocol)){el.removeAttribute(attr);continue;}
   let target=url.href;if(url.origin===origin){target=aliases[url.pathname]||url.pathname+url.search+url.hash;if(/^\/(system|sites\/default)\/files\//.test(url.pathname))target=registerAsset(url.href,attr==='src'?'images':'documents');}
   el.setAttribute(attr,target);
  }
 }
 const documents=[...main.querySelectorAll('a[href]')].filter(a=>/\/(system|sites\/default)\/files\//.test(a.getAttribute('href'))).map(a=>({title:a.textContent.trim(),url:registerAsset(a.getAttribute('href'),'documents'),source:new URL(a.getAttribute('href'),origin).href,type:'PDF'}));
 const images=[...main.querySelectorAll('img[src]')].map(img=>({url:registerAsset(img.getAttribute('src'),'images'),alt:img.getAttribute('alt')||''}));
 pages.set(path,{path,title:main.querySelector('h1').textContent.trim(),html:body.innerHTML,text:body.textContent.trim(),documents,images,source:origin+path});
}
// Also retry known file URLs from earlier inventory.
for(const page of [...pages.values(),...extra])for(const doc of page.documents||[])if(doc.url.startsWith(origin))registerAsset(doc.url,'documents');
for(const [url,asset] of assets){
 try{const response=await get(url),bytes=Buffer.from(await response.arrayBuffer());if(asset.local.toLowerCase().endsWith('.pdf')&&bytes.subarray(0,4).toString()!=='%PDF')throw new Error('Not a PDF');if(bytes.length>24*1024*1024)throw new Error('Exceeds static asset limit');await mkdir('public'+asset.local.slice(0,asset.local.lastIndexOf('/')),{recursive:true});await writeFile('public'+asset.local,bytes);asset.copied=true;console.log('Copied',asset.local);}catch(error){failures.push({url,error:error.message});}
}
for(const page of [...pages.values(),...extra]){
 for(const [url,asset] of assets)if(asset.copied)page.html=(page.html||'').replaceAll(url,asset.local);
 for(const doc of page.documents||[]){const asset=assets.get(doc.url);if(asset?.copied)doc.url=asset.local;}
 for(const image of page.images||[]){const asset=assets.get(image.url);if(asset?.copied)image.url=asset.local;}
}
await writeFile('content/pages.json',JSON.stringify([...pages.values()],null,2)+'\n');
await writeFile('content/additional.json',JSON.stringify(extra,null,2)+'\n');
await writeFile('work/migration/report.json',JSON.stringify({checkedAt:new Date().toISOString(),pages:parsed.length,assets:[...assets.values()].filter(a=>a.copied).length,failures},null,2));
console.log(`Read ${parsed.length} pages. ${failures.length} URLs remain unavailable. Report: work/migration/report.json`);
if(failures.length)process.exitCode=1;
