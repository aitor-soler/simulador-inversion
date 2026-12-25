// Mapa de calor del S&P 500: cada cuadro es una empresa, del tamaño de su valor en bolsa y del color de lo que sube o baja hoy.
// Datos: bot/web/mapa.json (sector y acciones, una vez a la semana) y bot/web/ahora.json (precios, cada 15 min).
(function(){
  "use strict";
  var caja=document.getElementById("mp-mapa");if(!caja)return;
  var $=function(id){return document.getElementById(id);};
  var BASE=null,AHORA=null,PORQUE=null,ultimoAncho=0;

  function num(x,d){return x.toLocaleString("es-ES",{minimumFractionDigits:d,maximumFractionDigits:d});}
  function pc(x){return (x>0?"+":x<0?"−":"")+num(Math.abs(x),2)+" %";}
  function bill(x){return x>=1e12?num(x/1e12,2)+" billones $":num(x/1e9,0)+" mil millones $";}

  // Color: rojo (−3 % o menos) · gris (0) · verde (+3 % o más)
  function color(dp){
    var t=Math.max(-1,Math.min(1,dp/3)),g=[65,69,84],v=t>=0?[34,160,84]:[214,48,58],a=Math.abs(t);
    a=Math.pow(a,0.75);
    return "rgb("+[0,1,2].map(function(i){return Math.round(g[i]+(v[i]-g[i])*a);}).join(",")+")";
  }

  // Algoritmo "squarified": reparte un rectángulo en trozos proporcionales lo más cuadrados posible.
  function squarify(items,x,y,w,h){
    var out=[],total=items.reduce(function(a,b){return a+b.v;},0);if(total<=0||w<=0||h<=0)return out;
    var esc=w*h/total,l=items.map(function(it){return {it:it,a:it.v*esc};});
    function peor(fila,lado){
      var s=0,mx=0,mn=Infinity;fila.forEach(function(r){s+=r.a;mx=Math.max(mx,r.a);mn=Math.min(mn,r.a);});
      return Math.max(lado*lado*mx/(s*s),(s*s)/(lado*lado*mn));
    }
    var fila=[];
    while(l.length){
      var lado=Math.min(w,h),r=l[0];
      if(!fila.length||peor(fila.concat([r]),lado)<=peor(fila,lado)){fila.push(r);l.shift();continue;}
      colocar();
    }
    if(fila.length)colocar();
    function colocar(){
      var s=fila.reduce(function(a,b){return a+b.a;},0);
      if(w>=h){var ancho=s/h,yy=y;fila.forEach(function(r){var alto=r.a/ancho;out.push({it:r.it,x:x,y:yy,w:ancho,h:alto});yy+=alto;});x+=ancho;w-=ancho;}
      else{var alto2=s/w,xx=x;fila.forEach(function(r){var an=r.a/alto2;out.push({it:r.it,x:xx,y:y,w:an,h:alto2});xx+=an;});y+=alto2;h-=alto2;}
      fila=[];
    }
    return out;
  }

  function pintar(){
    if(!BASE||!AHORA)return;
    var W=caja.clientWidth;if(!W)return;ultimoAncho=W;
    var movil=W<600,H=Math.round(movil?W*1.6:Math.min(W*0.56,640));
    var p=AHORA.p||{},sectores={};
    BASE.e.forEach(function(e){
      var q=p[e[0]];if(!q)return;
      var cap=q[0]*e[2];if(!(cap>0))return;
      (sectores[e[1]]=sectores[e[1]]||{nombre:e[1],v:0,emp:[],suma:0}).emp.push({s:e[0],v:cap,c:q[0],dp:q[1],sec:e[1]});
      sectores[e[1]].v+=cap;sectores[e[1]].suma+=cap*q[1];
    });
    var lista=Object.keys(sectores).map(function(k){var s=sectores[k];s.dp=s.suma/s.v;s.emp.sort(function(a,b){return b.v-a.v;});return s;})
      .sort(function(a,b){return b.v-a.v;});
    var total=lista.reduce(function(a,b){return a+b.v;},0),totalDp=lista.reduce(function(a,b){return a+b.suma;},0)/total;
    var h='',CAB=movil?15:17;
    squarify(lista,0,0,W,H).forEach(function(r){
      var s=r.it,cab=r.h>CAB+20&&r.w>50?CAB:0;
      h+='<div class="mp-sec" style="left:'+r.x+'px;top:'+r.y+'px;width:'+r.w+'px;height:'+r.h+'px">'+
        (cab?'<div class="mp-sec-cab" style="height:'+cab+'px"><b>'+s.nombre+'</b> <span>'+pc(s.dp)+'</span></div>':'');
      squarify(s.emp,0,cab,r.w,r.h-cab).forEach(function(t){
        var e=t.it,lado=Math.min(t.w,t.h),fs=Math.max(9,Math.min(26,lado/3.2,(t.w-6)/(e.s.length*0.68))),txt="";
        if(t.w>28&&t.h>16)txt='<b style="font-size:'+fs.toFixed(0)+'px">'+e.s+'</b>'+(t.w>44&&t.h>34?'<span style="font-size:'+Math.max(8,fs*0.62).toFixed(0)+'px">'+pc(e.dp)+'</span>':"");
        h+='<button type="button" class="mp-emp" data-s="'+e.s+'" style="left:'+t.x+'px;top:'+t.y+'px;width:'+t.w+'px;height:'+t.h+'px;background:'+color(e.dp)+'" aria-label="'+e.s+' '+pc(e.dp)+'">'+txt+'</button>';
      });
      h+='</div>';
    });
    caja.style.height=H+"px";
    caja.innerHTML=h+'<div class="mp-tip" id="mp-tip" hidden></div>';
    var abierta=window.CAL&&CAL.estado("us").abierta,fresco=AHORA.t&&(Date.now()/1000-AHORA.t)<40*60;
    $("mp-info").innerHTML=(abierta&&fresco?'<span class="cinta-et vivo">En directo</span>':'<span class="muted">Último cierre</span>')+
      ' · S&amp;P 500 (ponderado): <b class="'+(totalDp>0?"up":totalDp<0?"down":"")+'">'+pc(totalDp)+'</b> · '+BASE.e.length+' empresas';
    // Datos para el tooltip
    caja._emp={};lista.forEach(function(s){s.emp.forEach(function(e){caja._emp[e.s]=e;});});
  }

  caja.addEventListener("pointermove",function(ev){
    var b=ev.target.closest(".mp-emp"),tip=$("mp-tip");if(!tip)return;
    if(!b){tip.hidden=true;return;}
    var e=caja._emp[b.dataset.s],r=caja.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;
    var nom=(window.EMPRESAS||[]).filter(function(d){return d.id===e.s;})[0];
    tip.innerHTML='<b>'+(nom?nom.name+' · ':'')+e.s+'</b><span class="muted">'+e.sec+'</span>'+
      '<span>'+num(e.c,2)+' $ <b class="'+(e.dp>0?"up":e.dp<0?"down":"")+'">'+pc(e.dp)+'</b></span><span class="muted">Vale '+bill(e.v)+'</span>'+
      (PORQUE&&PORQUE.m&&PORQUE.m[e.s]?'<span class="mp-porque">📰 '+PORQUE.m[e.s].n[0][0].replace(/[&<>]/g,"")+'</span>':'');
    tip.hidden=false;
    var tw=tip.offsetWidth,th=tip.offsetHeight;
    tip.style.left=Math.min(r.width-tw-4,x+14)+"px";tip.style.top=(y+th+20>r.height?y-th-12:y+14)+"px";
  });
  caja.addEventListener("pointerleave",function(){var t=$("mp-tip");if(t)t.hidden=true;});
  caja.addEventListener("click",function(ev){var b=ev.target.closest(".mp-emp");if(b&&window.BUSCAR)BUSCAR.abrir(b.dataset.s);});

  function cargar(){
    var v=Math.floor(Date.now()/300000);
    Promise.all([
      BASE?null:fetch("bot/web/mapa.json?v="+Math.floor(Date.now()/36e5),{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}),
      fetch("bot/web/ahora.json?v="+v,{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}),
      fetch("bot/web/porque.json?v="+v,{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;})
    ]).then(function(r){
      if(r[0])BASE=r[0];if(r[1])AHORA=r[1];if(r[2])PORQUE=r[2];
      if(!BASE||!AHORA){$("mp-info").textContent="No se ha podido cargar el mapa ahora mismo.";return;}
      pintar();
    });
  }
  // Solo se carga cuando se ve (pestaña Buscar), y se repinta al cambiar el tamaño de la ventana.
  var cargado=false;
  function alVer(){if(caja.offsetParent===null)return;if(!cargado){cargado=true;cargar();setInterval(cargar,5*60*1000);}else if(caja.clientWidth!==ultimoAncho)pintar();}
  window.addEventListener("hashchange",function(){setTimeout(alVer,0);});
  window.addEventListener("resize",function(){clearTimeout(caja._t);caja._t=setTimeout(function(){if(caja.clientWidth!==ultimoAncho)pintar();},150);});
  if(window.MutationObserver)new MutationObserver(function(){setTimeout(alVer,0);}).observe($("bs-res"),{attributes:true,attributeFilter:["hidden"]});
  document.addEventListener("DOMContentLoaded",alVer);
  setTimeout(alVer,0);
})();
