import { Badge } from "react-bootstrap";

export const BADGE_ESTADO = {
  ABIERTA: "danger",
  EN_SEGUIMIENTO: "warning",
  RESUELTA: "success"
};

export const fecha = (valor) =>
  valor
    ? new Date(valor).toLocaleString("es-CL", {
        timeZone: "America/Santiago",
        dateStyle: "short",
        timeStyle: "short"
      })
    : "-";

export function EstadoBadge({ codigo, nombre }) {
  return (
    <Badge bg={BADGE_ESTADO[codigo] || "secondary"} text={codigo === "EN_SEGUIMIENTO" ? "dark" : undefined}>
      {nombre}
    </Badge>
  );
}

const ICONO_INCIDENCIA = {
  ABIERTA: { color: "#e60000", texto: "Incidencia abierta" },
  EN_SEGUIMIENTO: { color: "#fd7e14", texto: "Incidencia en seguimiento" },
  RESUELTA: { color: "#0a7d0a", texto: "Todas las incidencias resueltas" }
};

/**
 * Icono (triángulo de advertencia) junto al nombre de un local que tuvo una incidencia, con el color
 * del estado que representa al local: abierta si tiene alguna abierta; si no, en seguimiento; y si
 * todas están resueltas, resuelta. No muestra nada si el local no tiene incidencias.
 */
export function LocalIncidenciaIcono({ estado, pendientes = 0, onClick }) {
  const info = ICONO_INCIDENCIA[estado];

  if (!info) return null;

  const titulo = pendientes > 0 ? `${info.texto} · ${pendientes} sin resolver` : info.texto;

  return (
    <i
      role="button"
      aria-label={titulo}
      title={`${titulo}. Clic para ver las incidencias del local`}
      className="bi bi-exclamation-triangle-fill ms-2 align-middle"
      style={{ color: info.color, fontSize: "1rem", cursor: "pointer" }}
      onClick={(e) => {
        e.stopPropagation();
        if (onClick) onClick();
      }}
    />
  );
}
