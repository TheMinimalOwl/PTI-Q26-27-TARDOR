import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { CabeceraSeccion } from '@/components/cabecera-seccion';
import { GrupoAjustes } from '@/components/celda-ajuste';
import { EtiquetaSeccion } from '@/components/etiqueta-seccion';
import { Icono } from '@/components/icono';
import { PantallaDetalle } from '@/components/pantalla-detalle';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  idiomaDelSistema,
  nombresIdioma,
  setPreferenciaIdioma,
  usePreferenciaIdioma,
  useT,
  type PreferenciaIdioma,
} from '@/i18n';
import { hapticaPulsar } from '@/utils/haptica';

const opciones: PreferenciaIdioma[] = ['auto', 'es', 'ca', 'en'];

function Radio({ marcado }: { marcado: boolean }) {
  const theme = useTheme();
  const color = marcado ? theme.primary : theme.textSecondary;
  return (
    <View style={[styles.radio, { borderColor: color }]}>
      {marcado && <View style={[styles.radioPunto, { backgroundColor: color }]} />}
    </View>
  );
}

/**
 * G5 · Idioma de la interfaz (sin diseño en Figma: sigue el de Apariencia). Cada idioma va con su
 * nombre en su propia lengua; «Automático» sigue el idioma del móvil o del navegador.
 */
export default function Idioma() {
  const theme = useTheme();
  const t = useT();
  const pref = usePreferenciaIdioma();
  const android = Platform.OS === 'android';

  const etiqueta = (o: PreferenciaIdioma) =>
    o === 'auto' ? t.idioma.automatico : nombresIdioma[o];
  const detalle = (o: PreferenciaIdioma) =>
    o === 'auto' ? t.idioma.automaticoDetalle(nombresIdioma[idiomaDelSistema()]) : undefined;
  const elegir = (o: PreferenciaIdioma) => {
    hapticaPulsar();
    setPreferenciaIdioma(o);
  };

  if (android) {
    return (
      <PantallaDetalle>
        <View>
          <EtiquetaSeccion texto={t.idioma.titulo} />
          {opciones.map((o) => (
            <Pressable
              key={o}
              accessibilityRole="radio"
              accessibilityState={{ checked: o === pref }}
              android_ripple={{ color: theme.backgroundSelected }}
              onPress={() => elegir(o)}
              style={styles.opcionM3}>
              <Radio marcado={o === pref} />
              <View style={styles.etiqueta}>
                <ThemedText type="cuerpo">{etiqueta(o)}</ThemedText>
                {detalle(o) && <ThemedText type="pie">{detalle(o)}</ThemedText>}
              </View>
            </Pressable>
          ))}
        </View>
        <ThemedText type="pie">{t.idioma.nota}</ThemedText>
      </PantallaDetalle>
    );
  }

  return (
    <PantallaDetalle>
      <View>
        <CabeceraSeccion titulo={t.idioma.titulo} />
        <GrupoAjustes>
          {opciones.map((o) => (
            <Pressable
              key={o}
              accessibilityRole="radio"
              accessibilityState={{ checked: o === pref }}
              onPress={() => elegir(o)}
              style={[styles.opcion, { borderBottomColor: theme.hairline }]}>
              <View style={styles.etiqueta}>
                <ThemedText type="cuerpo">{etiqueta(o)}</ThemedText>
                {detalle(o) && <ThemedText type="pie">{detalle(o)}</ThemedText>}
              </View>
              {o === pref && <Icono nombre="hecho" size={22} themeColor="icon" />}
            </Pressable>
          ))}
        </GrupoAjustes>
      </View>
      <ThemedText type="pie">{t.idioma.nota}</ThemedText>
    </PantallaDetalle>
  );
}

const styles = StyleSheet.create({
  opcion: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twelve,
    marginHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  etiqueta: { flex: 1 },
  opcionM3: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  radio: {
    width: 20,
    height: 20,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioPunto: { width: 10, height: 10, borderRadius: Radius.pill },
});
