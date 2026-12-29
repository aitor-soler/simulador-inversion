// Radiografía de tu cartera: mira dentro de tus ETF y suma lo que tienes de verdad por país, sector, moneda y empresa.
// Composición de los ETF: justETF y extraETF (diciembre de 2026). La parte de EE. UU. se reparte según el valor en bolsa
// de cada empresa del S&P 500 (bot/web/mapa.json), así que es una aproximación muy cercana, no la lista exacta del fondo.
(function(){
  "use strict";
  var $=function(id){return document.getElementById(id);};
  if(!$("rx-cuerpo"))return;

  var ETF={
    EUNL:{paises:{"EE. UU.":70.81,"Japón":5.91,"Reino Unido":3.60,"Canadá":3.24,"Suiza":2.88,"Alemania":2.12,"Francia":2.07,"Australia":1.66,"Países Bajos":1.08,"España":0.95,"Otros":5.68},usa:"sp"},
    VWCE:{paises:{"EE. UU.":60.33,"Japón":6.04,"Taiwán":3.53,"Reino Unido":3.32,"Canadá":2.88,"Francia":2.14,"Alemania":2.09,"Suiza":2.00,"Otros":15.67},usa:"sp",
      extra:[{s:"TSM",nombre:"TSMC",pais:"Taiwán",sector:"Tecnología",w:1.78}]},
    SXR8:{paises:{"EE. UU.":100},usa:"sp"},
    VUAA:{paises:{"EE. UU.":100},usa:"sp"},
    SXRV:{paises:{"EE. UU.":100},usa:"ndx"},
    IS3N:{paises:{"Taiwán":28.63,"Corea del Sur":20.55,"China":16.30,"India":11.75,"Otros":22.77},sectores:{"Tecnología":43.86}}
  };
  // Empresas del Nasdaq 100 (las que también están en el S&P 500 son las que se pueden repartir por tamaño).
  var NDX="AAPL MSFT NVDA AMZN GOOGL META AVGO TSLA COST NFLX AMD PEP ADBE CSCO TMUS INTC QCOM INTU TXN AMGN AMAT ISRG HON BKNG CMCSA VRTX PANW ADP GILD SBUX MU ADI LRCX REGN KLAC SNPS CDNS PYPL MDLZ CRWD MAR ABNB CTAS ORLY CSX FTNT WDAY ROP NXPI PCAR CHTR MNST ADSK AEP PAYX TTD FAST KDP ROST DASH ODFL EA CPRT VRSK EXC KHC CTSH BKR GEHC XEL LULU IDXX FANG DDOG ON CSGP ZS CDW TTWO BIIB WBD DXCM MCHP LIN PLTR APP AXON MSTR".split(" ");
  // Acciones sueltas que no son del S&P 500
  var SUELTAS={SONY:{pais:"Japón",sector:"Consumo"},BABA:{pais:"China",sector:"Consumo"},SAN:{pais:"España",sector:"Finanzas"},AMPX:{pais:"EE. UU.",sector:"Industria"},ANT:{pais:"EE. UU.",sector:"Tecnología"}};
  var MONEDA={"EE. UU.":"Dólar","Japón":"Yen","Reino Unido":"Libra","Canadá":"Dólar canadiense","Suiza":"Franco suizo","Alemania":"Euro","Francia":"Euro","Países Bajos":"Euro","España":"Euro","Australia":"Dólar australiano","Taiwán":"Dólar taiwanés","Corea del Sur":"Won","China":"Yuan / dólar HK","India":"Rupia","Otros":"Otras"};
  var MAPA=null,AHORA=null;

  function eur(x){return Math.round(x).toLocaleString("es-ES",{useGrouping:"always"})+" €";}
  function pct(x){return x.toLocaleString("es-ES",{maximumFractionDigits:1})+" %";}
  function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}

  // Pesos de las empresas de EE. UU. dentro de un fondo (suman 1).
  var cachePesos={};
  function pesosUSA(tipo){
    if(cachePesos[tipo])return cachePesos[tipo];
    var p=AHORA&&AHORA.p||{},l=[],tot=0;
    (MAPA&&MAPA.e||[]).forEach(function(e){
      if(tipo==="ndx"&&NDX.indexOf(e[0])<0)return;
      var q=p[e[0]];if(!q)return;var cap=q[0]*e[2];l.push({s:e[0],sector:e[1],cap:cap});tot+=cap;
    });
    l.forEach(function(x){x.w=x.cap/tot;});
    return cachePesos[tipo]=l;
  }

  function analizar(){
    var I=window.INV,S=window.SIM;if(!I||!S)return null;
    var pos=I.calcular().posiciones,total=0,pais={},sector={},moneda={},emp={},fondos=0;
    function suma(o,k,v){o[k]=(o[k]||0)+v;}
    function empresa(s,nombre,v,directo){var e=emp[s]=emp[s]||{s:s,nombre:nombre||s,dir:0,fon:0};if(directo)e.dir+=v;else e.fon+=v;}
    pos.forEach(function(p){
      var v=I.valorPos(p);if(!(v>0))return;total+=v;
      var d=S.porId(p.emp),sym=d?(window.COT?COT.simbolo(d.id):d.id):String(p.nombre||"").toUpperCase();
      var f=d&&d.tipo==="etf"?ETF[d.id]:null;
      if(f){
        fondos+=v;
        Object.keys(f.paises).forEach(function(k){suma(pais,k,v*f.paises[k]/100);suma(moneda,MONEDA[k]||"Otras",v*f.paises[k]/100);});
        var usa=(f.paises["EE. UU."]||0)/100;
        if(f.usa&&usa)pesosUSA(f.usa).forEach(function(x){suma(sector,x.sector,v*usa*x.w);empresa(x.s,null,v*usa*x.w,false);});
        var resto=v*(1-usa);
        (f.extra||[]).forEach(function(x){empresa(x.s,x.nombre,v*x.w/100,false);suma(sector,x.sector,v*x.w/100);resto-=v*x.w/100;});
        if(f.sectores)Object.keys(f.sectores).forEach(function(k){suma(sector,k,v*f.sectores[k]/100);resto-=v*f.sectores[k]/100;});
        if(resto>0.005)suma(sector,"Sin detalle (fuera de EE. UU.)",resto);
      }else{
        var info=SUELTAS[sym]||null,sec=info?info.sector:null;
        if(!sec&&MAPA)MAPA.e.some(function(e){if(e[0]===sym){sec=e[1];return true;}return false;});
        var pa=info?info.pais:"EE. UU.";
        suma(pais,pa,v);suma(moneda,MONEDA[pa]||"Otras",v);suma(sector,sec||"Otros",v);
        empresa(sym,d?d.name:p.nombre,v,true);
      }
    });
    return {total:total,fondos:fondos,pais:pais,sector:sector,moneda:moneda,emp:emp};
  }

  function barras(o,total,max){
    var l=Object.keys(o).map(function(k){return [k,o[k]];}).sort(function(a,b){
      if(/^Otros|^Otras|^Sin detalle/.test(a[0]))return 1;if(/^Otros|^Otras|^Sin detalle/.test(b[0]))return -1;return b[1]-a[1];});
    var top=l.slice(0,max||8),resto=l.slice(max||8).reduce(function(a,b){return a+b[1];},0);
    if(resto>0)top.push([l.slice(max||8).some(function(x){return /^Sin detalle/.test(x[0]);})?"Otros y fuera de EE. UU. sin detalle":"Otros",resto]);
    return '<ul class="rx-barras">'+top.map(function(x){var w=x[1]/total*100;
      return '<li><span class="rx-et">'+esc(x[0])+'</span><span class="rx-b"><i style="width:'+Math.max(1,w).toFixed(1)+'%"></i></span><span class="rx-v">'+pct(w)+'</span></li>';}).join("")+'</ul>';
  }

  function pintar(){
    var r=analizar(),box=$("rx-cuerpo");
    if(!r||r.total<=0){box.innerHTML='<p class="muted">Cuando tengas inversiones apuntadas, aquí verás en qué estás metido de verdad.</p>';return;}
    var emps=Object.keys(r.emp).map(function(k){var e=r.emp[k];e.tot=e.dir+e.fon;return e;}).sort(function(a,b){return b.tot-a.tot;});
    var nombres={};(window.EMPRESAS||[]).forEach(function(e){nombres[String(e.sym).split(":")[1]||e.id]=e.name;});
    var h='';
    if(r.fondos>0)h+='<p class="small muted">Con tus fondos tienes un trocito de cientos o miles de empresas. Esto suma lo que llevan dentro a lo que tienes suelto.</p>';
    h+='<div class="rx-grid"><div><h3 class="sub">Países</h3>'+barras(r.pais,r.total,7)+'</div>'+
       '<div><h3 class="sub">Sectores</h3>'+barras(r.sector,r.total,7)+'</div>'+
       '<div><h3 class="sub">Monedas</h3>'+barras(r.moneda,r.total,5)+'<p class="small muted">Aunque compres en euros, si la empresa es de EE. UU. su valor depende del dólar.</p></div></div>';
    h+='<h3 class="sub">Lo que tienes de verdad en cada empresa</h3><div class="scroll"><table class="tabla-x rx-tabla"><thead><tr><th>Empresa</th><th class="num">Suelta</th><th class="num">Dentro de tus fondos</th><th class="num">Total</th><th class="num">De tu cartera</th></tr></thead><tbody>'+
      emps.slice(0,10).map(function(e){return '<tr><td><span class="nom-logo">'+(window.LOGO?LOGO(e.s):'')+'<span>'+esc(e.nombre!==e.s?e.nombre:(nombres[e.s]||e.s))+' <span class="muted small">'+esc(e.s)+'</span></span></span></td>'+
        '<td class="num">'+(e.dir?eur(e.dir):'—')+'</td><td class="num">'+(e.fon>=0.5?eur(e.fon):e.fon>0?'<1 €':'—')+'</td><td class="num"><b>'+eur(e.tot)+'</b></td><td class="num">'+pct(e.tot/r.total*100)+'</td></tr>';}).join("")+
      '</tbody></table></div>';
    var avisos=[],usa=(r.pais["EE. UU."]||0)/r.total,top=emps[0];
    if(top&&top.tot/r.total>0.10)avisos.push('Un <b>'+pct(top.tot/r.total*100)+'</b> de todo tu dinero depende de <b>'+esc(top.nombre!==top.s?top.nombre:(nombres[top.s]||top.s))+'</b>. Si esa empresa cae mucho, lo notarás en toda la cartera.');
    if(usa>0.75)avisos.push('Tienes un <b>'+pct(usa*100)+'</b> en EE. UU. Es normal (es la bolsa más grande del mundo), pero si quieres repartir más, un fondo de emergentes o uno de todo el mundo ayuda.');
    var secs=Object.keys(r.sector).filter(function(k){return !/^Sin detalle|^Otros/.test(k);}).sort(function(a,b){return r.sector[b]-r.sector[a];});
    if(secs[0]&&r.sector[secs[0]]/r.total>0.4)avisos.push('<b>'+esc(secs[0])+'</b> es un '+pct(r.sector[secs[0]]/r.total*100)+' de tu cartera: estás muy concentrado en un solo sector.');
    if(avisos.length)h+='<ul class="fu-notas">'+avisos.map(function(t){return '<li>⚠️ '+t+'</li>';}).join("")+'</ul>';
    h+='<p class="small muted">Composición de los fondos: justETF y extraETF, diciembre de 2026. La parte de EE. UU. se reparte según el tamaño de cada empresa, así que es una aproximación muy cercana, no la lista exacta del fondo.</p>';
    box.innerHTML=h;
  }

  function cargar(){
    var v=Math.floor(Date.now()/300000);
    Promise.all([
      fetch("bot/web/mapa.json?v="+Math.floor(Date.now()/36e5)).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}),
      fetch("bot/web/ahora.json?v="+v,{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;})
    ]).then(function(r){MAPA=r[0];AHORA=r[1];cachePesos={};pintar();});
  }
  var cargado=false;
  function alVer(){if($("rx-cuerpo").offsetParent===null)return;if(!cargado){cargado=true;cargar();}else pintar();}
  window.addEventListener("hashchange",function(){setTimeout(alVer,0);});
  // Si cambias tus operaciones o precios, se recalcula.
  if(window.MutationObserver&&$("p-tabla"))new MutationObserver(function(){if(cargado)pintar();}).observe($("p-tabla"),{childList:true});
  document.addEventListener("DOMContentLoaded",alVer);
  setTimeout(alVer,0);
})();
