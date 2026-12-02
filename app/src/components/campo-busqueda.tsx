import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icono } from '@/components/icono';
import { ThemedText } from '@/components/themed-text';
import { Fonts, SinContornoWeb, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

type Props = {
  /** Sin onChangeText es un acceso que abre la búsqueda. */
  onPress?: () => void;
  valor?: string;
  onChangeText?: (texto: string) => void;
  /** Intro (o «buscar» en el teclado del móvil). */
  onSubmit?: (texto: string) => void;
  autoFocus?: boolean;
};

/** Vacío ofrece escanear; escrito ofrece borrar. En Android, píldora de M3; en web, anillo de foco. */
export function CampoBusqueda({ onPress, valor, onChangeText, onSubmit, autoFocus }: Props) {
  const theme = useTheme();
  const t = useT();
  const placeholder = t.buscar.placeholder;
  const [foco, setFoco] = useState(false);
  const estilo = [
    styles.campo,
    { backgroundColor: theme.backgroundElement },
    Platform.OS === 'android' && styles.android,
    Platform.OS === 'web' && { borderColor: foco ? theme.focus : 'transparent' },
  ];

  if (!onChangeText) {
    return (
      <Pressable accessibilityRole="search" onPress={onPress} style={estilo}>
        <Icono nombre="buscar" size={20} themeColor="textSecondary" />
        <ThemedText type="cuerpo" themeColor="textSecondary" style={styles.texto} numberOfLines={1}>
          {placeholder}
        </ThemedText>
        <Icono nombre="codigo" size={22} themeColor="textSecondary" />
      </Pressable>
    );
  }

  return (
    <View style={estilo}>
      <Icono nombre="buscar" size={20} themeColor="textSecondary" />
      <TextInput
        value={valor}
        onChangeText={onChangeText}
        autoFocus={autoFocus}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        returnKeyType="search"
        onSubmitEditing={onSubmit && (() => onSubmit(valor ?? ''))}
        accessibilityLabel={t.buscar.campo}
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        style={[styles.texto, styles.entrada, { color: theme.text }]}
      />
      {valor ? (
        <Pressable accessibilityLabel={t.buscar.borrar} hitSlop={12} onPress={() => onChangeText('')}>
          <Icono nombre="cerrar" size={20} themeColor="textSecondary" />
        </Pressable>
      ) : (
        <Icono nombre="codigo" size={22} themeColor="textSecondary" />
      )}
    </View>
  );
}

/** Abre Buscar con lo escrito (o vacío, para escribir allí). */
export function abrirBuscar(texto = '') {
  const q = texto.trim();
  router.push(q ? { pathname: '/screens/buscar', params: { q } } : '/screens/buscar');
}

/**
 * Campo de verdad fuera de Buscar (inicio y menú de la web): se escribe aquí y con Intro abre
 * Buscar con ese texto. Antes era un botón que abría Buscar con una consulta de ejemplo, y lo
 * que se tecleaba en inicio se perdía.
 */
export function CampoIrABuscar() {
  const [texto, setTexto] = useState('');
  return <CampoBusqueda valor={texto} onChangeText={setTexto} onSubmit={abrirBuscar} />;
}

const styles = StyleSheet.create({
  campo: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.twelve,
    borderRadius: Radius.surface,
    borderWidth: Platform.OS === 'web' ? 2 : 0,
    borderColor: 'transparent',
  },
  android: { borderRadius: Radius.pill, paddingHorizontal: Spacing.three },
  texto: { flex: 1 },
  entrada: { fontFamily: Fonts.sans, fontSize: 17, padding: 0, ...SinContornoWeb },
});
