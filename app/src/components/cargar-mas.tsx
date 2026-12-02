import { useEffect, useRef, type ComponentRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { textoError } from '@/api/http';
import { Boton } from '@/components/boton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { MasResultados } from '@/data/busqueda';
import { useT } from '@/i18n';

/** Se empieza a pedir la página siguiente cuando el final queda a esta distancia (px). */
const ANTES_DEL_FINAL = 600;

/**
 * Final de los resultados de B2/W2 (la API los da de 50 en 50): scroll infinito.
 * En la web, un IntersectionObserver vigila este hueco y pide más al acercarse; si la página
 * nueva no llena la pantalla, vuelve a pedir. Si falla, o en el móvil nativo (sin
 * IntersectionObserver), queda un botón.
 */
export function CargarMas({ mas }: { mas: MasResultados }) {
  const t = useT();
  const marca = useRef<ComponentRef<typeof View>>(null);
  // `mas` cambia en cada render: el observador lee siempre el último (se copia tras el render).
  const actual = useRef(mas);
  useEffect(() => {
    actual.current = mas;
  });
  const automatico = Platform.OS === 'web' && typeof IntersectionObserver !== 'undefined';

  // Se mide la posición en el momento: el aviso del observador puede llegar tarde (justo al
  // terminar una página el final aún parecía visible y se pedían dos páginas seguidas).
  const cerca = () => {
    const nodo = marca.current as unknown as Element | null;
    return !!nodo && nodo.getBoundingClientRect().top < window.innerHeight + ANTES_DEL_FINAL;
  };
  const pedirAhora = () => {
    const m = actual.current;
    if (automatico && m.hay && !m.cargando && !m.error && cerca()) m.cargar();
  };
  // Dos fotogramas después: la cuadrícula mide su ancho antes de pintar las tarjetas y, en
  // ese instante, el final está arriba del todo (se pedía una página de más al abrir).
  const pedirSiToca = () => requestAnimationFrame(() => requestAnimationFrame(pedirAhora));

  useEffect(() => {
    // En react-native-web el ref de un View es el elemento del DOM.
    const nodo = marca.current as unknown as Element | null;
    if (!automatico || !nodo) return;
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) pedirSiToca();
      },
      { rootMargin: `0px 0px ${ANTES_DEL_FINAL}px 0px` },
    );
    observador.observe(nodo);
    return () => observador.disconnect();
    // `pedirSiToca` lee `mas` de un ref: solo hace falta volver a observar si aparece el hueco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [automatico, mas.hay]);

  // Al terminar una página: si el final sigue a la vista (pantalla alta), otra más.
  useEffect(() => {
    pedirSiToca();
  }, [mas.cargando]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!mas.hay) return null;
  return (
    <View ref={marca} style={styles.caja}>
      {mas.error ? (
        <>
          <ThemedText type="pie">{t.buscar.masError(textoError(t, mas.error))}</ThemedText>
          <Boton tipo="secundario" etiqueta={t.comun.reintentar} onPress={mas.cargar} />
        </>
      ) : mas.cargando || automatico ? (
        <ThemedText type="pie">{t.buscar.cargandoMas}</ThemedText>
      ) : (
        <Boton tipo="secundario" etiqueta={t.buscar.cargarMas} onPress={mas.cargar} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
});
