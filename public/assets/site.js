'use strict';
const $=s=>document.querySelector(s);
const menu=$('.menu-toggle');
menu?.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));$('#navigation').classList.toggle('open',open);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu?.getAttribute('aria-expanded')==='true'){menu.setAttribute('aria-expanded','false');$('#navigation').classList.remove('open');menu.focus();}});
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('sv');
async function getJSON(url){const r=await fetch(url);if(!r.ok)throw new Error('Hämtningen misslyckades');return r.json();}
function documentRow(d){const a=document.createElement('a');a.className='document-row';a.href=d.url;const wrap=document.createElement('span'),title=document.createElement('strong'),meta=document.createElement('small');title.textContent=d.title;meta.textContent=[d.type,d.category].filter(Boolean).join(' · ');wrap.append(title,meta);const open=document.createElement('span');open.className='document-open';open.textContent='Öppna ↗';a.append(wrap,open);return a;}
if($('#document-list')){
 (async()=>{
 let documents;try{documents=await getJSON('/assets/documents.json');}catch{$('#document-status').textContent='Sökningen kan inte laddas just nu. Dokumenten finns i listan nedan.';return;}
 const search=$('#document-search'),category=$('#document-category');
 function render(){const q=norm(search.value),value=category.value;const filtered=documents.filter(d=>(!value||d.category===value)&&norm(d.title+' '+d.category).includes(q));$('#document-list').replaceChildren(...filtered.map(documentRow));$('#document-status').textContent=filtered.length?`${filtered.length} dokument`:'Inga dokument matchar. Prova ett annat sökord eller välj alla kategorier.';}
 search.addEventListener('input',render);category.addEventListener('change',render);
 try{const data=await getJSON('/api/documents');
 if(!data.configured){$('#drive-status').textContent='Protokollen nedan visas direkt från Google Drive. Nya dokument visas automatiskt när du öppnar sidan.';return;}
 const safe=data.files.filter(d=>{try{return ['https://drive.google.com','https://docs.google.com'].includes(new URL(d.url).origin);}catch{return false;}});
 $('#drive-frame').hidden=true;documents.push(...safe);for(const name of new Set(safe.map(d=>d.category))){if(![...category.options].some(o=>o.value===name)){const o=document.createElement('option');o.textContent=name;category.append(o);}}
 render();$('#drive-status').textContent=safe.length?`${safe.length} dokument från Google Drive visas i listan ovan. Uppdateras automatiskt, normalt inom fem minuter.`:'Dokumentmappen är ansluten. Det finns inga publicerade dokument ännu.';
 }catch{$('#drive-status').textContent='Sökningen i Google Drive är tillfälligt otillgänglig. Du kan läsa protokollen i mappvyn nedan eller öppna mappen direkt.';}
 })();
}
if($('#site-search')){
 (async()=>{const input=$('#site-search');input.value=new URLSearchParams(location.search).get('q')||'';let index;try{index=await getJSON('/assets/search.json');}catch{$('#search-status').textContent='Sökningen kunde inte laddas. Använd menyn för att hitta rätt.';return;}
 const render=()=>{const q=norm(input.value.trim());$('#search-results').replaceChildren();if(!q){$('#search-status').textContent='Sök efter till exempel stadgar, avfall eller renovering.';return;}
 const terms=q.split(/\s+/);const matches=index.filter(p=>terms.every(t=>norm(p.title+' '+p.text).includes(t))).sort((a,b)=>Number(norm(b.title).includes(q))-Number(norm(a.title).includes(q)));
 $('#search-status').textContent=matches.length?`${matches.length} sidor matchar din sökning.`:'Inga sidor matchar. Prova ett annat sökord eller kontakta styrelsen.';
 for(const p of matches){const link=document.createElement('a');link.className='search-result';link.href=p.url;const title=document.createElement('h2'),text=document.createElement('p');title.textContent=p.title;text.textContent=p.text.trim().slice(0,210)+(p.text.length>210?'…':'');link.append(title,text);$('#search-results').append(link);}};
 input.addEventListener('input',render);$('.search-form').addEventListener('submit',e=>{e.preventDefault();history.replaceState(null,'','/sok?q='+encodeURIComponent(input.value));render();});render();})();
}
if($('#contact-form')){
 const form=$('#contact-form'),status=$('#form-status'),submit=form.querySelector('button[type=submit]');let online=false,widgetId;
 const requested=new URLSearchParams(location.search).get('subject');if([...form.elements.subject.options].some(o=>o.value===requested))form.elements.subject.value=requested;
 $('#preview-message').addEventListener('click',()=>{if(!form.reportValidity())return;const preview=$('#form-preview');preview.hidden=false;preview.textContent=`Till: brfbullerbyn@gmail.com\nFrån: ${form.elements.name.value} <${form.elements.email.value}>\nÄmne: ${form.elements.subject.value}\n\n${form.elements.message.value}`;});
 (async()=>{try{const config=await getJSON('/api/config');if(!config.contactEnabled){$('#contact-mode').textContent='Fyll i formuläret för att öppna ett färdigt mejl i ditt e-postprogram. Där kan du lägga till en bilaga och skicka det till styrelsen.';return;}
 const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
 script.onload=()=>{widgetId=window.turnstile.render('#turnstile',{sitekey:config.turnstileSiteKey,action:'contact'});online=true;submit.textContent='Skicka meddelande';$('#attachment-label').hidden=false;$('#contact-mode').textContent='Meddelandet skickas till styrelsen. Alla fält utom bilagan är obligatoriska.';};
 script.onerror=()=>{$('#contact-mode').textContent='Spamkontrollen kunde inte laddas. Du kan i stället förbereda ett mejl och skicka i ditt e-postprogram.';};document.head.append(script);
 }catch{$('#contact-mode').textContent='Du kan förbereda ett mejl här och skicka det i ditt e-postprogram.';}})();
 form.addEventListener('submit',async e=>{e.preventDefault();if(!form.reportValidity())return;status.className='';status.textContent='';
 if(!online){const body=`Namn: ${form.elements.name.value}\nE-post: ${form.elements.email.value}\n\n${form.elements.message.value}`;const href='mailto:brfbullerbyn@gmail.com?subject='+encodeURIComponent(form.elements.subject.value)+'&body='+encodeURIComponent(body);location.href=href;status.textContent='Mejlet är förberett. Skicka det i ditt e-postprogram. Inget har skickats från webbplatsen.';return;}
 const data=new FormData(form),file=data.get('attachment');if(file?.size>10*1024*1024){status.className='form-error';status.textContent='Bilagan får vara högst 10 MB.';return;}
 submit.disabled=true;submit.textContent='Skickar…';try{const r=await fetch('/api/contact',{method:'POST',body:data});const result=await r.json();if(!r.ok||!result.ok)throw new Error(result.error||'Meddelandet kunde inte skickas.');form.reset();$('#form-preview').hidden=true;status.className='form-success';status.textContent='Tack! Ditt meddelande har skickats till styrelsen.';}catch(error){status.className='form-error';status.textContent=error.message||'Meddelandet kunde inte skickas. Försök igen eller mejla styrelsen.';}finally{submit.disabled=false;submit.textContent='Skicka meddelande';if(widgetId!==undefined)window.turnstile.reset(widgetId);}
 });
}
