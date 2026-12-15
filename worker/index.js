const HOSTS=['telemart.ua','elmir.ua','rozetka.com.ua','allo.ua','comfy.ua','brain.com.ua','www.citrus.ua','www.foxtrot.com.ua'];
const CATS=['cpu','mb','cooler','ram','gpu','ssd','psu','case'];
const REPO='kwoshyx/pc-configurator-ua';
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';

export default{
  async fetch(req,env){
    const allow=env.ALLOWED_ORIGIN||'https://kwoshyx.github.io';
    const origin=req.headers.get('Origin')||'';
    const okOrigin=origin===allow||origin.startsWith('http://localhost')||origin.startsWith('http://127.0.0.1');
    const cors={'Access-Control-Allow-Origin':okOrigin?origin:allow,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'};
    if(req.method==='OPTIONS')return new Response(null,{headers:cors});
    const url=new URL(req.url);
    try{
      if(url.pathname==='/proxy'){
        const t=new URL(url.searchParams.get('url')||'');
        if(!HOSTS.includes(t.hostname))return new Response('forbidden host',{status:403,headers:cors});
        const r=await fetch(t.href,{headers:{'User-Agent':UA,'Accept-Language':'uk-UA,uk;q=0.9,ru;q=0.8'},cf:{cacheTtl:600,cacheEverything:true}});
        return new Response(await r.text(),{status:r.status,headers:{...cors,'Content-Type':'text/html; charset=utf-8'}});
      }
      if(url.pathname==='/save'&&req.method==='POST'){
        if(!okOrigin)return new Response('forbidden origin',{status:403,headers:cors});
        if(!env.GITHUB_TOKEN)return json({error:'GITHUB_TOKEN secret is not set'},500,cors);
        const raw=await req.text();
        if(raw.length>200000)return json({error:'too large'},413,cors);
        const items=clean(JSON.parse(raw).products);
        if(!items.length)return json({ok:true,added:0},200,cors);
        return json(await saveCatalog(items,env),200,cors);
      }
    }catch(e){return json({error:String(e)},500,cors)}
    return new Response('Lisi4ka worker OK',{headers:cors});
  }
};

function json(o,s,h){return new Response(JSON.stringify(o),{status:s,headers:{...h,'Content-Type':'application/json'}})}

function clean(list){
  if(!Array.isArray(list))return[];
  const out=[];
  for(const p of list.slice(0,30)){
    if(!p||typeof p.id!=='string'||!/^u[a-z0-9]{1,12}$/.test(p.id))continue;
    if(!CATS.includes(p.cat)||typeof p.name!=='string'||p.name.length>200)continue;
    const offers=(Array.isArray(p.offers)?p.offers:[]).slice(0,10).filter(o=>{
      try{return typeof o.store==='string'&&Number.isFinite(o.price)&&o.price>0&&o.price<2e6&&HOSTS.includes(new URL(o.url).hostname)}catch(e){return false}
    }).map(o=>({store:String(o.store).slice(0,20),price:Math.round(o.price),url:o.url,stock:o.stock==='order'?'order':'in',img:typeof o.img==='string'&&o.img.startsWith('http')?o.img:null}));
    if(!offers.length)continue;
    out.push({id:p.id,cat:p.cat,name:p.name,brand:String(p.brand||p.name.split(' ')[0]).slice(0,40),color:'—',tdp:Number(p.tdp)||0,perf:50,attrs:(p.attrs&&typeof p.attrs==='object')?p.attrs:{},img:offers[0].img,offers});
  }
  return out;
}

async function gh(path,env,opt={}){
  return fetch('https://api.github.com/repos/'+REPO+path,{...opt,headers:{'Authorization':'Bearer '+env.GITHUB_TOKEN,'User-Agent':'lisi4ka-worker','Accept':'application/vnd.github+json',...(opt.headers||{})}});
}

async function saveCatalog(items,env,retry=1){
  let sha,cat={products:[]};
  const g=await gh('/contents/catalog.json?ref=main',env);
  if(g.ok){const j=await g.json();sha=j.sha;cat=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\n/g,'')),c=>c.charCodeAt(0))))}
  else if(g.status!==404)throw new Error('github get '+g.status);
  let added=0;
  for(const it of items){
    const hit=cat.products.find(p=>p.id===it.id);
    if(!hit){cat.products.push(it);added++;continue}
    for(const o of it.offers)if(!hit.offers.some(x=>x.store===o.store))hit.offers.push(o);
  }
  cat.products.forEach(p=>p.offers.sort((a,b)=>a.price-b.price));
  const body=JSON.stringify({message:'Add products from site search',branch:'main',sha,content:btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(cat,null,1))))});
  const r=await gh('/contents/catalog.json',env,{method:'PUT',body,headers:{'Content-Type':'application/json'}});
  if(r.status===409&&retry>0)return saveCatalog(items,env,retry-1);
  if(!r.ok)throw new Error('github put '+r.status);
  return{ok:true,added};
}
