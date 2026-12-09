import { API_BASE_URL } from "../../config";

/** Cliente de la API con el token; ante una sesión vencida vuelve al login. */
export function crearApi(token) {
  return async (ruta, opciones = {}) => {
    const res = await fetch(`${API_BASE_URL}${ruta}`, {
      ...opciones,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    if (res.status === 401) {
      localStorage.clear();
      window.location.replace("/login");
      return null;
    }

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.error || data.message || "Error en la solicitud");
    }

    return data;
  };
}

async function leerError(res) {
  const data = await res.json().catch(() => ({}));
  return data.error || data.message || "Error en la solicitud";
}

/** Descarga un archivo (imagen o PDF) que la API protege con el token y lo devuelve como Blob. */
export async function descargarBlob(token, ruta) {
  const res = await fetch(`${API_BASE_URL}${ruta}`, { headers: { Authorization: `Bearer ${token}` } });

  if (res.status === 401) {
    localStorage.clear();
    window.location.replace("/login");
    return null;
  }

  if (!res.ok) throw new Error(await leerError(res));

  return res.blob();
}

/** Sube un archivo (campo «file») con PUT; devuelve la respuesta JSON. */
export async function subirArchivo(token, ruta, archivo) {
  const formData = new FormData();
  formData.append("file", archivo);

  const res = await fetch(`${API_BASE_URL}${ruta}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: formData
  });

  if (res.status === 401) {
    localStorage.clear();
    window.location.replace("/login");
    return null;
  }

  if (!res.ok) throw new Error(await leerError(res));

  return res.json().catch(() => ({}));
}

export const MAX_IMAGEN_MB = 8;

/** Devuelve el motivo si el archivo no sirve como imagen de respaldo (JPG o PNG, hasta 8 MB). */
export function validarImagen(archivo) {
  if (!["image/jpeg", "image/png"].includes(archivo.type)) return "Solo se permiten imágenes JPG o PNG.";
  if (archivo.size > MAX_IMAGEN_MB * 1024 * 1024) return `La imagen supera el máximo de ${MAX_IMAGEN_MB} MB.`;
  return null;
}

// "2026-12-30" -> "30/12/2026"
export const fechaCorta = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : null);

// Día en hora de Santiago de una marca de tiempo: "05/12/2026" (no el día UTC, que de noche es el siguiente)
export const fechaDia = (valor) =>
  valor
    ? new Date(valor)
        .toLocaleDateString("es-CL", { timeZone: "America/Santiago", day: "2-digit", month: "2-digit", year: "numeric" })
        .replace(/-/g, "/")
    : null;

export const fechaHora = (valor) =>
  valor
    ? new Date(valor).toLocaleString("es-CL", {
        timeZone: "America/Santiago",
        dateStyle: "short",
        timeStyle: "short"
      })
    : null;

export const ESTADOS_APERTURA = {
  EN_PREPARACION: { nombre: "En preparación", bg: "warning", text: "dark" },
  ABIERTA: { nombre: "Abierta", bg: "success" },
  CANCELADA: { nombre: "Cancelada", bg: "secondary" }
};

export const FORMATOS = [
  { value: "CALLE", label: "Calle" },
  { value: "MALL", label: "Mall" },
  { value: "SUPER", label: "Super" },
  { value: "TERMINAL", label: "Terminal" }
];

/** Nombre y correo del responsable de un ítem (usuario del sistema o persona externa). */
export function responsableDe(item) {
  if (item.asignado_a) {
    return { nombre: item.usuario_nombre || "Usuario", email: item.usuario_email || "", externo: false };
  }

  if (item.asignado_externo_email) {
    return {
      nombre: item.asignado_externo_nombre || item.asignado_externo_email,
      email: item.asignado_externo_email,
      externo: true
    };
  }

  return null;
}
