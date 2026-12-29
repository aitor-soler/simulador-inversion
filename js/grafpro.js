// Gráfica «tipo Revolut»: valor grande arriba, cambio del periodo en verde o rojo, curva suave,
// máximo y mínimo marcados, botones de periodo y, al pasar el dedo, el valor y la fecha de ese día.
// GRAF.pro(caja, {filas:[[fecha,v1,v2,...]], k:1, comparar:[{k:2,nombre:"S&P 500",on:true}],
//   periodos:[{id:"1m",txt:"1 m",dias:31},...,{id:"todo",txt:"Todo"}], defecto:"todo", clave:"localStorage",
//   fecha:fn, valor:fn, txtPeriodo:fn(periodo, primeraFila)})
(function(){
  "use strict";
  var n=0;
  function dia(f){return new Date(String(f).slice(0,10)+"T12:00:00");}
  function pc(x){return (x>=0?"+":"−")+Math.abs(x*100).toLocaleString("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2})+" %";}
  // Curva monótona (no se pasa de los puntos reales, como la de Revolut).
  function suave(P){
    var m=P.length;if(m<2)return "";if(m===2)return "M"+P[0][0]+","+P[0][1]+"L"+P[1][0]+","+P[1][1];
    var d=[],t=[],i;
    for(i=0;i<m-1;i++)d.push((P[i+1][1]-P[i][1])/(P[i+1][0]-P[i][0]));
    t[0]=d[0];t[m-1]=d[m-2];
    for(i=1;i<m-1;i++)t[i]=d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]);
    var s="M"+P[0][0].toFixed(1)+","+P[0][1].toFixed(1);
    for(i=0;i<m-1;i++){var h=(P[i+1][0]-P[i][0])/3;
      s+="C"+(P[i][0]+h).toFixed(1)+","+(P[i][1]+t[i]*h).toFixed(1)+" "+(P[i+1][0]-h).toFixed(1)+","+(P[i+1][1]-t[i+1]*h).toFixed(1)+" "+P[i+1][0].toFixed(1)+","+P[i+1][1].toFixed(1);}
    return s;
  }
  function partir(txt){var m=String(txt).match(/^(.*?)(,\d+.*)$/);return m?m[1]+'<small>'+m[2]+'</small>':txt;}

  function pro(g,o){
    var todas=o.filas||[],K=o.k||1,cmp=(o.comparar||[]).map(function(s){return {k:s.k,nombre:s.nombre,clase:s.clase||"",on:s.on};});
    if(todas.length<2){g.innerHTML='<p class="small muted">'+(o.vacio||"Aún no hay datos suficientes para la gráfica.")+'</p>';return false;}
    var fin=dia(todas[todas.length-1][0]),ini=dia(todas[0][0]),span=(fin-ini)/864e5;
    // Solo los periodos que cambian algo (si el bot lleva 5 semanas, «3 m» sería igual que «Todo»).
    var per=(o.periodos||[{id:"todo",txt:"Todo"}]).filter(function(p){return !p.dias||p.dias<span-1;});
    var guard=null;try{guard=o.clave&&localStorage.getItem(o.clave);}catch(e){}
    var actual=per.filter(function(p){return p.id===guard;})[0]||per.filter(function(p){return p.id===o.defecto;})[0]||per[per.length-1];
    try{var gc=o.clave&&JSON.parse(localStorage.getItem(o.clave+"-cmp")||"null");if(gc)cmp.forEach(function(s){if(gc[s.k]!=null)s.on=gc[s.k];});}catch(e){}
    var id="gp"+(++n);

    g.classList.add("gp");
    g.innerHTML='<div class="gp-cab"><div class="gp-valor"></div><div class="gp-cambio"></div><div class="gp-otros small"></div></div>'+
      '<div class="gp-lienzo"></div>'+
      '<div class="gp-pie"><div class="gp-per" role="tablist" aria-label="Periodo">'+per.map(function(p){return '<button type="button" role="tab" data-p="'+p.id+'">'+p.txt+'</button>';}).join("")+'</div>'+
      (cmp.length?'<div class="gp-cmp">'+cmp.map(function(s,j){return '<button type="button" class="gp-chip '+s.clase+'" data-c="'+j+'" aria-pressed="false"><i></i>'+s.nombre+'</button>';}).join("")+'</div>':'')+'</div>';
    var cab=g.querySelector(".gp-cab"),vEl=cab.querySelector(".gp-valor"),cEl=cab.querySelector(".gp-cambio"),oEl=cab.querySelector(".gp-otros"),lz=g.querySelector(".gp-lienzo");
    var filas,base,X,Y,W=640,H=210;

    var A=o.aportado;
    // Lo ganado entre dos filas, sin contar el dinero que se ha metido o sacado entre medias.
    function gan(a,b,k){var pa=filas[a],pb=filas[b],va=pa[k],vb=pb[k];if(va==null||vb==null)return null;
      var ap=A?(pb[A]-pa[A]):0,dif=vb-va-ap,den=va+Math.max(0,ap);return {dif:dif,pc:den>0?dif/den:0};}
    function cabecera(i,quieto){
      var p=filas[i],v=p[K],G=gan(0,i,K),dif=G.dif,cls=dif>=0?"up":"down";
      vEl.innerHTML=partir(o.valor(v));
      cEl.className="gp-cambio "+cls;
      cEl.innerHTML=(dif>=0?"+":"−")+o.valor(Math.abs(dif))+' <span class="gp-tri">'+(dif>=0?"▲":"▼")+'</span> '+pc(G.pc).replace(/^[+−]/,"")+
        ' <span class="gp-cuando">· '+(quieto?(o.txtPeriodo?o.txtPeriodo(actual,filas[0]):actual.txt):o.fecha(p[0]))+'</span>';
      oEl.innerHTML=cmp.filter(function(s){return s.on&&p[s.k]!=null&&filas[0][s.k];}).map(function(s){
        var r=A?gan(0,i,s.k).pc:p[s.k]/filas[0][s.k]-1;return '<span class="gp-o '+s.clase+'"><i></i>'+s.nombre+' <b class="'+(r>=0?"up":"down")+'">'+pc(r)+'</b></span>';}).join("")+
        (quieto?"":'<span class="gp-o">'+(i>0&&filas[i-1][K]?(function(){var d=gan(i-1,i,K);return 'Ese día <b class="'+(d.dif>=0?"up":"down")+'">'+pc(d.pc)+'</b>';})():'')+'</span>')+
        (A?'<span class="gp-o gp-ap"><i></i>Has puesto '+o.valor(p[A])+'</span>':'');
    }

    function pintar(){
      var desde=actual.dias?new Date(fin-actual.dias*864e5):null;
      filas=todas.filter(function(p){return !desde||dia(p[0])>=desde;});
      if(filas.length<2)filas=todas.slice(-2);
      base=filas[0][K];
      var activos=cmp.filter(function(s){return s.on;});
      // Las de comparar empiezan donde empieza el bot: «si lo mismo hubiera estado en el S&P 500 este periodo».
      function norm(s,p){if(A)return p[s.k];return p[s.k]==null||!filas[0][s.k]?null:p[s.k]/filas[0][s.k]*base;}
      var min=Infinity,max=-Infinity,imin=0,imax=0;
      filas.forEach(function(p,i){var v=p[K];if(v<min){min=v;imin=i;}if(v>max){max=v;imax=i;}});
      var lo=min,hi=max;
      activos.forEach(function(s){filas.forEach(function(p){var v=norm(s,p);if(v!=null){lo=Math.min(lo,v);hi=Math.max(hi,v);}});});
      if(A)filas.forEach(function(p){lo=Math.min(lo,p[A]);hi=Math.max(hi,p[A]);});else{lo=Math.min(lo,base);hi=Math.max(hi,base);}
      var pad=(hi-lo)*0.12||base*0.01;lo-=pad;hi+=pad*1.4;
      X=function(i){return W*i/(filas.length-1);};
      Y=function(v){return H*(1-(v-lo)/(hi-lo));};
      var sube=gan(0,filas.length-1,K).dif>=0;
      g.classList.toggle("gp-baja",!sube);
      var linea=suave(filas.map(function(p,i){return [X(i),Y(p[K])];}));
      var svg='<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".32"/><stop offset=".75" stop-color="currentColor" stop-opacity=".04"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>';
      [0.2,0.4,0.6,0.8].forEach(function(f){svg+='<line class="gp-rej" x1="0" x2="'+W+'" y1="'+(H*f)+'" y2="'+(H*f)+'"/>';});
      for(var r=1;r<6;r++)svg+='<line class="gp-rej" y1="0" y2="'+H+'" x1="'+(W*r/6)+'" x2="'+(W*r/6)+'"/>';
      if(A)svg+='<path class="gp-base" d="'+filas.map(function(p,i){return (i?"H"+X(i).toFixed(1)+"V":"M0,")+Y(p[A]).toFixed(1);}).join("")+'"/>';
      else svg+='<line class="gp-base" x1="0" x2="'+W+'" y1="'+Y(base).toFixed(1)+'" y2="'+Y(base).toFixed(1)+'"/>';
      activos.forEach(function(s){
        var pts=[];filas.forEach(function(p,i){var v=norm(s,p);if(v!=null)pts.push([X(i),Y(v)]);});
        svg+='<path class="gp-otra '+s.clase+'" d="'+suave(pts)+'"/>';});
      svg+='<path class="gp-area" style="fill:url(#'+id+')" d="'+linea+'L'+W+','+H+'L0,'+H+'Z"/><path class="gp-linea" d="'+linea+'"/></svg>';
      function eti(i,v,arriba){var x=X(i)/W*100;
        return '<span class="gp-eti '+(arriba?"gp-max":"gp-min")+'" style="left:'+Math.max(0,Math.min(100,x))+'%;top:'+(Y(v)/H*100)+'%;--dx:'+(x<12?"0%":x>88?"-100%":"-50%")+'">'+o.valor(v)+'</span>';}
      lz.innerHTML=svg+(max>min?eti(imax,max,true)+eti(imin,min,false):"")+
        '<span class="gp-fin" style="top:'+(Y(filas[filas.length-1][K])/H*100)+'%"></span><div class="gp-cruz" hidden></div><span class="gp-punto" hidden></span>';
      lz.classList.remove("gp-dib");void lz.offsetWidth;lz.classList.add("gp-dib");
      [].forEach.call(g.querySelectorAll(".gp-per button"),function(b){var a=b.getAttribute("data-p")===actual.id;b.classList.toggle("on",a);b.setAttribute("aria-selected",a);});
      [].forEach.call(g.querySelectorAll(".gp-chip"),function(b){var s=cmp[+b.getAttribute("data-c")];b.classList.toggle("on",s.on);b.setAttribute("aria-pressed",s.on);});
      cabecera(filas.length-1,true);
      g.setAttribute("aria-label",(o.nombre||"Valor")+": "+o.valor(filas[filas.length-1][K])+", "+pc(gan(0,filas.length-1,K).pc)+" "+(o.txtPeriodo?o.txtPeriodo(actual,filas[0]):actual.txt));
    }

    function mover(ev){
      var r=lz.getBoundingClientRect(),x=(ev.touches?ev.touches[0].clientX:ev.clientX)-r.left;
      var i=Math.max(0,Math.min(filas.length-1,Math.round(x/r.width*(filas.length-1)))),left=(X(i)/W*100)+"%";
      var cz=lz.querySelector(".gp-cruz"),pt=lz.querySelector(".gp-punto");
      cz.hidden=false;cz.style.left=left;pt.hidden=false;pt.style.left=left;pt.style.top=(Y(filas[i][K])/H*100)+"%";
      g.classList.add("gp-tocando");cabecera(i,false);
    }
    function salir(){var cz=lz.querySelector(".gp-cruz"),pt=lz.querySelector(".gp-punto");if(cz)cz.hidden=true;if(pt)pt.hidden=true;g.classList.remove("gp-tocando");cabecera(filas.length-1,true);}
    lz.addEventListener("pointermove",mover);lz.addEventListener("pointerdown",mover);
    lz.addEventListener("pointerleave",salir);lz.addEventListener("pointerup",function(e){if(e.pointerType!=="mouse")salir();});lz.addEventListener("pointercancel",salir);
    g.querySelector(".gp-per").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;
      actual=per.filter(function(p){return p.id===b.getAttribute("data-p");})[0];try{o.clave&&localStorage.setItem(o.clave,actual.id);}catch(x){}pintar();});
    var cc=g.querySelector(".gp-cmp");if(cc)cc.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;
      var s=cmp[+b.getAttribute("data-c")];s.on=!s.on;
      try{var m={};cmp.forEach(function(x){m[x.k]=x.on;});o.clave&&localStorage.setItem(o.clave+"-cmp",JSON.stringify(m));}catch(x){}pintar();});
    pintar();
    return true;
  }
  window.GRAF=window.GRAF||{};window.GRAF.pro=pro;
})();
