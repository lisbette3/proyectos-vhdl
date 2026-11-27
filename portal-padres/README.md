# Portal de Padres de Familia — Curso de Pre-Nivelación

Código base de un portal escolar para que los padres de familia inscriban a
**estudiantes nuevos** en el curso de pre-nivelación. Las inscripciones se
guardan en el servidor y el colegio las consulta en un panel administrativo.

No tiene dependencias externas: solo requiere Node.js 18 o superior.

## Ejecutar

```bash
cd portal-padres
PORT=3000 ADMIN_PASSWORD=mi-clave node server.js
```

- Formulario de padres (el enlace que se comparte): `http://localhost:3000/`
- Panel administrativo: `http://localhost:3000/admin`
- Clave del panel: valor de `ADMIN_PASSWORD` (por defecto `colegio123`, **cámbiela**)

## Qué pide el formulario

| Sección | Campos |
| --- | --- |
| Datos del estudiante | Nombres y apellidos, documento, fecha de nacimiento, grado al que ingresa, jornada |
| Datos del acudiente | Nombre, parentesco, teléfono, correo, dirección |
| Colegio de procedencia | Nombre del colegio, ciudad, último grado cursado |
| Cierre | Observaciones y autorización de tratamiento de datos |

Los campos con `*` son obligatorios y se validan tanto en el navegador como en
el servidor.

## Panel administrativo

- Lista todas las inscripciones con su número de radicado (`PN-AÑO-0001`).
- Buscador por estudiante, documento, acudiente, teléfono o colegio.
- Descarga de todas las inscripciones en CSV (abre en Excel).
- Eliminar una inscripción.

## Datos

Las inscripciones se guardan en `data/inscripciones.json` (fuera del control de
versiones). Para respaldar, copie ese archivo.

## API

| Método | Ruta | Acceso |
| --- | --- | --- |
| `POST` | `/api/inscripciones` | Público (formulario de padres) |
| `GET` | `/api/inscripciones` | Cabecera `x-admin-clave` |
| `DELETE` | `/api/inscripciones/:id` | Cabecera `x-admin-clave` |

## Personalizar

- Nombre del colegio: textos de `public/index.html` y `public/admin.html`.
- Grados ofrecidos: `select` de grado en `public/index.html`.
- Colores: variables CSS al inicio de `public/styles.css`.
