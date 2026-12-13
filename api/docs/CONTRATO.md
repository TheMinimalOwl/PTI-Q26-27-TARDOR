# Contrato API/BD

Respuesta del equipo de API/BD a las decisiones abiertas de
[`flujo-entrada/docs/05-pendientes.md`](../../flujo-entrada/docs/05-pendientes.md) (Prioridad 3)
y contrato que usan la ingesta, la app y la IA.

## Visión general

```mermaid
flowchart LR
  N["normalizer-consumer"] -->|"scraper.&lt;cadena&gt;.clean"| W["api-writer"]
  W -->|upsert| DB[("PostgreSQL<br/>+ pgvector")]
  APP["App móvil"] --> API["FastAPI"]
  API --> R[("Redis L1")]
  API --> DB
  W -.->|"invalida caché"| R
  IA["Servicio IA"] -->|"rellena embedding"| DB
```

## Decisiones (respuestas a `05-pendientes.md`)

| # | Pregunta | Decisión |
|---|---|---|
| 1 | ¿`clean` en texto plano o JSON? | **JSON (`CleanBatch` con `items: NormalizedProduct[]`)** como formato objetivo. Mientras tanto el writer **acepta también el texto plano actual**, así que no bloquea nada: el cambio se puede hacer cuando convenga. |
| 2 | ¿Quién escribe en BD? | **Un servicio del equipo de API/BD: `api-writer`** (`api/app/writer.py`). Consume `scraper.*.clean` con un consumidor durable *pull* (`api-writer`, stream `SCRAPERS`). El consumer de ingesta no toca la BD. |
| 3 | ¿Deduplicar? | **Sí, por upsert.** Producto único por `(cadena, id de la fuente)`; precio único por `(producto, tienda, día)`. Reprocesar un mensaje no duplica nada (los `clean` retenidos 7 días se pueden reproducir sin miedo). |
| 4 | Subjects | **Se mantiene `scraper.<cadena>.raw` / `scraper.<cadena>.clean`.** El writer se suscribe con comodín y saca la cadena del subject, así que una cadena nueva no requiere cambios en la API. |
| 5 | ¿Quién genera los embeddings? | **El equipo de IA, fuera del normalizador.** La columna `products.embedding` (pgvector) empieza a `NULL`; un proceso de IA calcula los que falten. **Confirmada: 384 dimensiones, modelo e5-small (`intfloat/multilingual-e5-small`), vectores con norma 1** (`EMBEDDING_DIM=384`). Los calcula el servicio `/embed` de `flujo-ia` (VM 2); ver *Integración con la IA*. |

### Lo que se pide a ingesta
- Publicar `scraper.<cadena>.clean` con `ts` en UTC (ya se hace) y el `wh` real cuando haya multi-tienda.
- Cuando se pueda: publicar `clean` como JSON (`to_clean_json`). Opcional, no bloqueante.

## Esquema de la base de datos

Fuente única: [`app/models.py`](../app/models.py). Las tablas se crean solas al arrancar.

```mermaid
erDiagram
  chains ||--o{ stores : tiene
  chains ||--o{ products : vende
  products ||--o{ prices : "historial"
  stores ||--o{ prices : "donde"

  chains { int id PK
    string slug UK "mercadona, carrefour..."
    string name }
  stores { int id PK
    int chain_id FK
    string code "wh del mensaje"
    string name
    string address
    numeric latitude
    numeric longitude }
  products { int id PK
    int chain_id FK
    string source_id "id en la web de la cadena"
    string name
    string category
    text url
    text image_url "foto en la web de la cadena; '' si no hay"
    tsvector name_tsv "nombre analizado en español (calculada)"
    string size
    string size_format
    string unit "kg, l, ud, m, lavado"
    vector embedding "NULL hasta que IA lo calcule" }
  prices { int id PK
    int product_id FK
    int store_id FK
    date observed_on
    timestamptz observed_at
    numeric total "precio del envase"
    numeric unit_price "EUR por products.unit"
    string unit_src "fuente, calculado, -"
    string unit_reason }
```

- Únicos: `products(chain_id, source_id)`, `prices(product_id, store_id, observed_on)`, `stores(chain_id, code)`.
- El **precio actual** es el `prices` más reciente del producto; el **historial** son todas sus filas.
- Importes en `NUMERIC(12,4)` (nunca float), como el `Decimal` del normalizador.

### Mapeo `NormalizedProduct` → BD

| Campo del normalizador | Columna |
|---|---|
| subject `scraper.<cadena>.clean` | `chains.slug` |
| `wh` | `stores.code` |
| `ts` | `prices.observed_at` y `prices.observed_on` (fecha UTC) |
| `id` | `products.source_id` |
| `name`, `category`, `url` | `products.*` |
| `size`, `size_format`, `unit` | `products.*` |
| `image` (JSON) o `img=` (texto) | `products.image_url`; un lote sin foto no borra la que ya hay |
| `total`, `unit_price`, `unit_src`, `unit_reason` | `prices.*` |
| `ref`, `ref_format` | no se guardan (solo trazabilidad en la ingesta) |

## API REST

Contrato completo: [`api/openapi.json`](../openapi.json) (generado desde el código) o
`http://localhost:8000/docs` con la API levantada.

| Método y ruta | Qué devuelve |
|---|---|
| `GET /health` | Estado de BD y Redis |
| `GET /chains` | Cadenas disponibles |
| `GET /products/search?q=&chain=&unit=&limit=&offset=` | Productos cuyo nombre contiene todas las palabras de `q` (sin distinguir mayúsculas ni acentos), como trozo de texto o con la misma raíz en español (`huevos` encuentra «Huevo L»; `leche` no encuentra «Lechuga»; columna `products.name_tsv` con índice GIN), ordenados por **precio unitario** ascendente. Primero los de la unidad principal (`unit` de la respuesta: la pedida o, si no, la más frecuente) y después el resto, porque €/l y €/ud no se comparan |
| `GET /products/{id}` | Detalle del producto con su precio actual |
| `GET /products/{id}/prices?from=&to=` | Historial de precios (para la gráfica de tendencias) |
| `POST /shopping-list/optimize` | **Lista de la compra optimizada:** cuánto cuesta la lista entera en cada cadena y cuánto comprando cada artículo donde es más barato (ver abajo) |
| `POST /products/search-vector` | **Búsqueda semántica** para el asistente de IA: los productos más parecidos a un embedding, con su último precio (ver abajo) |
| `POST /auth/register` · `POST /auth/login` | **Cuentas:** crear cuenta o entrar; devuelven un token (JWT). Ver *Cuentas de usuario* |
| `GET /auth/me` | Usuario de la sesión (pide token) |
| `GET /me/list` · `PUT /me/list` | Lista de la compra guardada en la cuenta (pide token) |

Ejemplo de `GET /products/search?q=aceite&limit=1`:

```json
{
  "query": "aceite", "unit": "l", "total": 12, "limit": 1, "offset": 0,
  "items": [{
    "id": 2, "name": "Aceite de oliva 0,4º garrafa 5 L",
    "chain": {"slug": "mercadona", "name": "Mercadona"},
    "category": "Aceite, especias y salsas", "unit": "l", "url": "",
    "image": "https://prod-mercadona.imgix.net/images/...jpg?fit=crop&h=300&w=300",
    "price": {"observed_on": "2026-10-20", "store": "default",
              "total": 17.25, "unit_price": 3.45, "unit_src": "calculado"}
  }]
}
```

`image` es la foto del producto en la web de la cadena (`null` si no la tenemos), de las
cinco cadenas. La app la enlaza tal cual.

**Solo el catálogo vigente:** la búsqueda, la lista optimizada y la búsqueda semántica solo
devuelven productos con algún precio de los últimos `CATALOG_DAYS` días (7 por defecto; 0 =
sin filtro). Lo que una cadena ha dejado de vender deja de salir, pero no se borra: el
historial se conserva, `GET /products/{id}` sigue respondiendo y, si vuelve al catálogo,
vuelve a salir.

Las respuestas de búsqueda y detalle llevan la cabecera `X-Cache: HIT|MISS`.

### Lista optimizada

Cuerpo de `POST /shopping-list/optimize` (`amount`, `quantity` y `unit` son opcionales;
`chains` limita las cadenas):

```json
{"items": [{"q": "aceite", "amount": 3, "unit": "l"}, {"q": "arroz redondo", "quantity": 2},
           {"q": "huevos"}],
 "chains": ["mercadona", "alcampo"]}
```

- Solo se comparan productos de la unidad principal (`unit` o la más frecuente), como en la búsqueda.
- **Con `amount`** (recomendado: la app pregunta cuánto quieres al marcar un producto): se
  calcula cuántos envases hacen falta para llegar a esa cantidad (`amount` ÷ tamaño del envase,
  redondeado hacia arriba) y se elige el producto con el que cuesta menos. Así todas las cadenas
  se comparan por la misma cantidad. Ej.: 3 L de aceite → 3 botellas de 1 L (14,55 €) antes que
  una garrafa de 5 L (17,25 €); 5 L → la garrafa. Se ignora `quantity`.
- El **tamaño del envase** sale de la etiqueta: `size` × factor de `size_format` (la tabla de
  conversión de `flujo-entrada/docs/03-contratos-datos.md`: `500 g` → 0,5 kg, `33 cl` → 0,33 l,
  `1 dz` → 12 ud). Solo si no hay tamaño o el formato no es de esa unidad se usa
  total ÷ precio unitario, porque el precio unitario de la fuente a veces no cuadra (ofertas,
  peso escurrido, packs). Los productos sin ninguno de los dos no entran.
- **Sin `amount`**: se elige el envase más barato y se compran `quantity` envases.
- Cada línea lleva `amount` (lo pedido, o `null`), `packs` (envases a comprar) y
  `subtotal` = precio del envase × `packs`. No se mezclan tamaños en una misma línea.
- **Resumen al principio de la respuesta:** `best_chain`, `best_total` (precio final en el mejor
  súper), `combined_total` (precio final combinando) y `savings`. Debajo va el detalle.
- `baskets`: la lista entera en cada cadena, con `total`, `found`, `missing` y las líneas.
  Ordenadas por más artículos encontrados y, dentro, por la más barata.
- `best_chain`: la primera de `baskets` (el mejor supermercado si solo se va a uno).
- `combined`: cada artículo en la cadena donde su línea es más barata.
- `savings`: `best_chain.total − combined.total`. Es `null` si la combinada encuentra artículos
  que la mejor cadena no tiene (no serían comparables).

Con los datos de demo, leche + arroz ×2 + huevos + aceite virgen extra: Alcampo 15,36 €;
combinando 15,28 € (el arroz en Ahorramás), ahorro 0,08 €.

## Integración con la IA (VM 1 ↔ VM 2)

La API (VM 1) guarda los embeddings de los productos en `products.embedding`
(`vector(384)`). Los calcula el servicio `/embed` de `flujo-ia` (VM 2,
`http://10.4.41.108:8080`) con el mismo modelo que el RAG: **e5-small
(`intfloat/multilingual-e5-small`), 384 dimensiones, norma 1**. Con norma 1, `<=>` (coseno)
y `<#>` (producto escalar) ordenan igual; la API usa `<=>`. La API nunca carga el modelo.

### Servicio `/embed` (VM 2)

```
POST {RAG_EMBED_URL}/embed        cabecera X-API-Key: {RAG_EMBED_API_KEY}
{"texts": ["Aceite de oliva 0,4º Hacendado | categoria Aceite, especias y salsas | tamano 5 l"],
 "kind": "passage"}
→ 200 {"embeddings": [[384 floats], ...]}     (mismo orden que texts; [] si texts está vacía)
```

- `kind`: `"passage"` para los productos y `"query"` para lo que escribe el usuario. Los
  prefijos de e5 (`passage: ` / `query: `) los pone el servicio.
- Máximo 256 textos por petición y 2000 caracteres por texto: el cliente (`app/embeddings.py`)
  parte en lotes y recorta los textos.
- Errores: `400` cuerpo inválido · `401` falta la clave o es incorrecta · `413` lote o texto
  demasiado grande · `503` el servicio no tiene la clave configurada (avisar al equipo de IA; no
  se reintenta).
- El texto de cada producto es el mismo que `Product.embed_text` de `flujo-ia`: nombre,
  categoría y tamaño. El precio y la URL no se embeben.

### Embeddings de los productos (VM 1 → VM 2)

1. El upsert de la ingesta pone `embedding = NULL` en los productos nuevos y en los que
   cambian de nombre, categoría o tamaño (un cambio de precio no lo toca).
2. El writer, justo después de cada ingesta (cuando la cola de NATS queda vacía) y al
   arrancar, envía esos productos a `/embed` con `kind: "passage"` y guarda los vectores. No se
   hace dentro del upsert para que una VM 2 caída nunca bloquee la ingesta: si falla, siguen a
   NULL y se reintenta a los 10 minutos (con un `503`, en la próxima ingesta).
3. Carga inicial o manual: `python -m app.embeddings` (`--reset` para recalcularlos todos,
   p. ej. si cambia el modelo).

### Búsqueda semántica

| Método y ruta | Quién la usa | Qué hace |
|---|---|---|
| `GET /products/semantic-search?q=&top_k=&chain=&unit=&max_price=&max_unit_price=` | App | La API pide el vector de `q` a `/embed` con `kind: "query"` y busca con `ORDER BY embedding <=> vector` |
| `POST /products/search-vector` | Servidor MCP (VM 2) | Igual, pero recibe el vector ya calculado |

Cuerpo de `search-vector` (solo `embedding` es obligatorio; exactamente 384 valores, si no 422):

```json
{"embedding": [0.012, -0.45, ...], "top_k": 10,
 "chains": ["mercadona"], "unit": "l", "max_price": 10, "max_unit_price": 4}
```

Las dos responden `{"items": [...]}`: productos con el mismo formato que `/products/search`
más `similarity` (coseno, 1 = idéntico), del más al menos parecido. Los filtros de precio usan
el último precio. Los productos sin embedding todavía no salen. Sin índice vectorial: con
decenas de miles de productos la búsqueda exacta tarda milisegundos y siempre devuelve `top_k`
aunque haya filtros. `semantic-search` responde `503` si falta `RAG_EMBED_URL` y `502` si
`/embed` falla, y se cachea como `search`.

### Configuración

| Variable | Por defecto | Para qué |
|---|---|---|
| `RAG_EMBED_URL` | vacía (sin embeddings) | URL base del servicio, `http://10.4.41.108:8080` |
| `RAG_EMBED_API_KEY` | vacía | Clave de `X-API-Key`. **Solo en el entorno**: `.env` fuera del repo o el Secret del clúster (`kubectl -n api patch secret api-secrets ...`). Nunca en el código, los logs ni un commit |
| `EMBED_BATCH_SIZE` | 256 | Textos por petición (máximo 256) |
| `EMBED_TIMEOUT` | 60 | Segundos por petición (el modelo va en CPU) |

## Cuentas de usuario

```mermaid
sequenceDiagram
  participant App
  participant API
  participant BD as PostgreSQL
  App->>API: POST /auth/login {email, password}
  API->>BD: hash bcrypt del correo
  API-->>App: {access_token (JWT), expires_in, user}
  App->>API: GET /me/list · Authorization: Bearer <token>
  API->>API: comprueba firma y caducidad del JWT
  API-->>App: {items, updated_at}
```

- **Contraseñas:** en la tabla `users` solo se guarda el **hash bcrypt** (coste 12, sal propia
  por usuario): ni la API ni quien tenga una copia de la BD puede leer la contraseña. bcrypt es
  lento a propósito (~0,2 s), así que probar contraseñas a la fuerza sale caro. Mínimo 8
  caracteres y máximo 72 bytes (bcrypt ignora lo que pasa de ahí: se rechaza en vez de cortar).
- **Sesión:** `register` y `login` devuelven un **JWT** firmado con HS256 que caduca a los
  `JWT_EXPIRE_MINUTES` (una semana). La app lo envía en `Authorization: Bearer <token>`. La API no
  guarda sesiones: cualquier réplica comprueba la firma y la caducidad, así que escala igual que
  el resto. Solo se acepta HS256 (un token con `"alg": "none"` o firmado con otra clave da 401).
  Cerrar sesión es olvidar el token en la app.
- **Clave de firma:** `JWT_SECRET` por entorno (Secret del clúster). Si no se da, la API genera una
  al azar la primera vez y la guarda en la tabla `api_secrets`, para que todas las réplicas usen la
  misma y los tokens sobrevivan a un reinicio.
- **Fuerza bruta:** tras 5 intentos fallidos seguidos con un mismo correo, ese correo queda
  bloqueado 15 minutos (`429`; contador en Redis). Si Redis cae, no se bloquea.
- **Sin pistas:** `login` da el mismo `401` si el correo no existe o si la contraseña no es la
  buena, y tarda lo mismo (se compara contra un hash cualquiera), para no revelar qué correos
  tienen cuenta. `register` sí dice `409` si el correo ya existe: hace falta para que el usuario
  lo entienda.
- **Transporte:** la contraseña solo viaja por HTTPS (`https://api.superahorro.app`, Cloudflare
  Tunnel).
- **Lista guardada:** `PUT /me/list` guarda la lista tal como la tiene la app (`items`, máx. 200)
  en `users.shopping_list` (JSONB). Al entrar, la app baja la guardada y le añade lo que ya tenía
  en el móvil; después sube cada cambio.

| Código | Cuándo |
|---|---|
| `401` | Sin token, token caducado o no válido, o correo/contraseña incorrectos (`detail` lo explica) |
| `409` | `register` con un correo que ya tiene cuenta (sin distinguir mayúsculas) |
| `422` | Correo mal formado o contraseña de menos de 8 caracteres |
| `429` | Demasiados intentos de `login` fallidos con ese correo |

## Caché (Redis)

- Se cachean `search`, `semantic-search`, `products/{id}` y la lista optimizada (clave = hash del cuerpo) durante `CACHE_TTL` (300 s).
- Invalidación por **versión**: las claves van prefijadas con `catalog:version`; el writer la
  incrementa tras cada lote, así que los datos nuevos se ven al momento.
- Si Redis cae, la API sigue respondiendo desde PostgreSQL.

## Próximo (no incluido aún)

Alertas de bajada de precio (por correo, con la cuenta ya creada) y supermercados cercanos (las columnas `stores.latitude/longitude` ya existen).
