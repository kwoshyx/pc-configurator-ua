['config.js','search.js','worker-client.js'].forEach(f=>{const s=document.createElement('script');s.src=f+'?v='+Math.floor(Date.now()/60000);s.async=false;document.head.appendChild(s)});
try{Object.assign(SW,{'Красный':'#e53935','Синий':'#1e88e5','Зелёный':'#43a047','Золотой':'#d4af37','Фиолетовый':'#8e24aa','Оранжевый':'#fb8c00','Жёлтый':'#fdd835','Коричневый':'#8b5a2b'})}catch(e){}
