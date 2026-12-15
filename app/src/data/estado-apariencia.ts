import { Appearance, Platform } from 'react-native';

import { crearAlmacen } from '@/data/almacen';
import { apariencia } from '@/data/datos-ejemplo';

export type Tema = (typeof apariencia.opciones)[number];

const tema = crearAlmacen<Tema>(apariencia.inicial, 'sa.tema');

export const useTema = tema.use;

/**
 * Cambia el modo de toda la app. useColorScheme() lee este valor, así que vale en todas las
 * plataformas; en el móvil además se avisa al sistema para que los controles nativos (Switch,
 * mapa, teclado) cambien. react-native-web no tiene Appearance.setColorScheme.
 */
export function setTema(nuevo: Tema) {
  tema.set(nuevo);
  avisarSistema(nuevo);
}

function avisarSistema(valor: Tema) {
  if (Platform.OS !== 'web') Appearance.setColorScheme(valor === 'auto' ? 'unspecified' : valor);
}

// En el móvil el tema guardado llega de AsyncStorage al arrancar: también se avisa al sistema.
tema.cargado.then(() => {
  if (tema.get() !== apariencia.inicial) avisarSistema(tema.get());
});
