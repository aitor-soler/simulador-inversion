# Uso: python3 bot/granja/datos.py 500  (necesita el historial de 10 años en /tmp/hist10.json y la composición histórica del S&P 500 de github.com/fja05680/sp500)
#      python3 bot/granja/marcha.py         (escribe /tmp/granja/granja.json, que se copia a bot/granja.json)
"""Granja en marcha: cada año evoluciona con los 4 anteriores y el campeón invierte el año siguiente."""
import sys, json
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import granja as g, numpy as np
g.cargar(sys.argv[1] if len(sys.argv) > 1 else '/tmp/granja/semanal500.npz')
f = g.D['fechas']; semillas = [1, 2, 3]
años = [2022, 2023, 2024, 2025, 2026]
e0, e1 = g.semanas('2022-01-01', '2026-12-27')
out = {"semillas": {}, "campeones": [], "evolucion": None}
curvas = {s: [] for s in semillas}
for a in años:
    t0, t1 = g.semanas('%d-01-01' % (a - 4), '%d-12-31' % (a - 1))
    t0 = max(t0, g.semanas('2018-01-01', '2018-01-01')[0])
    a0, a1 = g.semanas('%d-01-01' % a, '%d-12-31' % a); a1 = min(a1, e1)
    for s in semillas:
        G, fit, o, hist = g.evolucionar(t0, t1, gens=40, semilla=s * 100 + a, log=False)
        ch = g.tomar(G, o[:1])
        r = g.simular(ch, a0, a1)[:, 0]
        curvas[s].append(r)
        cT, _ = g.stats(g.simular(ch, t0, t1)[:, 0]); cA, _ = g.stats(r)
        if s == semillas[0]:
            out["campeones"].append({"año": a, "entrena": "%s – %s" % (f[t0], f[t1 - 1]), "w": np.round(ch["w"][0], 2).tolist(),
                                     "n": int(ch["n"][0]), "filtro": int(ch["f"][0]), "umbral": round(float(ch["u"][0]), 2),
                                     "en_entreno": round(float(cT[0]) * 100, 1), "ese_año": round(float((1 + r).prod() - 1) * 100, 1),
                                     "spy_ese_año": round(float((1 + g.D['spyw'][a0:a1]).prod() - 1) * 100, 1)})
            if a == 2022: out["evolucion"] = hist
        print(a, s, 'entreno %+.1f%%/año' % (cT[0] * 100), 'ese año %+.1f%%' % (((1 + r).prod() - 1) * 100), flush=True)
spy = g.D['spyw'][e0:e1]; tod = g.todas(e0, e1); mo = g.mono(e0, e1, sims=300)
# Mono mediano (por valor final)
vf = np.cumprod(1 + mo, 0)[-1]; mm = mo[:, np.argsort(vf)[len(vf) // 2]]
mom = g.simular({"w": np.array([[0, 0, 0, 0, 1, 0, 0, 0, 0, 0]], float), "n": np.array([30]), "k": np.array([2]), "f": np.array([0]), "u": np.array([.4])}, e0, e1)[:, 0]
gran = {s: np.concatenate(curvas[s]) for s in semillas}
def v(r): return np.round(5000 * np.cumprod(1 + r), 2)
filas = []
for i, t in enumerate(range(e0, e1)):
    filas.append([f[t + 1] if t + 1 < len(f) else f[t]] + [float(v(gran[s])[i]) for s in semillas] + [float(v(spy)[i]), float(v(tod)[i]), float(v(mm)[i]), float(v(mom)[i])])
out["curva"] = [[f[e0]] + [5000.0] * 7] + filas
out["columnas"] = ["fecha"] + ["granja %d" % s for s in semillas] + ["spy", "todas", "mono", "momentum"]
def st(r): c, d = g.stats(r); return [round(float(c[0]) * 100, 1), round(float(d[0]) * 100, 1)]
out["resumen"] = {**{"granja %d" % s: st(gran[s]) for s in semillas}, "spy": st(spy), "todas": st(tod), "mono": st(mm), "momentum": st(mom)}
cm, _ = g.stats(mo); out["mono_reparto"] = np.round(np.percentile(cm, [10, 25, 50, 75, 90]) * 100, 1).tolist()
out["senales"] = g.SENALES; out["coste"] = g.COSTE
out["desde"], out["hasta"] = str(f[e0]), str(f[e1 - 1])
json.dump(out, open('/tmp/granja/granja.json', 'w'), ensure_ascii=False)
print(json.dumps(out["resumen"]), out["mono_reparto"])
