/**
 * Textos en castellano (idioma base). Las claves de este archivo definen el tipo `Textos`: ca.ts
 * y en.ts tienen que tener todas. Los textos con datos son funciones.
 */

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
const productos = (n: number) => (n === 1 ? '1 producto' : `${n} productos`);
const tiendas = (n: number) => (n === 1 ? '1 tienda' : `${n} tiendas`);

export const es = {
  meses: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],

  comun: {
    atras: 'Atrás',
    volver: 'Volver',
    cerrar: 'Cerrar',
    compartir: 'Compartir',
    reintentar: 'Reintentar',
    y: 'y',
    /** «a 650 m» */
    a: (distancia: string) => `a ${distancia}`,
    productos,
  },

  pestanas: { inicio: 'Inicio', buscar: 'Buscar', lista: 'Lista', cuenta: 'Cuenta' },

  menu: {
    logo: 'SuperAhorro, inicio',
    miLista: 'Mi lista',
    menu: 'Menú',
    modoClaro: 'Cambiar a modo claro',
    modoOscuro: 'Cambiar a modo oscuro',
  },

  errores: {
    precios: 'No hemos podido cargar los precios',
    pista: 'Comprueba la conexión y vuelve a intentarlo.',
    servicio: { api: 'la API', asistente: 'el asistente' },
    conexion: (quien: string) => `No se pudo conectar con ${quien}`,
    estado: (quien: string, estado: string) => `${mayuscula(quien)} respondió ${estado}`,
    formato: (quien: string) => `${mayuscula(quien)} devolvió una respuesta que no se entiende`,
    cortada: (quien: string) => `${mayuscula(quien)} cortó la respuesta`,
    perdida: (quien: string) => `Se perdió la conexión con ${quien}`,
  },

  bienvenida: {
    frase: 'Compara el precio de tu compra en las cinco cadenas de tu barrio.',
    yaTengo: 'Ya tengo cuenta',
    probar: 'Probar sin cuenta',
  },

  crearCuenta: {
    texto: 'Guarda tu lista y recibe avisos cuando baje un producto.',
    correo: 'Correo electrónico',
    contrasena: 'Contraseña',
    minimo: 'Mínimo 8 caracteres',
    mostrar: 'Mostrar contraseña',
    ocultar: 'Ocultar contraseña',
    entrarTitulo: 'Iniciar sesión',
    entrarTexto: 'Recupera tu lista en cualquier dispositivo.',
    entrar: 'Entrar',
    enviando: 'Un momento…',
    noTengo: 'No tengo cuenta: crear una',
    errores: {
      credenciales: 'Correo o contraseña incorrectos',
      yaExiste: 'Ya existe una cuenta con este correo',
      intentos: 'Demasiados intentos fallidos: espera unos minutos',
      generico: 'No se pudo completar. Inténtalo de nuevo.',
    },
    /** Texto, enlace, texto, enlace, texto. */
    legal: [
      'Al crear la cuenta aceptas las ',
      'condiciones de uso',
      ' y la ',
      'política de privacidad',
      '.',
    ],
  },

  inicio: {
    titulo: (zona?: string) => (zona ? `Hoy en ${zona}` : 'Hoy'),
    /** W1 */
    tituloWeb: (zona?: string) => (zona ? `Precios de hoy en ${zona}` : 'Precios de hoy'),
    actualizado: 'Precios leídos cada mañana · Barcelona',
    preciosHoy: 'precios de hoy',
    leidos: (n: number, cadenas: string) => `Leídos cada mañana en ${n} cadenas: ${cadenas}.`,
    preguntaSugerida: '¿dónde sale más barata mi lista?',
    duda: '¿Tienes una duda?',
    preguntaEjemplo: 'Pregunta, por ejemplo, dónde sale más barata tu lista',
  },

  buscar: {
    placeholder: 'Producto, marca o código',
    campo: 'Buscar producto',
    borrar: 'Borrar',
    abrirFiltros: 'Abrir filtros',
    cadena: 'Cadena',
    orden: 'Orden',
    sinCadenas: (n: number) => (n === 1 ? 'Sin 1 cadena' : `Sin ${n} cadenas`),
    quitarFiltro: (filtro: string) => `Quitar filtro ${filtro}`,
    quitarFiltros: 'Quitar filtros',
    vacio: {
      titulo: 'Busca un producto',
      texto: 'Escribe al menos dos letras del nombre o la marca.',
    },
    /** B5 */
    cargando: 'Consultando precios de 5 cadenas',
    nada: (q: string) => `Nada con «${q}»`,
    nadaConFiltro: 'Puede que esté en las cadenas que has quitado en los filtros.',
    nadaSinFiltro: 'Prueba con otra palabra o marca.',
    nadaWeb: 'Prueba con otra palabra o marca, o marca más cadenas en los filtros.',
    preguntarAsistente: 'Preguntar al asistente',
    recuento: productos,
    recuentoDe: (visibles: number, total: number) => `${visibles} de ${productos(total)}`,
    recuentoParecidos: (n: number) =>
      `Sin coincidencias exactas: ${n === 1 ? '1 producto parecido' : `${n} productos parecidos`}`,
    /** «· por precio» en la web. */
    por: (orden: string) => `por ${orden}`,
    vistas: { cuadricula: 'Cuadrícula', tabla: 'Tabla', lista: 'Lista' },
    desde: 'desde',
    baja: (cuanto: string) => `Baja ${cuanto}`,
    enCadenas: (n: number, total: number) => `En ${n} de ${total} cadenas`,
    precioEn: (precio: string, cadena: string) => `${precio} en ${cadena}`,
    cargarMas: 'Cargar más',
    cargandoMas: 'Cargando más productos…',
    masError: (error: string) => `No se han podido cargar más productos: ${error}.`,
  },

  filtros: {
    titulo: 'Filtros',
    borrar: 'Borrar',
    ordenarPor: 'Ordenar por',
    ordenes: { unidad: 'Precio por litro o kilo', precio: 'Precio', bajada: 'Bajada reciente' },
    cadenas: 'Cadenas',
    minimoUna: 'Marca al menos una cadena',
    verResultados: 'Ver resultados',
  },

  tabla: { cadena: 'Cadena', precio: 'Precio', porUnidad: 'Por unidad', oferta: 'Oferta' },

  ficha: {
    cargando: 'Cargando precios…',
    errorTitulo: 'No hemos podido cargar este producto',
    noExiste: {
      titulo: 'Aún no tenemos este producto',
      texto: 'Lo estamos añadiendo. Mientras, puedes buscar otro parecido.',
    },
    avisarme: 'Avisarme si baja',
    anadir: 'Añadir a la lista',
    precioPorCadena: 'Precio por cadena',
    noDisponible: 'Precio no disponible ahora',
    sinProducto: 'Sin este producto',
    verHistorico: 'Ver histórico',
    estable: (precio: string, desde: string) => `Precio estable: ${precio} desde el ${desde}.`,
    masBarato: 'Más barato',
    empateYaCompras: (n: number) => `Mismo precio · ya compras ${n} aquí`,
    empateEn: (n: number) => `Mismo precio en ${n} cadenas`,
    precioDel: (fecha: string) => `Precio del ${fecha}`,
    columnaProducto: 'Producto',
    sinComparar: 'Aún no comparamos este producto en las otras cadenas.',
    equivalentes: 'En las otras cadenas, el producto equivalente que elige el asistente.',
    precioEn: (cadena: string) => `Precio en ${cadena}`,
    compartir: (producto: string, precio: string, cadena: string) =>
      `${producto}: ${precio} en ${cadena}`,
    tendencia: (porcentaje: number, mes: string) => `${porcentaje} % menos que en ${mes}`,
    faltaPrecio: (cadena: string) => `Falta el precio de ${cadena}`,
    webNoResponde: 'Su web no responde. Mostramos el resto de cadenas.',
    sinPrecio: 'Sin precio actual.',
    /** «3,45 € en Consum» */
    en: 'en',
  },

  evolucion: {
    titulo: 'Evolución del precio',
    cargando: 'Cargando historial…',
    errorTitulo: 'No hemos podido cargar el historial',
    sinHistorialTexto: 'No hay historial que enseñar.',
    periodos: { '6m': '6 meses', '2a': '2 años' },
    hoy: 'Hoy',
    maximo: 'Máximo',
    media: (periodo: string) => `Media de ${periodo}`,
    sinHistorial: 'Aún no hay historial',
    pocosPrecios: 'Este producto tiene menos de dos precios en este periodo.',
    avisarBajoDe: (precio: string) => `Avisarme si baja de ${precio}`,
    compartir: (producto: string, precio: string) => `${producto}: ${precio} hoy`,
    grafica: (maximo: string, mes: string, hoy: string) =>
      `Gráfica de precio. Máximo ${maximo} en ${mes}. Hoy ${hoy}.`,
  },

  preguntar: {
    titulo: 'Preguntar',
    subtitulo: 'Responde con los precios leídos hoy. Si no lo sabe, lo dice.',
    sinConexion: {
      titulo: 'Sin conexión',
      texto: 'No podemos hablar con el asistente ahora mismo. Vuelve a intentarlo en un momento.',
    },
    vacio: {
      titulo: 'Pregunta por precios, tiendas o tu lista',
      texto: 'Por ejemplo, qué leche sin lactosa es más barata por litro cerca de casa.',
    },
    /** El asistente contesta en castellano: en castellano no hace falta avisar. */
    avisoIdioma: '',
    errorTitulo: 'El asistente no ha podido responder',
    errorTexto: 'Inténtalo de nuevo en un momento.',
    buscando: 'Buscando en los precios de hoy…',
    abstenida: 'No lo he encontrado en los precios que tenemos hoy.',
    revisa: (avisos: string) => `Revisa la respuesta: ${avisos}`,
    fuente: 'Respuesta del asistente con los precios del catálogo.',
    escribe: 'Escribe una pregunta',
    enviar: 'Enviar',
  },

  lista: {
    nombre: 'Lista de la semana',
    compartir: 'Compartir lista',
    lineaCompartir: (cantidad: number, producto: string, precio: string, cadena: string) =>
      `${cantidad} × ${producto}: ${precio} en ${cadena}`,
    totalCompartir: (total: string) => `Total: ${total}`,
    verReparto: (n: number) =>
      n === 1 ? 'Ver qué comprar en la tienda' : `Ver el reparto por las ${n} tiendas`,
    vacia: {
      titulo: 'Tu lista está vacía',
      texto: 'Añade productos desde Buscar o escanea su código de barras en la tienda.',
    },
    escanear: 'Escanear código de barras',
    anadirProducto: 'Añadir producto',
    quitar: 'Quitar de la lista',
    menos: 'Una unidad menos',
    mas: 'Una unidad más',
  },

  resumen: {
    vacia: 'Añade productos para ver dónde te sale más barata.',
    buscarProductos: 'Buscar productos',
    comparando: 'Comparando la lista en las cadenas…',
    menos: (cuanto: string) => `, ${cuanto} menos`,
    completaEn: 'Completa, más barata en',
    ninguna: 'Ninguna cadena tiene toda tu lista.',
    comparar: 'Comparar lista',
  },

  comparar: {
    titulo: 'Comparar cesta',
    vaciaTexto: 'Añade productos para comparar dónde sale más barata.',
    error: 'No hemos podido comparar la lista',
    vistas: { unaTienda: 'En una tienda', repartida: 'Repartida' },
    todaEn: (cadena: string) => `Toda la lista en ${cadena}`,
    verReparto: (n: number) => `Ver el reparto por las ${tiendas(n)}`,
    verRepartoTiendas: 'Ver el reparto por tiendas',
    compartir: (lista: string, precio: string, cadena: string) => `${lista}: ${precio} en ${cadena}`,
    tienenToda: 'Tienen toda tu lista',
    ninguna: 'Ninguna cadena tiene todos los productos.',
    deTotal: (tiene: number, total: number) => `${tiene} de ${total}`,
    lesFalta: 'Les falta algo',
    en: (cadena: string) => `En ${cadena}`,
    falta: (n: number) => (n === 1 ? 'falta 1' : `faltan ${n}`),
    formato: (cantidad: string) => `Formato de ${cantidad}`,
    repartidaEn: (n: number, total: string) => `Repartida en ${tiendas(n)}: ${total}`,
    repartidaAhorro: (base: string, ahorro: string, cadena: string) =>
      `${base}, ${ahorro} menos que en ${cadena}`,
    repartidaEnTiendas: (n: number) => `Repartida en ${tiendas(n)}`,
    ahorras: (cuanto: string, visitas: number) =>
      `Ahorras ${cuanto} con ${visitas === 1 ? '1 visita' : `${visitas} visitas`}`,
    todoEnUna: 'Todo en una tienda',
    total: 'Total',
  },

  ruta: {
    titulo: 'Ruta',
    plano: 'Plano de la ruta',
    modos: { pie: 'A pie', coche: 'En coche' },
    sinPermiso: {
      titulo: 'Usa tu ubicación para trazar la ruta',
      texto:
        'Solo se usa para calcular la ruta entre las tiendas de tu lista. No se guarda tu recorrido.',
      permitir: 'Permitir ubicación',
      abrirAjustes: 'Abrir los ajustes',
      alternativa: 'O escribe desde dónde sales',
    },
    calculando: 'Calculando la ruta…',
    sinRuta: 'No hay ruta que trazar',
    sinRutaTexto: 'Añade productos a la lista para ver dónde comprarlos.',
    paradas: (n: number) => (n === 1 ? '1 parada' : `${n} paradas`),
    comoLlegar: (cadena: string) => `Cómo llegar a ${cadena}`,
    tuListaEn: (cadena: string) => `Tu lista en ${cadena}`,
    rutaDeTuLista: 'Ruta de tu lista',
    repartoDeTuLista: 'Reparto de tu lista',
    tuZona: 'tu zona',
    sinTiendasCerca: (zona: string) =>
      `No hay tiendas de estas cadenas cerca de ${zona}: aquí tienes qué comprar en cada cadena.`,
    menosQueTodo: (ahorro: string, cadena: string) => `${ahorro} menos que todo en ${cadena}`,
    empezar: 'Empezar ruta',
    unaSola: (cadena: string, total: string) => `Prefiero una sola tienda: ${cadena}, ${total}`,
  },

  zona: {
    titulo: 'Mi zona',
    zona: 'Zona',
    sinElegir: 'Sin elegir',
    intro: 'Con tu zona buscamos la tienda más cercana de cada cadena para la ruta de tu compra.',
    usarUbicacion: 'Usar mi ubicación',
    permisoDenegado: 'Permiso de ubicación denegado: actívalo en los ajustes del móvil.',
    sinPermiso: 'Sin permiso de ubicación: elige tu zona a mano.',
    elegir: 'Elige tu zona',
    cambiar: 'Cambiar de zona',
    placeholder: 'Barrio, municipio o código postal',
    noEncontrada: (texto: string) => `No encontramos «${texto}». Prueba con el código postal.`,
    fuera: {
      titulo: 'Precios de las tiendas de Barcelona',
      texto:
        'Leemos los precios de las tiendas online de Barcelona. En tu zona pueden ser algo distintos.',
    },
    distancia: 'Hasta qué distancia',
    masCercana: 'La más cercana de cada cadena',
    sinTiendas: (km: number) => `Sin tiendas a menos de ${km} km`,
    sinDireccion: 'Dirección no disponible',
    privacidad: 'Tu ubicación no sale del móvil.',
    tiendasOsm: (atribucion: string) => `Tiendas: ${atribucion}`,
  },

  cuenta: {
    crear: 'Crear cuenta',
    tuCompra: 'Tu compra',
    tiendasFavoritas: 'Tiendas favoritas',
    activos: (n: number) => (n === 1 ? '1 activo' : `${n} activos`),
    preferencias: 'Preferencias',
    privacidad: 'Privacidad y datos',
    privacidadM3: 'Datos de uso y permisos de ubicación',
    sesion: 'Sesión',
    cerrarSesion: 'Cerrar sesión',
    sinCuenta: 'Sin cuenta',
    soloEsteMovil: 'Tu lista se guarda solo en este móvil',
    soloEsteDispositivo: 'Tu lista se guarda solo en este dispositivo',
    iniciarSesion: 'Iniciar sesión',
    iniciarSesionPista: 'O crea una cuenta para guardar tu lista',
    iniciarOCrear: 'Iniciar sesión o crear cuenta',
    pie: 'SuperAhorro 1.0 · precios de 5 cadenas de Barcelona, cada mañana',
  },

  avisos: {
    titulo: 'Avisos de bajada',
    notificaciones: {
      titulo: 'Las notificaciones están desactivadas',
      texto: 'Sin ellas los avisos solo se ven al abrir la app.',
      textoM3:
        'Sin ellas los avisos solo se ven al abrir la app. Actívalas en los ajustes de Android.',
    },
    activar: 'Activar',
    abrirAjustes: 'Abrir ajustes',
    cuandoBaje: 'Avisar cuando baje de',
    ninguno: 'Todavía no tienes avisos de bajada.',
    porDebajo: (precio: string) => `Por debajo de ${precio}`,
    resumen: 'Resumen',
    resumenLunes: 'Resumen de bajadas los lunes',
    resumenM3: { titulo: 'Resumen de bajadas', detalle: 'Los lunes a las 9:00' },
  },

  apariencia: {
    titulo: 'Apariencia',
    tema: 'Tema',
    larga: { auto: 'Automática (como el sistema)', light: 'Claro', dark: 'Oscuro' },
    corta: { auto: 'Automática', light: 'Claro', dark: 'Oscuro' },
    autoM3: 'Sigue el tema oscuro de Android',
    nota: 'Automática sigue el modo claro u oscuro que tengas en el móvil.',
    notaM3: 'Los colores de cada cadena y los precios mantienen el contraste en los dos temas.',
  },

  idioma: {
    titulo: 'Idioma',
    automatico: 'Automático',
    automaticoDetalle: (idioma: string) => `Como el móvil: ${idioma}`,
    nota: 'Los nombres de los productos y las respuestas del asistente llegan en castellano.',
  },

  noEncontrada: {
    titulo: 'Página no encontrada',
    cabecera: 'No encontramos esta página',
    texto: (ruta: string) =>
      `La dirección «${ruta}» no existe o ya no está disponible. Puede que el enlace sea antiguo o esté mal escrito.`,
    inicio: 'Ir al inicio',
    buscar: 'O busca un producto',
  },
};

export type Textos = typeof es;
