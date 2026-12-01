import { View } from 'react-native';

import { ControlSegmentado } from '@/components/control-segmentado';
import { setVistaResultados, useVistaResultados } from '@/data/estado-vista';

/**
 * Cuadrícula (con foto) o tabla/lista para los resultados de Buscar. En la web ancha la otra
 * vista es la tabla con una columna por cadena («Tabla»); en el móvil, la lista («Lista»).
 */
export function InterruptorVista({ otra }: { otra: 'Tabla' | 'Lista' }) {
  const vista = useVistaResultados();
  const opciones = ['Cuadrícula', otra] as const;
  return (
    <View style={{ width: 220 }}>
      <ControlSegmentado
        opciones={opciones}
        seleccionada={vista === 'cuadricula' ? 'Cuadrícula' : otra}
        onCambiar={(o) => setVistaResultados(o === 'Cuadrícula' ? 'cuadricula' : 'lista')}
      />
    </View>
  );
}
