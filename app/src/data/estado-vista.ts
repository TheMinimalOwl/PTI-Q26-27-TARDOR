import { crearAlmacen } from '@/data/almacen';

/** Cómo se ven los resultados de Buscar: cuadrícula con foto o tabla/lista. */
export type VistaResultados = 'cuadricula' | 'lista';

/** Se recuerda entre visitas (localStorage en la web). Por defecto, la cuadrícula. */
const vista = crearAlmacen<VistaResultados>('cuadricula', 'vista-resultados');

export const setVistaResultados = vista.set;
export const useVistaResultados = vista.use;
