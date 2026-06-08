// Variables de estado
let participantes = JSON.parse(localStorage.getItem('rifa_participantes')) || {};
let config = JSON.parse(localStorage.getItem('rifa_config')) || {
    empresa: "Mi Rifa",
    premio: "Premio Sorpresa",
    precio: "",
    motivo: "",
    loteria: "Lotería Principal",
    fecha: "",
    cierre: "",
    cancelado: false
};
let numeroEditando = null;
const configVacia = {
    empresa: "",
    premio: "",
    precio: "",
    motivo: "",
    loteria: "",
    fecha: "",
    cierre: "",
    cancelado: false
};
const metodosConReferencia = ['Nequi', 'Daviplata'];
let intervaloContador = null;

config = { ...configVacia, ...config };

// Elementos del DOM
const tablero = document.getElementById('tablero');
const modalUsuario = document.getElementById('modal-usuario');
const modalConfig = document.getElementById('modal-config');
const modalListaWa = document.getElementById('modal-lista-wa');
const modalCierre = document.getElementById('modal-cierre');
const modalOpcionesSorteo = document.getElementById('modal-opciones-sorteo');
const tablaCuerpo = document.getElementById('tabla-cuerpo');

function formatearPrecio(precio) {
    const valor = Number(precio);
    if (!valor) {
        return "";
    }

    return valor.toLocaleString('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0
    });
}

function sorteoCerrado() {
    return Boolean(config.cierre) && new Date(config.cierre).getTime() <= Date.now();
}

// Función para generar mensaje de WhatsApp
function generarMensajeWhatsApp(datos, num) {
    const estadoTexto = datos.pago === 'Fiado' 
        ? (datos.pendiente ? 'Pendiente de pago' : 'Pagado') 
        : datos.pago;
    
    let mensaje = `¡Hola ${datos.nombre}! 👋\n\n`;
    mensaje += `Gracias por participar en nuestra rifa "${config.premio}".\n\n`;
    mensaje += `📋 Detalles de tu reserva:\n`;
    mensaje += `• Número: ${num}\n`;
    mensaje += `• Pago: ${datos.pago}${datos.pago === 'Fiado' ? ` (${estadoTexto})` : ''}\n`;
    if (metodosConReferencia.includes(datos.pago) && datos.codigoReferencia) {
        mensaje += `• Codigo de referencia: ${datos.codigoReferencia}\n`;
    }
    if (config.precio) {
        mensaje += `• Precio: ${formatearPrecio(config.precio)}\n`;
    }
    if (config.motivo) {
        mensaje += `• Motivo: ${config.motivo}\n`;
    }
    mensaje += `• Lotería: ${config.loteria}\n`;
    if (config.fecha) {
        mensaje += `• Fecha del sorteo: ${config.fecha}\n`;
    }
    mensaje += `\n📲 ¡Esperamos tu participación!`;
    
    return mensaje;
}

// Función para generar lista completa para WhatsApp
function generarListaWhatsApp() {
    let mensaje = `📊 LISTA DE PARTICIPANTES - ${config.empresa}\n`;
    mensaje += `Premio: ${config.premio}\n`;
    if (config.precio) {
        mensaje += `Precio: ${formatearPrecio(config.precio)}\n`;
    }
    if (config.motivo) {
        mensaje += `Motivo: ${config.motivo}\n`;
    }
    mensaje += `Lotería: ${config.loteria}\n`;
    if (config.fecha) {
        mensaje += `Fecha: ${config.fecha}\n`;
    }
    mensaje += `\n${'='.repeat(30)}\n\n`;
    
    const keys = Object.keys(participantes).sort();
    if (keys.length === 0) {
        mensaje += "No hay participantes registrados.";
    } else {
        keys.forEach(num => {
            const p = participantes[num];
            const estado = p.pago === 'Fiado' 
                ? (p.pendiente ? 'PENDIENTE' : 'PAGADO') 
                : 'PAGADO';
            mensaje += `${num} - ${p.nombre} - ${estado}\n`;
        });
    }
    
    return mensaje;
}

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
    generarTablero();
    cargarConfiguracion();
    actualizarTabla();
    iniciarContadorCierre();

    // Escuchar cambios en el buscador
    document.getElementById('busqueda').addEventListener('input', () => {
        actualizarTabla();
    });

    document.getElementById('pago').addEventListener('change', actualizarCampoReferencia);
    actualizarCampoReferencia();

    document.getElementById('btn-menu-sorteo').addEventListener('click', (e) => {
        e.stopPropagation();
        modalOpcionesSorteo.style.display = 'block';
    });

    document.getElementById('btn-modificar-cierre').addEventListener('click', abrirModalCierre);
    document.getElementById('btn-cancelar-sorteo').addEventListener('click', cancelarSorteo);

    document.getElementById('form-cierre').addEventListener('submit', function(e) {
        e.preventDefault();
        config.cierre = document.getElementById('conf-cierre').value;
        config.cancelado = false;
        guardarConfiguracion();
        cargarConfiguracion();
        generarTablero();
        iniciarContadorCierre();
        cerrarModal('modal-cierre');
        this.reset();
    });

    // Botón de marcar pendiente
    document.getElementById('btn-pendiente').addEventListener('click', () => {
        if (numeroEditando && participantes[numeroEditando]) {
            participantes[numeroEditando].pendiente = !participantes[numeroEditando].pendiente;
            localStorage.setItem('rifa_participantes', JSON.stringify(participantes));
            generarTablero();
            actualizarTabla();
            cerrarModal('modal-usuario');
        }
    });

    // Botón enviar lista WhatsApp
    document.getElementById('btn-enviar-lista-wa').addEventListener('click', () => {
        modalListaWa.style.display = 'block';
    });

    // Boton limpiar todo
    document.getElementById('btn-limpiar-todo').addEventListener('click', limpiarTodo);

    // Form enviar lista WhatsApp
    document.getElementById('form-lista-wa').addEventListener('submit', function(e) {
        e.preventDefault();
        const numero = document.getElementById('wa-numero').value;
        const mensaje = generarListaWhatsApp();
        const urlWa = `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
        window.open(urlWa, '_blank');
        cerrarModal('modal-lista-wa');
        this.reset();
    });
});

// Generar números del 00 al 99
function generarTablero() {
    tablero.innerHTML = '';
    const bloqueado = config.cancelado || sorteoCerrado();
    for (let i = 0; i <= 99; i++) {
        const numStr = i.toString().padStart(2, '0');
        const div = document.createElement('div');
        div.classList.add('numero');
        div.innerText = numStr;
        
        if (participantes[numStr]) {
            const p = participantes[numStr];
            if (p.pago === 'Fiado') {
                if (p.pendiente) {
                    div.classList.add('fiado-pendiente');
                } else {
                    div.classList.add('fiado-pagado');
                }
            } else {
                div.classList.add('ocupado');
            }
        } else if (bloqueado) {
            div.classList.add('bloqueado');
        } else {
            div.onclick = () => abrirRegistro(numStr);
        }
        tablero.appendChild(div);
    }
}

// Abrir modal de registro
function abrirRegistro(numero) {
    document.getElementById('num-seleccionado').innerText = numero;
    document.getElementById('input-num').value = numero;
    
    const p = participantes[numero];
    numeroEditando = null;
    
    if (p && p.pago === 'Fiado') {
        document.getElementById('pago').value = 'Fiado';
        document.getElementById('btn-pendiente').style.display = 'block';
        numeroEditando = numero;
    } else {
        document.getElementById('pago').value = p ? p.pago : 'Efectivo';
        document.getElementById('btn-pendiente').style.display = 'none';
    }
    document.getElementById('nombre').value = p ? p.nombre : '';
    document.getElementById('celular').value = p ? p.celular : '';
    document.getElementById('codigo-referencia').value = p ? (p.codigoReferencia || '') : '';
    actualizarCampoReferencia();
    
    modalUsuario.style.display = 'block';
}

// Cerrar modales
function cerrarModal(id) {
    document.getElementById(id).style.display = 'none';
}

function guardarConfiguracion() {
    localStorage.setItem('rifa_config', JSON.stringify(config));
}

// Guardar Participante
document.getElementById('form-usuario').onsubmit = function(e) {
    e.preventDefault();
    
    const num = document.getElementById('input-num').value;
    const pago = document.getElementById('pago').value;
    const codigoReferencia = metodosConReferencia.includes(pago)
        ? document.getElementById('codigo-referencia').value.trim()
        : '';
    const datos = {
        nombre: document.getElementById('nombre').value,
        celular: document.getElementById('celular').value,
        pago: pago,
        codigoReferencia: codigoReferencia,
        pendiente: pago === 'Fiado'
    };

    participantes[num] = datos;
    localStorage.setItem('rifa_participantes', JSON.stringify(participantes));

    // Abrir WhatsApp solo si no es fiado
    if (datos.pago !== 'Fiado') {
        const mensaje = generarMensajeWhatsApp(datos, num);
        const urlWa = `https://wa.me/${datos.celular}?text=${encodeURIComponent(mensaje)}`;
        window.open(urlWa, '_blank');
    }

    // Resetear y actualizar
    this.reset();
    actualizarCampoReferencia();
    cerrarModal('modal-usuario');
    generarTablero();
    actualizarTabla();
};

// Configuración
document.getElementById('btn-config').onclick = () => {
    document.getElementById('conf-empresa').value = config.empresa;
    document.getElementById('conf-premio').value = config.premio;
    document.getElementById('conf-precio').value = config.precio;
    document.getElementById('conf-motivo').value = config.motivo;
    document.getElementById('conf-loteria').value = config.loteria;
    document.getElementById('conf-fecha').value = config.fecha;
    modalConfig.style.display = 'block';
};

document.getElementById('form-config').onsubmit = function(e) {
    e.preventDefault();
    config = {
        empresa: document.getElementById('conf-empresa').value,
        premio: document.getElementById('conf-premio').value,
        precio: document.getElementById('conf-precio').value,
        motivo: document.getElementById('conf-motivo').value,
        loteria: document.getElementById('conf-loteria').value,
        fecha: document.getElementById('conf-fecha').value,
        cierre: config.cierre,
        cancelado: config.cancelado
    };
    guardarConfiguracion();
    cargarConfiguracion();
    generarTablero();
    cerrarModal('modal-config');
};

function cargarConfiguracion() {
    document.getElementById('display-empresa').innerText = config.empresa || "";
    document.getElementById('display-premio').innerText = config.premio || "";
    document.getElementById('display-precio').innerText = formatearPrecio(config.precio) || "";
    document.getElementById('display-motivo').innerText = config.motivo || "";
    document.getElementById('display-loteria').innerText = config.loteria || "";
    document.getElementById('display-fecha').innerText = config.fecha || "";
    actualizarEstadoSorteo();
}

function actualizarEstadoSorteo() {
    const estado = document.getElementById('estado-sorteo');
    estado.classList.remove('cancelado', 'cerrado');

    if (config.cancelado) {
        estado.innerText = 'Sorteo cancelado';
        estado.classList.add('cancelado');
        return;
    }

    if (sorteoCerrado()) {
        estado.innerText = 'Sorteo cerrado';
        estado.classList.add('cerrado');
        return;
    }

    estado.innerText = 'Sorteo activo';
}

function actualizarContadorCierre() {
    const contador = document.getElementById('contador-cierre');
    const caja = contador.parentElement;
    caja.classList.remove('alerta', 'cancelado');

    if (config.cancelado) {
        contador.innerText = 'Cancelado';
        caja.classList.add('cancelado');
        return;
    }

    if (!config.cierre) {
        contador.innerText = 'Sin definir';
        return;
    }

    const diferencia = new Date(config.cierre).getTime() - Date.now();
    if (diferencia <= 0) {
        const yaEstabaCerrado = contador.innerText === 'Cerrado';
        contador.innerText = 'Cerrado';
        caja.classList.add('alerta');
        if (!yaEstabaCerrado) {
            actualizarEstadoSorteo();
            generarTablero();
        }
        return;
    }

    const dias = Math.floor(diferencia / 86400000);
    const horas = Math.floor((diferencia % 86400000) / 3600000);
    const minutos = Math.floor((diferencia % 3600000) / 60000);
    const segundos = Math.floor((diferencia % 60000) / 1000);

    contador.innerText = dias > 0
        ? `${dias}d ${horas}h ${minutos}m`
        : `${horas}h ${minutos}m ${segundos}s`;

    if (diferencia <= 3600000) {
        caja.classList.add('alerta');
    }
}

function iniciarContadorCierre() {
    if (intervaloContador) {
        clearInterval(intervaloContador);
    }

    actualizarContadorCierre();
    intervaloContador = setInterval(actualizarContadorCierre, 1000);
}

function abrirModalCierre() {
    cerrarModal('modal-opciones-sorteo');
    document.getElementById('conf-cierre').value = config.cierre || "";
    modalCierre.style.display = 'block';
}

function cancelarSorteo() {
    cerrarModal('modal-opciones-sorteo');
    if (!confirm("Deseas cancelar este sorteo? Se conservaran los datos, pero se bloquearan nuevos registros.")) {
        return;
    }

    config.cancelado = true;
    guardarConfiguracion();
    cargarConfiguracion();
    generarTablero();
    actualizarContadorCierre();
}

function actualizarCampoReferencia() {
    const pago = document.getElementById('pago').value;
    const grupoReferencia = document.getElementById('grupo-referencia');
    const inputReferencia = document.getElementById('codigo-referencia');
    const mostrarReferencia = metodosConReferencia.includes(pago);

    grupoReferencia.style.display = mostrarReferencia ? 'block' : 'none';
    inputReferencia.required = mostrarReferencia;

    if (!mostrarReferencia) {
        inputReferencia.value = '';
    }
}

function limpiarTodo() {
    cerrarModal('modal-opciones-sorteo');
    const confirmar = confirm("Esto borrara todos los participantes y la configuracion del sorteo. Deseas continuar?");
    if (!confirmar) {
        return;
    }

    participantes = {};
    config = { ...configVacia };
    numeroEditando = null;

    localStorage.removeItem('rifa_participantes');
    localStorage.setItem('rifa_config', JSON.stringify(config));

    document.getElementById('busqueda').value = '';
    document.getElementById('form-usuario').reset();
    document.getElementById('form-config').reset();
    document.getElementById('form-lista-wa').reset();
    actualizarCampoReferencia();
    cerrarModal('modal-usuario');
    cerrarModal('modal-config');
    cerrarModal('modal-lista-wa');
    cerrarModal('modal-cierre');
    cerrarModal('modal-opciones-sorteo');

    cargarConfiguracion();
    iniciarContadorCierre();
    generarTablero();
    actualizarTabla();
}

// Actualizar tabla inferior
function actualizarTabla() {
    const filtro = document.getElementById('busqueda').value.toLowerCase();
    tablaCuerpo.innerHTML = '';
    Object.keys(participantes).sort().forEach(num => {
        const p = participantes[num];
        
        // Filtrar por numero, nombre o celular
        if (num.includes(filtro) || p.nombre.toLowerCase().includes(filtro) || p.celular.includes(filtro)) {
            const estadoBtn = p.pago === 'Fiado' 
                ? `<button class="btn-estado ${p.pendiente ? 'pendiente' : 'pagado'}" onclick="togglePendiente('${num}')">${p.pendiente ? 'Pendiente' : 'Pagado'}</button>`
                : `<span class="badge-pagado">Pagado</span>`;
            
            const row = `
                <tr>
                    <td><strong>${num}</strong></td>
                    <td>${p.nombre}</td>
                    <td>${p.celular}</td>
                    <td>${p.pago}${p.codigoReferencia ? `<br><small>Ref: ${p.codigoReferencia}</small>` : ''}</td>
                    <td>
                        ${estadoBtn}
                        <button class="btn-accion" onclick="enviarWhatsApp('${num}')"><i class="fab fa-whatsapp"></i></button>
                        <button class="btn-accion" onclick="editarRegistro('${num}')"><i class="fas fa-edit"></i></button>
                        <button class="btn-accion btn-eliminar-icono" onclick="eliminarRegistro('${num}')"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `;
            tablaCuerpo.innerHTML += row;
        }
    });
}

// Enviar WhatsApp
function enviarWhatsApp(num) {
    const p = participantes[num];
    if (p) {
        const mensaje = generarMensajeWhatsApp(p, num);
        const urlWa = `https://wa.me/${p.celular}?text=${encodeURIComponent(mensaje)}`;
        window.open(urlWa, '_blank');
    }
}

// Editar registro
function editarRegistro(num) {
    abrirRegistro(num);
}

function eliminarRegistro(num) {
    if (confirm(`¿Eliminar registro del número ${num}?`)) {
        delete participantes[num];
        localStorage.setItem('rifa_participantes', JSON.stringify(participantes));
        generarTablero();
        actualizarTabla();
    }
}

function togglePendiente(num) {
    if (participantes[num] && participantes[num].pago === 'Fiado') {
        participantes[num].pendiente = !participantes[num].pendiente;
        localStorage.setItem('rifa_participantes', JSON.stringify(participantes));
        generarTablero();
        actualizarTabla();
    }
}

// Evento para el botón de exportar
document.getElementById('btn-exportar').addEventListener('click', () => {
    exportarAExcel();
});

function exportarAExcel() {
    const keys = Object.keys(participantes);
    if (keys.length === 0) {
        alert("No hay datos para exportar.");
        return;
    }

    const datosOrdenados = keys.sort().map(num => {
        const p = participantes[num];
        return {
            "Número Seleccionado": num,
            "Nombre del Cliente": p.nombre,
            "Teléfono": p.celular,
            "Método de Pago": p.pago,
            "Codigo de Referencia": p.codigoReferencia || '',
            "Estado": p.pago === 'Fiado' ? (p.pendiente ? 'Pendiente' : 'Pagado') : 'Pagado'
        };
    });

    const hoja = XLSX.utils.json_to_sheet(datosOrdenados);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Participantes");
    const nombreArchivo = `Rifa_${config.empresa.replace(/\s+/g, '_')}.xlsx`;
    XLSX.writeFile(libro, nombreArchivo);
}
