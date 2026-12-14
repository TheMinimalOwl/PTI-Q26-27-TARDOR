import { useEffect } from 'react';

import { api, esIdApi } from '@/api/cliente';
import { crearAlmacen } from '@/data/almacen';
import { type ProductoLista } from '@/data/datos-ejemplo';

/**
 * La lista de la compra: la usan Lista, Inicio, Comparar, Ruta y el menú de la web. Empieza vacía.
 * Quien la guardó cuando había datos de prueba tiene productos con ids como «aceite», que la API
 * no conoce: se quitan al cargar (solo quedan los de la API, con id numérico).
 */
const lista = crearAlmacen<ProductoLista[]>([], 'sa.lista');
// Tras leer lo guardado (en el móvil llega más tarde, de AsyncStorage).
lista.cargado.then(() => {
  if (lista.get().some((p) => !esIdApi(p.id))) {
    lista.set((actual) => actual.filter((p) => esIdApi(p.id)));
  }
});

export const useLista = lista.use;
export const listaActual = lista.get;
/** Se cumple cuando ya se ha leído la lista guardada en el dispositivo. */
export const listaCargada = lista.cargado;

/** Al iniciar sesión se carga la lista guardada en la cuenta; al cerrarla, se vacía. */
export function reemplazarLista(productos: ProductoLista[]) {
  lista.set(productos.filter((p) => esIdApi(p.id)));
}

const PALABRAS_VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'sin', 'y', 'en', 'al']);

/**
 * Qué se pide a `/shopping-list/optimize` por cada producto: las dos primeras palabras con
 * sentido del nombre («Leche semidesnatada Pascual 6 × 1 l» → «leche semidesnatada»). Así cada
 * cadena compara su versión más barata del mismo producto y no solo la marca exacta.
 */
export function consultaDe(nombre: string) {
  return nombre
    .toLowerCase()
    .split(/[\s,]+/)
    .filter((p) => /^\p{L}{2,}$/u.test(p) && !PALABRAS_VACIAS.has(p))
    .slice(0, 2)
    .join(' ');
}

/** Gramos, mililitros… → la unidad de la API (kg, l, ud) y su factor. */
const UNIDADES: Record<string, { unidad: string; factor: number }> = {
  kg: { unidad: 'kg', factor: 1 },
  g: { unidad: 'kg', factor: 0.001 },
  l: { unidad: 'l', factor: 1 },
  cl: { unidad: 'l', factor: 0.01 },
  ml: { unidad: 'l', factor: 0.001 },
  u: { unidad: 'ud', factor: 1 },
  ud: { unidad: 'ud', factor: 1 },
  uds: { unidad: 'ud', factor: 1 },
  dz: { unidad: 'ud', factor: 12 },
};

/**
 * «1 l», «6 × 1 l», «500 g», «0.75 L», «12 u» → { cantidad: 6, unidad: 'l' }. La lista optimizada
 * compara así todas las cadenas por la misma cantidad (`amount`). null si no se entiende.
 */
export function cantidadDe(formato: string) {
  const m = /^(?:(\d+)\s*[×x]\s*)?(\d+(?:[.,]\d+)?)\s*([a-zA-Z]+)$/.exec(formato.trim());
  const unidad = m && UNIDADES[m[3].toLowerCase()];
  if (!m || !unidad) return null;
  const cantidad = Number(m[1] ?? 1) * Number(m[2].replace(',', '.')) * unidad.factor;
  return cantidad > 0 ? { cantidad: Math.round(cantidad * 1000) / 1000, unidad: unidad.unidad } : null;
}

export function anadirALista(producto: Omit<ProductoLista, 'cantidad'>) {
  lista.set((actual) =>
    actual.some((p) => p.id === producto.id)
      ? actual.map((p) => (p.id === producto.id ? { ...p, cantidad: p.cantidad + 1 } : p))
      : [...actual, { ...producto, cantidad: 1 }],
  );
}

/** Con cantidad 0 o menos el producto sale de la lista. */
export function cambiarCantidad(id: string, cantidad: number) {
  lista.set((actual) =>
    cantidad <= 0
      ? actual.filter((p) => p.id !== id)
      : actual.map((p) => (p.id === id ? { ...p, cantidad } : p)),
  );
}

/** Ids cuya ficha se está pidiendo para completar la foto (compartido entre pantallas). */
const fotosPedidas = new Set<string>();

/**
 * Los productos de la API guardados antes de que hubiera fotos no la tienen: se pide su ficha
 * una vez y se guarda (`''` si no tiene, para no volver a pedirla).
 * Una sola petición por producto aunque Lista y Comparar estén montadas a la vez, y sin cancelar:
 * la foto va al almacén global, así que puede llegar aunque la pantalla ya no esté. Si falla, se
 * reintenta la próxima vez que se abra la pantalla.
 */
export function useCompletarFotos(productos: ProductoLista[]) {
  const pendientes = productos
    .filter((p) => p.foto === undefined && esIdApi(p.id))
    .map((p) => p.id)
    .join(',');
  useEffect(() => {
    if (!pendientes) return;
    for (const id of pendientes.split(',')) {
      if (fotosPedidas.has(id)) continue;
      fotosPedidas.add(id);
      api
        .producto(id)
        .then(
          (detalle) => guardarFoto(id, detalle.image ?? ''),
          () => {
            // Sin red o producto borrado: se reintentará la próxima vez que se abra la pantalla.
          },
        )
        .finally(() => fotosPedidas.delete(id));
    }
  }, [pendientes]);
}

function guardarFoto(id: string, foto: string) {
  lista.set((actual) => actual.map((p) => (p.id === id ? { ...p, foto } : p)));
}

export const estaEnLista = (productos: ProductoLista[], id: string) =>
  productos.some((p) => p.id === id);
