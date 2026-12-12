import { precioPorUnidad } from '@/api/adaptadores';
import { esIdApi, type ApiPrecio } from '@/api/cliente';
import { serieDesdeHistorial, tendenciaDesdeSerie, useProductoApi, type ProductoApi } from '@/api/producto';
import type { EstadoPeticion } from '@/api/use-peticion';
import { Cadenas } from '@/constants/theme';
import { type ProductoLista } from '@/data/datos-ejemplo';
import { useLista } from '@/data/estado-lista';
import { formatoPrecio, formatoPrecioUnidad } from '@/utils/formato';
import { fechaCorta } from '@/utils/meses';

/** Precio en una cadena para la tabla «Precio por cadena». */
export type FilaFicha = {
  cadena: string;
  precio?: number;
  precioUnidad?: string;
  oferta?: string;
  /** Producto que se compraría en esa cadena. */
  detalle?: string;
  /** Id de la API del producto de esa cadena, para abrir su ficha. */
  idProducto?: string;
};

export type FichaProducto = {
  id: string;
  nombre: string;
  nombreCompleto: string;
  /** Categoría. */
  detalle: string;
  formato: string;
  /** URL de la foto (API). */
  foto?: string;
  categoria?: string;
  /** `nota`: «Más barato» o, si hay empate, por qué gana esa cadena. */
  mejor: { cadena: string; precio: number; nota: string } | null;
  tendencia: string | null;
  /** Una fila por cadena: primero las 5 en su orden fijo y después las que la app no conoce. */
  filas: FilaFicha[];
  /** Título de la columna `detalle` en la tabla web. */
  columnaDetalle: string;
  /** Nota bajo la tabla (p. ej. si la comparación entre cadenas no está). */
  nota?: string;
  /** Historial de precios, del más antiguo al más reciente. */
  puntos: ApiPrecio[];
  subtituloEvolucion: string;
  avisoBajoDe?: number;
  /** Lo que se guarda en la lista al pulsar «Añadir a la lista». */
  paraLista: Omit<ProductoLista, 'cantidad'>;
  compartir: string;
};

const ordenFijo = (cadena: string) => {
  const i = Cadenas.findIndex((c) => c.id === cadena);
  return i === -1 ? Cadenas.length : i;
};

function fichaDeApi(
  { producto, historial, otrasCadenas }: ProductoApi,
  lista: ProductoLista[],
): FichaProducto {
  const total = producto.price?.total ?? null;
  const propia: FilaFicha & { valorUnidad?: number } = {
    cadena: producto.chain.slug,
    precio: total ?? undefined,
    precioUnidad: precioPorUnidad(producto) || undefined,
    valorUnidad: producto.price?.unit_price ?? undefined,
    detalle: producto.price ? `Precio del ${fechaCorta(producto.price.observed_on)}` : undefined,
  };
  // De las otras cadenas, el equivalente que elige el asistente (`/equiv`).
  const otras = otrasCadenas
    .filter((e) => e.cadena !== producto.chain.slug && e.precio !== null)
    .map((e) => ({
      cadena: e.cadena,
      precio: e.precio ?? undefined,
      precioUnidad: formatoPrecioUnidad(e.precioUnidad, e.unidad) || undefined,
      valorUnidad: e.unidad === producto.unit ? (e.precioUnidad ?? undefined) : undefined,
      detalle: e.nombre,
      idProducto: e.id,
    }));
  const filas = [propia, ...otras].sort((a, b) => ordenFijo(a.cadena) - ordenFijo(b.cadena));
  // «Más barato» compara el precio de una unidad (todas son de la misma unidad). Si varias
  // empatan, gana la cadena donde ya compras más productos de tu lista: así hay menos viajes.
  // No cuenta este producto ni sus equivalentes de otras cadenas: son lo que se está eligiendo.
  const esteProducto = new Set([String(producto.id), ...otras.map((o) => o.idProducto)]);
  const enLista = (cadena: string) =>
    lista.filter((p) => p.cadena === cadena && !esteProducto.has(p.id)).length;
  const conPrecio = [propia, ...otras].filter((f) => f.precio !== undefined);
  const minimo = Math.min(...conPrecio.map((f) => f.valorUnidad ?? Infinity));
  const empatadas = conPrecio.filter((f) => (f.valorUnidad ?? Infinity) - minimo < 0.005);
  const mejor =
    [...empatadas].sort(
      (a, b) =>
        enLista(b.cadena) - enLista(a.cadena) ||
        Number(b === propia) - Number(a === propia) ||
        ordenFijo(a.cadena) - ordenFijo(b.cadena),
    )[0] ?? null;
  const notaMejor = !mejor
    ? ''
    : empatadas.length < 2
      ? 'Más barato'
      : enLista(mejor.cadena) > 0
        ? `Mismo precio · ya compras ${enLista(mejor.cadena)} aquí`
        : `Mismo precio en ${empatadas.length} cadenas`;
  const serie = serieDesdeHistorial(historial.points);
  const formato = [producto.size, producto.size_format].filter(Boolean).join(' ').trim();

  return {
    id: String(producto.id),
    nombre: producto.name,
    nombreCompleto: producto.name,
    detalle: producto.category,
    formato,
    foto: producto.image ?? undefined,
    categoria: producto.category || undefined,
    mejor:
      mejor?.precio !== undefined
        ? { cadena: mejor.cadena, precio: mejor.precio, nota: notaMejor }
        : null,
    // El historial es el de este producto: solo vale si el más barato es él mismo.
    tendencia:
      total != null && mejor === propia ? tendenciaDesdeSerie(serie, total) : null,
    filas: filas.map(({ valorUnidad: _v, ...f }) => f),
    columnaDetalle: 'Producto',
    nota:
      otras.length === 0
        ? 'Aún no comparamos este producto en las otras cadenas.'
        : 'En las otras cadenas, el producto equivalente que elige el asistente.',
    puntos: historial.points,
    subtituloEvolucion: `Precio en ${producto.chain.name}`,
    paraLista: {
      id: String(producto.id),
      nombre: producto.name,
      formato,
      foto: producto.image ?? '',
      precio: total ?? 0,
      cadena: producto.chain.slug,
    },
    compartir:
      total != null
        ? `${producto.name}: ${formatoPrecio(total)} en ${producto.chain.name}`
        : producto.name,
  };
}

/**
 * Ficha de producto (C1/W3) y su historial (C2), de la API. Los ids no numéricos (los de los
 * antiguos datos de prueba, o una URL mal escrita) no existen: `datos` es null.
 */
export function useFicha(
  id: string,
  { comparar = true } = {},
): EstadoPeticion<FichaProducto | null> {
  const desdeApi = esIdApi(id);
  const peticion = useProductoApi(id, { comparar, activa: desdeApi });
  const lista = useLista();
  if (!desdeApi) return { estado: 'ok', datos: null, reintentar: peticion.reintentar };
  return peticion.estado === 'ok' ? { ...peticion, datos: fichaDeApi(peticion.datos, lista) } : peticion;
}

/** Ids de las cadenas de la ficha, en orden de precio (la tabla de W3 va de más barato a más caro). */
export const filasPorPrecio = (filas: FilaFicha[]) =>
  [...filas].sort(
    (a, b) =>
      (a.precio ?? Infinity) - (b.precio ?? Infinity) || ordenFijo(a.cadena) - ordenFijo(b.cadena),
  );
