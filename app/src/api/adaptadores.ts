import type { ApiLinea, ApiListaOptimizada, ApiProductoResumen } from '@/api/cliente';
import type { ProductoCatalogo } from '@/data/datos-ejemplo';
import { formatoPrecioUnidad } from '@/utils/formato';

/** «3,45 €/l» del último precio de un producto de la API. */
export const precioPorUnidad = (p: Pick<ApiProductoResumen, 'price' | 'unit'>) =>
  formatoPrecioUnidad(p.price?.unit_price, p.unit);

/**
 * Resumen de la API → fila de catálogo. Cada producto de la API es de una sola cadena (aún no
 * agrupa el mismo producto entre cadenas), por eso `cadenasCon` es 1. Sin precio no se muestra.
 */
export function aProductoCatalogo(p: ApiProductoResumen): ProductoCatalogo | null {
  if (p.price?.total == null) return null;
  return {
    id: String(p.id),
    nombre: p.name,
    formato: '',
    foto: p.image ?? undefined,
    cadena: p.chain.slug,
    precio: p.price.total,
    precioUnidad: precioPorUnidad(p),
    cadenasCon: 1,
  };
}

/** La lista entera en una cadena. Las claves de `precios` y `productos` son ids de la lista. */
export type CestaCadena = {
  cadena: string;
  total: number;
  tiene: number;
  /** Ids de los productos de la lista que esta cadena no tiene. */
  falta: string[];
  /** Subtotal de cada producto de la lista en esta cadena (precio × unidades). */
  precios: Record<string, number>;
  /** Nombre del producto que se compraría, si es distinto del de la lista (modo API). */
  productos: Record<string, string>;
};

export type ResumenCesta = {
  productos: number;
  /** Cadenas con toda la lista, de la más barata a la más cara. */
  completas: (CestaCadena & { diferencia: number })[];
  /** Cadenas a las que les falta algo, con más productos primero. */
  incompletas: CestaCadena[];
  /**
   * Cada producto donde sale más barato, agrupado por tienda. `donde`: id del producto → cadena
   * elegida (en un empate, la que tiene más productos de la lista; ver repartirConMenosViajes).
   */
  repartida: {
    total: number;
    ahorro: number | null;
    tiendas: CestaCadena[];
    donde: Record<string, string>;
  };
};

/** Diferencia por debajo de la cual dos precios se consideran iguales (medio céntimo). */
const EMPATE = 0.005;

/**
 * Para cada producto de la lista, la cadena donde comprarlo: la más barata. Si varias empatan,
 * gana la que tiene más productos de la lista, después la que puede llevarse más productos al
 * precio mínimo y después la de cesta más barata. Así el reparto pide menos viajes.
 */
export function repartirConMenosViajes(cestas: CestaCadena[]): Record<string, string> {
  const ids = [...new Set(cestas.flatMap((c) => Object.keys(c.precios)))];
  const candidatas = ids.map((id) => {
    const con = cestas.filter((c) => c.precios[id] !== undefined);
    const minimo = Math.min(...con.map((c) => c.precios[id]));
    return [id, con.filter((c) => c.precios[id] - minimo < EMPATE)] as const;
  });
  const veces = new Map<string, number>();
  for (const [, cs] of candidatas) {
    for (const c of cs) veces.set(c.cadena, (veces.get(c.cadena) ?? 0) + 1);
  }
  return Object.fromEntries(
    candidatas.map(([id, cs]) => [
      id,
      [...cs].sort(
        (a, b) =>
          b.tiene - a.tiene ||
          (veces.get(b.cadena) ?? 0) - (veces.get(a.cadena) ?? 0) ||
          a.total - b.total,
      )[0].cadena,
    ]),
  );
}

/** Las cestas de cada tienda del reparto, a partir de `donde`. */
function tiendasDelReparto(cestas: CestaCadena[], donde: Record<string, string>): CestaCadena[] {
  return cestas
    .map((c) => {
      const ids = Object.keys(donde).filter((id) => donde[id] === c.cadena);
      return {
        cadena: c.cadena,
        total: ids.reduce((s, id) => s + c.precios[id], 0),
        tiene: ids.length,
        falta: [],
        precios: Object.fromEntries(ids.map((id) => [id, c.precios[id]])),
        productos: Object.fromEntries(
          ids.filter((id) => c.productos[id]).map((id) => [id, c.productos[id]]),
        ),
      };
    })
    .filter((t) => t.tiene > 0);
}

/** Ordena y calcula diferencias y ahorro a partir de las cestas por cadena y la repartida. */
export function resumir(cestas: CestaCadena[], productos: number): ResumenCesta {
  const completas = cestas.filter((c) => c.falta.length === 0).sort((a, b) => a.total - b.total);
  const incompletas = cestas
    .filter((c) => c.falta.length > 0 && c.tiene > 0)
    .sort((a, b) => b.tiene - a.tiene || a.total - b.total);
  const mejor = completas[0]?.total;
  const donde = repartirConMenosViajes(cestas);
  const tiendas = tiendasDelReparto(cestas, donde);
  const total = tiendas.reduce((s, t) => s + t.total, 0);
  return {
    productos,
    completas: completas.map((c) => ({ ...c, diferencia: c.total - completas[0].total })),
    incompletas,
    repartida: {
      total,
      ahorro: mejor !== undefined ? Math.round((mejor - total) * 100) / 100 : null,
      tiendas,
      donde,
    },
  };
}

/**
 * `/shopping-list/optimize` → ResumenCesta. `idPorConsulta` traduce cada `q` enviado al id del
 * producto de la lista.
 */
export function resumenDesdeOptimizada(
  r: ApiListaOptimizada,
  idPorConsulta: Record<string, string>,
  productos: number,
): ResumenCesta {
  const id = (q: string) => idPorConsulta[q] ?? q;
  const aCesta = (cadena: string, total: number, lineas: ApiLinea[], falta: string[]) => ({
    cadena,
    total,
    tiene: lineas.length,
    falta: falta.map(id),
    precios: Object.fromEntries(lineas.map((l) => [id(l.q), l.subtotal])),
    productos: Object.fromEntries(lineas.map((l) => [id(l.q), l.product.name])),
  });

  // El reparto no usa `combined` de la API: en los empates elige sin mirar los viajes. Se
  // calcula aquí con las mismas cestas (ver repartirConMenosViajes).
  const cestas = r.baskets.map((b) => aCesta(b.chain.slug, b.total, b.lines, b.missing));
  return resumir(cestas, productos);
}
