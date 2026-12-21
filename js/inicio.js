// Pestaña Inicio: lo más importante de un vistazo.
// Tu cartera y cuánto ha cambiado hoy, tú contra el S&P 500, el bot, tus empresas hoy,
// tu lista de seguimiento y los próximos resultados.
(function(){
  "use strict";
  var $=function(id){return document.getElementById(id);};
  var I=window.INV,C=window.COT;
  var cotiz={},BOT=null,ultimaCarga=0,cargando=false;

  function esc(s){return I.esc(s);}
  function e2(x){return I.eur.format(x);}
  function usd(x){return x==null||isNaN(x)?"—":Number(x).toLocaleString("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:"always"})+" $";}
  function pc(x){return x==null||isNaN(x)?"—":I.pct(x);}
  function cls(x){return x>0.0001?"up":x<-0.0001?"down":"";}
  function signo(x){return (x>0?"+":"")+e2(x);}

  // ---------- Bolsas abiertas o cerradas (calendario en js/calendario.js) ----------
  function bolsa(){return CAL.estado("us");}
  function pintarBolsa(){
    var b=bolsa(),e=$("estado-bolsa");
    e.innerHTML='<i class="punto '+(b.abierta?"si":"no")+'"></i>'+(b.abierta?"Abierta":"Cerrada");e.title=b.txt;
    var f=new Date().toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"});
    $("in-fecha").textContent=f.charAt(0).toUpperCase()+f.slice(1)+" · "+b.txt;
    pintarCalendario();
  }

  // ---------- Calendario de bolsa ----------
  function diaCorto(f){var d=new Date(f+"T12:00:00Z");return d.toLocaleDateString("es-ES",{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"}).replace(/\./g,"");}
  function diaLargo(f){var d=new Date(f+"T12:00:00Z");return d.toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"});}
  // Si las dos bolsas cierran el mismo día, una sola fila.
  function agrupar(l){
    var r=[];l.forEach(function(x){var u=r[r.length-1];
      if(u&&u.f===x.f&&u.tipo==="cerrada"&&x.tipo==="cerrada"&&u.motivo===x.motivo){u.id="ambas";return;}
      r.push(Object.assign({},x));});
    return r;
  }
  function filaCal(x){
    var m=x.id==="ambas"?{nombre:"Las dos"}:CAL.M[x.id];
    return '<li class="cal-fila"><span class="cal-dia">'+diaCorto(x.f)+'</span><span class="cal-bolsa '+x.id+'">'+m.nombre+'</span>'+
      (x.tipo==="cerrada"?'<span><b class="down">Cerrada</b> <span class="muted">· '+esc(x.motivo)+'</span></span>'
        :'<span><b class="cal-corto">Cierra a las '+CAL.cierreEs(x.id,x.f,x.cierra)+'</b> <span class="muted">· '+esc(x.motivo)+'</span></span>')+'</li>';
  }
  function pintarCalendario(){
    var box=$("in-cal");if(!box||!window.CAL)return;
    var hoy=new Date(),us=CAL.estado("us",hoy),de=CAL.estado("de",hoy);
    var ult=CAL.ultimoDiaMes("de",hoy.getFullYear(),hoy.getMonth()),hoyF=hoy.toLocaleDateString("en-CA",{timeZone:"Europe/Madrid"});
    var prox=agrupar(CAL.proximos(hoyF,60)).slice(0,6),todo=agrupar(CAL.proximos(hoyF,400));
    var h='<div class="cal-hoy">'+
      '<div><i class="punto '+(us.abierta?"si":"no")+'"></i><span><b>EE. UU.</b> <span class="muted small">('+CAL.M.us.para+')</span><br><span class="small">'+us.txt.replace(/^Bolsa de EE\. UU\. /,"").replace(/^./,function(c){return c.toUpperCase();})+'</span></span></div>'+
      '<div><i class="punto '+(de.abierta?"si":"no")+'"></i><span><b>Alemania</b> <span class="muted small">('+CAL.M.de.para+')</span><br><span class="small">'+de.txt.replace(/^Bolsa alemana /,"").replace(/^./,function(c){return c.toUpperCase();})+'</span></span></div></div>';
    if(ult&&ult.f>=hoyF)h+='<p class="small cal-mes">📅 Último día para comprar tus ETF este mes: <b>'+diaLargo(ult.f)+'</b>'+(ult.info.tipo==="corto"?' (hasta las '+CAL.cierreEs("de",ult.f,ult.info.cierra)+')':'')+'.</p>';
    h+=prox.length?'<ul class="cal-lista">'+prox.map(filaCal).join("")+'</ul>':'<p class="small muted">No hay festivos ni medias jornadas en los próximos 60 días.</p>';
    if(todo.length>prox.length)h+='<details class="cal-todo"><summary class="small">Ver todo el calendario (hasta '+new Date(todo[todo.length-1].f+"T12:00:00Z").getUTCFullYear()+')</summary><ul class="cal-lista">'+todo.map(filaCal).join("")+'</ul></details>';
    h+='<p class="small muted cal-nota">Horas de España. Los fines de semana no abre ninguna. Los bots no operan los días que su bolsa está cerrada.</p>';
    box.innerHTML=h;
  }

  // ---------- Precios ----------
  function posiciones(){return I.calcular().posiciones;}
  function simDe(p){var d=window.SIM&&window.SIM.porId(p.emp);return d?C.simbolo(d.id):null;}
  // Pide los precios del día y, de paso, actualiza los de Mis inversiones (como el botón Actualizar precios).
  function cargarPrecios(forzar){
    if(cargando)return;
    if(!forzar&&Date.now()-ultimaCarga<120000)return;
    cargando=true;ultimaCarga=Date.now();$("in-msg").textContent="Actualizando precios…";
    var syms={};
    posiciones().forEach(function(p){var s=simDe(p);if(s)syms[s]=1;});
    if(!Object.keys(syms).length)(window.EMPRESAS||[]).forEach(function(e){syms[C.simbolo(e.id)]=1;});
    syms.SPY=1;
    I.refrescarCambio().then(function(){
      return Promise.all(Object.keys(syms).map(function(s){return C.precio(s).then(function(q){if(q)cotiz[s]=q;});}));
    }).then(function(){
      var cambio=I.cambioHoy(),n=0;
      posiciones().forEach(function(p){
        var s=simDe(p),q=s&&cotiz[s];if(!q)return;
        if(p.moneda==="USD")I.precios[p.clave]={precio:Math.round(q.c*100)/100,moneda:"USD",fecha:I.hoy(),auto:true};
        else if(cambio)I.precios[p.clave]={precio:Math.round(q.c*cambio*100)/100,moneda:"EUR",fecha:I.hoy(),auto:true};
        else return;n++;
      });
      if(n)I.guardar();
      var r0=Object.keys(cotiz).map(function(k){return cotiz[k];}).filter(function(q){return q.respaldo;})[0];
      $("in-msg").textContent=r0?"Precios de hace "+(r0.minutos<1?"menos de un minuto":r0.minutos+" min")+" (copia que guarda el bot"+(C.clave()?", porque Finnhub no responde ahora":"")+")."
        :"Precios de las "+new Date().toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"})+" (Finnhub, pueden llevar unos minutos de retraso).";
    }).catch(function(){$("in-msg").textContent="No he podido cargar los precios ahora.";})
    .then(function(){cargando=false;pintar();window.SEG&&window.SEG.cargarPrecios();});
  }

  // ---------- Tarjetas ----------
  // Si no hay precio de hoy, vale con el último cierre que guarda el bot (precios.js).
  function cierre(p){
    var P=window.PRECIOS,s=P&&P.series&&P.series[p.emp];if(!s)return null;
    var n=s.length-1,c=s[n],fx=P.eurusd[n]||P.eurusd[n-1];
    return c&&fx?p.acciones*c/fx:null;
  }
  function tarjetaCartera(){
    var box=$("in-cartera"),ps=posiciones();
    if(!ps.length){box.innerHTML='<p class="small muted">Todavía no has apuntado ninguna compra.</p><a class="btn sec" href="#compras">Apuntar mi primera compra</a>';return;}
    var vale=0,coste=0,hoy=0,conHoy=false;
    ps.forEach(function(p){
      var v=p.valor!==null?p.valor:cierre(p);if(v===null)v=p.coste;vale+=v;coste+=p.coste;
      var q=cotiz[simDe(p)];
      if(q&&p.valor!==null&&q.dp!=null){hoy+=v-v/(1+q.dp/100);conHoy=true;}
    });
    var g=vale-coste;
    box.innerHTML='<div class="grande num">'+e2(vale)+'</div>'+
      '<div class="lineas"><span>Ganas o pierdes <b class="'+cls(g)+'">'+signo(g)+' ('+pc(coste?g/coste*100:0)+')</b></span>'+
      (conHoy?'<span>Hoy <b class="'+cls(hoy)+'">'+signo(hoy)+'</b></span>':'')+
      '<span class="muted">'+ps.length+(ps.length===1?" empresa":" empresas")+' · te costó '+e2(coste)+'</span></div>';
  }
  function tarjetaIndice(){
    var box=$("in-indice"),r=window.INDICE?window.INDICE.calcular():{error:"x"};
    if(r.error){box.innerHTML='<p class="small muted">Cuando tengas compras apuntadas, aquí verás si te va mejor o peor que haber puesto lo mismo en el S&amp;P 500.</p>';return;}
    var d=r.cartera-r.spy;
    box.innerHTML='<div class="grande num '+cls(d)+'">'+signo(d)+'</div>'+
      '<div class="lineas"><span>'+(Math.abs(d)<0.5?"Vas igual que el índice":d>0?"Vas <b class=\"up\">por delante</b> del S&amp;P 500":"Vas <b class=\"down\">por detrás</b> del S&amp;P 500")+'</span>'+
      '<span class="muted">Tú '+e2(r.cartera)+' · índice '+e2(r.spy)+' (cierre del '+I.fechaEs(r.fecha)+')</span></div>';
  }
  function tarjetaBot(){
    var box=$("in-bot");
    if(!BOT){box.innerHTML=ESQ(3);return;}
    var D=BOT,pr=function(s){var q=cotiz[s];if(q)return q.c;var p=D.precios&&D.precios[s];return p?p.c:null;};
    var v=D.efectivo;Object.keys(D.posiciones).forEach(function(s){var p=D.posiciones[s],c=pr(s);v+=p.acciones*(c===null?p.precio:c);});
    var spy=pr("SPY"),vs=D.indice&&spy?D.indice.unidades*spy:null;
    var cd=D.comparar_desde,b0=cd?cd.valor:D.capital;
    var ult=(D.resumenes||[]).slice(-1)[0];
    box.innerHTML='<div class="grande num">'+usd(v)+'</div>'+
      '<div class="lineas"><span>Desde el '+I.fechaEs(cd?cd.fecha:D.inicio)+': bot <b class="'+cls(v/b0-1)+'">'+pc((v/b0-1)*100)+'</b>'+(vs?' · S&amp;P 500 <b class="'+cls(vs/b0-1)+'">'+pc((vs/b0-1)*100)+'</b>':'')+'</span>'+
      '<span class="muted">'+Object.keys(D.posiciones).length+' empresas · mercado '+esc(D.regimen||"")+'</span></div>'+
      (ult?'<p class="small in-diario">'+esc(ult.texto)+'</p>':'');
  }
  function listaHoy(){
    var box=$("in-hoy"),ps=posiciones(),filas=[];
    if(ps.length){
      ps.forEach(function(p){var s=simDe(p);var v=p.valor!==null?p.valor:cierre(p);filas.push({sym:s,nombre:p.nombre,q:s&&cotiz[s],vale:v===null?p.coste:v,tiene:true});});
    }else{
      (window.EMPRESAS||[]).forEach(function(e){var s=C.simbolo(e.id);filas.push({sym:s,nombre:e.name,q:cotiz[s]});});
    }
    filas.sort(function(a,b){return (b.q?b.q.dp:-999)-(a.q?a.q.dp:-999);});
    box.innerHTML=(ps.length?'':'<p class="small muted">Aún no tienes acciones apuntadas: te enseño las empresas de tu lista del simulador.</p>')+
      '<ul class="hoy-lista">'+filas.map(function(f){
        var dp=f.q?f.q.dp:null,ancho=dp==null?0:Math.min(100,Math.abs(dp)*12);
        return '<li>'+(f.sym?'<button type="button" class="seg-nom" data-abrir="'+esc(f.sym)+'">':'<span class="seg-nom">')+LOGO(f.sym)+'<b>'+esc(f.nombre)+'</b><span class="small muted">'+esc(f.sym||"")+(f.tiene?' · tienes '+e2(f.vale):'')+'</span>'+(f.sym?'</button>':'</span>')+
          '<span class="num">'+(f.q?usd(f.q.c):"—")+'</span>'+
          '<span class="barra-dp"><i class="'+cls(dp)+'" style="width:'+ancho+'%"></i></span>'+
          '<b class="num '+cls(dp)+'">'+pc(dp)+'</b></li>';
      }).join("")+'</ul>';
  }
  function proximos(){
    var box=$("in-res");
    if(!C.clave()){box.innerHTML='<p class="small muted">Necesita tu clave de Finnhub.</p>';return;}
    var syms={};
    posiciones().forEach(function(p){var s=simDe(p);if(s)syms[s]=p.nombre;});
    (window.SEG?window.SEG.lista():[]).forEach(function(x){syms[x.sym]=syms[x.sym]||x.nombre;});
    if(!Object.keys(syms).length)(window.EMPRESAS||[]).forEach(function(e){if(e.id!=="SPY")syms[C.simbolo(e.id)]=e.name;});
    delete syms.SPY;
    box.innerHTML=ESQ(3);
    Promise.all(Object.keys(syms).map(function(s){return C.resultados(s,45).then(function(r){return r?{sym:s,nombre:syms[s],r:r}:null;});})).then(function(l){
      l=l.filter(Boolean).sort(function(a,b){return a.r.date<b.r.date?-1:1;});
      if(!l.length){box.innerHTML='<p class="small muted">Ninguna presenta resultados en los próximos 45 días.</p>';return;}
      box.innerHTML='<ul class="res-lista">'+l.map(function(x){
        var d=new Date(x.r.date+"T12:00:00"),dias=Math.round((d-new Date(new Date().toDateString()))/864e5);
        return '<li><span class="res-fecha"><b>'+d.getDate()+'</b>'+d.toLocaleDateString("es-ES",{month:"short"})+'</span>'+
          '<button type="button" class="seg-nom" data-abrir="'+esc(x.sym)+'">'+LOGO(x.sym)+'<b>'+esc(x.nombre)+'</b><span class="small muted">'+esc(x.sym)+' · '+(dias<=0?"hoy":dias===1?"mañana":"en "+dias+" días")+(x.r.hour==="amc"?", después del cierre":x.r.hour==="bmo"?", antes de abrir":"")+'</span></button></li>';
      }).join("")+'</ul>';
    });
  }

  function pintar(){
    if(location.hash&&location.hash!=="#inicio"&&location.hash!=="#")return;
    $("in-sin-clave").hidden=!!C.clave();
    var n=window.NUBE&&window.NUBE.nombre&&window.NUBE.nombre();
    $("in-hola").textContent=n?"Hola, "+n:"Hola";
    pintarBolsa();tarjetaCartera();tarjetaIndice();tarjetaBot();listaHoy();
  }
  function entrar(){
    pintar();proximos();
    if(window.SEG)window.SEG.cargarPrecios();
    cargarPrecios(false);
    if(!BOT)fetch("bot/datos.json?v="+Date.now(),{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).then(function(d){BOT=d;tarjetaBot();}).catch(function(){});
  }

  $("in-recargar").addEventListener("click",function(){cargarPrecios(true);});
  $("in-clave-ok").addEventListener("click",function(){
    var v=$("in-clave").value.trim();if(!v)return;
    I.ajustes.clave=v;I.guardar();$("in-clave").value="";entrar();
  });
  document.addEventListener("click",function(e){
    var a=e.target.closest("[data-ir]");
    if(a)setTimeout(function(){var t=$(a.dataset.ir);if(t)t.scrollIntoView({behavior:"smooth",block:"start"});},60);
  });
  I.alCambiar(function(){if(!location.hash||location.hash==="#inicio")pintar();});
  window.addEventListener("hashchange",function(){if(!location.hash||location.hash==="#inicio")entrar();});
  document.addEventListener("visibilitychange",function(){if(!document.hidden&&(!location.hash||location.hash==="#inicio"))cargarPrecios(false);});
  setInterval(pintarBolsa,60000);
  pintarBolsa();
  window.INICIO={entrar:entrar};
  if(!location.hash||location.hash==="#inicio")entrar();
})();
