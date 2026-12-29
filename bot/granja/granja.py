"""La Granja: un algoritmo genético que hace evolucionar bots de bolsa.

Cada bot tiene un ADN:
  pesos  -> cuánto le importa cada señal (10 números entre -1 y 1; negativo = prefiere lo contrario)
  n      -> cuántas empresas tiene a la vez (5 a 30)
  k      -> cada cuántas semanas cambia la cartera (1, 2 o 4)
  filtro -> 0 siempre invertido, 1 sale a liquidez si el S&P 500 está bajo su media de 200 días,
            2 sale si menos de `umbral` de empresas están sobre su media de 200 días
Cada semana puntúa las empresas (suma de señales por pesos) y se queda con las n mejores, a partes iguales.
"""
import json, sys, time
import numpy as np

SENALES = ["subida de la última semana", "subida del último mes", "subida a 3 meses", "subida a 6 meses",
           "subida a 12 meses (sin el último mes)", "distancia a su media de 200 días", "distancia a su media de 50 días",
           "cercanía a su máximo de un año", "lo que se mueve (volatilidad)", "volumen reciente frente al normal"]
NF = len(SENALES)
COSTE = 0.002          # por cada 100 % de cartera que cambia (comisión + diferencia compra/venta)
KS = np.array([1, 2, 4])

D = None
def cargar(ruta="/tmp/granja/semanal.npz"):
    global D
    z = np.load(ruta, allow_pickle=False)
    D = {k: z[k] for k in z.files}
    D["fechas"] = D["fechas"].astype(str)
    return D

def semanas(desde, hasta):
    f = D["fechas"]; return int(np.searchsorted(f, desde)), int(np.searchsorted(f, hasta, side="right"))

# ---------- ADN ----------
NMIN, NMAX = 15, 30   # disciplina: nada de jugárselo todo a 5 empresas
def aleatorio(rng, p):
    return {"w": rng.uniform(-1, 1, (p, NF)), "n": rng.integers(NMIN, NMAX + 1, p), "k": np.full(p, 2),
            "f": rng.integers(0, 3, p), "u": rng.uniform(0.3, 0.6, p)}

def tomar(G, idx):
    return {k: v[idx].copy() for k, v in G.items()}

def juntar(*Gs):
    return {k: np.concatenate([g[k] for g in Gs]) for k in Gs[0]}

def simular(G, t0, t1, guardar=False):
    """Rentabilidad semanal [T, P] de cada bot entre las semanas t0 y t1 (sin incluir)."""
    R, ok, fwd = D["R"], D["ok"], D["fwd"]
    P = len(G["n"]); T = t1 - t0
    out = np.zeros((T, P)); tiene = [np.array([], int)] * P
    nmax = int(G["n"].max()); ks = KS[G["k"]]
    carteras = [] if guardar else None
    for i, t in enumerate(range(t0, t1)):
        valid = np.flatnonzero(ok[t])
        sc = R[t, valid] @ G["w"].T                      # [nv, P]
        top = np.argpartition(-sc, nmax, axis=0)[:nmax]  # [nmax, P]
        orden = np.take_along_axis(sc, top, 0).argsort(0)[::-1]
        top = valid[np.take_along_axis(top, orden, 0)]
        fuera = np.where(G["f"] == 1, D["spy_bien"][t] < 0.5, np.where(G["f"] == 2, D["amplitud"][t] < G["u"], False))
        fila = []
        for p in range(P):
            viejo = tiene[p]
            if i % ks[p] == 0:
                nuevo = np.array([], int) if fuera[p] else top[:G["n"][p], p]
                if len(viejo) or len(nuevo):
                    # parte de la cartera que cambia (pesos iguales)
                    a = set(viejo.tolist()); b = set(nuevo.tolist())
                    wv = 1 / len(viejo) if len(viejo) else 0; wn = 1 / len(nuevo) if len(nuevo) else 0
                    giro = sum(abs((wn if s in b else 0) - (wv if s in a else 0)) for s in a | b)
                    out[i, p] -= COSTE * giro
                tiene[p] = nuevo
            if len(tiene[p]): out[i, p] += fwd[t, tiene[p]].mean()
            if guardar: fila.append(tiene[p].tolist())
        if guardar: carteras.append(fila)
    return (out, carteras) if guardar else out

def stats(r):
    """r: [T] o [T,P] semanal -> cagr, peor caída."""
    r = np.atleast_2d(r.T).T
    v = np.cumprod(1 + r, axis=0)
    años = len(r) / 52.18
    cagr = v[-1] ** (1 / años) - 1
    dd = (v / np.maximum.accumulate(v, axis=0) - 1).min(0)
    return cagr, dd

def nota(r, spy, cortes):
    """Lo que le pedimos para ganar: ganar al S&P 500 en cada trozo del periodo (cuenta el peor) y no caer mucho más que él."""
    exc = []
    for a, b in cortes:
        c, _ = stats(r[a:b]); cs, _ = stats(spy[a:b]); exc.append(c - cs)
    _, dd = stats(r); _, dds = stats(spy)
    return np.min(exc, axis=0) + 0.5 * np.minimum(0, dd - dds)

def evolucionar(t0, t1, gens=40, pob=120, semilla=1, log=True):
    rng = np.random.default_rng(semilla)
    spy = D["spyw"][t0:t1]
    T = t1 - t0; q = T // 4; cortes = [(i * q, (i + 1) * q if i < 3 else T) for i in range(4)]   # examen por años: cuenta el peor
    G = aleatorio(rng, pob); hist = []
    for g in range(gens):
        r = simular(G, t0, t1); fit = nota(r, spy, cortes)
        o = np.argsort(-fit)
        hist.append({"gen": g, "mejor": float(fit[o[0]]), "mediana": float(np.median(fit))})
        if log and (g % 5 == 0 or g == gens - 1): print(f"  gen {g:2d} mejor {fit[o[0]]:+.3f} mediana {np.median(fit):+.3f}", flush=True)
        if g == gens - 1: break
        elite = tomar(G, o[:10])
        # Torneo de 4: los mejores tienen más hijos.
        def padre():
            c = rng.integers(0, pob, 4); return c[np.argmax(fit[c])]
        n_hijos = pob - 10 - 10
        pa = np.array([padre() for _ in range(n_hijos)]); pb = np.array([padre() for _ in range(n_hijos)])
        A, B = tomar(G, pa), tomar(G, pb)
        mez = rng.random((n_hijos, NF)) < 0.5
        H = {"w": np.where(mez, A["w"], B["w"])}
        for k in ("n", "k", "f", "u"):
            H[k] = np.where(rng.random(n_hijos) < 0.5, A[k], B[k])
        # Mutaciones
        m = rng.random((n_hijos, NF)) < 0.25
        H["w"] = np.clip(H["w"] + m * rng.normal(0, 0.3, (n_hijos, NF)), -1, 1)
        H["n"] = np.clip(H["n"] + (rng.random(n_hijos) < 0.2) * rng.integers(-5, 6, n_hijos), NMIN, NMAX)
        
        H["f"] = np.where(rng.random(n_hijos) < 0.1, rng.integers(0, 3, n_hijos), H["f"])
        H["u"] = np.clip(H["u"] + (rng.random(n_hijos) < 0.2) * rng.normal(0, 0.05, n_hijos), 0.3, 0.6)
        G = juntar(elite, H, aleatorio(rng, 10))   # 10 recién llegados para que no se estanque
    return G, fit, o, hist

def mono(t0, t1, sims=400, n=15, k=4, semilla=7):
    """Bots que eligen empresas al azar."""
    rng = np.random.default_rng(semilla); res = np.zeros((t1 - t0, sims)); ok, fwd = D["ok"], D["fwd"]
    tiene = [None] * sims
    for i, t in enumerate(range(t0, t1)):
        valid = np.flatnonzero(ok[t])
        for s in range(sims):
            if i % k == 0:
                tiene[s] = rng.choice(valid, n, replace=False); res[i, s] -= COSTE * (2 if i else 1)
            res[i, s] += fwd[t, tiene[s]].mean()
    return res

def todas(t0, t1):
    ok, fwd = D["ok"], D["fwd"]
    return np.array([fwd[t, ok[t]].mean() for t in range(t0, t1)])
