import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Boton } from '@/components/boton';
import { PantallaDetalle } from '@/components/pantalla-detalle';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useT } from '@/i18n';

/** A1 · Bienvenida */
export default function Bienvenida() {
  const t = useT();
  return (
    <PantallaDetalle sinCabecera llenar estiloContenido={styles.contenido}>
      <View style={styles.texto}>
        <ThemedText type="display">SuperAhorro</ThemedText>
        <ThemedText type="cuerpo">{t.bienvenida.frase}</ThemedText>
      </View>

      <View style={styles.espacio} />

      <View style={styles.acciones}>
        <Boton etiqueta={t.cuenta.crear} onPress={() => router.push('/crear-cuenta')} />
        <Boton
          tipo="texto"
          etiqueta={t.bienvenida.yaTengo}
          onPress={() => router.push({ pathname: '/crear-cuenta', params: { modo: 'entrar' } })}
        />
        <Boton
          tipo="textoNeutro"
          etiqueta={t.bienvenida.probar}
          onPress={() => router.replace('/screens/inicio')}
        />
      </View>
    </PantallaDetalle>
  );
}

const styles = StyleSheet.create({
  contenido: { paddingTop: 96, paddingHorizontal: Spacing.two },
  texto: { gap: Spacing.three },
  espacio: { flex: 1 },
  acciones: { gap: Spacing.two, paddingBottom: Spacing.two },
});
