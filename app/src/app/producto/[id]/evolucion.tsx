import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { textoError } from '@/api/http';
import { serieDesdeHistorial } from '@/api/producto';
import { BotonCompartir } from '@/components/boton-compartir';
import { CeldaAjuste } from '@/components/celda-ajuste';
import { ControlSegmentado } from '@/components/control-segmentado';
import { EstadoVacio } from '@/components/estado-vacio';
import { FilaDato } from '@/components/fila-dato';
import { GraficaPrecio } from '@/components/grafica-precio';
import { PantallaDetalle } from '@/components/pantalla-detalle';
import { ThemedText } from '@/components/themed-text';
import { useFicha } from '@/data/ficha';
import { useEscritorio } from '@/hooks/use-web';
import { useT } from '@/i18n';
import { formatoPrecio, nombreCadena } from '@/utils/formato';
import { haceMeses } from '@/utils/meses';

const periodos = ['6m', '2a'] as const;
type Periodo = (typeof periodos)[number];
const MESES: Record<Periodo, number> = { '6m': 6, '2a': 24 };

/** C2 · Evolución del precio (historial de la API). */
export default function Evolucion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ficha = useFicha(id, { comparar: false });
  const escritorio = useEscritorio();
  const [periodo, setPeriodo] = useState<Periodo>('2a');
  const [aviso, setAviso] = useState(true);
  const t = useT();

  if (ficha.estado !== 'ok' || ficha.datos === null) {
    return (
      <PantallaDetalle>
        {ficha.estado === 'cargando' ? (
          <ThemedText type="pie">{t.evolucion.cargando}</ThemedText>
        ) : ficha.estado === 'error' ? (
          <EstadoVacio
            titulo={t.evolucion.errorTitulo}
            texto={`${textoError(t, ficha.mensaje)}. ${t.errores.pista}`}
            accion={{ etiqueta: t.comun.reintentar, onPress: ficha.reintentar }}
          />
        ) : (
          <EstadoVacio titulo={t.ficha.noExiste.titulo} texto={t.evolucion.sinHistorialTexto} />
        )}
      </PantallaDetalle>
    );
  }

  const producto = ficha.datos;
  const ultimo = producto.puntos[producto.puntos.length - 1]?.observed_on;
  const serie = serieDesdeHistorial(
    producto.puntos,
    t,
    ultimo ? haceMeses(ultimo, MESES[periodo]) : undefined,
  );

  return (
    <PantallaDetalle>
      <Stack.Screen
        options={{
          title: t.evolucion.titulo,
          headerBackTitle: producto.nombre.split(' ')[0],
          headerRight: () =>
            producto.mejor ? (
              <BotonCompartir
                mensaje={t.evolucion.compartir(producto.nombre, formatoPrecio(producto.mejor.precio))}
              />
            ) : null,
        }}
      />

      {escritorio && <ThemedText type="display">{t.evolucion.titulo}</ThemedText>}
      <View style={styles.producto}>
        <ThemedText type="cuerpo15Medio">{producto.nombreCompleto}</ThemedText>
        <ThemedText type="pie">{producto.subtituloEvolucion}</ThemedText>
      </View>

      <ControlSegmentado
        opciones={periodos}
        etiquetas={t.evolucion.periodos}
        seleccionada={periodo}
        onCambiar={setPeriodo}
      />

      {serie ? (
        <>
          <GraficaPrecio
            valores={serie.valores}
            guias={serie.guias}
            eje={serie.eje}
            maximo={serie.maximo}
            alto={escritorio ? 320 : 220}
          />
          <View>
            {producto.mejor && (
              <FilaDato
                etiqueta={t.evolucion.hoy}
                detalle={nombreCadena(producto.mejor.cadena)}
                valor={producto.mejor.precio}
              />
            )}
            <FilaDato etiqueta={t.evolucion.maximo} detalle={serie.maximo.mes} valor={serie.maximo.precio} />
            <FilaDato etiqueta={t.evolucion.media(t.evolucion.periodos[periodo])} valor={serie.media} />
          </View>
        </>
      ) : (
        <EstadoVacio
          titulo={t.evolucion.sinHistorial}
          texto={t.evolucion.pocosPrecios}
        />
      )}

      {producto.avisoBajoDe !== undefined && (
        <CeldaAjuste
          icono="campana"
          etiqueta={t.evolucion.avisarBajoDe(formatoPrecio(producto.avisoBajoDe))}
          activado={aviso}
          onCambiar={setAviso}
        />
      )}
    </PantallaDetalle>
  );
}

const styles = StyleSheet.create({
  producto: { gap: 2 },
});
