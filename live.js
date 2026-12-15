['fix.js','config.js','search.js','worker-client.js'].forEach(f=>{const s=document.createElement('script');s.src=f;s.async=false;document.head.appendChild(s)});
(async()=>{
  let changed=false;
  try{const c=await (await fetch('catalog.json?'+Date.now())).json();
    for(const p of (c.products||[])){if(PRODUCTS.some(x=>x.id===p.id))continue;
      PRODUCTS.push(Object.assign({brand:p.name.split(' ')[0],color:'—',tdp:0,perf:50,attrs:{},offers:[],stock:'in'},p));changed=true}}catch(e){}
  try{const d=await (await fetch('prices.json?'+Date.now())).json();
    for(const p of PRODUCTS){const l=d.items&&d.items[p.id];if(l){p.offers=l.map(o=>({...o}));if(l.length&&l[0].img)p.img=l.find(o=>o.img).img;changed=true}}
    document.getElementById('rates').insertAdjacentText('beforeend',' · цены обновлены '+new Date(d.updated).toLocaleString('ru-RU'))}catch(e){}
  if(changed)render();
})();
