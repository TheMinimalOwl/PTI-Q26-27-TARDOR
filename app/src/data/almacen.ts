import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

export type Almacen<T> = {
  get: () => T;
  set: (nuevo: T | ((actual: T) => T)) => void;
  use: () => T;
  /** Se resuelve cuando ya se ha leído el valor guardado (en el móvil, de AsyncStorage). */
  cargado: Promise<void>;
};

const web = Platform.OS === 'web';
const hayDom = web && typeof window !== 'undefined';

function leer<T>(clave: string, inicial: T): T {
  if (!hayDom) return inicial;
  try {
    const guardado = window.localStorage.getItem(clave);
    return guardado == null ? inicial : (JSON.parse(guardado) as T);
  } catch {
    return inicial;
  }
}

function guardar(clave: string, valor: unknown) {
  const texto = JSON.stringify(valor);
  if (hayDom) {
    try {
      window.localStorage.setItem(clave, texto);
    } catch {
      // Modo privado o cuota llena: se sigue sin guardar.
    }
  } else if (!web) {
    AsyncStorage.setItem(clave, texto).catch(() => {
      // Sin espacio: se sigue sin guardar.
    });
  }
}

/**
 * Estado global pequeño (tema, filtros, lista, vista, zona, idioma) con useSyncExternalStore.
 * Con `clave` se guarda: en la web en localStorage (lectura síncrona al crear el almacén) y en el
 * móvil en AsyncStorage, que es asíncrono: el almacén empieza con `inicial` y, en cuanto llega el
 * valor guardado, lo pone y avisa. Si el usuario ya ha cambiado algo antes, gana su cambio.
 * En el render del servidor y en la hidratación se usa `inicial` para no desajustar el HTML.
 */
export function crearAlmacen<T>(inicial: T, clave?: string): Almacen<T> {
  let valor = clave ? leer(clave, inicial) : inicial;
  let cambiado = false;
  const oyentes = new Set<() => void>();
  const avisar = () => oyentes.forEach((o) => o());

  const suscribir = (oyente: () => void) => {
    oyentes.add(oyente);
    return () => {
      oyentes.delete(oyente);
    };
  };
  const get = () => valor;

  const set: Almacen<T>['set'] = (nuevo) => {
    cambiado = true;
    valor = typeof nuevo === 'function' ? (nuevo as (actual: T) => T)(valor) : nuevo;
    if (clave) guardar(clave, valor);
    avisar();
  };

  const cargado =
    clave && !web
      ? AsyncStorage.getItem(clave)
          .then((guardado) => {
            if (guardado == null || cambiado) return;
            valor = JSON.parse(guardado) as T;
            avisar();
          })
          .catch(() => {
            // Valor ilegible o almacenamiento no disponible: se sigue con `inicial`.
          })
      : Promise.resolve();

  return {
    get,
    set,
    use: () => useSyncExternalStore(suscribir, get, () => inicial),
    cargado,
  };
}
