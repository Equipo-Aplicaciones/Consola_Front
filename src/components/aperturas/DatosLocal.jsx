import { FORMATOS } from "./comunes";

const SIN_DEFINIR = <span className="text-muted fst-italic">Sin definir</span>;

const hayValor = (valor) => valor !== null && valor !== undefined && String(valor).trim() !== "";

const equipo = (tiene, cantidad) => (tiene ? `Sí${hayValor(cantidad) ? ` (${cantidad})` : ""}` : "No");

/**
 * Datos que la tabla de locales trae del local elegido (fila de /connections/paneladmin), para ver de
 * un vistazo qué tiene cargado y qué le falta antes de abrir.
 */
export default function DatosLocal({ local, empresas = [], usuarios = [] }) {
  if (!local) return null;

  const empresa = empresas.find((e) => Number(e.id) === Number(local.empresa_id));
  const formato = FORMATOS.find((f) => f.value === local.formato);
  const zonal = usuarios.find((u) => Number(u.id) === Number(local.zonal));
  const categorias = Object.keys(local.caracteristicas || {}).length;

  const campos = [
    ["Código", hayValor(local.codLocal) ? local.codLocal : SIN_DEFINIR],
    ["Nombre", hayValor(local.name) ? local.name : SIN_DEFINIR],
    ["Servidor (host)", hayValor(local.host) ? local.host : SIN_DEFINIR],
    ["Empresa", empresa ? empresa.nombre : SIN_DEFINIR],
    ["Formato", formato ? formato.label : SIN_DEFINIR],
    ["Razón social", hayValor(local.razon_social) ? local.razon_social : SIN_DEFINIR],
    ["RUT", hayValor(local.rut) ? local.rut : SIN_DEFINIR],
    ["Zonal", hayValor(local.zonal) ? zonal?.full_name || `Usuario ${local.zonal}` : SIN_DEFINIR],
    ["Kiosko", equipo(local.kiosko, local.ck)],
    ["KDS", equipo(local.kds, local.c_kds)],
    ["Llamador", equipo(local.llamador, local.c_llamador)],
    ["Características técnicas", categorias ? `${categorias} categoría${categorias === 1 ? "" : "s"}` : SIN_DEFINIR],
    ["Estado", local.activo ? "Activo" : "Inactivo"]
  ];

  return (
    <div className="border rounded bg-light p-2 mb-3">
      <div className="small fw-semibold mb-1">
        <i className="bi bi-database me-1" />
        Datos del local en la plataforma
      </div>

      <div className="row row-cols-1 row-cols-md-2 g-1 small">
        {campos.map(([nombre, valor]) => (
          <div className="col d-flex gap-2" key={nombre}>
            <span className="text-muted flex-shrink-0" style={{ minWidth: 130 }}>{nombre}</span>
            <span className="text-break">{valor}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
