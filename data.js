const ICONS={
cpu:"<rect x='6' y='6' width='12' height='12' rx='2'/><rect x='9.5' y='9.5' width='5' height='5'/><path d='M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3'/>",
mb:"<rect x='3' y='3' width='18' height='18' rx='2'/><rect x='6' y='6' width='6' height='6'/><path d='M15 6h3M15 9h3M6 15h12M6 18h8'/>",
cooler:"<circle cx='12' cy='12' r='9'/><circle cx='12' cy='12' r='1.5'/><path d='M12 10.5C12 6 14 5 16 6M13.5 12C18 12 19 14 18 16M12 13.5C12 18 10 19 8 18M10.5 12C6 12 5 10 6 8'/>",
ram:"<rect x='2' y='8' width='20' height='8' rx='1.5'/><path d='M5 11h2v2H5zM10 11h2v2h-2zM15 11h2v2h-2zM6 16v2M10 16v2M14 16v2M18 16v2'/>",
gpu:"<rect x='2' y='6' width='20' height='11' rx='2'/><circle cx='8' cy='11.5' r='3'/><circle cx='16' cy='11.5' r='3'/><path d='M5 17v2M19 17v2'/>",
ssd:"<rect x='3' y='7' width='18' height='10' rx='2'/><path d='M7 12h2M11 12h2M15 12h2'/>",
psu:"<rect x='3' y='5' width='18' height='14' rx='2'/><path d='M13 8l-3 4h4l-3 4'/>",
case:"<rect x='6' y='2' width='12' height='20' rx='2'/><circle cx='12' cy='9' r='2.5'/><path d='M9 16h6M9 19h6'/>"};
const CATS=[
 {id:'cpu',name:'Процессор'},{id:'mb',name:'Материнская плата'},{id:'cooler',name:'Охлаждение CPU'},{id:'ram',name:'Оперативная память'},
 {id:'gpu',name:'Видеокарта'},{id:'ssd',name:'SSD / накопитель'},{id:'psu',name:'Блок питания'},{id:'case',name:'Корпус'}
].map(c=>({...c,svg:ICONS[c.id]}));
const LABELS={socket:'Сокет',line:'Линейка',freq:'Частота',pack:'Комплект',chip:'Чипсет / чип',mem:'Тип памяти',form:'Форм-фактор',cap:'Объём',speed:'Частота памяти',kit:'Набор',
 vram:'Видеопамять',vendor:'Производитель чипа',iface:'Интерфейс',watt:'Мощность, Вт',cert:'Сертификат 80+',type:'Тип',wifi:'Wi-Fi',tdp:'Потребление, Вт',color:'Цвет',rgb:'RGB-подсветка',mpn:'Код',brand:'Бренд'};
const FORM_RANK={'Mini-ITX':1,'Micro-ATX':2,'ATX':3};
const FILTER_KEYS={cpu:['socket','line','pack'],mb:['socket','chip','mem','form','wifi'],cooler:['type'],ram:['mem','cap','speed','kit'],gpu:['vendor','chip','vram'],ssd:['iface','cap'],psu:['watt','cert'],case:['form']};
