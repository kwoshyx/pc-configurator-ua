// Цены ОРИЕНТИРОВОЧНЫЕ (грн). Для реальных — задайте offers:[{store,price,url,stock}] у товара.
const STORES = {
  Telemart: q => "https://telemart.ua/ua/search/?search_que=" + encodeURIComponent(q),
  Elmir: q => "https://elmir.ua/ua/search/?search_que=" + encodeURIComponent(q),
  AliExpress: q => "https://aliexpress.com/wholesale?SearchText=" + encodeURIComponent(q)
};
const CATS = [
  {id:"cpu", name:"Процессор", icon:"🧠"},
  {id:"mb", name:"Материнская плата", icon:"🔌"},
  {id:"cooler", name:"Охлаждение CPU", icon:"❄️"},
  {id:"ram", name:"Оперативная память", icon:"💾"},
  {id:"gpu", name:"Видеокарта", icon:"🎮"},
  {id:"ssd", name:"SSD / накопитель", icon:"💽"},
  {id:"psu", name:"Блок питания", icon:"⚡"},
  {id:"case", name:"Корпус", icon:"🖥️"}
];
const LABELS = {socket:"Сокет",cores:"Ядра/потоки",chip:"Чипсет / чип",mem:"Тип памяти",form:"Форм-фактор",cap:"Объём",speed:"Частота",
  vram:"Видеопамять",vendor:"Производитель чипа",iface:"Интерфейс",watt:"Мощность, Вт",cert:"Сертификат 80+",type:"Тип",sockets:"Сокеты",
  dissip:"Рассеивание, Вт",freq:"Частота, ГГц",tdp:"Потребление, Вт",len:"Длина GPU, мм",fans:"Вентиляторы",modular:"Модульный",wifi:"Wi-Fi",kit:"Комплект"};
const FORM_RANK = {"Mini-ITX":1,"Micro-ATX":2,"ATX":3};
const FILTER_KEYS = {cpu:["socket","cores","vendor"], mb:["socket","chip","mem","form","wifi"], cooler:["type"],
  ram:["mem","cap","speed","kit"], gpu:["vendor","chip","vram"], ssd:["iface","cap"], psu:["watt","cert","modular"], case:["form"]};
const RAW = [
 ["cpu","c1","AMD","AMD Ryzen 5 5600",4300,65,62,"Серебристый",{socket:"AM4",cores:"6/12",vendor:"AMD",freq:"3.5–4.4"}],
 ["cpu","c2","AMD","AMD Ryzen 5 5700X",5600,65,68,"Серебристый",{socket:"AM4",cores:"8/16",vendor:"AMD",freq:"3.4–4.6"}],
 ["cpu","c3","AMD","AMD Ryzen 7 5800X3D",11200,105,85,"Серебристый",{socket:"AM4",cores:"8/16",vendor:"AMD",freq:"3.4–4.5"}],
 ["cpu","c4","AMD","AMD Ryzen 5 7500F",7300,65,78,"Серебристый",{socket:"AM5",cores:"6/12",vendor:"AMD",freq:"3.7–5.0"}],
 ["cpu","c5","AMD","AMD Ryzen 7 7800X3D",19500,120,100,"Серебристый",{socket:"AM5",cores:"8/16",vendor:"AMD",freq:"4.2–5.0"}],
 ["cpu","c6","AMD","AMD Ryzen 9 7950X",23500,170,110,"Серебристый",{socket:"AM5",cores:"16/32",vendor:"AMD",freq:"4.5–5.7"}],
 ["cpu","c7","Intel","Intel Core i3-12100F",3600,58,45,"Серебристый",{socket:"LGA1700",cores:"4/8",vendor:"Intel",freq:"3.3–4.3"}],
 ["cpu","c8","Intel","Intel Core i5-12400F",5300,65,62,"Серебристый",{socket:"LGA1700",cores:"6/12",vendor:"Intel",freq:"2.5–4.4"}],
 ["cpu","c9","Intel","Intel Core i5-13400F",8200,65,72,"Серебристый",{socket:"LGA1700",cores:"10/16",vendor:"Intel",freq:"2.5–4.6"}],
 ["cpu","c10","Intel","Intel Core i7-14700K",19800,125,105,"Серебристый",{socket:"LGA1700",cores:"20/28",vendor:"Intel",freq:"3.4–5.6"}],
 ["cpu","c11","AMD","AMD Ryzen 9 9950X3D",39000,170,130,"Серебристый",{socket:"AM5",cores:"16/32",vendor:"AMD",freq:"4.3–5.7"},"order"],
 ["mb","m1","MSI","MSI B450M PRO-VDH MAX",2500,10,40,"Чёрный",{socket:"AM4",chip:"B450",mem:"DDR4",form:"Micro-ATX",wifi:"Нет"}],
 ["mb","m2","Gigabyte","Gigabyte B550M DS3H",3500,12,55,"Чёрный",{socket:"AM4",chip:"B550",mem:"DDR4",form:"Micro-ATX",wifi:"Нет"}],
 ["mb","m3","ASUS","ASUS TUF GAMING B550-PLUS WIFI II",5900,15,72,"Чёрный",{socket:"AM4",chip:"B550",mem:"DDR4",form:"ATX",wifi:"Есть"}],
 ["mb","m4","ASRock","ASRock B650M-HDV/M.2",4600,15,60,"Чёрный",{socket:"AM5",chip:"B650",mem:"DDR5",form:"Micro-ATX",wifi:"Нет"}],
 ["mb","m5","MSI","MSI MAG B650 TOMAHAWK WIFI",8900,18,85,"Чёрный",{socket:"AM5",chip:"B650",mem:"DDR5",form:"ATX",wifi:"Есть"}],
 ["mb","m6","ASUS","ASUS ROG STRIX X670E-F GAMING WIFI",14500,20,100,"Чёрный",{socket:"AM5",chip:"X670E",mem:"DDR5",form:"ATX",wifi:"Есть"}],
 ["mb","m7","Gigabyte","Gigabyte H610M S2H V2",2900,10,40,"Чёрный",{socket:"LGA1700",chip:"H610",mem:"DDR4",form:"Micro-ATX",wifi:"Нет"}],
 ["mb","m8","MSI","MSI PRO B760M-A WIFI DDR4",5200,12,62,"Чёрный",{socket:"LGA1700",chip:"B760",mem:"DDR4",form:"Micro-ATX",wifi:"Есть"}],
 ["mb","m9","ASUS","ASUS PRIME Z790-P WIFI",9800,18,85,"Чёрный",{socket:"LGA1700",chip:"Z790",mem:"DDR5",form:"ATX",wifi:"Есть"}],
 ["mb","m10","Gigabyte","Gigabyte B550I AORUS PRO AX",6900,15,70,"Чёрный",{socket:"AM4",chip:"B550",mem:"DDR4",form:"Mini-ITX",wifi:"Есть"}],
 ["mb","m11","ASUS","ASUS ROG CROSSHAIR X870E HERO",25000,25,120,"Чёрный",{socket:"AM5",chip:"X870E",mem:"DDR5",form:"ATX",wifi:"Есть"},"order"],
 ["cooler","k1","DeepCool","DeepCool AG400",950,3,50,"Чёрный",{type:"Башенный",sockets:"AM4, AM5, LGA1700",dissip:150}],
 ["cooler","k2","Thermalright","Thermalright Peerless Assassin 120 SE",1500,4,75,"Чёрный",{type:"Башенный",sockets:"AM4, AM5, LGA1700",dissip:245}],
 ["cooler","k3","Noctua","Noctua NH-D15",4900,6,90,"Коричневый",{type:"Башенный",sockets:"AM4, AM5, LGA1700",dissip:250}],
 ["cooler","k4","Arctic","Arctic Liquid Freezer III 360",5200,12,100,"Чёрный",{type:"СЖО 360 мм",sockets:"AM4, AM5, LGA1700",dissip:300}],
 ["cooler","k5","DeepCool","DeepCool LE520 240 ARGB",2700,10,70,"Чёрный",{type:"СЖО 240 мм",sockets:"AM4, AM5, LGA1700",dissip:220}],
 ["ram","r1","Kingston","Kingston FURY Beast 16GB (2x8) DDR4-3200",1700,5,50,"Чёрный",{mem:"DDR4",cap:"16 ГБ",speed:"3200 МГц",kit:"2x8"}],
 ["ram","r2","Patriot","Patriot Viper Steel 32GB (2x16) DDR4-3600",2900,6,70,"Серый",{mem:"DDR4",cap:"32 ГБ",speed:"3600 МГц",kit:"2x16"}],
 ["ram","r3","G.Skill","G.Skill Ripjaws V 16GB (2x8) DDR4-3600 White",2100,5,55,"Белый",{mem:"DDR4",cap:"16 ГБ",speed:"3600 МГц",kit:"2x8"}],
 ["ram","r4","Kingston","Kingston FURY Beast 32GB (2x16) DDR5-5600",4600,8,80,"Чёрный",{mem:"DDR5",cap:"32 ГБ",speed:"5600 МГц",kit:"2x16"}],
 ["ram","r5","Corsair","Corsair Vengeance RGB 32GB (2x16) DDR5-6000",5600,9,92,"Белый",{mem:"DDR5",cap:"32 ГБ",speed:"6000 МГц",kit:"2x16"}],
 ["ram","r6","G.Skill","G.Skill Trident Z5 RGB 64GB (2x32) DDR5-6400",11500,12,105,"Чёрный",{mem:"DDR5",cap:"64 ГБ",speed:"6400 МГц",kit:"2x32"}],
 ["gpu","g1","Intel","Intel Arc A580 8GB",8400,185,50,"Чёрный",{vendor:"Intel",chip:"Arc A580",vram:"8 ГБ",len:260}],
 ["gpu","g2","NVIDIA","MSI GeForce RTX 3050 VENTUS 2X 6GB",8700,70,42,"Чёрный",{vendor:"NVIDIA",chip:"RTX 3050",vram:"6 ГБ",len:235}],
 ["gpu","g3","NVIDIA","Gigabyte GeForce RTX 4060 WINDFORCE OC 8GB",13500,115,72,"Чёрный",{vendor:"NVIDIA",chip:"RTX 4060",vram:"8 ГБ",len:282}],
 ["gpu","g4","AMD","Sapphire Radeon RX 7600 XT PULSE 16GB",14500,190,75,"Чёрный",{vendor:"AMD",chip:"RX 7600 XT",vram:"16 ГБ",len:280}],
 ["gpu","g5","NVIDIA","ASUS DUAL GeForce RTX 4070 SUPER 12GB White",30500,220,110,"Белый",{vendor:"NVIDIA",chip:"RTX 4070 SUPER",vram:"12 ГБ",len:267}],
 ["gpu","g6","AMD","XFX Radeon RX 7800 XT Speedster MERC 16GB",25500,263,108,"Чёрный",{vendor:"AMD",chip:"RX 7800 XT",vram:"16 ГБ",len:322}],
 ["gpu","g7","NVIDIA","MSI GeForce RTX 4090 SUPRIM X 24GB",98000,450,200,"Чёрный",{vendor:"NVIDIA",chip:"RTX 4090",vram:"24 ГБ",len:336}],
 ["gpu","g8","NVIDIA","ASUS ROG Astral GeForce RTX 5090 32GB",0,575,0,"Чёрный",{vendor:"NVIDIA",chip:"RTX 5090",vram:"32 ГБ",len:357},"none"],
 ["ssd","s1","Kingston","Kingston NV2 500GB M.2 NVMe",1400,4,45,"Чёрный",{iface:"M.2 NVMe PCIe 4.0",cap:"500 ГБ"}],
 ["ssd","s2","Kingston","Kingston NV3 1TB M.2 NVMe",2400,5,60,"Чёрный",{iface:"M.2 NVMe PCIe 4.0",cap:"1 ТБ"}],
 ["ssd","s3","WD","WD Black SN770 1TB",3000,6,75,"Чёрный",{iface:"M.2 NVMe PCIe 4.0",cap:"1 ТБ"}],
 ["ssd","s4","Samsung","Samsung 990 PRO 2TB",8300,8,110,"Чёрный",{iface:"M.2 NVMe PCIe 4.0",cap:"2 ТБ"}],
 ["ssd","s5","Crucial","Crucial MX500 1TB 2.5\"",3100,3,40,"Чёрный",{iface:"SATA III 2.5\"",cap:"1 ТБ"}],
 ["ssd","s6","Seagate","Seagate Barracuda 2TB HDD",2200,6,15,"Чёрный",{iface:"SATA III HDD",cap:"2 ТБ"}],
 ["psu","p1","Chieftec","Chieftec Chief 500W",1300,0,40,"Чёрный",{watt:500,cert:"80+ Standard",modular:"Нет"}],
 ["psu","p2","DeepCool","DeepCool PK550D 550W",1800,0,55,"Чёрный",{watt:550,cert:"80+ Bronze",modular:"Нет"}],
 ["psu","p3","Seasonic","Seasonic S12III 650W",2900,0,70,"Чёрный",{watt:650,cert:"80+ Bronze",modular:"Нет"}],
 ["psu","p4","MSI","MSI MAG A750GL PCIE5 750W",4000,0,85,"Чёрный",{watt:750,cert:"80+ Gold",modular:"Полный"}],
 ["psu","p5","Corsair","Corsair RM850e 850W White",5900,0,95,"Белый",{watt:850,cert:"80+ Gold",modular:"Полный"}],
 ["psu","p6","be quiet!","be quiet! Dark Power 13 1000W",9800,0,110,"Чёрный",{watt:1000,cert:"80+ Titanium",modular:"Полный"}],
 ["case","h1","Zalman","Zalman T8",1100,2,40,"Чёрный",{form:"ATX",fans:"1 в комплекте"}],
 ["case","h2","DeepCool","DeepCool CC560 V2",1900,5,60,"Чёрный",{form:"ATX",fans:"4 в комплекте"}],
 ["case","h3","Zalman","Zalman Z1 Iceberg White",1700,4,55,"Белый",{form:"ATX",fans:"3 в комплекте"}],
 ["case","h4","Lian Li","Lian Li LANCOOL 216",4400,8,90,"Чёрный",{form:"ATX",fans:"3 в комплекте"}],
 ["case","h5","Fractal Design","Fractal Design North White",7300,5,100,"Белый",{form:"ATX",fans:"2 в комплекте"}],
 ["case","h6","Cooler Master","Cooler Master Qube 500 Flatpack",3800,5,80,"Чёрный",{form:"ATX",fans:"1 в комплекте"}],
 ["case","h7","Thermaltake","Thermaltake Versa H18",1600,3,45,"Чёрный",{form:"Micro-ATX",fans:"1 в комплекте"}],
 ["case","h8","Cooler Master","Cooler Master NR200P",4900,5,85,"Белый",{form:"Mini-ITX",fans:"2 в комплекте"}]
];
function hash(s){let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h;}
const PRODUCTS = RAW.map(r=>{
  const [cat,id,brand,name,price,tdp,perf,color,attrs,stock]=r;
  const p={cat,id,brand,name,price,tdp,perf,color,attrs:{...attrs},stock:stock||"in"};
  if(p.stock==="none"){p.offers=[];return p;}
  const h=hash(id);
  const list=[["Telemart",1+((h%5)-2)/100],["Elmir",1+(((h>>3)%7)-2)/100]];
  if(h%3!==0) list.push(["AliExpress",0.92+((h>>5)%5)/100]);
  p.offers=list.map(([store,f])=>({store,price:Math.round(price*f/10)*10,url:STORES[store](name),stock:p.stock==="order"?"order":"in"}));
  return p;
});
