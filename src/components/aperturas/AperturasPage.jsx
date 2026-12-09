import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Form, Modal, ProgressBar, Spinner, Table } from "react-bootstrap";
import Select from "react-select";
import AperturaDetalle from "./AperturaDetalle";
import DatosLocal from "./DatosLocal";
import { ESTADOS_APERTURA, FORMATOS, crearApi, fechaCorta } from "./comunes";

const FILTROS = [
  { codigo: "", nombre: "Todas" },
  { codigo: "EN_PREPARACION", nombre: "En preparación" },
  { codigo: "ABIERTA", nombre: "Abiertas" },
  { codigo: "CANCELADA", nombre: "Canceladas" }
];

const quitarTildes = (texto) =>
  String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const FORM_VACIO = {
  tipo: "nuevo", // nuevo | existente
  nombre: "",
  empresa_id: "",
  formato: "",
  fecha_apertura: "",
  notas: "",
  usar_plantilla: true
};

export default function AperturasPage({ token }) {
  const api = useMemo(() => crearApi(token), [token]);

  const [aperturas, setAperturas] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [estado, setEstado] = useState("EN_PREPARACION");
  const [busqueda, setBusqueda] = useState("");

  const [usuarios, setUsuarios] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [locales, setLocales] = useState([]);

  const [seleccionada, setSeleccionada] = useState(null);

  const [creando, setCreando] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [localElegido, setLocalElegido] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      setAperturas((await api("/aperturas")) || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, [api]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    Promise.all([api("/aperturas/usuarios"), api("/empresas")])
      .then(([u, e]) => {
        setUsuarios(u || []);
        setEmpresas(e || []);
      })
      .catch((err) => setError(err.message));
  }, [api]);

  const conteos = useMemo(() => {
    const total = { "": aperturas.length };
    for (const a of aperturas) total[a.estado] = (total[a.estado] || 0) + 1;
    return total;
  }, [aperturas]);

  const visibles = useMemo(() => {
    const texto = quitarTildes(busqueda.trim());

    return aperturas.filter((a) => {
      if (estado && a.estado !== estado) return false;
      if (!texto) return true;

      return quitarTildes(`${a.nombre} ${a.local_nombre} ${a.local_codigo} ${a.empresa_nombre} ${a.creado_por_nombre}`).includes(texto);
    });
  }, [aperturas, estado, busqueda]);

  const abrirNueva = async () => {
    setForm(FORM_VACIO);
    setLocalElegido(null);
    setErrorForm("");
    setCreando(true);

    if (locales.length) return;

    try {
      const data = await api("/connections/paneladmin");
      setLocales(
        (data || [])
          .slice()
          .sort((a, b) => String(a.name).localeCompare(String(b.name)))
          .map((l) => ({ value: l.id, label: `${l.codLocal} - ${l.name}`, local: l }))
      );
    } catch (err) {
      setErrorForm(err.message);
    }
  };

  // Al elegir un local existente, el nombre, la empresa y el formato quedan con los de ese local
  const elegirLocal = (opcion) => {
    setLocalElegido(opcion);
    setForm((p) => ({
      ...p,
      nombre: opcion?.local?.name || "",
      empresa_id: opcion?.local?.empresa_id ? String(opcion.local.empresa_id) : "",
      formato: opcion?.local?.formato || ""
    }));
  };

  const crear = async (e) => {
    e.preventDefault();

    if (form.tipo === "nuevo" && !form.nombre.trim()) {
      setErrorForm("Ingrese el nombre del local.");
      return;
    }

    if (form.tipo === "existente" && !localElegido) {
      setErrorForm("Seleccione el local existente.");
      return;
    }

    setGuardando(true);
    setErrorForm("");

    try {
      const cuerpo = {
        nombre: form.nombre.trim() || undefined,
        // Con un local existente, empresa y formato los toma el servidor del propio local
        empresa_id: form.tipo === "nuevo" && form.empresa_id ? Number(form.empresa_id) : undefined,
        formato: form.tipo === "nuevo" ? form.formato || undefined : undefined,
        fecha_apertura: form.fecha_apertura || null,
        notas: form.notas,
        usar_plantilla: form.usar_plantilla
      };

      if (form.tipo === "existente") cuerpo.connection_id = localElegido.value;

      const creada = await api("/aperturas", { method: "POST", body: JSON.stringify(cuerpo) });

      setCreando(false);
      await cargar();
      setSeleccionada(creada.id);
    } catch (err) {
      setErrorForm(err.message);
    } finally {
      setGuardando(false);
    }
  };

  if (seleccionada) {
    return (
      <AperturaDetalle
        token={token}
        aperturaId={seleccionada}
        usuarios={usuarios}
        empresas={empresas}
        onVolver={() => {
          setSeleccionada(null);
          cargar();
        }}
      />
    );
  }

  return (
    <div className="container-fluid py-3">
      <div className="d-flex align-items-center gap-2 flex-wrap mb-3">
        <h4 className="mb-0 me-auto">
          <i className="bi bi-shop-window me-2" />
          Aperturas de locales
        </h4>

        <Button size="sm" onClick={abrirNueva}>
          <i className="bi bi-plus-lg me-1" />
          Nueva apertura
        </Button>
      </div>

      <div className="d-flex gap-2 flex-wrap mb-3 align-items-center">
        {FILTROS.map((f) => (
          <button
            type="button"
            key={f.codigo || "todas"}
            className={`btn btn-sm ${estado === f.codigo ? "btn-dark" : "btn-outline-secondary"}`}
            onClick={() => setEstado(f.codigo)}
          >
            {f.nombre} <strong>{conteos[f.codigo] || 0}</strong>
          </button>
        ))}

        <Form.Control
          size="sm"
          className="ms-auto"
          style={{ maxWidth: 260 }}
          placeholder="Buscar local, empresa o responsable..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {error && <Alert variant="danger" className="py-2 small">{error}</Alert>}

      <div className="table-responsive">
        <Table hover size="sm" className="align-middle">
          <thead className="table-light">
            <tr>
              <th>Local</th>
              <th className="d-none d-md-table-cell">Empresa</th>
              <th className="d-none d-md-table-cell">Formato</th>
              <th>Fecha de apertura</th>
              <th style={{ minWidth: 170 }}>Avance</th>
              <th>Estado</th>
              <th className="d-none d-lg-table-cell">Creada por</th>
            </tr>
          </thead>

          <tbody>
            {cargando && (
              <tr>
                <td colSpan="7" className="text-center py-4"><Spinner animation="border" size="sm" /></td>
              </tr>
            )}

            {!cargando && visibles.length === 0 && (
              <tr>
                <td colSpan="7" className="text-center text-muted py-4">
                  {aperturas.length === 0 ? "Aún no hay aperturas. Cree la primera con «Nueva apertura»." : "Ninguna apertura coincide con el filtro."}
                </td>
              </tr>
            )}

            {!cargando &&
              visibles.map((a) => {
                const est = ESTADOS_APERTURA[a.estado] || ESTADOS_APERTURA.EN_PREPARACION;
                const porcentaje = a.total_items ? Math.round((a.items_completados / a.total_items) * 100) : 0;

                return (
                  <tr key={a.id} role="button" onClick={() => setSeleccionada(a.id)}>
                    <td>
                      <span className="fw-semibold">{a.nombre}</span>
                      {a.connection_id ? (
                        <span className="text-muted small ms-1">({a.local_codigo})</span>
                      ) : (
                        <Badge bg="info" className="ms-2 fw-normal">Nuevo</Badge>
                      )}
                    </td>
                    <td className="d-none d-md-table-cell">{a.empresa_nombre || "-"}</td>
                    <td className="d-none d-md-table-cell">{FORMATOS.find((f) => f.value === a.formato)?.label || "-"}</td>
                    <td className="text-nowrap">
                      {a.fecha_apertura ? fechaCorta(a.fecha_apertura) : <Badge bg="secondary" className="fw-normal">Pendiente</Badge>}
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <ProgressBar now={porcentaje} variant={porcentaje === 100 ? "success" : "primary"} style={{ height: 8, flex: 1 }} />
                        <span className="small text-nowrap">{a.items_completados}/{a.total_items}</span>
                        {a.items_vencidos > 0 && (
                          <Badge bg="danger" title="Ítems vencidos">{a.items_vencidos}</Badge>
                        )}
                      </div>
                    </td>
                    <td><Badge bg={est.bg} text={est.text}>{est.nombre}</Badge></td>
                    <td className="small text-muted d-none d-lg-table-cell">{a.creado_por_nombre || "-"}</td>
                  </tr>
                );
              })}
          </tbody>
        </Table>
      </div>

      {/* Nueva apertura */}
      <Modal show={creando} onHide={() => !guardando && setCreando(false)} size="lg" centered>
        <Form onSubmit={crear}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-5">Nueva apertura</Modal.Title>
          </Modal.Header>

          <Modal.Body>
            {errorForm && <Alert variant="danger" className="py-2 small">{errorForm}</Alert>}

            {/* El selector de locales va en la misma línea que la opción «Local existente» */}
            <div className="d-flex align-items-center gap-3 mb-3">
              <Form.Check className="me-0 flex-shrink-0" inline type="radio" id="ap-nuevo" name="tipo-apertura" label="Local nuevo" checked={form.tipo === "nuevo"} onChange={() => { setLocalElegido(null); setForm((p) => ({ ...p, tipo: "nuevo", nombre: "", empresa_id: "", formato: "" })); }} />
              <Form.Check className="me-0 flex-shrink-0" inline type="radio" id="ap-existente" name="tipo-apertura" label="Local existente" checked={form.tipo === "existente"} onChange={() => setForm((p) => ({ ...p, tipo: "existente", nombre: "", empresa_id: "", formato: "" }))} />

              {form.tipo === "existente" && (
                <Select
                  className="flex-grow-1"
                  styles={{ container: (base) => ({ ...base, minWidth: 0 }) }}
                  options={locales}
                  value={localElegido}
                  onChange={elegirLocal}
                  isLoading={creando && locales.length === 0 && !errorForm}
                  placeholder="Busque por código o nombre..."
                  noOptionsMessage={() => "Sin resultados"}
                />
              )}
            </div>

            {form.tipo === "existente" ? (
              <>
                {!localElegido && (
                  <div className="small text-muted mb-3">
                    Se leen los datos del local y se marcan los ítems que ya cumple (menú, zonal, etc.). La apertura lleva el nombre del local.
                  </div>
                )}

                {localElegido && <DatosLocal local={localElegido.local} empresas={empresas} usuarios={usuarios} />}
              </>
            ) : (
              <Form.Group className="mb-3">
                <Form.Label>Nombre del local</Form.Label>
                <Form.Control autoFocus value={form.nombre} maxLength={200} onChange={(e) => setForm((p) => ({ ...p, nombre: e.target.value }))} />
              </Form.Group>
            )}

            {form.tipo === "nuevo" && (
              <div className="row g-3 mb-3">
                <div className="col-6">
                  <Form.Label>Empresa</Form.Label>
                  <Form.Select value={form.empresa_id} onChange={(e) => setForm((p) => ({ ...p, empresa_id: e.target.value }))}>
                    <option value="">Sin definir</option>
                    {empresas.map((e) => (
                      <option key={e.id} value={e.id}>{e.nombre}</option>
                    ))}
                  </Form.Select>
                </div>
                <div className="col-6">
                  <Form.Label>Formato</Form.Label>
                  <Form.Select value={form.formato} onChange={(e) => setForm((p) => ({ ...p, formato: e.target.value }))}>
                    <option value="">Sin definir</option>
                    {FORMATOS.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </Form.Select>
                </div>
              </div>
            )}

            <Form.Group className="mb-3 d-flex align-items-center flex-wrap gap-3" controlId="ap-fecha">
              <Form.Label className="mb-0 flex-shrink-0">Fecha de apertura</Form.Label>
              <Form.Control type="date" style={{ width: 180 }} value={form.fecha_apertura} onChange={(e) => setForm((p) => ({ ...p, fecha_apertura: e.target.value }))} />
              <Form.Text className="text-muted">Déjela vacía si todavía está pendiente.</Form.Text>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Notas (opcional)</Form.Label>
              <Form.Control as="textarea" rows={2} value={form.notas} maxLength={5000} onChange={(e) => setForm((p) => ({ ...p, notas: e.target.value }))} />
            </Form.Group>

            <Form.Check
              type="checkbox"
              id="ap-plantilla"
              label="Cargar la lista estándar de ítems (se puede editar después)"
              checked={form.usar_plantilla}
              onChange={(e) => setForm((p) => ({ ...p, usar_plantilla: e.target.checked }))}
            />
          </Modal.Body>

          <Modal.Footer>
            <Button variant="danger" onClick={() => setCreando(false)} disabled={guardando}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? "Creando..." : "Crear apertura"}</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
