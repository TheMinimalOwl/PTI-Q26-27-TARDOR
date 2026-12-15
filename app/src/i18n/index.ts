import { getLocales } from 'expo-localization';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { crearAlmacen } from '@/data/almacen';
import { useHidratado } from '@/hooks/use-hidratado';
import { ca } from '@/i18n/ca';
import { en } from '@/i18n/en';
import { es, type Textos } from '@/i18n/es';

export type { Textos };

/**
 * Idiomas de la interfaz: castellano (base), català e inglés. Los textos son diccionarios
 * tipados (`es.ts` manda: a `ca.ts` y `en.ts` no les puede faltar ninguna clave) y `useT()`
 * devuelve el del idioma actual. Es un objeto distinto por idioma: React Compiler lo ve
 * cambiar y vuelve a calcular todo lo que lo usa.
 * Los nombres y categorías de los productos y las respuestas del asistente vienen de la API
 * en castellano y no se traducen.
 */
export type Idioma = 'es' | 'ca' | 'en';
export type PreferenciaIdioma = 'auto' | Idioma;

export const diccionarios: Record<Idioma, Textos> = { es, ca, en };

/** Nombre de cada idioma en su propia lengua (así se reconoce aunque no se entienda el resto). */
export const nombresIdioma: Record<Idioma, string> = {
  es: 'Castellano',
  ca: 'Català',
  en: 'English',
};

const preferencia = crearAlmacen<PreferenciaIdioma>('auto', 'sa.idioma');

export const usePreferenciaIdioma = preferencia.use;
export const setPreferenciaIdioma = preferencia.set;

/** El idioma del dispositivo (o del navegador) si es uno de los tres; si no, castellano. */
export function idiomaDelSistema(): Idioma {
  try {
    for (const l of getLocales()) {
      const codigo = l.languageCode?.toLowerCase();
      if (codigo === 'es' || codigo === 'ca' || codigo === 'en') return codigo;
      // Valenciano: mismo diccionario que el catalán.
      if (codigo === 'va') return 'ca';
    }
  } catch {
    // Sin información del sistema.
  }
  return 'es';
}

/**
 * Idioma en uso. En la web, el render del servidor y la hidratación van en castellano (el HTML
 * del servidor no sabe el idioma del navegador); justo después se aplica el elegido.
 */
export function useIdioma(): Idioma {
  const pref = usePreferenciaIdioma();
  const hidratado = useHidratado();
  if (!hidratado) return 'es';
  return pref === 'auto' ? idiomaDelSistema() : pref;
}

/** Textos del idioma en uso: `const t = useT(); t.cuenta.titulo`. */
export function useT(): Textos {
  return diccionarios[useIdioma()];
}

/** Web: `<html lang>` al día con el idioma (lectores de pantalla, traductor del navegador). */
export function useLangDocumento() {
  const idioma = useIdioma();
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.lang = idioma;
    }
  }, [idioma]);
}
