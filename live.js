const SEARCH_URL={Telemart:'https://telemart.ua/ua/search/?search_que=',Elmir:'https://elmir.ua/ua/search/?search_que=',Rozetka:'https://rozetka.com.ua/ua/search/?text=',Foxtrot:'https://www.foxtrot.com.ua/uk/search?query='};
const _load=load;
load=function(c){return _load(c).then(a=>{a.forEach(p=>p.offers.forEach(o=>{if(!o.url)o.url=(SEARCH_URL[o.store]||SEARCH_URL.Telemart)+encodeURIComponent(p.mpn||p.name)}));return a})};
