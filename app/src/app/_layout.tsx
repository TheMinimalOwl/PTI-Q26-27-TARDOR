import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';

import { MenuWeb } from '@/components/web/menu-web';
import { Colors, Fonts } from '@/constants/theme';
import { useSincronizarLista } from '@/data/sincronizar-lista';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLangDocumento, useT } from '@/i18n';
import { hapticaCambio } from '@/utils/haptica';

SplashScreen.preventAutoHideAsync();

const web = Platform.OS === 'web';

/**
 * Web: quita la pantalla de carga de public/index.html cuando la app ya pinta. Espera dos fotogramas
 * para que el primer render esté en pantalla y se desvanece en vez de desaparecer de golpe.
 */
function quitarPantallaCarga() {
  if (!web || typeof document === 'undefined') return;
  const capa = document.getElementById('cargando');
  if (!capa) return;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      capa.classList.add('sa-oculto');
      setTimeout(() => capa.remove(), 300);
    }),
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const t = useT();
  useLangDocumento();

  const [fontsLoaded, fontError] = useFonts({
    [Fonts.serif]: require('@/assets/fonts/SourceSerif4_500Medium.ttf'),
    [Fonts.sans]: require('@/assets/fonts/SourceSans3_400Regular.ttf'),
    [Fonts.sansMedium]: require('@/assets/fonts/SourceSans3_500Medium.ttf'),
    [Fonts.sansSemiBold]: require('@/assets/fonts/SourceSans3_600SemiBold.ttf'),
  });

  // Con sesión iniciada, la lista se guarda también en la cuenta.
  useSincronizarLista();

  // Toque al cambiar de pantalla (pestañas, enlaces y gesto de atrás), salvo en la primera carga.
  const pathname = usePathname();
  const primeraRuta = useRef(true);
  useEffect(() => {
    if (primeraRuta.current) {
      primeraRuta.current = false;
      return;
    }
    hapticaCambio();
  }, [pathname]);

  // Fondo de la vista raíz nativa: evita destellos blancos entre pantallas en modo oscuro.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
      quitarPantallaCarga();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.link,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.hairline,
      notification: colors.up,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack
          screenOptions={{
            // En la web manda el menú superior (MenuWeb): sin barra de navegación por pantalla.
            headerShown: !web,
            headerTintColor: colors.link,
            // M3: barra superior con el título en serif 22
            headerTitleStyle: Platform.select({
              android: { fontFamily: Fonts.serif, fontSize: 22, color: colors.title },
              default: { fontFamily: Fonts.sansSemiBold, color: colors.text },
            }),
            headerStyle: { backgroundColor: colors.background },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.background },
          }}>
          <Stack.Screen name="screens" options={{ headerShown: false, title: t.pestanas.inicio }} />
          <Stack.Screen name="index" options={{ headerShown: false }} />

          {/* A · Acceso */}
          <Stack.Screen name="bienvenida" options={{ headerShown: false }} />
          <Stack.Screen name="crear-cuenta" options={{ title: '', headerBackTitle: t.comun.atras }} />

          {/* B · Búsqueda */}
          <Stack.Screen name="filtros" options={{ headerShown: false, presentation: 'modal' }} />

          {/* C · Producto */}
          <Stack.Screen name="producto/[id]/index" options={{ title: '' }} />
          <Stack.Screen
            name="producto/[id]/evolucion"
            options={{ title: t.evolucion.titulo }}
          />

          {/* D · Preguntar */}
          <Stack.Screen name="preguntar" options={{ title: t.preguntar.titulo }} />

          {/* E y F · Lista, cesta y ruta */}
          <Stack.Screen name="comparar" options={{ title: t.comparar.titulo }} />
          <Stack.Screen name="ruta" options={{ headerShown: false }} />

          {/* G · Cuenta */}
          <Stack.Screen name="avisos" options={{ title: t.avisos.titulo }} />
          <Stack.Screen name="apariencia" options={{ title: t.apariencia.titulo }} />
          <Stack.Screen name="mi-zona" options={{ title: t.zona.titulo }} />
          <Stack.Screen name="idioma" options={{ title: t.idioma.titulo }} />
        </Stack>
        {web && <MenuWeb />}
      </View>
    </ThemeProvider>
  );
}
