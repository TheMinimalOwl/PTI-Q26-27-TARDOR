import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/boton';
import { BuscadorZona } from '@/components/buscador-zona';
import { ControlSegmentado } from '@/components/control-segmentado';
import { FilaPrecio } from '@/components/fila-precio';
import { Icono } from '@/components/icono';
import { EstadoVacio } from '@/components/estado-vacio';
import { MapaRuta } from '@/components/mapa-ruta';
import { textoError } from '@/api/http';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useCesta } from '@/data/cesta';
import { ruta } from '@/data/datos-ejemplo';
import { elegirZona, useUbicacion } from '@/data/estado-zona';
import { paradasDe, type Parada } from '@/data/ruta';
import { atribucionOsm, type Zona } from '@/data/tiendas';
import { useTheme } from '@/hooks/use-theme';
import { useAltoMenuWeb } from '@/hooks/use-web';
import { useT } from '@/i18n';
import { formatoDistancia } from '@/utils/distancia';
import { formatoPrecio, nombreCadena } from '@/utils/formato';

const ALTO_MAPA = 340;

/** Abre la app de mapas del sistema (o Google Maps en la web) con las paradas en orden. */
function empezarRuta(paradas: Parada[], modo: (typeof ruta.modos)[number]) {
  const ubicadas = paradas.flatMap((p) => (p.coordenadas ? [p.coordenadas] : []));
  if (ubicadas.length === 0) return;
  const coord = (c: NonNullable<Parada['coordenadas']>) => `${c.latitude},${c.longitude}`;
  const destino = ubicadas[ubicadas.length - 1];
  const intermedias = ubicadas.slice(0, -1).map(coord).join('|');
  const viaje = modo === 'pie' ? 'walking' : 'driving';
  Linking.openURL(
    `https://www.google.com/maps/dir/?api=1&destination=${coord(destino)}&waypoints=${encodeURIComponent(intermedias)}&travelmode=${viaje}`,
  );
}

/** F2: sin zona (ni permiso de ubicación). Se pide el permiso o se elige la zona a mano. */
function SinPermiso({
  onPermitir,
  onElegir,
  denegado,
}: {
  onPermitir: () => void;
  onElegir: (zona: Zona) => void;
  denegado: boolean;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const altoMenuWeb = useAltoMenuWeb();
  const t = useT();

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.sinPermiso, { paddingTop: insets.top + altoMenuWeb + 44 }]}>
      <View style={styles.columna}>
        <ThemedText type="display">{t.ruta.titulo}</ThemedText>
        <View style={[styles.permiso, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="titulo" themeColor="text">
            {t.ruta.sinPermiso.titulo}
          </ThemedText>
          <ThemedText type="cuerpo15" themeColor="textSecondary">
            {t.ruta.sinPermiso.texto}
          </ThemedText>
          <Boton
            etiqueta={denegado ? t.ruta.sinPermiso.abrirAjustes : t.ruta.sinPermiso.permitir}
            onPress={onPermitir}
            style={styles.permitir}
          />
        </View>
        <View style={styles.origen}>
          <ThemedText type="pieMedio">{t.ruta.sinPermiso.alternativa}</ThemedText>
          <BuscadorZona onElegir={onElegir} />
        </View>
      </View>
    </ScrollView>
  );
}

/**
 * F1 · Ruta de la compra repartida, o hasta una sola tienda con `?cadena=bonarea`.
 * F2 sin permiso de ubicación: `?sinPermiso=1`.
 */
export default function Ruta() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const altoMenuWeb = useAltoMenuWeb();
  const params = useLocalSearchParams<{ sinPermiso?: string; cadena?: string }>();
  // `?sinPermiso=1` enseña F2 aunque ya haya zona (para probar el diseño).
  const [forzarSinPermiso, setForzarSinPermiso] = useState(params.sinPermiso === '1');
  const [modo, setModo] = useState<(typeof ruta.modos)[number]>('pie');
  const cesta = useCesta();
  const t = useT();
  const ubicacion = useUbicacion();
  const origen = ubicacion.zona?.coordenadas ?? null;
  const sinPermiso = forzarSinPermiso || !ubicacion.zona;

  const volver = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.comun.volver}
      onPress={() => router.back()}
      style={[
        styles.volver,
        { top: insets.top + altoMenuWeb + Spacing.two, backgroundColor: theme.surface },
      ]}>
      <Icono nombre="atras" size={20} themeColor="link" />
    </Pressable>
  );

  if (sinPermiso) {
    return (
      <View style={styles.raiz}>
        <SinPermiso
          denegado={ubicacion.permiso === 'denegado'}
          onPermitir={() => {
            setForzarSinPermiso(false);
            ubicacion.usarGps();
          }}
          onElegir={(zona) => {
            setForzarSinPermiso(false);
            elegirZona(zona);
          }}
        />
        {volver}
      </View>
    );
  }

  if (cesta.estado !== 'ok' || cesta.lista.length === 0) {
    return (
      <View
        style={[
          styles.raiz,
          styles.sinPermiso,
          { backgroundColor: theme.background, paddingTop: insets.top + altoMenuWeb + 72 },
        ]}>
        <View style={styles.columna}>
          {cesta.estado === 'cargando' ? (
            <ThemedText type="pie">{t.ruta.calculando}</ThemedText>
          ) : (
            <EstadoVacio
              titulo={t.ruta.sinRuta}
              texto={cesta.estado === 'error' ? textoError(t, cesta.mensaje) : t.ruta.sinRutaTexto}
              accion={
                cesta.estado === 'error'
                  ? { etiqueta: t.comun.reintentar, onPress: cesta.reintentar }
                  : undefined
              }
            />
          )}
        </View>
        {volver}
      </View>
    );
  }

  const { repartida, completas, incompletas } = cesta.datos;
  const mejor = completas[0];
  // Con `cadena`, toda la lista en esa tienda; si no, cada producto donde es más barato.
  const unaTienda = params.cadena
    ? [...completas, ...incompletas].find((c) => c.cadena === params.cadena)
    : undefined;
  const paradas = paradasDe(
    unaTienda ? { ...cesta.datos, repartida: { ...repartida, tiendas: [unaTienda] } } : cesta.datos,
    cesta.lista,
    origen,
    t.comun.y,
  );
  const total = unaTienda?.total ?? repartida.total;
  // Sin tiendas de esas cadenas cerca de Mi zona no hay mapa ni ruta que trazar: la pantalla
  // queda como reparto de la lista por tiendas.
  const conMapa = paradas.some((p) => p.coordenadas);
  const resumen = [t.ruta.paradas(paradas.length), formatoPrecio(total)].join(' · ');

  return (
    <View style={[styles.raiz, { backgroundColor: theme.background }]}>
      {conMapa ? (
        <MapaRuta paradas={paradas} alto={ALTO_MAPA + insets.top + altoMenuWeb} />
      ) : (
        <View style={{ height: insets.top + altoMenuWeb + 64 }} />
      )}

      <View style={[styles.hoja, { backgroundColor: theme.surface }]}>
        <View style={[styles.asa, { backgroundColor: theme.backgroundSelected }]} />
        <ScrollView
          contentContainerStyle={[
            styles.contenido,
            { paddingBottom: insets.bottom + Spacing.three },
          ]}>
          <View style={styles.columna}>
            <View style={styles.titulo}>
              <ThemedText type="titulo">
                {unaTienda
                  ? conMapa
                    ? t.ruta.comoLlegar(nombreCadena(unaTienda.cadena))
                    : t.ruta.tuListaEn(nombreCadena(unaTienda.cadena))
                  : conMapa
                    ? t.ruta.rutaDeTuLista
                    : t.ruta.repartoDeTuLista}
              </ThemedText>
              <ThemedText type="cuerpo15Medio" themeColor="textSecondary">
                {resumen}
              </ThemedText>
            </View>

            {conMapa ? (
              <ControlSegmentado
                opciones={ruta.modos}
                etiquetas={t.ruta.modos}
                seleccionada={modo}
                onCambiar={setModo}
              />
            ) : (
              <ThemedText type="pie">
                {t.ruta.sinTiendasCerca(ubicacion.zona?.nombre ?? t.ruta.tuZona)}
              </ThemedText>
            )}

            <View>
              {paradas.map((p, i) => (
                <FilaPrecio
                  key={p.cadena}
                  cadena={p.cadena}
                  detalle={[
                    `${i + 1}`,
                    p.direccion,
                    p.distancia !== null ? t.comun.a(formatoDistancia(p.distancia)) : '',
                    p.productos,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  valor={formatoPrecio(p.total)}
                  nota={t.comun.productos(p.unidades)}
                />
              ))}
            </View>

            <View>
              <ThemedText type="precio22" themeColor="title">
                {formatoPrecio(total)}
              </ThemedText>
              {!unaTienda && mejor && repartida.ahorro !== null && repartida.ahorro > 0 && (
                <ThemedText type="pie">
                  {t.ruta.menosQueTodo(formatoPrecio(repartida.ahorro), nombreCadena(mejor.cadena))}
                </ThemedText>
              )}
            </View>

            <View>
              {conMapa && <Boton etiqueta={t.ruta.empezar} onPress={() => empezarRuta(paradas, modo)} />}
              {conMapa && (
                <ThemedText type="nota" themeColor="textSecondary" style={styles.atribucion}>
                  {t.zona.tiendasOsm(atribucionOsm)}
                </ThemedText>
              )}
              {!unaTienda && mejor && (
                <Boton
                  tipo="texto"
                  etiqueta={t.ruta.unaSola(nombreCadena(mejor.cadena), formatoPrecio(mejor.total))}
                  onPress={() => router.setParams({ cadena: mejor.cadena })}
                  style={styles.unaTienda}
                />
              )}
            </View>
          </View>
        </ScrollView>
      </View>

      {volver}
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  volver: {
    position: 'absolute',
    left: Spacing.three,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.12)',
  },
  hoja: {
    flex: 1,
    marginTop: -Radius.surface,
    borderTopLeftRadius: Radius.surface,
    borderTopRightRadius: Radius.surface,
    overflow: 'hidden',
  },
  asa: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: Radius.pill,
    marginTop: Spacing.two,
  },
  contenido: { paddingHorizontal: Spacing.three, alignItems: 'center' },
  columna: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.twelve },
  titulo: { gap: 2, paddingTop: Spacing.two },
  unaTienda: { marginTop: Spacing.two },
  sinPermiso: { paddingHorizontal: Spacing.three, alignItems: 'center' },
  permiso: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.surface,
    marginTop: Spacing.two,
  },
  permitir: { marginTop: Spacing.two },
  origen: { gap: Spacing.two, marginTop: Spacing.four },
  atribucion: { marginTop: Spacing.two },
});
