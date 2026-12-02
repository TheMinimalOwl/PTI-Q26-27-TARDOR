import type { CadenaId } from '@/constants/theme';
import { Cadenas } from '@/constants/theme';
import type { Coordenadas } from '@/data/datos-ejemplo';
import { distanciaM } from '@/utils/distancia';

import datosTiendas from './tiendas.json';
import datosZonas from './zonas.json';

/**
 * Supermercados de las 5 cadenas en toda España y zonas para elegir a mano, sacados de
 * OpenStreetMap con `scripts/tiendas-osm.mjs` (© colaboradores de OpenStreetMap, ODbL).
 * Van dentro de la app: las distancias se calculan en el móvil y la ubicación no sale de él.
 */

export type Tienda = {
  cadena: CadenaId;
  coordenadas: Coordenadas;
  /** «Carrer de Bailèn, 234»; vacía si OpenStreetMap no la tiene. */
  direccion: string;
  ciudad: string;
};

export type Zona = { nombre: string; detalle: string; coordenadas: Coordenadas };

/** Cita obligatoria de la licencia ODbL de OpenStreetMap. */
export const atribucionOsm = '© colaboradores de OpenStreetMap';

/** Opciones de «Hasta qué distancia», en km. */
export const radios = [1, 2, 5] as const;
export type Radio = (typeof radios)[number];

const tiendas: Tienda[] = (datosTiendas as [CadenaId, number, number, string, string][]).map(
  ([cadena, latitude, longitude, direccion, ciudad]) => ({
    cadena,
    coordenadas: { latitude, longitude },
    direccion,
    ciudad,
  }),
);

const zonas: Zona[] = (datosZonas as [string, string, number, number][]).map(
  ([nombre, detalle, latitude, longitude]) => ({
    nombre,
    detalle,
    coordenadas: { latitude, longitude },
  }),
);

export type TiendaCercana = Tienda & { distancia: number };

/**
 * La tienda más cercana de cada cadena a menos de `radioKm`, en el orden fijo de las cadenas.
 * Las cadenas sin tienda en ese radio no salen.
 */
export function tiendasCercanas(desde: Coordenadas, radioKm: number): TiendaCercana[] {
  const limite = radioKm * 1000;
  return Cadenas.flatMap(({ id }) => {
    let mejor: TiendaCercana | null = null;
    for (const t of tiendas) {
      if (t.cadena !== id) continue;
      // Descarte rápido antes de calcular la distancia: 0,1° de latitud son ~11 km.
      if (Math.abs(t.coordenadas.latitude - desde.latitude) > radioKm / 100) continue;
      const distancia = distanciaM(desde, t.coordenadas);
      if (distancia <= limite && (!mejor || distancia < mejor.distancia)) {
        mejor = { ...t, distancia };
      }
    }
    return mejor ? [mejor] : [];
  });
}

/** La zona conocida más cercana a un punto: «la Vila de Gràcia», «València»… */
export function zonaMasCercana(punto: Coordenadas): Zona | null {
  let mejor: Zona | null = null;
  let minimo = Infinity;
  for (const z of zonas) {
    const d = distanciaM(punto, z.coordenadas);
    if (d < minimo) {
      minimo = d;
      mejor = z;
    }
  }
  return mejor;
}

const normalizar = (texto: string) =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/^(el|la|les|els|l')\s*/, '')
    .trim();

/** Zonas cuyo nombre o código postal empieza (o contiene) lo escrito. Primero las que empiezan. */
export function buscarZonas(texto: string, maximo = 6): Zona[] {
  const q = normalizar(texto);
  if (q.length < 2) return [];
  const empiezan: Zona[] = [];
  const contienen: Zona[] = [];
  for (const z of zonas) {
    const nombre = normalizar(z.nombre);
    if (nombre.startsWith(q)) empiezan.push(z);
    else if (nombre.includes(q)) contienen.push(z);
  }
  return [...empiezan, ...contienen].slice(0, maximo);
}

/** Centro de Barcelona: los precios que leemos son los de las tiendas online de Barcelona. */
const BARCELONA: Coordenadas = { latitude: 41.3874, longitude: 2.1686 };
const RADIO_PRECIOS_KM = 40;

/** Fuera del área de Barcelona los precios de la app pueden no coincidir con los de la tienda. */
export const fueraDeBarcelona = (punto: Coordenadas) =>
  distanciaM(punto, BARCELONA) > RADIO_PRECIOS_KM * 1000;
