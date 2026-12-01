import { useEffect, useRef, useState } from 'react';

import { aProductoCatalogo } from '@/api/adaptadores';
import { api, type ApiProductoResumen } from '@/api/cliente';
import { usePeticion, type EstadoPeticion } from '@/api/use-peticion';
import { filtros, type ProductoCatalogo } from '@/data/datos-ejemplo';
import { useFiltros } from '@/data/estado-filtros';
import { esCadenaConocida, plural } from '@/utils/formato';

export const MINIMO_LETRAS = 2;
/** Productos por página de la API («Cargar más» pide los siguientes). */
const POR_PAGINA = 50;
/** Espera tras la última tecla antes de preguntar a la API. */
const ESPERA_API_MS = 350;

export type ResultadoBusqueda = {
  productos: ProductoCatalogo[];
  /** Productos que encontró la fuente antes de aplicar filtros (la API pagina de 50 en 50). */
  total: number;
  /** Sin coincidencias por nombre: son productos parecidos de la búsqueda semántica. */
  parecidos: boolean;
  /** Filas que ha devuelto la API (antes de filtrar): el `offset` de la página siguiente. */
  recibidos: number;
};

/** «Cargar más»: hay = quedan productos en la API que aún no se han pedido. */
export type MasResultados = {
  hay: boolean;
  cargando: boolean;
  error: string | null;
  cargar: () => void;
};

/** Páginas pedidas con «Cargar más» para la consulta `q`. */
type Paginas = {
  q: string;
  productos: ProductoCatalogo[];
  recibidos: number;
  /** La API devolvió una página vacía: no hay más aunque `total` diga otra cosa. */
  fin: boolean;
  cargando: boolean;
  error: string | null;
};

const aCatalogo = (items: ApiProductoResumen[]) =>
  items.map(aProductoCatalogo).filter((p) => p !== null);

/** `/products/search`; si no hay nada, `/products/semantic-search` (embeddings de la IA). */
async function buscarEnApi(q: string, signal: AbortSignal): Promise<ResultadoBusqueda> {
  const pagina = await api.buscar(q, signal, POR_PAGINA);
  if (pagina.items.length > 0) {
    return {
      productos: aCatalogo(pagina.items),
      total: pagina.total,
      parecidos: false,
      recibidos: pagina.items.length,
    };
  }
  const parecidos = await api.buscarParecidos(q, signal).catch(() => ({ items: [] }));
  const productos = aCatalogo(parecidos.items);
  return { productos, total: productos.length, parecidos: true, recibidos: parecidos.items.length };
}

function ordenar(productos: ProductoCatalogo[], orden: string) {
  const [, porPrecio, porBajada] = filtros.ordenes;
  const copia = [...productos];
  // «Precio por litro o kilo» es el orden de la API (primero la unidad principal y por relevancia).
  if (orden === porPrecio) copia.sort((a, b) => a.precio - b.precio);
  if (orden === porBajada) copia.sort((a, b) => (b.bajada ?? 0) - (a.bajada ?? 0));
  return copia;
}

/**
 * Búsqueda de B2/W2 con los filtros de B3 aplicados. Las cadenas que la app aún no conoce no se
 * pueden filtrar: se muestran siempre. La API devuelve 50 productos; `mas.cargar()` pide los
 * 50 siguientes (`offset`) y los añade a la lista mientras la consulta no cambie.
 */
export function useBusqueda(
  consulta: string,
): EstadoPeticion<ResultadoBusqueda> & { mas: MasResultados } {
  const { orden, cadenas } = useFiltros();
  const q = consulta.trim();

  const peticion = usePeticion((signal) => buscarEnApi(q, signal), [q], {
    activa: q.length >= MINIMO_LETRAS,
    espera: ESPERA_API_MS,
  });

  const [paginas, setPaginas] = useState<Paginas | null>(null);
  const control = useRef<AbortController | null>(null);
  // Al cambiar de consulta (o salir de la pantalla) se cancela la página que se estaba pidiendo.
  useEffect(() => () => control.current?.abort(), [q]);

  const base = peticion.estado === 'ok' ? peticion.datos : null;
  const extra = base && paginas?.q === q ? paginas : null;
  const recibidos = (base?.recibidos ?? 0) + (extra?.recibidos ?? 0);
  const mas: MasResultados = {
    hay: !!base && !base.parecidos && !extra?.fin && recibidos < base.total,
    cargando: extra?.cargando ?? false,
    error: extra?.error ?? null,
    cargar: () => {
      if (!base || extra?.cargando) return;
      control.current?.abort();
      const c = new AbortController();
      control.current = c;
      const previas: Paginas = extra ?? {
        q, productos: [], recibidos: 0, fin: false, cargando: false, error: null,
      };
      setPaginas({ ...previas, cargando: true, error: null });
      api.buscar(q, c.signal, POR_PAGINA, recibidos).then(
        (pagina) => {
          if (c.signal.aborted) return;
          setPaginas({
            ...previas,
            productos: [...previas.productos, ...aCatalogo(pagina.items)],
            recibidos: previas.recibidos + pagina.items.length,
            fin: pagina.items.length === 0,
            cargando: false,
          });
        },
        (e: Error) => {
          if (!c.signal.aborted) setPaginas({ ...previas, cargando: false, error: e.message });
        },
      );
    },
  };

  if (peticion.estado !== 'ok') return { ...peticion, mas };

  // Sin repetidos: si los precios cambian entre página y página, un producto puede salir dos veces.
  const vistos = new Set<string>();
  const todos = [...peticion.datos.productos, ...(extra?.productos ?? [])].filter(
    (p) => !vistos.has(p.id) && vistos.add(p.id),
  );
  const visibles = todos.filter((p) => !esCadenaConocida(p.cadena) || cadenas.includes(p.cadena));
  return {
    ...peticion,
    datos: { ...peticion.datos, productos: ordenar(visibles, orden) },
    mas,
  };
}

/** Precio en cada cadena que se conoce de un resultado (la tabla de W2 tiene una columna por cadena). */
export function preciosPorCadenaDe(p: ProductoCatalogo): Record<string, number> {
  // Cada producto de la API es de una sola cadena (aún no se agrupa el mismo entre cadenas).
  return { [p.cadena]: p.precio };
}

/** «23 productos», «50 de 120 productos» o «Sin coincidencias exactas: 8 productos parecidos». */
export function textoRecuento(visibles: number, total: number, parecidos: boolean) {
  if (parecidos) {
    return `Sin coincidencias exactas: ${plural(visibles, 'producto parecido', 'productos parecidos')}`;
  }
  return total > visibles ? `${visibles} de ${plural(total, 'producto')}` : plural(visibles, 'producto');
}
