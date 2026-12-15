import { useEffect, useState } from 'react';

import { cuentaApi } from '@/api/cuenta';
import { ErrorApi } from '@/api/http';
import { listaActual, listaCargada, reemplazarLista, useLista } from '@/data/estado-lista';
import { cerrarSesion, useSesion } from '@/data/estado-sesion';

/** 401: el token ha caducado o ya no vale. Se cierra la sesión para que se vuelva a entrar. */
const siCaducada = (e: unknown) => {
  if (e instanceof ErrorApi && e.estado === 401) cerrarSesion();
};

/**
 * Con sesión iniciada, la lista vive también en la cuenta (`/me/list`):
 * 1. Al entrar se baja la guardada y se le añaden los productos que ya había en el móvil.
 * 2. Después, cada cambio se sube (agrupando los cambios seguidos en una sola petición).
 * Sin sesión no hace nada: la lista sigue solo en el dispositivo.
 */
export function useSincronizarLista() {
  const token = useSesion()?.token ?? null;
  const productos = useLista();
  const [cargadaCon, setCargadaCon] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    const control = new AbortController();
    // Primero la lista del dispositivo (en el móvil llega de AsyncStorage), para no perderla.
    listaCargada.then(() => cuentaApi.lista(token, control.signal)).then((guardada) => {
      const ids = new Set(guardada.items.map((p) => p.id));
      reemplazarLista([...guardada.items, ...listaActual().filter((p) => !ids.has(p.id))]);
      setCargadaCon(token);
    }, siCaducada);
    return () => control.abort();
  }, [token]);

  useEffect(() => {
    if (!token || cargadaCon !== token) return;
    const espera = setTimeout(() => {
      cuentaApi.guardarLista(token, productos).catch(siCaducada);
    }, 800);
    return () => clearTimeout(espera);
  }, [token, cargadaCon, productos]);
}
