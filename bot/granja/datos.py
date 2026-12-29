"""Prepara las matrices semanales para la Granja: precios, señales y rentabilidad de la semana siguiente."""
import json, sys
import numpy as np

def preparar(ruta="/tmp/hist10.json", salida="/tmp/granja/semanal.npz", extra="/tmp/granja/extra.json", miembros="/tmp/sp500h/repo/S&P 500 Historical Components.csv", solo500=False):
    h = json.load(open(ruta))
    import os, csv
    if extra and os.path.exists(extra):
        for k, v in json.load(open(extra)).items():
            h.setdefault(k, v)
    hist_m = [(r["date"], set(r["tickers"].split(","))) for r in csv.DictReader(open(miembros))]
    spy = h["SPY"]
    dias = [r[0] for r in spy]
    idx = {d: i for i, d in enumerate(dias)}
    syms = [s for s in h if s != "SPY" and len(h[s]) > 60]
    D, S = len(dias), len(syms)
    C = np.full((D, S), np.nan); V = np.full((D, S), np.nan)
    for j, s in enumerate(syms):
        for d, c, v in h[s]:
            i = idx.get(d)
            if i is not None and c:
                C[i, j] = c; V[i, j] = (v or 0) * c
    sp = np.array([r[1] for r in spy])
    # Último día de bolsa de cada semana (viernes o el anterior si es festivo).
    import datetime as dt
    sem = {}
    for i, d in enumerate(dias):
        y, w, _ = dt.date.fromisoformat(d).isocalendar()
        sem[(y, w)] = i
    fin = sorted(sem.values())
    W = len(fin)
    # Rellena huecos cortos (máx 5 días) hacia delante para precios.
    Cf = C.copy()
    for i in range(1, D):
        m = np.isnan(Cf[i]) & ~np.isnan(Cf[i - 1])
        if i >= 5:
            m &= ~np.all(np.isnan(C[i - 5:i + 1]), axis=0)
        Cf[i, m] = Cf[i - 1, m]
    P = Cf[fin]                       # precio semanal [W, S]
    # Volumen en dinero medio de las 4 y 26 últimas semanas (diario).
    Vd = np.nan_to_num(V)
    cs = np.cumsum(Vd, axis=0)
    def media_vol(i, n):
        a = max(0, i - n); return (cs[i] - (cs[a] if a else 0)) / max(1, i - a)
    v4 = np.array([media_vol(i, 20) for i in fin]); v26 = np.array([media_vol(i, 130) for i in fin])
    Ps = sp[fin]
    def ret(k, desde=0):
        """P[t-desde]/P[t-k]-1"""
        out = np.full_like(P, np.nan)
        out[k:] = P[k - desde:W - desde] / P[:W - k] - 1 if desde else P[k:] / P[:W - k] - 1
        return out
    def mean_win(n):
        out = np.full_like(P, np.nan); c = np.nancumsum(P, axis=0); cnt = np.cumsum(~np.isnan(P), axis=0)
        out[n:] = (c[n:] - c[:-n]) / np.maximum(1, cnt[n:] - cnt[:-n]); return out
    def max_win(n):
        out = np.full_like(P, np.nan)
        for t in range(n, W): out[t] = np.nanmax(P[t - n + 1:t + 1], axis=0)
        return out
    rw = np.full_like(P, np.nan); rw[1:] = P[1:] / P[:-1] - 1
    vol = np.full_like(P, np.nan)
    for t in range(13, W): vol[t] = np.nanstd(rw[t - 12:t + 1], axis=0)
    F = np.stack([
        ret(1),                     # 0 subida última semana
        ret(4),                     # 1 último mes
        ret(13),                    # 2 3 meses
        ret(26),                    # 3 6 meses
        ret(52, 4),                 # 4 12 meses sin el último
        P / mean_win(40) - 1,       # 5 distancia a la media de 200 días
        P / mean_win(10) - 1,       # 6 distancia a la media de 50 días
        P / max_win(52) - 1,        # 7 distancia al máximo de un año
        vol,                        # 8 lo que se mueve
        v4 / np.maximum(v26, 1) - 1,  # 9 volumen reciente frente al normal
    ], axis=2)
    # Válida: 1 año de datos, precio ≥ 5 $, ≥ 5 M$ diarios negociados.
    ok = ~np.isnan(F).any(axis=2) & (P >= 5) & (v26 >= 5e6)
    # Quién estaba en el S&P 500 cada semana (así no vale «saber» qué empresas acabarían entrando).
    import bisect
    fm = [d for d, _ in hist_m]
    en500 = np.zeros_like(ok)
    pos = {s: j for j, s in enumerate(syms)}
    for t, i in enumerate(fin):
        k = bisect.bisect_right(fm, dias[i]) - 1
        for s in hist_m[max(k, 0)][1]:
            j = pos.get(s)
            if j is not None: en500[t, j] = True
    if solo500:
        ok &= en500
    # Convertir cada señal a posición relativa del -1 al 1 entre las válidas de esa semana.
    R = np.zeros_like(F)
    for t in range(W):
        m = ok[t]
        if m.sum() < 50: ok[t] = False; continue
        for f in range(F.shape[2]):
            x = F[t, m, f]; o = x.argsort().argsort()
            R[t, m, f] = o / (len(x) - 1) * 2 - 1
    fwd = np.full_like(P, np.nan); fwd[:-1] = P[1:] / P[:-1] - 1
    fwd = np.nan_to_num(np.clip(fwd, -0.9, 3))
    spyw = np.r_[Ps[1:] / Ps[:-1] - 1, 0]
    spy_ma = np.r_[np.full(39, np.nan), np.convolve(Ps, np.ones(40) / 40, "valid")]
    spy_bien = (Ps > spy_ma).astype(float)
    amplitud = np.array([np.mean(F[t, ok[t], 5] > 0) if ok[t].any() else 0.5 for t in range(W)])
    fechas = np.array([dias[i] for i in fin])
    np.savez_compressed(salida, R=R.astype(np.float32), ok=ok, fwd=fwd.astype(np.float32), spyw=spyw, spy_bien=spy_bien,
                        amplitud=amplitud, en500=en500, fechas=fechas, syms=np.array(syms))
    print("semanas", W, "empresas", S, "válidas/semana media", ok.sum(1).mean().round(), fechas[0], fechas[-1])

if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "500":
        preparar(salida="/tmp/granja/semanal500.npz", solo500=True)
    else:
        preparar()
