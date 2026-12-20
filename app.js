{
const CATS=[
  {k:'top',n:'Camisetas y tops',r:'top'},{k:'camisa',n:'Camisas y blusas',r:'top'},{k:'punto',n:'Jerséis y sudaderas',r:'top'},
  {k:'pantalon',n:'Pantalones y vaqueros',r:'bottom'},{k:'falda',n:'Faldas y shorts',r:'bottom'},{k:'vestido',n:'Vestidos y monos',r:'dress'},
  {k:'abrigo',n:'Chaquetas y abrigos',r:'outer'},{k:'calzado',n:'Calzado',r:'shoes'},{k:'bolso',n:'Bolsos',r:'bag'},{k:'acc',n:'Accesorios',r:'acc'}];
const COLS=[['Negro','#151515',1],['Blanco','#f7f7f5',1],['Gris','#8e8e8e',1],['Beige','#d9c4a3',1],['Marrón','#7a4b2a',1],['Azul marino','#1f2d4d',1],['Vaquero','#4a6fa5',1],['Caqui','#8a8558',1],['Azul','#2f6fd6',0],['Celeste','#9cc8ef',0],['Verde','#3f8a4f',0],['Rojo','#c8202f',0],['Burdeos','#6e1426',0],['Rosa','#f19bb5',0],['Morado','#7b4aa8',0],['Amarillo','#f2c230',0],['Naranja','#ee7a2a',0],['Dorado','#c9a54a',1],['Plateado','#c0c4c8',1],['Estampado','conic-gradient(#ff4f87,#f2c230,#3f8a4f,#2f6fd6,#ff4f87)',0]];
const TEMPS=['Todo el año','Primavera-verano','Otoño-invierno'];
const OCAS=['Casual','Trabajo','Fiesta','Elegante','Deporte'];
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cat=k=>CATS.find(c=>c.k===k)||CATS[0];
const col=n=>COLS.find(c=>c[0]===n);
const dk=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>dk(new Date());
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const eur=n=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:n<10?2:0}).format(n);
const HANGER='<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3"><path d="M32 14a5 5 0 1 1 5 5c-2.6 0-5 1.5-5 4v2l23 17c2 1.5 1 4.6-1.5 4.6H10.5C8 46.6 7 43.5 9 42l23-17"/></svg>';

const S={prendas:{},outfits:{},diario:{},loaded:false,cat:'',col:'',oca:'',q:'',mes:new Date(new Date().getFullYear(),new Date().getMonth(),1),clima:'templado',ideas:[]};
let fotoUrl={};

function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2600)}
function banner(m){const b=$('banner');b.textContent=m||'';b.hidden=!m}
function fail(e){console.error(e);toast(e?.name==='QuotaExceededError'?'El dispositivo no tiene espacio: borra algo para seguir guardando':'No se pudo guardar. Inténtalo otra vez.')}

/* ---------- almacenamiento (IndexedDB, en este dispositivo) ---------- */
const STORES=['prendas','outfits','diario','fotos'];
let idb=null;
function openDB(){return new Promise((ok,ko)=>{const r=indexedDB.open('armario-inteligente',1);r.onupgradeneeded=()=>{for(const n of STORES)if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n)};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)})}
function tx(store,mode,fn){return new Promise((ok,ko)=>{const t=idb.transaction(store,mode),st=t.objectStore(store);let out;const r=fn(st);if(r)r.onsuccess=()=>out=r.result;t.oncomplete=()=>ok(out);t.onerror=()=>ko(t.error);t.onabort=()=>ko(t.error)})}
function all(store){return new Promise((ok,ko)=>{const o={},r=idb.transaction(store).objectStore(store).openCursor();r.onsuccess=()=>{const c=r.result;if(c){o[c.key]=c.value;c.continue()}else ok(o)};r.onerror=()=>ko(r.error)})}
const BORR='armario-borrados';
const borrados=()=>{try{return JSON.parse(localStorage.getItem(BORR)||'{}')}catch{return{}}};
const setBorrados=b=>{try{localStorage.setItem(BORR,JSON.stringify(b))}catch{}};
async function saveLocal(c,id,o){S[c]={...S[c],[id]:o};await tx(c,'readwrite',st=>st.put(o,id))}
async function dropLocal(c,id){const n={...S[c]};delete n[id];S[c]=n;await tx(c,'readwrite',st=>st.delete(id))}
async function put(c,id,o){o={...o,mod:Date.now()};S[c]={...S[c],[id]:o};render();try{await tx(c,'readwrite',st=>st.put(o,id));gh.programar()}catch(e){fail(e)}}
async function del(c,id){const b=borrados();b[c+'/'+id]=Date.now();setBorrados(b);const n={...S[c]};delete n[id];S[c]=n;render();try{await tx(c,'readwrite',st=>st.delete(id));gh.programar()}catch(e){fail(e)}}
async function putFoto(id,blob){await tx('fotos','readwrite',st=>st.put(blob,id));if(fotoUrl[id])URL.revokeObjectURL(fotoUrl[id]);fotoUrl[id]=URL.createObjectURL(blob)}
async function delFoto(id){if(!id)return;try{await tx('fotos','readwrite',st=>st.delete(id))}catch{}if(fotoUrl[id]){URL.revokeObjectURL(fotoUrl[id]);delete fotoUrl[id]}}
const getFoto=id=>tx('fotos','readonly',st=>st.get(id));

async function boot(){
  try{idb=await openDB()}catch(e){banner('Este navegador no permite guardar datos. Sal del modo privado o prueba con otro navegador.');S.loaded=true;render();return}
  for(const c of['prendas','outfits','diario'])S[c]=await all(c);
  const fotos=await all('fotos');for(const[k,b]of Object.entries(fotos))if(b instanceof Blob)fotoUrl[k]=URL.createObjectURL(b);
  S.loaded=true;render();gh.iniciar();
  try{if(navigator.storage?.persist&&!(await navigator.storage.persisted()))await navigator.storage.persist()}catch{}
}

/* ---------- utilidades de prendas ---------- */
const img=p=>(p?.fotoId&&fotoUrl[p.fotoId])||'';
const ph=p=>{const s=img(p);return `<div class="ph">${s?`<img src="${esc(s)}" alt="${esc(p?.nombre||(p?autoNombre(p):''))}" loading="lazy">`:HANGER}</div>`};
const dotCss=n=>{const c=col(n);return c?(c[1].startsWith('#')?`background:${c[1]}`:`background:${c[1]}`):'background:transparent'};
function usos(){const u={};for(const d of Object.values(S.diario))for(const i of(d.items||[]))u[i]=(u[i]||0)+1;return u}
const CORTO={top:'Top',camisa:'Camisa',punto:'Jersey',pantalon:'Pantalón',falda:'Falda',vestido:'Vestido',abrigo:'Abrigo',calzado:'Zapatos',bolso:'Bolso',acc:'Accesorio'};
const autoNombre=p=>`${CORTO[p.categoria]||'Prenda'} ${(p.color||'').toLowerCase()}`.trim();
const prendasList=()=>Object.entries(S.prendas).map(([id,p])=>({id,...p,nombre:p.nombre||autoNombre(p)})).sort((a,b)=>(b.creada||0)-(a.creada||0));
function collage(ids){const ps=ids.map(i=>S.prendas[i]).filter(Boolean);const v=ps.slice(0,ps.length>4?6:4);const n=v.length<=1?'n1':v.length>4?'n3':'';return `<div class="col ${n}">${v.map(p=>ph(p)).join('')}</div>`}

/* ---------- render ---------- */
function render(){
  const ps=prendasList(),n=ps.length,no=Object.keys(S.outfits).length;
  $('sub').textContent=!S.loaded?'Cargando tu armario…':`${n} ${n===1?'prenda':'prendas'} · ${no} ${no===1?'outfit':'outfits'}`;
  rArmario(ps);rOutfits();rCal();rStats(ps);rIdeas();
}
function emptyArmario(){return `<div class="empty"><svg viewBox="0 0 420 160" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M20 30h380"/>${[70,150,230,310].map((x,i)=>`<path d="M${x} 30v10a8 8 0 1 1 8 8c-4 0-8 2-8 6v4l44 30c3 2 2 6-2 6H${x-44}c-4 0-5-4-2-6l44-30" opacity="${1-i*.18}"/>`).join('')}<path d="M110 100h40l6 50h-52zM190 100h40v50h-40zM270 100l20 0 20 50h-60z" stroke-width="3" opacity=".35"/></svg><h2>Tu armario está vacío</h2><p>Haz una foto a cada prenda y la IA te ayuda a etiquetarla.</p><button class="pri" type="button" data-act="add">+ Añadir la primera prenda</button></div>`}
function rArmario(ps){
  $('fCats').innerHTML=[['','Todo'],...CATS.map(c=>[c.k,c.n])].map(([k,t])=>{const c=k?ps.filter(p=>p.categoria===k).length:ps.length;return (k&&!c)?'':`<button type="button" class="chip" data-cat="${k}" aria-pressed="${S.cat===k}">${esc(t)} ${c}</button>`}).join('');
  const v=$('vArmario');
  if(!S.loaded){v.innerHTML='<p class="note">Cargando…</p>';return}
  if(!ps.length){v.innerHTML=emptyArmario();return}
  const q=S.q.trim().toLowerCase(),u=usos();
  const f=ps.filter(p=>(!S.cat||p.categoria===S.cat)&&(!S.col||p.color===S.col)&&(!S.oca||(p.ocasiones||[]).includes(S.oca))&&(!q||[p.nombre,p.tienda,p.marca,p.materiales,p.notas,cat(p.categoria).n,p.color].join(' ').toLowerCase().includes(q)));
  v.innerHTML=f.length?`<div class="grid">${f.map(p=>`<button type="button" class="it" data-p="${esc(p.id)}">${ph(p)}<div class="tx"><b>${esc(p.nombre||'Sin nombre')}</b><small><span class="dot" style="${dotCss(p.color)}"></span>${esc(p.tienda||p.color||'')}${u[p.id]?` · ${u[p.id]}×`:''}</small></div></button>`).join('')}</div>`:'<p class="note">Ninguna prenda coincide con el filtro.</p>';
}
function outfitCard(o,{id,ideas}={}){
  return `<div class="card">${collage(o.items||[])}<div><h3>${esc(o.nombre||'Outfit')}</h3>${o.ocasion?`<span class="tag">${esc(o.ocasion)}</span>`:''}</div>${o.motivo?`<p class="why">${esc(o.motivo)}</p>`:''}<div class="row">${id?`<button type="button" class="pri" data-hoy-o="${esc(id)}">Me lo pongo hoy</button><button type="button" class="ghost" data-eo="${esc(id)}">Editar</button>`:`<button type="button" class="pri" data-hoy-i="${ideas}">Me lo pongo hoy</button><button type="button" class="ghost" data-save-i="${ideas}">Guardar outfit</button>`}</div></div>`;
}
function rOutfits(){
  const v=$('vOutfits'),os=Object.entries(S.outfits).sort((a,b)=>(b[1].creado||0)-(a[1].creado||0));
  if(!S.loaded){v.innerHTML='<p class="note">Cargando…</p>';return}
  v.innerHTML=os.length?`<div class="cards">${os.map(([id,o])=>outfitCard(o,{id})).join('')}</div>`:`<div class="empty">${HANGER.replace('<svg','<svg style="width:90px"')}<h2>Aún no tienes outfits</h2><p>Combina prendas de tu armario o pide ideas en la pestaña Ideas.</p></div>`;
}
function rIdeas(){$('vIdeas').innerHTML=S.ideas.map((o,i)=>outfitCard(o,{ideas:i})).join('')}
function rCal(){
  const m=S.mes,y=m.getFullYear(),mo=m.getMonth();
  $('cMes').textContent=MES[mo]+' '+y;
  const start=new Date(y,mo,1-((m.getDay()+6)%7)),t=today();let h=['L','M','X','J','V','S','D'].map(d=>`<div class="h">${d}</div>`).join('');
  for(let i=0;i<42;i++){const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i);if(i===35&&d.getMonth()!==mo)break;const k=dk(d),e=S.diario[k],its=(e?.items||[]).map(x=>S.prendas[x]).filter(Boolean);
    h+=`<button type="button" class="day${d.getMonth()!==mo?' out':''}${k===t?' today':''}" data-d="${k}" aria-label="${d.getDate()} de ${MES[d.getMonth()]}${its.length?', '+its.length+' prendas':''}">${d.getDate()}${its.length?`<div class="th">${its.slice(0,its.length>4?3:4).map(p=>img(p)?`<img src="${esc(img(p))}" alt="">`:'<span>•</span>').join('')}${its.length>4?`<span>+${its.length-3}</span>`:''}</div>`:''}</button>`}
  $('vCal').innerHTML=h;
}
function rStats(ps){
  const v=$('vStats');if(!S.loaded){v.innerHTML='<p class="note">Cargando…</p>';return}
  const u=usos(),dias=Object.keys(S.diario).length,valor=ps.reduce((s,p)=>s+(+p.precio||0),0);
  const top=ps.filter(p=>u[p.id]).sort((a,b)=>u[b.id]-u[a.id]).slice(0,6),mx=top.length?u[top[0].id]:1;
  const cpu=ps.filter(p=>+p.precio>0).map(p=>({...p,c:(+p.precio)/Math.max(1,u[p.id]||0),n:u[p.id]||0})).sort((a,b)=>b.c-a.c).slice(0,6);
  const nunca=ps.filter(p=>!u[p.id]);
  const grp=(f)=>{const g={};for(const p of ps){const k=f(p);if(k)g[k]=(g[k]||0)+1}return Object.entries(g).sort((a,b)=>b[1]-a[1]).slice(0,8)};
  const bars=(rows,max,fmt=x=>x)=>rows.length?`<div class="bars">${rows.map(([l,n])=>`<div class="br"><span>${esc(l)}</span><i style="width:${Math.max(4,n/max*100)}%"></i><em>${fmt(n)}</em></div>`).join('')}</div>`:'<p class="note">Sin datos todavía.</p>';
  const cats=grp(p=>cat(p.categoria).n),tiendas=grp(p=>p.tienda&&p.tienda.trim()),cols=grp(p=>p.color);
  v.innerHTML=`<div class="kpis"><div class="kpi"><b>${ps.length}</b><span>prendas</span></div><div class="kpi"><b>${Object.keys(S.outfits).length}</b><span>outfits</span></div><div class="kpi"><b>${dias}</b><span>días apuntados</span></div><div class="kpi"><b>${valor?eur(valor):'—'}</b><span>valor del armario</span></div><div class="kpi" style="border-color:var(--pink)"><b>${ps.length?Math.round(nunca.length/ps.length*100):0}%</b><span>sin ponerte nunca</span></div></div>
  <div class="two">
   <div class="panel"><h3>Lo que más te pones</h3>${top.length?`<div class="bars">${top.map(p=>`<div class="br"><span>${esc(p.nombre)}</span><i style="width:${u[p.id]/mx*100}%"></i><em>${u[p.id]}×</em></div>`).join('')}</div>`:'<p class="note">Apunta lo que te pones en el calendario para verlo aquí.</p>'}</div>
   <div class="panel"><h3>Coste por uso</h3><p class="note">Precio dividido entre las veces que te la has puesto. Cuanto más la uses, más baja.</p>${cpu.length?`<div class="lst">${cpu.map(p=>`<div class="li">${ph(p)}<div>${esc(p.nombre)}<span>${p.n} ${p.n===1?'uso':'usos'} · pagaste ${eur(+p.precio)}</span></div><b>${eur(p.c)}</b></div>`).join('')}</div>`:'<p class="note">Añade el precio a tus prendas para calcularlo.</p>'}</div>
   <div class="panel"><h3>Por categoría</h3>${bars(cats,cats[0]?.[1]||1)}</div>
   <div class="panel"><h3>Por tienda</h3>${bars(tiendas,tiendas[0]?.[1]||1)}</div>
   <div class="panel"><h3>Por color</h3>${cols.length?`<div class="bars">${cols.map(([l,n])=>`<div class="br"><span><span class="dot" style="${dotCss(l)}"></span> ${esc(l)}</span><i style="width:${n/cols[0][1]*100}%"></i><em>${n}</em></div>`).join('')}</div>`:'<p class="note">Sin datos todavía.</p>'}</div>
   <div class="panel"><h3>Sin estrenar</h3>${nunca.length?`<div class="lst">${nunca.slice(0,8).map(p=>`<div class="li">${ph(p)}<div>${esc(p.nombre)}<span>${esc(cat(p.categoria).n)}</span></div><span></span></div>`).join('')}</div>${nunca.length>8?`<p class="note">y ${nunca.length-8} más</p>`:''}`:'<p class="note">Te has puesto todo lo que tienes. ¡Bien!</p>'}</div>
   <div class="panel"><h3>Sincronizar con GitHub</h3><p class="note">Guarda prendas, fotos, outfits y calendario en tu repositorio de GitHub, para tenerlos a salvo y en todos tus dispositivos.</p><div class="backup"><button type="button" class="pri" id="bGh">${gh.cfg()?'Ajustes de GitHub':'Conectar con GitHub'}</button>${gh.cfg()?'<button type="button" class="ghost" id="bSyncNow">Sincronizar ahora</button><button type="button" class="ghost" id="bVinc">Vincular otro dispositivo</button>':''}</div><p class="note" id="syncS">${esc(gh.estado())}</p></div>
   <div class="panel"><h3>Copia de seguridad</h3><p class="note">Descarga todo tu armario en un archivo, o importa uno exportado desde la versión de Claude.</p><div class="backup"><button type="button" class="pri" id="bExp">Exportar</button><label class="filebtn">Importar copia<input type="file" id="fImp" accept=".json,application/json"></label></div><p class="note" id="expS">${esc(S.expMsg||'')}</p></div>
  </div>`;
}

/* ---------- navegación ---------- */
const TABS=['armario','outfits','ideas','calendario','estadisticas'];
function route(){const t=TABS.includes(location.hash.slice(1))?location.hash.slice(1):'armario';document.querySelectorAll('section[data-v]').forEach(s=>s.classList.toggle('on',s.dataset.v===t));document.querySelectorAll('nav a').forEach(a=>{if(a.dataset.t===t)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})}
addEventListener('hashchange',route);

/* ---------- selects ---------- */
const opts=(a,sel)=>a.map(([v,t])=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(t)}</option>`).join('');
$('fCol').innerHTML=opts([['','Todos los colores'],...COLS.map(c=>[c[0],c[0]])]);
$('fOca').innerHTML=opts([['','Todas las ocasiones'],...OCAS.map(o=>[o,o])]);
$('pCat').innerHTML=opts(CATS.map(c=>[c.k,c.n]));
$('pCol').innerHTML=opts(COLS.map(c=>[c[0],c[0]]));
$('pTem').innerHTML=opts(TEMPS.map(t=>[t,t]));
$('oOca').innerHTML=opts([['','Sin ocasión'],...OCAS.map(o=>[o,o])]);
$('iOca').innerHTML=opts(OCAS.map(o=>[o,o]));
$('pOca').innerHTML=OCAS.map(o=>`<label><input type="checkbox" value="${o}"> ${o}</label>`).join('');
$('q').addEventListener('input',e=>{S.q=e.target.value;rArmario(prendasList())});
$('fCol').addEventListener('change',e=>{S.col=e.target.value;rArmario(prendasList())});
$('fOca').addEventListener('change',e=>{S.oca=e.target.value;rArmario(prendasList())});

/* ---------- fotos ---------- */
async function resize(file,max,q){
  let src,w,h;
  try{src=await createImageBitmap(file);w=src.width;h=src.height}catch{const im=new Image();im.src=URL.createObjectURL(file);await im.decode();src=im;w=im.naturalWidth;h=im.naturalHeight}
  const s=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);
  c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  return new Promise(r=>c.toBlob(r,'image/jpeg',q));
}
const toData=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});

/* ---------- diálogo prenda ---------- */
let edP=null,newBlob=null,delArm=false;
function openP(id){
  edP=id||null;newBlob=null;delArm=false;const p=id?S.prendas[id]:{};
  $('dPt').textContent=id?'Editar prenda':'Nueva prenda';
  $('pPrev').innerHTML=ph(p).replace(/^<div class="ph">|<\/div>$/g,'');
  $('pFile').value='';$('pAIs').textContent='';proc++;fotoOrig=null;fotoMej=null;$('pVer').hidden=true;$('pFondo').hidden=true;$('pPegar').hidden=true;$('pAuto').checked=autoFondo();
  $('pNom').value=p.nombre||'';$('pCat').value=p.categoria||'top';$('pCol').value=p.color||'Negro';$('pTem').value=p.temporada||TEMPS[0];
  $('pTie').value=p.tienda||'';$('pMar').value=p.marca||'';$('pMat').value=p.materiales||'';$('pPre').value=p.precio??'';$('pNot').value=p.notas||'';
  document.querySelectorAll('#pOca input').forEach(c=>c.checked=(p.ocasiones||[]).includes(c.value));
  $('pDel').hidden=!id;$('pDel').textContent='Eliminar';
  $('tiendas').innerHTML=[...new Set(Object.values(S.prendas).map(x=>x.tienda).filter(Boolean))].map(t=>`<option value="${esc(t)}">`).join('');
  $('dP').showModal();
  if(id&&p.fotoId){const yo=proc;getFoto(p.fotoId).then(b=>{if(b&&yo===proc&&!fotoOrig){fotoOrig=b;$('pFondo').hidden=false}}).catch(()=>{})}
}
/* ---------- foto: quitar fondo y dejarla como de catálogo ---------- */
let fotoOrig=null,fotoMej=null,usarMej=true,proc=0;
const autoFondo=()=>{try{return localStorage.getItem('armario-auto-fondo')!=='0'}catch{return true}};
function verFoto(){
  const b=usarMej&&fotoMej?fotoMej:fotoOrig;newBlob=b;
  if(b)$('pPrev').innerHTML=`<img src="${URL.createObjectURL(b)}" alt="Vista previa">`;
  $('pVer').hidden=!fotoMej;$('pVer').textContent=usarMej?'Ver original':'Ver mejorada';
}
let bgMod=null;
async function quitarFondo(blob,onp){
  if(!bgMod)bgMod=await import('./vendor/bg-removal.mjs');
  return bgMod.removeBackground(blob,{publicPath:new URL('vendor/bg/',location.href).href,model:'small',proxyToWorker:false,output:{format:'image/png'},progress:(k,c,t)=>onp&&onp(k,c,t)});
}
/* Recorta la prenda, la centra en un fondo limpio con una sombra suave y retoca la luz */
async function componer(png){
  const bmp=await createImageBitmap(png),w=bmp.width,h=bmp.height;
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(bmp,0,0);
  const a=x.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y+=2)for(let i=0;i<w;i+=2){if(a[(y*w+i)*4+3]>40){if(i<x0)x0=i;if(i>x1)x1=i;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1<0||(x1-x0)*(y1-y0)<w*h*.02)return null;
  const bw=x1-x0+1,bh=y1-y0+1,W=900,H=1200,esc=Math.min(W*.82/bw,H*.82/bh),dw=bw*esc,dh=bh*esc;
  const o=document.createElement('canvas');o.width=W;o.height=H;const g=o.getContext('2d');
  const grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#f7f5f3');grad.addColorStop(1,'#ecE8e4');g.fillStyle=grad;g.fillRect(0,0,W,H);
  const dx=(W-dw)/2,dy=(H-dh)/2;
  g.save();g.shadowColor='rgba(40,20,30,.22)';g.shadowBlur=36;g.shadowOffsetY=18;g.filter='brightness(1.04) contrast(1.06) saturate(1.06)';
  g.drawImage(c,x0,y0,bw,bh,dx,dy,dw,dh);g.restore();
  return new Promise(r=>o.toBlob(r,'image/jpeg',.9));
}
async function mejorar(){
  if(!fotoOrig)return;const yo=++proc,st=$('pAIs'),bt=$('pFondo');bt.disabled=true;
  st.innerHTML='<span class="spin"></span>Quitando el fondo…';
  try{
    const png=await quitarFondo(fotoOrig,(k,c,t)=>{if(yo!==proc)return;if(k.startsWith('fetch')&&t)st.innerHTML=`<span class="spin"></span>Preparando el quitafondos (solo la primera vez): ${Math.round(c/t*100)}%`;else if(k.startsWith('compute'))st.innerHTML='<span class="spin"></span>Quitando el fondo…'});
    if(yo!==proc)return;
    const out=await componer(png);
    if(!out){st.textContent='No he encontrado bien la prenda. Prueba con una foto sobre un fondo liso.';bt.disabled=false;return}
    fotoMej=out;usarMej=true;verFoto();try{const c=await colorDominante(out);if(c)$('pCol').value=c}catch{}st.textContent='Fondo quitado. Puedes comparar con la original.';
  }catch(e){console.error(e);if(yo===proc)st.textContent='No se pudo quitar el fondo en este dispositivo. Se guardará la foto original.'}
  bt.disabled=false;
}
async function nuevaFoto(f){
  try{fotoOrig=await resize(f,1000,.9)}catch{toast('No se pudo leer esa imagen');return}
  fotoMej=null;usarMej=true;verFoto();$('pFondo').hidden=false;
  try{const c=await colorDominante(fotoOrig);if(c)$('pCol').value=c}catch{}
  if(autoFondo())mejorar();else $('pAIs').textContent='';
}
$('pFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)nuevaFoto(f)});
$('pFondo').addEventListener('click',mejorar);
$('pVer').addEventListener('click',()=>{usarMej=!usarMej;verFoto()});
$('pAuto').addEventListener('change',e=>{try{localStorage.setItem('armario-auto-fondo',e.target.checked?'1':'0')}catch{}});
/* Buscar una foto mejor en Google y pegarla */
$('pBuscar').addEventListener('click',()=>{
  const q=[$('pMar').value,$('pTie').value,$('pNom').value||autoNombre({categoria:$('pCat').value,color:$('pCol').value})].filter(Boolean).join(' ');
  window.open('https://www.google.com/search?tbm=isch&q='+encodeURIComponent(q),'_blank','noopener');
  $('pAIs').textContent='Cuando encuentres una foto que te guste, mantenla pulsada (o clic derecho) y elige "Copiar imagen". Vuelve aquí y pulsa "Pegar imagen".';
  $('pPegar').hidden=false;
});
async function pegarDe(items){for(const it of items){const t=(it.types||[]).find(x=>x.startsWith('image/'));if(t){return it.getType?await it.getType(t):null}}return null}
$('pPegar').addEventListener('click',async()=>{
  try{const items=await navigator.clipboard.read();const b=await pegarDe(items);if(b){nuevaFoto(b);return}$('pAIs').textContent='No hay ninguna imagen copiada. Copia la foto primero.'}
  catch{$('pAIs').textContent='Tu navegador no me deja leer lo copiado. Guarda la foto en tu galería y elígela con el botón de Foto.'}
});
$('dP').addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])].find(x=>x.type.startsWith('image/'));if(f){e.preventDefault();nuevaFoto(f)}});
/* Color dominante: mira el centro de la foto, descarta el color del fondo (bordes) y busca el más parecido de la paleta */
async function colorDominante(blob){
  const small=await resize(blob,80,.9),bmp=await createImageBitmap(small),c=document.createElement('canvas');
  c.width=bmp.width;c.height=bmp.height;const x=c.getContext('2d');x.drawImage(bmp,0,0);
  const {data,width:w,height:h}=x.getImageData(0,0,c.width,c.height);
  const pal=COLS.filter(k=>k[1].startsWith('#')&&!['Dorado','Plateado'].includes(k[0])).map(k=>[k[0],parseInt(k[1].slice(1,3),16),parseInt(k[1].slice(3,5),16),parseInt(k[1].slice(5,7),16)]);
  const near=(r,g,b)=>{let best=null,bd=1e9;for(const p of pal){const rm=(r+p[1])/2,dr=r-p[1],dg=g-p[2],db=b-p[3],d=(2+rm/256)*dr*dr+4*dg*dg+(2+(255-rm)/256)*db*db;if(d<bd){bd=d;best=p[0]}}return best};
  const cnt=(x0,y0,x1,y1)=>{const m={};for(let y=y0;y<y1;y++)for(let xx=x0;xx<x1;xx++){const i=(y*w+xx)*4;const n=near(data[i],data[i+1],data[i+2]);m[n]=(m[n]||0)+1}return Object.entries(m).sort((a,b)=>b[1]-a[1])};
  const bw=Math.max(1,Math.round(w*.08)),bh=Math.max(1,Math.round(h*.08));
  const borde={};for(const [n,v] of [...cnt(0,0,w,bh),...cnt(0,h-bh,w,h),...cnt(0,0,bw,h),...cnt(w-bw,0,w,h)])borde[n]=(borde[n]||0)+v;
  const fondo=Object.entries(borde).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const centro=cnt(Math.round(w*.25),Math.round(h*.25),Math.round(w*.75),Math.round(h*.75)),tot=centro.reduce((s,v)=>s+v[1],0);
  const sin=centro.filter(([n])=>n!==fondo);
  if(sin.length&&sin[0][1]>tot*.12)return sin[0][0];
  return centro[0]?.[0]||null;
}
$('pSave').addEventListener('click',async()=>{
  const nom=$('pNom').value.trim();
  const old=edP?S.prendas[edP]:{},id=edP||uid();
  const o={...old,nombre:nom,categoria:$('pCat').value,color:$('pCol').value,temporada:$('pTem').value,tienda:$('pTie').value.trim(),marca:$('pMar').value.trim(),materiales:$('pMat').value.trim(),precio:$('pPre').value===''?null:+$('pPre').value,notas:$('pNot').value.trim(),ocasiones:[...document.querySelectorAll('#pOca input:checked')].map(c=>c.value),creada:old.creada||Date.now()};
  const btn=$('pSave');btn.disabled=true;btn.innerHTML='<span class="spin"></span>Guardando';
  try{
    if(newBlob){const fid=uid();await putFoto(fid,newBlob);if(old.fotoId){await delFoto(old.fotoId);gh.olvidarFoto(old.fotoId)}o.fotoId=fid}
    await put('prendas',id,o);$('dP').close();toast(edP?'Prenda actualizada':'Prenda añadida');
  }catch(e){fail(e)}
  btn.disabled=false;btn.textContent='Guardar';
});
$('pDel').addEventListener('click',async()=>{
  if(!delArm){delArm=true;$('pDel').textContent='¿Seguro? Toca otra vez';return}
  const p=S.prendas[edP];$('dP').close();
  for(const[oid,o]of Object.entries(S.outfits))if((o.items||[]).includes(edP))await put('outfits',oid,{...o,items:o.items.filter(x=>x!==edP)});
  await del('prendas',edP);if(p?.fotoId){await delFoto(p.fotoId);gh.olvidarFoto(p.fotoId)}
  toast('Prenda eliminada');
});

/* ---------- selector de prendas ---------- */
function picker(el,sel,cnt){
  const ps=prendasList();
  el.innerHTML=ps.length?ps.map(p=>`<button type="button" class="pick" data-id="${esc(p.id)}" aria-pressed="${sel.has(p.id)}">${ph(p)}<span>${esc(p.nombre)}</span></button>`).join(''):'<p class="note">Primero añade prendas a tu armario.</p>';
  const upd=()=>cnt.textContent=sel.size?`(${sel.size})`:'';upd();
  el.onclick=e=>{const b=e.target.closest('.pick');if(!b)return;const id=b.dataset.id;sel.has(id)?sel.delete(id):sel.add(id);b.setAttribute('aria-pressed',sel.has(id));upd()};
}

/* ---------- diálogo outfit ---------- */
let edO=null,selO=new Set(),delO=false;
function openO(id,pre){
  edO=id||null;delO=false;const o=id?S.outfits[id]:(pre||{});selO=new Set((o.items||[]).filter(i=>S.prendas[i]));
  $('dOt').textContent=id?'Editar outfit':'Nuevo outfit';$('oNom').value=o.nombre||'';$('oOca').value=o.ocasion||'';
  $('oDel').hidden=!id;$('oDel').textContent='Eliminar';picker($('oPick'),selO,$('oN'));$('dO').showModal();
}
$('oSave').addEventListener('click',async()=>{
  if(selO.size<2){toast('Elige al menos dos prendas');return}
  const old=edO?S.outfits[edO]:{},id=edO||uid();
  await put('outfits',id,{...old,nombre:$('oNom').value.trim()||'Outfit',ocasion:$('oOca').value,items:[...selO],creado:old.creado||Date.now()});
  $('dO').close();toast('Outfit guardado');
});
$('oDel').addEventListener('click',async()=>{if(!delO){delO=true;$('oDel').textContent='¿Seguro? Toca otra vez';return}$('dO').close();await del('outfits',edO);toast('Outfit eliminado')});
$('bNewOut').addEventListener('click',()=>openO());

/* ---------- diálogo día ---------- */
let edD=null,selD=new Set(),delD=false;
function openD(k){
  edD=k;delD=false;const e=S.diario[k]||{};selD=new Set((e.items||[]).filter(i=>S.prendas[i]));
  const [y,m,d]=k.split('-').map(Number);$('dDt').textContent=`${d} de ${MES[m-1]}`;
  $('dOut').innerHTML=opts([['','—'],...Object.entries(S.outfits).map(([id,o])=>[id,o.nombre||'Outfit'])],e.outfitId||'');
  $('dNota').value=e.nota||'';$('dDel').hidden=!S.diario[k];$('dDel').textContent='Borrar el día';
  picker($('dPick'),selD,$('dN'));$('dD').showModal();
}
$('dOut').addEventListener('change',e=>{const o=S.outfits[e.target.value];if(o){selD=new Set((o.items||[]).filter(i=>S.prendas[i]));picker($('dPick'),selD,$('dN'))}});
$('dSave').addEventListener('click',async()=>{
  if(!selD.size){toast('Elige un outfit o alguna prenda');return}
  await put('diario',edD,{fecha:edD,outfitId:$('dOut').value||null,items:[...selD],nota:$('dNota').value.trim(),ts:Date.now()});
  $('dD').close();toast('Apuntado en el calendario');
});
$('dDel').addEventListener('click',async()=>{if(!delD){delD=true;$('dDel').textContent='¿Seguro? Toca otra vez';return}$('dD').close();await del('diario',edD)});
async function wearToday(items,outfitId){
  const ok=items.filter(i=>S.prendas[i]);if(!ok.length)return;
  await put('diario',today(),{fecha:today(),outfitId:outfitId||null,items:ok,nota:S.diario[today()]?.nota||'',ts:Date.now()});
  toast('Apuntado en el calendario de hoy');
}

/* ---------- sugerencias ---------- */
const NEUTRO=n=>!!col(n)?.[2];
function okClima(p,cl){if(cl==='frio')return p.temporada!=='Primavera-verano';if(cl==='calor')return p.temporada!=='Otoño-invierno';return true}
function sugerir(oca,cl,n=3){
  const u=usos(),ps=prendasList().filter(p=>okClima(p,cl)&&(!(p.ocasiones||[]).length||p.ocasiones.includes(oca)));
  const by=r=>ps.filter(p=>cat(p.categoria).r===r);
  const pick=a=>{if(!a.length)return null;const w=a.map(p=>1/(1+(u[p.id]||0)));let s=Math.random()*w.reduce((x,y)=>x+y,0);for(let i=0;i<a.length;i++){s-=w[i];if(s<=0)return a[i]}return a[a.length-1]};
  const tops=by('top'),bots=by('bottom'),dres=by('dress'),outs=by('outer'),shoes=by('shoes'),bags=by('bag'),accs=by('acc');
  const res=[],seen=new Set();
  for(let t=0;t<120&&res.length<n;t++){
    let it=[];
    if(dres.length&&(!tops.length||!bots.length||Math.random()<.35))it.push(pick(dres));
    else if(tops.length&&bots.length){it.push(pick(tops),pick(bots))}else break;
    if(cl==='frio'&&outs.length)it.push(pick(outs));else if(cl==='templado'&&outs.length&&Math.random()<.4)it.push(pick(outs));
    if(shoes.length)it.push(pick(shoes));
    if(bags.length&&Math.random()<.6)it.push(pick(bags));
    if(accs.length&&Math.random()<.4)it.push(pick(accs));
    it=it.filter(Boolean);
    const vivos=new Set(it.map(p=>p.color).filter(c=>!NEUTRO(c)));if(vivos.size>1)continue;
    const key=it.map(p=>p.id).sort().join();if(seen.has(key))continue;seen.add(key);
    res.push({nombre:`${oca} · ${{frio:'frío',templado:'templado',calor:'calor'}[cl]}`,ocasion:oca,items:it.map(p=>p.id),motivo:vivos.size?`Un toque de ${[...vivos][0].toLowerCase()} con básicos neutros.`:'Todo en tonos neutros: combina seguro.'});
  }
  return res;
}
$('iClima').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.clima=b.dataset.c;$('iClima').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))});
$('bSug').addEventListener('click',()=>{
  if(!Object.keys(S.prendas).length){toast('Primero añade prendas a tu armario');return}
  S.ideas=sugerir($('iOca').value,S.clima);rIdeas();
  if(!S.ideas.length)$('vIdeas').innerHTML='<p class="note">No encuentro combinaciones para esa ocasión y tiempo. Necesitas al menos una parte de arriba y una de abajo (o un vestido) que encajen. Prueba a marcar más ocasiones en tus prendas.</p>';
});
/* ---------- base64 ---------- */
const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)};
const unb64=t=>Uint8Array.from(atob(t.replace(/\s/g,'')),c=>c.charCodeAt(0));
const textB64=t=>b64(new TextEncoder().encode(t));
const b64Text=t=>new TextDecoder().decode(unb64(t));
const blobB64=async b=>b64(new Uint8Array(await b.arrayBuffer()));
const dataUrlBlob=d=>{const [h,t]=d.split(',');return new Blob([unb64(t)],{type:(h.match(/data:([^;]+)/)||[])[1]||'image/jpeg'})};

/* ---------- copia de seguridad ---------- */
async function exportar(){
  const st={set textContent(t){S.expMsg=t;const e=$('expS');if(e)e.textContent=t}},b=$('bExp');b.disabled=true;
  try{
    const prendas={},ids=Object.keys(S.prendas);let i=0;
    for(const id of ids){
      st.textContent=`Preparando fotos ${++i} de ${ids.length}…`;
      const p={...S.prendas[id]};
      if(p.fotoId){try{const bl=await getFoto(p.fotoId);if(bl)p.fotoData=await toData(bl)}catch{}}
      delete p.fotoId;prendas[id]=p;
    }
    const data=JSON.stringify({app:'armario-inteligente',version:1,exportado:new Date().toISOString(),prendas,outfits:S.outfits,diario:S.diario});
    const name=`armario-${today()}.json`,file=new File([data],name,{type:'application/json'});
    if(/iPhone|iPad|Android/i.test(navigator.userAgent)&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:name});st.textContent='Copia lista.'}
    else{const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);st.textContent=`Descargada: ${name} (${ids.length} prendas).`}
  }catch(e){st.textContent=e?.name==='AbortError'?'Cancelado.':'No se pudo exportar. Inténtalo otra vez.'}
  $('bExp')&&($('bExp').disabled=false);
}
async function importar(file){
  const st={set textContent(t){S.expMsg=t;const e=$('expS');if(e)e.textContent=t}};
  try{
    st.textContent='Leyendo la copia…';
    const d=JSON.parse(await file.text());
    if(d?.app!=='armario-inteligente'||typeof d.prendas!=='object')throw new Error('formato');
    const ids=Object.keys(d.prendas||{});let i=0;
    for(const id of ids){
      st.textContent=`Importando prendas ${++i} de ${ids.length}…`;
      const p={...d.prendas[id]};
      if(typeof p.fotoData==='string'&&p.fotoData.startsWith('data:image/')){const fid=uid();await putFoto(fid,dataUrlBlob(p.fotoData));if(S.prendas[id]?.fotoId){await delFoto(S.prendas[id].fotoId);gh.olvidarFoto(S.prendas[id].fotoId)}p.fotoId=fid}
      else if(S.prendas[id]?.fotoId)p.fotoId=S.prendas[id].fotoId;
      delete p.fotoData;delete p.foto;p.mod=Date.now();await saveLocal('prendas',id,p);
    }
    for(const c of['outfits','diario'])for(const[id,o]of Object.entries(d[c]||{}))if(o&&typeof o==='object')await saveLocal(c,id,{...o,mod:Date.now()});
    render();gh.programar();
    st.textContent=`Importadas ${ids.length} prendas, ${Object.keys(d.outfits||{}).length} outfits y ${Object.keys(d.diario||{}).length} días.`;
  }catch(e){console.error(e);st.textContent='Ese archivo no es una copia del armario.'}
}

/* ---------- sincronización con GitHub ---------- */
const gh=(()=>{
  const K='armario-github',KS='armario-github-subidas',KB='armario-github-porborrar',KH='armario-github-ultimo';
  const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch{return d}};
  const set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
  let timer=null,busy=false,again=false,estado='';
  const cfg=()=>get(K,null);
  function pinta(t,err){estado=t;const e=$('syncS');if(e)e.textContent=t;$('sync').textContent=cfg()?t:'';if(err)toast(t)}
  async function api(path,o={}){
    const c=cfg();
    const r=await fetch(`https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}${path?'/'+path:''}`,{method:o.method||'GET',cache:'no-store',headers:{Authorization:'Bearer '+c.token,Accept:o.raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(o.body?{'Content-Type':'application/json'}:{})},body:o.body?JSON.stringify(o.body):undefined});
    if(r.status===401||r.status===403)throw {gh:'auth',status:r.status};
    return r;
  }
  const ruta=p=>`contents/${p.split('/').map(encodeURIComponent).join('/')}`;
  const dir=()=>(cfg().carpeta||'armario-inteligente').replace(/^\/+|\/+$/g,'');
  // Solo se indica la rama si no es la principal del repositorio: así funciona también con un repositorio vacío
  const rama=()=>{const c=cfg();return c.branch&&c.branch!==c.principal?c.branch:null};
  const br=()=>rama()?{branch:rama()}:{};
  const refq=()=>rama()?'?ref='+encodeURIComponent(rama()):'';
  async function leer(){
    const r=await api(ruta(dir()+'/armario.json')+refq());
    if(r.status===404)return {sha:null,datos:null};
    if(!r.ok)throw {gh:'http',status:r.status};
    const j=await r.json();
    const txt=j.content?b64Text(j.content):await (await api(ruta(dir()+'/armario.json')+refq(),{raw:true})).text();
    return {sha:j.sha,datos:JSON.parse(txt)};
  }
  async function mezclar(rem){
    if(!rem)return;
    const lb=borrados(),rb=rem.borrados||{};
    for(const[k,t]of Object.entries(rb))if(!(lb[k]>=t))lb[k]=t;
    setBorrados(lb);
    for(const c of['prendas','outfits','diario']){
      for(const[id,r]of Object.entries(rem[c]||{})){
        if(!r||typeof r!=='object')continue;
        const t=lb[c+'/'+id],l=S[c][id];
        if(t&&t>=(r.mod||0))continue;
        if(!l||(r.mod||0)>(l.mod||0)){if(c==='prendas'&&l?.fotoId&&l.fotoId!==r.fotoId){await delFoto(l.fotoId)}await saveLocal(c,id,r)}
      }
      for(const[id,l]of Object.entries(S[c])){const t=lb[c+'/'+id];if(t&&t>=(l.mod||0)){if(c==='prendas'&&l.fotoId)await delFoto(l.fotoId);await dropLocal(c,id)}}
    }
    const sub=new Set(get(KS,[]));
    for(const r of Object.values(rem.prendas||{}))if(r?.fotoId)sub.add(r.fotoId);
    set(KS,[...sub]);
  }
  async function bajarFotos(){
    const faltan=Object.values(S.prendas).map(p=>p.fotoId).filter(f=>f&&!fotoUrl[f]);
    let i=0;
    for(const f of faltan){
      pinta(`Descargando fotos ${++i} de ${faltan.length}…`);
      try{const r=await api(ruta(`${dir()}/fotos/${f}.jpg`)+refq(),{raw:true});if(r.ok)await putFoto(f,await r.blob())}catch(e){if(e?.gh==='auth')throw e}
    }
    if(faltan.length)render();
  }
  async function subir(sha){
    const sub=new Set(get(KS,[]));
    const pend=Object.values(S.prendas).map(p=>p.fotoId).filter(f=>f&&!sub.has(f)&&fotoUrl[f]);
    let i=0;
    for(const f of pend){
      pinta(`Subiendo fotos ${++i} de ${pend.length}…`);
      const bl=await getFoto(f);if(!bl)continue;
      const r=await api(ruta(`${dir()}/fotos/${f}.jpg`),{method:'PUT',body:{message:'Foto de prenda',content:await blobB64(bl),...br()}});
      if(r.ok||r.status===422){sub.add(f);set(KS,[...sub])}else throw {gh:'http',status:r.status};
    }
    for(const f of get(KB,[])){
      try{
        const m=await api(ruta(`${dir()}/fotos/${f}.jpg`)+refq());
        if(m.ok){const j=await m.json();await api(ruta(`${dir()}/fotos/${f}.jpg`),{method:'DELETE',body:{message:'Borrar foto',sha:j.sha,...br()}})}
        set(KB,get(KB,[]).filter(x=>x!==f));
      }catch(e){if(e?.gh==='auth')throw e}
    }
    const cuerpo={app:'armario-inteligente',version:1,prendas:S.prendas,outfits:S.outfits,diario:S.diario,borrados:borrados()};
    const txt=JSON.stringify(cuerpo,null,1);
    if(sha&&get(KH,'')===txt)return 'igual';
    const r=await api(ruta(dir()+'/armario.json'),{method:'PUT',body:{message:'Actualizar armario',content:textB64(txt),...br(),...(sha?{sha}:{})}});
    if(r.status===409||r.status===422)return 'conflicto';
    if(!r.ok)throw {gh:'http',status:r.status};
    set(KH,txt);return 'ok';
  }
  async function sincronizar(manual){
    if(!cfg()){if(manual)abrir();return}
    if(!navigator.onLine){pinta('Sin conexión: se sincronizará al volver');return}
    if(busy){again=true;return}
    busy=true;pinta('Sincronizando…');
    try{
      for(let n=0;n<3;n++){
        const {sha,datos}=await leer();
        await mezclar(datos);render();
        await bajarFotos();
        const res=await subir(sha);
        if(res!=='conflicto')break;
      }
      const h=new Date();pinta(`Sincronizado con GitHub a las ${String(h.getHours()).padStart(2,'0')}:${String(h.getMinutes()).padStart(2,'0')}`);
    }catch(e){
      console.error(e);
      if(e?.gh==='auth')pinta('GitHub no acepta el token: revisa que sea válido y tenga permiso de escritura en el repositorio.',manual);
      else if(e?.status===404)pinta('No encuentro el repositorio o la rama. Revisa los datos de GitHub.',manual);
      else if(e?.gh)pinta(`GitHub respondió con un error (${e.status}). Se reintentará más tarde.`,manual);
      else pinta('No se pudo conectar con GitHub. Se reintentará más tarde.',manual);
    }
    busy=false;render();
    if(again){again=false;programar()}
  }
  function programar(){if(!cfg())return;clearTimeout(timer);pinta('Cambios pendientes de subir…');timer=setTimeout(()=>sincronizar(),3000)}
  function olvidarFoto(f){if(!cfg())return;const sub=get(KS,[]);if(sub.includes(f)){set(KS,sub.filter(x=>x!==f));set(KB,[...new Set([...get(KB,[]),f])])}}
  function abrir(){
    const c=cfg()||{};$('gOwner').value=c.owner||'';$('gRepo').value=c.repo||'';$('gBranch').value=c.branch||'main';$('gDir').value=c.carpeta||'armario-inteligente';$('gToken').value=c.token||'';
    $('gOff').hidden=!cfg();$('gMsg').textContent=estado;$('gScanBox').hidden=!!cfg();$('dG').showModal();
  }
  async function guardar(){
    const c={owner:$('gOwner').value.trim(),repo:$('gRepo').value.trim(),branch:$('gBranch').value.trim()||'main',carpeta:$('gDir').value.trim().replace(/^\/+|\/+$/g,'')||'armario-inteligente',token:$('gToken').value.trim()};
    if(!c.owner||!c.repo||!c.token){$('gMsg').textContent='Rellena usuario, repositorio y token.';return}
    const prev=cfg();
    if(prev&&(prev.owner!==c.owner||prev.repo!==c.repo||prev.branch!==c.branch||prev.carpeta!==c.carpeta)){set(KS,[]);set(KB,[]);set(KH,'')}
    set(K,c);$('gMsg').textContent='Comprobando…';
    try{const r=await api('');if(!r.ok){$('gMsg').textContent=r.status===404?'No encuentro ese repositorio con este token.':`GitHub respondió ${r.status}.`;return}
      const j=await r.json();if(j.permissions&&!j.permissions.push){$('gMsg').textContent='El token no tiene permiso para escribir en ese repositorio.';return}
      set(K,{...c,principal:j.default_branch||'main'});
    }catch(e){$('gMsg').textContent=e?.gh==='auth'?'GitHub no acepta ese token.':'No se pudo conectar con GitHub.';return}
    $('dG').close();toast('Conectado a GitHub');sincronizar(true);
  }
  function desconectar(){localStorage.removeItem(K);set(KS,[]);set(KB,[]);set(KH,'');$('dG').close();pinta('');toast('Desconectado de GitHub. Tus datos siguen en este dispositivo.')}
  function iniciar(){
    if(cfg())sincronizar();
    addEventListener('online',()=>sincronizar());
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sincronizar()});
  }
  async function conectar(c){
    const prev=cfg();
    if(prev&&(prev.owner!==c.owner||prev.repo!==c.repo||prev.carpeta!==c.carpeta)){set(KS,[]);set(KB,[]);set(KH,'')}
    set(K,c);
    try{const r=await api('');if(r.ok){const j=await r.json();set(K,{...c,principal:j.default_branch||'main'})}}catch(e){}
    toast('Conectado a GitHub');render();sincronizar(true);
  }
  return {programar,olvidarFoto,abrir,guardar,desconectar,iniciar,sincronizar,cfg,conectar,estado:()=>estado};
})();
$('gSave').addEventListener('click',gh.guardar);
$('gOff').addEventListener('click',gh.desconectar);

/* ---------- vincular dispositivos con un código QR ---------- */
const vincular=(()=>{
  const cargar=src=>new Promise((ok,ko)=>{if(document.querySelector(`script[src="${src}"]`))return ok();const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=ko;document.head.append(e)});
  const b64u=t=>textB64(t).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const unb64u=t=>b64Text(t.replace(/-/g,'+').replace(/_/g,'/'));
  let stream=null,loop=0;
  function enlace(){const c=gh.cfg();return location.origin+location.pathname+'#vincular='+b64u(JSON.stringify({o:c.owner,r:c.repo,b:c.branch,d:c.carpeta,t:c.token}))}
  function leerEnlace(txt){
    const m=String(txt).match(/#vincular=([A-Za-z0-9_-]+)/);if(!m)return null;
    try{const j=JSON.parse(unb64u(m[1]));if(!j.o||!j.r||!j.t)return null;return {owner:j.o,repo:j.r,branch:j.b||'main',carpeta:j.d||'armario-inteligente',token:j.t}}catch{return null}
  }
  async function mostrar(){
    $('dVt').textContent='Vincular otro dispositivo';$('vQR').hidden=false;$('vScan').hidden=true;$('qrBox').textContent='Generando…';$('dV').showModal();
    try{await cargar('vendor/qrcode.js');const q=qrcode(0,'M');q.addData(enlace());q.make();$('qrBox').innerHTML=q.createSvgTag({cellSize:6,margin:2,scalable:true})}
    catch{$('qrBox').textContent='No se pudo generar el código.'}
  }
  function parar(){cancelAnimationFrame(loop);if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}}
  async function hecho(c){parar();$('dV').close();$('dG').close();await gh.conectar(c)}
  async function escanear(){
    $('dG').close();$('dVt').textContent='Escanear código';$('vQR').hidden=true;$('vScan').hidden=false;$('scanS').textContent='Abriendo la cámara…';$('dV').showModal();
    try{await cargar('vendor/jsQR.js')}catch{$('scanS').textContent='No se pudo cargar el lector de códigos.';return}
    try{
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
      const v=$('scanV');v.srcObject=stream;await v.play();$('scanS').textContent='Buscando el código…';
      const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
      const paso=()=>{
        if(!stream)return;
        if(v.readyState>=2){const w=Math.min(640,v.videoWidth),h=Math.round(v.videoHeight*w/v.videoWidth);c.width=w;c.height=h;x.drawImage(v,0,0,w,h);const r=jsQR(x.getImageData(0,0,w,h).data,w,h);if(r){const cf=leerEnlace(r.data);if(cf)return hecho(cf);$('scanS').textContent='Ese código no es de esta app.'}}
        loop=requestAnimationFrame(paso);
      };paso();
    }catch{$('scanS').textContent='No se pudo usar la cámara. Haz una foto del código con el botón de abajo.'}
  }
  async function deFoto(f){
    try{await cargar('vendor/jsQR.js');const bmp=await createImageBitmap(await resize(f,1200,.9));const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;const x=c.getContext('2d');x.drawImage(bmp,0,0);const r=jsQR(x.getImageData(0,0,c.width,c.height).data,c.width,c.height);const cf=r&&leerEnlace(r.data);if(cf)return hecho(cf);$('scanS').textContent='No encuentro un código válido en la foto. Prueba más cerca y con buena luz.'}
    catch{$('scanS').textContent='No se pudo leer la foto.'}
  }
  $('dV').addEventListener('close',parar);
  $('gScan').addEventListener('click',escanear);
  $('scanF').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)deFoto(f)});
  // Si se abre la app con el enlace del código (por ejemplo, escaneado con la cámara del móvil)
  function desdeEnlace(){const cf=leerEnlace(location.hash);if(!cf)return false;history.replaceState(null,'',location.pathname+'#estadisticas');route();gh.conectar(cf);return true}
  return {mostrar,desdeEnlace};
})();

/* ---------- instalación ---------- */
let instEv=null;
const noInst=()=>{try{return localStorage.getItem('armario-no-instalar')==='1'}catch{return false}};
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEv=e;if(noInst())return;$('instT').textContent='Instala el armario en este dispositivo para abrirlo como una app.';$('bInst').hidden=false;$('inst').hidden=false});
if(!standalone&&!noInst()&&/iPhone|iPad|iPod/.test(navigator.userAgent)){$('instT').textContent='Para instalarla: pulsa Compartir y luego "Añadir a pantalla de inicio".';$('inst').hidden=false}
$('bInst').addEventListener('click',async()=>{if(!instEv)return;instEv.prompt();await instEv.userChoice.catch(()=>{});instEv=null;$('inst').hidden=true});
$('bInstX').addEventListener('click',()=>{try{localStorage.setItem('armario-no-instalar','1')}catch{}$('inst').hidden=true});
addEventListener('appinstalled',()=>{$('inst').hidden=true});
if('serviceWorker' in navigator&&location.protocol!=='file:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

/* ---------- clics globales ---------- */
document.addEventListener('click',e=>{
  if(e.target.closest('#bExp')){exportar();return}
  if(e.target.closest('#bGh')){gh.abrir();return}
  if(e.target.closest('#bSyncNow')){gh.sincronizar(true);return}
  if(e.target.closest('#bVinc')){vincular.mostrar();return}
  const t=e.target.closest('[data-p],[data-cat],[data-act],[data-eo],[data-hoy-o],[data-hoy-i],[data-save-i],[data-d]');if(!t)return;
  if(t.dataset.p)openP(t.dataset.p);
  else if(t.dataset.cat!==undefined){S.cat=t.dataset.cat;rArmario(prendasList())}
  else if(t.dataset.act==='add')openP();
  else if(t.dataset.eo)openO(t.dataset.eo);
  else if(t.dataset.hoyO){const o=S.outfits[t.dataset.hoyO];wearToday(o?.items||[],t.dataset.hoyO)}
  else if(t.dataset.hoyI!==undefined){wearToday(S.ideas[+t.dataset.hoyI]?.items||[])}
  else if(t.dataset.saveI!==undefined){const o=S.ideas[+t.dataset.saveI];if(o)openO(null,o)}
  else if(t.dataset.d)openD(t.dataset.d);
});
$('bAdd').addEventListener('click',()=>openP());
$('bHoy').addEventListener('click',()=>{location.hash='ideas'});
$('cPrev').addEventListener('click',()=>{S.mes=new Date(S.mes.getFullYear(),S.mes.getMonth()-1,1);rCal()});
$('cNext').addEventListener('click',()=>{S.mes=new Date(S.mes.getFullYear(),S.mes.getMonth()+1,1);rCal()});
addEventListener('keydown',e=>{if(!document.querySelector('section[data-v=calendario].on')||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='ArrowLeft')$('cPrev').click();if(e.key==='ArrowRight')$('cNext').click()});
document.addEventListener('change',e=>{if(e.target.id==='fImp'&&e.target.files[0]){importar(e.target.files[0]);e.target.value=''}});

if(location.hash.startsWith('#vincular='))history.replaceState(null,'',location.pathname+location.hash);
route();render();boot().then(()=>vincular.desdeEnlace());
}
