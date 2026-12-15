fetch('prices.json?'+Date.now()).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{
  for(const p of PRODUCTS){const l=d.items&&d.items[p.id];if(l){p.offers=l.map(o=>({...o}));p.live=true}}
  document.getElementById('rates').insertAdjacentText('beforeend',' · цены магазинов обновлены '+new Date(d.updated).toLocaleString('ru-RU'));
  render();
}).catch(()=>{});
