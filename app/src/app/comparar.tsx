import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { ResumenCesta } from '@/api/adaptadores';
import { textoError } from '@/api/http';
import { Boton } from '@/components/boton';
import { BotonCompartir } from '@/components/boton-compartir';
import { CabeceraSeccion } from '@/components/cabecera-seccion';
import { ControlSegmentado } from '@/components/control-segmentado';
import { EstadoVacio } from '@/components/estado-vacio';
import { FilaDato } from '@/components/fila-dato';
import { FilaPrecio } from '@/components/fila-precio';
import { PantallaDetalle } from '@/components/pantalla-detalle';
import { ThemedText } from '@/components/themed-text';
import { CompararWeb } from '@/components/web/comparar-web';
import { textoFalta, textoRepartida, useCesta } from '@/data/cesta';
import { type ProductoLista } from '@/data/datos-ejemplo';
import { useCompletarFotos } from '@/data/estado-lista';
import { useDistancias } from '@/data/ruta';
import { useEscritorio } from '@/hooks/use-web';
import { useT } from '@/i18n';
import { formatoDistancia } from '@/utils/distancia';
import { formatoPrecio, nombreCadena } from '@/utils/formato';

const vistas = ['unaTienda', 'repartida'] as const;

/** E2 · Comparar cesta (W4 en la web ancha) */
export default function Comparar() {
  const cesta = useCesta();
  const escritorio = useEscritorio();
  const t = useT();
  // Si se entra directo a Comparar sin pasar por Mi lista, también se buscan las fotos que falten.
  useCompletarFotos(cesta.lista);

  if (cesta.lista.length === 0 || cesta.estado !== 'ok') {
    return (
      <PantallaDetalle>
        {cesta.lista.length === 0 ? (
          <EstadoVacio
            titulo={t.lista.vacia.titulo}
            texto={t.comparar.vaciaTexto}
            accion={{ etiqueta: t.resumen.buscarProductos, onPress: () => router.push('/screens/buscar') }}
          />
        ) : cesta.estado === 'error' ? (
          <EstadoVacio
            titulo={t.comparar.error}
            texto={`${textoError(t, cesta.mensaje)}. ${t.errores.pista}`}
            accion={{ etiqueta: t.comun.reintentar, onPress: cesta.reintentar }}
          />
        ) : (
          <ThemedText type="pie">{t.resumen.comparando}</ThemedText>
        )}
      </PantallaDetalle>
    );
  }

  return escritorio ? (
    <CompararWeb resumen={cesta.datos} lista={cesta.lista} />
  ) : (
    <CompararMovil resumen={cesta.datos} lista={cesta.lista} />
  );
}

function CompararMovil({ resumen, lista }: { resumen: ResumenCesta; lista: ProductoLista[] }) {
  const [vista, setVista] = useState<(typeof vistas)[number]>('unaTienda');
  const t = useT();
  const { completas, incompletas, repartida, productos } = resumen;
  const mejor = completas[0];
  const nombre = (id: string) => lista.find((p) => p.id === id)?.nombre ?? id;
  // «a 650 m» hasta la tienda más cercana de cada cadena desde Mi zona (si hay zona).
  const distancias = useDistancias();
  const distanciaA = (cadena: string) => {
    const d = distancias.get(cadena);
    return d === undefined ? undefined : t.comun.a(formatoDistancia(d));
  };

  return (
    <PantallaDetalle
      pie={
        vista === 'unaTienda' && mejor ? (
          <Boton
            etiqueta={t.comparar.todaEn(nombreCadena(mejor.cadena))}
            onPress={() => router.push({ pathname: '/ruta', params: { cadena: mejor.cadena } })}
          />
        ) : (
          <Boton
            etiqueta={t.comparar.verReparto(repartida.tiendas.length)}
            onPress={() => router.push('/ruta')}
          />
        )
      }>
      {mejor && (
        <Stack.Screen
          options={{
            headerRight: () => (
              <BotonCompartir
                mensaje={t.comparar.compartir(
                  t.lista.nombre,
                  formatoPrecio(mejor.total),
                  nombreCadena(mejor.cadena),
                )}
              />
            ),
          }}
        />
      )}

      <ControlSegmentado
        opciones={vistas}
        etiquetas={t.comparar.vistas}
        seleccionada={vista}
        onCambiar={setVista}
      />

      {vista === 'unaTienda' ? (
        <>
          <View>
            <CabeceraSeccion titulo={t.comparar.tienenToda} />
            {completas.length === 0 && <ThemedText type="pie">{t.comparar.ninguna}</ThemedText>}
            {completas.map((fila, i) => (
              <FilaPrecio
                key={fila.cadena}
                cadena={fila.cadena}
                mejor={i === 0}
                detalle={[t.comparar.deTotal(fila.tiene, productos), distanciaA(fila.cadena)]
                  .filter(Boolean)
                  .join(' · ')}
                valor={formatoPrecio(fila.total)}
                nota={i === 0 ? t.ficha.masBarato : `+${formatoPrecio(fila.diferencia)}`}
              />
            ))}
          </View>

          {incompletas.length > 0 && (
            <View>
              <CabeceraSeccion titulo={t.comparar.lesFalta} />
              {incompletas.map((fila) => (
                <FilaPrecio
                  key={fila.cadena}
                  apagada
                  cadena={fila.cadena}
                  detalle={distanciaA(fila.cadena)}
                  valor={t.comparar.deTotal(fila.tiene, productos)}
                  nota={`${formatoPrecio(fila.total)} · ${textoFalta(t, fila.falta.length)}`}
                />
              ))}
            </View>
          )}

          {mejor && (
            <View>
              <CabeceraSeccion titulo={t.comparar.en(nombreCadena(mejor.cadena))} />
              {Object.entries(mejor.precios).map(([id, precio]) => (
                <FilaDato
                  key={id}
                  etiqueta={mejor.productos[id] ?? nombre(id)}
                  detalle={mejor.formatos[id] && t.comparar.formato(mejor.formatos[id])}
                  valor={precio}
                />
              ))}
            </View>
          )}
        </>
      ) : (
        <>
          <ThemedText type="pie">{textoRepartida(t, resumen)}</ThemedText>
          {repartida.tiendas.map((tienda) => (
            <View key={tienda.cadena}>
              <CabeceraSeccion titulo={t.comparar.en(nombreCadena(tienda.cadena))} />
              {Object.entries(tienda.precios).map(([id, precio]) => (
                <FilaDato
                  key={id}
                  etiqueta={tienda.productos[id] ?? nombre(id)}
                  detalle={tienda.formatos[id] && t.comparar.formato(tienda.formatos[id])}
                  valor={precio}
                />
              ))}
            </View>
          ))}
        </>
      )}
    </PantallaDetalle>
  );
}
