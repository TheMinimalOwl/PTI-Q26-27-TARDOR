import { resumenDesdeOptimizada, resumir, type CestaCadena, type ResumenCesta } from '@/api/adaptadores';
import { api, type ApiArticuloLista } from '@/api/cliente';
import { usePeticion, type EstadoPeticion } from '@/api/use-peticion';
import { Cadenas } from '@/constants/theme';
import { type ProductoLista } from '@/data/datos-ejemplo';
import { cantidadDe, consultaDe, useLista } from '@/data/estado-lista';
import type { Textos } from '@/i18n/es';
import { formatoPrecio, nombreCadena } from '@/utils/formato';

/** Lista vacía: ninguna cadena tiene nada y no hay nada que repartir. */
function resumenVacio(): ResumenCesta {
  const cestas: CestaCadena[] = Cadenas.map(({ id: cadena }) => ({
    cadena,
    total: 0,
    tiene: 0,
    falta: [],
    precios: {},
    productos: {},
    formatos: {},
  }));
  return resumir(cestas, 0);
}

/**
 * Cuánto cuesta la lista en cada cadena y repartida. Con la API, `/shopping-list/optimize` con
 * una consulta por producto (ver consultaDe).
 */
export function useCesta(): EstadoPeticion<ResumenCesta> & { lista: ProductoLista[] } {
  const lista = useLista();

  // Con el formato se pide la cantidad (`amount`): todas las cadenas se comparan por los mismos
  // litros o kilos y no entran productos de otra unidad. Dos productos con la misma consulta y
  // unidad se piden juntos sumando cantidades.
  const articulos = new Map<string, ApiArticuloLista & { id: string }>();
  for (const p of lista) {
    const q = consultaDe(p.nombre) || p.nombre.toLowerCase();
    const medida = cantidadDe(p.formato);
    const previo = articulos.get(q);
    articulos.set(
      q,
      medida
        ? { q, id: previo?.id ?? p.id, unit: medida.unidad, amount: (previo?.amount ?? 0) + medida.cantidad * p.cantidad }
        : { q, id: previo?.id ?? p.id, quantity: (previo?.quantity ?? 0) + p.cantidad },
    );
  }
  const items = [...articulos.values()];

  const peticion = usePeticion(
    async (signal) => {
      const r = await api.optimizarLista(
        items.map(({ id: _id, ...articulo }) => articulo),
        signal,
      );
      return resumenDesdeOptimizada(
        r,
        Object.fromEntries(items.map((i) => [i.q, i.id])),
        items.length,
      );
    },
    [items],
    { activa: items.length > 0 },
  );

  if (items.length === 0) {
    return { estado: 'ok', datos: resumenVacio(), reintentar: () => {}, lista };
  }
  return { ...peticion, lista };
}

/** «falta 1», «faltan 3». */
export const textoFalta = (t: Textos, n: number) => t.comparar.falta(n);

/** «Repartida en 4 tiendas: 18,90 €, 0,48 € menos que en Bonarea». */
export function textoRepartida(t: Textos, { repartida, completas }: ResumenCesta) {
  const base = t.comparar.repartidaEn(repartida.tiendas.length, formatoPrecio(repartida.total));
  const mejor = completas[0];
  return repartida.ahorro && repartida.ahorro > 0 && mejor
    ? t.comparar.repartidaAhorro(base, formatoPrecio(repartida.ahorro), nombreCadena(mejor.cadena))
    : base;
}
