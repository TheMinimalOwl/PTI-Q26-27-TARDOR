import { type ApiToken } from '@/api/cuenta';
import { crearAlmacen } from '@/data/almacen';
import { reemplazarLista } from '@/data/estado-lista';

/** La sesión: el token (JWT) de la API y cuándo caduca. Nunca la contraseña. */
export type Sesion = { token: string; email: string; caduca: number };

/**
 * En la web se recuerda entre visitas (localStorage); en el móvil, mientras la app está abierta
 * (como el resto del estado, ver almacen.ts). Una sesión caducada se descarta al cargar.
 */
const sesion = crearAlmacen<Sesion | null>(null, 'sa.sesion');
const guardada = sesion.get();
if (guardada && (typeof guardada.token !== 'string' || !(guardada.caduca > Date.now()))) {
  sesion.set(null);
}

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
