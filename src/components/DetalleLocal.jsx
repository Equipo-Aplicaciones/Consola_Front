import { useEffect, useState } from "react";
import { apiFetch } from "./utils/api";

const hayValor = (valor) => valor !== null && valor !== undefined && String(valor).trim() !== "";

const mostrar = (valor) =>
  hayValor(valor) ? valor : <span className="text-muted fst-italic">Sin definir</span>;

function Dato({ nombre, children }) {
  return (
    <span className="text-break">
      <span className="text-muted me-1">{nombre}:</span>
      {children}
    </span>
  );
}

/**
 * Pestaña de solo lectura con lo que no se ve en el listado de conexiones: razón social, zonal
 * asignado y características del local. Los datos se editan en Administración > Locales.
 */
export default function DetalleLocal({ connectionId }) {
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

  const categorias = Object.entries(local.caracteristicas || {});

  return (
    <div className="small">
      <div className="d-flex flex-wrap column-gap-4 row-gap-1">
        <Dato nombre="Razón social">{mostrar(local.razon_social)}</Dato>
        <Dato nombre="RUT">{mostrar(local.rut)}</Dato>
        <Dato nombre="Zonal">
          {mostrar(local.zonal_nombre)}
          {hayValor(local.zonal_email) && <span className="text-muted ms-1">({local.zonal_email})</span>}
        </Dato>
      </div>

      <div className="border-top mt-2 pt-2">
        {categorias.length === 0 ? (
          <Dato nombre="Características">{mostrar("")}</Dato>
        ) : (
          categorias.map(([categoria, valores]) => (
            <div className="d-flex flex-wrap column-gap-3" key={categoria}>
              <strong>{categoria}</strong>
              {Object.entries(valores || {}).map(([clave, valor]) => (
                <Dato nombre={clave} key={clave}>
                  {mostrar(String(valor ?? ""))}
                </Dato>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
