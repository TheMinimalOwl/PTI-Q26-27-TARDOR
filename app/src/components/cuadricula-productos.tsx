import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Cadena } from '@/components/cadena';
import { FotoProducto } from '@/components/foto-producto';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { ProductoCatalogo } from '@/data/datos-ejemplo';
import { useTheme } from '@/hooks/use-theme';
import { formatoPrecio } from '@/utils/formato';
import { useT } from '@/i18n';

/** Ancho mínimo de una tarjeta: 2 columnas en un móvil, 4-5 en la web ancha. */
const ANCHO_MINIMO = 160;
const HUECO = Spacing.three;

/**
 * Resultados de Buscar en cuadrícula: foto (de momento, el hueco con el formato), nombre,
 * precio y cadena. Las columnas salen del ancho disponible.
 */
export function CuadriculaProductos({
  productos,
  cargando,
}: {
  productos: ProductoCatalogo[];
  /** Mientras llega la primera página: tarjetas vacías. */
  cargando?: boolean;
}) {
  const theme = useTheme();
  const [ancho, setAncho] = useState(0);
  const columnas = Math.max(2, Math.floor((ancho + HUECO) / (ANCHO_MINIMO + HUECO)));
  const anchoTarjeta = ancho > 0 ? (ancho - HUECO * (columnas - 1)) / columnas : 0;

  return (
    <View style={styles.rejilla} onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
      {anchoTarjeta > 0 &&
        (cargando
          ? Array.from({ length: columnas * 2 }, (_, i) => (
              <View
                key={i}
                style={[styles.vacia, { width: anchoTarjeta, backgroundColor: theme.backgroundElement }]}
              />
            ))
          : productos.map((p) => <TarjetaProducto key={p.id} producto={p} ancho={anchoTarjeta} />))}
    </View>
  );
}

function TarjetaProducto({ producto, ancho }: { producto: ProductoCatalogo; ancho: number }) {
  const theme = useTheme();
  const t = useT();
  const varias = producto.cadenasCon > 1;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${producto.nombre}, ${formatoPrecio(producto.precio)}`}
      onPress={() => router.push({ pathname: '/producto/[id]', params: { id: producto.id } })}
      style={({ pressed }) => [styles.tarjeta, { width: ancho, opacity: pressed ? 0.7 : 1 }]}>
      <FotoProducto formato={producto.formato} foto={producto.foto} tamano="fluido" />
      <View style={styles.precio}>
        {varias && <ThemedText type="pie">{t.buscar.desde}</ThemedText>}
        <ThemedText type="precio17">{formatoPrecio(producto.precio)}</ThemedText>
      </View>
      <ThemedText type="pie">{producto.precioUnidad}</ThemedText>
      <ThemedText type="cuerpo15Medio" numberOfLines={2} style={styles.nombre}>
        {producto.nombre}
      </ThemedText>
      {producto.bajada ? (
        <ThemedText type="pie" style={{ color: theme.down }}>
          {t.buscar.baja(formatoPrecio(producto.bajada))}
        </ThemedText>
      ) : null}
      <Cadena id={producto.cadena} pequena />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: HUECO, paddingTop: Spacing.two },
  vacia: { aspectRatio: 0.7, borderRadius: 8 },
  tarjeta: { gap: Spacing.one, paddingBottom: Spacing.two },
  precio: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.one, paddingTop: Spacing.one },
  // Dos líneas siempre, para que las tarjetas de una fila queden alineadas.
  nombre: { minHeight: 40 },
});
