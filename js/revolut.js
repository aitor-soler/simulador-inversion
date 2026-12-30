// Importar el extracto de Revolut (CSV): lee las compras y ventas y las apunta en Mis inversiones.
// Todo pasa en tu navegador: el archivo no se sube a ningún sitio.
// Acepta el CSV de la cuenta de inversión de Revolut en inglés o en español, con comas o con punto y coma.
(function(){
  "use strict";
  var $=function(id){return document.getElementById(id);};
  var I=window.INV,S=window.SIM;
  if(!I||!$("rv-file"))return;
  var PEND=[];

  function esc(t){return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function msg(t){$("rv-msg").textContent=t||"";}

  // Separa filas y columnas respetando las comillas.
  function filas(txt,sep){
    var out=[],fila=[],campo="",q=false;txt=txt.replace(/^\ufeff/,"");
    for(var i=0;i<txt.length;i++){var ch=txt[i];
      if(q){if(ch==='"'){if(txt[i+1]==='"'){campo+='"';i++;}else q=false;}else campo+=ch;}
      else if(ch==='"')q=true;
      else if(ch===sep){fila.push(campo);campo="";}
      else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&txt[i+1]==="\n")i++;fila.push(campo);campo="";if(fila.some(function(c){return c.trim()!=="";}))out.push(fila);fila=[];}
      else campo+=ch;}
    fila.push(campo);if(fila.some(function(c){return c.trim()!=="";}))out.push(fila);
    return out;
  }
  // "EUR 1,234.56", "€134,69", "$-10.5", "1.234,5" → número. coma=true si la coma es el decimal.
  function num(s,coma){
    s=String(s==null?"":s).replace(/[^\d.,\-]/g,"");if(!s||s==="-")return null;
    if(s.indexOf(",")>-1&&s.indexOf(".")>-1){coma=s.lastIndexOf(",")>s.lastIndexOf(".");}
    s=coma?s.replace(/\./g,"").replace(",","."):s.replace(/,/g,"");
    var v=parseFloat(s);return isNaN(v)?null:v;
  }
  function moneda(txt,col){
    var t=String((col||"")+" "+(txt||"")).toUpperCase();
    if(/USD|\$/.test(t))return "USD";if(/EUR|€/.test(t))return "EUR";return null;
  }
  function fecha(s){
    s=String(s||"").trim();var m;
    if((m=s.match(/^(\d{4})-(\d{2})-(\d{2})/)))return m[1]+"-"+m[2]+"-"+m[3];
    if((m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/)))return m[3]+"-"+("0"+m[2]).slice(-2)+"-"+("0"+m[1]).slice(-2);
    var MES={ene:1,jan:1,feb:2,mar:3,abr:4,apr:4,may:5,jun:6,jul:7,ago:8,aug:8,sep:9,oct:10,nov:11,dic:12,dec:12};
    if((m=s.match(/^(\d{1,2})\s+([a-zé]{3})[a-z.]*\s+(\d{4})/i))&&MES[m[2].toLowerCase()])return m[3]+"-"+("0"+MES[m[2].toLowerCase()]).slice(-2)+"-"+("0"+m[1]).slice(-2);
    return null;
  }
  // Busca la empresa o el ETF de la web que corresponde a ese ticker o ISIN.
  function buscar(tk){
    tk=String(tk||"").trim().toUpperCase();if(!tk)return null;
    return S.DATA.filter(function(d){
      return d.id===tk||d.isin===tk||(d.y&&d.y.split(".")[0]===tk)||(d.sym&&d.sym.split(":")[1]===tk);})[0]||null;
  }

  function leer(txt){
    var l0=txt.replace(/^\ufeff/,"").split(/\r?\n/)[0]||"";
    var sep=(l0.split(";").length>l0.split(",").length)?";":",";
    var F=filas(txt,sep);if(F.length<2)return {error:"El archivo está vacío."};
    var cab=F[0].map(function(c){return c.trim().toLowerCase();});
    function col(){for(var a=0;a<arguments.length;a++)for(var i=0;i<cab.length;i++)if(cab[i].indexOf(arguments[a])>-1)return i;return -1;}
    var cF=col("date","fecha"),cT=col("ticker","símbolo","simbolo","isin"),cY=col("type","tipo"),cQ=col("quantity","cantidad","acciones"),
        cP=col("price per share","precio por acci","precio por","price"),cA=col("total amount","importe total","total","importe"),cM=col("currency","divisa","moneda");
    if(cF<0||cY<0||cA<0)return {error:"No parece un extracto de la cuenta de inversión de Revolut: faltan las columnas de fecha, tipo o importe."};
    var coma=sep===";",ops=[],otros=0,malas=0;
    F.slice(1).forEach(function(c){
      var tipo=String(c[cY]||"").toLowerCase();
      var t=/buy|compra/.test(tipo)?"compra":/sell|venta/.test(tipo)?"venta":null;
      if(!t){otros++;return;}
      var f=fecha(c[cF]),q=Math.abs(num(c[cQ],coma)||0),p=Math.abs(num(c[cP],coma)||0),a=Math.abs(num(c[cA],coma)||0);
      var mon=moneda(c[cA]+" "+(c[cP]||""),cM>=0?c[cM]:"")||"EUR";
      if(!f||!(q>0)||!(a>0)){malas++;return;}
      if(!(p>0))p=a/q;
      var bruto=q*p,com=Math.round(Math.max(0,t==="compra"?a-bruto:bruto-a)*100)/100;
      // Diferencias de céntimos son redondeos de las fracciones de acción, no comisión: manda el importe real.
      if(com<=Math.max(0.05,a*0.001)||com>Math.max(5,bruto*0.05)){com=0;bruto=a;p=a/q;}
      var tk=String(c[cT]||"").trim(),d=buscar(tk);
      ops.push({fecha:f,tipo:t,emp:d?d.id:"otra",nombre:d?"":tk.slice(0,40),tk:tk,acciones:Math.round(q*1e6)/1e6,precio:Math.round(p*1e4)/1e4,
        importe:Math.round(bruto*100)/100,comision:com,moneda:mon,ok:true});
    });
    ops.sort(function(a,b){return a.fecha<b.fecha?-1:a.fecha>b.fecha?1:0;});
    // Ya apuntada: misma fecha, tipo, empresa y acciones.
    ops.forEach(function(o){o.repe=I.ops.some(function(x){return x.fecha===o.fecha&&x.tipo===o.tipo&&I.clave(x)===I.clave(o)&&Math.abs((x.acciones||0)-o.acciones)<1e-4;});if(o.repe)o.ok=false;});
    return {ops:ops,otros:otros,malas:malas};
  }

  function pintar(r){
    var box=$("rv-prev");
    if(!r.ops.length){box.hidden=true;msg("No he encontrado compras ni ventas en ese archivo"+(r.otros?" (hay "+r.otros+" movimientos de otro tipo, como ingresos o dividendos)":"")+".");return;}
    box.hidden=false;
    var nuevas=r.ops.filter(function(o){return !o.repe;}).length;
    box.innerHTML='<p class="small"><b>'+r.ops.length+(r.ops.length===1?" operación":" operaciones")+'</b> en el extracto'+
      (r.ops.length-nuevas?', <b>'+(r.ops.length-nuevas)+'</b> ya las tenías apuntadas':'')+
      (r.otros?'. Hay '+r.otros+' movimientos que no son compras ni ventas (ingresos, dividendos, comisiones de custodia…) y no se apuntan':'')+
      (r.malas?'. '+r.malas+' filas no se han podido leer':'')+'. Revisa y desmarca lo que no quieras:</p>'+
      '<div class="scroll"><table class="izq tabla-ops"><thead><tr><th></th><th>Fecha</th><th>Empresa</th><th>Tipo</th><th>Acciones</th><th>Precio</th><th>Importe</th><th>Comisión</th></tr></thead><tbody>'+
      r.ops.map(function(o,i){
        var d=S.porId(o.emp);
        return '<tr'+(o.repe?' class="muted"':'')+'><td><input type="checkbox" data-i="'+i+'"'+(o.ok?' checked':'')+' aria-label="Apuntar esta operación"></td><td class="num">'+I.fechaEs(o.fecha)+'</td>'+
          '<td>'+(d?esc(d.name):esc(o.tk)+' <span class="small muted">(otra)</span>')+(o.repe?' <span class="small muted">· ya apuntada</span>':'')+'</td>'+
          '<td>'+(o.tipo==="compra"?"Compra":"Venta")+'</td><td class="num">'+I.num(o.acciones,6)+'</td><td class="num">'+I.mon(o.precio,o.moneda)+'</td><td class="num">'+I.mon(o.importe,o.moneda)+'</td><td class="num">'+I.mon(o.comision,o.moneda)+'</td></tr>';
      }).join("")+'</tbody></table></div>'+
      '<div class="acciones"><button type="button" class="btn" id="rv-si">Apuntar las marcadas</button><button type="button" class="btn sec" id="rv-no">Cancelar</button></div>';
    [].forEach.call(box.querySelectorAll("input[data-i]"),function(ch){ch.addEventListener("change",function(){PEND[+ch.getAttribute("data-i")].ok=ch.checked;});});
    $("rv-si").addEventListener("click",apuntar);
    $("rv-no").addEventListener("click",function(){PEND=[];box.hidden=true;box.innerHTML="";msg("Importación cancelada.");});
  }

  function apuntar(){
    var sel=PEND.filter(function(o){return o.ok;});
    if(!sel.length){msg("No has marcado ninguna operación.");return;}
    $("rv-si").disabled=true;msg("Apuntando…");
    // Las de dólares necesitan el cambio euro-dólar de su día (del Banco Central Europeo) para Hacienda.
    var fechas={};sel.forEach(function(o){if(o.moneda==="USD")fechas[o.fecha]=1;});
    var cambios={};
    Promise.all(Object.keys(fechas).map(function(f){return I.tipoCambio(f).then(function(c){cambios[f]=c.valor;}).catch(function(){});})).then(function(){
      var falta=0;
      sel.forEach(function(o){
        var op={id:I.nuevoId(),fecha:o.fecha,tipo:o.tipo,emp:o.emp,nombre:o.nombre,acciones:o.acciones,precio:o.precio,importe:o.importe,comision:o.comision,moneda:o.moneda,nota:"Importada de Revolut"};
        if(o.moneda==="USD"){op.cambio=cambios[o.fecha]||null;if(!op.cambio)falta++;}
        I.ops.push(op);
        var k=I.clave(op),pk=I.precios[k];
        if(!pk||(pk.moneda||"EUR")!==op.moneda||pk.fecha<op.fecha)I.precios[k]={precio:op.precio,moneda:op.moneda,fecha:op.fecha,auto:false};
      });
      I.guardar();
      $("rv-prev").hidden=true;$("rv-prev").innerHTML="";PEND=[];
      var t="Apuntadas "+sel.length+(sel.length===1?" operación":" operaciones")+" de Revolut."+(falta?" A "+falta+" en dólares les falta el cambio euro-dólar: ponlo editándolas.":"");
      msg(t);if(window.CUENTAS){CUENTAS.cerrar("dlg-rv");var pm=$("p-msg");if(pm)pm.textContent=t;}
    });
  }

  $("rv-file").addEventListener("change",function(e){
    var f=e.target.files&&e.target.files[0];if(!f)return;
    if(/\.pdf$/i.test(f.name)){msg("Ese es el PDF. En Revolut descarga el extracto en formato Excel/CSV (te explico cómo abajo).");e.target.value="";return;}
    var lector=new FileReader();
    lector.onload=function(){
      e.target.value="";
      var r=leer(String(lector.result));
      if(r.error){msg(r.error);$("rv-prev").hidden=true;return;}
      PEND=r.ops;msg("");pintar(r);
    };
    lector.onerror=function(){msg("No se ha podido leer el archivo.");};
    lector.readAsText(f,"utf-8");
  });
  window.REVOLUT={leer:leer};
})();
