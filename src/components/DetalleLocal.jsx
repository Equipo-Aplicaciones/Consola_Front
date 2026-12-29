import { useEffect, useState } from "react";
import { apiFetch } from "./utils/api";
import { FORMATOS } from "./aperturas/comunes";

const hayValor = (valor) => valor !== null && valor !== undefined && String(valor).trim() !== "";

const mostrar = (valor) =>
  hayValor(valor) ? valor : <span className="text-muted fst-italic">Sin definir</span>;

const equipo = (tiene, cantidad) => (tiene ? `Sí${hayValor(cantidad) ? ` (${cantidad})` : ""}` : "No");

function Bloque({ titulo, campos }) {
  return (
    <div className="border rounded p-2 h-100">
      <div className="fw-bold mb-1">{titulo}</div>
      {campos.map(([nombre, valor]) => (
        <div className="d-flex gap-2 small" key={nombre}>
          <span className="text-muted flex-shrink-0" style={{ minWidth: 100 }}>{nombre}</span>
          <span className="text-break">{valor}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Pestaña de solo lectura con la ficha del local seleccionado: razón social, zonal asignado,
 * equipamiento y características. Los datos se editan en Administración > Locales.
 */
export default function DetalleLocal({ connectionId, empresas = [] }) {
  const [local, setLocal] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // Si se cambia de local antes de que llegue la respuesta, la anterior se descarta
    let vigente = true;
    setLocal(null);
    setError("");

    apiFetch(`/connections/detalle/${connectionId}`)
      .then((data) => {
        if (vigente) setLocal(data);
      })
      .catch(() => {
        if (vigente) setError("No fue posible cargar los detalles del local.");
      });

    return () => {
      vigente = false;
    };
  }, [connectionId]);

  if (error) return <div className="alert alert-danger mb-0">{error}</div>;
  if (!local) return <div className="text-muted small">Cargando detalles del local...</div>;

  const empresa = empresas.find((e) => Number(e.id) === Number(local.empresa_id));
  const formato = FORMATOS.find((f) => f.value === local.formato);
  const categorias = Object.entries(local.caracteristicas || {});

  return (
    <div>
      <div className="row g-3">
        <div className="col-md-4">
          <Bloque
            titulo="Local"
            campos={[
              ["Código", mostrar(local.codLocal)],
              ["Nombre", mostrar(local.name)],
              ["Host", mostrar(local.host)],
              ["Empresa", mostrar(empresa?.nombre)],
              ["Formato", mostrar(formato?.label)],
              [
                "Estado",
                <span className={`badge ${local.activo ? "bg-success" : "bg-danger"}`}>
                  {local.activo ? "Activo" : "Inactivo"}
                </span>
              ]
            ]}
          />
        </div>

        <div className="col-md-4">
          <Bloque
            titulo="Razón social"
            campos={[
              ["Razón social", mostrar(local.razon_social)],
              ["RUT", mostrar(local.rut)]
            ]}
          />
        </div>

        <div className="col-md-4">
          <Bloque
            titulo="Zonal asignado"
            campos={[
              ["Nombre", mostrar(local.zonal_nombre)],
              ["Correo", mostrar(local.zonal_email)]
            ]}
          />
        </div>
      </div>

      <div className="fw-bold mt-3 mb-2">Características</div>

      <div className="row g-3">
        <div className="col-md-4">
          <Bloque
            titulo="Equipamiento"
            campos={[
              ["Kiosko", equipo(local.kiosko, local.ck)],
              ["KDS", equipo(local.kds, local.c_kds)],
              ["Llamador", equipo(local.llamador, local.c_llamador)]
            ]}
          />
        </div>

        {categorias.map(([categoria, valores]) => (
          <div className="col-md-4" key={categoria}>
            <Bloque
              titulo={categoria}
              campos={Object.entries(valores || {}).map(([clave, valor]) => [clave, mostrar(String(valor ?? ""))])}
            />
          </div>
        ))}
      </div>

      {categorias.length === 0 && (
        <div className="text-muted small mt-2">El local no tiene características técnicas registradas.</div>
      )}
    </div>
  );
}
