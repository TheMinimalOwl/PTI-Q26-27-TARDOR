import { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { BuscadorZona } from '@/components/buscador-zona';
import { CabeceraSeccion } from '@/components/cabecera-seccion';
import { Cadena } from '@/components/cadena';
import { CeldaAjuste, GrupoAjustes } from '@/components/celda-ajuste';
import { ControlSegmentado } from '@/components/control-segmentado';
import { EtiquetaSeccion } from '@/components/etiqueta-seccion';
import { PantallaDetalle } from '@/components/pantalla-detalle';
import { ThemedText } from '@/components/themed-text';
import { Cadenas, Radius, Spacing } from '@/constants/theme';
import { elegirZona, setRadio, useUbicacion } from '@/data/estado-zona';
import {
  atribucionOsm,
  fueraDeBarcelona,
  radios,
  tiendasCercanas,
  type Radio,
  type TiendaCercana,
} from '@/data/tiendas';
import { useTheme } from '@/hooks/use-theme';
import { useT, type Textos } from '@/i18n';
import { formatoDistancia } from '@/utils/distancia';
import { nombreCadena } from '@/utils/formato';

const etiquetaRadio = (r: Radio) => `${r} km`;
const opcionesRadio = radios.map(etiquetaRadio);

/**
 * G4 · Mi zona (diseño en el lienzo «SuperAhorro · Mi zona»): desde dónde buscar las tiendas más
 * cercanas de cada cadena, con el GPS o eligiendo la zona a mano. En Android, listas de M3.
 */
export default function MiZona() {
  const theme = useTheme();
  const t = useT();
  const android = Platform.OS === 'android';
  const { modo, zona, radio, permiso, usarGps, usarManual } = useUbicacion();
  const gps = modo === 'gps' && permiso === 'concedido';

  const lat = zona?.coordenadas.latitude;
  const lon = zona?.coordenadas.longitude;
  const cercanas = useMemo(
    () =>
      lat != null && lon != null ? tiendasCercanas({ latitude: lat, longitude: lon }, radio) : [],
    [lat, lon, radio],
  );
  const sinTienda = Cadenas.filter((c) => !cercanas.some((t) => t.cadena === c.id));
  const fuera = zona ? fueraDeBarcelona(zona.coordenadas) : false;

  const seccion = (texto: string) =>
    android ? <EtiquetaSeccion texto={texto} /> : <CabeceraSeccion titulo={texto} />;
  const Grupo = android ? View : GrupoAjustes;

  const nombreZona = zona
    ? [zona.nombre, zona.detalle].filter(Boolean).join(', ')
    : t.zona.sinElegir;

  return (
    <PantallaDetalle>
      <ThemedText type="cuerpo15" themeColor="textSecondary">
        {t.zona.intro}
      </ThemedText>

      <Grupo>
        <CeldaAjuste
          enGrupo={!android}
          icono="zona"
          etiqueta={t.zona.usarUbicacion}
          subtitulo={android ? (gps ? nombreZona : permisoTexto(t, permiso)) : undefined}
          activado={gps}
          onCambiar={(v) => (v ? usarGps() : usarManual())}
        />
        {!android && <CeldaAjuste enGrupo etiqueta={t.zona.zona} detalle={nombreZona} />}
      </Grupo>
      {!android && !gps && permisoTexto(t, permiso) ? (
        <ThemedText type="pie">{permisoTexto(t, permiso)}</ThemedText>
      ) : null}

      {/* Mientras se comprueba el permiso no se ofrece el buscador (con GPS no hace falta). */}
      {!gps && permiso !== 'comprobando' && (
        <View style={styles.seccion}>
          {seccion(zona ? t.zona.cambiar : t.zona.elegir)}
          <BuscadorZona onElegir={elegirZona} />
        </View>
      )}

      {zona && fuera && (
        <View style={[styles.aviso, { backgroundColor: theme.tint }]}>
          <ThemedText type="titular" themeColor="onTint">
            {t.zona.fuera.titulo}
          </ThemedText>
          <ThemedText type="cuerpo15" themeColor="onTint">
            {t.zona.fuera.texto}
          </ThemedText>
        </View>
      )}

      {zona && (
        <>
          <View style={styles.seccion}>
            {seccion(t.zona.distancia)}
            <ControlSegmentado
              opciones={opcionesRadio}
              seleccionada={etiquetaRadio(radio)}
              onCambiar={(o) => setRadio(radios[opcionesRadio.indexOf(o)])}
            />
          </View>

          {cercanas.length > 0 && (
            <View style={styles.seccion}>
              {seccion(t.zona.masCercana)}
              <Grupo>
                {cercanas.map((t, i) => (
                  <FilaTienda key={t.cadena} tienda={t} ultima={i === cercanas.length - 1} />
                ))}
              </Grupo>
            </View>
          )}

          {sinTienda.length > 0 && (
            <View style={styles.seccion}>
              {seccion(t.zona.sinTiendas(radio))}
              <Grupo>
                {sinTienda.map((c, i) => (
                  <View
                    key={c.id}
                    style={[
                      styles.fila,
                      { paddingHorizontal: android ? 0 : Spacing.three },
                      !android &&
                        i < sinTienda.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: theme.hairline,
                        },
                    ]}>
                    <Cadena id={c.id} secundario />
                  </View>
                ))}
              </Grupo>
            </View>
          )}
        </>
      )}

      <ThemedText type="pie">{`${t.zona.privacidad} ${t.zona.tiendasOsm(atribucionOsm)}.`}</ThemedText>
    </PantallaDetalle>
  );
}

function permisoTexto(t: Textos, permiso: ReturnType<typeof useUbicacion>['permiso']) {
  if (permiso === 'denegado') return t.zona.permisoDenegado;
  if (permiso === 'pendiente') return t.zona.sinPermiso;
  return '';
}

function FilaTienda({ tienda, ultima }: { tienda: TiendaCercana; ultima: boolean }) {
  const theme = useTheme();
  const t = useT();
  const android = Platform.OS === 'android';
  const direccion = tienda.direccion || tienda.ciudad || t.zona.sinDireccion;
  return (
    <View
      accessible
      accessibilityLabel={`${nombreCadena(tienda.cadena)}, ${direccion}, ${t.comun.a(formatoDistancia(tienda.distancia))}`}
      style={[
        styles.fila,
        android ? styles.filaM3 : { paddingHorizontal: Spacing.three },
        !android &&
          !ultima && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.hairline },
      ]}>
      <View style={styles.texto}>
        <Cadena id={tienda.cadena} />
        <ThemedText type="pie" numberOfLines={1}>
          {direccion}
        </ThemedText>
      </View>
      <ThemedText type="precio15">{formatoDistancia(tienda.distancia)}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { gap: Spacing.two },
  aviso: { gap: Spacing.one, padding: Spacing.three, borderRadius: Radius.surface },
  fila: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: Spacing.twelve },
  filaM3: { minHeight: 64 },
  texto: { flex: 1, gap: 2, paddingVertical: Spacing.two },
});
