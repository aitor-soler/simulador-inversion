// Calendario de bolsa: festivos y días que cierran antes en EE. UU. (NYSE/Nasdaq) y Alemania (Xetra, donde cotizan los ETF).
// Fuentes: nyse.com (Holidays & Trading Hours) y Deutsche Börse (Handelskalender 2026 y Trading calendar 2027).
(function(){
  "use strict";
  var M={
    us:{nombre:"EE. UU.",largo:"Bolsa de EE. UU. (NYSE y Nasdaq)",para:"tus acciones y los bots",zona:"America/New_York",abre:9*60+30,cierra:16*60,
      festivos:{
        "2026-01-01":"Año Nuevo","2026-01-19":"Martin Luther King","2026-02-16":"Día de los Presidentes","2026-04-03":"Viernes Santo",
        "2026-05-25":"Memorial Day","2026-06-19":"Juneteenth","2026-07-03":"Independencia","2026-09-07":"Día del Trabajo",
        "2026-11-26":"Acción de Gracias","2026-12-25":"Navidad",
        "2027-01-01":"Año Nuevo","2027-01-18":"Martin Luther King","2027-02-15":"Día de los Presidentes","2027-03-26":"Viernes Santo",
        "2027-05-31":"Memorial Day","2027-06-18":"Juneteenth","2027-07-05":"Independencia","2027-09-06":"Día del Trabajo",
        "2027-11-25":"Acción de Gracias","2027-12-24":"Navidad"},
      cortos:{"2026-11-27":[13*60,"Viernes Negro"],"2026-12-24":[13*60,"Nochebuena"],"2027-11-26":[13*60,"Viernes Negro"]}},
    de:{nombre:"Alemania",largo:"Bolsa alemana (Xetra)",para:"tus ETF",zona:"Europe/Berlin",abre:9*60,cierra:17*60+30,
      festivos:{
        "2026-01-01":"Año Nuevo","2026-04-03":"Viernes Santo","2026-04-06":"Lunes de Pascua","2026-05-01":"Día del Trabajo",
        "2026-12-24":"Nochebuena","2026-12-25":"Navidad","2026-12-31":"Nochevieja",
        "2027-01-01":"Año Nuevo","2027-03-26":"Viernes Santo","2027-03-29":"Lunes de Pascua","2027-12-24":"Nochebuena","2027-12-31":"Nochevieja"},
      cortos:{"2026-12-30":[14*60,"último día del año"]}}
  };

  function partes(d,zona){
    var p={};new Intl.DateTimeFormat("en-CA",{timeZone:zona,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",weekday:"short"})
      .formatToParts(d).forEach(function(x){p[x.type]=x.value;});
    return {fecha:p.year+"-"+p.month+"-"+p.day,min:(+p.hour)*60+(+p.minute),dia:p.weekday};
  }
  // Hora de España a la que corresponde un minuto del día en la zona de la bolsa (hoy).
  function horaEs(m,minZona,ahora){
    var z=partes(ahora,m.zona);
    return new Date(ahora.getTime()+(minZona-z.min)*60000).toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Madrid"});
  }
  function dia(m,f){
    var d=new Date(f+"T12:00:00Z").getUTCDay();
    if(d===0||d===6)return {tipo:"finde"};
    if(m.festivos[f])return {tipo:"cerrada",motivo:m.festivos[f]};
    if(m.cortos[f])return {tipo:"corto",cierra:m.cortos[f][0],motivo:m.cortos[f][1]};
    return {tipo:"normal",cierra:m.cierra};
  }
  function estado(id,ahora){
    var m=M[id];ahora=ahora||new Date();var z=partes(ahora,m.zona),d=dia(m,z.fecha);
    var de=m.nombre==="EE. UU."?"Bolsa de EE. UU.":"Bolsa alemana";
    if(d.tipo==="finde")return {abierta:false,txt:de+" cerrada (fin de semana)"};
    if(d.tipo==="cerrada")return {abierta:false,txt:de+" cerrada hoy ("+d.motivo+")"};
    if(z.min<m.abre)return {abierta:false,txt:de+" abre a las "+horaEs(m,m.abre,ahora)+(d.tipo==="corto"?" y hoy cierra antes, a las "+horaEs(m,d.cierra,ahora):"")};
    if(z.min<d.cierra)return {abierta:true,txt:de+" abierta, cierra a las "+horaEs(m,d.cierra,ahora)+(d.tipo==="corto"?" (hoy cierra antes)":"")};
    return {abierta:false,txt:de+" cerrada hasta el próximo día de bolsa"};
  }
  // Días especiales (festivos y medias jornadas) desde hoy, de las dos bolsas juntas.
  function proximos(desde,dias){
    var hoy=desde||new Date().toISOString().slice(0,10),lim=new Date(new Date(hoy+"T12:00:00Z").getTime()+(dias||400)*864e5).toISOString().slice(0,10),l=[];
    Object.keys(M).forEach(function(id){
      var m=M[id];
      Object.keys(m.festivos).forEach(function(f){if(f>=hoy&&f<=lim&&dia(m,f).tipo==="cerrada")l.push({f:f,id:id,tipo:"cerrada",motivo:m.festivos[f]});});
      Object.keys(m.cortos).forEach(function(f){if(f>=hoy&&f<=lim)l.push({f:f,id:id,tipo:"corto",cierra:m.cortos[f][0],motivo:m.cortos[f][1]});});
    });
    return l.sort(function(a,b){return a.f<b.f?-1:a.f>b.f?1:a.id<b.id?1:-1;});
  }
  // Hora de España del cierre anticipado de ese día (se calcula para esa fecha, por si cambia la hora en verano).
  function cierreEs(id,f,min){
    var m=M[id],base=new Date(f+"T12:00:00Z"),z=partes(base,m.zona);
    return horaEs(m,min,base).replace(/^0/,"");
  }
  // Último día de bolsa abierto de un mes (para saber hasta cuándo puedes hacer la compra mensual).
  function ultimoDiaMes(id,anio,mes){
    var m=M[id],d=new Date(Date.UTC(anio,mes+1,0,12));
    for(var i=0;i<10;i++){var f=d.toISOString().slice(0,10),t=dia(m,f).tipo;if(t==="normal"||t==="corto")return {f:f,info:dia(m,f)};d=new Date(d.getTime()-864e5);}
    return null;
  }
  window.CAL={M:M,dia:dia,estado:estado,proximos:proximos,cierreEs:cierreEs,ultimoDiaMes:ultimoDiaMes};
})();
