import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { crearAlmacen } from '@/data/almacen';
import type { Coordenadas } from '@/data/datos-ejemplo';
import { zonaMasCercana, type Radio, type Zona } from '@/data/tiendas';

/**
 * Mi zona: desde dónde se buscan las tiendas más cercanas. `gps`: la ubicación del móvil (o del
 * navegador); `manual`: una zona elegida en la lista. Se guarda solo en el dispositivo.
 */
export type EstadoZona = { modo: 'gps' | 'manual'; zona: Zona | null; radio: Radio };

const almacen = crearAlmacen<EstadoZona>({ modo: 'gps', zona: null, radio: 2 }, 'sa.zona');

export const useZona = almacen.use;

export const setRadio = (radio: Radio) => almacen.set((e) => ({ ...e, radio }));

export const elegirZona = (zona: Zona) => almacen.set((e) => ({ ...e, modo: 'manual', zona }));

/** Unos 100 m: de sobra para buscar tiendas y no guarda la posición exacta. */
const redondear = (c: Coordenadas): Coordenadas => ({
  latitude: Math.round(c.latitude * 1000) / 1000,
  longitude: Math.round(c.longitude * 1000) / 1000,
});

let localizando: Promise<void> | null = null;

/** Lee la posición (con el permiso ya concedido) y la guarda como zona. */
function localizar() {
  localizando ??= (async () => {
    try {
      const ultima = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 });
      const posicion =
        ultima ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      const coordenadas = redondear(posicion.coords);
      const cercana = zonaMasCercana(coordenadas);
      almacen.set((e) =>
        e.modo !== 'gps'
          ? e
          : {
              ...e,
              zona: {
                // Sin zona conocida cerca (no debería pasar en España): las coordenadas.
                nombre: cercana?.nombre ?? `${coordenadas.latitude}, ${coordenadas.longitude}`,
                detalle: cercana?.detalle ?? '',
                coordenadas,
              },
            },
      );
    } catch {
      // Sin GPS o sin señal: se queda la última zona conocida.
    } finally {
      localizando = null;
    }
  })();
  return localizando;
}

export type Permiso = 'comprobando' | 'concedido' | 'pendiente' | 'denegado';

/**
 * Estado del permiso de ubicación y la zona al día. No pide permiso por sí solo: si ya estaba
 * concedido, actualiza la zona con el GPS; si no, la pantalla ofrece pedirlo (Mi zona, Ruta).
 */
export function useUbicacion() {
  const estado = useZona();
  const [permiso, setPermiso] = useState<Permiso>('comprobando');
  const gps = estado.modo === 'gps';

  useEffect(() => {
    let vivo = true;
    Location.getForegroundPermissionsAsync().then(
      (p) => {
        if (!vivo) return;
        setPermiso(p.granted ? 'concedido' : p.canAskAgain ? 'pendiente' : 'denegado');
        if (p.granted && gps) localizar();
      },
      () => vivo && setPermiso('pendiente'),
    );
    return () => {
      vivo = false;
    };
  }, [gps]);

  /** Activa el GPS: pide el permiso (o abre los ajustes si ya se denegó) y localiza. */
  const usarGps = async () => {
    almacen.set((e) => ({ ...e, modo: 'gps' }));
    if (permiso === 'denegado') {
      Linking.openSettings();
      return;
    }
    const p = await Location.requestForegroundPermissionsAsync().catch(() => null);
    if (!p) return;
    setPermiso(p.granted ? 'concedido' : p.canAskAgain ? 'pendiente' : 'denegado');
    if (p.granted) await localizar();
  };

  /** Deja de usar el GPS: la zona actual se queda como zona elegida a mano. */
  const usarManual = () => almacen.set((e) => ({ ...e, modo: 'manual' }));

  return { ...estado, permiso, usarGps, usarManual };
}

/** Coordenadas desde las que buscar tiendas: las de la zona, si hay. */
export const useOrigen = () => useZona().zona?.coordenadas ?? null;
