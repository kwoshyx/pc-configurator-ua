(()=>{const W=(window.WORKER_URL||'').replace(/\/$/,'');if(!W)return;
const _f=window.fetch.bind(window);
window.fetch=function(u,o){if(typeof u==='string'&&u.startsWith('https://api.allorigins.win/raw?url='))return _f(W+'/proxy?url='+u.slice(u.indexOf('url=')+4),o);return _f(u,o)};
const _s=Storage.prototype.setItem;let t;
Storage.prototype.setItem=function(k,v){_s.call(this,k,v);if(k==='lisi4ka_extra'){clearTimeout(t);t=setTimeout(()=>{try{const p=JSON.parse(v).filter(x=>x.offers&&x.offers.length);
  if(p.length)_f(W+'/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({products:p.slice(-30)})})}catch(e){}},500)}};
})();
