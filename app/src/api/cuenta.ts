/**
 * Cuentas de usuario (api/app/main.py, etiqueta «cuenta»): crear cuenta, iniciar sesión y la
 * lista guardada. La contraseña solo viaja a la API (por HTTPS) y la API guarda su hash bcrypt;
 * la app se queda únicamente con el token (JWT), que caduca.
 */
import { API_URL } from '@/api/cliente';
import { pedirJson } from '@/api/http';
import { type ProductoLista } from '@/data/datos-ejemplo';

export type ApiUsuario = { id: number; email: string; created_at: string };

export type ApiToken = {
  access_token: string;
  token_type: 'bearer';
  /** Segundos hasta que caduca. */
  expires_in: number;
  user: ApiUsuario;
};

export type ApiListaGuardada = { items: ProductoLista[]; updated_at: string | null };

export const cuentaApi = {
  registrar: (email: string, password: string) =>
    pedirJson<ApiToken>(`${API_URL}/auth/register`, { cuerpo: { email, password } }),
  entrar: (email: string, password: string) =>
    pedirJson<ApiToken>(`${API_URL}/auth/login`, { cuerpo: { email, password } }),
  yo: (token: string, signal?: AbortSignal) =>
    pedirJson<ApiUsuario>(`${API_URL}/auth/me`, { token, signal }),
  lista: (token: string, signal?: AbortSignal) =>
    pedirJson<ApiListaGuardada>(`${API_URL}/me/list`, { token, signal }),
  guardarLista: (token: string, items: ProductoLista[]) =>
    pedirJson<ApiListaGuardada>(`${API_URL}/me/list`, {
      token,
      metodo: 'PUT',
      cuerpo: { items },
    }),
};
