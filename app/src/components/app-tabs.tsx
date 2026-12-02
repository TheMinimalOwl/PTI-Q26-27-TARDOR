import { NativeTabs } from 'expo-router/native-tabs';

import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

/** Las 4 pestañas del diseño: Inicio, Buscar, Lista y Cuenta. La ruta se abre desde Lista. */
export default function AppTabs() {
  const colors = useTheme();
  const t = useT();
  // Sin esto la pestaña nueva se ve en blanco un instante antes de pintarse.
  const fondo = { backgroundColor: colors.background };

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundSelected}
      iconColor={{ default: colors.textSecondary, selected: colors.link }}
      labelStyle={{
        default: { color: colors.textSecondary, fontFamily: Fonts.sansMedium },
        selected: { color: colors.link, fontFamily: Fonts.sansMedium },
      }}>
      <NativeTabs.Trigger name="inicio" contentStyle={fondo}>
        <NativeTabs.Trigger.Label>{t.pestanas.inicio}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="buscar" contentStyle={fondo}>
        <NativeTabs.Trigger.Label>{t.pestanas.buscar}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="lista" contentStyle={fondo}>
        <NativeTabs.Trigger.Label>{t.pestanas.lista}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="cuenta" contentStyle={fondo}>
        <NativeTabs.Trigger.Label>{t.pestanas.cuenta}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
