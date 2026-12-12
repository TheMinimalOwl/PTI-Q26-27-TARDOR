import { Cadenas, type CadenaId, type SlugCadena } from '@/constants/theme';

/**
 * Textos de las pantallas (de los frames de Figma, 02 · Movil) y el usuario inventado de Cuenta,
 * que se usa para probar. Los productos, precios y tiendas salen siempre de la API: aquí ya no
 * hay datos de ejemplo (se quitaron el 01/12/2026 junto con el modo «datos de prueba»).
 */

// A · Acceso

export const app = {
  nombre: 'SuperAhorro',
  frase: 'Compara el precio de tu compra en las cinco cadenas de tu barrio.',
};

export const cuenta = {
  nombre: 'Lucía Moreno',
  correo: 'lucia.moreno@correo.es',
  zona: 'Gràcia',
  tiendasFavoritas: 3,
  pie: 'SuperAhorro 1.0 · precios de 5 cadenas de Barcelona, cada mañana',
  /** Textos de segunda línea de la versión Material 3 (Android). */
  m3: {
    zona: 'Gràcia, Barcelona',
    tiendasFavoritas: ['bonarea', 'consum', 'mercadona'] as CadenaId[],
    privacidad: 'Datos de uso y permisos de ubicación',
  },
};

// B · Inicio y búsqueda

export const inicio = {
  titulo: 'Hoy en Gràcia',
  /** W1 */
  tituloWeb: 'Precios de hoy en Gràcia, Barcelona',
  actualizado: 'Precios leídos cada mañana · Barcelona',
  preguntaSugerida: '¿dónde sale más barata mi lista?',
};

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

export const busqueda = {
  /** B5 */
  cargando: { texto: `Consultando precios de ${Cadenas.length} cadenas` },
};

/** B3 · Hoja de filtros */
export const filtros = {
  ordenes: ['Precio por litro o kilo', 'Precio', 'Bajada reciente'],
  ordenInicial: 'Precio por litro o kilo',
  cadenasIniciales: Cadenas.map((c) => c.id),
};

// C · Producto

/** C3: cadena cuya web no responde en el ejemplo de error. */
export const errorPrecios = {
  cadena: 'condis' as CadenaId,
  texto: 'Su web no responde. Mostramos el resto de cadenas.',
};

// D · Preguntar

export const preguntar = {
  sinConexion: {
    titulo: 'Sin conexión',
    texto: 'No podemos hablar con el asistente ahora mismo. Vuelve a intentarlo en un momento.',
  },
  vacio: {
    titulo: 'Pregunta por precios, tiendas o tu lista',
    texto: 'Por ejemplo, qué leche sin lactosa es más barata por litro cerca de casa.',
  },
};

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

export const nombreLista = 'Lista de la semana';

// F · Ruta de la compra

export type Coordenadas = { latitude: number; longitude: number };

export const ruta = {
  /** En Figma solo está «A pie»; la duración en coche no está diseñada. */
  modos: ['A pie', 'En coche'] as const,
  sinPermiso: {
    titulo: 'Usa tu ubicación para trazar la ruta',
    texto:
      'Solo se usa para calcular la ruta entre las tiendas de tu lista. No se guarda tu recorrido.',
    alternativa: 'O escribe desde dónde sales',
    placeholder: 'Código postal o barrio',
  },
};

/** E3 */
export const listaVacia = {
  titulo: 'Tu lista está vacía',
  texto: 'Añade productos desde Buscar o escanea su código de barras en la tienda.',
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
  notificaciones: {
    titulo: 'Las notificaciones están desactivadas',
    texto: 'Sin ellas los avisos solo se ven al abrir la app.',
    textoM3:
      'Sin ellas los avisos solo se ven al abrir la app. Actívalas en los ajustes de Android.',
  },
  /** Avisos de bajada que ha creado el usuario: aún no se guardan en ningún sitio. */
  productos: [] as AvisoProducto[],
  resumenLunes: false,
  resumenM3: { titulo: 'Resumen de bajadas', detalle: 'Los lunes a las 9:00' },
};

export const apariencia = {
  opciones: [
    { valor: 'auto', etiqueta: 'Automática (como el sistema)', corta: 'Automática' },
    { valor: 'light', etiqueta: 'Claro', corta: 'Claro' },
    { valor: 'dark', etiqueta: 'Oscuro', corta: 'Oscuro' },
  ] as const,
  // Figma muestra «Claro»; por defecto se sigue al sistema para no forzar el modo.
  inicial: 'auto' as 'auto' | 'light' | 'dark',
  nota: 'Automática sigue el modo claro u oscuro que tengas en el móvil.',
  m3: {
    automatica: { etiqueta: 'Automática', detalle: 'Sigue el tema oscuro de Android' },
    nota: 'Los colores de cada cadena y los precios mantienen el contraste en los dos temas.',
  },
};
