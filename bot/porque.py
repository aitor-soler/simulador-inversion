"""¿Por qué se mueve hoy? Para las empresas que más suben o bajan, busca los titulares del día en Yahoo Finance.

Se ejecuta en cada vuelta del bot (cada 15 min con la bolsa abierta) y guarda bot/web/porque.json, que usa la web
en la ficha de Buscar y en el mapa de calor. Solo coge noticias que hablan de esa empresa en concreto.
"""
import json
import os
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

AQUI = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(AQUI, "web")
MINIMO = 2.5      # % de subida o bajada para buscar el porqué
CUANTAS = 40      # como mucho, las que más se mueven
HORAS = 30        # noticias de las últimas 30 horas


def titulares(sym):
    url = ("https://query2.finance.yahoo.com/v1/finance/search?q=%s&newsCount=10&quotesCount=0"
           % urllib.parse.quote(sym.replace(".", "-")))
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=15) as r:
            news = json.load(r).get("news") or []
    except Exception:
        return []
    ahora, l = time.time(), []
    for n in news:
        rel = n.get("relatedTickers") or []
        t = n.get("providerPublishTime") or 0
        if ahora - t > HORAS * 3600 or sym.replace(".", "-") not in rel:
            continue
        # Mejor las que hablan solo de esta empresa (o de pocas) que las listas de "10 acciones para comprar".
        l.append((len(rel), -t, [n.get("title", "")[:220], n.get("publisher", ""), n.get("link", ""), t]))
    l.sort()
    return [x[2] for x in l[:3]]


def main():
    try:
        with open(os.path.join(WEB, "ahora.json"), encoding="utf-8") as f:
            ahora = json.load(f)
        with open(os.path.join(WEB, "mapa.json"), encoding="utf-8") as f:
            sp = {e[0] for e in json.load(f)["e"]}
    except Exception as e:
        print("porque: sin datos", e)
        return
    p = ahora.get("p", {})
    # Las del S&P 500 y las de la lista de la web que más se mueven hoy
    cand = [(abs(v[1]), s, v[1]) for s, v in p.items()
            if (s in sp or "." not in s) and abs(v[1]) >= MINIMO and not s.endswith(".DE")]
    cand.sort(reverse=True)
    cand = cand[:CUANTAS]
    destino = os.path.join(WEB, "porque.json")
    previo = {}
    try:
        with open(destino, encoding="utf-8") as f:
            previo = json.load(f).get("m", {})
    except Exception:
        pass
    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(lambda c: titulares(c[1]), cand))
    m = {}
    for (_, s, dp), n in zip(cand, res):
        if not n and s in previo:          # si Yahoo no respondió, se queda lo de la vuelta anterior
            n = previo[s].get("n", [])
        if n:
            m[s] = {"dp": round(dp, 2), "n": n}
    with open(destino, "w", encoding="utf-8") as f:
        json.dump({"t": int(time.time()), "m": m}, f, ensure_ascii=False, separators=(",", ":"))
    print("porque: %d de %d con noticias" % (len(m), len(cand)))


if __name__ == "__main__":
    main()
