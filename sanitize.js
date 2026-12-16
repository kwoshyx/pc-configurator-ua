(()=>{
const FLOOR={cpu:800,mb:900,ram:400,gpu:2500,ssd:400,psu:400,case:350,cooler:150};
const _l=window.load;
window.load=function(c){return _l(c).then(a=>{
  if(a.__clean)return a;a.__clean=true;
  const cnt={};
  a.forEach(p=>{if(p.img)cnt[p.img]=(cnt[p.img]||0)+1;(p.offers||[]).forEach(o=>{if(o.img)cnt[o.img]=(cnt[o.img]||0)+1})});
  const bad=new Set(Object.keys(cnt).filter(u=>cnt[u]>=5));
  const keep=a.filter(p=>{
    p.offers=(p.offers||[]).filter(o=>o.price>=(FLOOR[c]||0));
    if(bad.has(p.img))p.img='';
    p.offers.forEach(o=>{if(bad.has(o.img))o.img=''});
    p.minp=minp(p);
    return p.offers.length>0;
  });
  a.length=0;keep.forEach(p=>a.push(p));
  delete FAC[c];
  return a;
})};
})();
