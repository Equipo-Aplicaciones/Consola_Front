const dinero = (n) => `$${Math.round(Number(n || 0)).toLocaleString("es-CL")}`;

/**
 * Total de ventas del día de la conciliación: lo vendido en la central y en los locales, y la
 * diferencia. Los locales sin conexión no tienen dato local, por eso quedan fuera del total local y
 * de la diferencia (se avisa cuántos son).
 */
export default function TotalesVentasDia({ data = [], cargando = false }) {
  if (cargando || !Array.isArray(data) || data.length === 0) return null;

  const conectados = data.filter((l) => l.estado !== "SIN_CONEXION");
  const sinConexion = data.length - conectados.length;

  const suma = (lista, campo) => lista.reduce((total, l) => total + Number(l[campo]?.total || 0), 0);

  const central = suma(data, "central");
  const local = suma(conectados, "local");
  const diferencia = suma(conectados, "diferencia");

  // La suma neta puede dar 0 aunque haya locales con diferencias que se compensan entre sí
  const localesConDiferencia = conectados.filter((l) => Number(l.diferencia?.total || 0) !== 0).length;

  return (
    <div className="d-flex align-items-center gap-2 flex-wrap">
      <span className="fw-semibold">Total del día:</span>

      <span className="badge text-bg-light border fs-6 fw-normal" title="Ventas del día en la central">
        Central <strong>{dinero(central)}</strong>
      </span>

      <span className="badge text-bg-light border fs-6 fw-normal" title="Ventas del día informadas por los locales">
        Locales <strong>{dinero(local)}</strong>
      </span>

      <span
        className={`badge fs-6 fw-normal ${localesConDiferencia === 0 ? "text-bg-success" : "text-bg-danger"}`}
        title={
          localesConDiferencia === 0
            ? "Sin diferencias entre locales y central"
            : `${localesConDiferencia} local(es) con diferencia entre locales y central`
        }
      >
        Diferencia <strong>{dinero(diferencia)}</strong>
        {localesConDiferencia > 0 && ` · ${localesConDiferencia} local(es)`}
      </span>

      {sinConexion > 0 && (
        <span className="small text-muted">
          ({sinConexion} local(es) sin conexión no incluidos en Locales ni en Diferencia)
        </span>
      )}
    </div>
  );
}
