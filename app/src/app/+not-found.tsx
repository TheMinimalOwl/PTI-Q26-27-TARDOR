import { router, Stack, usePathname } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EstadoVacio } from '@/components/estado-vacio';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAltoMenuWeb } from '@/hooks/use-web';
import { useT } from '@/i18n';

/**
 * 404: cualquier dirección que no es una pantalla de la app (un enlace viejo, una URL mal
 * escrita). En la web nginx devuelve index.html para todo y es el router el que llega aquí.
 */
export default function NoEncontrada() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const altoMenuWeb = useAltoMenuWeb();
  const ruta = usePathname();
  const t = useT();

  return (
    <View
      style={[
        styles.raiz,
        { backgroundColor: theme.background, paddingTop: insets.top + altoMenuWeb + Spacing.five },
      ]}>
      <Stack.Screen options={{ title: t.noEncontrada.titulo }} />
      <View style={styles.columna}>
        <ThemedText type="pie">Error 404</ThemedText>
        <EstadoVacio
          titulo={t.noEncontrada.cabecera}
          texto={t.noEncontrada.texto(ruta)}
          accion={{ etiqueta: t.noEncontrada.inicio, onPress: () => router.replace('/'), principal: true }}
        />
        <Pressable
          accessibilityRole="link"
          onPress={() => router.replace('/screens/buscar')}
          style={styles.enlace}>
          <ThemedText type="cuerpo15" themeColor="link" style={styles.subrayado}>
            {t.noEncontrada.buscar}
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1, paddingHorizontal: Spacing.three, alignItems: 'center' },
  columna: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.two },
  enlace: { minHeight: 44, justifyContent: 'center' },
  subrayado: { textDecorationLine: 'underline' },
});
