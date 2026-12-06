// Portada para quien entra por primera vez (sin cuenta y sin datos) y modo demo con una cartera de ejemplo.
(function(){
  "use strict";
  var $=function(id){return document.getElementById(id);};
  var CLAVES=["simulador-compras","simulador-precios","simulador-objetivos","simulador-ajustes","simulador-seguimiento"];
  var DEMO_K="pulso-demo";

  function enDemo(){try{return localStorage.getItem(DEMO_K)==="1";}catch(e){return false;}}
  function conSesion(){
    try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k))return true;}}catch(e){}
    return false;
  }
  function tieneDatos(){
    try{var o=JSON.parse(localStorage.getItem("simulador-compras")||"[]");return Array.isArray(o)&&o.length>0;}catch(e){return false;}
  }
  var visitante=!conSesion()&&!tieneDatos()&&!enDemo();

  // Quien llega sin cuenta ni datos ve primero la presentación.
  if(visitante&&(!location.hash||location.hash==="#inicio"))history.replaceState(null,"","#presentacion");

  // ---------- Modo demo ----------
  function empezarDemo(){
    var msg=$("pt-demo-msg");
    if(tieneDatos()&&!enDemo()){msg.textContent="Este navegador ya tiene tus datos guardados, así que no pongo la demo encima. Ábrela en otro navegador o en una ventana privada.";return;}
    try{
      Object.keys(window.DEMO||{}).forEach(function(k){localStorage.setItem(k,JSON.stringify(window.DEMO[k]));});
      localStorage.setItem(DEMO_K,"1");
    }catch(e){msg.textContent="Tu navegador no deja guardar datos, así que no puedo abrir la demo.";return;}
    location.hash="#inicio";location.reload();
  }
  function salirDemo(){
    try{CLAVES.forEach(function(k){localStorage.removeItem(k);});localStorage.removeItem(DEMO_K);}catch(e){}
    location.hash="#presentacion";location.reload();
  }
  window.PULSO_DEMO={activa:enDemo,salir:function(){try{CLAVES.forEach(function(k){localStorage.removeItem(k);});localStorage.removeItem(DEMO_K);}catch(e){}}};
  $("pt-demo").addEventListener("click",empezarDemo);
  $("pt-demo2").addEventListener("click",empezarDemo);
  $("demo-salir").addEventListener("click",salirDemo);
  $("demo-banda").hidden=!enDemo();
  if(enDemo())document.documentElement.classList.add("en-demo");
  if(enDemo()){$("pt-demo").textContent="Volver a la demo";$("pt-demo2").textContent="Volver a la demo";}

  // ---------- Los bots, en directo ----------
  function pc(x){return (x>0?"+":x<0?"−":"")+Math.abs(x*100).toLocaleString("es-ES",{minimumFractionDigits:1,maximumFractionDigits:1})+" %";}
  function cls(x){return x>0?"up":x<0?"down":"";}
  function fecha(f){var p=String(f).split("-");return p[2]+"/"+p[1]+"/"+p[0];}
  function datos(f){return fetch(f+"?v="+Math.floor(Date.now()/600000),{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});}
  var cargado=false;
  function cargar(){
    if(cargado)return;cargado=true;
    Promise.all([datos("bot/datos.json"),datos("bot/datos_ia.json")]).then(function(r){
      var R=r[0],IA=r[1],cr=R&&R.curva||[],ci=IA&&IA.curva||[];
      if(cr.length<2){$("pt-marcador").innerHTML='<p class="small muted">Los bots aún no tienen datos.</p>';return;}
      function fila(nom,c,href,extra){
        var v=c[c.length-1][1]/c[0][1]-1,s=c[c.length-1][2]/c[0][2]-1,gana=v>=s;
        return '<a class="pt-fila" href="'+href+'"><span class="pt-nom">'+nom+'<span class="small muted">'+extra+'</span></span>'+
          '<b class="vs-num '+cls(v)+'">'+pc(v)+'</b><span class="pt-vs '+(gana?"up":"down")+'">'+(gana?"le gana":"pierde")+' al S&amp;P 500<br><b>'+pc(s)+'</b></span></a>';
      }
      $("pt-marcador").innerHTML=fila("Bot de reglas",cr,"#bot","desde el "+fecha(cr[0][0]))+
        (ci.length>=2?fila("Bot IA",ci,"#bot-ia","desde el "+fecha(ci[0][0])):'<div class="pt-fila"><span class="pt-nom">Bot IA<span class="small muted">empezó el 04/12/2026</span></span><span class="small muted">acaba de empezar</span></div>');
      $("pt-desde").textContent="· cierre del "+fecha(cr[cr.length-1][0]);
      if(window.GRAF)GRAF.lineas($("pt-graf"),{filas:cr,base:cr[0][1],
        series:[{k:1,clase:"g-bot",nombre:"Bot de reglas",area:true},{k:2,clase:"g-spy",nombre:"S&amp;P 500"}],
        fecha:fecha,valor:function(x){return x.toLocaleString("es-ES",{maximumFractionDigits:0,useGrouping:"always"})+" $";}});
    });
  }
  function alMostrar(){if(location.hash==="#presentacion")cargar();}
  window.addEventListener("hashchange",alMostrar);
  document.addEventListener("DOMContentLoaded",alMostrar);
})();
