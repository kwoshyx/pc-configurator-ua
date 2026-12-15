const LS='lisi4ka_v2';
let state=Object.assign({sel:{},saved:[],fav:[]},JSON.parse(localStorage.getItem(LS)||'{}'));
let tab='build',cur=null,F={},rates={USD:41.5,EUR:48.5,src:'запасной курс'};
const REPO='kwoshyx/pc-configurator-ua';
const $=s=>document.querySelector(s);
const fmt=n=>Math.round(n).toLocaleString('ru-RU');
const save=()=>localStorage.setItem(LS,JSON.stringify(state));
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const prod=id=>PRODUCTS.find(p=>p.id===id);
const selP=c=>state.sel[c]?prod(state.sel[c].id):null;
const icon=c=>(CATS.find(x=>x.id===c)||{icon:'📦'}).icon;
const best=p=>p.offers&&p.offers.length?Math.min(...p.offers.map(o=>o.price)):null;
const ne=(x,y)=>x&&y&&x!==y;
const COLORS={'Чёрный':'#111','Белый':'#fff','Серый':'#888','Серебристый':'#ccc','Коричневый':'#8b5a2b'};
function pimg(p){const im=p.img||((p.offers||[]).find(o=>o.img)||{}).img;return im?`<img class='pimg' src='${im}' data-i='${icon(p.cat)}' referrerpolicy='no-referrer' loading='lazy'>`:icon(p.cat)}
document.addEventListener('error',e=>{const t=e.target;if(t.tagName==='IMG'&&t.classList.contains('pimg')){const s=document.createElement('span');s.textContent=t.dataset.i;t.replaceWith(s)}},true);

fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json').then(r=>r.json()).then(a=>{
  const g=c=>a.find(x=>x.cc===c).rate;rates={USD:g('USD'),EUR:g('EUR'),src:'НБУ'};render()}).catch(()=>{});

function power(){let s=0;for(const c in state.sel){const p=selP(c);if(p)s+=p.tdp||0}return s+40}
function recPSU(){return Math.ceil(power()*1.4/50)*50}
function compat(p){
  const cpu=selP('cpu'),mb=selP('mb'),ram=selP('ram'),cs=selP('case'),co=selP('cooler'),r=[],a=p.attrs||{};
  if(p.cat==='cpu'){if(mb&&ne(a.socket,mb.attrs.socket))r.push('Сокет '+a.socket+' ≠ '+mb.attrs.socket+' (плата)');
    if(co&&co.attrs.sockets&&a.socket&&!co.attrs.sockets.includes(a.socket))r.push('Кулер не подходит по сокету')}
  if(p.cat==='mb'){if(cpu&&ne(a.socket,cpu.attrs.socket))r.push('Сокет платы ≠ '+cpu.attrs.socket);
    if(ram&&ne(a.mem,ram.attrs.mem))r.push('Плата не поддерживает '+ram.attrs.mem);
    if(cs&&FORM_RANK[a.form]&&FORM_RANK[cs.attrs.form]&&FORM_RANK[a.form]>FORM_RANK[cs.attrs.form])r.push('Не помещается в корпус')}
  if(p.cat==='ram'&&mb&&ne(a.mem,mb.attrs.mem))r.push('Плата работает с '+mb.attrs.mem);
  if(p.cat==='case'&&mb&&FORM_RANK[mb.attrs.form]&&FORM_RANK[a.form]&&FORM_RANK[mb.attrs.form]>FORM_RANK[a.form])r.push('Не вмещает плату '+mb.attrs.form);
  if(p.cat==='cooler'&&cpu){if(a.sockets&&cpu.attrs.socket&&!a.sockets.includes(cpu.attrs.socket))r.push('Нет крепления под '+cpu.attrs.socket);
    if(a.dissip&&a.dissip<(cpu.tdp||0)*1.1)r.push('Слабоват для CPU ('+cpu.tdp+' Вт)')}
  if(p.cat==='psu'&&a.watt&&power()>40&&a.watt<recPSU())r.push('Нужно ≥ '+recPSU()+' Вт');
  return r}
function allWarn(){const w=[];for(const c in state.sel){const p=selP(c);if(p)compat(p).forEach(m=>w.push(p.name.split(' ').slice(0,3).join(' ')+': '+m))}
  const g=selP('gpu'),cs=selP('case');if(g&&cs&&cs.attrs.form==='Mini-ITX'&&g.attrs.len>330)w.push('Видеокарта может не влезть в mini-ITX корпус');return w}

function left(){const parts=['mb','cooler','cpu','ram','gpu','ssd','psu'].map(c=>`<div class='part ${c} ${state.sel[c]?'on':''}' title='${CATS.find(x=>x.id===c).name}'></div>`).join('');
  const th=CATS.filter(c=>selP(c.id)).map(c=>`<span title='${esc(selP(c.id).name)}'>${pimg(selP(c.id))}</span>`).join('');
  $('#left').innerHTML=`<h3>✨ Превью сборки</h3><div class='case ${state.sel.case?'on':''}'>${parts}</div><div class='thumbs'>${th||"<div class='note'>Выбирайте комплектующие — детали засветятся в корпусе"}</div>`}

function center(){const el=$('#center');
  if(tab==='build'){el.innerHTML=CATS.map(c=>{const p=selP(c.id),s=state.sel[c.id];
    return `<div class='crow' data-c='${c.id}'><div class='ci'>${c.icon}</div><div class='cs'>${p?`<div class='im'>${pimg(p)}</div><div class='nm'>${esc(p.name)}<small>${s.store} · ${fmt(s.price)} ₴</small></div>`:`<span class='ph'>${c.name} — выбрать…</span>`}<span class='arrow'>▾</span></div></div>`}).join('');
    el.querySelectorAll('.crow').forEach(e=>e.onclick=()=>openWin(e.dataset.c))}
  else if(tab==='fav'){const l=state.fav.map(prod).filter(Boolean);el.innerHTML=`<h3>💜 Любимые товары</h3><div class='list'>${l.length?l.map(p=>card(p)).join(''):"<div class='empty'>Нажмите ♡ на товаре</div>"}</div>`;bindCards(el)}
  else{el.innerHTML=`<h3>💾 Сохранённые сборки</h3>${state.saved.length?state.saved.map((s,i)=>`<div class='sitem'><div class='nm'><b>${esc(s.name)}</b><small>${Object.keys(s.sel).length} компл. · ${fmt(Object.values(s.sel).reduce((a,x)=>a+x.price,0))} ₴</small></div><button class='btn' data-l='${i}'>Загрузить</button><span class='x' data-d='${i}'>✕</span></div>`).join(''):"<div class='empty'>Пока нет сохранённых сборок</div>"}`;
    el.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{state.sel=JSON.parse(JSON.stringify(state.saved[b.dataset.l].sel));save();tab='build';setTabs();render()});
    el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{state.saved.splice(b.dataset.d,1);save();render()})}}

function summary(){let sum=0,items='';
  for(const c of CATS){const p=selP(c.id);if(!p)continue;const s=state.sel[c.id];sum+=s.price;
    items+=`<div class='sitem'><div class='im'>${pimg(p)}</div><div class='nm'>${esc(p.name)}<small>${s.store} · <a href='${s.url}' target='_blank' rel='noopener'>ссылка</a></small></div><div><b>${fmt(s.price)} ₴</b><div class='x' data-c='${c.id}'>✕</div></div></div>`}
  const w=allWarn(),pw=power(),psu=selP('psu');if(psu&&psu.attrs.watt&&psu.attrs.watt<pw*1.2)w.push(`БП ${psu.attrs.watt} Вт мал для ${pw} Вт нагрузки`);
  $('#sum').innerHTML=`<div class='banner'><img src='${$('.mascot-s').src}'></div><h3>Ваша сборка</h3>${items||"<div class='empty'>Пусто</div>"}${w.map(x=>`<div class='warn err'>⚠ ${esc(x)}</div>`).join('')}
  <div class='tot'><div><span>⚡ Потребление</span><b>~${pw} Вт</b></div><div><span>Реком. БП</span><b>≥ ${recPSU()} Вт</b></div>
  <div class='big'><span>Итого</span><span>${fmt(sum)} грн</span></div><div><span>USD</span><b>$${fmt(sum/rates.USD)}</b></div><div><span>EUR</span><b>€${fmt(sum/rates.EUR)}</b></div></div>
  <button class='btn wide' id='sv'>💾 Сохранить сборку</button><button class='btn sec wide' id='clr'>Очистить</button>`;
  document.querySelectorAll('#sum .x').forEach(x=>x.onclick=()=>{delete state.sel[x.dataset.c];save();render()});
  $('#sv').onclick=()=>{if(!Object.keys(state.sel).length)return;const n=prompt('Название сборки:','Сборка '+(state.saved.length+1));if(n){state.saved.push({name:n,sel:JSON.parse(JSON.stringify(state.sel))});save();render()}};
  $('#clr').onclick=()=>{state.sel={};save();render()}}

function filterDefs(){if(!cur)return[];const l=PRODUCTS.filter(p=>p.cat===cur);const keys=['brand','color',...(FILTER_KEYS[cur]||[])];
  return keys.map(k=>({k,vals:[...new Set(l.map(p=>k==='brand'?p.brand:k==='color'?p.color:(p.attrs||{})[k]).filter(v=>v!==undefined&&v!==''))].sort()})).filter(d=>d.vals.length>1)}
const fv=(p,k)=>String(k==='brand'?p.brand:k==='color'?p.color:(p.attrs||{})[k]);
function filtersUI(){$('#filters').style.display=cur?'flex':'none';$('#filters').innerHTML=filterDefs().map(d=>`<div class='fgroup'><h4>${d.k==='brand'?'Бренд':d.k==='color'?'Цвет':LABELS[d.k]||d.k}</h4>${d.vals.map(v=>`<label><input type='checkbox' data-k='${d.k}' data-v='${v}' ${(F[d.k]||[]).includes(String(v))?'checked':''}> ${v}</label>`).join('')}</div>`).join('');
  document.querySelectorAll('#filters input').forEach(i=>i.onchange=()=>{const a=F[i.dataset.k]=F[i.dataset.k]||[];i.checked?a.push(i.dataset.v):a.splice(a.indexOf(i.dataset.v),1);list()})}
const score=p=>{const pr=best(p);return pr?(p.perf||50)/pr*1000:0};
function bestPick(){if(!cur)return null;const c=PRODUCTS.filter(p=>p.cat===cur&&best(p)&&compat(p).length===0);if(!c.length)return null;const mx=Math.max(...c.map(p=>p.perf||50));const pool=c.filter(p=>(p.perf||50)>=mx*.55);return(pool.length?pool:c).sort((a,b)=>score(b)-score(a))[0]}
function specsHTML(p){const o={...(p.attrs||{})};if(p.tdp)o.tdp=p.tdp;return Object.entries(o).map(([k,v])=>`<span><b>${LABELS[k]||k}:</b> ${esc(v)}</span>`).join('')}
function card(p,bp){const s=state.sel[p.cat],sel=s&&s.id===p.id,m=compat(p),na=!(p.offers&&p.offers.length),fav=state.fav.includes(p.id);
  const st=na?"<span class='badge b-bad'>Нет в наличии везде (страницы товара нет ни в одном магазине)</span>":p.offers.every(o=>o.stock==='order')?"<span class='badge b-warn'>Ожидается поступление</span>":"<span class='badge b-ok'>В наличии</span>";
  return `<div class='prod ${sel?'sel':''} ${na?'na':''} ${m.length?'bad':''}' data-id='${p.id}'><span class='heart ${fav?'on':''}' data-f='${p.id}'>${fav?'💜':'🤍'}</span>
  <div class='img'>${pimg(p)}<span class='dot' style='background:${COLORS[p.color]||'#fff'}'></span></div>
  <div><h3>${esc(p.name)}</h3><div class='specs'>${specsHTML(p)}</div>${st}${bp&&bp.id===p.id?"<span class='badge b-best'>Лучшее цена/качество</span>":''}${m.map(x=>`<span class='badge b-bad'>⚠ ${esc(x)}</span>`).join('')}${sel?`<span class='badge b-ok'>Выбрано: ${s.store}</span>`:''}</div>
  <div class='price'>${na?'—':`<b>от ${fmt(best(p))} ₴</b><small>${p.offers.length} магазин(а)</small>`}</div></div>`}
function bindCards(root){root.querySelectorAll('.prod').forEach(e=>{const p=prod(e.dataset.id);e.onclick=()=>{if(p.offers&&p.offers.length)offers(p,e)}});
  root.querySelectorAll('.heart').forEach(h=>h.onclick=ev=>{ev.stopPropagation();const id=h.dataset.f,i=state.fav.indexOf(id);i>=0?state.fav.splice(i,1):state.fav.push(id);save();h.classList.toggle('on');h.textContent=state.fav.includes(id)?'💜':'🤍'})}
function list(){const q=$('#q').value.toLowerCase().trim(),mn=+$('#pmin').value||0,mx=+$('#pmax').value||1e9;
  let items=PRODUCTS.filter(p=>(!cur||p.cat===cur)&&p.name.toLowerCase().includes(q));
  for(const k in F){if(F[k].length)items=items.filter(p=>F[k].includes(fv(p,k)))}
  items=items.filter(p=>!(p.offers&&p.offers.length)||(best(p)>=mn&&best(p)<=mx));
  if($('#onlycompat').checked)items=items.filter(p=>compat(p).length===0);
  if($('#onlystock').checked)items=items.filter(p=>(p.offers||[]).some(o=>o.stock==='in'));
  const so=$('#sort').value;items.sort((a,b)=>{const na=!best(a),nb=!best(b);if(na)return 1;if(nb)return-1;return so==='asc'?best(a)-best(b):so==='desc'?best(b)-best(a):so==='perf'?(b.perf||50)-(a.perf||50):score(b)-score(a)});
  const bp=bestPick();
  $('#best').innerHTML=bp?`<div class='warn'>⭐ Лучший выбор для вашей сборки (цена/качество, совместимо): <b>${esc(bp.name)}</b> — от ${fmt(best(bp))} ₴ <button class='btn' id='bpb'>Показать</button></div>`:'';
  if(bp)$('#bpb').onclick=e=>offers(bp,e.target);
  const req=q?`<div class='warn'>Не нашли нужный товар? <a style='color:var(--pink)' target='_blank' rel='noopener' href='https://github.com/${REPO}/issues/new?title=${encodeURIComponent('search: '+q)}&body=${encodeURIComponent('Запрос на поиск по магазинам. Отправьте issue — бот добавит товары в базу.')}'>Запустить поиск по всем магазинам «${esc(q)}»</a> — бот добавит найденное в базу примерно за несколько минут.</div>`:'';
  $('#list').innerHTML=(items.length?items.map(p=>card(p,bp)).join(''):"<div class='empty'>Ничего не найдено</div>")+req;bindCards($('#list'))}
function offers(p,el){const r=el.getBoundingClientRect(),pop=$('#pop'),offs=[...p.offers].sort((a,b)=>a.price-b.price);
  pop.innerHTML=`<div class='offers' id='op'><h4>${esc(p.name)}<br><small>Магазины по возрастанию цены</small></h4>${offs.map((o,i)=>`<div class='offer'><div class='st'>${o.store}<br><small>${o.stock==='in'?'в наличии':'ожидается'}</small></div><b>${fmt(o.price)} ₴</b><a href='${o.url}' target='_blank' rel='noopener'>ссылка ↗</a><button data-i='${i}'>Выбрать</button></div>`).join('')}<div class='note'>Цены из базы (обновляются парсером); правду смотрите по ссылке.</div><button class='btn sec' id='cl'>Закрыть</button></div>`;
  const op=$('#op');op.style.top=Math.max(70,Math.min(r.top,innerHeight-380))+'px';op.style.left=Math.max(8,Math.min(r.right-370,innerWidth-390))+'px';
  $('#cl').onclick=()=>pop.innerHTML='';
  op.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{const o=offs[b.dataset.i];state.sel[p.cat]={id:p.id,store:o.store,price:o.price,url:o.url};save();pop.innerHTML='';
    const i=CATS.findIndex(c=>c.id===p.cat);render();if(cur&&i<CATS.length-1)openWin(CATS[i+1].id);else closeWin()})}

function openWin(c,q){cur=c;F={};$('#win').classList.add('open');$('#q').value=q||'';$('#wtitle').textContent=c?icon(c)+' '+CATS.find(x=>x.id===c).name:'🔍 Поиск по базе';$('#pop').innerHTML='';filtersUI();list()}
function closeWin(){$('#win').classList.remove('open');$('#pop').innerHTML=''}
function setTabs(){document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.t===tab))}
function render(){$('#rates').textContent=`1 USD = ${rates.USD.toFixed(2)} ₴ · 1 EUR = ${rates.EUR.toFixed(2)} ₴ (${rates.src})`;left();center();summary()}
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{tab=t.dataset.t;setTabs();center()});
$('#gq').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.value.trim()){openWin(null,e.target.value.trim())}});
['q','pmin','pmax','sort','onlycompat','onlystock'].forEach(i=>{$('#'+i).oninput=list;$('#'+i).onchange=list});
$('#reset').onclick=()=>{F={};['q','pmin','pmax'].forEach(i=>$('#'+i).value='');filtersUI();list()};
$('#wclose').onclick=closeWin;
$('#win').addEventListener('click',e=>{if(e.target.id==='win')closeWin()});
render();
