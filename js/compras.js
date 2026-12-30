// Mis inversiones: apuntar operaciones, ver lo que tienes y cuánto vale.
(function(){
  "use strict";
  var S=window.SIM,I=window.INV,$=function(id){return document.getElementById(id);};
  var editando=null;          // id de la operación que se está editando
  var ultimos=[];             // los dos últimos campos tocados de acciones / precio / importe
  var cambioManual=false;     // true si has escrito tú el cambio
  var pedido=0;

  // Moneda del formulario: etiquetas y cambio del día (BCE).
  function monedaForm(){
    var usd=$("m-moneda").value==="USD";
    [].forEach.call(document.querySelectorAll(".m-sim"),function(e){e.textContent=usd?"$":"€";});
    $("m-cambio-box").hidden=!usd;
    if(usd&&!cambioManual)buscarCambio();
  }
  function buscarCambio(){
    var f=$("m-fecha").value,info=$("m-cambio-info"),n=++pedido;
    if(!f){info.textContent="";return;}
    info.textContent="Buscando el cambio del BCE…";
    I.tipoCambio(f).then(function(x){
      if(n!==pedido||cambioManual)return;
      $("m-cambio").value=x.valor;error("m-cambio","");
      info.textContent="Cambio oficial del BCE"+(x.fecha!==f?" del "+I.fechaEs(x.fecha)+" (el último publicado antes de esa fecha)":"")+": 1 $ = "+I.num(x.valor,4)+" €.";
    }).catch(function(){if(n===pedido)info.textContent="No he podido buscar el cambio. Escríbelo tú (lo ves en la operación de tu bróker).";});
  }
  $("m-moneda").addEventListener("change",function(){monedaForm();});
  $("m-cambio").addEventListener("input",function(){cambioManual=true;$("m-cambio-info").textContent="Cambio escrito por ti.";});

  // ---------- Formulario ----------
  $("m-emp").innerHTML=S.opciones(null)+'<option value="otra">Otra…</option>';
  function reiniciarForm(){
    editando=null;ultimos=[];
    $("m-fecha").value=I.hoy();$("m-fecha").max=I.hoy();
    ["m-acciones","m-precio","m-importe","m-nota"].forEach(function(id){$(id).value="";});
    $("m-comision").value=I.ajustes.fee;
    $("m-moneda").value=I.ajustes.moneda==="EUR"?"EUR":"USD";cambioManual=false;$("m-cambio").value="";
    monedaForm();
    $("m-guardar").textContent="Guardar operación";$("m-cancelar").hidden=true;
    $("t-form").textContent="Apuntar una operación";
    ["m-fecha","m-acciones","m-precio","m-importe","m-comision","m-otra","m-cambio"].forEach(function(id){error(id,"");});
    actualizarVenderTodo();
  }
  $("m-emp").addEventListener("change",function(e){
    $("m-otra-box").hidden=(e.target.value!=="otra");actualizarVenderTodo();
    var d=S.porId(e.target.value);if(d&&d.moneda){$("m-moneda").value=d.moneda;monedaForm();}   // los ETF van en euros
  });
  $("m-tipo").addEventListener("change",actualizarVenderTodo);
  $("m-otra").addEventListener("input",actualizarVenderTodo);
  $("m-fecha").addEventListener("change",function(){actualizarVenderTodo();if(!cambioManual&&$("m-moneda").value==="USD")buscarCambio();});

  // Con dos de los tres campos (acciones, precio, importe) se calcula el tercero.
  function leerNum(id){var v=parseFloat(String($(id).value).replace(",","."));return isNaN(v)?null:v;}
  ["m-acciones","m-precio","m-importe"].forEach(function(id){
    $(id).addEventListener("input",function(){
      ultimos=ultimos.filter(function(x){return x!==id;});ultimos.push(id);if(ultimos.length>2)ultimos.shift();
      if(ultimos.length<2)return;
      var a=leerNum("m-acciones"),p=leerNum("m-precio"),im=leerNum("m-importe");
      var falta=["m-acciones","m-precio","m-importe"].filter(function(x){return ultimos.indexOf(x)===-1;})[0];
      if(falta==="m-importe"&&a>0&&p>0)$("m-importe").value=(Math.round(a*p*100)/100).toFixed(2);
      if(falta==="m-acciones"&&p>0&&im>0)$("m-acciones").value=+(im/p).toFixed(6);
      if(falta==="m-precio"&&a>0&&im>0)$("m-precio").value=+(im/a).toFixed(4);
    });
  });

  function opDelForm(){
    var emp=$("m-emp").value;
    return {id:editando||I.nuevoId(),fecha:$("m-fecha").value,tipo:$("m-tipo").value,emp:emp,
      nombre:emp==="otra"?$("m-otra").value.trim().slice(0,40):"",
      acciones:leerNum("m-acciones"),precio:leerNum("m-precio"),importe:leerNum("m-importe"),
      comision:leerNum("m-comision"),nota:$("m-nota").value.trim().slice(0,80),
      moneda:$("m-moneda").value==="USD"?"USD":"EUR",cambio:$("m-moneda").value==="USD"?leerNum("m-cambio"):null};
  }
  // Acciones que tenías de esa empresa en esa fecha (sin contar la operación que editas).
  function accionesEnFecha(o){
    var otras=I.ops.filter(function(x){return x.id!==editando&&x.fecha<=o.fecha;});
    var r=I.calcular(otras),k=I.clave(o);
    var p=r.posiciones.filter(function(x){return x.clave===k;})[0];
    return p?p.acciones:0;
  }
  function actualizarVenderTodo(){
    var o=opDelForm(),btn=$("m-todo");
    if(o.tipo!=="venta"||(o.emp==="otra"&&!o.nombre)){btn.hidden=true;return;}
    var t=accionesEnFecha(o);
    btn.hidden=!(t>0);btn.textContent="Vender todo ("+I.num(t,6)+" acciones)";btn.dataset.n=t;
  }
  $("m-todo").addEventListener("click",function(){
    $("m-acciones").value=+(+$("m-todo").dataset.n).toFixed(6);
    $("m-acciones").dispatchEvent(new Event("input"));
  });

  function error(id,msg){
    var el=$(id+"-err");if(el)el.textContent=msg||"";
    $(id).setAttribute("aria-invalid",msg?"true":"false");return !msg;
  }
  function validar(o){
    var ok=true;
    ok=error("m-fecha",!o.fecha?"Pon la fecha de la operación.":(o.fecha>I.hoy()?"La fecha no puede ser futura.":""))&&ok;
    if(o.emp==="otra")ok=error("m-otra",!o.nombre?"Escribe el nombre de la empresa.":"")&&ok;
    ok=error("m-acciones",!(o.acciones>0)?"Pon cuántas acciones (pueden ser fracciones, como 0,25).":"")&&ok;
    var enMon=o.moneda==="USD"?"en dólares":"en euros";
    ok=error("m-precio",!(o.precio>0)?"Pon el precio por acción "+enMon+".":"")&&ok;
    ok=error("m-importe",!(o.importe>0)?"Pon el importe "+enMon+".":(o.importe>1000000?"El importe máximo es 1.000.000.":""))&&ok;
    if(o.moneda==="USD")ok=error("m-cambio",!(o.cambio>0)?"Falta el cambio de ese día (euros por 1 dólar).":(o.cambio<0.5||o.cambio>1.5?"Ese cambio no parece real: 1 dólar suele valer entre 0,80 y 1,00 €.":""))&&ok;
    // Una misma empresa, siempre en la misma moneda (si no, las cuentas se mezclan).
    var misma=I.ops.filter(function(x){return x.id!==editando&&I.clave(x)===I.clave(o);})[0];
    if(misma&&I.moneda(misma)!==o.moneda)ok=error("m-precio","Ya tienes "+I.nombre(o)+" apuntada en "+(I.moneda(misma)==="USD"?"dólares":"euros")+". Usa la misma moneda para todas sus operaciones.")&&ok;
    ok=error("m-comision",(o.comision===null||o.comision<0)?"La comisión no puede ser negativa. Si no hubo, pon 0.":"")&&ok;
    if(ok&&Math.abs(o.acciones*o.precio-o.importe)>Math.max(0.05,o.importe*0.02))
      ok=error("m-importe","No cuadra: "+I.num(o.acciones,6)+" acciones a "+I.mon(o.precio,o.moneda)+" son "+I.mon(o.acciones*o.precio,o.moneda)+". Revisa los tres datos.");
    if(ok&&o.tipo==="venta"){
      var t=accionesEnFecha(o);
      if(o.acciones>t+1e-6)ok=error("m-acciones",t>0?"En esa fecha solo tenías "+I.num(t,6)+" acciones de "+I.nombre(o)+".":"En esa fecha no tenías acciones de "+I.nombre(o)+". Apunta antes la compra.")&&ok;
    }
    return ok;
  }
  $("m-form").addEventListener("submit",function(e){
    e.preventDefault();
    var o=opDelForm();
    if(!validar(o)){var bad=document.querySelector('#m-form [aria-invalid="true"]');if(bad)bad.focus();return;}
    o.importe=Math.round(o.importe*100)/100;o.comision=Math.round(o.comision*100)/100;
    if(editando){I.ops=I.ops.map(function(x){return x.id===editando?o:x;});}
    else I.ops.push(o);
    var era=editando;
    I.ajustes.fee=o.comision;I.ajustes.moneda=o.moneda;
    if(o.moneda!=="USD")delete o.cambio;
    var ok=I.guardar();
    // Si es la primera vez que apuntas esta empresa, usa su precio como precio actual.
    var k=I.clave(o),pk=I.precios[k];
    if(!pk||(pk.moneda||"EUR")!==o.moneda||pk.fecha<o.fecha){I.precios[k]={precio:o.precio,moneda:o.moneda,fecha:o.fecha,auto:false};I.guardar();}
    msg(ok?(era?"Cambios guardados.":"Operación guardada."):"Apuntada, pero el navegador no deja guardarla. Descarga una copia antes de cerrar.");
    reiniciarForm();cerrar("dlg-op");pmsg(document.getElementById("m-msg").textContent);
  });
  $("m-cancelar").addEventListener("click",function(){reiniciarForm();msg("");cerrar("dlg-op");});
  function msg(t){$("m-msg").textContent=t;}

  // ---------- Lista de operaciones ----------
  function pintarOps(){
    var lista=I.ops.slice().sort(function(a,b){return a.fecha<b.fecha?1:(a.fecha>b.fecha?-1:0);});
    $("m-vacio").hidden=lista.length>0;$("m-lista").hidden=!lista.length;
    var MESES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"],mesAnt="";
    $("m-tabla").innerHTML=lista.map(function(o){
      var sin=!(o.acciones>0),m=o.fecha.slice(0,7),cab="";
      if(m!==mesAnt){mesAnt=m;cab='<h3 class="mov-mes">'+MESES[+m.slice(5)-1].replace(/^./,function(c){return c.toUpperCase();})+' '+m.slice(0,4)+'</h3>';}
      var d=S.porId(o.emp),v=o.tipo==="venta",usd=I.moneda(o)==="USD";
      return cab+'<details class="mov"><summary>'+
        '<span class="mov-ico '+(v?"venta":"compra")+'" aria-hidden="true">'+(v?"↑":"↓")+'</span>'+
        '<span class="mov-txt"><b>'+I.esc(I.nombre(o))+'</b><span class="d">'+(v?"Venta":"Compra")+' · '+I.fechaEs(o.fecha)+(sin?'':' · '+I.num(o.acciones,4)+' acc.')+'</span>'+
          (sin?'<span class="d aviso-txt">Sin acciones ni precio: no cuenta</span>':'')+'</span>'+
        '<span class="mov-imp num '+(v?"up":"")+'">'+(v?"+":"−")+I.mon(o.importe,I.moneda(o))+(usd&&o.cambio>0?'<span class="d">'+I.eur.format(o.importe*o.cambio)+'</span>':usd?'<span class="d aviso-txt">falta el cambio</span>':'')+'</span></summary>'+
        '<div class="mov-det small"><dl>'+
          '<div><dt>Acciones</dt><dd class="num">'+(sin?"—":I.num(o.acciones,6))+'</dd></div>'+
          '<div><dt>Precio</dt><dd class="num">'+(sin?"—":I.mon(o.precio,I.moneda(o)))+'</dd></div>'+
          '<div><dt>Comisión</dt><dd class="num">'+I.mon(o.comision,I.moneda(o))+'</dd></div>'+
          (usd?'<div><dt>Cambio</dt><dd class="num">'+(o.cambio>0?"1 $ = "+I.num(o.cambio,4)+" €":"—")+'</dd></div>':'')+
          (o.nota?'<div class="ancho"><dt>Nota</dt><dd>'+I.esc(o.nota)+'</dd></div>':'')+'</dl>'+
        '<div class="acciones"><button type="button" class="mini" data-edit="'+o.id+'">Editar</button><button type="button" class="del" data-del="'+o.id+'">Borrar</button></div></div></details>';
    }).join("");
    var r=I.calcular();
    var viejas=I.ops.filter(function(o){return !o.moneda;}).length;
    $("m-avisos").innerHTML=
      (viejas?'<div class="warn"><b>¿En qué moneda pusiste '+(viejas===1?"esta operación":"estas "+viejas+" operaciones")+'?</b> Son de antes de que la web aceptara dólares y ahora se cuentan como euros. Si copiaste los precios de Revolut, seguramente están en dólares.'+
        '<div class="acciones"><button type="button" class="btn" id="m-a-usd">Están en dólares</button><button type="button" class="btn sec" id="m-a-eur">Están en euros</button></div></div>':'')+
      (r.sinCambio.length?'<div class="warn">'+r.sinCambio.length+(r.sinCambio.length===1?" operación en dólares no tiene":" operaciones en dólares no tienen")+' el cambio de ese día, así que no cuentan todavía. Pulsa Editar y escríbelo.</div>':'')+
      (r.sinAcciones.length?'<div class="warn">'+r.sinAcciones.length+(r.sinAcciones.length===1?" operación no tiene":" operaciones no tienen")+' acciones ni precio (son de la versión anterior). No cuentan en tu cartera ni en la renta: pulsa Editar y complétalas.</div>':'')+
      r.errores.map(function(x){return '<div class="warn">La venta del '+I.fechaEs(x.op.fecha)+' de '+I.esc(x.nombre)+' es de más acciones de las que tenías: faltan '+I.num(x.falta,6)+'. Revisa si te falta apuntar una compra.</div>';}).join("");
  }
  $("m-avisos").addEventListener("click",function(e){
    var b=e.target.closest("button");if(!b)return;
    var viejas=I.ops.filter(function(o){return !o.moneda;});
    if(b.id==="m-a-eur"){viejas.forEach(function(o){o.moneda="EUR";});I.guardar();msg("Listo: esas operaciones quedan en euros.");return;}
    if(b.id!=="m-a-usd")return;
    b.disabled=true;msg("Buscando el cambio del BCE de cada fecha…");
    var fechas={};viejas.forEach(function(o){fechas[o.fecha]=1;});
    Promise.all(Object.keys(fechas).map(function(f){return I.tipoCambio(f).then(function(x){fechas[f]=x.valor;}).catch(function(){fechas[f]=null;});}))
    .then(function(){
      var falta=0,claves={};
      viejas.forEach(function(o){o.moneda="USD";o.cambio=fechas[o.fecha]||null;if(!o.cambio)falta++;claves[I.clave(o)]=1;});
      // Los precios actuales de esas empresas también los escribiste en dólares.
      Object.keys(claves).forEach(function(k){if(I.precios[k]&&!I.precios[k].moneda)I.precios[k].moneda="USD";});
      I.ajustes.moneda="USD";I.guardar();
      msg("Listo: pasadas a dólares con el cambio del BCE de cada día."+(falta?" A "+falta+" no les he encontrado el cambio: pulsa Editar y escríbelo.":""));
    });
  });
  $("m-tabla").addEventListener("click",function(e){
    var b=e.target.closest("button");if(!b)return;
    if(b.dataset.del){
      if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="¿Seguro?";setTimeout(function(){if(b.isConnected){b.dataset.ok="";b.textContent="Borrar";}},4000);return;}
      I.ops=I.ops.filter(function(o){return o.id!==b.dataset.del;});
      if(editando===b.dataset.del)reiniciarForm();
      I.guardar();msg("Operación borrada.");
    }
    if(b.dataset.edit){
      var o=I.ops.filter(function(x){return x.id===b.dataset.edit;})[0];if(!o)return;
      editando=o.id;ultimos=["m-acciones","m-precio"];
      $("m-fecha").value=o.fecha;$("m-tipo").value=o.tipo;$("m-emp").value=S.porId(o.emp)?o.emp:"otra";
      $("m-otra-box").hidden=$("m-emp").value!=="otra";$("m-otra").value=o.nombre||"";
      $("m-acciones").value=o.acciones>0?o.acciones:"";$("m-precio").value=o.precio>0?o.precio:"";
      $("m-importe").value=o.importe;$("m-comision").value=o.comision;$("m-nota").value=o.nota||"";
      $("m-moneda").value=I.moneda(o);cambioManual=!!(o.cambio>0);$("m-cambio").value=o.cambio>0?o.cambio:"";
      $("m-cambio-info").textContent=o.cambio>0?"Cambio guardado con la operación.":"";monedaForm();
      $("m-guardar").textContent="Guardar cambios";$("m-cancelar").hidden=false;
      $("t-form").textContent="Editar la operación del "+I.fechaEs(o.fecha);
      actualizarVenderTodo();
      abrir("dlg-op");$("m-acciones").focus({preventScroll:true});
    }
  });

  // ---------- Posiciones ----------
  function pintarPosiciones(){
    var r=I.calcular(),pos=r.posiciones;
    $("p-vacio").hidden=pos.length>0;$("p-lista").hidden=!pos.length;
    var coste=0,valor=0,conPrecio=true;
    pos.forEach(function(p){coste+=p.coste;valor+=I.valorPos(p);if(p.precio===null)conPrecio=false;});
    var cx=I.cambioHoy(),hayUsd=pos.some(function(p){return p.moneda==="USD";});
    $("p-cambio").textContent=hayUsd?(cx?"Lo que está en dólares se pasa a euros con el cambio de hoy del BCE: 1 $ = "+I.num(cx,4)+" € ("+I.fechaEs(I.ajustes.cambio.fecha)+").":"Falta el cambio de hoy para pasar los dólares a euros; mientras tanto cuenta lo que te costó."):"";
    var gl=valor-coste,realiz=r.ventas.reduce(function(a,v){return a+v.ganancia;},0);
    function kpi(t,v,sub,c){return '<div class="ci-kpi"><span>'+t+'</span><b class="'+(c||"")+'">'+v+'</b>'+(sub?'<span>'+sub+'</span>':'')+'</div>';}
    $("p-resumen").innerHTML=pos.length?
      kpi("Coste",I.eur.format(coste),conPrecio?"lo que tienes, con comisiones":"alguna sin precio actual")+
      kpi("Si vendes hoy",(gl>=0?"+":"")+I.eur.format(gl),coste>0?I.pct(gl/coste*100)+", antes de impuestos":"",gl>=0?"up":"down")+
      (r.ventas.length?kpi("En ventas",(realiz>=0?"+":"")+I.eur.format(realiz),r.ventas.length+(r.ventas.length===1?" venta":" ventas"),realiz>=0?"up":"down"):""):"";
    var orden=pos.slice().sort(function(a,b){return I.valorPos(b)-I.valorPos(a);});
    $("p-tabla").innerHTML=orden.map(function(p){
      var v=I.valorPos(p),g=v-p.coste,peso=valor>0?v/valor*100:0,d=S.porId(p.emp),c=g>=0?"up":"down";
      return '<details class="pos"><summary>'+
        '<span class="pos-logo">'+LOGO(d?d.sym.split(":").pop():p.nombre)+'</span>'+
        '<span class="pos-txt"><b>'+I.esc(p.nombre)+'</b><span class="d">'+I.num(p.acciones,4)+' acc. · '+I.num(peso,1)+' %</span></span>'+
        '<span class="pos-val"><b class="num">'+I.eur.format(v)+'</b><span class="num '+c+'">'+(g>=0?"+":"")+I.eur.format(g)+' · '+(p.coste>0?I.pct(g/p.coste*100):"")+'</span></span>'+
        '<i class="pos-bar" style="--w:'+Math.max(2,peso).toFixed(1)+'%" aria-hidden="true"></i></summary>'+
        '<div class="pos-det small"><dl>'+
          '<div><dt>Coste medio</dt><dd class="num">'+I.mon(p.precioMedio,p.moneda)+(p.moneda==="USD"?' <span class="muted">('+I.eur.format(p.costeMedio)+' con comisión)</span>':'')+'</dd></div>'+
          '<div><dt>Te costó</dt><dd class="num">'+I.eur.format(p.coste)+'</dd></div>'+
          '<div><dt><label for="pi-'+I.esc(p.clave)+'">Precio actual</label></dt><dd><span class="precio-mon"><input type="number" class="precio-in" id="pi-'+I.esc(p.clave)+'" min="0" step="0.01" inputmode="decimal" data-k="'+I.esc(p.clave)+'" data-m="'+p.moneda+'" value="'+(p.precio!==null?p.precio:"")+'"> '+(p.moneda==="USD"?"$":"€")+'</span>'+
            '<span class="d muted">'+(p.fechaPrecio?(p.auto?"automático, ":"a mano, ")+I.fechaEs(p.fechaPrecio):"sin precio: cuenta lo que costó")+'</span></dd></div></dl>'+
        '<div class="acciones">'+(d?(d.tipo==="etf"?'<a class="mini" href="#simulador" data-etf="'+I.esc(d.id)+'">Ver en el simulador</a>':'<a class="mini" href="#buscar" data-ficha="'+I.esc(d.sym.split(":").pop())+'">Ver ficha</a>'):'')+
          '<button type="button" class="mini" data-nueva="'+I.esc(p.emp)+'" data-tipo="compra">Comprar más</button><button type="button" class="mini" data-nueva="'+I.esc(p.emp)+'" data-tipo="venta">Vender</button></div></div></details>';
    }).join("");
  }
  $("p-tabla").addEventListener("change",function(e){
    var k=e.target.dataset.k;if(!k)return;
    var v=parseFloat(String(e.target.value).replace(",","."));
    if(isNaN(v)||v<=0){delete I.precios[k];}else I.precios[k]={precio:v,moneda:e.target.dataset.m||"EUR",fecha:I.hoy(),auto:false};
    I.guardar();pmsg("Precio actualizado.");
  });
  function pmsg(t){$("p-msg").textContent=t;}

  // Precios automáticos (opcional): Finnhub para la cotización en dólares y el BCE (Frankfurter) para pasarla a euros.
  $("aj-clave").value=I.ajustes.clave||"";
  $("aj-guardar").addEventListener("click",function(){
    I.ajustes.clave=$("aj-clave").value.trim();I.guardar();
    $("aj-msg").textContent=I.ajustes.clave?"Clave guardada en este navegador. Ya puedes usar Actualizar precios.":"Clave borrada.";
  });
  $("p-auto").addEventListener("click",function(){
    var clave=I.ajustes.clave;
    // Los ETF (en euros) no necesitan clave: su precio lo guarda el bot.
    var etfs=I.calcular().posiciones.filter(function(p){var d=S.porId(p.emp);return d&&d.tipo==="etf";});
    if(etfs.length)Promise.all(etfs.map(function(p){var d=S.porId(p.emp);
      return COT.deRespaldo(d.y).then(function(q){if(q&&q.c>0&&(p.moneda||"EUR")==="EUR"){I.precios[p.clave]={precio:Math.round(q.c*100)/100,moneda:"EUR",fecha:I.hoy(),auto:true};return 1;}return 0;});
    })).then(function(r){I.guardar();if(!clave)pmsg("Precio de tus ETF actualizado ("+r.reduce(function(a,b){return a+b;},0)+" de "+etfs.length+"). Para las acciones hace falta la clave de Finnhub.");});
    if(!clave&&etfs.length)return;
    if(!clave){pmsg("Para actualizar solos los precios necesitas una clave gratuita de Finnhub. Pulsa tu cuenta (arriba a la derecha) y abre «Copia en archivo y clave de precios».");$("ajustes").open=true;return;}
    var pos=I.calcular().posiciones.filter(function(p){var d=S.porId(p.emp);return d&&d.tipo!=="etf";});
    if(!pos.length){pmsg(etfs.length?"Precio de tus ETF actualizado.":"No tienes empresas de la lista con precio automático. Pon el precio a mano.");return;}
    var btn=$("p-auto");btn.disabled=true;pmsg("Buscando precios…");
    I.ajustes.cambio&&(I.ajustes.cambio.consultado="");
    I.refrescarCambio().then(function(){
      var usdEur=I.cambioHoy();
      return Promise.all(pos.map(function(p){
        var sym=S.porId(p.emp).sym.split(":")[1];
        return fetch("https://finnhub.io/api/v1/quote?symbol="+encodeURIComponent(sym)+"&token="+encodeURIComponent(clave))
          .then(function(r){if(r.status===401||r.status===403)throw new Error("clave");if(!r.ok)throw new Error("red");return r.json();})
          .then(function(q){
            if(!(q&&q.c>0))return 0;
            if(p.moneda==="USD"){I.precios[p.clave]={precio:Math.round(q.c*100)/100,moneda:"USD",fecha:I.hoy(),auto:true};return 1;}
            if(!usdEur)return 0;
            I.precios[p.clave]={precio:Math.round(q.c*usdEur*100)/100,moneda:"EUR",fecha:I.hoy(),auto:true};return 1;})
          .catch(function(err){if(err.message==="clave")throw err;return 0;});
      }));
    }).then(function(res){
      var n=res.reduce(function(a,b){return a+b;},0);I.guardar();
      pmsg(n?"Precios actualizados ("+n+" de "+pos.length+").":"No se ha podido obtener ningún precio. Ponlos a mano.");
    }).catch(function(err){
      pmsg(err.message==="clave"?"La clave de Finnhub no es válida. Revísala en Precios automáticos.":"No se han podido descargar los precios ahora. Comprueba la conexión o ponlos a mano.");
    }).then(function(){btn.disabled=false;});
  });

  // ---------- CSV ----------
  function n2(x){return (Math.round(x*1e6)/1e6).toString().replace(".",",");}
  $("m-csv").addEventListener("click",function(){
    if(!I.ops.length){msg("Todavía no hay operaciones que exportar.");return;}
    var q=function(s){return '"'+String(s).replace(/"/g,'""')+'"';};
    var filas=["Fecha;Tipo;Empresa;Acciones;Precio;Importe;Moneda;Cambio (EUR por USD);Importe (EUR);Comisión;Nota"].concat(I.ops.slice().sort(function(a,b){return a.fecha<b.fecha?-1:1;}).map(function(o){
      var f=I.factor(o);
      return [I.fechaEs(o.fecha),o.tipo==="venta"?"Venta":"Compra",q(I.nombre(o)),o.acciones>0?n2(o.acciones):"",o.precio>0?n2(o.precio):"",n2(o.importe),I.moneda(o),o.cambio>0?n2(o.cambio):"",f?n2(Math.round(o.importe*f*100)/100):"",n2(o.comision),q(o.nota||"")].join(";");}));
    descargar(new Blob(["﻿"+filas.join("\r\n")],{type:"text/csv;charset=utf-8"}),"mis-inversiones-"+I.hoy()+".csv");
    msg("CSV descargado. Se abre con Excel.");
  });
  function descargar(blob,nombre){
    var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=nombre;
    document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},2000);
  }
  function leerCSV(txt){
    var filas=[],fila=[],campo="",q=false;
    txt=txt.replace(/^﻿/,"");
    for(var i=0;i<txt.length;i++){
      var ch=txt[i];
      if(q){if(ch==='"'){if(txt[i+1]==='"'){campo+='"';i++;}else q=false;}else campo+=ch;}
      else if(ch==='"')q=true;
      else if(ch===";"){fila.push(campo);campo="";}
      else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&txt[i+1]==="\n")i++;fila.push(campo);campo="";if(fila.some(function(c){return c!=="";}))filas.push(fila);fila=[];}
      else campo+=ch;
    }
    fila.push(campo);if(fila.some(function(c){return c!=="";}))filas.push(fila);
    return filas;
  }
  function numEs(s){s=String(s||"").trim();if(!s)return null;var v=parseFloat(s.replace(/\./g,"").replace(",","."));return isNaN(v)?null:v;}
  $("m-import").addEventListener("change",function(e){
    var f=e.target.files&&e.target.files[0];if(!f)return;
    var lector=new FileReader();
    lector.onload=function(){
      var filas=leerCSV(String(lector.result));e.target.value="";
      var cab=filas[0]?filas[0].map(function(c){return c.trim().toLowerCase();}):[];
      if(cab[0]!=="fecha"){msg("Ese archivo no es un CSV exportado desde esta web. Usa el botón Exportar CSV para crearlo.");return;}
      // Acepta el formato nuevo (con acciones y precio) y el antiguo (solo importe).
      var col=function(n){for(var i=0;i<cab.length;i++)if(cab[i].indexOf(n)===0)return i;return -1;};
      var cE=col("empresa"),cT=col("tipo"),cA=col("acciones"),cP=col("precio"),cI=col("importe"),cC=col("comisi"),cN=col("nota"),cM=col("moneda"),cX=col("cambio");
      var claves={},nuevas=0,repes=0,malas=0;
      function clave(o){return [o.fecha,o.tipo,I.nombre(o).toLowerCase(),o.importe.toFixed(2),o.comision.toFixed(2)].join("|");}
      I.ops.forEach(function(o){claves[clave(o)]=1;});
      filas.slice(1).forEach(function(c){
        var fp=(c[0]||"").trim().split("/");
        var fecha=fp.length===3?fp[2]+"-"+("0"+fp[1]).slice(-2)+"-"+("0"+fp[0]).slice(-2):"";
        var nom=(c[cE]||"").trim(),imp=numEs(c[cI]),com=numEs(c[cC]),acc=cA>=0?numEs(c[cA]):null,pre=cP>=0?numEs(c[cP]):null;
        if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||!(imp>0)||com===null||com<0||!nom){malas++;return;}
        var d=S.DATA.filter(function(x){return x.name.toLowerCase()===nom.toLowerCase();})[0];
        var o={id:I.nuevoId(),fecha:fecha,tipo:/venta/i.test(c[cT]||"")?"venta":"compra",emp:d?d.id:"otra",nombre:d?"":nom.slice(0,40),
          acciones:acc>0?acc:null,precio:pre>0?pre:null,importe:Math.round(imp*100)/100,comision:Math.round(com*100)/100,nota:cN>=0?(c[cN]||"").trim().slice(0,80):""};
        if(cM>=0){o.moneda=/usd/i.test(c[cM]||"")?"USD":"EUR";var cx=cX>=0?numEs(c[cX]):null;if(o.moneda==="USD")o.cambio=cx>0?cx:null;}
        var k=clave(o);if(claves[k]){repes++;return;}
        claves[k]=1;I.ops.push(o);nuevas++;
      });
      I.guardar();
      msg((nuevas===1?"Importada 1 operación.":"Importadas "+nuevas+" operaciones.")+
        (repes?" "+repes+(repes===1?" ya estaba y se ha saltado.":" ya estaban y se han saltado."):"")+
        (malas?" "+malas+(malas===1?" fila no se ha podido leer.":" filas no se han podido leer."):""));
    };
    lector.onerror=function(){msg("No se ha podido leer el archivo. Prueba otra vez.");};
    lector.readAsText(f,"utf-8");
  });

  // ---------- Copia de seguridad completa ----------
  var pendiente=null;
  $("b-bajar").addEventListener("click",function(){
    descargar(new Blob([JSON.stringify(I.copia(),null,1)],{type:"application/json"}),"copia-inversiones-"+I.hoy()+".json");
    $("b-msg").textContent="Copia descargada. Guárdala en un sitio seguro.";
  });
  $("b-subir").addEventListener("change",function(e){
    var f=e.target.files&&e.target.files[0];if(!f)return;
    var lector=new FileReader();
    lector.onload=function(){
      e.target.value="";
      try{pendiente=JSON.parse(String(lector.result));if(pendiente.app!=="simulador-inversion"||!Array.isArray(pendiente.ops))throw 0;}
      catch(x){pendiente=null;$("b-msg").textContent="Ese archivo no es una copia de esta web.";return;}
      $("b-msg").textContent="La copia tiene "+pendiente.ops.length+" operaciones, del "+I.fechaEs(pendiente.fecha||"")+". Sustituirá todo lo que tienes ahora en este navegador.";
      $("b-confirmar").hidden=false;
    };
    lector.readAsText(f,"utf-8");
  });
  $("b-si").addEventListener("click",function(){
    if(!pendiente)return;
    try{I.restaurar(pendiente);$("b-msg").textContent="Copia restaurada.";}catch(x){$("b-msg").textContent="No se ha podido restaurar la copia.";}
    pendiente=null;$("b-confirmar").hidden=true;
    if(window.CARTERA&&window.CARTERA.recargar)window.CARTERA.recargar();
  });
  $("b-no").addEventListener("click",function(){pendiente=null;$("b-confirmar").hidden=true;$("b-msg").textContent="Restauración cancelada.";});

  // Pasar lo que tienes a la pestaña Probar reparto.
  $("m-a-cartera").addEventListener("click",function(){
    var nuevas=I.calcular().posiciones.filter(function(p){return S.porId(p.emp)&&!S.porId(p.emp).sinHistoria;}).map(function(p){return {id:p.emp,amount:Math.round(I.valorPos(p))};})
      .filter(function(x){return x.amount>0;});
    if(!nuevas.length){pmsg("No tienes posiciones abiertas en empresas de la lista para probar.");return;}
    var fuera=I.calcular().posiciones.filter(function(p){return S.porId(p.emp)&&S.porId(p.emp).sinHistoria;}).map(function(p){return S.porId(p.emp).name;});
    window.CARTERA.poner(nuevas,fuera.length?"No se ha incluido "+fuera.join(" ni ")+": acaba de salir a bolsa y no tiene historia con la que calcular la mezcla.":"");location.hash="#cartera";
  });

  // ---------- Ventanas (apuntar / Revolut) y pestañas ----------
  function abrir(id){var d=$(id);if(d&&!d.open){if(d.showModal)d.showModal();else d.setAttribute("open","");}}
  function cerrar(id){var d=$(id);if(d&&d.open){if(d.close)d.close();else d.removeAttribute("open");}}
  [].forEach.call(document.querySelectorAll(".ci-dlg"),function(d){
    d.addEventListener("click",function(e){if(e.target===d||e.target.closest("[data-cerrar]")){cerrar(d.id);if(d.id==="dlg-op"&&editando){reiniciarForm();msg("");}}});
    d.addEventListener("cancel",function(){if(d.id==="dlg-op"&&editando){reiniciarForm();msg("");}});
  });
  $("ci-nueva").addEventListener("click",function(){if(editando)reiniciarForm();msg("");abrir("dlg-op");});
  $("ci-revolut").addEventListener("click",function(){abrir("dlg-rv");});
  $("p-tabla").addEventListener("click",function(e){
    var b=e.target.closest("[data-nueva]");
    if(b){reiniciarForm();msg("");$("m-tipo").value=b.dataset.tipo;$("m-emp").value=S.porId(b.dataset.nueva)?b.dataset.nueva:"otra";
      var d=S.porId(b.dataset.nueva);if(d&&d.moneda){$("m-moneda").value=d.moneda;monedaForm();}
      $("m-otra-box").hidden=$("m-emp").value!=="otra";actualizarVenderTodo();abrir("dlg-op");return;}
    var x=e.target.closest("[data-etf]");
    if(x){e.preventDefault();location.hash="#simulador";setTimeout(function(){var c=document.querySelector('#chips button[data-id="'+x.dataset.etf+'"]');if(c)c.click();window.scrollTo(0,0);},60);return;}
    var f=e.target.closest("[data-ficha]");
    if(f){e.preventDefault();location.hash="#buscar";if(window.BUSCAR)BUSCAR.abrir(f.dataset.ficha);}
  });
  var TABS=[].slice.call(document.querySelectorAll(".ci-tabs [role=tab]"));
  function pestana(id){
    TABS.forEach(function(t){var on=t.dataset.p===id;t.setAttribute("aria-selected",on);$(t.dataset.p).hidden=!on;});
    try{localStorage.setItem("pulso-ci-tab",id);}catch(e){}
    window.dispatchEvent(new Event("resize"));
  }
  TABS.forEach(function(t){t.addEventListener("click",function(){pestana(t.dataset.p);});});
  var tg=null;try{tg=localStorage.getItem("pulso-ci-tab");}catch(e){}
  pestana(TABS.some(function(t){return t.dataset.p===tg;})?tg:"p-ops");
  window.CUENTAS={abrir:abrir,cerrar:cerrar};

  function pintar(){pintarOps();pintarPosiciones();actualizarVenderTodo();}
  I.alCambiar(pintar);
  reiniciarForm();pintar();
  I.refrescarCambio();
})();
