# 04 · Despliegue

Como llevar el prototipo a la VM y (opcionalmente) al clúster. Hay dos caminos:
**systemd en la VM** (simple, el de la demo) y **Deployment en Kubernetes**
(cuando el servicio se una al resto del sistema).

## 0. Estado del despliegue verificado

Desplegado y probado en la VM `gastly` (Ubuntu 24.04.4, 4 cores, 15 GB RAM,
29 GB disco, **sin GPU**):

| Paso | Comando | Resultado |
|---|---|---|
| Clonar | `git clone -b ai <repo>` | 40 ficheros, 2 commits de la parte de IA |
| Montar | `bash setup.sh` | venv (Python 3.12) + torch CPU + sentence-transformers + dataset + indice (19 s) |
| LLM | `ollama pull qwen3:8b` (instalacion por usuario) | 5.2 GB, 25 s de descarga |
| Probar | `python -m rag.cli ask "..." --llm ollama` | respuesta correcta con cita `[id]` |
| Servicio | `python -m rag.serve` | `/health`, `/search`, `/ask`, `/equiv` respondiendo |
| Evaluar | `python -m rag.cli eval --llm ollama --max-casos 25` | 13 min (66 llamadas al LLM) |

Notas del entorno real:

- La VM **no tiene sudo sin contraseña**, asi que Ollama va instalado por
  usuario (`~/ollama/`) con unidad systemd de usuario. El servicio de RAG
  tambien (`~/.config/systemd/user/flujo-ia.service`).
- `python3 -m venv` falla (`ensurepip` no esta): `setup.sh` lo detecta y
  arranca pip con `get-pip.py`.
- El repo es **privado**: la VM necesita credenciales para `git pull`. Se
  dejaron en `~/.git-credentials` (permisos 600) usando el credential store.

## 1. Requisitos de la VM

El prototipo no necesita GPU. Lo que decide es el **LLM**:

| LLM | RAM para el servicio | RAM total recomendada | Latencia aprox. por respuesta |
|---|---|---|---|
| Sin LLM (`RAG_LLM=none`) | 1.5 GB (embeddings) | 4 GB | instantanea (solo retrieval) |
| `qwen3:4b` | 2.5 GB (modelo) + 2 GB (embeddings) | 8 GB | 5-15 s |
| `qwen3:8b` | 5.2 GB + 2 GB | 12 GB | 8-25 s |
| `qwen3:14b` | 9 GB + 2 GB | 16 GB | 15-45 s |
| `qwen3:30b-a3b` | 18 GB + 2 GB | 24 GB | 20-60 s (3B activos) |
| Gemini (API) | 2 GB | 4 GB | 2-6 s (depende de la red) |

Disco: **8 GB** como minimo (modelo de embeddings 0,5 GB con `e5-small` + modelo
de Ollama 2.5-18 GB + indice). Si el sistema de la VM tiene la particion raiz
llena, `ollama pull` falla con *no space left on device*: hay que mover
`OLLAMA_MODELS` a una particion con espacio (ver mas abajo).

> Los pesos de los embeddings van a `~/.cache/huggingface` (la ubicacion
> estandar de HuggingFace), **no** dentro del repo: asi el clon del proyecto
> no arrastra medio gigabyte y la cache se comparte entre clones.

## 2. Instalacion en la VM

```bash
git clone <repo> && cd PTI-Q26-27-TARDOR/flujo-ia
bash setup.sh --with-ollama      # venv + deps + dataset + indice + modelo
bash setup.sh --verify           # comprueba el estado
```

`setup.sh` es idempotente. Si el sistema no tiene `python3-venv` (habitual en
Debian/Ubuntu), lo detecta y arranca `pip` a mano; si `/tmp` esta en la
particion del sistema, mueve el temporal a la cache del proyecto.

### Donde van los modelos

Ollama guarda los modelos en `/usr/share/ollama/.ollama/models` cuando corre
como servicio del sistema, y esa particion suele ser la pequena. Para moverlos:

```bash
sudo systemctl edit ollama      # o: sudo systemctl edit --full ollama
```

```ini
[Service]
Environment="OLLAMA_MODELS=/home/joelfurca/.ollama/models"
```

```bash
sudo systemctl restart ollama
```

Igual con HuggingFace: `HF_HOME` (lo usa `setup.sh` y el servicio systemd).

## 2bis. Ollama sin sudo (instalacion por usuario)

El `install.sh` de Ollama necesita sudo (instala el servicio del sistema). Si
no hay sudo en la maquina, la instalacion por usuario funciona igual y es la
que se ha probado en la VM:

```bash
VER=v0.40.7
curl -fL https://github.com/ollama/ollama/releases/download/$VER/ollama-linux-amd64.tar.zst -o ollama.tar.zst
zstd -d -c ollama.tar.zst | tar -x -C ollama        # necesita el paquete zstd
export OLLAMA_MODELS=$HOME/.ollama/models
setsid nohup env OLLAMA_MODELS=$OLLAMA_MODELS OLLAMA_HOST=127.0.0.1:11434 \
  $HOME/ollama/bin/ollama serve > $HOME/ollama.log 2>&1 < /dev/null &
$HOME/ollama/bin/ollama pull qwen3:8b
```

> [!IMPORTANT]
> **No se puede borrar la carpeta `lib/`.** El binario `ollama` busca al
> servidor de inferencia en `<dir del binario>/../lib/ollama/llama-server`.
> Si se copia solo `bin/ollama`, el modelo se descarga pero toda inferencia
> falla con `llama-server binary not found`.

### Como servicio (usuario), para que sobreviva a un reinicio

Las dos unidades estan en el repo: `deploy/ollama.service` y
`deploy/flujo-ia.service` (son unidades **de usuario**, con `%h`):

```bash
mkdir -p ~/.config/systemd/user
cp deploy/ollama.service deploy/flujo-ia.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now ollama flujo-ia
```

Para que arranque sin sesion abierta (por ejemplo, tras un reinicio por SSH):

```bash
sudo loginctl enable-linger $USER
```

### Y el servicio de RAG

Igual, en `~/.config/systemd/user/flujo-ia.service` (plantilla en
`deploy/flujo-ia.service`): `After=... ollama.service`, `RAG_LLM=ollama` y
`OLLAMA_HOST=http://127.0.0.1:11434`.

## 3. Camino A · systemd en la VM (el de la demo)

```bash
sudo cp deploy/flujo-ia.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now flujo-ia
systemctl status flujo-ia
curl -s localhost:8080/health | python3 -m json.tool
```

Editar `deploy/flujo-ia.service` antes de copiarlo: `User`, `WorkingDirectory`
y las rutas tienen que ser las de la maquina.

Si el LLM es local, Ollama tambien tiene que estar como servicio (lo instala
`setup.sh --with-ollama`). Con Gemini en vez de local, basta con
`RAG_LLM=gemini` y la clave en `Environment=GEMINI_API_KEY=...` (mejor en un
fichero aparte con permisos 600, no en la unit a pelo).

### Probarlo

```bash
curl -s localhost:8080/health | python3 -m json.tool

curl -s localhost:8080/search -H 'Content-Type: application/json' \
  -d '{"query":"aceite de oliva virgen extra","k":5}' | python3 -m json.tool

curl -s localhost:8080/ask -H 'Content-Type: application/json' \
  -d '{"question":"¿cual es el aceite de oliva mas barato por litro?"}' | python3 -m json.tool

curl -s localhost:8080/equiv -H 'Content-Type: application/json' \
  -d '{"id":"10001","chain":"carrefour"}' | python3 -m json.tool

curl -s localhost:8080/embed -H "X-API-Key: $RAG_EMBED_API_KEY" -H 'Content-Type: application/json' \
  -d '{"texts":["Leche entera 1 L"],"kind":"passage"}' | head -c 200
```

### Clave de `POST /embed`

El endpoint de embeddings que usa API/BD pide la cabecera `X-API-Key`. La
clave se pacta con ese equipo y va en un fichero aparte, no en la unit:

```bash
umask 077
echo "RAG_EMBED_API_KEY=$(openssl rand -hex 32)" >> ~/.config/flujo-ia.env
systemctl --user restart flujo-ia
curl -s localhost:8080/health | python3 -c 'import json,sys; print(json.load(sys.stdin)["embed"])'
```

Sin la clave el servicio arranca igual, pero `/embed` responde 503.

## 4. Camino B · Kubernetes

```bash
# Imagen (el Dockerfile hornea el modelo y el indice: el contenedor arranca
# sin red)
docker build -t flujo-ia:v1 .
minikube image load flujo-ia:v1

# Secret con la clave (si se usa Gemini)
kubectl create secret generic ia-secrets -n ia --from-literal=GEMINI_API_KEY="$GEMINI_API_KEY"

kubectl apply -k deploy/k8s/
kubectl -n ia get pods,svc
```

Notas:

- El `Deployment` deja `RAG_LLM=none` por defecto: el contenedor del clúster no
  ve el Ollama de la VM. Para hablar con el LLM hay dos opciones:
  1. **`host.docker.internal:11434`** (como esta en el manifiesto): el
     Minikube corre en la misma maquina, asi que el pod puede alcanzar el
     Ollama de la VM. Hay que permitirlo: en el nodo,
     `echo "host.docker.internal host-gateway" >> /etc/hosts`.
  2. **Gemini por API**: cambiar `RAG_LLM=gemini` y crear el secret. Es lo
     mas simple si la clave esta disponible.
- **Recursos**: el contenedor carga el modelo de embeddings (2 GB) al arrancar,
  asi que el limite de memoria (4 Gi) tiene que holgar.
- Si el indice cambia, la imagen hay que reconstruirla. La alternativa es
  montar la cache como volumen (`emptyDir` o PVC) y recalcular el indice en un
  `Job` que se lance cuando llega un lote nuevo.

## 5. Datos reales: del `clean` al indice

El prototipo consume lineas limpias. Para pasarle el dato real del equipo de
ingesta:

```bash
# El consumer de ingesta publica en el subject scraper.<cadena>.clean
# (texto plano). Se copia ese texto a data/raw/<cadena>_clean.txt
cp mercadona_20261021T190000Z.txt data/raw/mercadona_clean.txt

python -m rag.cli index       # reindexa (el indice anterior se conserva)
```

El parser acepta el formato tal cual (mismo separador ` | `, misma cabecera
`Items:` / `Unitarios:` / `---`), incluidas las lineas `ERROR id=...` y las
lineas incompletas `- (sin_precio)`, que se indexan igual (su `id` y su
nombre siguen sirviendo para buscar).

**Lo que hay que rehacer con datos reales** es el *ground truth* de
equivalencias: con el sintetico lo genera el propio generador; con el real hay
que etiquetar los pares a mano (es la tarea 6 del plan). El resto de la
evaluacion (catalogo y QA) se puede autogenerar del propio `.txt`.

## 6. Reindexado automatico (pendiente de decidir)

En produccion el indice tiene que seguir a los datos. Dos opciones, y la
decision es del equipo:

| Opcion | Quien reindexa | Ventaja | Inconveniente |
|---|---|---|---|
| A | El `normalizer-consumer` de ingesta, al publicar el lote `clean` | No hay que coordinationar nada | El consumer pasa a depender del servicio de IA |
| B | Un `CronJob` que lee el subject y reindexa | Desacoplado | Latencia: el indice va con retraso |

La opcion B es la que menos acopla: el prototipo puede leer el subject
`scraper.mercadona.clean` directamente con un consumidor NATS y reindexar. Es
un desarrollo pequeno (el cliente `nats-py` ya lo usa el consumer de ingesta).

## 7. Checklist antes de la demo

- [ ] `bash setup.sh --verify` dice que el indice existe
- [ ] `python -m rag.cli eval --llm none` da las metricas esperadas
- [ ] `python -m rag.cli ask "..." --llm ollama` responde con citas
- [ ] `curl localhost:8080/health` devuelve `"ok": true`
- [ ] La clave de Gemini **no** esta en el repo ni en un fichero con permisos
      abiertos
- [ ] `/health` dice `"api_key_configurada": true` en `embed` y API/BD tiene la
      misma clave
- [ ] Hay espacio en disco para el modelo (`df -h`)
