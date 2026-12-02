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
