import { router } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { CeldaAjuste, GrupoAjustes } from '@/components/celda-ajuste';
import { ContenedorPestana } from '@/components/contenedor-pestana';
import { EtiquetaSeccion } from '@/components/etiqueta-seccion';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { apariencia, avisos, cuenta } from '@/data/datos-ejemplo';
import { useTema } from '@/data/estado-apariencia';
import { cerrarSesion, useSesion } from '@/data/estado-sesion';
import { useTheme } from '@/hooks/use-theme';
import { enumerar, nombreCadena } from '@/utils/formato';

const abrirAvisos = () => router.push('/avisos');
const abrirApariencia = () => router.push('/apariencia');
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
            {correo ? nombreDe(correo) : 'Sin cuenta'}
          </ThemedText>
          <ThemedText type="pie">{correo ?? 'Tu lista se guarda solo en este móvil'}</ThemedText>
        </View>
      </View>

      <EtiquetaSeccion texto="Tu compra" />
      <CeldaAjuste icono="zona" etiqueta="Mi zona" subtitulo={cuenta.m3.zona} />
      <CeldaAjuste
        icono="tiendas"
        etiqueta="Tiendas favoritas"
        subtitulo={enumerar(cuenta.m3.tiendasFavoritas.map(nombreCadena))}
      />
      <CeldaAjuste
        icono="campana"
        etiqueta="Avisos de bajada"
        subtitulo={`${activos} activos`}
        onPress={abrirAvisos}
      />

      <EtiquetaSeccion texto="Preferencias" />
      <CeldaAjuste
        icono="luna"
        etiqueta="Apariencia"
        subtitulo={temaActual}
        onPress={abrirApariencia}
      />
      <CeldaAjuste icono="candado" etiqueta="Privacidad y datos" subtitulo={cuenta.m3.privacidad} />

      <EtiquetaSeccion texto="Sesión" />
      {correo ? (
        <CeldaAjuste icono="salir" etiqueta="Cerrar sesión" subtitulo="" onPress={salir} />
      ) : (
        <CeldaAjuste
          icono="cuenta"
          etiqueta="Iniciar sesión"
          subtitulo="O crea una cuenta para guardar tu lista"
          onPress={entrar}
        />
      )}
    </>
  );
}

/** G1 · Cuenta. Mi zona, Tiendas favoritas y Privacidad aún no tienen pantalla en Figma. */
export default function Cuenta() {
  const tema = useTema();
  const activos = avisos.productos.filter((a) => a.activo).length;
  const temaActual = apariencia.opciones.find((o) => o.valor === tema)?.corta;
  const correo = useSesion()?.email ?? null;

  if (Platform.OS === 'android') {
    return (
      <ContenedorPestana titulo="Cuenta">
        <CuentaM3 activos={activos} temaActual={temaActual} correo={correo} />
      </ContenedorPestana>
    );
  }

  return (
    <ContenedorPestana titulo="Cuenta">
      <View style={styles.perfil}>
        <ThemedText type="titular" themeColor="text">
          {correo ? nombreDe(correo) : 'Sin cuenta'}
        </ThemedText>
        <ThemedText type="pie">{correo ?? 'Tu lista se guarda solo en este dispositivo'}</ThemedText>
      </View>

      <View style={styles.grupos}>
        <GrupoAjustes>
          <CeldaAjuste enGrupo icono="zona" etiqueta="Mi zona" detalle={cuenta.zona} />
          <CeldaAjuste
            enGrupo
            icono="tiendas"
            etiqueta="Tiendas favoritas"
            detalle={String(cuenta.tiendasFavoritas)}
          />
          <CeldaAjuste
            enGrupo
            icono="campana"
            etiqueta="Avisos de bajada"
            detalle={`${activos} activos`}
            onPress={abrirAvisos}
          />
        </GrupoAjustes>

        <GrupoAjustes>
          <CeldaAjuste
            enGrupo
            icono="luna"
            etiqueta="Apariencia"
            detalle={temaActual}
            onPress={abrirApariencia}
          />
          <CeldaAjuste enGrupo icono="candado" etiqueta="Privacidad y datos" />
        </GrupoAjustes>


        <GrupoAjustes>
          {correo ? (
            <CeldaAjuste enGrupo icono="salir" etiqueta="Cerrar sesión" onPress={salir} />
          ) : (
            <CeldaAjuste enGrupo icono="cuenta" etiqueta="Iniciar sesión o crear cuenta" onPress={entrar} />
          )}
        </GrupoAjustes>
      </View>

      <ThemedText type="nota" style={styles.pie}>
        {cuenta.pie}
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
