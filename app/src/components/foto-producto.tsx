import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** `'fluido'`: ocupa el ancho de su contenedor (tarjetas de la cuadrícula), siempre cuadrado. */
type Props = { formato: string; foto?: string; tamano: 48 | 64 | 80 | 96 | 384 | 'fluido' };

/**
 * Hueco 1:1 de la foto (Figma «Foto de producto»). Con `foto` (URL de la web de la cadena) se
 * ve la foto; si no hay, o no carga, el formato en serif como hasta ahora.
 */
export function FotoProducto({ formato, foto, tamano }: Props) {
  const theme = useTheme();
  // Se guarda qué URL falló: si cambia la foto (otro producto en la misma fila), se reintenta.
  const [fallida, setFallida] = useState<string | null>(null);
  const largo = formato.length > 4;
  const texto =
    tamano === 384
      ? { fontSize: 56, lineHeight: 64 }
      : tamano === 96 || tamano === 'fluido'
        ? { fontSize: 26, lineHeight: 32 }
        : tamano === 80
          ? { fontSize: largo ? 18 : 21, lineHeight: 26 }
          : tamano === 64
          ? { fontSize: largo ? 16 : 18, lineHeight: 22 }
          : { fontSize: largo ? 12 : 14, lineHeight: 18 };
  const margen = tamano === 384 ? 28 : tamano === 96 || tamano === 'fluido' ? 12 : tamano === 80 ? 8 : 5;
  const medidas =
    tamano === 'fluido' ? { width: '100%' as const, aspectRatio: 1 } : { width: tamano, height: tamano };

  if (foto && fallida !== foto) {
    return (
      // Fondo blanco en los dos temas: las fotos de producto vienen sobre blanco.
      <View style={[styles.foto, medidas, styles.conFoto]}>
        <Image
          source={foto}
          contentFit="contain"
          transition={150}
          recyclingKey={foto}
          accessibilityIgnoresInvertColors
          onError={() => setFallida(foto)}
          style={styles.imagen}
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.foto,
        medidas,
        {
          padding: margen,
          paddingBottom: margen - 1,
          backgroundColor: theme.backgroundSelected,
        },
      ]}>
      <ThemedText numberOfLines={1} style={[styles.formato, texto, { color: theme.title }]}>
        {formato}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  foto: { borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  conFoto: { backgroundColor: '#ffffff' },
  // Margen con posición absoluta: un `padding` en % se calcula sobre el ancho del padre (en la
  // lista, la fila entera) y no sobre el del recuadro.
  imagen: { position: 'absolute', top: '6%', left: '6%', right: '6%', bottom: '6%' },
  formato: { fontFamily: Fonts.serif },
});
