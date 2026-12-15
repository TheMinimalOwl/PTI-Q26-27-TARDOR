import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { formatoPrecio } from '@/utils/formato';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

type Props = {
  valores: number[];
  /** Precios con línea guía y etiqueta a la derecha (el máximo y el mínimo del periodo). */
  guias: number[];
  /** Tres etiquetas del eje: inicio, mitad y final ('' para no repetir una). */
  eje: [string, string, string];
  maximo: { precio: number; mes: string };
  alto: number;
};

const ANCHO_ETIQUETAS = 52;
const ANCHO_ANOTACION = 150;
const MARGEN_SUPERIOR = 34;
const MARGEN_INFERIOR = 44;
const GROSOR = 2;

/** Una línea, sin relleno, con el máximo anotado. Dibujada con Views para no añadir librerías. */
export function GraficaPrecio({ valores, guias, eje, maximo, alto }: Props) {
  const theme = useTheme();
  const t = useT();
  const [ancho, setAncho] = useState(0);
  const anchoLinea = Math.max(ancho - ANCHO_ETIQUETAS, 0);

  // Escala ajustada a los precios, con aire arriba y abajo: un cambio de céntimos se ve y un
  // precio estable queda en medio, no pegado al borde.
  const suelo = Math.min(...valores, ...guias);
  const techo = Math.max(...valores, ...guias);
  const aire = Math.max((techo - suelo) * 0.2, techo * 0.05, 0.01);
  const min = suelo - aire;
  const max = techo + aire;
  const alturaUtil = alto - MARGEN_SUPERIOR - MARGEN_INFERIOR;
  const y = (v: number) => MARGEN_SUPERIOR + ((max - v) / (max - min)) * alturaUtil;
  const variaciones = techo - suelo >= 0.005;
  const x = (i: number) => (i / (valores.length - 1)) * anchoLinea;
  const base = alto - 24;
  const iMax = valores.indexOf(Math.max(...valores));

  return (
    <View
      accessible
      accessibilityLabel={t.evolucion.grafica(
        formatoPrecio(maximo.precio),
        maximo.mes,
        formatoPrecio(valores[valores.length - 1]),
      )}
      onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
      style={{ height: alto }}>
      {ancho > 0 && (
        <>
          {guias.map((g) => (
            <View
              key={g}
              style={[
                styles.guia,
                { top: y(g), width: anchoLinea, backgroundColor: theme.hairline },
              ]}>
              <ThemedText
                type="nota"
                numberOfLines={1}
                style={[styles.etiquetaGuia, { left: anchoLinea + 6 }]}>
                {formatoPrecio(g)}
              </ThemedText>
            </View>
          ))}
          <View
            style={[styles.guia, { top: base, width: anchoLinea, backgroundColor: theme.hairline }]}
          />

          {valores.slice(1).map((v, i) => {
            const x1 = x(i);
            const y1 = y(valores[i]);
            const dx = x(i + 1) - x1;
            const dy = y(v) - y1;
            const largo = Math.hypot(dx, dy);
            return (
              <View
                key={i}
                style={[
                  styles.tramo,
                  {
                    left: x1 + dx / 2 - largo / 2,
                    top: y1 + dy / 2 - GROSOR / 2,
                    width: largo + GROSOR / 2,
                    backgroundColor: theme.icon,
                    transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
                  },
                ]}
              />
            );
          })}

          {/* El máximo solo se anota si el precio ha cambiado. La etiqueta va encima del punto
              (debajo si no cabe) y sin salirse por los lados. */}
          {variaciones && (
            <>
              <View
                style={[
                  styles.punto,
                  { left: x(iMax) - 4, top: y(maximo.precio) - 4, backgroundColor: theme.icon },
                ]}
              />
              <ThemedText
                type="nota"
                themeColor="text"
                numberOfLines={1}
                style={[
                  styles.anotacion,
                  {
                    left: Math.min(
                      Math.max(x(iMax) - ANCHO_ANOTACION / 2, 0),
                      anchoLinea - ANCHO_ANOTACION,
                    ),
                    top: y(maximo.precio) - 22 < 0 ? y(maximo.precio) + 8 : y(maximo.precio) - 22,
                  },
                ]}>
                {`Máximo: ${formatoPrecio(maximo.precio)} · ${maximo.mes}`}
              </ThemedText>
            </>
          )}

          <ThemedText type="nota" style={[styles.eje, { top: base + 6, left: 0 }]}>
            {eje[0]}
          </ThemedText>
          <ThemedText
            type="nota"
            style={[styles.eje, styles.centro, { top: base + 6, left: anchoLinea / 2 - 30 }]}>
            {eje[1]}
          </ThemedText>
          <ThemedText
            type="nota"
            style={[styles.eje, styles.derecha, { top: base + 6, left: anchoLinea - 60 }]}>
            {eje[2]}
          </ThemedText>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  guia: { position: 'absolute', left: 0, height: 1 },
  etiquetaGuia: { position: 'absolute', top: -7, width: ANCHO_ETIQUETAS - 6 },
  tramo: { position: 'absolute', height: GROSOR, borderRadius: GROSOR },
  punto: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
  anotacion: { position: 'absolute', width: ANCHO_ANOTACION, textAlign: 'center' },
  eje: { position: 'absolute', width: 60 },
  centro: { textAlign: 'center' },
  derecha: { textAlign: 'right' },
});
