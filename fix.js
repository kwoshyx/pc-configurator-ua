(()=>{
const G=(site,q)=>'https://www.google.com/search?q='+encodeURIComponent('site:'+site+' '+q);
const SITE={Telemart:'telemart.ua',Elmir:'elmir.ua',AliExpress:'aliexpress.com'};
const BAD=/\/(ua\/)?search\/\?search_que=|aliexpress\.com\/wholesale/;
for(const p of PRODUCTS){
  if(p.id==='c2'){p.name='AMD Ryzen 7 5700X (Tray)';p.price=7899;p.offers=[
    {store:'Telemart',price:7899,stock:'in',url:'https://telemart.ua/products/amd-ryzen-7-5700x-3446ghz-32mb-sam4-tray-100-000000926/'},
    {store:'Elmir',price:7899,stock:'in',url:'https://elmir.ua/processors/processor_amd_ryzen_7_5700x_s-am4_3_4ghz_32mb_tray_100-000000926.html'}];continue}
  for(const o of p.offers||[])if(BAD.test(o.url)&&SITE[o.store])o.url=G(SITE[o.store],p.name);
}
if(typeof render==='function')render();
})();
