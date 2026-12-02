import { useMemo } from 'react';

import type { ResumenCesta } from '@/api/adaptadores';
import { type Coordenadas, type ProductoLista } from '@/data/datos-ejemplo';
import { consultaDe } from '@/data/estado-lista';
import { useOrigen } from '@/data/estado-zona';
import { tiendasCercanas, type TiendaCercana } from '@/data/tiendas';
import { ordenarPorCercania } from '@/utils/distancia';
import { enumerar } from '@/utils/formato';

/** Para la ruta se busca la tienda de cada cadena hasta esta distancia, aunque Mi zona diga menos. */
const MAXIMO_RUTA_KM = 25;

export type Parada = {
  cadena: string;
  /** Dirección de la tienda; vacía si no hay tienda cerca o OpenStreetMap no la tiene. */
  direccion: string;
  /** Metros desde Mi zona; null sin zona o sin tienda de esa cadena cerca. */
  distancia: number | null;
  /** «leche», «pollo y huevos». */
  productos: string;
  total: number;
  unidades: number;
  /** null: tienda sin ubicar (no sale en el mapa): sin zona o sin tienda de la cadena cerca. */
  coordenadas: Coordenadas | null;
};

/** La tienda más cercana de cada cadena (hasta 25 km) desde la zona; vacío sin zona. */
export function tiendasDeRuta(origen: Coordenadas | null): Map<string, TiendaCercana> {
  if (!origen) return new Map();
  return new Map(tiendasCercanas(origen, MAXIMO_RUTA_KM).map((t) => [t.cadena, t]));
}

/**
 * Paradas de la compra repartida: en cada cadena, su tienda más cercana a Mi zona, en el orden
 * de visita (desde la zona, siempre la más cercana a la anterior). Sin zona, sin coordenadas.
 */
export function paradasDe(
  resumen: ResumenCesta,
  lista: ProductoLista[],
  origen: Coordenadas | null,
  /** Conjunción del idioma para «pollo y huevos» (`t.comun.y`). */
  y: string,
): Parada[] {
  const cercanas = tiendasDeRuta(origen);
  const nombre = (id: string) => {
    const p = lista.find((x) => x.id === id);
    return p ? consultaDe(p.nombre).split(' ')[0] || p.nombre : id;
  };
  const paradas = resumen.repartida.tiendas.map((t) => {
    const ids = Object.keys(t.precios);
    const tienda = cercanas.get(t.cadena);
    return {
      cadena: t.cadena,
      direccion: tienda ? tienda.direccion || tienda.ciudad : '',
      distancia: tienda?.distancia ?? null,
      productos: enumerar(ids.map(nombre), y),
      total: t.total,
      unidades: ids.reduce((s, id) => s + (lista.find((p) => p.id === id)?.cantidad ?? 1), 0),
      coordenadas: tienda?.coordenadas ?? null,
    };
  });
  return ordenarPorCercania(paradas, origen);
}

/** Distancia desde Mi zona a la tienda más cercana de cada cadena (Comparar: «a 650 m»). */
export function useDistancias(): Map<string, number> {
  const origen = useOrigen();
  const lat = origen?.latitude;
  const lon = origen?.longitude;
  return useMemo(() => {
    const desde = lat != null && lon != null ? { latitude: lat, longitude: lon } : null;
    return new Map([...tiendasDeRuta(desde)].map(([cadena, t]) => [cadena, t.distancia]));
  }, [lat, lon]);
}
