import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CampoBusqueda } from '@/components/campo-busqueda';
import { ContenedorPestana } from '@/components/contenedor-pestana';
import { Icono } from '@/components/icono';
import { ResumenLista } from '@/components/resumen-lista';
import { ThemedText } from '@/components/themed-text';
import { InicioWeb } from '@/components/web/inicio-web';
import { Spacing } from '@/constants/theme';
import { useZona } from '@/data/estado-zona';
import { useTheme } from '@/hooks/use-theme';
import { useEscritorio } from '@/hooks/use-web';
import { useT } from '@/i18n';

const abrirBusqueda = () => router.push('/screens/buscar');

/** B1 · Inicio (W1 en la web ancha) */
export default function Inicio() {
  return useEscritorio() ? <InicioWeb /> : <InicioMovil />;
}

function InicioMovil() {
  const theme = useTheme();
  const t = useT();
  const { zona } = useZona();
  const [umbralBuscador, setUmbralBuscador] = useState(0);

  return (
    <ContenedorPestana
      titulo={t.inicio.titulo(zona?.nombre)}
      subtitulo={t.inicio.actualizado}
      accion={{
        icono: 'campana',
        etiqueta: t.avisos.titulo,
        onPress: () => router.push('/avisos'),
      }}
      fijo={<CampoBusqueda onPress={abrirBusqueda} />}
      umbralFijo={umbralBuscador}>
      <View style={styles.aire} />

      <View onLayout={(e) => setUmbralBuscador(e.nativeEvent.layout.y)}>
        <CampoBusqueda onPress={abrirBusqueda} />
      </View>

      <Pressable
        accessibilityRole="link"
        onPress={() => router.push('/preguntar')}
        style={[styles.preguntar, { borderBottomColor: theme.hairline }]}>
        <Icono nombre="preguntar" size={20} themeColor="textSecondary" />
        <ThemedText type="pie" style={styles.espacio}>
          {`${t.preguntar.titulo}: «${t.inicio.preguntaSugerida}»`}
        </ThemedText>
        <Icono nombre="siguiente" size={20} themeColor="textSecondary" />
      </Pressable>

      <ResumenLista />
    </ContenedorPestana>
  );
}

const styles = StyleSheet.create({
  aire: { height: Spacing.three },
  espacio: { flex: 1 },
  preguntar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twelve,
    paddingVertical: Spacing.twelve,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
