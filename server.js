
require("dotenv").config();

const express = require("express");
const mysql = require("mysql2/promise");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// ============================================
// 1. CONFIGURACIÓN GENERAL
// ============================================

app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: true }));

// ============================================
// 2. CONFIGURACIÓN CORS
// ============================================

const origenesPermitidos = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((origen) => origen.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const origen = req.headers.origin;

  const esLocal =
    origen &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origen);

  if (
    !origen ||
    esLocal ||
    origenesPermitidos.includes(origen)
  ) {
    if (origen) {
      res.setHeader("Access-Control-Allow-Origin", origen);
      res.setHeader("Vary", "Origin");
    }

    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET,POST,PUT,DELETE,OPTIONS"
    );

    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type"
    );

    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }

    return next();
  }

  return res.status(403).json({
    error: "Origen no autorizado."
  });
});

// ============================================
// 3. SERVIR ARCHIVOS ESTÁTICOS
// ============================================

// CSS
app.use(
  "/Css",
  express.static(path.join(__dirname, "Css"))
);

// JavaScript
app.use(
  "/Javascript",
  express.static(path.join(__dirname, "Javascript"))
);

// Imágenes
app.use(
  "/Imagenes",
  express.static(path.join(__dirname, "Imagenes"))
);

// HTML: permite acceder directamente a las cinco páginas
app.use(
  express.static(path.join(__dirname, "Html"))
);

// ============================================
// 4. CONEXIÓN A MYSQL
// ============================================

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "vetcare",

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,

  dateStrings: true,

  ...(process.env.DB_SSL === "true"
    ? { ssl: {} }
    : {})
});

// ============================================
// 5. RUTAS DE LAS PÁGINAS
// ============================================

app.get("/", (_req, res) => {
  res.sendFile(
    path.join(__dirname, "Html", "index.html")
  );
});

app.get("/contacto", (_req, res) => {
  res.sendFile(
    path.join(__dirname, "Html", "contacto.html")
  );
});

app.get("/nosotros", (_req, res) => {
  res.sendFile(
    path.join(__dirname, "Html", "nosotros.html")
  );
});

app.get("/servicios", (_req, res) => {
  res.sendFile(
    path.join(__dirname, "Html", "servicios.html")
  );
});

app.get("/galeria", (_req, res) => {
  res.sendFile(
    path.join(__dirname, "Html", "galeria.html")
  );
});

// ============================================
// 6. COMPROBAR CONEXIÓN
// ============================================

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      status: "ok",
      api: "VetCare",
      database: "connected"
    });

  } catch (error) {
    console.error("Health check:", error.message);

    res.status(503).json({
      status: "error",
      database: "disconnected"
    });
  }
});

// ============================================
// 7. VALIDAR DATOS DE LAS CITAS
// ============================================

function validarCita(d) {

  const requeridos = [
    "propietario",
    "mascota",
    "especie",
    "correo",
    "telefono",
    "servicio",
    "fecha"
  ];

  for (const campo of requeridos) {

    if (!String(d[campo] ?? "").trim()) {
      return `El campo ${campo} es obligatorio.`;
    }
  }

  if (
    String(d.propietario).trim().length < 3 ||
    String(d.propietario).length > 60
  ) {
    return "El nombre del propietario debe tener entre 3 y 60 caracteres.";
  }

  if (
    String(d.mascota).trim().length < 2 ||
    String(d.mascota).length > 40
  ) {
    return "El nombre de la mascota debe tener entre 2 y 40 caracteres.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.correo))) {
    return "El correo electrónico no tiene un formato válido.";
  }

  if (!/^\d{10}$/.test(String(d.telefono))) {
    return "El teléfono debe contener exactamente 10 dígitos.";
  }

  if (String(d.mensaje ?? "").length > 500) {
    return "El mensaje no puede superar los 500 caracteres.";
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.fecha))) {
    return "La fecha no tiene un formato válido.";
  }

  return null;
}

const columnas = `
  propietario,
  mascota,
  especie,
  correo,
  telefono,
  servicio,
  fecha,
  mensaje
`;

// ============================================
// 8. READ - CONSULTAR CITAS
// ============================================

app.get("/api/citas", async (_req, res) => {

  try {

    const [rows] = await pool.execute(
      `SELECT id, ${columnas}
       FROM citas
       ORDER BY fecha DESC, id DESC`
    );

    res.json(rows);

  } catch (error) {

    console.error("GET /api/citas:", error);

    res.status(500).json({
      error: "No se pudieron consultar las citas."
    });
  }
});

// ============================================
// 9. CREATE - REGISTRAR CITA
// ============================================

app.post("/api/citas", async (req, res) => {

  const error = validarCita(req.body);

  if (error) {
    return res.status(400).json({ error });
  }

  try {

    const {
      propietario,
      mascota,
      especie,
      correo,
      telefono,
      servicio,
      fecha,
      mensaje
    } = req.body;

    const [result] = await pool.execute(
      `INSERT INTO citas (${columnas})
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        propietario.trim(),
        mascota.trim(),
        especie,
        correo.trim(),
        telefono,
        servicio,
        fecha,
        (mensaje || "").trim()
      ]
    );

    res.status(201).json({
      mensaje: "Cita registrada correctamente.",
      id: result.insertId
    });

  } catch (error) {

    console.error("POST /api/citas:", error);

    res.status(500).json({
      error: "No se pudo registrar la cita."
    });
  }
});

// ============================================
// 10. UPDATE - ACTUALIZAR CITA
// ============================================

app.put("/api/citas/:id", async (req, res) => {

  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({
      error: "ID inválido."
    });
  }

  const error = validarCita(req.body);

  if (error) {
    return res.status(400).json({ error });
  }

  try {

    const {
      propietario,
      mascota,
      especie,
      correo,
      telefono,
      servicio,
      fecha,
      mensaje
    } = req.body;

    const [result] = await pool.execute(
      `UPDATE citas
       SET propietario = ?,
           mascota = ?,
           especie = ?,
           correo = ?,
           telefono = ?,
           servicio = ?,
           fecha = ?,
           mensaje = ?
       WHERE id = ?`,
      [
        propietario.trim(),
        mascota.trim(),
        especie,
        correo.trim(),
        telefono,
        servicio,
        fecha,
        (mensaje || "").trim(),
        id
      ]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        error: "No se encontró la cita solicitada."
      });
    }

    res.json({
      mensaje: "Cita actualizada correctamente."
    });

  } catch (error) {

    console.error("PUT /api/citas/:id:", error);

    res.status(500).json({
      error: "No se pudo actualizar la cita."
    });
  }
});

// ============================================
// 11. DELETE - ELIMINAR CITA
// ============================================

app.delete("/api/citas/:id", async (req, res) => {

  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({
      error: "ID inválido."
    });
  }

  try {

    const [result] = await pool.execute(
      "DELETE FROM citas WHERE id = ?",
      [id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        error: "No se encontró la cita solicitada."
      });
    }

    res.json({
      mensaje: "Cita eliminada correctamente."
    });

  } catch (error) {

    console.error("DELETE /api/citas/:id:", error);

    res.status(500).json({
      error: "No se pudo eliminar la cita."
    });
  }
});

// ============================================
// 12. MANEJO DE ERRORES
// ============================================

app.use((error, _req, res, _next) => {

  console.error("Error inesperado:", error);

  res.status(500).json({
    error: "Error interno del servidor."
  });
});

// ============================================
// 13. INICIAR SERVIDOR
// ============================================

app.listen(PORT, "0.0.0.0", () => {

  console.log(`VetCare escuchando en el puerto ${PORT}`);

  pool.query("SELECT 1")

    .then(() => {
      console.log("MySQL conectado correctamente.");
    })

    .catch((error) => {
      console.error(
        "MySQL no está disponible:",
        error.message
      );
    });

});
