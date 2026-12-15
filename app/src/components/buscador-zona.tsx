import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icono } from '@/components/icono';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, SinContornoWeb, Spacing } from '@/constants/theme';
import { buscarZonas, type Zona } from '@/data/tiendas';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { hapticaPulsar } from '@/utils/haptica';

type Props = {
  onElegir: (zona: Zona) => void;
  placeholder?: string;
  autoFocus?: boolean;
};

/**
 * Elegir la zona a mano (Mi zona sin GPS y F2 de Ruta): barrios de Barcelona, municipios y
 * códigos postales de la lista local. No consulta ningún servicio.
 */
export function BuscadorZona({ onElegir, placeholder: propio, autoFocus }: Props) {
  const theme = useTheme();
  const t = useT();
  const placeholder = propio ?? t.zona.placeholder;
  const [texto, setTexto] = useState('');
  const [foco, setFoco] = useState(false);
  const resultados = buscarZonas(texto);
  const android = Platform.OS === 'android';

  const elegir = (zona: Zona) => {
    hapticaPulsar();
    setTexto('');
    onElegir(zona);
  };

  return (
    <View style={styles.raiz}>
      <View
        style={[
          styles.campo,
          { backgroundColor: android ? theme.backgroundElement : theme.surface },
          android && styles.campoM3,
          foco && { borderColor: theme.focus, borderWidth: 2 },
        ]}>
        <Icono nombre="buscar" size={20} themeColor="textSecondary" />
        <TextInput
          value={texto}
          onChangeText={setTexto}
          onFocus={() => setFoco(true)}
          onBlur={() => setFoco(false)}
          onSubmitEditing={() => resultados[0] && elegir(resultados[0])}
          placeholder={placeholder}
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel={placeholder}
          autoFocus={autoFocus}
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.entrada, { color: theme.text }]}
        />
      </View>

      {texto.trim().length >= 2 && (
        <View style={[styles.resultados, !android && { backgroundColor: theme.surface }]}>
          {resultados.length === 0 ? (
            <ThemedText type="pie" style={styles.vacio}>
              {t.zona.noEncontrada(texto.trim())}
            </ThemedText>
          ) : (
            resultados.map((z, i) => (
              <Pressable
                key={`${z.nombre}-${z.detalle}-${i}`}
                accessibilityRole="button"
                android_ripple={{ color: theme.backgroundSelected }}
                onPress={() => elegir(z)}
                style={[
                  styles.fila,
                  !android && i < resultados.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: theme.hairline,
                  },
                ]}>
                <ThemedText type="cuerpo">{z.nombre}</ThemedText>
                {z.detalle ? <ThemedText type="pie">{z.detalle}</ThemedText> : null}
              </Pressable>
            ))
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { gap: Spacing.two },
  campo: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.twelve,
    borderRadius: Radius.surface,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  campoM3: { height: 56, borderRadius: Radius.pill, paddingHorizontal: Spacing.three },
  entrada: { flex: 1, fontFamily: Fonts.sans, fontSize: 17, padding: 0, ...SinContornoWeb },
  resultados: { borderRadius: Radius.surface, overflow: 'hidden' },
  fila: { minHeight: 56, justifyContent: 'center', paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  vacio: { padding: Spacing.three },
});
