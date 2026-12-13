/** Petición JSON común a las dos APIs (catálogo y asistente). */

export class ErrorApi extends Error {
  constructor(
    message: string,
    readonly estado?: number,
  ) {
    super(message);
  }
}

type Opciones = {
  cuerpo?: unknown;
  signal?: AbortSignal;
  /** El asistente tarda 10-20 s con el modelo en CPU; el catálogo, milisegundos. */
  tiempoMaximoMs?: number;
  /** Nombre del servicio en los mensajes de error («la API», «el asistente»). */
  servicio?: string;
  /** Por defecto GET sin cuerpo y POST con cuerpo. */
  metodo?: 'GET' | 'POST' | 'PUT';
  /** Token de la sesión (JWT): va en `Authorization: Bearer`. */
  token?: string | null;
};

/** Une la cancelación de quien pide con un tiempo máximo. Devuelve la señal y cómo limpiar. */
export function senalConTiempo(signal: AbortSignal | undefined, ms: number) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), ms);
  const cancelar = () => control.abort();
  signal?.addEventListener('abort', cancelar);
  return {
    signal: control.signal,
    limpiar: () => {
      clearTimeout(temporizador);
      signal?.removeEventListener('abort', cancelar);
    },
  };
}

export async function pedirJson<T>(
  url: string,
  { cuerpo, signal, tiempoMaximoMs = 10000, servicio = 'la API', metodo, token }: Opciones = {},
): Promise<T> {
  const tiempo = senalConTiempo(signal, tiempoMaximoMs);
  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      method: metodo ?? (cuerpo === undefined ? 'GET' : 'POST'),
      headers: {
        Accept: 'application/json',
        ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal: tiempo.signal,
    });
  } catch {
    tiempo.limpiar();
    throw new ErrorApi(`No se pudo conectar con ${servicio}`);
  }
  try {
    if (!respuesta.ok) {
      const detalle = await detalleError(respuesta);
      throw new ErrorApi(
        detalle ?? `${mayuscula(servicio)} respondió ${respuesta.status}`,
        respuesta.status,
      );
    }
    return (await respuesta.json()) as T;
  } catch (e) {
    if (e instanceof ErrorApi) throw e;
    throw new ErrorApi(`${mayuscula(servicio)} devolvió una respuesta que no se entiende`);
  } finally {
    tiempo.limpiar();
  }
}

/** El texto de `detail` que da FastAPI en los errores con mensaje (401, 409, 429…), si lo hay. */
async function detalleError(respuesta: Response) {
  try {
    const cuerpo = (await respuesta.json()) as { detail?: unknown };
    return typeof cuerpo.detail === 'string' ? cuerpo.detail : null;
  } catch {
    return null;
  }
}

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** «?q=aceite&limit=50» sin los valores vacíos. */
export function consulta(parametros: Record<string, string | number | undefined | null>) {
  const partes = Object.entries(parametros)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return partes.length ? `?${partes.join('&')}` : '';
}

/** Texto para los estados de error de las pantallas que usan la API. */
export const pistaError = 'Comprueba la conexión y vuelve a intentarlo.';
