# Pulso 📈

**Simula, sigue tu cartera y mira a dos bots competir en bolsa.**

Pulso es una web para aprender a invertir sin miedo: simulas antes de poner dinero, apuntas lo que compras y lo comparas con el S&P 500, y observas cómo dos bots (uno de reglas y otro con inteligencia artificial) invierten solos, con dinero de mentira y precios reales, entre unas 1.500 empresas de EE. UU.

🔗 **Web:** https://aitor-soler.github.io/simulador-inversion/ (pulsa «Probar la demo» para verla con una cartera de ejemplo)

![Portada de Pulso](docs/capturas/portada.png)

> Proyecto personal de Aitor Soler, estudiante de 2.º de Desarrollo de Aplicaciones Web (DAW).
> Es un proyecto educativo: **no es asesoramiento financiero**.

---

## Qué hace

| | |
|---|---|
| **Simular** | Cuánto podría valer lo que pongas (de golpe o cada mes) en una empresa o un fondo indexado: si va mal, si rinde como la bolsa o si repite su historia, ya restados comisiones e impuestos. Más **10.000 futuros posibles** (Monte Carlo) y lo que habría pasado de verdad. |
| **Mis inversiones** | Apuntas tus compras y ventas reales en euros o dólares (con el cambio oficial del BCE de cada día). Ves cuánto vale tu cartera, cuánto ganas, y si te habría ido mejor poniendo lo mismo en el S&P 500. |
| **Plan mensual** | Eliges tu reparto (por ejemplo, 70 % MSCI World) y cada mes te dice cuánto comprar de cada cosa para mantenerlo, sin vender nada. Incluye los ETF más comunes en euros. |
| **Buscar** | Cualquier empresa: precio en directo, cifras clave, opinión de los analistas, resultados, noticias y lo que opina el bot. Lista de seguimiento con avisos de precio. |
| **Dos bots** | Invierten solos 5.000 $ ficticios cada uno y se enfrentan en un duelo. Cada operación se explica: por qué compró y cuándo venderá. |
| **Glosario** | Cada palabra técnica se explica al pasar el ratón por encima. |

| Inicio | Bot |
|---|---|
| ![Inicio](docs/capturas/inicio.png) | ![Bot](docs/capturas/bot.png) |
| **Simulador con un ETF** | **Plan mensual** |
| ![Simulador](docs/capturas/simulador.png) | ![Plan](docs/capturas/plan.png) |

También tiene modo oscuro:

![Modo oscuro](docs/capturas/bot-oscuro.png)

---

## Cómo está hecho

Sin servidor propio y gratis de mantener: la web es estática y el trabajo pesado lo hacen los bots en GitHub Actions.

```mermaid
flowchart LR
    U[Navegador<br/>HTML · CSS · JS] -- lee la web y los JSON --> P[GitHub Pages]
    U -- cuenta y datos propios --> S[(Supabase<br/>Auth + Postgres con RLS)]
    U -- precios en directo --> F[Finnhub]
    C[cron-job.org<br/>cada 15 min] --> A[GitHub Actions]
    A --> B[Bots en Python<br/>NumPy · scikit-learn]
    B -- precios e historia --> Y[Yahoo Finance]
    B -- guarda datos.json, ahora.json... --> P
```

- **Frontend:** HTML, CSS y JavaScript a mano, sin frameworks ni librerías de gráficas (las gráficas son SVG generado en `js/graf.js`).
- **Cuentas:** Supabase. Los datos de cada usuario van en una fila de Postgres protegida con *Row Level Security*: cada uno solo puede leer y escribir la suya. La sincronización entre dispositivos fusiona los cambios y nunca pisa una copia con datos con un dispositivo vacío.
- **Datos:** Yahoo Finance (historia y precios), Finnhub (precios en directo, perfil, noticias), BCE (cambio euro/dólar). Si Finnhub no responde, la web usa los precios que deja el bot cada 15 minutos.
- **Automatización:** GitHub Actions ejecuta los bots cada 15 minutos con la bolsa de EE. UU. abierta, repasa el cierre cada día y actualiza los datos de la web.

### Los bots

Los dos parten de 5.000 $ de mentira y miran las mismas ~1.500 empresas (S&P 500, 400 y 600), descartando las de menos de 5 $ o que mueven poco dinero.

- **Bot de reglas** (`bot/bot.py`, `bot/motor.py`): apunta cada señal que ve (33 reglas: caídas fuertes, subidas con volumen, fuerza a 3, 6 y 12 meses, saltos tras resultados…) y, cuando sabe cómo acabó, mide si habría ganado al S&P 500 esos días. Solo compra con las reglas que le han funcionado a largo plazo **y** últimamente, distingue si el mercado está sano por dentro (qué % de empresas está sobre su media de 200 días) y deja correr las ganancias con un *trailing stop*.
- **Bot IA** (`bot/bot_ia.py`, `bot/ia.py`): un modelo de *gradient boosting* (scikit-learn) entrenado con unos **575.000 ejemplos** de 10 años que predice cuánto ganará cada acción al S&P 500 en los 20 días siguientes, a partir de 26 pistas (fuerza, distancia a medias y máximos, RSI, volumen, volatilidad, sector, estado del mercado). Se reentrena solo cada mes.

Antes de ponerlos en marcha, los dos se probaron con un **backtest de 10 años** (`bot/prueba.py`) sin mirar el futuro: el bot aprende con los datos de cada día como si fuera ese día.

---

## Estructura

```
index.html            Todas las pestañas
css/                  Estilos (estilos.css base, app.css diseño, vida.css marca, animaciones y portada)
js/
  pestanas.js         Navegación entre pestañas
  portada.js          Presentación y modo demo
  nube.js             Cuentas y sincronización con Supabase
  inversiones.js      Cartera real: cálculos (FIFO, monedas, posiciones)
  compras.js          Pestaña Mis inversiones
  simulador.js        Simulador, escenarios y Monte Carlo
  plan.js             Plan mensual
  buscar.js           Ficha de cualquier empresa
  bot.js              Pestañas de los dos bots y el duelo
  graf.js             Gráficas SVG animadas
  ...
bot/
  bot.py, motor.py    Bot de reglas
  bot_ia.py, ia.py    Bot IA y sus características
  entrenar_ia.py      Entrenamiento del modelo
  prueba.py           Backtest de 10 años
  actualizar_web.py   Datos diarios de la web (empresas, ETF, precios)
  web/                JSON y JS que lee la web
.github/workflows/    GitHub Actions
```

## Probarlo en local

Es una web estática: basta con servirla.

```bash
python3 -m http.server 8000
# y abre http://localhost:8000
```

Los bots necesitan Python 3.13 con `numpy`, `scikit-learn` y `joblib`. Para una vuelta de prueba con precios inventados: `BOT_MOCK=1 python3 bot/bot.py` (hazlo en una copia del repo: escribe en los archivos del bot).

---

**Aviso:** todo es educativo. Los bots usan dinero ficticio, los escenarios son supuestos y las rentabilidades pasadas no garantizan las futuras.
