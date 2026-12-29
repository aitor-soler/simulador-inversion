// La Granja: 100 bots que evolucionan como seres vivos. Pinta el experimento guardado en bot/granja.json.
(function(){
  "use strict";
  var $=function(id){return document.getElementById(id);};
  if(!$("gr-cuerpo"))return;
  var J=null;
  function esc(t){return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function pc(x,d){return (x>0?"+":x<0?"−":"")+Math.abs(x).toLocaleString("es-ES",{maximumFractionDigits:d==null?1:d})+" %";}
  function cls(x){return x>=0?"up":"down";}
  function usd(x){return x.toLocaleString("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:"always"})+" $";}
  function fecha(f){var p=String(f).split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:f;}

  // Lo que le gusta a un bot, en palabras: las 3 señales que más pesan en su ADN.
  var BIEN=["las que más han subido esta semana","las que más han subido este mes","las que más han subido en 3 meses","las que más han subido en 6 meses","las que más han subido en el año","las que están muy por encima de su media de 200 días","las que están por encima de su media de 50 días","las que están cerca de su máximo del año","las que se mueven mucho","las que de repente tienen mucho volumen"];
  var MAL=["las que más han caído esta semana","las que más han caído este mes","las que más han caído en 3 meses","las que más han caído en 6 meses","las que más han caído en el año","las que están por debajo de su media de 200 días","las que están por debajo de su media de 50 días","las que están lejos de su máximo del año","las tranquilas, que se mueven poco","las que tienen poco volumen"];
  function gustos(w){
    return w.map(function(v,i){return [Math.abs(v),i,v];}).sort(function(a,b){return b[0]-a[0];}).slice(0,3).map(function(x){return x[2]>0?BIEN[x[1]]:MAL[x[1]];});
  }
  function filtro(c){return c.filtro===1?"sale a liquidez si el S&amp;P 500 cae bajo su media de 200 días":c.filtro===2?"sale a liquidez si menos del "+Math.round(c.umbral*100)+" % de empresas van bien":"siempre invertido";}

  function pintar(){
    var R=J.resumen,G=["granja 1","granja 2","granja 3"],gc=G.map(function(k){return R[k][0];});
    var gmin=Math.min.apply(null,gc),gmax=Math.max.apply(null,gc);
    function hecho(t,r,sub){return '<div class="fact"><span>'+t+'</span><b class="'+cls(r[0])+'">'+pc(r[0])+'</b><span>al año · '+(sub||"")+'peor caída '+pc(r[1],0)+'</span></div>';}
    $("gr-facts").innerHTML=
      '<div class="fact destaca"><span>La Granja</span><b class="'+cls(gmax)+'">'+(gmin===gmax?pc(gmin):pc(gmin).replace(" %","")+' a '+pc(gmax))+'</b><span>al año, en 3 granjas distintas · peor caída '+pc(Math.min.apply(null,G.map(function(k){return R[k][1];})),0)+'</span></div>'+
      hecho("S&amp;P 500",R.spy)+hecho("Mono con dardos",R.mono,"el mono mediano · ")+hecho("Comprar lo que más ha subido",R.momentum,"la regla más simple · ");
    GRAF.pro($("gr-graf"),{filas:J.curva,k:1,nombre:"La Granja",valor:usd,clave:"pulso-graf-granja",
      comparar:[{k:4,nombre:"S&amp;P 500",on:true},{k:6,nombre:"Mono",clase:"ig",on:true},{k:7,nombre:"Lo que más sube",clase:"c3",on:false},{k:2,nombre:"Granja 2",clase:"c4",on:false},{k:3,nombre:"Granja 3",clase:"c4",on:false}],
      periodos:[{id:"1a",txt:"1 a",dias:366},{id:"3a",txt:"3 a",dias:1096},{id:"todo",txt:"Todo"}],defecto:"todo",fecha:fecha,
      txtPeriodo:function(p,f0){return p.id==="todo"?"Desde el "+fecha(f0[0]):p.id==="1a"?"Último año":"Últimos 3 años";}});
    $("gr-anios").innerHTML=J.campeones.map(function(c){
      return '<tr><td><b>'+c.año+'</b></td><td class="num up">'+pc(c.en_entreno)+' <span class="d small muted">al año en '+c.entrena.slice(0,4)+'–'+c.entrena.slice(-10,-6)+'</span></td><td class="num '+cls(c.ese_año)+'"><b>'+pc(c.ese_año)+'</b></td><td class="num '+cls(c.spy_ese_año)+'">'+pc(c.spy_ese_año)+'</td><td>'+(c.ese_año>c.spy_ese_año?'<span class="up">Sí</span>':'<span class="down">No</span>')+'</td></tr>';
    }).join("");
    $("gr-adn").innerHTML=J.campeones.map(function(c){
      return '<li><b>Campeón de '+c.año+'</b>: tiene '+c.n+' empresas, le gustan <i>'+gustos(c.w).join("</i>, <i>")+'</i>, y '+filtro(c)+'.</li>';}).join("");
    var gan=J.campeones.filter(function(c){return c.ese_año>c.spy_ese_año;}).length;
    $("gr-gana").textContent=gan+" de "+J.campeones.length;
    if(J.evolucion)GRAF.lineas($("gr-evo"),{filas:J.evolucion.map(function(h){return [h.gen,h.mejor*100,h.mediana*100];}),
      series:[{k:1,clase:"g-bot",nombre:"El mejor",area:true},{k:2,clase:"g-spy",nombre:"El bot mediano"}],
      fecha:function(g){return "Generación "+(g+1);},valor:function(v){return pc(v)+" sobre el S&P 500";},
      pie:'<div class="bt-ejes small muted"><span>Gen. 1</span><span>entreno 2018–2021</span><span>Gen. '+J.evolucion.length+'</span></div>'});
    $("gr-trampa").innerHTML=J.trampa.map(function(x){return '<b class="'+cls(x)+'">'+pc(x)+'</b>';}).join(" · ");
    $("gr-fechas").textContent="del "+fecha(J.desde)+" al "+fecha(J.hasta);
  }

  var cargado=false;
  function cargar(){
    if(cargado)return;cargado=true;
    fetch("bot/granja.json?v="+Date.now(),{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json();})
      .then(function(j){J=j;$("gr-cuerpo").hidden=false;$("gr-carga").hidden=true;pintar();})
      .catch(function(){cargado=false;$("gr-carga").textContent="No se ha podido cargar el experimento. Prueba a recargar.";});
  }
  function mirar(){if(location.hash==="#granja")cargar();}
  window.addEventListener("hashchange",mirar);mirar();
})();
