import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { esIdApi } from '@/api/cliente';
import { textoError } from '@/api/http';
import type { FuenteRespuesta } from '@/api/rag';
import { Aviso } from '@/components/aviso';
import { Cadena } from '@/components/cadena';
import { FilaPrecio } from '@/components/fila-precio';
import { Icono } from '@/components/icono';
import { ThemedText } from '@/components/themed-text';
import { Celda, FilaTabla, TituloColumna } from '@/components/web/tabla';
import { Fonts, SinContornoWeb, MaxContentWidth, Radius, Spacing, Web } from '@/constants/theme';
import { usePreguntar, type Mensaje } from '@/data/preguntar';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatoPrecio, formatoPrecioUnidad } from '@/utils/formato';

type Props = {
  /** D2 forzado (`?sinConexion=1`): sin conversación, solo el aviso y la pista. */
  sinConexion?: boolean;
  /** Espacio extra abajo (la barra de pestañas cuando va dentro de Buscar). */
  margenInferior?: number;
  /** W5: columna de lectura de 720 con título, tablas y el campo debajo de la conversación. */
  escritorio?: boolean;
};

/** D1 · Preguntar. Las respuestas no van en burbuja: son texto y filas normales. */
export function VistaPreguntar({ sinConexion: forzar = false, margenInferior = 0, escritorio }: Props) {
  const conversacion = usePreguntar(forzar);
  const { mensajes, sinConexion } = conversacion;
  const t = useT();

  const contenido = (
    <>
      {escritorio && (
        <View style={styles.titulo}>
          <ThemedText type="display">{t.preguntar.titulo}</ThemedText>
          <ThemedText type="cuerpo15" themeColor="textSecondary">
            {t.preguntar.subtitulo}
          </ThemedText>
        </View>
      )}
      {sinConexion ? (
        <>
          <Aviso
            icono="sinConexion"
            titulo={t.preguntar.sinConexion.titulo}
            texto={t.preguntar.sinConexion.texto}
            accion={{ etiqueta: t.comun.reintentar, onPress: conversacion.reintentarConexion }}
          />
          <Pista />
        </>
      ) : (
        <>
          {mensajes.length === 0 && <Pista />}
          {mensajes.map((m) => (
            <View key={m.id} style={styles.intercambio}>
              <Burbuja texto={m.pregunta} />
              <RespuestaMensaje
                mensaje={m}
                escritorio={escritorio}
                onReintentar={() => conversacion.enviar(m.pregunta)}
              />
            </View>
          ))}
        </>
      )}
    </>
  );

  const campo = (
    <CampoPregunta
      deshabilitado={sinConexion || conversacion.ocupado}
      onEnviar={conversacion.enviar}
    />
  );

  if (escritorio) {
    return (
      <View style={styles.columnaWeb}>
        {contenido}
        <View style={styles.campoWeb}>{campo}</View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.raiz}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.raiz}
        contentContainerStyle={styles.contenido}
        keyboardDismissMode="interactive">
        <View style={styles.columna}>{contenido}</View>
      </ScrollView>
      <BarraEscribir margenInferior={margenInferior}>{campo}</BarraEscribir>
    </KeyboardAvoidingView>
  );
}

function Pista() {
  const t = useT();
  return (
    <View style={styles.pista}>
      <ThemedText type="titular">{t.preguntar.vacio.titulo}</ThemedText>
      <ThemedText type="cuerpo15" themeColor="textSecondary">
        {t.preguntar.vacio.texto}
      </ThemedText>
      {/* El asistente contesta en castellano: en los otros idiomas se avisa. */}
      {t.preguntar.avisoIdioma ? <ThemedText type="pie">{t.preguntar.avisoIdioma}</ThemedText> : null}
    </View>
  );
}

function Burbuja({ texto }: { texto: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.burbuja, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="cuerpo15">{texto}</ThemedText>
    </View>
  );
}

function RespuestaMensaje({
  mensaje,
  escritorio,
  onReintentar,
}: {
  mensaje: Mensaje;
  escritorio?: boolean;
  onReintentar: () => void;
}) {
  const t = useT();
  if (mensaje.estado === 'error') {
    return (
      <Aviso
        icono="alerta"
        titulo={t.preguntar.errorTitulo}
        texto={mensaje.error ? textoError(t, mensaje.error) : t.preguntar.errorTexto}
        accion={{ etiqueta: t.comun.reintentar, onPress: onReintentar }}
      />
    );
  }
  if (mensaje.estado === 'esperando') {
    return mensaje.parcial ? (
      <ThemedText type="cuerpo">{mensaje.parcial}</ThemedText>
    ) : (
      <ThemedText type="pie">{t.preguntar.buscando}</ThemedText>
    );
  }

  const r = mensaje.respuesta!;
  return (
    <View style={styles.respuesta}>
      <ThemedText type="cuerpo">{r.texto}</ThemedText>
      {r.abstenida && (
        <ThemedText type="pie">{t.preguntar.abstenida}</ThemedText>
      )}
      {r.fuentes.length > 0 && <Fuentes fuentes={r.fuentes} escritorio={escritorio} />}
      {r.avisos.length > 0 && (
        <ThemedText type="nota">{t.preguntar.revisa(r.avisos.join(' '))}</ThemedText>
      )}
      <ThemedText type="nota">{t.preguntar.fuente}</ThemedText>
    </View>
  );
}

/**
 * Productos citados. El asistente lee el catálogo de la API, así que sus ids son los de la API y
 * abren la ficha; un id que no lo sea (índice local del asistente) abre Buscar con el nombre.
 */
function Fuentes({ fuentes, escritorio }: { fuentes: FuenteRespuesta[]; escritorio?: boolean }) {
  const t = useT();
  const abrir = (f: FuenteRespuesta) =>
    esIdApi(f.id)
      ? router.push({ pathname: '/producto/[id]', params: { id: f.id } })
      : router.push({ pathname: '/screens/buscar', params: { q: f.nombre } });

  if (!escritorio) {
    return (
      <View>
        {fuentes.map((f) => (
          <Pressable key={f.id} accessibilityRole="link" onPress={() => abrir(f)}>
            <FilaPrecio
              cadena={f.cadena}
              detalle={f.nombre}
              valor={f.precio != null ? formatoPrecio(f.precio) : undefined}
              nota={formatoPrecioUnidad(f.precioUnidad, f.unidad) || undefined}
            />
          </Pressable>
        ))}
      </View>
    );
  }
  return (
    <View>
      <FilaTabla cabecera>
        <Celda cabecera>
          <TituloColumna>{t.ficha.columnaProducto}</TituloColumna>
        </Celda>
        <Celda cabecera ancho={140}>
          <TituloColumna>{t.tabla.cadena}</TituloColumna>
        </Celda>
        <Celda cabecera derecha ancho={110}>
          <TituloColumna>{t.tabla.porUnidad}</TituloColumna>
        </Celda>
        <Celda cabecera derecha ancho={90}>
          <TituloColumna>{t.tabla.precio}</TituloColumna>
        </Celda>
      </FilaTabla>
      {fuentes.map((f) => (
        <FilaTabla key={f.id} etiqueta={f.nombre} onPress={() => abrir(f)}>
          <Celda>
            <ThemedText type="cuerpo15Medio">{f.nombre}</ThemedText>
          </Celda>
          <Celda ancho={140}>
            <Cadena id={f.cadena} />
          </Celda>
          <Celda derecha ancho={110}>
            <ThemedText type="pie">{formatoPrecioUnidad(f.precioUnidad, f.unidad) || '—'}</ThemedText>
          </Celda>
          <Celda derecha ancho={90}>
            <ThemedText type="precio15">
              {f.precio != null ? formatoPrecio(f.precio) : '—'}
            </ThemedText>
          </Celda>
        </FilaTabla>
      ))}
    </View>
  );
}

function CampoPregunta({
  deshabilitado,
  onEnviar,
}: {
  deshabilitado: boolean;
  onEnviar: (texto: string) => void;
}) {
  const theme = useTheme();
  const t = useT();
  const [texto, setTexto] = useState('');
  const puedeEnviar = texto.trim().length > 0 && !deshabilitado;

  const enviar = () => {
    if (!puedeEnviar) return;
    onEnviar(texto);
    setTexto('');
  };

  return (
    <View style={styles.filaEscribir}>
      <View style={[styles.campo, { backgroundColor: theme.backgroundElement }]}>
        <TextInput
          value={texto}
          onChangeText={setTexto}
          onSubmitEditing={enviar}
          placeholder={t.preguntar.escribe}
          placeholderTextColor={theme.textSecondary}
          returnKeyType="send"
          accessibilityLabel={t.preguntar.escribe}
          style={[styles.entrada, { color: theme.text }]}
        />
        {Platform.OS !== 'web' && <Icono nombre="micro" size={20} themeColor="textSecondary" />}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.preguntar.enviar}
        accessibilityState={{ disabled: !puedeEnviar }}
        onPress={enviar}
        style={[
          styles.enviar,
          { backgroundColor: deshabilitado ? theme.backgroundSelected : theme.primary },
        ]}>
        <Icono nombre="enviar" size={20} themeColor={deshabilitado ? 'textSecondary' : 'onPrimary'} />
      </Pressable>
    </View>
  );
}

function BarraEscribir({
  margenInferior,
  children,
}: {
  margenInferior: number;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.escribir,
        {
          borderTopColor: theme.hairline,
          backgroundColor: theme.background,
          marginBottom: margenInferior,
        },
      ]}>
      <View style={styles.columna}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  contenido: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    alignItems: 'center',
  },
  columna: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  columnaWeb: { width: '100%', maxWidth: Web.anchoLectura, alignSelf: 'center', gap: Spacing.four },
  campoWeb: { paddingTop: Spacing.five },
  titulo: { gap: Spacing.two, paddingBottom: Spacing.three },
  intercambio: { gap: Spacing.three },
  burbuja: {
    alignSelf: 'flex-end',
    maxWidth: 284,
    padding: Spacing.twelve,
    borderRadius: Radius.surface,
  },
  respuesta: { gap: Spacing.three },
  enlaces: { flexDirection: 'row', gap: Spacing.three },
  pista: { gap: Spacing.two, paddingTop: Spacing.five },
  subrayado: { textDecorationLine: 'underline' },
  escribir: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  filaEscribir: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  campo: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
    borderRadius: Radius.pill,
  },
  entrada: { flex: 1, fontFamily: Fonts.sans, fontSize: 17, padding: 0, ...SinContornoWeb },
  enviar: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
