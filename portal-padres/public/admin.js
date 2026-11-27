'use strict';

const seccionAcceso = document.getElementById('acceso');
const seccionPanel = document.getElementById('panel');
const formularioClave = document.getElementById('formulario-clave');
const errorClave = document.getElementById('error-clave');
const errorPanel = document.getElementById('error-panel');
const resumen = document.getElementById('resumen');
const cuerpoTabla = document.getElementById('cuerpo-tabla');
const vacio = document.getElementById('vacio');
const busqueda = document.getElementById('busqueda');

let clave = '';
let inscripciones = [];

/* ------------------------- utilidades ------------------------- */

function fechaCorta(iso) {
  if (!iso) return '';
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime())
    ? ''
    : fecha.toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
}

function celda(texto, clase) {
  const td = document.createElement('td');
  td.textContent = texto || '—';
  if (clase) td.className = clase;
  return td;
}

function mostrarErrorPanel(texto) {
  errorPanel.textContent = texto;
  errorPanel.hidden = false;
}

function ocultarErrorPanel() {
  errorPanel.hidden = true;
}

/* ------------------------- carga ------------------------- */

async function cargarInscripciones() {
  ocultarErrorPanel();
  try {
    const respuesta = await fetch('/api/inscripciones', {
      headers: { 'x-admin-clave': clave },
    });

    if (respuesta.status === 401) {
      salir();
      errorClave.textContent = 'La clave no es correcta o la sesión expiró.';
      errorClave.hidden = false;
      return;
    }
    if (!respuesta.ok) throw new Error('No fue posible consultar las inscripciones.');

    const datos = await respuesta.json();
    inscripciones = datos.inscripciones || [];
    seccionAcceso.hidden = true;
    seccionPanel.hidden = false;
    dibujar();
  } catch (error) {
    mostrarErrorPanel(error.message);
  }
}

/* ------------------------- dibujo ------------------------- */

function dibujar() {
  const filtro = busqueda.value.trim().toLowerCase();
  const visibles = inscripciones.filter((item) => {
    if (!filtro) return true;
    return [
      item.estudiante?.nombres,
      item.estudiante?.documento,
      item.acudiente?.nombre,
      item.acudiente?.telefono,
      item.procedencia?.colegio,
    ]
      .filter(Boolean)
      .some((valor) => String(valor).toLowerCase().includes(filtro));
  });

  resumen.textContent =
    inscripciones.length === 1
      ? '1 estudiante inscrito'
      : `${inscripciones.length} estudiantes inscritos`;

  cuerpoTabla.replaceChildren();
  visibles.forEach((item) => cuerpoTabla.appendChild(fila(item)));

  vacio.hidden = visibles.length > 0;
  vacio.textContent = inscripciones.length
    ? 'Ninguna inscripción coincide con la búsqueda.'
    : 'No hay inscripciones registradas todavía.';
}

function fila(item) {
  const tr = document.createElement('tr');

  tr.appendChild(celda(item.radicado, 'radicado'));
  tr.appendChild(celda(fechaCorta(item.creadoEn), 'secundario'));

  const estudiante = document.createElement('td');
  estudiante.textContent = item.estudiante?.nombres || '—';
  const grado = document.createElement('span');
  grado.className = 'secundario';
  grado.textContent = [item.estudiante?.grado, item.estudiante?.jornada]
    .filter(Boolean)
    .join(' · ');
  if (grado.textContent) {
    estudiante.appendChild(document.createElement('br'));
    estudiante.appendChild(grado);
  }
  tr.appendChild(estudiante);

  tr.appendChild(celda(item.estudiante?.documento));
  tr.appendChild(celda(item.estudiante?.grado));

  const acudiente = document.createElement('td');
  acudiente.textContent = item.acudiente?.nombre || '—';
  if (item.acudiente?.parentesco) {
    const parentesco = document.createElement('span');
    parentesco.className = 'secundario';
    parentesco.textContent = item.acudiente.parentesco;
    acudiente.appendChild(document.createElement('br'));
    acudiente.appendChild(parentesco);
  }
  tr.appendChild(acudiente);

  tr.appendChild(celda(item.acudiente?.telefono));
  tr.appendChild(celda(item.acudiente?.correo));

  const procedencia = document.createElement('td');
  procedencia.textContent = item.procedencia?.colegio || '—';
  const ciudad = document.createElement('span');
  ciudad.className = 'secundario';
  ciudad.textContent = [item.procedencia?.ciudad, item.procedencia?.ultimoGrado]
    .filter(Boolean)
    .join(' · ');
  if (ciudad.textContent) {
    procedencia.appendChild(document.createElement('br'));
    procedencia.appendChild(ciudad);
  }
  tr.appendChild(procedencia);

  tr.appendChild(celda(item.observaciones));

  const acciones = document.createElement('td');
  const eliminar = document.createElement('button');
  eliminar.type = 'button';
  eliminar.className = 'boton-eliminar';
  eliminar.textContent = 'Eliminar';
  eliminar.addEventListener('click', () => {
    // Primer clic pide confirmación; el segundo elimina.
    if (eliminar.dataset.confirmar === 'si') {
      eliminarInscripcion(item);
      return;
    }
    eliminar.dataset.confirmar = 'si';
    eliminar.textContent = '¿Confirmar?';
    eliminar.classList.add('boton-eliminar--confirmar');
    setTimeout(() => {
      if (!eliminar.isConnected) return;
      eliminar.dataset.confirmar = '';
      eliminar.textContent = 'Eliminar';
      eliminar.classList.remove('boton-eliminar--confirmar');
    }, 4000);
  });
  acciones.appendChild(eliminar);
  tr.appendChild(acciones);

  return tr;
}

/* ------------------------- acciones ------------------------- */

async function eliminarInscripcion(item) {
  ocultarErrorPanel();
  try {
    const respuesta = await fetch(`/api/inscripciones/${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
      headers: { 'x-admin-clave': clave },
    });
    if (!respuesta.ok) throw new Error('No fue posible eliminar la inscripción.');
    inscripciones = inscripciones.filter((registro) => registro.id !== item.id);
    dibujar();
  } catch (error) {
    mostrarErrorPanel(error.message);
  }
}

function exportarCsv() {
  const encabezados = [
    'Radicado', 'Fecha', 'Estudiante', 'Documento', 'Nacimiento', 'Grado', 'Jornada',
    'Acudiente', 'Parentesco', 'Teléfono', 'Correo', 'Dirección',
    'Colegio de procedencia', 'Ciudad', 'Último grado', 'Observaciones',
  ];

  const filas = inscripciones.map((item) => [
    item.radicado, fechaCorta(item.creadoEn),
    item.estudiante?.nombres, item.estudiante?.documento, item.estudiante?.fechaNacimiento,
    item.estudiante?.grado, item.estudiante?.jornada,
    item.acudiente?.nombre, item.acudiente?.parentesco, item.acudiente?.telefono,
    item.acudiente?.correo, item.acudiente?.direccion,
    item.procedencia?.colegio, item.procedencia?.ciudad, item.procedencia?.ultimoGrado,
    item.observaciones,
  ]);

  const escapar = (valor) => `"${String(valor ?? '').replace(/"/g, '""')}"`;
  const csv = [encabezados, ...filas].map((fila) => fila.map(escapar).join(',')).join('\r\n');

  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
  enlace.download = 'inscripciones-pre-nivelacion.csv';
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}

function salir() {
  clave = '';
  inscripciones = [];
  formularioClave.reset();
  cuerpoTabla.replaceChildren();
  seccionPanel.hidden = true;
  seccionAcceso.hidden = false;
}

/* ------------------------- eventos ------------------------- */

formularioClave.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const valor = document.getElementById('clave').value.trim();
  if (!valor) return;
  clave = valor;
  errorClave.hidden = true;
  cargarInscripciones();
});

busqueda.addEventListener('input', dibujar);
document.getElementById('exportar').addEventListener('click', exportarCsv);
document.getElementById('salir').addEventListener('click', salir);
