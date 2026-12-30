// Cinta de cotizaciones que va pasando arriba: tus inversiones, tu seguimiento, lo que llevan los bots y las grandes.
// Usa bot/web/ahora.json (precios que guarda el bot cada 15 minutos con la bolsa abierta).
(function(){
  "use strict";
  var caja=document.getElementById("cinta");if(!caja)return;
  var GRANDES=["AAPL","MSFT","NVDA","GOOGL","AMZN","META","TSLA","AVGO","NFLX","AMD","JPM","V"];
  var NOMBRES={"SPY":"S&P 500"};
  (window.EMPRESAS||[]).forEach(function(e){if(e.tipo==="etf")NOMBRES[e.y]=e.name;});
  var botPos=[];

  function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function num(x,d){return x.toLocaleString("es-ES",{minimumFractionDigits:d,maximumFractionDigits:d});}

  function simbolos(){
    var tuyas=[],seg=[],l=[];
    try{INV.calcular().posiciones.forEach(function(p){var s=window.COT&&COT.simbolo(p.emp);if(s)tuyas.push(s);});}catch(e){}
    try{SEG.lista().forEach(function(x){seg.push(x.sym);});}catch(e){}
    function mete(s,tipo){if(s&&!l.some(function(x){return x.s===s;}))l.push({s:s,tipo:tipo});}
    mete("SPY","indice");
    tuyas.forEach(function(s){mete(s,"tuya");});
    seg.forEach(function(s){mete(s,"seg");});
    (window.EMPRESAS||[]).forEach(function(e){if(e.tipo==="etf")mete(e.y,"etf");});
    botPos.forEach(function(s){mete(s,"bot");});
    GRANDES.forEach(function(s){mete(s,"");});
    return l.slice(0,40);
  }

  function pintar(j){
    var p=j&&j.p||{},l=simbolos().filter(function(x){return p[x.s];});
    if(!l.length){caja.hidden=true;return;}
    var abierta=window.CAL&&CAL.estado("us").abierta,fresco=j.t&&(Date.now()/1000-j.t)<40*60;
    var cuando=abierta&&fresco?'<span class="cinta-et vivo">En directo</span>':'<span class="cinta-et"><span class="cinta-largo">Último&nbsp;</span>cierre</span>';
    var items=l.map(function(x){
      var q=p[x.s],c=q[0],dp=q[1],eur=/\.(DE|MI)$/.test(x.s),nom=NOMBRES[x.s]||x.s;
      var cls=dp>0.004?"up":dp<-0.004?"down":"";
      var etiqueta=x.tipo==="tuya"?' title="La tienes en tu cartera"':x.tipo==="seg"?' title="En tu lista de seguimiento"':x.tipo==="bot"?' title="La lleva el bot"':"";
      var dentro='<b>'+esc(nom)+'</b>'+(x.tipo==="tuya"?'<i class="cinta-tuya" aria-label="tuya">●</i>':'')+
        '<span>'+num(c,c<10?3:2)+(eur?" €":" $")+'</span><span class="'+cls+'">'+(dp>0?"▲ +":dp<0?"▼ −":"")+num(Math.abs(dp),2)+' %</span>';
      return '<button type="button" class="cinta-it" data-cinta="'+esc(x.s)+'"'+etiqueta+'>'+dentro+'</button>';
    }).join("");
    // Dos copias seguidas para que la vuelta no tenga salto.
    caja.innerHTML=cuando+'<div class="cinta-ventana"><div class="cinta-pista" style="--dur:'+Math.max(30,l.length*4)+'s">'+
      '<div class="cinta-tira">'+items+'</div><div class="cinta-tira" aria-hidden="true">'+items+'</div></div></div>';
    caja.querySelectorAll('.cinta-tira[aria-hidden] button').forEach(function(b){b.tabIndex=-1;});
    caja.hidden=false;
  }

  function cargar(){
    var v=Math.floor(Date.now()/300000);
    Promise.all([
      fetch("bot/web/ahora.json?v="+v,{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}),
      botPos.length?null:fetch("bot/datos.json?v="+v,{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;})
    ]).then(function(r){
      if(r[1]&&r[1].posiciones)botPos=Object.keys(r[1].posiciones);
      pintar(r[0]);
    });
  }
  // Al tocar un valor se abre su ficha rápida encima (sin salir de donde estás).
  caja.addEventListener("click",function(e){
    var b=e.target.closest("[data-cinta]");if(!b)return;
    e.stopPropagation();
    if(window.FICHA)FICHA.abrir(b.dataset.cinta);else if(window.BUSCAR)BUSCAR.abrir(b.dataset.cinta);
  });
  cargar();
  setInterval(function(){cargar();if(window.FICHA)FICHA.refrescar();},5*60*1000);
  // Si cambias tu cartera o tu seguimiento, se vuelve a pintar con lo nuevo.
  window.addEventListener("storage",cargar);
  document.addEventListener("pulso:cambio",cargar);
})();
