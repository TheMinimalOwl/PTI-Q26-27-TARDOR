import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { textoError } from '@/api/http';
import { Boton } from '@/components/boton';
import { Cadena } from '@/components/cadena';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCesta } from '@/data/cesta';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatoPrecio } from '@/utils/formato';

/** Tarjeta de Inicio (B1/W1): dónde sale más barata la lista completa y cuánto repartida. */
export function ResumenLista({ relleno = Spacing.three }: { relleno?: number }) {
  const theme = useTheme();
  const t = useT();
  const cesta = useCesta();
  const productos = cesta.lista.length;

  return (
    <View style={[styles.resumen, { backgroundColor: theme.surface, padding: relleno }]}>
      <ThemedText type="pieMedio" themeColor="textSecondary">
        {`${t.lista.nombre} · ${t.comun.productos(productos)}`}
      </ThemedText>
      <Contenido cesta={cesta} productos={productos} />
    </View>
  );
}

function Contenido({ cesta, productos }: { cesta: ReturnType<typeof useCesta>; productos: number }) {
  const t = useT();
  if (productos === 0) {
    return (
      <>
        <ThemedText type="cuerpo15">{t.resumen.vacia}</ThemedText>
        <Boton etiqueta={t.resumen.buscarProductos} onPress={() => router.push('/screens/buscar')} />
      </>
    );
  }
  if (cesta.estado === 'cargando') {
    return <ThemedText type="cuerpo15">{t.resumen.comparando}</ThemedText>;
  }
  if (cesta.estado === 'error') {
    return (
      <>
        <ThemedText type="cuerpo15">{`${textoError(t, cesta.mensaje)}. ${t.errores.pista}`}</ThemedText>
        <Boton tipo="secundario" etiqueta={t.comun.reintentar} onPress={cesta.reintentar} />
      </>
    );
  }

  const { completas, repartida } = cesta.datos;
  const mejor = completas[0];
  const reparto = t.comparar.repartidaEn(repartida.tiendas.length, formatoPrecio(repartida.total));
  const ahorro =
    repartida.ahorro && repartida.ahorro > 0 ? t.resumen.menos(formatoPrecio(repartida.ahorro)) : '';

  return (
    <>
      <View style={styles.mejor}>
        {mejor ? (
          <>
            <View style={styles.donde}>
              <ThemedText type="cuerpo15">{t.resumen.completaEn}</ThemedText>
              <Cadena id={mejor.cadena} />
            </View>
            <ThemedText type="precio34">{formatoPrecio(mejor.total)}</ThemedText>
          </>
        ) : (
          <ThemedText type="cuerpo15">{t.resumen.ninguna}</ThemedText>
        )}
        <ThemedText type="pie">{reparto + ahorro}</ThemedText>
      </View>
      <Boton etiqueta={t.resumen.comparar} onPress={() => router.push('/comparar')} />
    </>
  );
}

const styles = StyleSheet.create({
  resumen: { gap: Spacing.twelve, borderRadius: Radius.surface },
  mejor: { gap: Spacing.one },
  donde: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, flexWrap: 'wrap' },
});
