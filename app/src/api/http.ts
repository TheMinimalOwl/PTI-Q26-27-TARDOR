import type { Textos } from '@/i18n/es';

/**
 * Petición JSON común a las dos APIs (catálogo y asistente).
 * Los errores llevan un código (`conexion:api`, `estado:asistente:503`…) en vez de un texto: la
 * pantalla lo traduce con `textoError` al idioma de la interfaz.
 */

export type Servicio = 'api' | 'asistente';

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
  /** Servicio que aparece en los mensajes de error. */
  servicio?: Servicio;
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
  { cuerpo, signal, tiempoMaximoMs = 10000, servicio = 'api', metodo, token }: Opciones = {},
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
    throw new ErrorApi(`conexion:${servicio}`);
  }
  try {
    if (!respuesta.ok) {
      throw new ErrorApi(`estado:${servicio}:${respuesta.status}`, respuesta.status);
    }
    return (await respuesta.json()) as T;
  } catch (e) {
    if (e instanceof ErrorApi) throw e;
    throw new ErrorApi(`formato:${servicio}`);
  } finally {
    tiempo.limpiar();
  }
}


/** «?q=aceite&limit=50» sin los valores vacíos. */
export function consulta(parametros: Record<string, string | number | undefined | null>) {
  const partes = Object.entries(parametros)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return partes.length ? `?${partes.join('&')}` : '';
}

/**
 * Código de error de ErrorApi → frase en el idioma de la interfaz. Un mensaje que no es un código
 * (p. ej. el texto de error que manda el asistente) se devuelve tal cual.
 */
export function textoError(t: Textos, mensaje: string) {
  const [tipo, servicio, estado] = mensaje.split(':');
  if (servicio !== 'api' && servicio !== 'asistente') return mensaje;
  const quien = t.errores.servicio[servicio];
  switch (tipo) {
    case 'conexion':
      return t.errores.conexion(quien);
    case 'estado':
      return t.errores.estado(quien, estado ?? '');
    case 'formato':
      return t.errores.formato(quien);
    case 'cortada':
      return t.errores.cortada(quien);
    case 'perdida':
      return t.errores.perdida(quien);
    default:
      return mensaje;
  }
}
