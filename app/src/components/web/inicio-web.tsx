import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { CampoIrABuscar } from '@/components/campo-busqueda';
import { Icono } from '@/components/icono';
import { ResumenLista } from '@/components/resumen-lista';
import { ThemedText } from '@/components/themed-text';
import { PaginaWeb } from '@/components/web/pagina-web';
import { Cadenas, Spacing } from '@/constants/theme';
import { useZona } from '@/data/estado-zona';
import { useT } from '@/i18n';
import { enumerar } from '@/utils/formato';

/** W1 · Inicio a 1440: buscador grande y resumen de la lista. Las bajadas de la semana eran de
 * los datos de prueba (la API aún no las calcula) y se han quitado. */
export function InicioWeb() {
  const t = useT();
  const { zona } = useZona();
  return (
    <PaginaWeb>
      <View style={styles.cabecera}>
        <View style={styles.buscar}>
          <ThemedText type="display">{t.inicio.tituloWeb(zona?.nombre)}</ThemedText>
          <ThemedText type="cuerpo" themeColor="textSecondary">
            {t.inicio.leidos(Cadenas.length, enumerar(Cadenas.map((c) => c.nombre), t.comun.y))}
          </ThemedText>
          <View style={styles.aire} />
          <CampoIrABuscar />
          <View style={styles.preguntar}>
            <Icono nombre="preguntar" size={20} themeColor="textSecondary" />
            <ThemedText type="cuerpo15" themeColor="textSecondary">
              {t.inicio.duda}
            </ThemedText>
            <Pressable accessibilityRole="link" onPress={() => router.push('/preguntar')}>
              <ThemedText type="cuerpo15" themeColor="link" style={styles.subrayado}>
                {t.inicio.preguntaEjemplo}
              </ThemedText>
            </Pressable>
          </View>
        </View>
        <View style={styles.resumen}>
          <ResumenLista relleno={Spacing.four} />
        </View>
      </View>

    </PaginaWeb>
  );
}

const styles = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.four },
  buscar: { width: 690, maxWidth: '58%', gap: Spacing.twelve, paddingTop: Spacing.four },
  aire: { height: Spacing.two },
  preguntar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingVertical: Spacing.twelve,
  },
  resumen: { flex: 1 },
  subrayado: { textDecorationLine: 'underline' },
});
