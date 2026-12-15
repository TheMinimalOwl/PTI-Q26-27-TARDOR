import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { textoError } from '@/api/http';
import { CargarMas } from '@/components/cargar-mas';
import { CampoBusqueda } from '@/components/campo-busqueda';
import { Chip } from '@/components/chip';
import { ControlSegmentado } from '@/components/control-segmentado';
import { CuadriculaProductos } from '@/components/cuadricula-productos';
import { EstadoVacio } from '@/components/estado-vacio';
import { FilaCargando } from '@/components/fila-cargando';
import { FilaCatalogo } from '@/components/fila-producto';
import { Icono } from '@/components/icono';
import { InterruptorVista } from '@/components/interruptor-vista';
import { ThemedText } from '@/components/themed-text';
import { VistaPreguntar } from '@/components/vista-preguntar';
import { BuscarWeb } from '@/components/web/buscar-web';
import { Cadenas, MaxContentWidth, Spacing } from '@/constants/theme';
import { MINIMO_LETRAS, textoRecuento, useBusqueda } from '@/data/busqueda';
import { filtrosIniciales, setFiltros, useFiltros } from '@/data/estado-filtros';
import { useVistaResultados } from '@/data/estado-vista';
import { useMargenPestanas } from '@/hooks/use-margen-pestanas';
import { useTheme } from '@/hooks/use-theme';
import { useAltoMenuWeb, useEscritorio } from '@/hooks/use-web';
import { useT } from '@/i18n';

const vistas = ['buscar', 'preguntar'] as const;
const filasCargando = [0, 1, 2, 3, 4, 5];
const abrirFiltros = () => router.push('/filtros');

/** B2 · Resultados de búsqueda, con B4 (sin resultados) y B5 (cargando). W2 en la web ancha. */
export default function Buscar() {
  // Sin `q` empieza vacía (antes salía la consulta de ejemplo «aceite de oliva»). Lo escrito
  // se guarda en la dirección (?q=) para que recargar o volver atrás no lo pierda.
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [consulta, setConsulta] = useState(q ?? '');
  const cambiar = (texto: string) => {
    setConsulta(texto);
    router.setParams({ q: texto });
  };
  return useEscritorio() ? (
    <BuscarWeb consulta={consulta} onCambiar={cambiar} />
  ) : (
    <BuscarMovil consulta={consulta} onCambiar={cambiar} />
  );
}

type Props = { consulta: string; onCambiar: (texto: string) => void };

function BuscarMovil({ consulta, onCambiar }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const altoMenuWeb = useAltoMenuWeb();
  const margenPestanas = useMargenPestanas();
  const [vista, setVista] = useState<(typeof vistas)[number]>('buscar');
  const { cadenas } = useFiltros();
  const t = useT();
  const filtradas = Cadenas.length - cadenas.length;

  return (
    <View style={[styles.raiz, { backgroundColor: theme.background }]}>
      <View style={[styles.cabecera, { paddingTop: insets.top + altoMenuWeb + Spacing.two }]}>
        <View style={styles.columna}>
          <ControlSegmentado
            opciones={vistas}
            etiquetas={{ buscar: t.pestanas.buscar, preguntar: t.preguntar.titulo }}
            seleccionada={vista}
            onCambiar={setVista}
          />
          {vista === 'buscar' && (
            <>
              <CampoBusqueda valor={consulta} onChangeText={onCambiar} autoFocus={!consulta} />
              <View style={styles.filtros}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.buscar.abrirFiltros}
                  onPress={abrirFiltros}
                  style={styles.abrirFiltros}>
                  <Icono nombre="filtros" size={22} />
                </Pressable>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chips}>
                  {filtradas > 0 && (
                    <Chip
                      activo
                      etiqueta={t.buscar.sinCadenas(filtradas)}
                      onPress={() => setFiltros((f) => ({ ...f, cadenas: filtrosIniciales.cadenas }))}
                    />
                  )}
                  <Chip etiqueta={t.buscar.cadena} onPress={abrirFiltros} />
                  <Chip etiqueta={t.buscar.orden} onPress={abrirFiltros} />
                </ScrollView>
              </View>
            </>
          )}
        </View>
      </View>

      {vista === 'preguntar' ? (
        <VistaPreguntar margenInferior={margenPestanas} />
      ) : (
        <ScrollView
          style={styles.raiz}
          keyboardDismissMode="on-drag"
          contentContainerStyle={[
            styles.contenido,
            { paddingBottom: margenPestanas + Spacing.four },
          ]}>
          <View style={styles.columna}>
            <Resultados consulta={consulta} />
          </View>
        </ScrollView>
      )}
    </View>
  );
}

/** Lista de resultados con sus estados: escribe algo, cargando, error, vacío o filas. */
function Resultados({ consulta }: { consulta: string }) {
  const resultado = useBusqueda(consulta);
  const { cadenas } = useFiltros();
  const vista = useVistaResultados();
  const t = useT();
  const q = consulta.trim();

  if (q.length < MINIMO_LETRAS) {
    return <EstadoVacio titulo={t.buscar.vacio.titulo} texto={t.buscar.vacio.texto} />;
  }
  if (resultado.estado === 'cargando') {
    return (
      <>
        <ThemedText type="pie" style={styles.recuento}>
          {t.buscar.cargando}
        </ThemedText>
        {filasCargando.map((i) => (
          <FilaCargando key={i} />
        ))}
      </>
    );
  }
  if (resultado.estado === 'error') {
    return (
      <EstadoVacio
        titulo={t.errores.precios}
        texto={`${textoError(t, resultado.mensaje)}. ${t.errores.pista}`}
        accion={{ etiqueta: t.comun.reintentar, onPress: resultado.reintentar }}
      />
    );
  }

  const { productos, total, parecidos } = resultado.datos;
  if (productos.length === 0) {
    const conFiltro = cadenas.length < Cadenas.length;
    return (
      <EstadoVacio
        titulo={t.buscar.nada(q)}
        texto={conFiltro ? t.buscar.nadaConFiltro : t.buscar.nadaSinFiltro}
        accion={
          conFiltro
            ? { etiqueta: t.buscar.quitarFiltros, onPress: () => setFiltros(filtrosIniciales) }
            : undefined
        }
      />
    );
  }

  return (
    <>
      <View style={styles.cabeceraResultados}>
        <ThemedText type="pie" style={styles.recuento}>
          {textoRecuento(t, productos.length, total, parecidos)}
        </ThemedText>
        <InterruptorVista otra="lista" />
      </View>
      {vista === 'cuadricula' ? (
        <CuadriculaProductos productos={productos} />
      ) : (
        productos.map((p) => <FilaCatalogo key={p.id} producto={p} />)
      )}
      <CargarMas mas={resultado.mas} />
    </>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  cabecera: { paddingHorizontal: Spacing.three, alignItems: 'center' },
  columna: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.two },
  filtros: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  abrirFiltros: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: Spacing.two, alignItems: 'center' },
  contenido: { paddingHorizontal: Spacing.three, alignItems: 'center' },
  recuento: { flexShrink: 1, paddingTop: Spacing.two, paddingBottom: Spacing.one },
  cabeceraResultados: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
});
