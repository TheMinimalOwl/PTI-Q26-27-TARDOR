import type { ResumenCesta } from '@/api/adaptadores';
import { type Coordenadas, type ProductoLista } from '@/data/datos-ejemplo';
import { consultaDe } from '@/data/estado-lista';
import { enumerar } from '@/utils/formato';

export type Parada = {
  cadena: string;
  direccion: string;
  /** «leche», «pollo y huevos». */
  productos: string;
  total: number;
  unidades: number;
  /** null: tienda sin ubicar (no sale en el mapa). Hoy siempre: la API aún no tiene tiendas. */
  coordenadas: Coordenadas | null;
};

/**
 * Paradas de la compra repartida, ordenadas de norte a sur (un recorrido sencillo sin cálculo
 * de rutas). La API aún no tiene la ubicación de las tiendas (las de ejemplo de Gràcia se
 * quitaron con los datos de prueba): de momento ninguna parada tiene dirección ni coordenadas.
 */
export function paradasDe(resumen: ResumenCesta, lista: ProductoLista[]): Parada[] {
  const nombre = (id: string) => {
    const p = lista.find((x) => x.id === id);
    return p ? consultaDe(p.nombre).split(' ')[0] || p.nombre : id;
  };
  return resumen.repartida.tiendas
    .map((t) => {
      const ids = Object.keys(t.precios);
      return {
        cadena: t.cadena,
        direccion: '',
        productos: enumerar(ids.map(nombre)),
        total: t.total,
        unidades: ids.reduce((s, id) => s + (lista.find((p) => p.id === id)?.cantidad ?? 1), 0),
        coordenadas: null as Coordenadas | null,
      };
    })
    .sort((a, b) => (b.coordenadas?.latitude ?? -90) - (a.coordenadas?.latitude ?? -90));
}
