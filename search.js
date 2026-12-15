(()=>{
const SHOPS={Telemart:'https://telemart.ua/ua/search/?search_que=',Elmir:'https://elmir.ua/ua/search/?search_que=',Rozetka:'https://rozetka.com.ua/ua/search/?text=',Allo:'https://allo.ua/ua/catalogsearch/result/?q=',Comfy:'https://comfy.ua/ua/search/?q=',Brain:'https://brain.com.ua/ukr/search/?Search=',Citrus:'https://www.citrus.ua/search?query=',Foxtrot:'https://www.foxtrot.com.ua/uk/search?query='};
const PROXIES=[u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u),u=>'https://corsproxy.io/?'+encodeURIComponent(u)];
const RULES=[['ram',/ddr[345]|оперативн/i],['ssd',/\bssd\b|nvme|\bhdd\b|накопич|накопител/i],['psu',/блок живлення|блок питания|\bpsu\b|\b\d{3,4}\s?w\b/i],['mb',/материнськ|материнск|motherboard|\b[abhxz]\d{3}[a-z]?\b/i],['cooler',/кулер|охолодж|охлажд|сжо|liquid/i],['case',/корпус|\bcase\b/i],['gpu',/geforce|radeon|\brtx\b|\bgtx\b|відеокарт|видеокарт|\barc\b/i],['cpu',/ryzen|core i\d|core ultra|процессор|процесор/i]];
const TDP={cpu:90,gpu:200,mb:15,ram:8,ssd:6,cooler:6,case:5,psu:0};
const PRICE=/(\d[\d\s\u00a0\u202f]{2,8})\s*(?:₴|грн)/;
const NO=/немає в наявності|нема в наявності|нет в наличии|закінчив|знято з продаж|снят с продаж/i;
const WAIT=/очіку|ожида|під замовлення|под заказ/i;
const toks=s=>s.toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter(Boolean);
function score(q,t){const a=new Set(toks(q)),b=new Set(toks(t));const key=[...a].filter(x=>/\d/.test(x));if(key.some(k=>!b.has(k)))return 0;let n=0;a.forEach(x=>{if(b.has(x))n++});return n/Math.max(a.size,1)}
const guess=t=>{for(const[c,rx]of RULES)if(rx.test(t))return c};
function attrs(cat,t){const a={};let m=t.match(/\b(AM4|AM5|LGA ?1700|LGA ?1851|LGA ?1200)\b/i);if(m)a.socket=m[1].toUpperCase().replace(' ','');
  m=t.match(/DDR[345]/i);if(m)a.mem=m[0].toUpperCase();m=t.match(/(\d{1,3})\s?(GB|ГБ|TB|ТБ)/i);if(m)a.cap=m[1]+' '+m[2].toUpperCase().replace('GB','ГБ').replace('TB','ТБ');
  if(cat==='psu'){m=t.match(/(\d{3,4})\s?W/i);if(m)a.watt=+m[1]}
  if(cat==='mb'||cat==='case')a.form=/itx/i.test(t)&&!/atx/i.test(t.replace(/itx/ig,''))?'Mini-ITX':/micro|\bm-?atx/i.test(t)?'Micro-ATX':'ATX';return a}
async function html(url){for(const p of PROXIES){try{const c=new AbortController(),to=setTimeout(()=>c.abort(),15000);const r=await fetch(p(url),{signal:c.signal});clearTimeout(to);if(r.ok){const t=await r.text();if(t.length>500)return t}}catch(e){}}return null}
function parse(h,base){const doc=new DOMParser().parseFromString(h,'text/html'),seen=new Set(),out=[];
  doc.querySelectorAll('a[href]').forEach(a=>{const title=a.textContent.replace(/\s+/g,' ').trim();if(title.length<12)return;let url;try{url=new URL(a.getAttribute('href'),base).href}catch(e){return}
    if(seen.has(url))return;let n=a,price=null,txt='',img=null;
    for(let i=0;i<4&&n.parentElement;i++){n=n.parentElement;txt=n.textContent.replace(/\s+/g,' ');const m=txt.match(PRICE);if(m){price=+m[1].replace(/\D/g,'');const im=n.querySelector('img');if(im){const s=im.getAttribute('src')||im.getAttribute('data-src');if(s&&!s.startsWith('data:'))try{img=new URL(s,base).href}catch(e){}}break}}
    if(!price)return;seen.add(url);out.push({title,price,url,img,stock:NO.test(txt)?'none':WAIT.test(txt)?'order':'in'})});return out}
const KEY='lisi4ka_extra';
const extra=()=>JSON.parse(localStorage.getItem(KEY)||'[]');
function stat(msg){let s=document.getElementById('lstat');if(!s){s=document.createElement('div');s.id='lstat';s.className='warn';document.getElementById('best').before(s)}s.innerHTML=msg;s.style.display=msg?'block':'none'}
let busy=false;
async function liveAdd(q){if(busy)return;busy=true;let added=0,merged=0,done=0;const names=Object.keys(SHOPS);const saved=extra();
  stat('⏳ Ищу «'+esc(q)+'» в магазинах… 0/'+names.length);
  await Promise.all(names.map(async store=>{const h=await html(SHOPS[store]+encodeURIComponent(q));done++;stat('⏳ Ищу «'+esc(q)+'» в магазинах… '+done+'/'+names.length);if(!h)return;
    for(const c of parse(h,SHOPS[store]).slice(0,12)){if(c.stock==='none'||score(q,c.title)<0.5)continue;const cat=guess(c.title);if(!cat)continue;
      const off={store,price:c.price,url:c.url,stock:c.stock,img:c.img};
      const hit=PRODUCTS.find(p=>score(p.name,c.title)>=.85&&score(c.title,p.name)>=.85);
      if(hit){if(!hit.offers.some(o=>o.store===store)){hit.offers.push(off);merged++;const ex=saved.find(x=>x.id===hit.id);if(ex)ex.offers=hit.offers}continue}
      let id='u'+[...c.title].reduce((a,ch)=>(a*31+ch.charCodeAt(0))>>>0,7).toString(36);
      const p={id,cat,name:c.title,brand:c.title.split(' ')[0],color:'—',tdp:TDP[cat],perf:50,attrs:attrs(cat,c.title),img:c.img,offers:[off],stock:'in'};
      PRODUCTS.push(p);saved.push(p);added++}}));
  PRODUCTS.forEach(p=>p.offers&&p.offers.sort((a,b)=>a.price-b.price));
  localStorage.setItem(KEY,JSON.stringify(saved));busy=false;
  stat(added+merged?'✅ Добавлено в базу: '+added+' нов. товаров, '+merged+' нов. предложений. Если товар в другой категории — откройте её или глобальный поиск.':'❌ Магазины ничего не вернули (возможно, блокировка или нет товара). Попробуйте Google.');
  list()}
const gUrl=q=>'https://www.google.com/search?q='+encodeURIComponent(q+' купить в Украине');
const _list=list;
window.list=function(){_list();const q=document.getElementById('q').value.trim(),box=document.getElementById('list');
  box.querySelectorAll(':scope>.warn').forEach(w=>w.remove());if(!q)return;
  box.insertAdjacentHTML('beforeend',`<div class='warn'>Не нашли нужный товар? <a style='color:var(--pink)' target='_blank' rel='noopener' href='${gUrl(q)}'>🔎 Искать в Google: «${esc(q)} купить в Украине»</a> <button class='btn' id='lAdd'>➕ Найти в магазинах и добавить в базу</button></div>`);
  document.getElementById('lAdd').onclick=()=>liveAdd(q)};
['q','pmin','pmax','sort','onlycompat','onlystock'].forEach(i=>{const e=document.getElementById(i);e.oninput=window.list;e.onchange=window.list});
const _open=openWin;
window.openWin=function(c,q){stat('');_open(c,q);if(!c&&q&&!document.querySelector('#list .prod')){window.open(gUrl(q),'_blank');liveAdd(q)}};
const ex=extra();let n=0;ex.forEach(p=>{if(!PRODUCTS.some(x=>x.id===p.id)){PRODUCTS.push(p);n++}});if(n)render();
})();
