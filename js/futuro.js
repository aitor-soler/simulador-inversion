// ¿Cuánto tendré? Lo que podría valer invertir cada mes con los años, en tres escenarios, y el efecto del interés compuesto.
(function(){
  "use strict";
  var $=function(id){return document.getElementById(id);};
  if(!$("fu-res"))return;
  var ESC={malo:0.03,normal:0.06,bueno:0.09},INFL=0.02,MAX=70,CLAVE="simulador-futuro";
  var campos=["fu-edad","fu-mes","fu-ya","fu-sube","fu-obj"];

  function n(id,min,max,def){var v=parseFloat(String($(id).value).replace(",","."));return isNaN(v)?def:Math.min(max,Math.max(min,v));}
  function eur(x){return Math.round(x).toLocaleString("es-ES",{useGrouping:"always"})+" €";}
  function eurCorto(x){return x>=1e6?(x/1e6).toLocaleString("es-ES",{maximumFractionDigits:2})+" millones €":eur(x);}

  // Simula mes a mes desde la edad de ahora hasta MAX. Devuelve, por cada edad cumplida, lo puesto y el valor de cada escenario.
  function simular(edad,mes,ya,sube,real,retraso){
    var anios=MAX-edad,v={malo:ya,normal:ya,bueno:ya},puesto=ya,cuota=mes,filas=[[edad,ya,ya,ya,ya]],def=1,nominal=[ya];
    var rm={};Object.keys(ESC).forEach(function(k){rm[k]=Math.pow(1+ESC[k],1/12)-1;});
    for(var a=1;a<=anios;a++){
      var empieza=a>(retraso||0);
      for(var m=0;m<12;m++){
        Object.keys(v).forEach(function(k){v[k]=v[k]*(1+rm[k])+(empieza?cuota:0);});
        if(empieza)puesto+=cuota;
      }
      if(empieza)cuota*=1+sube;
      def=real?Math.pow(1+INFL,a):1;
      filas.push([edad+a,puesto/def,v.malo/def,v.normal/def,v.bueno/def]);
      nominal.push(puesto);
    }
    filas.nominal=nominal;
    return filas;
  }

  function guardar(){try{var o={};campos.forEach(function(id){o[id]=$(id).value;});o.real=$("fu-real").checked;localStorage.setItem(CLAVE,JSON.stringify(o));}catch(e){}}
  function cargar(){try{var o=JSON.parse(localStorage.getItem(CLAVE)||"null");if(!o)return;campos.forEach(function(id){if(o[id]!=null)$(id).value=o[id];});$("fu-real").checked=o.real!==false;}catch(e){}}

  function pintar(){
    var edad=Math.round(n("fu-edad",14,MAX-1,19)),mes=n("fu-mes",0,1e6,200),ya=n("fu-ya",0,1e9,0),sube=n("fu-sube",0,20,0)/100,real=$("fu-real").checked;
    var obj=$("fu-obj");obj.min=edad+1;var eo=Math.round(n("fu-obj",edad+1,MAX,40));obj.value=eo;$("fu-obj-v").textContent=eo+" años";
    var f=simular(edad,mes,ya,sube,real,0),fo=f[eo-edad];
    var puesto=fo[1],normal=fo[3],interes=Math.max(0,normal-puesto),pct=normal>0?interes/normal:0;

    // Punto de inflexión: el primer año en que lo que gana tu dinero (escenario normal) supera lo que pones tú.
    var cruce=null;
    for(var i=1;i<f.length;i++){var gan=(f[i][3]-f[i-1][3])-(f[i][1]-f[i-1][1]);if(gan>f[i][1]-f[i-1][1]&&f[i][1]-f[i-1][1]>0){cruce=f[i][0];break;}}
    // El precio de esperar 5 años.
    var tarde=eo-edad>5?simular(edad,mes,ya,sube,real,5)[eo-edad][3]:null;

    var h='<div class="fu-cifra"><span class="muted">A los '+eo+' años tendrías unos</span><b>'+eurCorto(normal)+'</b>'+
      '<span class="small muted">entre '+eurCorto(fo[2])+' si va mal y '+eurCorto(fo[4])+' si va bien'+(real?' · en euros de hoy':'')+'</span></div>';
    h+='<div class="fu-barra" role="img" aria-label="'+Math.round((1-pct)*100)+' % lo has puesto tú y '+Math.round(pct*100)+' % es interés compuesto">'+
      '<i class="tu" style="width:'+((1-pct)*100).toFixed(1)+'%"></i><i class="int" style="width:'+(pct*100).toFixed(1)+'%"></i></div>'+
      '<div class="fu-partes"><span><i class="tu"></i>Lo has puesto tú: <b>'+eur(puesto)+'</b>'+(real?' <span class="muted small">(en euros de hoy; en total habrás metido '+eur(f.nominal[eo-edad])+')</span>':'')+'</span><span><i class="int"></i>Lo ha ganado tu dinero: <b>'+eur(interes)+'</b> ('+Math.round(pct*100)+' %)</span></div>';
    var notas=[];
    if(cruce)notas.push('📈 <b>A los '+cruce+' años</b> tu dinero empezaría a ganar al año más de lo que tú pones. A partir de ahí, crece más solo que por ti.');
    if(tarde!==null&&mes>0)notas.push('⏳ <b>Si empezaras 5 años más tarde</b>, a los '+eo+' tendrías '+eurCorto(tarde)+': <b>'+eurCorto(normal-tarde)+' menos</b>, aunque solo habrías dejado de poner '+eur(mes*12*5)+'.');
    if(mes>0)notas.push('☕ '+eur(mes)+' al mes son unos '+eur(mes/30)+' al día.');
    if(notas.length)h+='<ul class="fu-notas">'+notas.map(function(t){return '<li>'+t+'</li>';}).join("")+'</ul>';
    $("fu-res").innerHTML=h;

    // Gráfica hasta la edad elegida (o un poco más, para que se vea la curva)
    var hasta=Math.min(MAX,Math.max(eo,edad+10)),filas=f.slice(0,hasta-edad+1).map(function(x){return [x[0],x[3],x[2],x[4],x[1]];});
    if(window.GRAF)GRAF.lineas($("fu-graf"),{filas:filas,
      series:[{k:1,clase:"g-bot",nombre:"Normal",area:true},{k:3,clase:"g-ig",nombre:"Bueno"},{k:2,clase:"g-spy",nombre:"Malo"},{k:4,clase:"g-base",nombre:"Has puesto"}],
      fecha:function(e){return "A los "+e+" años";},valor:eur,
      pie:'<div class="bt-ejes small muted"><span>'+edad+' años</span><span>'+hasta+' años</span></div>'});

    var hitos=[20,25,30,35,40,45,50,55,60,65,70].filter(function(e){return e>edad;});
    if(hitos.indexOf(eo)<0){hitos.push(eo);hitos.sort(function(a,b){return a-b;});}
    document.querySelector(".fu-tabla thead th:nth-child(2)").textContent=real?"Has puesto (en € de hoy)":"Has puesto";
    $("fu-tabla").innerHTML=hitos.map(function(e){var x=f[e-edad];
      return '<tr'+(e===eo?' class="fu-marca"':'')+'><td>'+e+' años</td><td class="num">'+eur(x[1])+'</td><td class="num">'+eur(x[2])+'</td><td class="num"><b>'+eur(x[3])+'</b></td><td class="num">'+eur(x[4])+'</td></tr>';}).join("");
    guardar();
  }

  cargar();
  campos.forEach(function(id){$(id).addEventListener("input",pintar);});
  $("fu-real").addEventListener("change",pintar);
  $("fu-usar").addEventListener("click",function(){
    try{var I=window.INV,v=I.calcular().posiciones.reduce(function(a,p){return a+I.valorPos(p);},0);$("fu-ya").value=Math.round(v);}catch(e){}
    pintar();
  });
  pintar();
})();
