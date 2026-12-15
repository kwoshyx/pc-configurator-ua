const LS='lisi4ka_v3',VER=Math.floor(Date.now()/3600000),REPO='kwoshyx/pc-configurator-ua';
let state=Object.assign({sel:{},saved:[],fav:[],favData:{}},JSON.parse(localStorage.getItem(LS)||'{}'));
let tab='build',cur=null,F={},shown=30,PMIN=0,PMAX=0,rates={USD:41.5,EUR:48.5,src:'запасной курс'};
const DB={},LOADED={},FAC={},BYID={};
const $=s=>document.querySelector(s);
const fmt=n=>Math.round(n).toLocaleString('ru-RU');
const save=()=>localStorage.setItem(LS,JSON.stringify(state));
const esc=s=>String(s).replace(/[&<>']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;'}[c]));
const catOf=c=>CATS.find(x=>x.id===c);
const ico=(c,s)=>`<svg class='ic' viewBox='0 0 24 24' width='${s||26}' height='${s||26}' fill='none' stroke='currentColor' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'>${catOf(c).svg}</svg>`;
const SW={'Чёрный':'#111','Белый':'#fff','Серый':'#888','Серебристый':'#c8c8d0','Розовый':'#ff7ac8','Не указан':'#444'};
const STK={in:'в наличии',order:'ожидается',out:'нет на складе'};
const minp=p=>{const o=(p.offers||[]).filter(x=>x.stock!=='out');const l=o.length?o:(p.offers||[]);return l.length?Math.min(...l.map(x=>x.price)):null};
const imgOf=p=>p.img||((p.offers||[]).find(o=>o.img)||{}).img;
function pimg(p){const im=imgOf(p);return im?`<img class='pimg' src='${esc(im)}' data-c='${p.cat}' referrerpolicy='no-referrer' loading='lazy'>`:ico(p.cat,p.big?40:30)}
document.addEventListener('error',e=>{const t=e.target;if(t.tagName==='IMG'&&t.classList.contains('pimg')){const d=document.createElement('span');d.innerHTML=ico(t.dataset.c,30);t.replaceWith(d.firstChild)}},true);

function load(c){if(!LOADED[c])LOADED[c]=fetch(`db/${c}.json?v=${VER}`).then(r=>r.ok?r.json():[]).catch(()=>[]).then(a=>{a.forEach(p=>{p.offers=p.offers||[];p.attrs=p.attrs||{};p.minp=minp(p);p.cat=c;BYID[p.id]=p});DB[c]=a;return a});return LOADED[c]}
const loadAll=()=>Promise.all(CATS.map(c=>load(c.id)));
fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json').then(r=>r.json()).then(a=>{const g=c=>a.find(x=>x.cc===c).rate;rates={USD:g('USD'),EUR:g('EUR'),src:'НБУ'};$('#rates').textContent=ratesTxt();summary()}).catch(()=>{});
const ratesTxt=()=>`1 USD = ${rates.USD.toFixed(2)} ₴ · 1 EUR = ${rates.EUR.toFixed(2)} ₴ (${rates.src})`;

const selP=c=>state.sel[c]||null;
function power(){let s=0;for(const c in state.sel)s+=state.sel[c].tdp||0;return s+40}
const recPSU=()=>Math.ceil(power()*1.4/50)*50;
const ne=(x,y)=>x&&y&&x!==y;
function compat(p){
  const cpu=selP('cpu'),mb=selP('mb'),ram=selP('ram'),cs=selP('case'),co=selP('cooler'),r=[],a=p.attrs||{};
  if(p.cat==='cpu'){if(mb&&ne(a.socket,mb.attrs.socket))r.push('Сокет '+a.socket+' ≠ '+mb.attrs.socket+' (плата)')}
  if(p.cat==='mb'){if(cpu&&ne(a.socket,cpu.attrs.socket))r.push('Сокет платы ≠ '+cpu.attrs.socket);
    if(ram&&ne(a.mem,ram.attrs.mem))r.push('Плата не поддерживает '+ram.attrs.mem);
    if(cs&&FORM_RANK[a.form]&&FORM_RANK[cs.attrs.form]&&FORM_RANK[a.form]>FORM_RANK[cs.attrs.form])r.push('Не помещается в корпус')}
  if(p.cat==='ram'&&mb&&ne(a.mem,mb.attrs.mem))r.push('Плата работает с '+mb.attrs.mem);
  if(p.cat==='case'&&mb&&FORM_RANK[mb.attrs.form]&&FORM_RANK[a.form]&&FORM_RANK[mb.attrs.form]>FORM_RANK[a.form])r.push('Не вмещает плату '+mb.attrs.form);
  if(p.cat==='psu'&&a.watt&&power()>40&&a.watt<recPSU())r.push('Нужно ≥ '+recPSU()+' Вт');
  return r}
function allWarn(){const w=[];for(const c in state.sel){const p=state.sel[c];compat(p).forEach(m=>w.push(p.name.split(' ').slice(0,4).join(' ')+': '+m))}return w}

function left(){const parts=['mb','cooler','cpu','ram','gpu','ssd','psu'].map(c=>`<div class='part ${c} ${state.sel[c]?'on':''}' title='${catOf(c).name}'></div>`).join('');
  const th=CATS.filter(c=>state.sel[c.id]).map(c=>`<span title='${esc(state.sel[c.id].name)}'>${pimg(state.sel[c.id])}</span>`).join('');
  $('#left').innerHTML=`<h3>✨ Превью сборки</h3><div class='case ${state.sel.case?'on':''}'>${parts}</div><div class='thumbs'>${th||"<div class='note'>Выбирайте комплектующие — детали засветятся в корпусе</div>"}</div>`}

function card(p,bp){const s=state.sel[p.cat],sel=s&&s.id===p.id,m=compat(p),mp=p.minp,na=mp==null,fav=state.fav.includes(p.id);
  const allOut=!na&&p.offers.every(o=>o.stock!=='in');
  const st=na?"<span class='badge b-bad'>Нет в наличии везде (страницы товара нет ни в одном магазине)</span>":allOut?"<span class='badge b-warn'>Ожидается поступление</span>":"<span class='badge b-ok'>В наличии</span>";
  const o={...p.attrs};if(p.tdp)o.tdp=p.tdp;if(p.color&&p.color!=='Не указан')o.color=p.color;if(p.rgb)o.rgb=p.rgb;if(p.mpn)o.mpn=p.mpn;
  const sp=Object.entries(o).map(([k,v])=>`<span><b>${LABELS[k]||k}:</b> ${esc(v)}</span>`).join('');
  return `<div class='prod ${sel?'sel':''} ${na?'na':''} ${m.length?'bad':''}' data-id='${p.id}'><span class='heart ${fav?'on':''}' data-f='${p.id}'>${fav?'💜':'🤍'}</span>
  <div class='img'>${pimg(p)}<span class='dot' style='background:${SW[p.color]||'#444'}'></span></div>
  <div><h3>${esc(p.name)}</h3><div class='specs'>${sp}</div>${st}${bp&&bp.id===p.id?"<span class='badge b-best'>Лучшее цена/качество</span>":''}${m.map(x=>`<span class='badge b-bad'>⚠ ${esc(x)}</span>`).join('')}${sel?`<span class='badge b-ok'>Выбрано: ${esc(s.store)}</span>`:''}</div>
  <div class='price'>${na?'—':`<b>от ${fmt(mp)} ₴</b><small>${p.offers.length} магазин(а)</small>`}</div></div>`}

function center(){const el=$('#center');
  if(tab==='build'){el.innerHTML=CATS.map(c=>{const p=selP(c.id);
    return `<div class='crow' data-c='${c.id}'><div class='ci'>${ico(c.id,28)}</div><div class='cs'>${p?`<div class='im'>${pimg(p)}</div><div class='nm'>${esc(p.name)}<small>${esc(p.store)} · ${fmt(p.price)} ₴</small></div>`:`<span class='ph'>${c.name} — выбрать…</span>`}<span class='arrow'>▾</span></div></div>`}).join('')}
  else if(tab==='fav'){const l=state.fav.map(id=>state.favData[id]).filter(Boolean);el.innerHTML=`<h3>💜 Любимые товары</h3><div class='list'>${l.length?l.map(p=>card(p)).join(''):"<div class='empty'>Нажмите 🤍 на товаре</div>"}</div>`}
  else{el.innerHTML=`<h3>💾 Сохранённые сборки</h3>${state.saved.length?state.saved.map((s,i)=>`<div class='sitem'><div class='nm'><b>${esc(s.name)}</b><small>${Object.keys(s.sel).length} компл. · ${fmt(Object.values(s.sel).reduce((a,x)=>a+x.price,0))} ₴</small></div><button class='btn' data-l='${i}'>Загрузить</button><span class='x' data-d='${i}'>✕</span></div>`).join(''):"<div class='empty'>Пока нет сохранённых сборок</div>"}`}}
$('#center').addEventListener('click',e=>{const t=e.target;
  const r=t.closest('.crow');if(r)return openWin(r.dataset.c);
  const l=t.closest('[data-l]');if(l){state.sel=JSON.parse(JSON.stringify(state.saved[l.dataset.l].sel));save();tab='build';setTabs();render();return}
  const d=t.closest('[data-d]');if(d){state.saved.splice(d.dataset.d,1);save();center();return}
  cardClick(e)});

function summary(){let sum=0,items='';
  for(const c of CATS){const p=selP(c.id);if(!p)continue;sum+=p.price;
    items+=`<div class='sitem'><div class='im'>${pimg(p)}</div><div class='nm'>${esc(p.name)}<small>${esc(p.store)} · <a href='${esc(p.url)}' target='_blank' rel='noopener'>ссылка</a></small></div><div><b>${fmt(p.price)} ₴</b><div class='x' data-c='${c.id}'>✕</div></div></div>`}
  const w=allWarn(),pw=power(),psu=selP('psu');if(psu&&psu.attrs.watt&&psu.attrs.watt<pw*1.2)w.push(`БП ${psu.attrs.watt} Вт мал для ${pw} Вт нагрузки`);
  $('#sum').innerHTML=`<div class='banner'><img src='${$('.mascot-s').src}'></div><h3>Ваша сборка</h3>${items||"<div class='empty'>Пусто</div>"}${w.map(x=>`<div class='warn err'>⚠ ${esc(x)}</div>`).join('')}
  <div class='tot'><div><span>⚡ Потребление</span><b>~${pw} Вт</b></div><div><span>Рекоменд. БП</span><b>≥ ${recPSU()} Вт</b></div>
  <div class='big'><span>Итого</span><span>${fmt(sum)} грн</span></div><div><span>USD</span><b>$${fmt(sum/rates.USD)}</b></div><div><span>EUR</span><b>€${fmt(sum/rates.EUR)}</b></div></div>
  <button class='btn wide' id='sv'>💾 Сохранить сборку</button><button class='btn sec wide' id='clr'>Очистить</button>`}
$('#sum').addEventListener('click',e=>{const x=e.target.closest('.x');if(x){delete state.sel[x.dataset.c];save();render();return}
  if(e.target.id==='sv'){if(!Object.keys(state.sel).length)return;const n=prompt('Название сборки:','Сборка '+(state.saved.length+1));if(n){state.saved.push({name:n,sel:JSON.parse(JSON.stringify(state.sel))});save();alert('Сохранено')}}
  if(e.target.id==='clr'){state.sel={};save();render()}});

/* ---------- окно выбора ---------- */
$('.wbox').innerHTML=`<div class='whead'><h2 id='wtitle'></h2><button class='btn sec' id='wclose'>✕</button></div>
<div class='row'><input type='text' id='q' placeholder='Поиск по названию или коду…' style='flex:1;min-width:200px'>
<select id='sort'><option value='asc'>Сначала дешёвые</option><option value='desc'>Сначала дорогие</option><option value='perf'>По мощности</option><option value='val'>Цена/качество</option></select>
<button class='btn sec' id='fbtn'>⚙ Фильтры <b id='fcnt'></b></button>
<label class='sw'><input type='checkbox' id='onlycompat' checked><i></i>Совместимые</label><label class='sw'><input type='checkbox' id='onlystock'><i></i>В наличии</label></div>
<div id='chips'></div><div id='best'></div><div class='list' id='list'></div><div id='more' style='text-align:center;margin-top:12px'></div>`;
$('#win').insertAdjacentHTML('beforeend',"<div id='fwin'><div class='fbox'><div class='whead'><h2>⚙ Фильтры</h2><button class='btn' id='fok'>Готово</button></div><div class='row'><input type='number' id='pmin' placeholder='Цена от, ₴' style='width:140px'><input type='number' id='pmax' placeholder='Цена до, ₴' style='width:140px'><button class='btn sec' id='freset'>Сбросить всё</button></div><div class='fgrid' id='fgrid'></div></div></div>");

function facets(c){if(FAC[c])return FAC[c];const items=DB[c]||[];const keys=['brand','color','rgb',...(FILTER_KEYS[c]||[])];
  return FAC[c]=keys.map(k=>{const m={};items.forEach(p=>{const v=fv(p,k);if(v!==undefined&&v!=='')m[v]=(m[v]||0)+1});
    const vals=Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,60);return{k,vals}}).filter(d=>d.vals.length>1)}
const fv=(p,k)=>String(k==='brand'?p.brand:k==='color'?p.color:k==='rgb'?p.rgb:(p.attrs||{})[k]);
const fl=k=>LABELS[k]||k;
function fwin(){$('#fgrid').innerHTML=cur?facets(cur).map(d=>`<div class='fgroup'><h4>${fl(d.k)}</h4><div class='opts'>${d.vals.map(([v,n])=>`<label class='rd'><input type='checkbox' data-k='${d.k}' data-v='${esc(v)}' ${(F[d.k]||[]).includes(v)?'checked':''}><span class='dotc'></span>${d.k==='color'?`<span class='sw-c' style='background:${SW[v]||'#444'}'></span>`:''}${esc(v)}<small>${n}</small></label>`).join('')}</div></div>`).join(''):"<div class='empty'>Откройте категорию, чтобы фильтровать</div>";
  $('#pmin').value=PMIN||'';$('#pmax').value=PMAX||''}
function chips(){const c=[];for(const k in F)F[k].forEach(v=>c.push(`<span class='chip' data-k='${k}' data-v='${esc(v)}'>${fl(k)}: ${esc(v)} <b>✕</b></span>`));
  if(PMIN||PMAX)c.push(`<span class='chip' data-p='1'>Цена: ${PMIN||0}–${PMAX||'∞'} <b>✕</b></span>`);
  $('#chips').innerHTML=c.join('');const n=c.length;$('#fcnt').textContent=n?`(${n})`:'';$('#fbtn').style.display=cur?'':'none'}

function pool(){return cur?(DB[cur]||[]):CATS.flatMap(c=>DB[c.id]||[])}
function filtered(){const toks=$('#q').value.toLowerCase().split(/\s+/).filter(Boolean);let it=pool();
  if(toks.length)it=it.filter(p=>{const h=(p.name+' '+(p.mpn||'')).toLowerCase();return toks.every(t=>h.includes(t))});
  for(const k in F)if(F[k].length)it=it.filter(p=>F[k].includes(fv(p,k)));
  if(PMIN||PMAX)it=it.filter(p=>p.minp==null||(p.minp>=PMIN&&(!PMAX||p.minp<=PMAX)));
  if($('#onlycompat').checked)it=it.filter(p=>compat(p).length===0);
  if($('#onlystock').checked)it=it.filter(p=>p.offers.some(o=>o.stock==='in'));
  const so=$('#sort').value,sc=p=>p.minp?Math.pow(p.perf||50,2)/p.minp:0;
  return it.sort((a,b)=>{if(a.minp==null)return 1;if(b.minp==null)return-1;return so==='asc'?a.minp-b.minp:so==='desc'?b.minp-a.minp:so==='perf'?(b.perf||50)-(a.perf||50):sc(b)-sc(a)})}
function bestPick(items){if(!cur)return null;const c=items.filter(p=>p.minp);if(!c.length)return null;const mx=Math.max(...c.map(p=>p.perf||50));
  return c.filter(p=>(p.perf||50)>=mx*.4).sort((a,b)=>Math.pow(b.perf||50,2)/b.minp-Math.pow(a.perf||50,2)/a.minp)[0]||null}
function list(){chips();const items=filtered(),bp=bestPick(items),q=$('#q').value.trim();
  $('#best').innerHTML=bp?`<div class='warn'>⭐ Лучший выбор для вашей сборки (цена/качество, совместимо): <b>${esc(bp.name)}</b> — от ${fmt(bp.minp)} ₴ <button class='btn' data-best='${bp.id}'>Показать</button></div>`:'';
  const g='https://www.google.com/search?q='+encodeURIComponent(q+' купить в Украине');
  const iss=`https://github.com/${REPO}/issues/new?title=${encodeURIComponent('search: '+q)}&body=${encodeURIComponent('Запрос на поиск по магазинам. Отправьте issue — бот добавит товары в базу.')}`;
  const req=q?`<div class='warn'>Нет нужного товара? <a href='${g}' target='_blank' rel='noopener'>Искать в Google «${esc(q)} купить в Украине»</a> · <a href='${iss}' target='_blank' rel='noopener'>Добавить в базу через магазины</a></div>`:'';
  const part=items.slice(0,shown);
  $('#list').innerHTML=(part.length?part.map(p=>card(p,bp)).join(''):"<div class='empty'>Ничего не найдено. "+(DB[cur||'cpu']&&Object.keys(DB).length?'':'База загружается…')+'</div>')+req;
  $('#more').innerHTML=items.length>shown?`<button class='btn sec' id='moreb'>Показать ещё (${items.length-shown})</button>`:'';
  $('#wtitle').innerHTML=(cur?ico(cur,30)+' '+catOf(cur).name:'🔍 Поиск по базе')+` <small style='color:var(--mut);font-weight:400'>${items.length} шт.</small>`;
  return items.length}
function cardClick(e){const t=e.target;const h=t.closest('.heart');
  if(h){e.stopPropagation();const id=h.dataset.f,i=state.fav.indexOf(id);if(i>=0){state.fav.splice(i,1);delete state.favData[id]}else{state.fav.push(id);const p=BYID[id]||state.favData[id];state.favData[id]=p}save();h.classList.toggle('on');h.textContent=state.fav.includes(id)?'💜':'🤍';return}
  const b=t.closest('[data-best]');if(b)return offers(BYID[b.dataset.best],b);
  const c=t.closest('.prod');if(c){const p=BYID[c.dataset.id]||state.favData[c.dataset.id];if(p&&p.offers.length)offers(p,c)}}
$('#list').addEventListener('click',cardClick);
$('#best').addEventListener('click',cardClick);

function offers(p,el){const r=el.getBoundingClientRect(),pop=$('#pop'),offs=[...p.offers].sort((a,b)=>a.price-b.price);
  pop.innerHTML=`<div class='offers' id='op'><h4>${esc(p.name)}<br><small>Магазины по возрастанию цены</small></h4>${offs.map((o,i)=>`<div class='offer'><div class='st'>${esc(o.store)}<br><small>${STK[o.stock]||''}</small></div><b>${fmt(o.price)} ₴</b><a href='${esc(o.url)}' target='_blank' rel='noopener'>ссылка ↗</a><button data-i='${i}'>Выбрать</button></div>`).join('')}<div class='note'>Цены из базы (обновляются парсером); точную цену смотрите по ссылке.</div><button class='btn sec' id='cl'>Закрыть</button></div>`;
  const op=$('#op');op.style.top=Math.max(70,Math.min(r.top,innerHeight-380))+'px';op.style.left=Math.max(8,Math.min(r.right-370,innerWidth-390))+'px';
  $('#cl').onclick=()=>pop.innerHTML='';
  op.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{const o=offs[b.dataset.i];
    state.sel[p.cat]={id:p.id,cat:p.cat,name:p.name,img:imgOf(p)||'',attrs:p.attrs,tdp:p.tdp||0,color:p.color,store:o.store,price:o.price,url:o.url,perf:p.perf};save();pop.innerHTML='';
    const i=CATS.findIndex(c=>c.id===p.cat);render();if(cur&&i<CATS.length-1)openWin(CATS[i+1].id);else closeWin()})}

async function openWin(c,q){cur=c;F={};PMIN=PMAX=0;shown=30;$('#win').classList.add('open');$('#q').value=q||'';$('#pop').innerHTML='';
  $('#list').innerHTML="<div class='empty'>Загрузка…</div>";
  if(c)await load(c);else await loadAll();list();return c?null:filtered().length}
function closeWin(){$('#win').classList.remove('open');$('#fwin').classList.remove('open');$('#pop').innerHTML=''}
function setTabs(){document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.t===tab))}
function render(){$('#rates').textContent=ratesTxt();left();center();summary()}
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{tab=t.dataset.t;setTabs();center()});
$('#gq').addEventListener('keydown',async e=>{const q=e.target.value.trim();if(e.key==='Enter'&&q){const n=await openWin(null,q);if(n===0)window.open('https://www.google.com/search?q='+encodeURIComponent(q+' купить в Украине'),'_blank')}});
let tm;const redo=()=>{shown=30;list()};
$('#q').addEventListener('input',()=>{clearTimeout(tm);tm=setTimeout(redo,180)});
['sort','onlycompat','onlystock'].forEach(i=>$('#'+i).addEventListener('change',redo));
$('#fbtn').onclick=()=>{fwin();$('#fwin').classList.add('open')};
$('#fok').onclick=()=>{PMIN=+$('#pmin').value||0;PMAX=+$('#pmax').value||0;$('#fwin').classList.remove('open');redo()};
$('#freset').onclick=()=>{F={};PMIN=PMAX=0;fwin();redo()};
$('#fgrid').addEventListener('change',e=>{const i=e.target;if(!i.dataset.k)return;const a=F[i.dataset.k]=F[i.dataset.k]||[];i.checked?a.push(i.dataset.v):a.splice(a.indexOf(i.dataset.v),1);redo()});
$('#chips').addEventListener('click',e=>{const c=e.target.closest('.chip');if(!c)return;if(c.dataset.p){PMIN=PMAX=0}else{const a=F[c.dataset.k];a.splice(a.indexOf(c.dataset.v),1)}redo()});
$('#more').addEventListener('click',e=>{if(e.target.id==='moreb'){shown+=30;list()}});
$('#wclose').onclick=closeWin;
$('#win').addEventListener('click',e=>{if(e.target.id==='win')closeWin();if(e.target.id==='fwin')$('#fwin').classList.remove('open')});
render();
