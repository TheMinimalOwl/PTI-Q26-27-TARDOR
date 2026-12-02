import type { Coordenadas } from '@/data/datos-ejemplo';

const RADIO_TIERRA_M = 6_371_000;
const rad = (g: number) => (g * Math.PI) / 180;

/** Distancia en línea recta entre dos puntos, en metros (fórmula del semiverseno). */
export function distanciaM(a: Coordenadas, b: Coordenadas) {
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * RADIO_TIERRA_M * Math.asin(Math.sqrt(h));
}

/** «300 m» (de 50 en 50) o «1,4 km». */
export function formatoDistancia(metros: number) {
  if (metros < 1000) return `${Math.max(50, Math.round(metros / 50) * 50)} m`;
  return `${(Math.round(metros / 100) / 10).toLocaleString('es-ES')} km`;
}

/**
 * Orden de visita: desde `inicio`, siempre la parada más cercana a la anterior. No es la ruta
 * óptima, pero con 2-5 tiendas es casi siempre la misma y no necesita ningún servicio de rutas.
 */
export function ordenarPorCercania<T extends { coordenadas: Coordenadas | null }>(
  paradas: T[],
  inicio: Coordenadas | null,
): T[] {
  const sinUbicar = paradas.filter((p) => !p.coordenadas);
  const pendientes = paradas.filter((p) => p.coordenadas);
  const orden: T[] = [];
  let actual = inicio;
  while (pendientes.length > 0) {
    let i = 0;
    if (actual) {
      const desde = actual;
      const distancias = pendientes.map((p) => distanciaM(desde, p.coordenadas!));
      i = distancias.indexOf(Math.min(...distancias));
    }
    const [siguiente] = pendientes.splice(i, 1);
    orden.push(siguiente);
    actual = siguiente.coordenadas;
  }
  return [...orden, ...sinUbicar];
}
