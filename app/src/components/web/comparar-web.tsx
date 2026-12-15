import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { ResumenCesta } from '@/api/adaptadores';
import { Boton } from '@/components/boton';
import { Cadena } from '@/components/cadena';
import { FotoProducto } from '@/components/foto-producto';
import { ThemedText } from '@/components/themed-text';
import { PaginaWeb } from '@/components/web/pagina-web';
import { Celda, FilaTabla, PrecioCelda, TituloColumna } from '@/components/web/tabla';
import { Cadenas, Spacing } from '@/constants/theme';
import { textoFalta } from '@/data/cesta';
import { type ProductoLista } from '@/data/datos-ejemplo';
import { useT } from '@/i18n';
import { formatoPrecio, nombreCadena } from '@/utils/formato';

const ANCHO_CADENA = 100;

type Props = { resumen: ResumenCesta; lista: ProductoLista[] };

/** W4 · Comparar cesta a 1440: cada producto en cada cadena, totales y la opción de repartir. */
export function CompararWeb({ resumen, lista }: Props) {
  const { completas, incompletas, repartida, productos } = resumen;
  const cestas = [...completas, ...incompletas];
  // Columnas: las 8 cadenas en su orden fijo y después las que la API traiga y la app no conozca.
  const columnas = [
    ...Cadenas.map((c) => c.id as string),
    ...cestas.map((c) => c.cadena).filter((c) => !Cadenas.some((x) => x.id === c)),
  ];
  const cestaDe = (cadena: string) => cestas.find((c) => c.cadena === cadena);
  const mejor = completas[0];
  const t = useT();

  return (
    <PaginaWeb>
      <View>
        <ThemedText type="display">{t.comparar.titulo}</ThemedText>
        <ThemedText type="cuerpo15" themeColor="textSecondary">
          {`${t.lista.nombre} · ${t.comun.productos(lista.length)} · ${t.inicio.preciosHoy}`}
        </ThemedText>
      </View>

      <View>
        <FilaTabla cabecera>
          <Celda cabecera>
            <TituloColumna>{t.ficha.columnaProducto}</TituloColumna>
          </Celda>
          {columnas.map((c) => (
            <Celda key={c} cabecera derecha ancho={ANCHO_CADENA}>
              <Cadena id={c} pequena />
            </Celda>
          ))}
        </FilaTabla>

        {lista.map((p) => {
          const precios = columnas.map((c) => cestaDe(c)?.precios[p.id]);
          // Una sola cadena resaltada por producto: la del reparto (en un empate, la que tiene
          // más productos de la lista, para hacer menos viajes).
          const elegida = repartida.donde[p.id];
          return (
            <FilaTabla key={p.id}>
              <Celda>
                <FotoProducto formato={p.formato} foto={p.foto} tamano={80} />
                <View style={styles.texto}>
                  <ThemedText type="cuerpo15Medio">{p.nombre}</ThemedText>
                  <ThemedText type="pie">
                    {p.cantidad > 1 ? `${p.cantidad} × ${p.formato}` : p.formato}
                  </ThemedText>
                </View>
              </Celda>
              {precios.map((precio, i) => {
                const esMejor = precio !== undefined && columnas[i] === elegida;
                return (
                  <Celda key={columnas[i]} derecha ancho={ANCHO_CADENA} mejor={esMejor}>
                    <PrecioCelda
                      texto={precio !== undefined ? formatoPrecio(precio) : undefined}
                      mejor={esMejor}
                      nota={
                        cestaDe(columnas[i])?.formatos[p.id]
                          ? t.comparar.formato(cestaDe(columnas[i])!.formatos[p.id])
                          : undefined
                      }
                    />
                  </Celda>
                );
              })}
            </FilaTabla>
          );
        })}

        <FilaTabla total>
          <Celda>
            <ThemedText type="titular">{t.comparar.total}</ThemedText>
          </Celda>
          {columnas.map((c) => {
            const cesta = cestaDe(c);
            const completa = cesta && cesta.falta.length === 0;
            const esMejor = mejor?.cadena === c;
            return (
              <Celda key={c} derecha ancho={ANCHO_CADENA} mejor={esMejor}>
                {completa ? (
                  <ThemedText type="precio17" themeColor={esMejor ? 'onTint' : 'text'}>
                    {formatoPrecio(cesta.total)}
                  </ThemedText>
                ) : (
                  // Cesta incompleta: «x de 5» en vez del total, que engañaría.
                  <View style={styles.incompleta}>
                    <ThemedText type="pie">—</ThemedText>
                    <ThemedText type="nota">
                      {textoFalta(t, cesta ? cesta.falta.length : productos)}
                    </ThemedText>
                  </View>
                )}
              </Celda>
            );
          })}
        </FilaTabla>
      </View>

      <View style={styles.resumen}>
        <View style={styles.bloque}>
          <ThemedText type="pieMedio" themeColor="textSecondary">
            {t.comparar.todoEnUna}
          </ThemedText>
          {mejor ? (
            <View style={styles.donde}>
              <ThemedText type="precio22" themeColor="text">
                {formatoPrecio(mejor.total)}
              </ThemedText>
              <ThemedText type="cuerpo15" themeColor="textSecondary">
                {t.ficha.en}
              </ThemedText>
              <Cadena id={mejor.cadena} />
            </View>
          ) : (
            <ThemedText type="cuerpo15">{t.resumen.ninguna}</ThemedText>
          )}
        </View>
        <View style={styles.bloque}>
          <ThemedText type="pieMedio" themeColor="textSecondary">
            {t.comparar.repartidaEnTiendas(repartida.tiendas.length)}
          </ThemedText>
          <ThemedText type="precio22" themeColor="text">
            {formatoPrecio(repartida.total)}
          </ThemedText>
          {repartida.ahorro !== null && repartida.ahorro > 0 && (
            <ThemedText type="pie">
              {t.comparar.ahorras(formatoPrecio(repartida.ahorro), repartida.tiendas.length)}
            </ThemedText>
          )}
        </View>
        <View style={styles.espacio} />
        {mejor ? (
          <Boton
            etiqueta={t.comparar.todaEn(nombreCadena(mejor.cadena))}
            onPress={() => router.push({ pathname: '/ruta', params: { cadena: mejor.cadena } })}
          />
        ) : (
          <Boton etiqueta={t.comparar.verRepartoTiendas} onPress={() => router.push('/ruta')} />
        )}
      </View>
    </PaginaWeb>
  );
}

const styles = StyleSheet.create({
  texto: { flex: 1, gap: 2 },
  incompleta: { alignItems: 'flex-end' },
  resumen: { flexDirection: 'row', alignItems: 'center', gap: Spacing.four },
  bloque: { width: 384, gap: Spacing.one },
  donde: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  espacio: { flex: 1 },
});
