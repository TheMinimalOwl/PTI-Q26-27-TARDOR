import { StyleSheet, View } from 'react-native';

import { Boton } from '@/components/boton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { MasResultados } from '@/data/busqueda';

/** «Cargar más» al final de los resultados de B2/W2 (la API los da de 50 en 50). */
export function BotonCargarMas({ mas }: { mas: MasResultados }) {
  if (!mas.hay) return null;
  return (
    <View style={styles.caja}>
      {mas.error && (
        <ThemedText type="pie">{`No se han podido cargar más productos: ${mas.error}.`}</ThemedText>
      )}
      <Boton
        tipo="secundario"
        etiqueta={mas.cargando ? 'Cargando…' : mas.error ? 'Reintentar' : 'Cargar más'}
        deshabilitado={mas.cargando}
        onPress={mas.cargar}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.three },
});
