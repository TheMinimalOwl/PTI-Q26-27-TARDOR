import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Boton } from '@/components/boton';
import { CampoTexto } from '@/components/campo-texto';
import { PantallaDetalle } from '@/components/pantalla-detalle';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { cuenta } from '@/data/datos-ejemplo';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

const entrar = () => router.replace('/screens/inicio');

/** A2 · Crear cuenta */
export default function CrearCuenta() {
  const theme = useTheme();
  const t = useT();
  const [correo, setCorreo] = useState(cuenta.correo);
  const [contrasena, setContrasena] = useState('');

  return (
    <PantallaDetalle llenar>
      <ThemedText type="titulo">{t.cuenta.crear}</ThemedText>
      <ThemedText type="cuerpo15" themeColor="textSecondary">
        {t.crearCuenta.texto}
      </ThemedText>

      <CampoTexto
        etiqueta={t.crearCuenta.correo}
        value={correo}
        onChangeText={setCorreo}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <CampoTexto
        etiqueta={t.crearCuenta.contrasena}
        contrasena
        value={contrasena}
        onChangeText={setContrasena}
        placeholder={t.crearCuenta.minimo}
        autoComplete="new-password"
      />

      <Boton etiqueta={t.cuenta.crear} onPress={entrar} />

      <View style={styles.separador}>
        <View style={[styles.linea, { backgroundColor: theme.hairline }]} />
        <ThemedText type="pie">{t.crearCuenta.o}</ThemedText>
        <View style={[styles.linea, { backgroundColor: theme.hairline }]} />
      </View>

      <Boton tipo="secundario" etiqueta={t.crearCuenta.conApple} onPress={entrar} />
      <Boton tipo="secundario" etiqueta={t.crearCuenta.conGoogle} onPress={entrar} />

      <View style={styles.espacio} />

      <ThemedText type="pie" style={styles.legal}>
        {t.crearCuenta.legal[0]}
        <ThemedText type="pie" themeColor="link" style={styles.subrayado}>
          {t.crearCuenta.legal[1]}
        </ThemedText>
        {t.crearCuenta.legal[2]}
        <ThemedText type="pie" themeColor="link" style={styles.subrayado}>
          {t.crearCuenta.legal[3]}
        </ThemedText>
        {t.crearCuenta.legal[4]}
      </ThemedText>
    </PantallaDetalle>
  );
}

const styles = StyleSheet.create({
  separador: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twelve },
  linea: { flex: 1, height: 1 },
  espacio: { flex: 1 },
  legal: { textAlign: 'center' },
  subrayado: { textDecorationLine: 'underline' },
});
