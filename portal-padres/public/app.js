'use strict';

const formulario = document.getElementById('formulario');
const mensaje = document.getElementById('mensaje');
const botonEnviar = document.getElementById('boton-enviar');
const confirmacion = document.getElementById('confirmacion');
const radicado = document.getElementById('radicado');

function mostrarError(texto) {
  mensaje.textContent = texto;
  mensaje.hidden = false;
}

function ocultarError() {
  mensaje.hidden = true;
  mensaje.textContent = '';
}

function leerValor(nombre) {
  const campo = formulario.elements[nombre];
  return campo ? String(campo.value || '').trim() : '';
}

function armarDatos() {
  return {
    estudiante: {
      nombres: leerValor('estudiante.nombres'),
      documento: leerValor('estudiante.documento'),
      fechaNacimiento: leerValor('estudiante.fechaNacimiento'),
      grado: leerValor('estudiante.grado'),
      jornada: leerValor('estudiante.jornada'),
    },
    acudiente: {
      nombre: leerValor('acudiente.nombre'),
      parentesco: leerValor('acudiente.parentesco'),
      telefono: leerValor('acudiente.telefono'),
      correo: leerValor('acudiente.correo'),
      direccion: leerValor('acudiente.direccion'),
    },
    procedencia: {
      colegio: leerValor('procedencia.colegio'),
      ciudad: leerValor('procedencia.ciudad'),
      ultimoGrado: leerValor('procedencia.ultimoGrado'),
    },
    observaciones: leerValor('observaciones'),
    autorizacion: formulario.elements.autorizacion.checked,
  };
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  ocultarError();

  const datos = armarDatos();
  const faltantes = [];

  if (!datos.estudiante.nombres) faltantes.push('los nombres y apellidos del estudiante');
  if (!datos.estudiante.fechaNacimiento) faltantes.push('la fecha de nacimiento');
  if (!datos.estudiante.grado) faltantes.push('el grado al que ingresa');
  if (!datos.acudiente.nombre) faltantes.push('el nombre del acudiente');
  if (!datos.acudiente.telefono) faltantes.push('el teléfono de contacto');
  if (!datos.autorizacion) faltantes.push('la autorización de tratamiento de datos');

  if (faltantes.length) {
    mostrarError(`Por favor complete: ${faltantes.join(', ')}.`);
    return;
  }

  botonEnviar.disabled = true;
  botonEnviar.textContent = 'Enviando…';

  try {
    const respuesta = await fetch('/api/inscripciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    });
    const resultado = await respuesta.json();

    if (!respuesta.ok) {
      const detalle = resultado.errores ? resultado.errores.join(' ') : resultado.error;
      throw new Error(detalle || 'No fue posible enviar la inscripción.');
    }

    radicado.textContent = resultado.radicado;
    formulario.hidden = true;
    confirmacion.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (error) {
    mostrarError(error.message);
  } finally {
    botonEnviar.disabled = false;
    botonEnviar.textContent = 'Enviar inscripción';
  }
});

document.getElementById('otra').addEventListener('click', () => {
  formulario.reset();
  ocultarError();
  confirmacion.hidden = true;
  formulario.hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
