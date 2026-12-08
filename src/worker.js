const FOLDER = /^[a-zA-Z0-9_-]+$/;
const MAX_FILE = 10 * 1024 * 1024;
const MAX_REQUEST = MAX_FILE + 256 * 1024;
const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export const contactReady = env => Boolean(env.RESEND_API_KEY && env.CONTACT_FROM && env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY);

// Only a public Drive API key is accepted. Private files are never proxied or published.
export async function listDocuments(env, fetcher=fetch) {
 if (!env.GOOGLE_DRIVE_API_KEY || !FOLDER.test(env.DRIVE_FOLDER_ID||'')) return {configured:false,files:[]};
 const folders=[{id:env.DRIVE_FOLDER_ID,category:'Google Drive',depth:0}], visited=new Set(), files=[];
 for(let i=0;i<folders.length;i++) {
  const folder=folders[i];if(visited.has(folder.id))continue;visited.add(folder.id);
  if(visited.size>100)throw new Error('Folder limit exceeded');
  let pageToken;const seenTokens=new Set();let pageCount=0;
  do {
   if(++pageCount>100 || (pageToken&&seenTokens.has(pageToken)))throw new Error('Pagination limit exceeded');
   if(pageToken)seenTokens.add(pageToken);
   const url=new URL('https://www.googleapis.com/drive/v3/files');
   url.search=new URLSearchParams({key:env.GOOGLE_DRIVE_API_KEY,q:`'${folder.id}' in parents and trashed = false`,fields:'nextPageToken,files(id,name,mimeType,modifiedTime,webViewLink,resourceKey)',pageSize:'100',orderBy:'name',...(pageToken?{pageToken}:{})});
   const response=await fetcher(url,{signal:AbortSignal.timeout(12000)});
   if(!response.ok)throw new Error('Drive unavailable');
   const data=await response.json();
   if(!Array.isArray(data.files))throw new Error('Invalid Drive response');
   for(const file of data.files){
    if(!FOLDER.test(file.id||'') || typeof file.name!=='string')continue;
    if(file.mimeType==='application/vnd.google-apps.folder'){
     if(folder.depth>=5)throw new Error('Folder nesting limit exceeded');
     folders.push({id:file.id,category:folder.depth?`${folder.category} / ${file.name}`:file.name,depth:folder.depth+1});
    } else if(file.mimeType!=='application/vnd.google-apps.shortcut') {
     const link=new URL(`https://drive.google.com/file/d/${file.id}/view`);
     if(file.resourceKey)link.searchParams.set('resourcekey',file.resourceKey);
     let destination=link.href;
     try{const native=new URL(file.webViewLink);if(['https://drive.google.com','https://docs.google.com'].includes(native.origin))destination=native.href;}catch{}
     files.push({id:file.id,title:file.name,url:destination,category:folder.category,type:file.mimeType==='application/pdf'?'PDF':'Dokument',modifiedTime:file.modifiedTime});
     if(files.length>5000)throw new Error('File limit exceeded');
    }
   }
   pageToken=data.nextPageToken;
   if(pageToken&&typeof pageToken!=='string')throw new Error('Invalid page token');
  }while(pageToken);
 }
 return {configured:true,updatedAt:new Date().toISOString(),files:files.sort((a,b)=>a.title.localeCompare(b.title,'sv',{numeric:true}))};
}
async function boundedBody(request) {
 if(Number(request.headers.get('Content-Length'))>MAX_REQUEST)return null;
 const reader=request.body?.getReader();if(!reader)return null;
 const chunks=[];let total=0;
 while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_REQUEST){await reader.cancel();return null;}chunks.push(value);}
 return new Blob(chunks);
}
export async function sendContact(request,env,fetcher=fetch) {
 if(!contactReady(env))return json({error:'Formuläret är inte aktiverat. Mejla brfbullerbyn@gmail.com.'},503);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Otillåten begäran.'},403);
 if(!request.headers.get('Content-Type')?.startsWith('multipart/form-data'))return json({error:'Felaktigt formulärformat.'},415);
 const body=await boundedBody(request);if(!body)return json({error:'Filen är för stor. Högst 10 MB är tillåtet.'},413);
 let data;try{data=await new Response(body,{headers:{'Content-Type':request.headers.get('Content-Type')}}).formData();}catch{return json({error:'Formuläret kunde inte läsas.'},400);}
 const field=n=>typeof data.get(n)==='string'?data.get(n).trim():'';
 if(field('website'))return json({error:'Meddelandet kunde inte skickas.'},400);
 const name=field('name'),email=field('email'),message=field('message'),subject=field('subject');
 if(!name||name.length>120||/[\r\n]/.test(name)||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!message||message.length>10000||!['Fråga till styrelsen','Felanmälan','Bygga och renovera','Köpa eller sälja','Övrigt'].includes(subject))return json({error:'Kontrollera namn, e-post, ämne och meddelande.'},400);
 const file=data.get('attachment'), attachments=[];
 if(file && typeof file!=='string' && file.size){
  if(file.size>MAX_FILE)return json({error:'Bilagan får vara högst 10 MB.'},413);
  if(!/\.(pdf|docx?|jpe?g|png|gif|bmp|webp|xlsx?)$/i.test(file.name))return json({error:'Filtypen stöds inte.'},400);
  const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
  for(let offset=0;offset<bytes.length;offset+=8192)binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
  attachments.push({filename:file.name.replace(/[\x00-\x1f/\\]/g,'_').slice(0,200),content:btoa(binary)});
 }
 const token=field('cf-turnstile-response');if(!token||token.length>2048)return json({error:'Bekräfta att du inte är en robot.'},400);
 const verification=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token,...(request.headers.get('CF-Connecting-IP')?{remoteip:request.headers.get('CF-Connecting-IP')}:{})}),signal:AbortSignal.timeout(12000)});
 const result=verification.ok?await verification.json():{};
 if(!result.success||result.hostname!==new URL(request.url).hostname||result.action!=='contact')return json({error:'Verifieringen misslyckades. Försök igen.'},400);
 const response=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:env.CONTACT_FROM,to:['brfbullerbyn@gmail.com'],reply_to:email,subject:`[Brf Bullerbyn] ${subject}`,text:`Namn: ${name}\nE-post: ${email}\n\n${message}`,attachments}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)return json({error:'Meddelandet kunde inte skickas. Försök igen senare eller mejla styrelsen.'},502);
 const receipt=await response.json();if(!receipt.id)return json({error:'Ingen leveransbekräftelse togs emot. Kontakta styrelsen via e-post.'},502);
 return json({ok:true});
}
export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
  if(url.pathname==='/api/config'&&request.method==='GET')return json({contactEnabled:contactReady(env),turnstileSiteKey:contactReady(env)?env.TURNSTILE_SITE_KEY:null});
  if(url.pathname==='/api/documents'&&request.method==='GET'){
   const cache=globalThis.caches?.default;
   // One cache entry per origin; arbitrary visitor queries must not generate Drive calls.
   const key=new Request(url.origin+'/api/documents');
   const cached=cache?await cache.match(key):null;if(cached)return cached;
   try{
    const data=await listDocuments(env);
    const response=Response.json(data,{headers:{'Cache-Control':data.configured?'public, max-age=300':'no-store','X-Content-Type-Options':'nosniff'}});
    if(data.configured&&cache)ctx.waitUntil(cache.put(key,response.clone()));return response;
   }catch{return json({error:'Dokumenten från Google Drive kan inte hämtas just nu. Försök igen senare.',files:[]},502);}
  }
  if(url.pathname==='/api/contact'){
   if(request.method!=='POST')return json({error:'Metoden stöds inte.'},405);
   try{return await sendContact(request,env);}catch{return json({error:'Meddelandet kunde inte skickas. Försök igen eller mejla styrelsen.'},502);}
  }
  return json({error:'Sidan hittades inte.'},404);
 }
};
