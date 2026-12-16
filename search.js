(()=>{
if(window.__lisiSearch)return;window.__lisiSearch=1;
const SHOPS={Telemart:'https://telemart.ua/ua/search/?search_que=',Elmir:'https://elmir.ua/ua/search/?search_que=',Rozetka:'https://rozetka.com.ua/ua/search/?text=',Allo:'https://allo.ua/ua/catalogsearch/result/?q=',Comfy:'https://comfy.ua/ua/search/?q=',Brain:'https://brain.com.ua/ukr/search/?Search=',Citrus:'https://www.citrus.ua/search?query=',Foxtrot:'https://www.foxtrot.com.ua/uk/search?query='};
const PROXIES=[u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u),u=>'https://corsproxy.io/?'+encodeURIComponent(u)];
const RULES=[['ram',/ddr[345]|оперативн/i],['ssd',/\bssd\b|nvme|\bhdd\b|накопич|накопител/i],['psu',/блок живлення|блок питания|\bpsu\b|\b\d{3,4}\s?w\b/i],['mb',/материнськ|материнск|motherboard|\b[abhxz]\d{3}[a-z]?\b/i],['cooler',/кулер|охолодж|охлажд|сжо|liquid/i],['case',/корпус|\bcase\b/i],['gpu',/geforce|radeon|\brtx\b|\bgtx\b|відеокарт|видеокарт|\barc\b/i],['cpu',/ryzen|core i\d|core ultra|процессор|процесор/i]];
const TDP={cpu:90,gpu:200,mb:15,ram:8,ssd:6,cooler:6,case:5,psu:0};
const PRICE=/(\d[\d\s\u00a0\u202f]{2,8})\s*(?:₴|грн)/;
const NO=/немає в наявності|нема в наявності|нет в наличии|закінчив|знято з продаж|снят с продаж/i;
const WAIT=/очіку|ожида|під замовлення|под заказ/i;
const T=s=>new Set(s.toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter(Boolean));
function sc(a,b){let k=false;for(const x of a)if(/\d/.test(x)&&!b.has(x))return 0;let n=0;a.forEach(x=>{if(b.has(x))n++});return n/Math.max(a.size,1)}
const guess=t=>{for(const[c,rx]of RULES)if(rx.test(t))return c};
function attrs(cat,t){const a={};let m=t.match(/\b(AM4|AM5|LGA ?1700|LGA ?1851|LGA ?1200)\b/i);if(m)a.socket=m[1].toUpperCase().replace(' ','');
  m=t.match(/DDR[345]/i);if(m)a.mem=m[0].toUpperCase();m=t.match(/(\d{1,3})\s?(GB|ГБ|TB|ТБ)/i);if(m)a.cap=m[1]+' '+m[2].toUpperCase().replace('GB','ГБ').replace('TB','ТБ');
  if(cat==='psu'){m=t.match(/(\d{3,4})\s?W/i);if(m)a.watt=+m[1]}
  if(cat==='mb'||cat==='case')a.form=/itx/i.test(t)&&!/atx/i.test(t.replace(/itx/ig,''))?'Mini-ITX':/micro|\bm-?atx/i.test(t)?'Micro-ATX':'ATX';return a}
async function html(url){for(const p of PROXIES){try{const c=new AbortController(),to=setTimeout(()=>c.abort(),15000);const r=await fetch(p(url),{signal:c.signal});clearTimeout(to);if(r.ok){const t=await r.text();if(t.length>500)return t}}catch(e){}}return null}
function parse(h,base){const doc=new DOMParser().parseFromString(h,'text/html'),seen=new Set(),out=[];
  doc.querySelectorAll('a[href]').forEach(a=>{const title=a.textContent.replace(/\s+/g,' ').trim();if(title.length<8)return;let url;try{url=new URL(a.getAttribute('href'),base).href}catch(e){return}
    if(!/^https?:/.test(url)||seen.has(url))return;let n=a,price=null,txt='',img=null;
    for(let i=0;i<5&&n.parentElement;i++){n=n.parentElement;txt=n.textContent.replace(/\s+/g,' ');const m=txt.match(PRICE);if(m){price=+m[1].replace(/\D/g,'');const im=n.querySelector('img');if(im){const s=im.getAttribute('src')||im.getAttribute('data-src');if(s&&!s.startsWith('data:'))try{img=new URL(s,base).href}catch(e){}}break}}
    if(!price)return;seen.add(url);out.push({title,price,url,img,stock:NO.test(txt)?'none':WAIT.test(txt)?'order':'in'})});return out}

const KEY='lisi4ka_extra';
const LOCAL=(()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){return[]}})();
const ALL=[...LOCAL];
function addToDB(p){if(BYID[p.id])return;p.offers=p.offers||[];p.attrs=p.attrs||{};if(!p.color||p.color==='—')p.color='Не указан';p.brand=p.brand||p.name.split(' ')[0];
  p.minp=minp(p);(DB[p.cat]=DB[p.cat]||[]).push(p);BYID[p.id]=p;delete FAC[p.cat]}
const _load=load;
window.load=function(c){return _load(c).then(a=>{ALL.filter(p=>p.cat===c).forEach(addToDB);return a})};
fetch('catalog.json?'+Math.floor(Date.now()/60000)).then(r=>r.ok?r.json():null).then(j=>{if(!j)return;(j.products||[]).forEach(p=>{if(!ALL.some(x=>x.id===p.id))ALL.push(p)});
  Object.keys(DB).forEach(c=>ALL.filter(p=>p.cat===c).forEach(addToDB))}).catch(()=>{});

function stat(msg){let s=document.getElementById('lstat');if(!s){s=document.createElement('div');s.id='lstat';s.className='warn';document.getElementById('best').before(s)}s.innerHTML=msg;s.style.display=msg?'block':'none'}
let busy=false;
async function liveAdd(q){if(busy)return;busy=true;
  try{
    const names=Object.keys(SHOPS),report={};let done=0,added=0,merged=0;
    stat('⏳ Загружаю базу…');await loadAll();
    const all=CATS.flatMap(c=>DB[c.id]||[]);all.forEach(p=>{if(!p._t)p._t=T(p.name)});
    const qs=T(q);
    stat('⏳ Ищу «'+esc(q)+'» в магазинах… 0/'+names.length);
    await Promise.all(names.map(async store=>{
      try{
        const h=await html(SHOPS[store]+encodeURIComponent(q));
        if(!h){report[store]='нет ответа';return}
        const cands=parse(h,SHOPS[store]);let ok=0;
        for(const c of cands.slice(0,15)){
          if(c.stock==='none')continue;const ts=T(c.title);if(sc(qs,ts)<0.5)continue;const cat=guess(c.title);if(!cat)continue;ok++;
          const off={store,price:c.price,url:c.url,stock:c.stock==='order'?'order':'in',img:c.img};
          const hit=all.find(p=>p.cat===cat&&sc(p._t,ts)>=.85&&sc(ts,p._t)>=.85);
          if(hit){if(!hit.offers.some(o=>o.store===store)){hit.offers.push(off);hit.minp=minp(hit);merged++;const ex=LOCAL.find(x=>x.id===hit.id);if(ex)ex.offers=hit.offers}continue}
          const id='u'+[...c.title].reduce((a,ch)=>(a*31+ch.charCodeAt(0))>>>0,7).toString(36);
          if(BYID[id]){if(!BYID[id].offers.some(o=>o.store===store)){BYID[id].offers.push(off);BYID[id].minp=minp(BYID[id]);merged++}continue}
          const p={id,cat,name:c.title,brand:c.title.split(' ')[0],color:'Не указан',tdp:TDP[cat],perf:50,attrs:attrs(cat,c.title),img:c.img,offers:[off]};
          p._t=ts;addToDB(p);all.push(p);LOCAL.push(p);ALL.push(p);added++}
        report[store]=cands.length+' найд., '+ok+' подошло';
      }catch(e){report[store]='ошибка: '+e.message}
      finally{done++;stat('⏳ Ищу «'+esc(q)+'» в магазинах… '+done+'/'+names.length)}
    }));
    CATS.forEach(c=>(DB[c.id]||[]).forEach(p=>{if(p.offers)p.offers.sort((a,b)=>a.price-b.price)}));
    localStorage.setItem(KEY,JSON.stringify(LOCAL.map(p=>{const{_t,minp:_m,...r}=p;return r})));
    const rep=Object.entries(report).map(([k,v])=>k+': '+v).join(' · ');
    stat((added+merged?'✅ Добавлено: '+added+' нов. товаров, '+merged+' нов. предложений.':'❌ Ничего не найдено в магазинах.')+"<br><small style='color:var(--mut)'>"+rep+'</small>');
  }catch(e){stat('❌ Ошибка поиска: '+esc(e.message))}
  finally{busy=false;list()}
}
const gUrl=q=>'https://www.google.com/search?q='+encodeURIComponent(q+' купить в Украине');
const _list=list;
window.list=function(){const n=_list();const q=document.getElementById('q').value.trim(),box=document.getElementById('list');
  box.querySelectorAll(':scope>.warn').forEach(w=>w.remove());if(!q)return n;
  box.insertAdjacentHTML('beforeend',`<div class='warn'>Нет нужного товара? <a target='_blank' rel='noopener' href='${gUrl(q)}'>🔎 Искать в Google «${esc(q)} купить в Украине»</a> <button class='btn' id='lAdd'>➕ Найти в магазинах и добавить в базу</button></div>`);
  document.getElementById('lAdd').onclick=()=>liveAdd(q);return n};
const _open=openWin;
window.openWin=async function(c,q){stat('');const n=await _open(c,q);if(!c&&q&&n===0)liveAdd(q);return n};
})();
