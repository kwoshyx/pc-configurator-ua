const LS="pcconf_v1";
let state=JSON.parse(localStorage.getItem(LS)||"null")||{sel:{}};
let cur="cpu", F={}, rates={USD:41.5,EUR:48.5,src:"запасной курс"};
const $=s=>document.querySelector(s);
const fmt=n=>Math.round(n).toLocaleString("ru-RU");
const save=()=>localStorage.setItem(LS,JSON.stringify(state));
const prod=id=>PRODUCTS.find(p=>p.id===id);
const selP=c=>state.sel[c]?prod(state.sel[c].id):null;
const icon=c=>CATS.find(x=>x.id===c).icon;
const COLORS={"Чёрный":"#111","Белый":"#fff","Серый":"#888","Серебристый":"#ccc","Коричневый":"#8b5a2b"};
const best=p=>p.offers.length?Math.min(...p.offers.map(o=>o.price)):null;

fetch("https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json").then(r=>r.json()).then(a=>{
  const g=c=>a.find(x=>x.cc===c).rate;rates={USD:g("USD"),EUR:g("EUR"),src:"НБУ"};render();}).catch(()=>{});

function power(){let s=0;for(const c in state.sel){const p=selP(c);if(p)s+=p.tdp}return s+40}
function recPSU(){return Math.ceil(power()*1.4/50)*50}
function compat(p){
  const cpu=selP("cpu"),mb=selP("mb"),ram=selP("ram"),cs=selP("case"),co=selP("cooler"),r=[];
  const a=p.attrs;
  if(p.cat==="cpu"&&mb&&a.socket!==mb.attrs.socket)r.push("Сокет "+a.socket+" ≠ "+mb.attrs.socket+" (плата)");
  if(p.cat==="mb"){if(cpu&&a.socket!==cpu.attrs.socket)r.push("Сокет платы ≠ "+cpu.attrs.socket);
    if(ram&&a.mem!==ram.attrs.mem)r.push("Плата не поддерживает "+ram.attrs.mem);
    if(cs&&FORM_RANK[a.form]>FORM_RANK[cs.attrs.form])r.push("Не помещается в корпус")}
  if(p.cat==="ram"&&mb&&a.mem!==mb.attrs.mem)r.push("Плата работает с "+mb.attrs.mem);
  if(p.cat==="case"&&mb&&FORM_RANK[mb.attrs.form]>FORM_RANK[a.form])r.push("Не вмещает плату "+mb.attrs.form);
  if(p.cat==="cooler"){if(cpu&&!a.sockets.includes(cpu.attrs.socket))r.push("Нет крепления под "+cpu.attrs.socket);
    if(cpu&&a.dissip<cpu.tdp*1.1)r.push("Слабоват для CPU ("+cpu.tdp+" Вт)")}
  if(p.cat==="cpu"&&co&&!co.attrs.sockets.includes(a.socket))r.push("Кулер не подходит по сокету");
  if(p.cat==="psu"&&power()>40&&a.watt<recPSU())r.push("Нужно ≥ "+recPSU()+" Вт");
  return r;
}
function mismatchSelected(){const w=[];
  for(const c in state.sel){const p=selP(c);if(!p)continue;compat(p).forEach(m=>w.push(p.name.split(" ").slice(0,3).join(" ")+": "+m));}
  const g=selP("gpu"),cs=selP("case");if(g&&cs&&cs.attrs.form==="Mini-ITX"&&g.attrs.len>330)w.push("Видеокарта может не влезть в mini-ITX корпус");
  return w}
function renderRates(){$("#rates").textContent=`1 USD = ${rates.USD.toFixed(2)} ₴ · 1 EUR = ${rates.EUR.toFixed(2)} ₴ (${rates.src})`}

function steps(){ $("#steps").innerHTML="<h3 style='margin:4px 4px 10px'>Комплектующие</h3>"+CATS.map(c=>{
  const p=selP(c.id),s=state.sel[c.id];
  return `<div class="step ${cur===c.id?"active":""} ${p?"done":""}" data-c="${c.id}"><div class="thumb">${c.icon}</div>
  <div><div class="t">${c.name}</div><div class="s">${p?p.name.slice(0,26)+"… · "+fmt(s.price)+" ₴":"не выбрано"}</div></div></div>`}).join("");
  document.querySelectorAll(".step").forEach(e=>e.onclick=()=>{cur=e.dataset.c;F={};$("#q").value="";render()});}

function filterDefs(){const l=PRODUCTS.filter(p=>p.cat===cur);const keys=["brand","color",...FILTER_KEYS[cur]];
  return keys.map(k=>({k,vals:[...new Set(l.map(p=>k==="brand"?p.brand:k==="color"?p.color:p.attrs[k]).filter(v=>v!==undefined))].sort()}))
  .filter(d=>d.vals.length>1)}
function filtersUI(){ $("#filters").innerHTML=filterDefs().map(d=>`<div class="fgroup"><h4>${d.k==="brand"?"Бренд":d.k==="color"?"Цвет":LABELS[d.k]||d.k}</h4>${d.vals.map(v=>
  `<label><input type="checkbox" data-k="${d.k}" data-v="${v}" ${(F[d.k]||[]).includes(String(v))?"checked":""}> ${v}</label>`).join("")}</div>`).join("");
  document.querySelectorAll("#filters input").forEach(i=>i.onchange=()=>{const a=F[i.dataset.k]=F[i.dataset.k]||[];
    i.checked?a.push(i.dataset.v):a.splice(a.indexOf(i.dataset.v),1);list()})}
function score(p){const pr=best(p);return pr?p.perf/pr*1000:0}
function bestPick(){const c=PRODUCTS.filter(p=>p.cat===cur&&p.offers.length&&compat(p).length===0);if(!c.length)return null;
  const mx=Math.max(...c.map(p=>p.perf));
  const pool=c.filter(p=>p.perf>=mx*0.55);return (pool.length?pool:c).sort((a,b)=>score(b)-score(a))[0]}
function list(){
  const q=$("#q").value.toLowerCase(),mn=+$("#pmin").value||0,mx=+$("#pmax").value||1e9;
  let items=PRODUCTS.filter(p=>p.cat===cur&&p.name.toLowerCase().includes(q));
  for(const k in F){if(!F[k].length)continue;items=items.filter(p=>F[k].includes(String(k==="brand"?p.brand:k==="color"?p.color:p.attrs[k])))}
  items=items.filter(p=>!p.offers.length||(best(p)>=mn&&best(p)<=mx));
  if($("#onlycompat").checked)items=items.filter(p=>compat(p).length===0);
  if($("#onlystock").checked)items=items.filter(p=>p.offers.some(o=>o.stock==="in"));
  const so=$("#sort").value;
  items.sort((a,b)=>{if(!a.offers.length)return 1;if(!b.offers.length)return -1;
    return so==="asc"?best(a)-best(b):so==="desc"?best(b)-best(a):so==="perf"?b.perf-a.perf:score(b)-score(a)});
  const bp=bestPick();
  $("#best").innerHTML=bp?`<div class="warn" style="background:#efe5ff">⭐ Лучший выбор для вашей сборки (цена/качество, совместимо): <b>${bp.name}</b> — от ${fmt(best(bp))} ₴ <button class="btn" id="bpb">Показать</button></div>`:"";
  if(bp)$("#bpb").onclick=e=>offers(bp,e.target);
  $("#list").innerHTML=items.length?items.map(p=>card(p,bp)).join(""):`<div class="empty">Ничего не найдено</div>`;
  document.querySelectorAll(".prod").forEach(e=>{const p=prod(e.dataset.id);e.onclick=()=>{if(p.offers.length)offers(p,e)}})}
function specsHTML(p){const o={...p.attrs};if(p.tdp)o.tdp=p.tdp;return Object.entries(o).map(([k,v])=>`<span><b>${LABELS[k]||k}:</b> ${v}</span>`).join("")}
function card(p,bp){const s=state.sel[p.cat],sel=s&&s.id===p.id,m=compat(p),na=!p.offers.length;
  const st=na?`<span class="badge b-bad">Нет в наличии везде (страницы товара нет ни в одном магазине)</span>`:
   p.offers.every(o=>o.stock==="order")?`<span class="badge b-warn">Ожидается поступление</span>`:`<span class="badge b-ok">В наличии</span>`;
  return `<div class="prod ${sel?"sel":""} ${na?"na":""} ${m.length?"bad":""}" data-id="${p.id}">
  <div class="img">${icon(p.cat)}<span class="dot" style="background:${COLORS[p.color]||"#fff"}"></span></div>
  <div><h3>${p.name}</h3><div class="specs">${specsHTML(p)}</div>${st}${bp&&bp.id===p.id?'<span class="badge b-best">Лучшее цена/качество</span>':""}
  ${m.map(x=>`<span class="badge b-bad">⚠ ${x}</span>`).join("")}${sel?`<span class="badge b-ok">Выбрано: ${s.store}</span>`:""}</div>
  <div class="price">${na?"—":`<b>от ${fmt(best(p))} ₴</b><small>${p.offers.length} магазин(а)</small>`}</div></div>`}

function offers(p,el){const r=el.getBoundingClientRect();const pop=$("#pop");
  const offs=[...p.offers].sort((a,b)=>a.price-b.price);
  pop.innerHTML=`<div class="offers" id="op"><h4>${p.name}<br><small>Магазины по возрастанию цены</small></h4>${offs.map((o,i)=>`<div class="offer">
  <div class="st">${o.store}<br><small>${o.stock==="in"?"в наличии":"ожидается"}</small></div><b>${fmt(o.price)} ₴</b>
  <a href="${o.url}" target="_blank" rel="noopener">ссылка ↗</a><button data-i="${i}">Выбрать</button></div>`).join("")}
  <div class="note">Цены ориентировочные — актуальную цену смотрите по ссылке.</div><button class="btn sec" id="cl">Закрыть</button></div>`;
  const op=$("#op");op.style.top=Math.max(70,Math.min(r.top,window.innerHeight-360))+"px";op.style.left=Math.max(8,Math.min(r.right-340,window.innerWidth-360))+"px";
  $("#cl").onclick=()=>pop.innerHTML="";
  op.querySelectorAll("button[data-i]").forEach(b=>b.onclick=()=>{const o=offs[b.dataset.i];
    state.sel[p.cat]={id:p.id,store:o.store,price:o.price,url:o.url};save();pop.innerHTML="";
    const i=CATS.findIndex(c=>c.id===cur);if(i<CATS.length-1){cur=CATS[i+1].id;F={}}render()})}

function summary(){let sum=0,items="";
  for(const c of CATS){const p=selP(c.id);if(!p)continue;const s=state.sel[c.id];sum+=s.price;
    items+=`<div class="item"><div class="img">${c.icon}</div><div class="nm">${p.name}<small>${s.store} · <a href="${s.url}" target="_blank" rel="noopener">ссылка</a></small></div>
    <div><b>${fmt(s.price)} ₴</b><div class="x" data-c="${c.id}">✕</div></div></div>`}
  const w=mismatchSelected(),pw=power(),rec=recPSU(),psu=selP("psu");
  if(psu&&psu.attrs.watt<pw*1.2)w.push(`БП ${psu.attrs.watt} Вт мал для ${pw} Вт нагрузки`);
  $("#sum").innerHTML=`<h3 style="margin-top:0">Ваша сборка</h3>${items||'<div class="empty">Выберите комплектующие</div>'}
  ${w.map(x=>`<div class="warn err">⚠ ${x}</div>`).join("")}
  <div class="tot"><div><span>⚡ Энергопотребление</span><b>~${pw} Вт</b></div><div><span>Рекоменд. БП</span><b>≥ ${rec} Вт</b></div>
  <div class="big"><span>Итого</span><span>${fmt(sum)} грн</span></div><div><span>USD</span><b>$${fmt(sum/rates.USD)}</b></div><div><span>EUR</span><b>€${fmt(sum/rates.EUR)}</b></div></div>
  <button class="btn sec" id="clr" style="margin-top:8px">Очистить сборку</button>`;
  document.querySelectorAll(".sum .x").forEach(x=>x.onclick=()=>{delete state.sel[x.dataset.c];save();render()});
  $("#clr").onclick=()=>{state={sel:{}};save();render()}}
function render(){renderRates();$("#ctitle").textContent=icon(cur)+" "+CATS.find(c=>c.id===cur).name;steps();filtersUI();list();summary()}
["q","pmin","pmax","sort","onlycompat","onlystock"].forEach(i=>{$("#"+i).oninput=list;$("#"+i).onchange=list});
$("#reset").onclick=()=>{F={};["q","pmin","pmax"].forEach(i=>$("#"+i).value="");render()};
document.addEventListener("click",e=>{if(!e.target.closest("#op")&&!e.target.closest(".prod")&&!e.target.closest("#bpb"))$("#pop").innerHTML=""});
render();
