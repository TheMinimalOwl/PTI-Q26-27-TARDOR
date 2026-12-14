import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { cuentaApi } from '@/api/cuenta';
import { ErrorApi, textoError } from '@/api/http';
import { Boton } from '@/components/boton';
import { CampoTexto } from '@/components/campo-texto';
import { PantallaDetalle } from '@/components/pantalla-detalle';
import { ThemedText } from '@/components/themed-text';
import { iniciarSesion } from '@/data/estado-sesion';
import { type Textos, useT } from '@/i18n';

const CORREO_VALIDO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Error de /auth/* → frase en el idioma de la interfaz (la API los da solo en castellano). */
function mensajeError(t: Textos, e: unknown) {
  if (!(e instanceof ErrorApi)) return t.crearCuenta.errores.generico;
  switch (e.estado) {
    case 401:
      return t.crearCuenta.errores.credenciales;
    case 409:
      return t.crearCuenta.errores.yaExiste;
    case 429:
      return t.crearCuenta.errores.intentos;
    default:
      return textoError(t, e.message);
  }
}

/**
 * A2 · Crear cuenta, y con `?modo=entrar`, Iniciar sesión (mismo formulario).
 * Llama a /auth/register o /auth/login y guarda el token que devuelve la API.
 */
export default function CrearCuenta() {
  const t = useT();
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
      setError(mensajeError(t, e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <PantallaDetalle llenar>
      <ThemedText type="titulo">{entrar ? t.crearCuenta.entrarTitulo : t.cuenta.crear}</ThemedText>
      <ThemedText type="cuerpo15" themeColor="textSecondary">
        {entrar ? t.crearCuenta.entrarTexto : t.crearCuenta.texto}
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
        autoComplete={entrar ? 'current-password' : 'new-password'}
        onSubmitEditing={() => completo && !enviando && enviar()}
      />

      {error && (
        <ThemedText type="cuerpo15" themeColor="up" accessibilityRole="alert">
          {error}
        </ThemedText>
      )}

      <Boton
        etiqueta={enviando ? t.crearCuenta.enviando : entrar ? t.crearCuenta.entrar : t.cuenta.crear}
        deshabilitado={!completo || enviando}
        onPress={enviar}
      />
      <Boton
        tipo="texto"
        etiqueta={entrar ? t.crearCuenta.noTengo : t.bienvenida.yaTengo}
        onPress={() => {
          setError(null);
          router.setParams({ modo: entrar ? '' : 'entrar' });
        }}
      />

      <View style={styles.espacio} />

      {!entrar && (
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
      )}
    </PantallaDetalle>
  );
}

const styles = StyleSheet.create({
  espacio: { flex: 1 },
  legal: { textAlign: 'center' },
  subrayado: { textDecorationLine: 'underline' },
});
