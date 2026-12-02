import { Cadenas, type CadenaId, type SlugCadena } from '@/constants/theme';

/**
 * Textos de las pantallas (de los frames de Figma, 02 · Movil) y el usuario inventado de Cuenta,
 * que se usa para probar. Los productos, precios y tiendas salen siempre de la API: aquí ya no
 * hay datos de ejemplo (se quitaron el 01/12/2026 junto con el modo «datos de prueba»).
 */

// A · Acceso


export const cuenta = {
  nombre: 'Lucía Moreno',
  correo: 'lucia.moreno@correo.es',
  tiendasFavoritas: 3,
  /** Segunda línea de «Tiendas favoritas» en la versión Material 3 (Android). */
  m3: {
    tiendasFavoritas: ['bonarea', 'consum', 'mercadona'] as CadenaId[],
  },
};

// B · Inicio y búsqueda


export type ProductoCatalogo = {
  id: string;
  nombre: string;
  /** Texto del hueco de foto: formato del producto. */
  formato: string;
  /** URL de la foto (API); sin ella, el hueco con el formato. */
  foto?: string;
  /** Cadena con el precio por unidad más bajo. */
  cadena: SlugCadena;
  precio: number;
  precioUnidad: string;
  /** En cuántas de las 5 cadenas está. */
  cadenasCon: number;
  /** Bajada de esta semana, si la hay. */
  bajada?: number;
};


/**
 * B3 · Hoja de filtros. Los órdenes son ids; el texto de cada uno está en `t.filtros.ordenes`.
 * `unidad` (precio por litro o kilo) es el orden de la API.
 */
const ordenes = ['unidad', 'precio', 'bajada'] as const;
export type Orden = (typeof ordenes)[number];
export const filtros = {
  ordenes,
  ordenInicial: 'unidad' as Orden,
  cadenasIniciales: Cadenas.map((c) => c.id),
};

// C · Producto

/** C3: cadena cuya web no responde en el ejemplo de error (`?error=condis`). */
export const errorPrecios = { cadena: 'condis' as CadenaId };

// E · Lista y comparación de cesta

export type ProductoLista = {
  id: string;
  nombre: string;
  formato: string;
  /** URL de la foto (API). `''` = se buscó y no tiene; sin definir = aún no se ha buscado. */
  foto?: string;
  /** Precio y cadena más baratos cuando se añadió. */
  precio: number;
  cadena: SlugCadena;
  cantidad: number;
};


// F · Ruta de la compra

export type Coordenadas = { latitude: number; longitude: number };

export const ruta = {
  /** Ids de los modos de viaje (texto en `t.ruta.modos`). En Figma solo está «A pie». */
  modos: ['pie', 'coche'] as const,
};


// G · Cuenta y avisos

export type AvisoProducto = {
  id: string;
  nombre: string;
  nombreM3: string;
  bajoDe: number;
  activo: boolean;
};

export const avisos = {
  /** Avisos de bajada que ha creado el usuario: aún no se guardan en ningún sitio. */
  productos: [] as AvisoProducto[],
  resumenLunes: false,
};

/** Temas (los textos de cada uno están en `t.apariencia`). */
export const apariencia = {
  opciones: ['auto', 'light', 'dark'] as const,
  // Figma muestra «Claro»; por defecto se sigue al sistema para no forzar el modo.
  inicial: 'auto' as 'auto' | 'light' | 'dark',
};
