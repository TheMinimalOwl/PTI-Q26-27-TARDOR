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
import { cerrarSesion, useSesion } from '@/data/estado-sesion';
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
const salir = () => {
  cerrarSesion();
  router.replace('/bienvenida');
};
const entrar = () => router.push({ pathname: '/crear-cuenta', params: { modo: 'entrar' } });

/** Nombre que se enseña: la parte del correo antes de la @ («lucia.moreno»). */
const nombreDe = (correo: string) => correo.split('@')[0];

/** Versión Material 3: tarjeta de perfil y elementos de lista de dos líneas por secciones. */
function CuentaM3({
  activos,
  temaActual,
  correo,
}: {
  activos: number;
  temaActual?: string;
  correo: string | null;
}) {
  const theme = useTheme();
  const t = useT();
  const zona = useNombreZona(t);
  const idioma = useNombreIdioma(t);
  const iniciales = correo ? correo[0].toUpperCase() : '?';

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
            {correo ? nombreDe(correo) : t.cuenta.sinCuenta}
          </ThemedText>
          <ThemedText type="pie">{correo ?? t.cuenta.soloEsteMovil}</ThemedText>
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
      {correo ? (
        <CeldaAjuste icono="salir" etiqueta={t.cuenta.cerrarSesion} subtitulo="" onPress={salir} />
      ) : (
        <CeldaAjuste
          icono="cuenta"
          etiqueta={t.cuenta.iniciarSesion}
          subtitulo={t.cuenta.iniciarSesionPista}
          onPress={entrar}
        />
      )}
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
  const correo = useSesion()?.email ?? null;

  if (Platform.OS === 'android') {
    return (
      <ContenedorPestana titulo={t.pestanas.cuenta}>
        <CuentaM3 activos={activos} temaActual={temaActual} correo={correo} />
      </ContenedorPestana>
    );
  }

  return (
    <ContenedorPestana titulo={t.pestanas.cuenta}>
      <View style={styles.perfil}>
        <ThemedText type="titular" themeColor="text">
          {correo ? nombreDe(correo) : t.cuenta.sinCuenta}
        </ThemedText>
        <ThemedText type="pie">{correo ?? t.cuenta.soloEsteDispositivo}</ThemedText>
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
          {correo ? (
            <CeldaAjuste enGrupo icono="salir" etiqueta={t.cuenta.cerrarSesion} onPress={salir} />
          ) : (
            <CeldaAjuste
              enGrupo
              icono="cuenta"
              etiqueta={t.cuenta.iniciarOCrear}
              onPress={entrar}
            />
          )}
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
