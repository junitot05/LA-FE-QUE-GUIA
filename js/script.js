/* =========================
   VARIABLES GLOBALES
========================= */
let datosEmprendedor = {
  nombre: '',
  apellido: '',
  celular: '',
  negocio: '',
  ruc: '',
  direccion: '',
  descripcion: '',
  categoria: 'Restaurante',
  foto: ''
};
let registroEmprendedorEnProgreso = false;
const URL_APPS_SCRIPT = "https://script.google.com/macros/s/AKfycbyHRunxwySL7Cdkna9vnw1JD2irb9OzRjjFc-uedJ53jg-NZUDfCc210ML1VBWOFaoFmQ/exec";

function obtenerUsuarioActivo() {
  try {
    return JSON.parse(sessionStorage.getItem("usuarioActivo"));
  } catch {
    return null;
  }
}

function actualizarUIUsuario(usuario) {
  const nombreEl = document.getElementById("prof-name");
  const emailEl = document.getElementById("prof-email");
  if (nombreEl) {
    nombreEl.textContent = usuario?.nombre || "Usuario Invitado";
  }
  if (emailEl) {
    emailEl.textContent = usuario?.correo || "Sin sesión iniciada";
  }
}

function obtenerClaveStorage(prefijo) {
  const usuario = obtenerUsuarioActivo();
  const correo = usuario?.correo?.trim().toLowerCase();
  const base = correo || "invitado";
  return `${prefijo}_${base.replace(/[^a-z0-9]+/g, "_")}`;
}

function mostrarLoginRequerido(mensaje) {
  irA("s-login");
  setTimeout(() => {
    openLoginModal();
    mostrarMensajeAuth(mensaje);
  }, 80);
}

function requiereLogin(mensaje) {
  const usuario = obtenerUsuarioActivo();
  if (usuario && usuario.tipo !== "invitado") {
    return true;
  }
  mostrarLoginRequerido(mensaje);
  return false;
}

/* =========================
   BARRA DE CARGA ANIMADA
========================= */
window.addEventListener("load", () => {
  actualizarUIUsuario(obtenerUsuarioActivo());
  cargarFavoritos();
  cargarDatosGuardados();
  inicializarMapa();

  const barra = document.querySelector(".barra-progreso");
  const porcentaje = document.querySelector(".texto-carga");
  let progreso = 0;

  const intervalo = setInterval(() => {
    progreso += Math.floor(Math.random() * 8) + 2;
    if (progreso >= 100) {
      progreso = 100;
      clearInterval(intervalo);

      setTimeout(() => {
        const sesionActiva = obtenerUsuarioActivo();
        if (sesionActiva) {
          actualizarUIUsuario(sesionActiva);
          irA("s-anuncio");
        } else {
          irA("s-login");
        }
      }, 500);
    }
    barra.style.width = progreso + "%";
    porcentaje.textContent = progreso + "% Cargando...";
  }, 120);
});

/* =========================
   MAPA LEAFLET Y CAPAS
========================= */
let mapa;
let capasLugares;
let routingLine = null;
let lugarSeleccionado = null;
let categoriaActivaMapa = null;
const centroFerreñafe = [-6.6389, -79.7889];
const userPos = [-6.6392, -79.7880];

const lugaresFerreñafe = [
  {
    id: 'sican',
    nombre: 'Museo Nacional de Sicán',
    categoria: 'Turismo',
    categoriaMenu: 'Turismo',
    clase: 'cultura',
    emoji: '🏛️',
    pos: [-6.623921181118521, -79.78611103532864],
    estrellas: '⭐⭐⭐⭐⭐ (4.9)',
    direccion: 'Av. Batán Grande s/n, Ferreñafe',
    horario: 'Lunes- Dom: 9:00 AM - 5:00 PM',
    precio: 'Entrada General: S/. 5.00',
    descripcion: 'Espacio museográfico dedicado a la cultura Lambayeque o Sicán. Exhibe la majestuosa máscara de oro y los tesoros del Señor de Sicán.',
    opiniones: [
      '¡Increíble museo! La colección de oro es impresionante.',
      'Excelente guía y mucha historia norteña.'
    ]
  },
  {
    id: 'PICANTERÍA ROSITA INGA 🍽️',
    nombre: 'Picantetería Rosita Inga',
    categoria: 'Restaurantes',
    categoriaMenu: 'Restaurantes',
    clase: 'comida',
    emoji: '🍲',
    pos: [-6.638850515473491, -79.79318940362944],
    estrellas: '⭐⭐⭐⭐⭐ (4.8)',
    direccion: 'Av. Tacna 625, Ferreñafe 14311',
    horario: 'Lun - Dom: 09:00 AM - 5:00 PM',
    precio: 'Platos desde S/. 12',
    descripcion: 'EL mejor lugar para disfrutar de la auténtica comida ferreñafana. Especialidad en platos típicos y picantes de la región.',
    opiniones: [
      'La mejor causa ferreñafana que he probado.',
      'Atención rápida y porciones muy generosas.'
    ]
  },
  {
    id: 'iglesia',
    nombre: 'Iglesia Santa Lucía',
    categoria: 'Iglesia',
    categoriaMenu: 'Iglesia',
    clase: 'patrimonio',
    emoji: '⛪',
    pos: [-6.639531975210707, -79.78826181981262],
    estrellas: '⭐⭐⭐⭐⭐ (4.7)',
    direccion: 'Frente a la Plaza de Armas, Ferreñafe',
    horario: 'Abierto todos los días',
    precio: 'La fe de DIOS',
    descripcion: 'Templo de arquitectura barroca colonial construida en 1552. Destaca su hermosa fachada y su altar mayor de cedro labrado.',
    opiniones: [
      'Una joya de la arquitectura colonial en el norte.',
      'Muy tranquila e imponente en el centro.'
    ]
  },
  {
    id: 'iglesia',
    nombre: 'Iglesia Virgen de la Candelaria',
    categoria: 'Iglesia',
    categoriaMenu: 'Iglesia',
    clase: 'patrimonio',
    emoji: '⛪',
    pos: [-6.639294845389553, -79.79347901227948],
    estrellas: '⭐⭐⭐⭐⭐ (4.7)',
    direccion: '595 Av. Tacna',
    horario: 'Sab - Dom: 8:00 AM - 6:00 PM',
    precio: 'La de de DIOS',
    descripcion: 'Templo de horación para los habitantes de pueblo nuevo',
    opiniones: [
      'Una joya de una arquitectura bien desarrollada.',
      'Espacio pequeño pero acogedor para la comunidad.'
    ]
  },
  {
    id: 'plaza',
    nombre: 'Plaza de Arma s de Ferreñafe',
    categoria: 'Recreo',
    categoriaMenu: 'Recreo',
    clase: 'patrimonio',
    emoji: '🏞️',
    pos: [-6.639054353800597, -79.78799781795894],
    estrellas: '⭐⭐⭐⭐⭐ (4.8)',
    direccion: 'Bolivar 408',
    horario: 'Abierto 24 horas',
    precio: 'Ingreso Libre',
    descripcion: 'El corazón verde de la ciudad con su tradicional pileta central, hermosos jardines y espacio de encuentro tradicional.',
    opiniones: [
      'Hermosa plaza con sombra y ambiente familiar.',
      'Ideal para pasear de noche y probar postres típicos.'
    ]
  },
  {
    id: 'postres',
    nombre: 'Pastelería LULY',
    categoria: 'Restaurantes',
    categoriaMenu: 'Restaurantes',
    clase: 'comida',
    emoji: '🍰',
    pos: [-6.640088341321135, -79.78893594173643],
    estrellas: '⭐⭐⭐⭐⭐ (4.6)',
    direccion: 'Juana Castro de Bulnes 401',
    horario: 'Lun - Dom: 8:00 AM - 10:00 PM',
    precio: 'Postres desde S/. 5',
    descripcion: 'Famosa por los mejores postres creados en casa',
    opiniones: [
      'Los alfajores se deshacen en la boca.',
      'Delicioso cheesecake de maracuyá.'
    ]
  },
  {
    id: 'Hoteles',
    nombre: 'Aladinno Suites',
    categoria: 'Hoteles',
    categoriaMenu: 'Hoteles',
    clase: 'hotel',
    emoji: '🏨',
    pos: [-6.642756027612215, -79.79116178912267],
    estrellas: '⭐⭐⭐⭐ (4.4)',
    direccion: 'Calle Bolognesi 220, Ferreñafe',
    horario: '24 horas',
    precio: 'Desde S/. 20 la hora',
    descripcion: 'Hotel cómodo para viajeros y turistas que visitan la ciudad.',
    opiniones: [
      'Muy buena ubicación para recorrer la ciudad.',
      'Habitaciones cómodas y atención amable.'
    ]
  },
  {
    id: 'comida',
    nombre: 'DPASADITA RESTAURANT',
    categoria: 'Restaurantes',
    categoriaMenu: 'Restaurantes',
    clase: 'Restaurantes',
    emoji: '🍽️',
    pos: [-6.638204984506496, -79.78857949141698],
    estrellas: '⭐⭐⭐⭐ (4.3)',
    direccion: 'Nicanor Carmona 516,Ferreñafe',
    horario: '8:00 AM - 11:00 PM',
    precio: 'DESDE 10 SOLES SOLICITA TU RICO MENÚ CON ENTRADA Y REFRESCO',
    descripcion: 'Cada sabor se encuentra en la preparación , ingredientes y sobretodo en el amor al cocinar cada plato',
    opiniones: [
      'Atención rápida y buen servicio.',
      'Muy práctico para repostar en la ciudad.'
    ]
  },
  {
    id: 'Tiendita de la Esquina',
    nombre: 'TIENDA ESPERANZA',
    categoria: '',
    categoriaMenu: '',
    clase: '',
    emoji: '🏪',
    label: 'TIENDA ESPERANZA',
    pos: [-6.6310960, -79.7964680],
    estrellas: '⭐⭐⭐⭐ (4.5)',
    direccion: 'Carlos Manuel Cox 110, Induamerica)',
    horario: '8.00 AM - 6:30 PM',
    precio: 'Artículos de primera necesidad , accesorios , entre otros',
    taken: false,
    descripcion: 'NUEVOS ARTÍCULOS TE ESPERAN - TIENDA ESPERANZA',
    opiniones: [
      'Muy bonito y la atención de maravilla',
      'Excelente atención y cámaras de seguridad.'
    ]
  },
  {
    id: 'GRIFO SEÑOR DE SIPAN',
    nombre: 'GRIFO SEÑOR DE SIPAN',
    categoria: 'gasolineria',
    clase: 'Gasolineria',
    emoji: '⛽',
    label: 'S/. 5.00',
    pos: [-6.641167483092176, -79.78979192346465],
    estrellas: '⭐⭐⭐⭐ (4.6)',
    direccion: 'San Martin 101, Ferreñafe',
    horario: '24 hr / 7 d',
    precio: 'Tarifa: S/. 5.00 gas',
    espacios: '2 DISPONIBLES',
    taken: false,
    descripcion: 'Atención inmediata y de buena manera',
    opiniones: [
      'Buena ubicación .',
      'Espacios amplios y fácil maniobra.'
    ]
  },
  {
    id: 'mercado_ferreñafe',
    nombre: 'Mercado Central Ferreñafe',
    categoria: 'mercados',
    clase: 'mercados',
    emoji: '🛒',
    label: 'MERCADILLO CENTRAL',
    pos: [-6.636734454582654, -79.79159969141709],
    estrellas: '⭐⭐⭐⭐⭐ (4.8)',
    direccion: 'Av. Tacna 326, Ferreñafe',
    horario: '8:00 AM - 5:30 PM',
    descripcion: 'Ideal para visitantes del Museo Sicán. Amplia playa de estacionamiento para vehículos particulares y vans.',
    opiniones: [
      'Perfecto para realizar compras semanales.',
      'Muy económico la mayoría de cosas y productos de la región.',
    ]
  },
  {
    id: 'mercado_Santa_Lucía',
    nombre: 'Mercado Santa Lucía',
    categoria: 'mercados',
    clase: 'mercados',
    emoji: '🛒',
    pos: [-6.636782410812738, -79.79190546324179],
    estrellas: '⭐⭐⭐⭐ (4.3)',
    direccion: 'Av. Tacna 535',
    horario: '8:00 AM - 5:30M',
    descripcion: 'Ubicación estratégica frente a la zona de comercio y restaurantes típicos.',
    opiniones: [
      'Conveniente para ir a hacer compras.',
      'Suele pararse lleno por la mañana.'
    ]
  }
];

function crearIconoLeaflet(lugar) {
  const esCochera = lugar.categoria === 'Cocheras';
  const texto = esCochera ? `${lugar.emoji} ${lugar.label}` : `${lugar.emoji} ${lugar.nombre}`;
  const clsExtra = lugar.taken ? 'taken' : '';
  const claseBubble = `marker-bubble ${lugar.clase} ${clsExtra}`;

  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `<div class="${claseBubble}" title="${lugar.nombre}">${texto}</div>`,
    iconSize: [esCochera ? 80 : 120, 32],
    iconAnchor: [esCochera ? 40 : 60, 32],
    popupAnchor: [0, -32]
  });
}

function inicializarMapa() {
  const contenedor = document.getElementById("mapa-leaflet");
  if (!contenedor || typeof L === "undefined") return;

  const baseCalles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  });
  const baseClaro = L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    maxZoom: 20,
    attribution: '&copy; <a href="https://carto.com/attributions">CARTO</a>'
  });

  mapa = L.map(contenedor, {
    center: centroFerreñafe,
    zoom: 15,
    layers: [baseCalles],
    zoomControl: false
  });

  const turismo = L.layerGroup();
  const hoteles = L.layerGroup();
  const iglesias = L.layerGroup();
  const gasolineria = L.layerGroup();
  const restaurantes = L.layerGroup();
  const recreo = L.layerGroup();

  lugaresFerreñafe.forEach(lugar => {
    const marker = L.marker(lugar.pos, { icon: crearIconoLeaflet(lugar) });

    const popupHtml = `
      <div style="font-family:'DM Sans',sans-serif; min-width:140px;">
        <div style="font-weight:700; font-size:13px; color:#1b7a4e; margin-bottom:3px;">
          ${lugar.emoji} ${lugar.nombre}
        </div>
        <div style="font-size:11px; color:#666; margin-bottom:5px;">${lugar.direccion}</div>
        <div style="font-size:11px; font-weight:600; color:#333; margin-bottom:6px;">${lugar.precio || lugar.estrellas}</div>
        <button onclick="seleccionarLugarPorId('${lugar.id}')" style="width:100%; padding:5px 8px; background:#1b7a4e; color:#fff; border:none; border-radius:6px; font-size:11px; font-weight:600; cursor:pointer;">
          Ver detalle y ruta
        </button>
      </div>
    `;
    marker.bindPopup(popupHtml);
    marker.on('click', () => {
      seleccionarLugar(lugar);
    });

    const categoriaApp = lugar.categoriaMenu || 'Turismo';
    if (categoriaApp === 'Turismo') turismo.addLayer(marker);
    else if (categoriaApp === 'Hoteles') hoteles.addLayer(marker);
    else if (categoriaApp === 'Iglesia') iglesias.addLayer(marker);
    else if (categoriaApp === 'Gasolineria') gasolineria.addLayer(marker);
    else if (categoriaApp === 'Restaurantes') restaurantes.addLayer(marker);
    else if (categoriaApp === 'Recreo') recreo.addLayer(marker);
  });

  // Marcador de ubicación del usuario
  const userIcon = L.divIcon({
    className: 'custom-user-marker',
    html: `<div class="user-location-dot" title="Tu ubicación actual"></div>`,
    iconAnchor: [9, 9]
  });
  userMarker = L.marker(userPos, { icon: userIcon }).addTo(mapa).bindPopup("<strong>Tu Ubicación Actual</strong><br>ACTUALIZADA A 3 METROS");

  const rutaCausa = L.polyline([
    [-6.6389, -79.7889], [-6.6412, -79.7865]
  ], { color: "#c8860a", weight: 4, dashArray: "8 6" });

  capasLugares = {
    "Turismo 🏛️": turismo,
    "Hoteles 🏨": hoteles,
    "Iglesia ⛪": iglesias,
    "Gasolineria ⛽": gasolineria,
    "Restaurantes 🍽️": restaurantes,
    "Recreo 🌳": recreo,
    "Ruta de la causa 🥔": rutaCausa
  };

  turismo.addTo(mapa);
  hoteles.addTo(mapa);
  iglesias.addTo(mapa);
  gasolineria.addTo(mapa);
  restaurantes.addTo(mapa);
  recreo.addTo(mapa);

  L.control.layers({ "Calles": baseCalles, "Mapa claro": baseClaro }, capasLugares, {
    collapsed: true,
    position: "topright"
  }).addTo(mapa);

  const searchInput = document.getElementById("mapa-search");
  if (searchInput) {
    searchInput.addEventListener("input", buscarLugarEnMapa);
  }

  setTimeout(() => {
    if (mapa) mapa.invalidateSize();
  }, 250);
}

function mapaZoom(delta) {
  if (mapa) mapa.setZoom(mapa.getZoom() + delta);
}

function centrarMapa() {
  if (mapa) mapa.setView(centroFerreñafe, 15);
}

function normalizarCategoria(categoria) {
  return (categoria || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

function obtenerLugaresPorCategoria(categoria) {
  const clave = normalizarCategoria(categoria);
  return lugaresFerreñafe.filter(lugar => normalizarCategoria(lugar.categoriaMenu || lugar.categoria) === clave);
}

function mostrarListaCategoria(categoria) {
  const listaEl = document.getElementById("categoria-lista");
  if (!listaEl) return;

  const lugares = obtenerLugaresPorCategoria(categoria);
  categoriaActivaMapa = categoria;

  if (!lugares.length) {
    listaEl.innerHTML = "";
    listaEl.hidden = true;
    return;
  }

  const nombreCategoria = categoria.charAt(0).toUpperCase() + categoria.slice(1);
  listaEl.innerHTML = `
    <h4>${nombreCategoria}</h4>
    ${lugares.map(lugar => `
      <button class="categoria-item" type="button" onclick="seleccionarCategoriaLugar('${lugar.id}', '${categoria}')">
        <span>
          <strong>${lugar.emoji || '📍'} ${lugar.nombre}</strong>
          <small>${lugar.direccion}</small>
        </span>
        <span>›</span>
      </button>
    `).join('')}
  `;
  listaEl.hidden = false;
}

function seleccionarCategoriaLugar(id, categoria) {
  const lugar = lugaresFerreñafe.find(item => item.id === id);
  if (!lugar) return;

  mostrarListaCategoria(categoria);
  seleccionarLugar(lugar);
  if (mapa) {
    mapa.flyTo(lugar.pos, 16, { animate: true });
  }
  comoLlegarA(lugar.pos[0], lugar.pos[1]);
}

function abrirCategoria(categoria) {
  irA("s-mapa");
  setTimeout(() => {
    mostrarListaCategoria(categoria);
    const lugares = obtenerLugaresPorCategoria(categoria);
    if (lugares.length) {
      const primerLugar = lugares[0];
      seleccionarLugar(primerLugar);
      if (mapa) mapa.flyTo(primerLugar.pos, 16, { animate: true });
      comoLlegarA(primerLugar.pos[0], primerLugar.pos[1]);
    }
  }, 220);
}

function buscarLugarEnMapa(evento) {
  const termino = evento.target.value.toLowerCase().trim();
  if (!mapa || !termino) {
    centrarMapa();
    return;
  }

  const lugar = lugaresFerreñafe.find(item =>
    item.nombre.toLowerCase().includes(termino) ||
    item.categoria.toLowerCase().includes(termino) ||
    item.direccion.toLowerCase().includes(termino)
  );

  if (lugar) {
    mapa.flyTo(lugar.pos, 17, { animate: true });
    seleccionarLugar(lugar);
  }
}

/* =========================
   NAVEGACIÓN DE PANTALLAS
========================= */
function irA(idPantalla) {
  const pantallasProtegidas = ["s-favoritos", "s-perfil"];
  const usuario = obtenerUsuarioActivo();
  const esInvitado = !usuario || usuario.tipo === "invitado";

  if (pantallasProtegidas.includes(idPantalla) && esInvitado) {
    mostrarLoginRequerido("Inicia sesión para acceder a Guardados y Perfil.");
    return;
  }

  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(idPantalla).classList.add("active");

  document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("on"));
  const botonActivo = document.querySelector(`.nav-item[onclick="irA('${idPantalla}')"]`);
  if (botonActivo) botonActivo.classList.add("on");

  if (idPantalla === 's-mapa' && mapa) {
    setTimeout(() => {
      mapa.invalidateSize();
      if (categoriaActivaMapa) {
        mostrarListaCategoria(categoriaActivaMapa);
      }
    }, 150);
  }
}

/* =========================
   INICIO DE SESIÓN
========================= */
function openLoginModal() {
  cambiarModoAuth("login");
  document.getElementById("login-modal").classList.add("show");
}
function openRegisterModal() {
  cambiarModoAuth("register");
  document.getElementById("login-modal").classList.add("show");
}
function cambiarModoAuth(modo) {
  const esRegistro = modo === "register";
  document.getElementById("auth-login-content").classList.toggle("auth-content-hidden", esRegistro);
  document.getElementById("auth-register-content").classList.toggle("auth-content-hidden", !esRegistro);
  document.getElementById("tab-login").classList.toggle("active", !esRegistro);
  document.getElementById("tab-register").classList.toggle("active", esRegistro);
  const mensaje = document.getElementById("auth-message");
  mensaje.textContent = "";
  mensaje.classList.remove("show");
  document.getElementById("auth-saving").classList.remove("show");
  document.getElementById("auth-success").classList.remove("show");
}
function cerrarLoginModal() {
  document.getElementById("login-modal").classList.remove("show");
}
function mostrarMensajeAuth(mensaje) {
  const elemento = document.getElementById("auth-message");
  elemento.textContent = mensaje;
  elemento.classList.add("show");
}
function llamarAppsScriptJsonP(datos) {
  return new Promise((resolve, reject) => {
    const callbackName = `__appsScript_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const timeoutMs = 8000;
    const url = new URL(URL_APPS_SCRIPT);

    Object.entries(datos).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.append(key, String(value));
      }
    });

    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;

    const limpiar = () => {
      clearTimeout(timeoutId);
      delete window[callbackName];
      script.remove();
    };

    const timeoutId = setTimeout(() => {
      limpiar();
      reject(new Error("Timeout mientras se esperaba la respuesta de la Web App."));
    }, timeoutMs);

    window[callbackName] = (respuesta) => {
      limpiar();
      resolve(respuesta);
    };

    script.onerror = () => {
      limpiar();
      reject(new Error("No se pudo cargar la Web App desde el navegador local."));
    };

    document.body.appendChild(script);
  });
}

function enviarDatosUsuarios(datos) {
  return llamarAppsScriptJsonP(datos);
}

async function validarUsuarioEnServidor(nombre, correo, clave) {
  try {
    const data = await llamarAppsScriptJsonP({
      tipo: "usuario",
      accion: "validar",
      nombre,
      correo,
      clave
    });

    if (data.estado !== "OK_LOGIN") {
      return { estado: "ERROR", debug: data.debug || "" };
    }

    return { estado: "OK_LOGIN", debug: data.debug || "" };
  } catch (err) {
    throw new Error("Error: " + err.message);
  }
}


// // Timeout: si no se ejecutó en 5s
// setTimeout(() => {
//   if (window[callback]) {
//     console.error("⏱️ Timeout: callback no se ejecutó");
//     limpiar();
//     reject(new Error("Timeout: servidor no respondió a tiempo"));
//   }
// }, 5000); 
async function confirmarLogin() {
  const nombre = document.getElementById("login-nombre").value.trim();
  const correo = document.getElementById("login-correo").value.trim().toLowerCase();
  const clave = document.getElementById("login-clave").value.trim();
  const botonLogin = document.querySelector("#auth-login-content .auth-submit");

  if (!nombre || !correo || clave.length < 6) {
    mostrarMensajeAuth("Completa todos los datos. La contraseña debe tener mínimo 6 caracteres.");
    return;
  }

  botonLogin.disabled = true;
  botonLogin.textContent = "Validando...";
  document.getElementById("auth-saving").classList.add("show");
  document.getElementById("auth-message").classList.remove("show");

  let respuesta;
  try {
    respuesta = await validarUsuarioEnServidor(nombre, correo, clave);
    console.log("🔍 Respuesta completa del servidor:", respuesta);
    console.log("🔍 Debug info:", respuesta.debug);
  } catch (error) {
    console.error("❌ Error de validación:", error);
    document.getElementById("auth-saving").classList.remove("show");
    botonLogin.disabled = false;
    botonLogin.textContent = "Ingresar";
    mostrarMensajeAuth("Error: No se pudo contactar el servidor. Verifica que el Web App esté publicado correctamente.");
    return;
  }

  document.getElementById("auth-saving").classList.remove("show");
  botonLogin.disabled = false;
  botonLogin.textContent = "Ingresar";

  if (!respuesta || respuesta.estado !== "OK_LOGIN") {
    console.warn("⚠️ Login failed. Estado:", respuesta?.estado);
    mostrarMensajeAuth("El correo, nombre o la contraseña no son válidos.");
    return;
  }

  const usuario = { nombre, correo, tipo: "usuario" };
  sessionStorage.setItem("usuarioActivo", JSON.stringify(usuario));
  actualizarUIUsuario(usuario);
  cargarFavoritos();

  cerrarLoginModal();
  irA("s-anuncio");
}
async function confirmarRegistroUsuario() {
  const nombre = document.getElementById("registro-nombre").value.trim();
  const correo = document.getElementById("registro-correo").value.trim().toLowerCase();
  const clave = document.getElementById("registro-clave").value;
  const confirmacion = document.getElementById("registro-clave-confirmacion").value;

  if (!nombre || !correo || clave.length < 6 || !confirmacion) {
    mostrarMensajeAuth("Completa todos los datos. La contraseña debe tener mínimo 6 caracteres.");
    return;
  }
  if (clave !== confirmacion) {
    mostrarMensajeAuth("Las contraseñas no coinciden.");
    return;
  }

  const usuarios = JSON.parse(localStorage.getItem("usuariosGuia") || "[]");

  const botonRegistro = document.getElementById("registro-usuario-submit");
  const indicadorGuardado = document.getElementById("auth-saving");
  const indicadorExito = document.getElementById("auth-success");
  botonRegistro.disabled = true;
  botonRegistro.textContent = "Guardando...";
  indicadorGuardado.classList.add("show");
  indicadorExito.classList.remove("show");
  document.getElementById("auth-message").classList.remove("show");

  try {
    const data = await enviarDatosUsuarios({
      tipo: "usuario",
      hoja: "Usuarios",
      accion: "registrar",
      nombre,
      correo,
      clave,
      fecha: new Date().toISOString()
    });

    if (data.estado !== "OK_REGISTRO") {
      throw new Error(data.debug || "La respuesta del servidor no fue válida.");
    }

    usuarios.push({ nombre, correo, clave });
    localStorage.setItem("usuariosGuia", JSON.stringify(usuarios));
    indicadorGuardado.classList.remove("show");
    indicadorExito.classList.add("show");
  } catch (error) {
    console.warn("No se pudo guardar el usuario:", error);
    indicadorGuardado.classList.remove("show");
    mostrarMensajeAuth("Fallo de red o Web App no publicado. Revisa la URL y la publicación de Apps Script.");
    return;
  } finally {
    botonRegistro.disabled = false;
    botonRegistro.textContent = "Crear cuenta";
  }

  document.getElementById("login-nombre").value = nombre;
  document.getElementById("login-correo").value = correo;
  document.getElementById("login-clave").value = clave;
  cambiarModoAuth("login");
  indicadorExito.classList.add("show");
  mostrarMensajeAuth("Cuenta creada. Ahora puedes iniciar sesión.");
}
function continuarComoInvitado() {
  const usuarioInvitado = { nombre: "Usuario Invitado", correo: "invitado@local", tipo: "invitado" };
  sessionStorage.setItem("usuarioActivo", JSON.stringify(usuarioInvitado));
  actualizarUIUsuario(usuarioInvitado);
  cargarFavoritos();
  cerrarLoginModal();
  irA("s-anuncio");
}
function loginGuest() {
  continuarComoInvitado();
}
function cerrarSesion() {
  sessionStorage.removeItem("usuarioActivo");
  actualizarUIUsuario(null);
  irA("s-login");
}

/* =========================
   TÉRMINOS Y CONDICIONES
========================= */
function mostrarTerminos(e) {
  e.preventDefault();
  document.getElementById("terms-popup").classList.add("show");
}
function cerrarTerminos() {
  document.getElementById("terms-popup").classList.remove("show");
}
function aceptarTerminos() {
  cerrarTerminos();
  alert("¡Has aceptado los términos correctamente!");
}

/* =========================
   GUARDADO DE FOTO Y ENVÍO A TU HOJA
========================= */
function guardarFotoNegocio(input) {
  const archivo = input.files[0];
  if (!archivo) return;

  if (!archivo.type.startsWith("image/")) {
    mostrarErroresEmprendedor([{ id: "foto-neg", mensaje: "Selecciona un archivo de imagen válido." }]);
    return;
  }

  limpiarErrorCampo(input);

  const lector = new FileReader();
  lector.onload = function (e) {
    const imagenBase64 = e.target.result;
    datosEmprendedor.foto = imagenBase64;
    localStorage.setItem("fotoNegocioGuardada", imagenBase64);

    const contenedor = document.getElementById("foto-prev-neg");
    contenedor.innerHTML = `<img src="${imagenBase64}" alt="Foto del negocio" style="max-width:100%; max-height:150px; border-radius:8px;">`;
    document.getElementById("texto-subir-foto").textContent = "✅ Foto cargada correctamente";
  };
  lector.readAsDataURL(archivo);
}

function cargarDatosGuardados() {
  const fotoGuardada = localStorage.getItem("fotoNegocioGuardada");
  if (fotoGuardada) {
    datosEmprendedor.foto = fotoGuardada;
    const contenedor = document.getElementById("foto-prev-neg");
    if (contenedor) {
      contenedor.innerHTML = `<img src="${fotoGuardada}" alt="Foto guardada" style="max-width:100%; max-height:150px; border-radius:8px;">`;
      document.getElementById("texto-subir-foto").textContent = "✅ Foto cargada previamente";
    }
  }
}

function selChip(elemento) {
  document.querySelectorAll(".chip").forEach(c => c.classList.remove("on"));
  elemento.classList.add("on");
  datosEmprendedor.categoria = elemento.textContent;
}

function limpiarFormularioEmprendedor() {
  [
    "emp-nombre",
    "emp-apellido",
    "emp-celular",
    "emp-negocio",
    "emp-ruc",
    "emp-direccion",
    "emp-descripcion"
  ].forEach(id => {
    const campo = document.getElementById(id);
    if (campo) campo.value = "";
  });

  const inputFoto = document.getElementById("foto-neg");
  if (inputFoto) inputFoto.value = "";

  const vistaPrevia = document.getElementById("foto-prev-neg");
  if (vistaPrevia) vistaPrevia.innerHTML = "";

  const textoFoto = document.getElementById("texto-subir-foto");
  if (textoFoto) textoFoto.textContent = "📷 Subir foto del negocio";

  document.querySelectorAll(".chip").forEach(chip => chip.classList.remove("on"));
  const categoriaInicial = document.querySelector(".chip");
  if (categoriaInicial) categoriaInicial.classList.add("on");

  datosEmprendedor = {
    nombre: '',
    apellido: '',
    celular: '',
    negocio: '',
    ruc: '',
    direccion: '',
    descripcion: '',
    categoria: categoriaInicial ? categoriaInicial.textContent : 'Restaurante',
    foto: ''
  };
  localStorage.removeItem("fotoNegocioGuardada");
}

function mostrarRegistroPopup() {
  const popup = document.getElementById("registro-popup");
  if (popup) popup.classList.add("show");
}

function cerrarRegistroPopup() {
  const popup = document.getElementById("registro-popup");
  if (popup) popup.classList.remove("show");
  irA("s-login");
}

function limpiarErrorCampo(campo) {
  campo.classList.remove("campo-invalido");
  campo.removeAttribute("aria-invalid");

  const mensaje = document.getElementById(`error-${campo.id}`);
  if (mensaje) mensaje.textContent = "";

  const mensajeGeneral = document.getElementById("emp-form-message");
  if (mensajeGeneral) mensajeGeneral.classList.remove("show");
}

function mostrarErroresEmprendedor(errores) {
  errores.forEach(error => {
    const campo = document.getElementById(error.id);
    const mensaje = document.getElementById(`error-${error.id}`);

    if (campo) {
      campo.classList.add("campo-invalido");
      campo.setAttribute("aria-invalid", "true");
    }
    if (mensaje) mensaje.textContent = error.mensaje;
  });

  const mensajeGeneral = document.getElementById("emp-form-message");
  if (mensajeGeneral && errores.length) {
    mensajeGeneral.textContent = "Revisa los campos marcados antes de enviar la solicitud.";
    mensajeGeneral.classList.add("show");
  }
}

function validarDatosEmprendedor(datos) {
  const soloTexto = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ .'-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/;
  const soloDigitos = /^\d+$/;
  const direccionValida = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+(?:[ .,'#/-]+[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+)*$/;
  const direccionTieneTexto = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(datos.direccion);
  const direccionTieneNumero = /\d/.test(datos.direccion);
  const errores = [];

  if (!soloTexto.test(datos.nombre)) errores.push({ id: "emp-nombre", mensaje: "Ingresa solo letras en los nombres." });
  if (!soloTexto.test(datos.apellido)) errores.push({ id: "emp-apellido", mensaje: "Ingresa solo letras en los apellidos." });
  if (!soloDigitos.test(datos.celular) || datos.celular.length !== 9) {
    errores.push({ id: "emp-celular", mensaje: "Debe contener exactamente 9 dígitos." });
  }
  if (!soloTexto.test(datos.negocio)) errores.push({ id: "emp-negocio", mensaje: "Ingresa solo letras en el nombre del negocio." });
  if (!soloDigitos.test(datos.ruc) || datos.ruc.length < 8 || datos.ruc.length > 11) {
    errores.push({ id: "emp-ruc", mensaje: "Debe contener entre 8 y 11 dígitos." });
  }
  if (!direccionValida.test(datos.direccion) || !direccionTieneTexto || !direccionTieneNumero) {
    errores.push({ id: "emp-direccion", mensaje: "Incluye texto y número, por ejemplo: Calle 123, Centro." });
  }

  return errores;
}

function registrarEmprendedor() {
  if (registroEmprendedorEnProgreso) return;

  document.querySelectorAll("#s-emprendedor input, #s-emprendedor textarea").forEach(limpiarErrorCampo);

  // Recolectar datos del formulario
  const datos = {
    tipo: "emprendedor",
    hoja: "Hoja 1",
    nombre: document.getElementById("emp-nombre").value.trim(),
    apellido: document.getElementById("emp-apellido").value.trim(),
    celular: document.getElementById("emp-celular").value.trim(),
    negocio: document.getElementById("emp-negocio").value.trim(),
    ruc: document.getElementById("emp-ruc").value.trim(),
    direccion: document.getElementById("emp-direccion").value.trim(),
    descripcion: document.getElementById("emp-descripcion").value.trim(),
    categoria: datosEmprendedor.categoria,
    foto: datosEmprendedor.foto || ""
  };

  // Validar campos obligatorios
  const errores = [];
  const camposObligatorios = [
    ["emp-nombre", datos.nombre, "Completa tus nombres."],
    ["emp-apellido", datos.apellido, "Completa tus apellidos."],
    ["emp-celular", datos.celular, "Completa tu celular."],
    ["emp-negocio", datos.negocio, "Completa el nombre del negocio."],
    ["emp-ruc", datos.ruc, "Completa tu RUC o DNI."],
    ["emp-direccion", datos.direccion, "Completa la dirección."],
    ["emp-descripcion", datos.descripcion, "Completa la descripción."]
  ];

  camposObligatorios.forEach(([id, valor, mensaje]) => {
    if (!valor) errores.push({ id, mensaje });
  });
  if (!datos.foto) errores.push({ id: "foto-neg", mensaje: "Sube una foto del negocio." });
  if (errores.length) {
    mostrarErroresEmprendedor(errores);
    return;
  }

  const erroresDeFormato = validarDatosEmprendedor(datos);
  if (erroresDeFormato.length) {
    mostrarErroresEmprendedor(erroresDeFormato);
    return;
  }

  registroEmprendedorEnProgreso = true;
  const botonRegistro = document.querySelector('#s-emprendedor .submit-btn');
  if (botonRegistro) {
    botonRegistro.disabled = true;
    botonRegistro.textContent = "Guardando...";
  }

  // Guardado local garantizado
  localStorage.setItem("ultimoRegistro", JSON.stringify(datos));

  // Enviar a tu nueva Google Apps Script Web App
  fetch(URL_APPS_SCRIPT, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(datos)
  })
    .then(() => {
      limpiarFormularioEmprendedor();
      mostrarRegistroPopup();
    })
    .catch(error => {
      console.warn("Manejo de red:", error);
      alert("✅ Registro guardado localmente correctamente.");
      irA("s-inicio");
    })
    .finally(() => {
      registroEmprendedorEnProgreso = false;
      if (botonRegistro) {
        botonRegistro.disabled = false;
        botonRegistro.textContent = "Enviar solicitud";
      }
    });
}
/* =========================
   RUTAS Y MAPA
========================= */
function verRuta(idRuta) {
  const rutas = {
    causa: {
      nombre: "Ruta de la Causa Ferreñafana",
      desc: "Conoce los lugares donde se prepara la mejor causa de la región",
      emoji: "🥔",
      paradas: 2,
      pasos: [
        { n: 1, t: "Restaurante El Tradicional", d: "Prueba la causa rellena de mariscos, preparada con receta de la abuela" },
        { n: 2, t: "Feria Gastronómica Central", d: "Prueba variedades de causa con queso, pollo y aceitunas" }
      ]
    },
    postres: {
      nombre: "Ruta de los Postres",
      desc: "Los dulces típicos que solo se encuentran aquí",
      emoji: "🍰",
      paradas: 2,
      pasos: [
        { n: 1, t: "Pastelería Doña Lucha", d: "Prueba el suspiro a la limeña y mazamorra morada casera" },
        { n: 2, t: "Kiosco del Parque", d: "Mazamorra de calabaza y arroz con leche tradicional" }
      ]
    }
  };

  const ruta = rutas[idRuta] || rutas.causa;
  document.getElementById("rd-emoji").textContent = ruta.emoji;
  document.getElementById("rd-nombre").textContent = ruta.nombre;
  document.getElementById("rd-desc").textContent = ruta.desc;
  document.getElementById("rd-paradas").textContent = ruta.paradas;

  const contenedorPasos = document.getElementById("rd-pasos");
  contenedorPasos.innerHTML = "";
  ruta.pasos.forEach(paso => {
    contenedorPasos.innerHTML += `
      <div class="paso">
        <div class="paso-n">${paso.n}</div>
        <div class="paso-txt">
          <h4>${paso.t}</h4>
          <p>${paso.d}</p>
        </div>
      </div>
    `;
  });

  irA("s-ruta-detalle");
}

function seleccionarLugar(lugar) {
  lugarSeleccionado = lugar;
  const popup = document.getElementById("popup-lugar");
  if (!popup) return;

  const icoEl = document.getElementById("pp-ico");
  if (icoEl) icoEl.textContent = lugar.emoji || "📍";

  const nameEl = document.getElementById("pp-name");
  if (nameEl) nameEl.textContent = lugar.nombre;

  const starsEl = document.getElementById("pp-stars");
  if (starsEl) starsEl.textContent = lugar.estrellas || "⭐⭐⭐⭐⭐";

  const firstTab = document.querySelector(".ptab");
  ptab(firstTab, 'info');

  popup.classList.add("show");
  popup.style.display = "block";
}

function seleccionarLugarPorId(id) {
  const lugar = lugaresFerreñafe.find(l => l.id === id);
  if (lugar) {
    seleccionarLugar(lugar);
    if (mapa) mapa.flyTo(lugar.pos, 17, { animate: true });
  }
}

function showPopup(lugar) {
  if (typeof lugar === 'string') {
    const encontrado = lugaresFerreñafe.find(l => l.nombre.toLowerCase().includes(lugar.toLowerCase()) || l.id === lugar);
    if (encontrado) {
      seleccionarLugar(encontrado);
      return;
    }
  }
  document.getElementById("popup-lugar").style.display = "block";
}

function closePopup() {
  document.getElementById("popup-lugar").style.display = "none";
}

function ptab(boton, tipo) {
  document.querySelectorAll(".ptab").forEach(t => t.classList.remove("on"));
  if (boton) boton.classList.add("on");

  const content = document.getElementById("pp-content");
  if (!content || !lugarSeleccionado) return;

  if (tipo === 'info') {
    content.innerHTML = `
      <p style="font-size:12px; color:#555; margin-bottom:6px;"><strong>📍 Dirección:</strong> ${lugarSeleccionado.direccion}</p>
      <p style="font-size:12px; color:#555; margin-bottom:6px;"><strong>🕒 Horario:</strong> ${lugarSeleccionado.horario}</p>
      <p style="font-size:12px; color:#1b7a4e; font-weight:600; margin-bottom:6px;"><strong>💰 ${lugarSeleccionado.categoria === 'Cocheras' ? 'Tarifa' : 'Precio'}:</strong> ${lugarSeleccionado.precio}</p>
      ${lugarSeleccionado.espacios ? `<p style="font-size:12px; color:#1565c0; font-weight:600; margin-bottom:6px;"><strong>🅿️ Espacios:</strong> ${lugarSeleccionado.espacios}</p>` : ''}
      <p style="font-size:12px; color:#444; margin-top:8px; line-height:1.4;">${lugarSeleccionado.descripcion}</p>
    `;
  } else if (tipo === 'ruta') {
    content.innerHTML = `
      <p style="font-size:12px; color:#555; margin-bottom:10px;">Traza el recorrido óptimo desde tu ubicación actual hasta <strong>${lugarSeleccionado.nombre}</strong>.</p>
      <button onclick="comoLlegarActual()" style="width:100%; padding:10px; background:#1b7a4e; color:white; border:none; border-radius:8px; font-weight:600; font-size:13px; cursor:pointer;">
        🗺️ Trazar ruta en el mapa
      </button>
    `;
  } else if (tipo === 'opinion') {
    const ops = lugarSeleccionado.opiniones || ['Sin opiniones aún.'];
    content.innerHTML = ops.map(o => `
      <div style="background:#f4f4f4; padding:8px 10px; border-radius:8px; margin-bottom:6px; font-size:11px; color:#333; line-height:1.3;">
        💬 "${o}"
      </div>
    `).join('');
  }
}

async function comoLlegarA(lat, lng) {
  if (!mapa) return;
  const destination = [lat, lng];

  try {
    const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${userPos[1]},${userPos[0]};${lng},${lat}?overview=full&geometries=geojson`);
    const data = await response.json();

    if (data.routes && data.routes.length > 0) {
      const routeCoords = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);

      if (routingLine) mapa.removeLayer(routingLine);
      routingLine = L.polyline(routeCoords, {
        color: '#1b7a4e',
        weight: 5,
        opacity: 0.85,
        lineJoin: 'round'
      }).addTo(mapa);
    } else {
      throw new Error('Sin ruta de calle');
    }
  } catch (e) {
    if (routingLine) mapa.removeLayer(routingLine);
    routingLine = L.polyline([userPos, destination], {
      color: '#1b7a4e',
      weight: 4,
      opacity: 0.8,
      dashArray: '8, 12'
    }).addTo(mapa);
  }

  mapa.flyTo(destination, 17, { animate: true, duration: 1.2 });
}

function comoLlegarActual() {
  if (lugarSeleccionado) {
    comoLlegarA(lugarSeleccionado.pos[0], lugarSeleccionado.pos[1]);
  }
}

function guardarLugarActual() {
  if (!lugarSeleccionado) return;
  if (!requiereLogin("Inicia sesión para guardar lugares en tus favoritos.")) return;

  const favKey = obtenerClaveStorage("favoritos");
  let favs = JSON.parse(localStorage.getItem(favKey)) || [];
  const existe = favs.some(f => f.nombre === lugarSeleccionado.nombre);
  if (!existe) {
    favs.push({
      nombre: lugarSeleccionado.nombre,
      direccion: lugarSeleccionado.direccion
    });
    localStorage.setItem(favKey, JSON.stringify(favs));
    alert(`✅ "${lugarSeleccionado.nombre}" guardado en Favoritos`);
    cargarFavoritos();
  } else {
    alert(`ℹ️ "${lugarSeleccionado.nombre}" ya está en tus Favoritos`);
  }
}

/* =========================
   FAVORITOS Y MODO OSCURO
========================= */
function cargarFavoritos() {
  const favKey = obtenerClaveStorage("favoritos");
  const lista = document.getElementById("fav-list");
  if (!lista) return;

  let favs = [];
  const guardados = localStorage.getItem(favKey);
  if (guardados) {
    favs = JSON.parse(guardados);
  } else {
    const legado = localStorage.getItem("favoritos");
    if (legado) {
      favs = JSON.parse(legado);
      localStorage.setItem(favKey, JSON.stringify(favs));
      localStorage.removeItem("favoritos");
    }
  }

  lista.innerHTML = "";

  if (favs.length === 0) {
    lista.innerHTML = `<p style="text-align:center; color:#888; margin-top:20px;">No tienes lugares guardados aún</p>`;
    return;
  }

  favs.forEach(fav => {
    lista.innerHTML += `
      <div class="fav-item">
        <div class="fav-name">${fav.nombre}</div>
        <div class="fav-addr">${fav.direccion}</div>
      </div>
    `;
  });
}

function toggleModoOscuro() {
  document.body.classList.toggle("dark");
  const esOscuro = document.body.classList.contains("dark");
  localStorage.setItem("modoOscuro", esOscuro);
}

if (localStorage.getItem("modoOscuro") === "true") {
  document.body.classList.add("dark");
}

/* ============================================================
   MÓDULO DE GEOLOCALIZACIÓN Y STOMP WEBSOCKET
   ============================================================ */
let stompClient = null;

// Capturar posición GPS de forma silenciosa al iniciar para el mapa local
(function iniciarRastreoSilencioso() {
  if (navigator.geolocation) {
    navigator.geolocation.watchPosition(
      (pos) => {
        userPos[0] = pos.coords.latitude;
        userPos[1] = pos.coords.longitude;
        if (userMarker) userMarker.setLatLng(userPos);
      },
      (err) => {
        console.warn("⚠️ Rastreo GPS local:", err.message);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 5000 }
    );
  }
})();

// Conectar a tu servidor STOMP WebSocket en localhost
function conectarStompWebSocket(urlEndpoint = "http://localhost:8080/ws") {
  if (typeof SockJS === "undefined" || typeof Stomp === "undefined") return;

  try {
    const socket = new SockJS(urlEndpoint);
    stompClient = Stomp.over(socket);

    stompClient.connect({}, function (frame) {
      console.log("✅ STOMP WebSocket Conectado en localhost:", frame);
      stompClient.subscribe("/topic/ubicaciones", function (respuesta) {
        const payload = JSON.parse(respuesta.body);
        console.log("📡 Ubicación recibida:", payload);
      });
    }, function (err) {
      console.error("❌ Error STOMP WebSocket en localhost:", err);
    });
  } catch (e) {
    console.warn("No se pudo conectar WebSocket STOMP:", e);
  }
}

// Botón 📍: Centrar suavemente en la ubicación GPS en el mapa
function obtenerMiUbicacion() {
  if (mapa) {
    mapa.flyTo([userPos[0], userPos[1]], 17, { animate: true });
    if (userMarker) {
      userMarker.openPopup();
    }
  }
}