// Ficha rápida: al tocar un valor de la cinta se abre encima, sin salir de donde estás.
// Usa lo que la web ya tiene: precio en directo (ahora.json), 2 años de cierres (precios.js), rentabilidades (empresas.js),
// sector y tamaño (mapa.json), noticias del día (porque.json), tu cartera, tu seguimiento y lo que lleva el bot.
(function(){
  "use strict";
  var AHORA=null,MAPA=null,PORQUE=null,BOT=null,dlg=null,actual=null;
  var NOMBRES={SPY:"S&P 500"};
  function esc(t){return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function num(x,d){return x.toLocaleString("es-ES",{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:"always"});}
  function pc(x){return (x>0?"+":x<0?"−":"")+num(Math.abs(x),1)+" %";}
  function cls(x){return x>=0?"up":"down";}
  function fechaEs(f){var p=String(f).slice(0,10).split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:f;}
  function grande(v){return v>=1e12?num(v/1e12,1)+" billones $":v>=1e9?num(v/1e9,0)+" mil millones $":num(v/1e6,0)+" millones $";}

  // Ficha de la web para un símbolo de la cinta (NVDA, EUNL.DE, VUAA.MI, SPY…).
  function empresa(sym){
    return (window.EMPRESAS||[]).filter(function(e){return e.y===sym||e.id===sym||(e.sym&&e.sym.split(":").pop()===sym);})[0]||null;
  }
  function cargar(url){return fetch(url+"?v="+Math.floor(Date.now()/300000),{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});}
  function datos(){
    return Promise.all([AHORA?AHORA:cargar("bot/web/ahora.json"),MAPA?MAPA:cargar("bot/web/mapa.json"),PORQUE?PORQUE:cargar("bot/web/porque.json"),BOT?BOT:cargar("bot/datos.json")])
      .then(function(r){AHORA=r[0];MAPA=r[1];PORQUE=r[2];BOT=r[3];});
  }

  function crear(){
    dlg=document.createElement("dialog");dlg.className="ci-dlg fr";dlg.setAttribute("aria-labelledby","fr-t");
    dlg.innerHTML='<div class="ci-dlg-cab"><div class="fr-cab" id="fr-cab"></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">×</button></div><div class="fr-cuerpo" id="fr-cuerpo" tabindex="-1"></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener("click",function(e){
      if(e.target===dlg||e.target.closest("[data-cerrar]")){cerrar();return;}
      var b=e.target.closest("[data-fr]");if(!b)return;
      var a=b.dataset.fr,e2=empresa(actual);
      if(a==="ficha"){cerrar();if(e2&&e2.tipo==="etf")simular(e2.id);else if(window.BUSCAR)BUSCAR.abrir(actual);}
      if(a==="simular"&&e2){cerrar();simular(e2.id);}
      if(a==="seguir"&&window.SEG){if(SEG.tiene(actual))SEG.quitar(actual);else SEG.anadir(actual,nombre(actual),AHORA&&AHORA.p&&AHORA.p[actual]?AHORA.p[actual][0]:null);pintarAcciones();}
    });
    dlg.addEventListener("close",function(){document.documentElement.classList.remove("fr-abierta");});
  }
  function simular(id){location.hash="#simulador";setTimeout(function(){var c=document.querySelector('#chips button[data-id="'+id+'"]');if(c)c.click();window.scrollTo(0,0);},60);}
  function cerrar(){if(dlg&&dlg.open)dlg.close();}
  function nombre(sym){var e=empresa(sym);return NOMBRES[sym]||(e&&e.name)||sym;}

  function pintarAcciones(){
    var e=empresa(actual),usa=!/\./.test(actual),b=[];
    b.push('<button type="button" class="btn" data-fr="ficha">'+(e&&e.tipo==="etf"?"Ver en el simulador":"Ficha completa")+'</button>');
    if(e&&e.tipo!=="etf")b.push('<button type="button" class="btn sec" data-fr="simular">Simular</button>');
    if(usa&&actual!=="SPY"&&window.SEG)b.push('<button type="button" class="btn sec" data-fr="seguir" aria-pressed="'+SEG.tiene(actual)+'">'+(SEG.tiene(actual)?"✓ La sigues":"＋ Seguir")+'</button>');
    var c=document.getElementById("fr-acc");if(c)c.innerHTML=b.join("");
  }

  function pintar(sym){
    var e=empresa(sym),q=AHORA&&AHORA.p&&AHORA.p[sym],eur=/\.(DE|MI|AS|L)$/.test(sym)||(e&&e.moneda==="EUR");
    var mon=eur?" €":" $",val=function(v){return num(v,v<10?3:2)+mon;};
    var mp=MAPA&&MAPA.e?MAPA.e.filter(function(x){return x[0]===sym;})[0]:null;
    var sub=[sym];
    if(e&&e.tipo==="etf")sub.push("ETF"+(e.ter!=null?" · cobra "+num(e.ter,2)+" % al año":""));
    else if(sym==="SPY")sub.push("las 500 grandes de EE. UU.");
    if(mp)sub.push(mp[1]);
    document.getElementById("fr-cab").innerHTML=(window.LOGO?LOGO(e&&e.tipo==="etf"?e.id:sym):"")+'<span><b id="fr-t">'+esc(nombre(sym))+'</b><span class="small muted">'+esc(sub.join(" · "))+'</span></span>';

    var h=[];
    // Precio y gráfica
    var serie=window.PRECIOS&&PRECIOS.series&&(PRECIOS.series[e?e.id:sym]||PRECIOS.series[sym]);
    h.push('<div id="fr-graf" class="bt-graf"></div>');
    // Datos rápidos
    var f=[];
    if(q)f.push(["Hoy",q[1],"%"]);
    if(e&&e.ytd!=null)f.push(["Este año",e.ytd,"%"]);
    if(e&&e.back&&e.back[3]!=null)f.push(["5 años",e.back[3],"%"]);
    if(e&&e.dd!=null)f.push(["Peor caída",e.dd,"%"]);
    if(f.length)h.push('<div class="fr-kpis">'+f.map(function(x){return '<div class="ci-kpi"><span>'+x[0]+'</span><b class="'+cls(x[1])+'">'+pc(x[1])+'</b></div>';}).join("")+'</div>');
    var extra=[];
    if(mp&&q)extra.push("Vale en bolsa <b>"+grande(mp[2]*q[0])+"</b>");
    if(q&&q[2])extra.push("Cierre anterior "+val(q[2]));
    if(e&&e.dd!=null&&e.ddNote)extra.push("Peor caída "+esc(e.ddNote));
    if(extra.length)h.push('<p class="small muted fr-extra">'+extra.join(" · ")+'</p>');

    // Lo tuyo
    var tuyo=[];
    try{
      INV.calcular().posiciones.forEach(function(p){
        if(window.COT&&COT.simbolo(p.emp)===sym){var v=INV.valorPos(p),g=v-p.coste;
          tuyo.push('<li><span class="fr-ico" aria-hidden="true">💼</span><span>La tienes: <b>'+num(p.acciones,4)+' acc.</b>, vale <b>'+INV.eur.format(v)+'</b> <span class="'+cls(g)+'">('+(g>=0?"+":"")+INV.eur.format(g)+', '+pc(p.coste?g/p.coste*100:0)+')</span></span></li>');}
      });
    }catch(x){}
    [["datos",BOT,"El bot de reglas"]].forEach(function(b){
      var pos=b[1]&&b[1].posiciones&&b[1].posiciones[sym];
      if(pos&&q){var r=q[0]/pos.precio-1;tuyo.push('<li><span class="fr-ico" aria-hidden="true">🤖</span><span>'+b[2]+' la compró el '+fechaEs(pos.fecha)+' a '+val(pos.precio)+' y va <b class="'+cls(r)+'">'+pc(r*100)+'</b></span></li>');}
    });
    if(window.SEG&&SEG.tiene(sym)){var s=SEG.lista().filter(function(x){return x.sym===sym;})[0];
      if(s&&s.precioDesde&&q){var r2=q[0]/s.precioDesde-1;tuyo.push('<li><span class="fr-ico" aria-hidden="true">👀</span><span>La sigues desde el '+fechaEs(s.desde)+': <b class="'+cls(r2)+'">'+pc(r2*100)+'</b> desde entonces</span></li>');}}
    if(tuyo.length)h.push('<ul class="fr-tuyo">'+tuyo.join("")+'</ul>');

    // Por qué se mueve hoy
    var pq=PORQUE&&PORQUE.m&&PORQUE.m[sym];
    if(pq&&pq.n&&pq.n.length)h.push('<h3 class="sub">¿Por qué se mueve hoy?</h3><ul class="fr-not">'+pq.n.slice(0,3).map(function(n){
      return '<li><a href="'+esc(n[2])+'" target="_blank" rel="noopener">'+esc(n[0])+'</a><span class="small muted">'+esc(n[1])+'</span></li>';}).join("")+'</ul><p class="small muted">Titulares en inglés de Yahoo Finance.</p>');
    else if(q&&Math.abs(q[1])>=2)h.push('<p class="small muted">Se mueve bastante hoy, pero no hay titulares guardados. Mira la ficha completa.</p>');

    h.push('<div class="acciones fr-acc" id="fr-acc"></div>');
    if(AHORA&&AHORA.generado)h.push('<p class="small muted">Precio '+(window.CAL&&CAL.estado("us").abierta&&AHORA.t&&(Date.now()/1000-AHORA.t)<40*60?"de hace un momento":"del último cierre")+' (Yahoo Finance).'+(e&&e.tipo!=="etf"&&sym!=="SPY"?" No es una recomendación de compra.":"")+'</p>');
    document.getElementById("fr-cuerpo").innerHTML=h.join("");
    pintarAcciones();

    var g=document.getElementById("fr-graf");
    if(serie&&window.PRECIOS.fechas&&window.GRAF&&GRAF.pro){
      var filas=[];PRECIOS.fechas.forEach(function(d,i){if(serie[i]!=null)filas.push([d,serie[i]]);});
      if(q&&filas.length&&filas[filas.length-1][0]<new Date().toISOString().slice(0,10))filas.push(["ahora",q[0]]);
      GRAF.pro(g,{filas:filas,k:1,nombre:nombre(sym),valor:val,clave:"pulso-graf-ficha",
        periodos:[{id:"1s",txt:"1 s",dias:7},{id:"1m",txt:"1 m",dias:31},{id:"6m",txt:"6 m",dias:183},{id:"1a",txt:"1 a",dias:366},{id:"todo",txt:"2 a"}],defecto:"1m",
        fecha:function(f){return f==="ahora"?"Ahora":fechaEs(f);},
        txtPeriodo:function(p){return {"1s":"Última semana","1m":"Último mes","6m":"Últimos 6 meses","1a":"Último año","todo":"Últimos 2 años"}[p.id];}});
    }else if(q){
      g.innerHTML='<div class="gp-cab"><div class="gp-valor">'+val(q[0]).replace(/^(.*?)(,\d+.*)$/,"$1<small>$2</small>")+'</div><div class="gp-cambio '+cls(q[1])+'">'+(q[1]>=0?"▲ ":"▼ ")+pc(q[1])+' <span class="gp-cuando">· Hoy</span></div></div>'+
        '<p class="small muted">Para ver su gráfica, ábrela en la ficha completa.</p>';
    }else g.innerHTML='<p class="small muted">No hay precio guardado de este valor.</p>';
  }

  function abrir(sym){
    actual=sym;if(!dlg)crear();
    document.getElementById("fr-cab").innerHTML='<b id="fr-t">'+esc(nombre(sym))+'</b>';
    document.getElementById("fr-cuerpo").innerHTML='<div class="esq" aria-hidden="true"><i></i><i></i><i></i></div>';
    if(!dlg.open){if(dlg.showModal)dlg.showModal();else dlg.setAttribute("open","");}
    document.getElementById("fr-cuerpo").focus({preventScroll:true});
    document.documentElement.classList.add("fr-abierta");
    datos().then(function(){if(actual===sym)pintar(sym);});
  }
  window.FICHA={abrir:abrir,refrescar:function(){AHORA=null;BOT=null;}};
})();
