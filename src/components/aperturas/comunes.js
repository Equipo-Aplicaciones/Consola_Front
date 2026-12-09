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

// "2026-12-30" -> "30/12/2026"
export const fechaCorta = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : null);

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
