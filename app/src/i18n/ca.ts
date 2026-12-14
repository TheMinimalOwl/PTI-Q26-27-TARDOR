import type { Textos } from '@/i18n/es';

/** Textos en català. Han de tenir totes les claus de es.ts (ho comprova el tipus `Textos`). */

const majuscula = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const productes = (n: number) => (n === 1 ? '1 producte' : `${n} productes`);
const botigues = (n: number) => (n === 1 ? '1 botiga' : `${n} botigues`);

export const ca: Textos = {
  meses: ['gen', 'febr', 'març', 'abr', 'maig', 'juny', 'jul', 'ag', 'set', 'oct', 'nov', 'des'],

  comun: {
    atras: 'Enrere',
    volver: 'Tornar',
    cerrar: 'Tancar',
    compartir: 'Compartir',
    reintentar: 'Tornar-ho a provar',
    y: 'i',
    a: (distancia) => `a ${distancia}`,
    productos: productes,
  },

  pestanas: { inicio: 'Inici', buscar: 'Cercar', lista: 'Llista', cuenta: 'Compte' },

  menu: {
    logo: 'SuperAhorro, inici',
    miLista: 'La meva llista',
    menu: 'Menú',
    modoClaro: 'Canviar a mode clar',
    modoOscuro: 'Canviar a mode fosc',
  },

  errores: {
    precios: "No hem pogut carregar els preus",
    pista: 'Comprova la connexió i torna-ho a provar.',
    servicio: { api: "l'API", asistente: "l'assistent" },
    conexion: (quien) => `No s'ha pogut connectar amb ${quien}`,
    estado: (quien, estado) => `${majuscula(quien)} ha respost amb l'error ${estado}`,
    formato: (quien) => `${majuscula(quien)} ha tornat una resposta que no s'entén`,
    cortada: (quien) => `${majuscula(quien)} ha tallat la resposta`,
    perdida: (quien) => `S'ha perdut la connexió amb ${quien}`,
  },

  bienvenida: {
    frase: 'Compara el preu de la teva compra a les cinc cadenes del teu barri.',
    yaTengo: 'Ja tinc compte',
    probar: 'Provar sense compte',
  },

  crearCuenta: {
    texto: 'Desa la teva llista i rep avisos quan baixi un producte.',
    correo: 'Correu electrònic',
    contrasena: 'Contrasenya',
    minimo: 'Mínim 8 caràcters',
    mostrar: 'Mostrar la contrasenya',
    ocultar: 'Amagar la contrasenya',
    entrarTitulo: 'Iniciar la sessió',
    entrarTexto: 'Recupera la teva llista en qualsevol dispositiu.',
    entrar: 'Entrar',
    enviando: 'Un moment…',
    noTengo: 'No tinc compte: crear-ne un',
    errores: {
      credenciales: 'Correu o contrasenya incorrectes',
      yaExiste: 'Ja hi ha un compte amb aquest correu',
      intentos: "Massa intents fallits: espera't uns minuts",
      generico: "No s'ha pogut completar. Torna-ho a provar.",
    },
    legal: [
      'En crear el compte acceptes les ',
      "condicions d'ús",
      ' i la ',
      'política de privadesa',
      '.',
    ],
  },

  inicio: {
    titulo: (zona) => (zona ? `Avui a ${zona}` : 'Avui'),
    tituloWeb: (zona) => (zona ? `Preus d'avui a ${zona}` : "Preus d'avui"),
    actualizado: 'Preus llegits cada matí · Barcelona',
    preciosHoy: "preus d'avui",
    leidos: (n, cadenas) => `Llegits cada matí a ${n} cadenes: ${cadenas}.`,
    preguntaSugerida: 'on surt més barata la meva llista?',
    duda: 'Tens algun dubte?',
    preguntaEjemplo: 'Pregunta, per exemple, on surt més barata la teva llista',
  },

  buscar: {
    placeholder: 'Producte, marca o codi',
    campo: 'Cercar producte',
    borrar: 'Esborrar',
    abrirFiltros: 'Obrir els filtres',
    cadena: 'Cadena',
    orden: 'Ordre',
    sinCadenas: (n) => (n === 1 ? 'Sense 1 cadena' : `Sense ${n} cadenes`),
    quitarFiltro: (filtro) => `Treure el filtre ${filtro}`,
    quitarFiltros: 'Treure els filtres',
    vacio: {
      titulo: 'Cerca un producte',
      texto: 'Escriu almenys dues lletres del nom o la marca.',
    },
    cargando: 'Consultant els preus de 5 cadenes',
    nada: (q) => `Res amb «${q}»`,
    nadaConFiltro: 'Potser és a les cadenes que has tret als filtres.',
    nadaSinFiltro: 'Prova amb una altra paraula o marca.',
    nadaWeb: 'Prova amb una altra paraula o marca, o marca més cadenes als filtres.',
    preguntarAsistente: "Preguntar a l'assistent",
    recuento: productes,
    recuentoDe: (visibles, total) => `${visibles} de ${productes(total)}`,
    recuentoParecidos: (n) =>
      `Cap coincidència exacta: ${n === 1 ? '1 producte semblant' : `${n} productes semblants`}`,
    por: (orden) => `per ${orden}`,
    vistas: { cuadricula: 'Quadrícula', tabla: 'Taula', lista: 'Llista' },
    desde: 'des de',
    baja: (cuanto) => `Baixa ${cuanto}`,
    enCadenas: (n, total) => `A ${n} de ${total} cadenes`,
    precioEn: (precio, cadena) => `${precio} a ${cadena}`,
    cargarMas: 'Carregar-ne més',
    cargandoMas: 'Carregant més productes…',
    masError: (error) => `No s'han pogut carregar més productes: ${error}.`,
  },

  filtros: {
    titulo: 'Filtres',
    borrar: 'Esborrar',
    ordenarPor: 'Ordenar per',
    ordenes: { unidad: 'Preu per litre o quilo', precio: 'Preu', bajada: 'Baixada recent' },
    cadenas: 'Cadenes',
    minimoUna: 'Marca almenys una cadena',
    verResultados: 'Veure els resultats',
  },

  tabla: { cadena: 'Cadena', precio: 'Preu', porUnidad: 'Per unitat', oferta: 'Oferta' },

  ficha: {
    cargando: 'Carregant els preus…',
    errorTitulo: "No hem pogut carregar aquest producte",
    noExiste: {
      titulo: 'Encara no tenim aquest producte',
      texto: "L'estem afegint. Mentrestant, pots cercar-ne un de semblant.",
    },
    avisarme: "Avisa'm si baixa",
    anadir: 'Afegir a la llista',
    precioPorCadena: 'Preu per cadena',
    noDisponible: 'Preu no disponible ara',
    sinProducto: 'Sense aquest producte',
    verHistorico: "Veure l'històric",
    estable: (precio, desde) => `Preu estable: ${precio} des del ${desde}.`,
    masBarato: 'Més barat',
    empateYaCompras: (n) => `Mateix preu · ja hi compres ${n} productes`,
    empateEn: (n) => `Mateix preu a ${n} cadenes`,
    precioDel: (fecha) => `Preu del ${fecha}`,
    columnaProducto: 'Producte',
    sinComparar: 'Encara no comparem aquest producte a les altres cadenes.',
    equivalentes: "A les altres cadenes, el producte equivalent que tria l'assistent.",
    precioEn: (cadena) => `Preu a ${cadena}`,
    compartir: (producto, precio, cadena) => `${producto}: ${precio} a ${cadena}`,
    tendencia: (porcentaje, mes) => `${porcentaje} % menys que el ${mes}`,
    faltaPrecio: (cadena) => `Falta el preu de ${cadena}`,
    webNoResponde: 'El seu web no respon. Mostrem la resta de cadenes.',
    sinPrecio: 'Sense preu actual.',
    en: 'a',
  },

  evolucion: {
    titulo: 'Evolució del preu',
    cargando: "Carregant l'historial…",
    errorTitulo: "No hem pogut carregar l'historial",
    sinHistorialTexto: 'No hi ha historial per mostrar.',
    periodos: { '6m': '6 mesos', '2a': '2 anys' },
    hoy: 'Avui',
    maximo: 'Màxim',
    media: (periodo) => `Mitjana de ${periodo}`,
    sinHistorial: 'Encara no hi ha historial',
    pocosPrecios: 'Aquest producte té menys de dos preus en aquest període.',
    avisarBajoDe: (precio) => `Avisa'm si baixa de ${precio}`,
    compartir: (producto, precio) => `${producto}: ${precio} avui`,
    grafica: (maximo, mes, hoy) => `Gràfica de preu. Màxim ${maximo} el ${mes}. Avui ${hoy}.`,
  },

  preguntar: {
    titulo: 'Preguntar',
    subtitulo: "Respon amb els preus llegits avui. Si no ho sap, ho diu.",
    sinConexion: {
      titulo: 'Sense connexió',
      texto: "Ara mateix no podem parlar amb l'assistent. Torna-ho a provar d'aquí a una estona.",
    },
    vacio: {
      titulo: 'Pregunta per preus, botigues o la teva llista',
      texto: 'Per exemple, quina llet sense lactosa és més barata per litre a prop de casa.',
    },
    avisoIdioma: "L'assistent respon en castellà.",
    errorTitulo: "L'assistent no ha pogut respondre",
    errorTexto: "Torna-ho a provar d'aquí a una estona.",
    buscando: "Cercant als preus d'avui…",
    abstenida: "No ho he trobat als preus que tenim avui.",
    revisa: (avisos) => `Revisa la resposta: ${avisos}`,
    fuente: "Resposta de l'assistent amb els preus del catàleg.",
    escribe: 'Escriu una pregunta',
    enviar: 'Enviar',
  },

  lista: {
    nombre: 'Llista de la setmana',
    compartir: 'Compartir la llista',
    lineaCompartir: (cantidad, producto, precio, cadena) =>
      `${cantidad} × ${producto}: ${precio} a ${cadena}`,
    totalCompartir: (total) => `Total: ${total}`,
    verReparto: (n) =>
      n === 1 ? 'Veure què cal comprar a la botiga' : `Veure el repartiment per les ${n} botigues`,
    vacia: {
      titulo: 'La teva llista és buida',
      texto: 'Afegeix productes des de Cercar o escaneja el codi de barres a la botiga.',
    },
    escanear: 'Escanejar el codi de barres',
    anadirProducto: 'Afegir un producte',
    quitar: 'Treure de la llista',
    menos: 'Una unitat menys',
    mas: 'Una unitat més',
  },

  resumen: {
    vacia: 'Afegeix productes per veure on et surt més barata.',
    buscarProductos: 'Cercar productes',
    comparando: 'Comparant la llista a les cadenes…',
    menos: (cuanto) => `, ${cuanto} menys`,
    completaEn: 'Completa, més barata a',
    ninguna: 'Cap cadena no té tota la teva llista.',
    comparar: 'Comparar la llista',
  },

  comparar: {
    titulo: 'Comparar la cistella',
    vaciaTexto: 'Afegeix productes per comparar on surt més barata.',
    error: "No hem pogut comparar la llista",
    vistas: { unaTienda: 'En una botiga', repartida: 'Repartida' },
    todaEn: (cadena) => `Tota la llista a ${cadena}`,
    verReparto: (n) => `Veure el repartiment per les ${botigues(n)}`,
    verRepartoTiendas: 'Veure el repartiment per botigues',
    compartir: (lista, precio, cadena) => `${lista}: ${precio} a ${cadena}`,
    tienenToda: 'Tenen tota la teva llista',
    ninguna: 'Cap cadena no té tots els productes.',
    deTotal: (tiene, total) => `${tiene} de ${total}`,
    lesFalta: 'Els falta alguna cosa',
    en: (cadena) => `A ${cadena}`,
    falta: (n) => (n === 1 ? 'en falta 1' : `en falten ${n}`),
    formato: (cantidad) => `Format de ${cantidad}`,
    repartidaEn: (n, total) => `Repartida en ${botigues(n)}: ${total}`,
    repartidaAhorro: (base, ahorro, cadena) => `${base}, ${ahorro} menys que a ${cadena}`,
    repartidaEnTiendas: (n) => `Repartida en ${botigues(n)}`,
    ahorras: (cuanto, visitas) =>
      `T'estalvies ${cuanto} amb ${visitas === 1 ? '1 visita' : `${visitas} visites`}`,
    todoEnUna: 'Tot en una botiga',
    total: 'Total',
  },

  ruta: {
    titulo: 'Ruta',
    plano: 'Plànol de la ruta',
    modos: { pie: 'A peu', coche: 'En cotxe' },
    sinPermiso: {
      titulo: 'Fes servir la teva ubicació per traçar la ruta',
      texto:
        "Només s'utilitza per calcular la ruta entre les botigues de la teva llista. No es desa el teu recorregut.",
      permitir: "Permetre l'ubicació",
      abrirAjustes: 'Obrir la configuració',
      alternativa: "O escriu d'on surts",
    },
    calculando: 'Calculant la ruta…',
    sinRuta: 'No hi ha cap ruta per traçar',
    sinRutaTexto: 'Afegeix productes a la llista per veure on comprar-los.',
    paradas: (n) => (n === 1 ? '1 parada' : `${n} parades`),
    comoLlegar: (cadena) => `Com arribar a ${cadena}`,
    tuListaEn: (cadena) => `La teva llista a ${cadena}`,
    rutaDeTuLista: 'Ruta de la teva llista',
    repartoDeTuLista: 'Repartiment de la teva llista',
    tuZona: 'la teva zona',
    sinTiendasCerca: (zona) =>
      `No hi ha botigues d'aquestes cadenes a prop de ${zona}: aquí tens què cal comprar a cada cadena.`,
    menosQueTodo: (ahorro, cadena) => `${ahorro} menys que tot a ${cadena}`,
    empezar: 'Començar la ruta',
    unaSola: (cadena, total) => `Prefereixo una sola botiga: ${cadena}, ${total}`,
  },

  zona: {
    titulo: 'La meva zona',
    zona: 'Zona',
    sinElegir: 'Sense triar',
    intro:
      'Amb la teva zona busquem la botiga més propera de cada cadena per a la ruta de la teva compra.',
    usarUbicacion: 'Fer servir la meva ubicació',
    permisoDenegado: "Permís d'ubicació denegat: activa'l a la configuració del mòbil.",
    sinPermiso: "Sense permís d'ubicació: tria la teva zona a mà.",
    elegir: 'Tria la teva zona',
    cambiar: 'Canviar de zona',
    placeholder: 'Barri, municipi o codi postal',
    noEncontrada: (texto) => `No trobem «${texto}». Prova amb el codi postal.`,
    fuera: {
      titulo: 'Preus de les botigues de Barcelona',
      texto:
        'Llegim els preus de les botigues en línia de Barcelona. A la teva zona poden ser una mica diferents.',
    },
    distancia: 'Fins a quina distància',
    masCercana: 'La més propera de cada cadena',
    sinTiendas: (km) => `Sense botigues a menys de ${km} km`,
    sinDireccion: 'Adreça no disponible',
    privacidad: 'La teva ubicació no surt del mòbil.',
    tiendasOsm: (atribucion) => `Botigues: ${atribucion}`,
  },

  cuenta: {
    crear: 'Crear un compte',
    tuCompra: 'La teva compra',
    tiendasFavoritas: 'Botigues preferides',
    activos: (n) => (n === 1 ? '1 actiu' : `${n} actius`),
    preferencias: 'Preferències',
    privacidad: 'Privadesa i dades',
    privacidadM3: "Dades d'ús i permisos d'ubicació",
    sesion: 'Sessió',
    cerrarSesion: 'Tancar la sessió',
    sinCuenta: 'Sense compte',
    soloEsteMovil: 'La teva llista només es desa en aquest mòbil',
    soloEsteDispositivo: 'La teva llista només es desa en aquest dispositiu',
    iniciarSesion: 'Iniciar la sessió',
    iniciarSesionPista: 'O crea un compte per desar la teva llista',
    iniciarOCrear: 'Iniciar la sessió o crear un compte',
    pie: 'SuperAhorro 1.0 · preus de 5 cadenes de Barcelona, cada matí',
  },

  avisos: {
    titulo: 'Avisos de baixada',
    notificaciones: {
      titulo: 'Les notificacions estan desactivades',
      texto: "Sense elles els avisos només es veuen en obrir l'app.",
      textoM3:
        "Sense elles els avisos només es veuen en obrir l'app. Activa-les a la configuració d'Android.",
    },
    activar: 'Activar',
    abrirAjustes: 'Obrir la configuració',
    cuandoBaje: 'Avisar quan baixi de',
    ninguno: 'Encara no tens cap avís de baixada.',
    porDebajo: (precio) => `Per sota de ${precio}`,
    resumen: 'Resum',
    resumenLunes: 'Resum de baixades els dilluns',
    resumenM3: { titulo: 'Resum de baixades', detalle: 'Els dilluns a les 9:00' },
  },

  apariencia: {
    titulo: 'Aparença',
    tema: 'Tema',
    larga: { auto: 'Automàtica (com el sistema)', light: 'Clar', dark: 'Fosc' },
    corta: { auto: 'Automàtica', light: 'Clar', dark: 'Fosc' },
    autoM3: "Segueix el tema fosc d'Android",
    nota: 'Automàtica segueix el mode clar o fosc que tinguis al mòbil.',
    notaM3: 'Els colors de cada cadena i els preus mantenen el contrast en els dos temes.',
  },

  idioma: {
    titulo: 'Idioma',
    automatico: 'Automàtic',
    automaticoDetalle: (idioma) => `Com el mòbil: ${idioma}`,
    nota: "Els noms dels productes i les respostes de l'assistent arriben en castellà.",
  },

  noEncontrada: {
    titulo: 'Pàgina no trobada',
    cabecera: 'No trobem aquesta pàgina',
    texto: (ruta) =>
      `L'adreça «${ruta}» no existeix o ja no està disponible. Potser l'enllaç és antic o està mal escrit.`,
    inicio: "Anar a l'inici",
    buscar: 'O cerca un producte',
  },
};
