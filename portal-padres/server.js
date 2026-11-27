'use strict';

/*
 * Portal de Padres de Familia - Curso de Pre-Nivelación
 * Servidor HTTP sin dependencias externas (solo Node.js >= 18).
 *
 *   node server.js
 *
 * Variables de entorno:
 *   PORT             puerto de escucha (por defecto 3000)
 *   ADMIN_PASSWORD   clave del panel administrativo (por defecto "colegio123")
 *
 * Las inscripciones se guardan en data/inscripciones.json
 */

const http = require('node:http');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const PUERTO = Number(process.env.PORT || 3000);
const CLAVE_ADMIN = process.env.ADMIN_PASSWORD || 'colegio123';

const DIR_PUBLICO = path.join(__dirname, 'public');
const DIR_DATOS = path.join(__dirname, 'data');
const ARCHIVO_DATOS = path.join(DIR_DATOS, 'inscripciones.json');

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

/* ------------------------- almacenamiento ------------------------- */

let inscripciones = [];
let datosCargados = false;
let colaGuardado = Promise.resolve();

async function cargarDatos() {
  if (datosCargados) return;
  try {
    const contenido = await fsp.readFile(ARCHIVO_DATOS, 'utf8');
    const datos = JSON.parse(contenido);
    inscripciones = Array.isArray(datos) ? datos : [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    inscripciones = [];
  }
  datosCargados = true;
}

function guardarDatos() {
  colaGuardado = colaGuardado.then(async () => {
    await fsp.mkdir(DIR_DATOS, { recursive: true });
    const temporal = `${ARCHIVO_DATOS}.tmp`;
    await fsp.writeFile(temporal, JSON.stringify(inscripciones, null, 2), 'utf8');
    await fsp.rename(temporal, ARCHIVO_DATOS);
  });
  return colaGuardado;
}

/* ------------------------- validación ------------------------- */

function limpiarTexto(valor, maximo = 200) {
  return typeof valor === 'string' ? valor.trim().slice(0, maximo) : '';
}

function normalizarInscripcion(cuerpo) {
  const estudiante = cuerpo.estudiante || {};
  const acudiente = cuerpo.acudiente || {};
  const procedencia = cuerpo.procedencia || {};

  return {
    estudiante: {
      nombres: limpiarTexto(estudiante.nombres),
      documento: limpiarTexto(estudiante.documento, 40),
      fechaNacimiento: limpiarTexto(estudiante.fechaNacimiento, 20),
      grado: limpiarTexto(estudiante.grado, 40),
      jornada: limpiarTexto(estudiante.jornada, 40),
    },
    acudiente: {
      nombre: limpiarTexto(acudiente.nombre),
      parentesco: limpiarTexto(acudiente.parentesco, 40),
      telefono: limpiarTexto(acudiente.telefono, 40),
      correo: limpiarTexto(acudiente.correo, 120),
      direccion: limpiarTexto(acudiente.direccion, 200),
    },
    procedencia: {
      colegio: limpiarTexto(procedencia.colegio),
      ciudad: limpiarTexto(procedencia.ciudad, 80),
      ultimoGrado: limpiarTexto(procedencia.ultimoGrado, 40),
    },
    observaciones: limpiarTexto(cuerpo.observaciones, 600),
    autorizacion: cuerpo.autorizacion === true,
  };
}

function validar(datos) {
  const errores = [];
  if (!datos.estudiante.nombres) errores.push('Falta el nombre del estudiante.');
  if (!datos.estudiante.fechaNacimiento) {
    errores.push('Falta la fecha de nacimiento del estudiante.');
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.estudiante.fechaNacimiento)) {
    errores.push('La fecha de nacimiento no tiene un formato válido.');
  }
  if (!datos.estudiante.grado) errores.push('Falta el grado al que ingresa.');
  if (!datos.acudiente.nombre) errores.push('Falta el nombre del padre, madre o acudiente.');
  if (!datos.acudiente.telefono) errores.push('Falta el teléfono de contacto.');
  if (datos.acudiente.correo && !datos.acudiente.correo.includes('@')) {
    errores.push('El correo electrónico no es válido.');
  }
  if (!datos.autorizacion) errores.push('Debe autorizar el tratamiento de los datos.');
  return errores;
}

/* ------------------------- utilidades HTTP ------------------------- */

function enviarJson(res, estado, cuerpo) {
  res.writeHead(estado, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(cuerpo));
}

function leerCuerpo(req, limite = 1_000_000) {
  return new Promise((resolve, reject) => {
    const partes = [];
    let total = 0;
    req.on('data', (trozo) => {
      total += trozo.length;
      if (total > limite) {
        reject(new Error('El cuerpo de la petición es demasiado grande.'));
        req.destroy();
        return;
      }
      partes.push(trozo);
    });
    req.on('end', () => {
      if (!partes.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(partes).toString('utf8')));
      } catch {
        reject(new Error('El cuerpo de la petición no es JSON válido.'));
      }
    });
    req.on('error', reject);
  });
}

function claveCorrecta(req) {
  const recibida = req.headers['x-admin-clave'];
  if (typeof recibida !== 'string' || !recibida) return false;
  const a = crypto.createHash('sha256').update(recibida).digest();
  const b = crypto.createHash('sha256').update(CLAVE_ADMIN).digest();
  return crypto.timingSafeEqual(a, b);
}

function resolverEstatico(url) {
  const ruta = decodeURIComponent(url.split('?')[0]);
  if (ruta === '/' || ruta === '') return path.join(DIR_PUBLICO, 'index.html');
  if (ruta === '/admin' || ruta === '/admin/') return path.join(DIR_PUBLICO, 'admin.html');

  const relativa = path.normalize(ruta).replace(/^(\.\.[/\\])+/, '');
  const destino = path.join(DIR_PUBLICO, relativa);
  if (!destino.startsWith(DIR_PUBLICO + path.sep)) return null;
  return destino;
}

async function servirEstatico(res, rutaArchivo) {
  try {
    const contenido = await fsp.readFile(rutaArchivo);
    res.writeHead(200, {
      'Content-Type': TIPOS[path.extname(rutaArchivo).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(contenido);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Archivo no encontrado');
  }
}

/* ------------------------- rutas ------------------------- */

async function manejarApi(req, res, url) {
  await cargarDatos();

  // Listado de inscripciones (solo administración)
  if (req.method === 'GET' && url === '/api/inscripciones') {
    if (!claveCorrecta(req)) {
      return enviarJson(res, 401, { error: 'Clave de administración incorrecta.' });
    }
    return enviarJson(res, 200, { total: inscripciones.length, inscripciones });
  }

  // Nueva inscripción (pública, la usan los padres de familia)
  if (req.method === 'POST' && url === '/api/inscripciones') {
    let cuerpo;
    try {
      cuerpo = await leerCuerpo(req);
    } catch (error) {
      return enviarJson(res, 400, { error: error.message });
    }

    const datos = normalizarInscripcion(cuerpo);
    const errores = validar(datos);
    if (errores.length) return enviarJson(res, 400, { errores });

    const consecutivo =
      inscripciones.reduce((mayor, item) => Math.max(mayor, Number(item.consecutivo) || 0), 0) + 1;

    const registro = {
      id: crypto.randomUUID(),
      consecutivo,
      radicado: `PN-${new Date().getFullYear()}-${String(consecutivo).padStart(4, '0')}`,
      creadoEn: new Date().toISOString(),
      ...datos,
    };

    inscripciones.push(registro);
    await guardarDatos();

    return enviarJson(res, 201, {
      mensaje: 'Inscripción recibida.',
      radicado: registro.radicado,
    });
  }

  // Eliminar una inscripción (solo administración)
  const coincidencia = url.match(/^\/api\/inscripciones\/([A-Za-z0-9-]+)$/);
  if (req.method === 'DELETE' && coincidencia) {
    if (!claveCorrecta(req)) {
      return enviarJson(res, 401, { error: 'Clave de administración incorrecta.' });
    }
    const antes = inscripciones.length;
    inscripciones = inscripciones.filter((item) => item.id !== coincidencia[1]);
    if (inscripciones.length === antes) {
      return enviarJson(res, 404, { error: 'La inscripción no existe.' });
    }
    await guardarDatos();
    return enviarJson(res, 200, { mensaje: 'Inscripción eliminada.' });
  }

  return enviarJson(res, 404, { error: 'Ruta no encontrada.' });
}

const servidor = http.createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0];

  try {
    if (url.startsWith('/api/')) {
      return await manejarApi(req, res, url);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Método no permitido');
    }

    const rutaArchivo = resolverEstatico(url);
    if (!rutaArchivo) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Ruta no encontrada');
    }
    return await servirEstatico(res, rutaArchivo);
  } catch (error) {
    console.error('Error atendiendo', req.method, url, error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ error: 'Error interno del servidor.' }));
  }
});

servidor.listen(PUERTO, '0.0.0.0', () => {
  console.log(`Portal de padres disponible en http://localhost:${PUERTO}`);
  console.log(`Panel administrativo en http://localhost:${PUERTO}/admin`);
});
