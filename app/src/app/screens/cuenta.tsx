import { router } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { CeldaAjuste, GrupoAjustes } from '@/components/celda-ajuste';
import { ContenedorPestana } from '@/components/contenedor-pestana';
import { EtiquetaSeccion } from '@/components/etiqueta-seccion';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { avisos, cuenta } from '@/data/datos-ejemplo';
import { useTema } from '@/data/estado-apariencia';
import { useZona } from '@/data/estado-zona';
import { useTheme } from '@/hooks/use-theme';
import { nombresIdioma, usePreferenciaIdioma, useT, type Textos } from '@/i18n';
import { enumerar, nombreCadena } from '@/utils/formato';

const abrirAvisos = () => router.push('/avisos');
const abrirApariencia = () => router.push('/apariencia');
const abrirMiZona = () => router.push('/mi-zona');
const abrirIdioma = () => router.push('/idioma');

/** «Gràcia» o «Sin elegir» para la celda de Mi zona. */
function useNombreZona(t: Textos) {
  const { zona } = useZona();
  return zona?.nombre ?? t.zona.sinElegir;
}

/** «Automático» o el nombre del idioma elegido, para la celda de Idioma. */
function useNombreIdioma(t: Textos) {
  const pref = usePreferenciaIdioma();
  return pref === 'auto' ? t.idioma.automatico : nombresIdioma[pref];
}
const cerrarSesion = () => router.replace('/bienvenida');

/** Versión Material 3: tarjeta de perfil y elementos de lista de dos líneas por secciones. */
function CuentaM3({ activos, temaActual }: { activos: number; temaActual?: string }) {
  const theme = useTheme();
  const t = useT();
  const zona = useNombreZona(t);
  const idioma = useNombreIdioma(t);
  const iniciales = cuenta.nombre
    .split(' ')
    .map((p) => p[0])
    .join('');

  return (
    <>
      <View style={[styles.tarjeta, { backgroundColor: theme.backgroundElement }]}>
        <View style={[styles.avatar, { backgroundColor: theme.tint }]}>
          <ThemedText type="titular" themeColor="onTint">
            {iniciales}
          </ThemedText>
        </View>
        <View>
          <ThemedText type="titular" themeColor="text">
            {cuenta.nombre}
          </ThemedText>
          <ThemedText type="pie">{cuenta.correo}</ThemedText>
        </View>
      </View>

      <EtiquetaSeccion texto={t.cuenta.tuCompra} />
      <CeldaAjuste icono="zona" etiqueta={t.zona.titulo} subtitulo={zona} onPress={abrirMiZona} />
      <CeldaAjuste
        icono="tiendas"
        etiqueta={t.cuenta.tiendasFavoritas}
        subtitulo={enumerar(cuenta.m3.tiendasFavoritas.map(nombreCadena), t.comun.y)}
      />
      <CeldaAjuste
        icono="campana"
        etiqueta={t.avisos.titulo}
        subtitulo={t.cuenta.activos(activos)}
        onPress={abrirAvisos}
      />

      <EtiquetaSeccion texto={t.cuenta.preferencias} />
      <CeldaAjuste
        icono="luna"
        etiqueta={t.apariencia.titulo}
        subtitulo={temaActual}
        onPress={abrirApariencia}
      />
      <CeldaAjuste icono="idioma" etiqueta={t.idioma.titulo} subtitulo={idioma} onPress={abrirIdioma} />
      <CeldaAjuste icono="candado" etiqueta={t.cuenta.privacidad} subtitulo={t.cuenta.privacidadM3} />

      <EtiquetaSeccion texto={t.cuenta.sesion} />
      <CeldaAjuste icono="salir" etiqueta={t.cuenta.cerrarSesion} subtitulo="" onPress={cerrarSesion} />
    </>
  );
}

/** G1 · Cuenta. Tiendas favoritas y Privacidad aún no tienen pantalla en Figma. */
export default function Cuenta() {
  const tema = useTema();
  const t = useT();
  const zona = useNombreZona(t);
  const idioma = useNombreIdioma(t);
  const activos = avisos.productos.filter((a) => a.activo).length;
  const temaActual = t.apariencia.corta[tema];

  if (Platform.OS === 'android') {
    return (
      <ContenedorPestana titulo={t.pestanas.cuenta}>
        <CuentaM3 activos={activos} temaActual={temaActual} />
      </ContenedorPestana>
    );
  }

  return (
    <ContenedorPestana titulo={t.pestanas.cuenta}>
      <View style={styles.perfil}>
        <ThemedText type="titular" themeColor="text">
          {cuenta.nombre}
        </ThemedText>
        <ThemedText type="pie">{cuenta.correo}</ThemedText>
      </View>

      <View style={styles.grupos}>
        <GrupoAjustes>
          <CeldaAjuste
            enGrupo
            icono="zona"
            etiqueta={t.zona.titulo}
            detalle={zona}
            onPress={abrirMiZona}
          />
          <CeldaAjuste
            enGrupo
            icono="tiendas"
            etiqueta={t.cuenta.tiendasFavoritas}
            detalle={String(cuenta.tiendasFavoritas)}
          />
          <CeldaAjuste
            enGrupo
            icono="campana"
            etiqueta={t.avisos.titulo}
            detalle={t.cuenta.activos(activos)}
            onPress={abrirAvisos}
          />
        </GrupoAjustes>

        <GrupoAjustes>
          <CeldaAjuste
            enGrupo
            icono="luna"
            etiqueta={t.apariencia.titulo}
            detalle={temaActual}
            onPress={abrirApariencia}
          />
          <CeldaAjuste
            enGrupo
            icono="idioma"
            etiqueta={t.idioma.titulo}
            detalle={idioma}
            onPress={abrirIdioma}
          />
          <CeldaAjuste enGrupo icono="candado" etiqueta={t.cuenta.privacidad} />
        </GrupoAjustes>


        <GrupoAjustes>
          <CeldaAjuste enGrupo icono="salir" etiqueta={t.cuenta.cerrarSesion} onPress={cerrarSesion} />
        </GrupoAjustes>
      </View>

      <ThemedText type="nota" style={styles.pie}>
        {t.cuenta.pie}
      </ThemedText>
    </ContenedorPestana>
  );
}

const styles = StyleSheet.create({
  perfil: { gap: 2, paddingTop: Spacing.two, paddingBottom: Spacing.four },
  grupos: { gap: Spacing.four },
  pie: { paddingTop: Spacing.two },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    marginTop: Spacing.three,
    borderRadius: Radius.surface,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
