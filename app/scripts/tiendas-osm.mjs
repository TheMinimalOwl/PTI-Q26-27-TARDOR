#!/usr/bin/env node
/**
 * Genera src/data/tiendas.json y src/data/zonas.json desde OpenStreetMap (Overpass).
 *
 * Se ejecuta a mano, en el ordenador del desarrollador, cuando haga falta refrescar las tiendas:
 *   node scripts/tiendas-osm.mjs
 * La app no llama nunca a OpenStreetMap: lleva estos dos archivos dentro y calcula las distancias
 * en el móvil, así que la ubicación del usuario no sale del dispositivo.
 *
 * - tiendas.json: supermercados de las 5 cadenas en toda España → [cadena, lat, lon, dirección].
 * - zonas.json: para elegir la zona a mano → barrios de Barcelona, municipios y códigos postales
 *   (el centro de las tiendas de cada uno) → [nombre, detalle, lat, lon].
 *
 * Datos © colaboradores de OpenStreetMap, licencia ODbL: la app lo cita en Mi zona y en el mapa.
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const SERVIDORES = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const DESTINO = new URL('../src/data/', import.meta.url);

/** Marca de OSM (en minúsculas y sin tildes) → id de cadena de la app. Charter (franquicia de Consum) queda fuera: tiene otros precios. */
const CADENAS = [
  ['mercadona', /^mercadona$/],
  ['consum', /^consum$/],
  ['caprabo', /^caprabo$/],
  ['condis', /^condis( express| supermercat)?$/],
  ['bonarea', /^bon ?area$/],
];

const consultaTiendas = `
[out:json][timeout:180];
area["ISO3166-1"="ES"][admin_level=2]->.es;
nwr(area.es)["shop"~"^(supermarket|convenience)$"]["brand"~"mercadona|consum|caprabo|condis|bon ?[aà]rea",i];
out center tags;`;

const consultaBarrios = `
[out:json][timeout:120];
area["name"="Barcelona"][admin_level=8]->.bcn;
(
  relation(area.bcn)["boundary"="administrative"]["admin_level"="10"];
  node(area.bcn)["place"~"^(neighbourhood|quarter|suburb)$"];
);
out center tags;`;

const sinTildes = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();

/** Prueba los servidores en orden (el principal a veces está saturado y responde 502/504). */
async function overpass(consulta) {
  let ultimo;
  for (const servidor of SERVIDORES) {
    try {
      const respuesta = await fetch(servidor, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'superahorro-scripts',
        },
        body: `data=${encodeURIComponent(consulta)}`,
      });
      if (respuesta.ok) return (await respuesta.json()).elements;
      ultimo = new Error(`${servidor} respondió ${respuesta.status}`);
    } catch (e) {
      ultimo = e;
    }
    console.warn(String(ultimo?.message ?? ultimo), '→ siguiente servidor');
  }
  throw ultimo;
}

const posicion = (e) => (e.lat != null ? [e.lat, e.lon] : e.center ? [e.center.lat, e.center.lon] : null);
const redondear = (n) => Math.round(n * 1e5) / 1e5;

function cadenaDe(tags) {
  const marca = sinTildes(tags.brand ?? '');
  return CADENAS.find(([, re]) => re.test(marca))?.[0] ?? null;
}

function direccionDe(t) {
  // Un número sin calle no sirve de dirección.
  const calle = t['addr:street'] ? [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', ') : '';
  return calle || t['addr:full'] || '';
}

const elementos = await overpass(consultaTiendas);
const tiendas = [];
const municipios = new Map();
const postales = new Map();
const acumular = (mapa, clave, datos, lat, lon) => {
  const z = mapa.get(clave) ?? { ...datos, lat: 0, lon: 0, n: 0 };
  z.lat += lat;
  z.lon += lon;
  z.n += 1;
  mapa.set(clave, z);
};

for (const e of elementos) {
  const cadena = cadenaDe(e.tags ?? {});
  const p = posicion(e);
  if (!cadena || !p) continue;
  const [lat, lon] = p;
  const t = e.tags;
  const ciudad = t['addr:city'] ?? '';
  tiendas.push([cadena, redondear(lat), redondear(lon), direccionDe(t), ciudad]);
  if (ciudad) acumular(municipios, sinTildes(ciudad), { nombre: ciudad, detalle: '' }, lat, lon);
  if (/^\d{5}$/.test(t['addr:postcode'] ?? '')) {
    acumular(postales, t['addr:postcode'], { nombre: t['addr:postcode'], detalle: ciudad }, lat, lon);
  }
}
tiendas.sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);

const barrios = (await overpass(consultaBarrios)).flatMap((e) => {
  const p = posicion(e);
  return p && e.tags?.name ? [[e.tags.name, 'Barcelona', redondear(p[0]), redondear(p[1])]] : [];
});
const unicos = new Map(barrios.map((b) => [sinTildes(b[0]), b]));

const media = (z) => [z.nombre, z.detalle, redondear(z.lat / z.n), redondear(z.lon / z.n)];
const zonas = [...unicos.values(), ...[...municipios.values()].map(media), ...[...postales.values()].map(media)];

await writeFile(new URL('tiendas.json', DESTINO), JSON.stringify(tiendas));
await writeFile(new URL('zonas.json', DESTINO), JSON.stringify(zonas));

const porCadena = Object.fromEntries(CADENAS.map(([id]) => [id, tiendas.filter((t) => t[0] === id).length]));
console.log(`${tiendas.length} tiendas`, porCadena);
console.log(`${zonas.length} zonas en ${fileURLToPath(DESTINO)}`);
