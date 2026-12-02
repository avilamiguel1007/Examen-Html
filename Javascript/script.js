// VetCare - Práctica 7
// Eventos JavaScript + CRUD conectado a MySQL mediante la API de Node.js.

document.addEventListener("DOMContentLoaded", () => {
  const API_BASE = (window.VETCARE_API_URL || "").replace(/\/$/, "");
  const $ = (id) => document.getElementById(id);
  const formulario = $("formularioCita");
  const tabla = $("tablaCitas");
  const estadoCrud = $("estadoCrud");
  const salidaFormulario = $("mensajeResultado");
  const campoFecha = $("fecha");
  const anio = document.querySelector(".anio-actual");

  if (anio) anio.textContent = new Date().getFullYear();

  // Fecha mínima: hoy, usando la fecha local del navegador.
  if (campoFecha) {
    const hoy = new Date();
    campoFecha.min = new Date(hoy.getTime() - hoy.getTimezoneOffset() * 60000)
      .toISOString().slice(0, 10);
  }

  // Eventos originales de la práctica.
  const btnTitulo = $("btnTitulo");
  if (btnTitulo) btnTitulo.addEventListener("click", () => {
    const encabezado = $("titulo-eventos") || document.querySelector("main h1");
    if (!encabezado) return;
    encabezado.textContent = encabezado.dataset.alterno === "si"
      ? "Eventos de JavaScript" : "VetCare: cuidamos a tu mascota";
    encabezado.dataset.alterno = encabezado.dataset.alterno === "si" ? "no" : "si";
  });

  const btnColor = $("btnColor");
  if (btnColor) btnColor.addEventListener("click", () => {
    document.body.classList.toggle("fondo-practica");
    document.body.style.backgroundColor =
      document.body.classList.contains("fondo-practica") ? "#e8f4f7" : "";
  });

  const btnMenu = $("btnMenu");
  if (btnMenu) btnMenu.addEventListener("click", () => {
    const nav = document.querySelector(".header nav, nav.menu, .menu");
    if (!nav) return;
    const oculto = getComputedStyle(nav).display === "none";
    nav.style.display = oculto ? "flex" : "none";
    btnMenu.setAttribute("aria-expanded", String(oculto));
  });

  const btnImagen = $("btnImagen");
  if (btnImagen) btnImagen.addEventListener("click", () => {
    const img = $("imagen");
    if (!img) return;
    img.src = img.src.includes("perro1.webp")
      ? "../Imagenes/gato1.webp" : "../Imagenes/perro1.webp";
  });

  function mostrarEstado(texto, error = false) {
    if (estadoCrud) {
      estadoCrud.textContent = texto;
      estadoCrud.style.color = error ? "#b42318" : "#16804a";
    }
  }

  async function peticion(url, opciones = {}) {
    const respuesta = await fetch(`${API_BASE}${url}`, {
      headers: { "Content-Type": "application/json", ...(opciones.headers || {}) },
      ...opciones
    });
    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(datos.error || "No se pudo completar la operación.");
    return datos;
  }

  async function cargarCitas() {
    if (!tabla) return;
    try {
      const citas = await peticion("/api/citas");
      tabla.replaceChildren();
      if (!citas.length) {
        const fila = tabla.insertRow();
        const celda = fila.insertCell();
        celda.colSpan = 7;
        celda.textContent = "Todavía no hay citas registradas.";
        return;
      }
      citas.forEach((cita) => {
        const fila = tabla.insertRow();
        [cita.id, cita.propietario, cita.mascota, cita.especie, cita.servicio,
          String(cita.fecha).slice(0, 10)].forEach(valor => {
            fila.insertCell().textContent = valor ?? "";
          });
        const acciones = fila.insertCell();
        const editar = document.createElement("button");
        editar.type = "button"; editar.className = "btn-editar";
        editar.textContent = "Editar";
        editar.addEventListener("click", () => cargarEnFormulario(cita));
        const eliminar = document.createElement("button");
        eliminar.type = "button"; eliminar.className = "btn-eliminar";
        eliminar.textContent = "Eliminar";
        eliminar.addEventListener("click", () => eliminarCita(cita.id));
        acciones.append(editar, eliminar);
      });
    } catch (error) {
      mostrarEstado(error.message, true);
      if (tabla) {
        tabla.innerHTML = '<tr><td colspan="7">No fue posible consultar los registros. Verifica que el servidor esté iniciado y MySQL conectado.</td></tr>';
      }
    }
  }

  function cargarEnFormulario(cita) {
    if (!formulario) return;
    ["propietario", "mascota", "especie", "correo", "telefono", "servicio", "fecha", "mensaje"]
      .forEach(campo => {
        const elemento = $(campo);
        if (elemento) elemento.value = cita[campo] ?? "";
      });
    formulario.dataset.citaId = cita.id;
    const boton = formulario.querySelector('button[type="submit"], input[type="submit"]');
    if (boton) boton.textContent = "Actualizar cita";
    formulario.scrollIntoView({ behavior: "smooth", block: "start" });
    mostrarEstado(`Editando la cita #${cita.id}. Modifica los datos y guarda los cambios.`);
  }

  async function eliminarCita(id) {
    if (!confirm(`¿Deseas eliminar la cita #${id}?`)) return;
    try {
      await peticion(`/api/citas/${id}`, { method: "DELETE" });
      mostrarEstado("Cita eliminada correctamente.");
      await cargarCitas();
    } catch (error) { mostrarEstado(error.message, true); }
  }

  if (formulario) {
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      if (!formulario.reportValidity()) return;
      const datos = Object.fromEntries(new FormData(formulario).entries());
      const id = formulario.dataset.citaId;
      try {
        await peticion(id ? `/api/citas/${id}` : "/api/citas", {
          method: id ? "PUT" : "POST",
          body: JSON.stringify(datos)
        });
        if (salidaFormulario) salidaFormulario.textContent =
          id ? "La cita se actualizó correctamente." : "Tu solicitud de cita se registró correctamente.";
        formulario.reset();
        delete formulario.dataset.citaId;
        const boton = formulario.querySelector('button[type="submit"], input[type="submit"]');
        if (boton) boton.textContent = "Enviar solicitud";
        mostrarEstado("Los cambios se guardaron en MySQL.");
        await cargarCitas();
      } catch (error) {
        if (salidaFormulario) salidaFormulario.textContent = error.message;
        mostrarEstado(error.message, true);
      }
    });
  }

  if (tabla) cargarCitas();
});
