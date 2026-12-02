import { Cadenas, type CadenaId } from '@/constants/theme';

/**
 * 3,97 -> «3,97 €». Sin Intl: Hermes en Android no siempre trae es-ES. Igual en los tres idiomas
 * (es como se escriben los precios en las tiendas, y así no depende del idioma).
 */
export function formatoPrecio(valor: number): string {
  return `${valor.toFixed(2).replace('.', ',')} €`;
}

/** «3,45 €/l»; vacío si falta el precio o la unidad. */
export function formatoPrecioUnidad(valor: number | null | undefined, unidad: string | null) {
  return valor != null && unidad ? `${formatoPrecio(valor)}/${unidad}` : '';
}

/** Nombre visible de una cadena. Una cadena que la app aún no conoce sale con su slug en mayúscula. */
export function nombreCadena(id: string) {
  return Cadenas.find((c) => c.id === id)?.nombre ?? id.charAt(0).toUpperCase() + id.slice(1);
}

export const esCadenaConocida = (id: string): id is CadenaId => Cadenas.some((c) => c.id === id);

export const totalCadenas = Cadenas.length;

/** ['a', 'b', 'c'] -> «a, b y c». `y` es la conjunción del idioma (`t.comun.y`). */
export function enumerar(textos: string[], y: string) {
  return textos.length > 1
    ? `${textos.slice(0, -1).join(', ')} ${y} ${textos[textos.length - 1]}`
    : (textos[0] ?? '');
}
