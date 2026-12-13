import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { cuentaApi } from '@/api/cuenta';
import { ErrorApi } from '@/api/http';
import { Boton } from '@/components/boton';
import { CampoTexto } from '@/components/campo-texto';
import { PantallaDetalle } from '@/components/pantalla-detalle';
import { ThemedText } from '@/components/themed-text';
import { iniciarSesion } from '@/data/estado-sesion';

const CORREO_VALIDO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * A2 · Crear cuenta, y con `?modo=entrar`, Iniciar sesión (mismo formulario).
 * Llama a /auth/register o /auth/login y guarda el token que devuelve la API.
 */
export default function CrearCuenta() {
  const { modo } = useLocalSearchParams<{ modo?: string }>();
  const entrar = modo === 'entrar';
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const correoLimpio = correo.trim();
  const completo = CORREO_VALIDO.test(correoLimpio) && contrasena.length >= 8;

  const enviar = async () => {
    setEnviando(true);
    setError(null);
    try {
      const token = entrar
        ? await cuentaApi.entrar(correoLimpio, contrasena)
        : await cuentaApi.registrar(correoLimpio, contrasena);
      iniciarSesion(token);
      router.replace('/screens/inicio');
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo completar. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <PantallaDetalle llenar>
      <ThemedText type="titulo">{entrar ? 'Iniciar sesión' : 'Crear cuenta'}</ThemedText>
      <ThemedText type="cuerpo15" themeColor="textSecondary">
        {entrar
          ? 'Recupera tu lista en cualquier dispositivo.'
          : 'Guarda tu lista y recibe avisos cuando baje un producto.'}
      </ThemedText>

      <CampoTexto
        etiqueta="Correo electrónico"
        value={correo}
        onChangeText={setCorreo}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <CampoTexto
        etiqueta="Contraseña"
        contrasena
        value={contrasena}
        onChangeText={setContrasena}
        placeholder="Mínimo 8 caracteres"
        autoComplete={entrar ? 'current-password' : 'new-password'}
        onSubmitEditing={() => completo && !enviando && enviar()}
      />

      {error && (
        <ThemedText type="cuerpo15" themeColor="up" accessibilityRole="alert">
          {error}
        </ThemedText>
      )}

      <Boton
        etiqueta={enviando ? 'Un momento…' : entrar ? 'Entrar' : 'Crear cuenta'}
        deshabilitado={!completo || enviando}
        onPress={enviar}
      />
      <Boton
        tipo="texto"
        etiqueta={entrar ? 'No tengo cuenta: crear una' : 'Ya tengo cuenta'}
        onPress={() => {
          setError(null);
          router.setParams({ modo: entrar ? '' : 'entrar' });
        }}
      />

      <View style={styles.espacio} />

      {!entrar && (
        <ThemedText type="pie" style={styles.legal}>
          Al crear la cuenta aceptas las{' '}
          <ThemedText type="pie" themeColor="link" style={styles.subrayado}>
            condiciones de uso
          </ThemedText>{' '}
          y la{' '}
          <ThemedText type="pie" themeColor="link" style={styles.subrayado}>
            política de privacidad
          </ThemedText>
          .
        </ThemedText>
      )}
    </PantallaDetalle>
  );
}

const styles = StyleSheet.create({
  espacio: { flex: 1 },
  legal: { textAlign: 'center' },
  subrayado: { textDecorationLine: 'underline' },
});
