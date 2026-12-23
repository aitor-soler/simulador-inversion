"""Datos para el mapa de calor de la web: las empresas del S&P 500 con su sector y su número de acciones.

El tamaño de cada cuadro es su valor en bolsa (precio de ahora × acciones). Las acciones casi no cambian,
así que basta con actualizarlas una vez a la semana (modo "semanal"). Guarda bot/web/mapa.json.
"""
import json
import os
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import yahoo

AQUI = os.path.dirname(os.path.abspath(__file__))
FUERA_SP = {"ANT", "SONY", "BABA", "AMPX", "SAN", "SPY"}   # de "tuyas", pero no están en el S&P 500
# Empresas con dos tipos de acciones: Yahoo da el total de la empresa en las dos, así que solo se pinta una.
DOBLES = {"GOOG", "FOX", "NWS"}
# Berkshire publica sus acciones en equivalentes de clase A; una A son 1.500 B.
POR = {"BRK.B": 1500}


def acciones(sym):
    """Último número de acciones publicado (Yahoo, datos trimestrales; si no, anuales)."""
    hasta = int(time.time())
    url = ("https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/%s"
           "?type=quarterlyOrdinarySharesNumber,annualOrdinarySharesNumber&period1=%d&period2=%d"
           % (yahoo._y(sym), hasta - 3 * 365 * 86400, hasta))
    for intento in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=20) as r:
                datos = json.load(r)["timeseries"]["result"] or []
            mejor = None
            for serie in datos:
                for clave in ("quarterlyOrdinarySharesNumber", "annualOrdinarySharesNumber"):
                    for v in serie.get(clave) or []:
                        if v and v.get("reportedValue") and (mejor is None or v["asOfDate"] > mejor[0]):
                            mejor = (v["asOfDate"], v["reportedValue"]["raw"])
            return mejor[1] if mejor else None
        except Exception:
            time.sleep(1 + intento * 2)
    return None


def toca():
    """True si mapa.json tiene más de 7 días (o no existe)."""
    try:
        with open(os.path.join(AQUI, "web", "mapa.json"), encoding="utf-8") as f:
            g = json.load(f)["generado"]
        return (time.time() - time.mktime(time.strptime(g, "%Y-%m-%d"))) > 7 * 86400
    except Exception:
        return True


def main():
    with open(os.path.join(AQUI, "config.json"), encoding="utf-8") as f:
        cfg = json.load(f)
    syms = [s for s in dict.fromkeys([s for s in cfg["tuyas"] if s not in FUERA_SP] + cfg["grandes"] + cfg["sp500"])
            if s not in DOBLES]
    previo = {}
    destino = os.path.join(AQUI, "web", "mapa.json")
    try:
        with open(destino, encoding="utf-8") as f:
            previo = {e[0]: e[2] for e in json.load(f)["e"]}
    except Exception:
        pass
    with ThreadPoolExecutor(8) as ex:
        nums = list(ex.map(acciones, syms))
    filas, faltan = [], 0
    for s, n in zip(syms, nums):
        n = n * POR.get(s, 1) if n else previo.get(s)   # si Yahoo falla con una, se queda la de la semana pasada
        if not n:
            faltan += 1
            continue
        filas.append([s, cfg["sectores"].get(s, "Otros"), int(n)])
    if len(filas) < 400:                # algo ha ido mal: mejor no tocar el archivo
        print("mapa: solo %d empresas, no guardo" % len(filas))
        return
    with open(destino, "w", encoding="utf-8") as f:
        json.dump({"generado": time.strftime("%Y-%m-%d"), "e": filas}, f, separators=(",", ":"))
    print("mapa: %d empresas (%d sin datos)" % (len(filas), faltan))


if __name__ == "__main__":
    import sys
    if "--si-toca" not in sys.argv or toca():
        main()
