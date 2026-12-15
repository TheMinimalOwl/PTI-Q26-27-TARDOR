import { View } from 'react-native';

import { ControlSegmentado } from '@/components/control-segmentado';
import { setVistaResultados, useVistaResultados } from '@/data/estado-vista';
import { useT } from '@/i18n';

/**
 * Cuadrícula (con foto) o tabla/lista para los resultados de Buscar. En la web ancha la otra
 * vista es la tabla con una columna por cadena («Tabla»); en el móvil, la lista («Lista»).
 */
export function InterruptorVista({ otra }: { otra: 'tabla' | 'lista' }) {
  const vista = useVistaResultados();
  const t = useT();
  const opciones = ['cuadricula', otra] as const;
  return (
    <View style={{ width: 220 }}>
      <ControlSegmentado
        opciones={opciones}
        etiquetas={t.buscar.vistas}
        seleccionada={vista === 'cuadricula' ? 'cuadricula' : otra}
        onCambiar={(o) => setVistaResultados(o === 'cuadricula' ? 'cuadricula' : 'lista')}
      />
    </View>
  );
}
