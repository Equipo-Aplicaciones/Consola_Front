import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Form, Modal, Spinner, Table } from "react-bootstrap";
import Select from "react-select";
import * as XLSX from "xlsx";
import { API_BASE_URL } from "../../config";
import Pagination from "../common/Pagination";
import IncidenciasLocalModal from "./IncidenciasLocalModal";
import { EstadoBadge, fecha } from "./comunes";

const POR_PAGINA = 25;

const ESTADOS = [
  { codigo: "ABIERTA", nombre: "Abiertas", color: "#dc3545" },
  { codigo: "EN_SEGUIMIENTO", nombre: "En seguimiento", color: "#ffc107" },
  { codigo: "RESUELTA", nombre: "Resueltas", color: "#198754" }
];

const quitarTildes = (texto) =>
  String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export default function IncidenciasPage({ token }) {
  const [incidencias, setIncidencias] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [categoria, setCategoria] = useState("");
  const [estado, setEstado] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);

  // Modal de un local: { connection, incidenciaId?, abrirNueva? }
  const [modalLocal, setModalLocal] = useState(null);

  // Elegir el local de una incidencia nueva
  const [eligiendoLocal, setEligiendoLocal] = useState(false);
  const [locales, setLocales] = useState([]);
  const [localElegido, setLocalElegido] = useState(null);

  const api = useCallback(
    async (ruta) => {
      const res = await fetch(`${API_BASE_URL}${ruta}`, { headers: { Authorization: `Bearer ${token}` } });

      if (res.status === 401) {
        localStorage.clear();
        window.location.replace("/login");
        return null;
      }

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || "Error en la solicitud");
      }

      return data;
    },
    [token]
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (desde) params.set("desde", desde);
      if (hasta) params.set("hasta", hasta);
      if (categoria) params.set("categoria", categoria);

      const data = await api(`/incidencias?${params}`);
      setIncidencias(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, [api, desde, hasta, categoria]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    api("/incidencias/categorias")
      .then((c) => setCategorias(c || []))
      .catch(() => {});
  }, [api]);

  // Conteo por estado de lo cargado (con los filtros de fecha y categoría, antes de estado y texto)
  const conteos = useMemo(() => {
    const total = { "": incidencias.length };
    for (const i of incidencias) total[i.estado_codigo] = (total[i.estado_codigo] || 0) + 1;
    return total;
  }, [incidencias]);

  const filtradas = useMemo(() => {
    const texto = quitarTildes(busqueda.trim());

    return incidencias.filter((i) => {
      if (estado && i.estado_codigo !== estado) return false;
      if (!texto) return true;

      return quitarTildes(
        `${i.titulo} ${i.local_nombre} ${i.local_codigo} ${i.categoria} ${i.descripcion} ${i.creado_por_nombre}`
      ).includes(texto);
    });
  }, [incidencias, estado, busqueda]);

  // Al cambiar un filtro se vuelve a la primera página
  useEffect(() => {
    setPagina(1);
  }, [estado, busqueda, desde, hasta, categoria]);

  const visibles = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const hayFiltro = Boolean(estado || busqueda || desde || hasta || categoria);

  const limpiar = () => {
    setEstado("");
    setBusqueda("");
    setDesde("");
    setHasta("");
    setCategoria("");
  };

  const abrirIncidencia = (i) =>
    setModalLocal({
      connection: { id: i.connection_id, codLocal: i.local_codigo, name: i.local_nombre },
      incidenciaId: i.id
    });

  const empezarNueva = async () => {
    setLocalElegido(null);
    setEligiendoLocal(true);

    if (locales.length) return;

    try {
      const data = await api("/connections");
      setLocales(
        (data || [])
          .slice()
          .sort((a, b) => String(a.name).localeCompare(String(b.name)))
          .map((l) => ({ value: l.id, label: `${l.codLocal} - ${l.name}`, connection: l }))
      );
    } catch (err) {
      setError(err.message);
      setEligiendoLocal(false);
    }
  };

  const confirmarLocal = () => {
    if (!localElegido) return;

    setEligiendoLocal(false);
    setModalLocal({ connection: localElegido.connection, abrirNueva: true });
  };

  const exportar = () => {
    const filas = filtradas.map((i) => ({
      "Cód. local": i.local_codigo,
      Local: i.local_nombre,
      Título: i.titulo,
      Categoría: i.categoria,
      Estado: i.estado_nombre,
      "Fecha de la incidencia": fecha(i.fecha_incidencia),
      "Fecha de resolución": i.resuelta_at ? fecha(i.resuelta_at) : "",
      Seguimientos: i.seguimientos,
      "Registrada por": i.creado_por_nombre,
      Descripción: i.descripcion
    }));

    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filas), "Incidencias");
    XLSX.writeFile(libro, `incidencias_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="container-fluid py-3">
      <div className="d-flex align-items-center gap-2 flex-wrap mb-3">
        <h4 className="mb-0 me-auto">
          <i className="bi bi-exclamation-triangle me-2" />
          Incidencias
        </h4>

        <Button size="sm" variant="outline-success" onClick={exportar} disabled={!filtradas.length}>
          <i className="bi bi-file-earmark-excel me-1" />
          Exportar
        </Button>

        <Button size="sm" onClick={empezarNueva}>
          <i className="bi bi-plus-lg me-1" />
          Nueva incidencia
        </Button>
      </div>

      {/* Estados: también sirven de filtro rápido */}
      <div className="d-flex gap-2 flex-wrap mb-3">
        {[{ codigo: "", nombre: "Todas", color: "#6c757d" }, ...ESTADOS].map((e) => (
          <button
            type="button"
            key={e.codigo || "todas"}
            className={`btn btn-sm ${estado === e.codigo ? "btn-dark" : "btn-outline-secondary"}`}
            onClick={() => setEstado(e.codigo)}
          >
            <span className="d-inline-block rounded-circle me-1" style={{ width: 8, height: 8, background: e.color }} />
            {e.nombre} <strong>{conteos[e.codigo] || 0}</strong>
          </button>
        ))}
      </div>

      <div className="d-flex gap-2 flex-wrap align-items-end mb-3">
        <Form.Control
          size="sm"
          style={{ maxWidth: 260 }}
          placeholder="Buscar por título, local, categoría..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        <Form.Select size="sm" style={{ maxWidth: 200 }} value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Form.Select>

        <div>
          <Form.Label className="small mb-0 text-muted">Desde</Form.Label>
          <Form.Control size="sm" type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
        </div>

        <div>
          <Form.Label className="small mb-0 text-muted">Hasta</Form.Label>
          <Form.Control size="sm" type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
        </div>

        {hayFiltro && (
          <Button size="sm" variant="outline-secondary" onClick={limpiar} title="Quitar todos los filtros">
            <i className="bi bi-x-lg me-1" />
            Limpiar
          </Button>
        )}

        <div className="small text-muted ms-auto">
          {hayFiltro ? (
            <>
              Mostrando <strong className="text-dark">{filtradas.length}</strong> de {incidencias.length}
            </>
          ) : (
            <>
              <strong className="text-dark">{incidencias.length}</strong> incidencia(s)
            </>
          )}
        </div>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <div className="table-responsive">
        <Table hover size="sm" className="align-middle">
          <thead className="table-light">
            <tr>
              <th>Fecha</th>
              <th>Local</th>
              <th>Título</th>
              <th className="d-none d-md-table-cell">Categoría</th>
              <th>Estado</th>
              <th className="text-center d-none d-md-table-cell" title="Cantidad de seguimientos">
                Seg.
              </th>
              <th className="d-none d-lg-table-cell">Registrada por</th>
            </tr>
          </thead>

          <tbody>
            {cargando && (
              <tr>
                <td colSpan="7" className="text-center py-4">
                  <Spinner animation="border" size="sm" />
                </td>
              </tr>
            )}

            {!cargando && visibles.length === 0 && (
              <tr>
                <td colSpan="7" className="text-center text-muted py-4">
                  {incidencias.length === 0 && !hayFiltro
                    ? "Aún no hay incidencias registradas."
                    : "Ninguna incidencia coincide con los filtros."}
                </td>
              </tr>
            )}

            {!cargando &&
              visibles.map((i) => (
                <tr key={i.id} role="button" onClick={() => abrirIncidencia(i)}>
                  <td className="text-nowrap">{fecha(i.fecha_incidencia)}</td>
                  <td>
                    <span className="fw-semibold">{i.local_nombre}</span>
                    <span className="text-muted small ms-1">({i.local_codigo})</span>
                  </td>
                  <td>{i.titulo}</td>
                  <td className="d-none d-md-table-cell">
                    {i.categoria ? (
                      <Badge bg="light" text="dark" className="border">
                        {i.categoria}
                      </Badge>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </td>
                  <td>
                    <EstadoBadge codigo={i.estado_codigo} nombre={i.estado_nombre} />
                  </td>
                  <td className="text-center d-none d-md-table-cell">{i.seguimientos}</td>
                  <td className="small text-muted d-none d-lg-table-cell">{i.creado_por_nombre || "-"}</td>
                </tr>
              ))}
          </tbody>
        </Table>
      </div>

      <Pagination page={pagina} total={filtradas.length} limit={POR_PAGINA} onPageChange={setPagina} />

      {/* Elegir el local de una incidencia nueva */}
      <Modal show={eligiendoLocal} onHide={() => setEligiendoLocal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fs-5">Nueva incidencia</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Form.Label>Local</Form.Label>
          <Select
            autoFocus
            options={locales}
            value={localElegido}
            onChange={setLocalElegido}
            isLoading={eligiendoLocal && locales.length === 0}
            placeholder="Busque por código o nombre..."
            noOptionsMessage={() => "Sin resultados"}
          />
        </Modal.Body>

        <Modal.Footer>
          <Button variant="secondary" onClick={() => setEligiendoLocal(false)}>
            Cancelar
          </Button>
          <Button disabled={!localElegido} onClick={confirmarLocal}>
            Continuar
          </Button>
        </Modal.Footer>
      </Modal>

      <IncidenciasLocalModal
        show={Boolean(modalLocal)}
        onClose={() => setModalLocal(null)}
        connection={modalLocal?.connection}
        incidenciaId={modalLocal?.incidenciaId || null}
        abrirNueva={Boolean(modalLocal?.abrirNueva)}
        onCambio={() => {
          cargar();
          api("/incidencias/categorias").then((c) => setCategorias(c || [])).catch(() => {});
        }}
        token={token}
      />
    </div>
  );
}
