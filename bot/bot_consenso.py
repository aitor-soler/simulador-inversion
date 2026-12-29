#!/usr/bin/env python3
"""Bot del Consenso: el tercer bot. Solo compra cuando el de reglas y el de IA están de acuerdo.

Con 5.000 $ de mentira, cada hora con la bolsa abierta mira las señales del bot de reglas (las reglas en las que se fía,
con lo que ha aprendido en memoria.json.gz) y se queda solo con las empresas que además el modelo de IA espera que
ganen al S&P 500 en los próximos 20 días. Ordena por las dos notas juntas. Vende como el bot de reglas: con el límite
de pérdida de la regla y dejando correr las ganancias desde su máximo.

No aprende por su cuenta ni toca la memoria del bot de reglas: solo la lee. Usa los precios que deja el bot de reglas
en la misma vuelta (bot/web/ahora.json) y el mismo modelo que el Bot IA. Sus datos van en datos_consenso.json.
"""
import json, os, sys
from datetime import timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bot as B  # noqa: E402
import bot_ia as I  # noqa: E402
import ia, motor  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
F_DATOS = os.path.join(AQUI, "datos_consenso.json")
MAX_POS, MAX_SECTOR, MAX_REGLA = 10, 3, 3
NOMBRE = "Bot del Consenso"


def cargar():
    cfg, _d, mem, H = B.cargar()          # la configuración y lo aprendido del bot de reglas (solo para leer)
    cfg["max_posiciones"], cfg["max_por_sector"], cfg["max_por_regla"] = MAX_POS, MAX_SECTOR, MAX_REGLA
    if os.path.exists(F_DATOS):
        with open(F_DATOS, encoding="utf-8") as f:
            d = json.load(f)
    else:
        d = {"version": 1, "tipo": "consenso", "capital": cfg["capital"], "efectivo": float(cfg["capital"]), "posiciones": {},
             "operaciones": [], "reales": {}, "curva": [], "precios": {}, "resumenes": [], "inicio": B.hoy()}
    return cfg, d, mem, H


def candidatos_reglas(cfg, mem, H, qs, fecha):
    """Lo mismo que mira el bot de reglas: señales de hoy en reglas en las que se fía. [(nota, sym, regla, f, fila)]"""
    filas = B.filas_de_hoy(H, qs, fecha)
    vix = (qs.get("^VIX") or {}).get("c")
    amp = None
    if cfg.get("_reg") == "amplitud":
        reg4, amp = B.regimen_amplitud(filas, vix)
    else:
        reg4 = B.regimen_de_hoy(H, qs, fecha, mem)
    reg = B.reg_para_decidir(mem, reg4)
    modelo = mem["modelo"]
    salidas = B.salidas_de(mem)
    nuevas = modelo.get("nuevas", True)
    viejas = set(motor.IDS[:22])
    cands = {}
    for s, fila in filas.items():
        if s == "SPY" or not fila.get("liq"):
            continue
        ctx = motor.contexto(fila) if modelo.get("ctx") else None
        for rid in motor.senales(fila):
            if not nuevas and rid not in viejas:
                continue
            f = motor.mejor_de(mem["est"], mem.get("rec"), rid, ctx, reg, salidas, B.REGS)
            if f and (s not in cands or f[0] > cands[s][0]):
                cands[s] = (f[0], s, rid, f, fila)
    return list(cands.values()), reg4, amp


def operar(cfg, d, mem, H, forzar=False):
    t = B.ahora()
    if not forzar and not B.bolsa_abierta_por_hora(t):
        return "La bolsa está cerrada; no hago nada."
    fecha, hora = t.strftime("%Y-%m-%d"), t.strftime("%H:%M")
    qs = I.precios_de_ahora(cfg, H)
    if "SPY" not in qs:
        return "No hay precios; no hago nada."
    I.iniciar_comparaciones(cfg, d, qs, fecha)
    if d.get("comparar_desde", {}).get("motivo", "").startswith("El Bot IA"):
        d["comparar_desde"]["motivo"] = "El " + NOMBRE + " empezó este día con 5.000 $; el S&P 500 y tus empresas, también."
    for s in set(d["posiciones"]) | {"SPY"} | set(d["iguales"]["unidades"]):
        if s in qs:
            d["precios"][s] = qs[s]
    notas = B.vender(cfg, d, H, qs, fecha, hora)

    reglas, reg4, amp = candidatos_reglas(cfg, mem, H, qs, fecha)
    pred, _amp, meta = I.predecir(cfg, H, qs, fecha)
    # Consenso: la regla se fía y la IA espera que gane al S&P 500 por más de un 1 %
    juntos = []
    for punt, s, rid, f, fila in reglas:
        e = (pred.get(s) or (None,))[0]
        if e is not None and e > ia.UMBRAL:
            juntos.append((punt + e / 2, punt, e, s, rid, f, fila))
    juntos.sort(key=lambda x: -x[0])

    total = B.valor_total(d)
    tam = total / MAX_POS
    com = cfg["comision"]
    sec = cfg.get("sectores", {})
    vendidas_hoy = {o["sym"] for o in d["operaciones"] if o["fecha"] == fecha and o["tipo"] == "venta"}
    fh = B.Finnhub(os.environ["FINNHUB_KEY"]) if os.environ.get("FINNHUB_KEY") and not B.mock() else None
    hasta = (t + timedelta(days=3)).strftime("%Y-%m-%d")
    evita = []
    for _, punt, e, s, rid, f, fila in juntos:
        if s in d["posiciones"] or s in vendidas_hoy or len(d["posiciones"]) >= MAX_POS or s not in qs:
            continue
        if sum(1 for q in d["posiciones"].values() if q["regla"] == rid) >= MAX_REGLA:
            continue
        if sum(1 for x in d["posiciones"] if sec.get(x) == sec.get(s)) >= MAX_SECTOR:
            continue
        if fh and fh.resultados_pronto(s, fecha, hasta):
            evita.append(s)
            continue
        gasto = min(tam * min(1.5, max(0.5, 0.5 + punt / 0.01)), d["efectivo"])
        if gasto < cfg["minimo_compra"]:
            break
        precio = qs[s]["c"]
        acciones = (gasto - com) / precio
        _, sid, est, de, k = f
        sigma = fila.get("sigma")
        sigma = sigma if sigma == sigma else None
        g, pe, dmax = motor.params(sid, sigma)
        ctx = k.split("@")[1] if "@" in k else None
        d["efectivo"] -= gasto
        d["posiciones"][s] = {"acciones": acciones, "precio": precio, "coste": gasto, "fecha": fecha, "regla": rid,
                              "salida": sid, "obj": round(g, 4), "lim": round(pe, 4), "dias_max": dmax, "sigma": sigma,
                              "ctx": ctx, "regimen": motor.base(reg4), "sector": sec.get(s, ""), "pico": precio,
                              "esperado": round(e, 4)}
        d["precios"][s] = qs[s]
        d["operaciones"].append({"fecha": fecha, "hora": hora, "tipo": "compra", "sym": s, "acciones": round(acciones, 6),
                                 "precio": B.r2(precio), "importe": B.r2(gasto - com), "comision": com, "regla": rid, "ctx": ctx,
                                 "salida": sid, "obj": round(g, 4), "lim": round(pe, 4), "dias_max": dmax, "esperado": round(e, 4),
                                 "motivo": "Compra porque los dos bots están de acuerdo. Las reglas: %s, y esta regla ha ganado de media "
                                           "%s más que el S&P 500 en %d casos. La IA: espera que gane al S&P 500 un %s en %d días de bolsa. "
                                           "Vende como el bot de reglas: %s." % (
                                               motor.NOMBRES[rid].lower(), B.pct(est[1] / est[0]), round(est[0]), B.pct(e), ia.H,
                                               motor.nombre_salida(sid, sigma))})
        notas.append("compra %s" % s)

    d["ultimo_operar"] = t.isoformat(timespec="minutes")
    d["modelo"] = {"trail": bool(cfg.get("_trail")), "npos": MAX_POS}
    d["regimen4"] = reg4
    d["amplitud"] = round(amp, 3) if amp is not None else None
    d["modelo_info"] = {"entrenado": meta.get("entrenado"), "datos_hasta": meta.get("datos_hasta"), "ejemplos": meta.get("ejemplos")}
    d["coinciden"] = [{"sym": x[3], "regla": x[4], "ia": round(x[2], 4)} for x in juntos[:15]]
    msg = "Las reglas ven %d empresas para comprar y la IA %d; están de acuerdo en %d. " % (
        len(reglas), sum(1 for v in pred.values() if v[0] > ia.UMBRAL), len(juntos))
    msg += ("Operaciones: " + ", ".join(notas) + ".") if notas else "No ha hecho ninguna operación."
    if evita:
        msg += " No compra %s porque presenta%s resultados estos días." % (", ".join(evita[:5]), "n" if len(evita) > 1 else "")
    return msg


def vigilar(cfg, d, H):
    t = B.ahora()
    if not d["posiciones"] or not B.bolsa_abierta_por_hora(t):
        return None
    qs = I.precios_de_ahora(cfg, H)
    for s in set(d["posiciones"]) | {"SPY"}:
        if s in qs:
            d["precios"][s] = qs[s]
    notas = B.vender(cfg, d, H, qs, t.strftime("%Y-%m-%d"), t.strftime("%H:%M"))
    return ("Vigilando lo que tiene: " + ", ".join(notas) + ".") if notas else None


def repasar(cfg, d, H):
    txt = I.repasar(cfg, d, H)
    return txt.replace("Bot IA:", NOMBRE + ":", 1)


def main():
    modo = sys.argv[1] if len(sys.argv) > 1 else "auto"
    forzar = "--forzar" in sys.argv
    if not os.path.exists(I.F_MODELO):
        print("[consenso] Aún no hay modelo de IA.")
        return
    cfg, d, mem, H = cargar()
    if mem is None:
        print("[consenso] Aún no hay memoria del bot de reglas.")
        return
    if modo == "auto":
        modo = B.que_toca(d)
        if modo is None:
            print("[consenso] A esta hora no toca nada.")
            return
    if modo == "preparar":
        d["plan"] = {"fecha": B.hoy(), "texto": "Hoy, cada hora, comprará solo las empresas en las que el bot de reglas y el de IA estén de acuerdo."}
        nota = d["plan"]["texto"]
    elif modo == "operar":
        nota = operar(cfg, d, mem, H, forzar)
    elif modo == "vigilar":
        nota = vigilar(cfg, d, H)
        if nota is None:
            print("[consenso vigilar] Nada que vender.")
            return
    elif modo == "repasar":
        nota = repasar(cfg, d, H)
    elif modo == "semanal":
        nota = B.semanal(cfg, d)
    else:
        raise SystemExit("Modo desconocido: " + modo)
    d["ultima"] = {"cuando": B.ahora().isoformat(timespec="minutes"), "modo": modo, "nota": nota}
    d["operaciones"] = d["operaciones"][-B.MAX_OPS:]
    d["resumenes"] = d["resumenes"][-B.MAX_RESUMENES:]
    B._escribir(F_DATOS, d)
    print("[consenso %s] %s" % (modo, nota))


if __name__ == "__main__":
    main()
