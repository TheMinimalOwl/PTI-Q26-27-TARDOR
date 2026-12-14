import { type ApiToken } from '@/api/cuenta';
import { crearAlmacen } from '@/data/almacen';
import { reemplazarLista } from '@/data/estado-lista';

/** La sesión: el token (JWT) de la API y cuándo caduca. Nunca la contraseña. */
export type Sesion = { token: string; email: string; caduca: number };

/**
 * Se recuerda entre visitas: en la web en localStorage, en el móvil en AsyncStorage (ver
 * almacen.ts). Una sesión caducada se descarta al cargar.
 */
const sesion = crearAlmacen<Sesion | null>(null, 'sa.sesion');
// Tras leer lo guardado (en el móvil llega más tarde, de AsyncStorage).
sesion.cargado.then(() => {
  const guardada = sesion.get();
  if (guardada && (typeof guardada.token !== 'string' || !(guardada.caduca > Date.now()))) {
    sesion.set(null);
  }
});

export const useSesion = sesion.use;
export const sesionActual = sesion.get;

export function iniciarSesion({ access_token, expires_in, user }: ApiToken) {
  sesion.set({ token: access_token, email: user.email, caduca: Date.now() + expires_in * 1000 });
}

/** Olvida el token y vacía la lista: era la de la cuenta, no la de quien use el móvil después. */
export function cerrarSesion() {
  sesion.set(null);
  reemplazarLista([]);
}
