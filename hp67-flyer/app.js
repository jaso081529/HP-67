const FLYER_KEY='hp67_flyer_module_v1';
const CUSTOMER_KEY='hp67_customers_v2';
let flyers=load(FLYER_KEY,[]);
let customers=load(CUSTOMER_KEY,[]);
let currentId=flyers[0]?.id||null;
const $=(id)=>document.getElementById(id);

document.addEventListener('DOMContentLoaded',()=>{
  $('fileInput').addEventListener('change',importFlyer);
  $('search').addEventListener('input',renderGrid);
  $('customerSelect').addEventListener('change',fillMessage);
  $('saveBtn').addEventListener('click',saveCurrent);
  $('shareBtn').addEventListener('click',shareCurrent);
  $('waBtn').addEventListener('click',openWhatsAppText);
  $('deleteBtn').addEventListener('click',deleteCurrent);
  fillCustomers();
  render();
});

function fillCustomers(){
  $('customerSelect').innerHTML='<option value="">Kunde auswählen</option>'+customers.map((c,i)=>`<option value="${i}">${esc(c.name||'Ohne Name')}</option>`).join('');
}

async function importFlyer(event){
  const file=event.target.files[0];if(!file)return;
  const dataUrl=await readFile(file);
  const flyer={id:id(),title:file.name.replace(/\.[^.]+$/,''),description:'',message:'',dataUrl,mime:file.type||'image/png',fileName:file.name,createdAt:new Date().toISOString()};
  flyers.unshift(flyer);currentId=flyer.id;persist();render();event.target.value='';
}

function render(){
  const current=getCurrent();
  $('title').value=current?.title||'';
  $('description').value=current?.description||'';
  $('message').value=current?.message||defaultMessage(current);
  $('previewBox').innerHTML=current?`<img alt="${esc(current.title)}" src="${current.dataUrl}">`:'<span>Kein Flyer ausgewählt</span>';
  renderGrid();
}

function renderGrid(){
  const q=$('search').value.trim().toLowerCase();
  const list=flyers.filter(f=>[f.title,f.description].join(' ').toLowerCase().includes(q));
  $('flyerGrid').innerHTML=list.map(f=>`<article class="card ${f.id===currentId?'active':''}" data-id="${f.id}">
    <div class="thumb"><img alt="${esc(f.title)}" src="${f.dataUrl}"></div>
    <strong>${esc(f.title)}</strong><span>${esc(f.description||'Keine Beschreibung')}</span>
  </article>`).join('')||'<div class="card">Noch keine Flyer hochgeladen.</div>';
  $('flyerGrid').querySelectorAll('[data-id]').forEach(card=>card.addEventListener('click',()=>{currentId=card.dataset.id;render()}));
}

function saveCurrent(){
  const f=getCurrent();if(!f)return;
  f.title=$('title').value.trim()||'Flyer';
  f.description=$('description').value.trim();
  f.message=$('message').value.trim();
  persist();render();
}

function fillMessage(){
  const f=getCurrent();if(!f)return;
  $('message').value=defaultMessage(f);
}

function defaultMessage(f){
  const c=customers[Number($('customerSelect')?.value||-1)]||{};
  return `Hallo ${c.name||''},

ich schicke dir hier einen Flyer von HooDPlaka67.

${f?.title?`Thema: ${f.title}`:''}
${f?.description||'Wenn dich etwas davon interessiert, sag mir kurz Bescheid.'}

Shop: hoodplaka67.store
LG HP67`;
}

async function shareCurrent(){
  saveCurrent();
  const f=getCurrent();if(!f)return;
  const message=$('message').value;
  const blob=await (await fetch(f.dataUrl)).blob();
  const file=new File([blob],f.fileName||`${f.title||'flyer'}.png`,{type:f.mime||blob.type||'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    await navigator.share({files:[file],title:f.title,text:message});
    return;
  }
  download(f.dataUrl,f.fileName||`${f.title||'flyer'}.png`);
  openWhatsAppText();
}

function openWhatsAppText(){
  saveCurrent();
  const c=customers[Number($('customerSelect').value)]||{};
  openSafeWhatsApp(c.phone||c.whatsapp||c.contact||'',$('message').value);
}

function deleteCurrent(){
  if(!currentId)return;
  flyers=flyers.filter(f=>f.id!==currentId);
  currentId=flyers[0]?.id||null;
  persist();render();
}

function getCurrent(){return flyers.find(f=>f.id===currentId)}
function persist(){localStorage.setItem(FLYER_KEY,JSON.stringify(flyers))}
function load(key,fallback){try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):fallback}catch{return fallback}}
function readFile(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file)})}
function download(dataUrl,name){const a=document.createElement('a');a.href=dataUrl;a.download=name;document.body.appendChild(a);a.click();a.remove()}
function normalizePhone(v){const raw=String(v||'').replace(/[^0-9+]/g,'');if(!raw)return'';if(raw.startsWith('+'))return raw.slice(1);if(raw.startsWith('00'))return raw.slice(2);if(raw.startsWith('0'))return`49${raw.slice(1)}`;return raw}
async function copyText(text){
  try{await navigator.clipboard?.writeText(text);return true}catch{}
  try{const area=document.createElement('textarea');area.value=text;area.setAttribute('readonly','');area.style.position='fixed';area.style.left='-9999px';document.body.appendChild(area);area.select();const ok=document.execCommand('copy');area.remove();return ok}catch{return false}
}
async function openSafeWhatsApp(contact,message){
  await copyText(message);
  if(navigator.onLine===false){alert('WhatsApp Text wurde kopiert. Der Browser ist offline, die App bleibt offen.');return}
  const phone=normalizePhone(contact);
  const base=phone?`https://wa.me/${phone}`:'https://wa.me/';
  const popup=window.open(`${base}?text=${encodeURIComponent(message)}`,'_blank','noopener,noreferrer');
  if(!popup)alert('WhatsApp Text wurde kopiert. Falls WhatsApp nicht aufgeht, füge ihn dort ein.');
}
function id(){return`flyer_${Date.now()}_${Math.random().toString(36).slice(2,8)}`}
function esc(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
