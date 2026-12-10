import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Badge, Button, CloseButton, Form, Modal, ProgressBar, Spinner } from "react-bootstrap";
import Select from "react-select";
import VisorPdf from "../common/VisorPdf";
import ItemAperturaModal from "./ItemAperturaModal";
import RespaldoItemModal from "./RespaldoItemModal";
import {
  ESTADOS_APERTURA,
  FORMATOS,
  crearApi,
  descargarBlob,
  fechaCorta,
  fechaDia,
  fechaHora,
  responsableDe,
  subirArchivo,
  validarImagen
} from "./comunes";

export default function AperturaDetalle({ token, aperturaId, usuarios, empresas, onVolver }) {
  const api = useMemo(() => crearApi(token), [token]);
  const usuarioActual = JSON.parse(localStorage.getItem("authUser") || "{}");
  const esAdmin = usuarioActual.role === "Admin";

  const [ap, setAp] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState(null); // { tipo, texto }

  const [datos, setDatos] = useState({ nombre: "", empresa_id: "", formato: "", fecha_apertura: "", notas: "" });
  const [guardandoDatos, setGuardandoDatos] = useState(false);

  const [modalItem, setModalItem] = useState(null); // { item } (item null = nuevo)
  const [itemAEliminar, setItemAEliminar] = useState(null);
  const [externos, setExternos] = useState([]); // personas externas ya asignadas en cualquier apertura
  const [respaldoItem, setRespaldoItem] = useState(null); // ítem cuya imagen de respaldo se está viendo
  const [visor, setVisor] = useState(null); // informe en PDF
  const [generandoInforme, setGenerandoInforme] = useState(false);
  const inputImagenRef = useRef(null);
  const itemImagenRef = useRef(null);
  const [locales, setLocales] = useState(null);
  const [vinculando, setVinculando] = useState(false);
  const [localElegido, setLocalElegido] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const data = await api(`/aperturas/${aperturaId}`);
      if (!data) return;

      setAp(data);
      setDatos({
        nombre: data.nombre || "",
        empresa_id: data.empresa_id ? String(data.empresa_id) : "",
        formato: data.formato || "",
        fecha_apertura: data.fecha_apertura || "",
        notas: data.notas || ""
      });
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, [api, aperturaId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const cargarExternos = useCallback(async () => {
    try {
      setExternos((await api("/aperturas/externos")) || []);
    } catch {
      // Son solo sugerencias: si falla, se escribe la persona a mano
    }
  }, [api]);

  useEffect(() => {
    cargarExternos();
  }, [cargarExternos]);

  const avisar = (tipo, texto) => setAviso({ tipo, texto });

  const ejecutar = async (accion, mensajeOk) => {
    setAviso(null);

    try {
      await accion();
      if (mensajeOk) avisar("success", mensajeOk);
      await cargar();
    } catch (err) {
      avisar("danger", err.message);
    }
  };

  /* ---------- Datos de la apertura ---------- */

  const hayCambios =
    ap &&
    (datos.nombre !== (ap.nombre || "") ||
      datos.empresa_id !== (ap.empresa_id ? String(ap.empresa_id) : "") ||
      datos.formato !== (ap.formato || "") ||
      datos.fecha_apertura !== (ap.fecha_apertura || "") ||
      datos.notas !== (ap.notas || ""));

  const guardarDatos = async () => {
    if (!datos.nombre.trim()) {
      avisar("danger", "Debe ingresar el nombre del local.");
      return;
    }

    setGuardandoDatos(true);

    await ejecutar(
      () =>
        api(`/aperturas/${aperturaId}`, {
          method: "PUT",
          body: JSON.stringify({
            nombre: datos.nombre.trim(),
            empresa_id: datos.empresa_id ? Number(datos.empresa_id) : null,
            formato: datos.formato || null,
            fecha_apertura: datos.fecha_apertura || null,
            notas: datos.notas
          })
        }),
      "Datos guardados."
    );

    setGuardandoDatos(false);
  };

  const cambiarEstado = (estado) => {
    const pendientes = ap.total_items - ap.items_completados;

    if (estado === "ABIERTA" && pendientes > 0) {
      if (!window.confirm(`Aún hay ${pendientes} ítem(s) sin completar. ¿Marcar la apertura como abierta de todos modos?`)) return;
    }

    if (estado === "CANCELADA" && !window.confirm("¿Cancelar esta apertura?")) return;

    ejecutar(() => api(`/aperturas/${aperturaId}/estado`, { method: "PATCH", body: JSON.stringify({ estado }) }), "Estado actualizado.");
  };

  const eliminarApertura = async () => {
    if (!window.confirm(`¿Eliminar la apertura "${ap.nombre}" con todos sus ítems? No se puede deshacer.`)) return;

    try {
      await api(`/aperturas/${aperturaId}`, { method: "DELETE" });
      onVolver();
    } catch (err) {
      avisar("danger", err.message);
    }
  };

  /* ---------- Vínculo con un local de la plataforma ---------- */

  const abrirVinculo = async () => {
    setVinculando(true);
    setLocalElegido(null);

    if (locales) return;

    try {
      const data = await api("/connections");
      setLocales(
        (data || [])
          .slice()
          .sort((a, b) => String(a.name).localeCompare(String(b.name)))
          .map((l) => ({ value: l.id, label: `${l.codLocal} - ${l.name}` }))
      );
    } catch (err) {
      avisar("danger", err.message);
      setVinculando(false);
    }
  };

  const vincular = async () => {
    if (!localElegido) return;

    await ejecutar(
      () => api(`/aperturas/${aperturaId}`, { method: "PUT", body: JSON.stringify({ connection_id: localElegido.value }) }),
      "Apertura vinculada al local."
    );

    setVinculando(false);
  };

  const detectar = async () => {
    setAviso(null);

    try {
      const r = await api(`/aperturas/${aperturaId}/detectar`, { method: "POST" });

      avisar(
        r.marcados ? "success" : "info",
        r.marcados
          ? `Se marcaron ${r.marcados} ítem(s) que los datos del local ya cumplen.`
          : "No hay ítems nuevos que los datos del local cumplan."
      );

      await cargar();
    } catch (err) {
      avisar("danger", err.message);
    }
  };

  /* ---------- Ítems ---------- */

  const marcar = (item, completado) =>
    ejecutar(() => api(`/aperturas/items/${item.id}/completado`, { method: "PATCH", body: JSON.stringify({ completado }) }));

  const notificar = (item) =>
    ejecutar(async () => {
      const r = await api(`/aperturas/items/${item.id}/notificar`, { method: "POST" });
      avisar("success", r.message);
    });

  // Un ítem de la lista estándar existe en todas las aperturas: el administrador elige si lo quita solo
  // de esta o de todas (y de la lista que traen las aperturas nuevas).
  // Imagen de respaldo (opcional): sin imagen, el clip abre el selector de archivos; con imagen, el
  // botón la muestra y desde ahí se reemplaza o se quita.
  const elegirImagen = (item) => {
    itemImagenRef.current = item;
    inputImagenRef.current?.click();
  };

  const subirImagen = async (e) => {
    const archivo = e.target.files?.[0];
    const item = itemImagenRef.current;
    e.target.value = "";

    if (!archivo || !item) return;

    const motivo = validarImagen(archivo);

    if (motivo) {
      avisar("danger", motivo);
      return;
    }

    await ejecutar(() => subirArchivo(token, `/aperturas/items/${item.id}/respaldo`, archivo), `Imagen de respaldo guardada en «${item.titulo}».`);
  };

  /* ---------- Informe ---------- */

  useEffect(
    () => () => {
      if (visor?.url) URL.revokeObjectURL(visor.url);
    },
    [visor]
  );

  const verInforme = async () => {
    setAviso(null);
    setGenerandoInforme(true);

    try {
      const blob = await descargarBlob(token, `/aperturas/${aperturaId}/informe`);

      if (!blob) return;

      setVisor({
        nombre: `Informe de apertura · ${ap.nombre}`,
        archivo: `Informe de apertura ${ap.nombre}.pdf`,
        url: URL.createObjectURL(blob)
      });
    } catch (err) {
      avisar("danger", err.message);
    } finally {
      setGenerandoInforme(false);
    }
  };

  const eliminarItem = (item) => {
    if (item.plantilla_id && esAdmin) {
      setItemAEliminar(item);
      return;
    }

    if (!window.confirm(`¿Quitar el ítem "${item.titulo}" de esta apertura?`)) return;
    ejecutar(() => api(`/aperturas/items/${item.id}`, { method: "DELETE" }));
  };

  const confirmarEliminarItem = (todas) => {
    const item = itemAEliminar;
    setItemAEliminar(null);
    ejecutar(() => api(`/aperturas/items/${item.id}${todas ? "?todas=1" : ""}`, { method: "DELETE" }));
  };

  const guardarItem = async (cuerpo) => {
    const editando = modalItem?.item;

    const r = editando
      ? await api(`/aperturas/items/${editando.id}`, { method: "PUT", body: JSON.stringify(cuerpo) })
      : await api(`/aperturas/${aperturaId}/items`, { method: "POST", body: JSON.stringify(cuerpo) });

    setModalItem(null);

    if (r?.correo?.enviado) {
      avisar("success", `Ítem guardado y correo enviado a ${r.correo.destinatario}.`);
    } else if (r?.correo) {
      avisar("warning", `Ítem guardado, pero no se pudo enviar el correo: ${r.correo.error}`);
    } else {
      avisar("success", "Ítem guardado.");
    }

    await Promise.all([cargar(), cargarExternos()]);
  };

  /* ---------- Presentación ---------- */

  if (cargando) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" />
      </div>
    );
  }

  if (!ap) {
    return (
      <div className="p-3">
        <Alert variant="danger">{error || "No se pudo cargar la apertura."}</Alert>
        <Button variant="secondary" onClick={onVolver}>Volver</Button>
      </div>
    );
  }

  const estado = ESTADOS_APERTURA[ap.estado] || ESTADOS_APERTURA.EN_PREPARACION;
  const porcentaje = ap.total_items ? Math.round((ap.items_completados / ap.total_items) * 100) : 0;

  const grupos = [];
  const porGrupo = new Map();

  for (const item of ap.items) {
    const grupo = item.grupo || "Otros";

    if (!porGrupo.has(grupo)) {
      porGrupo.set(grupo, []);
      grupos.push(grupo);
    }

    porGrupo.get(grupo).push(item);
  }

  const nombresGrupos = [...new Set(ap.items.map((i) => i.grupo).filter(Boolean))];

  return (
    <div className="container-fluid py-3">
      <div className="d-flex align-items-center gap-2 flex-wrap mb-3">
        <Button size="sm" variant="outline-secondary" onClick={onVolver}>
          <i className="bi bi-arrow-left me-1" />
          Aperturas
        </Button>

        <h4 className="mb-0 me-auto">
          {ap.nombre} <Badge bg={estado.bg} text={estado.text} className="fs-6 align-middle">{estado.nombre}</Badge>
        </h4>

        <Button size="sm" variant="outline-primary" disabled={generandoInforme} onClick={verInforme} title="Genera un PDF con el estado de la apertura y las imágenes de respaldo">
          <i className="bi bi-file-earmark-pdf me-1" />
          {generandoInforme ? "Generando..." : "Informe"}
        </Button>

        {ap.estado === "EN_PREPARACION" && (
          <>
            <Button size="sm" variant="success" onClick={() => cambiarEstado("ABIERTA")}>
              <i className="bi bi-check2-circle me-1" />
              Marcar como abierta
            </Button>
            <Button size="sm" variant="outline-danger" onClick={() => cambiarEstado("CANCELADA")}>
              Cancelar apertura
            </Button>
          </>
        )}

        {ap.estado !== "EN_PREPARACION" && (
          <Button size="sm" variant="outline-primary" onClick={() => cambiarEstado("EN_PREPARACION")}>
            Volver a preparación
          </Button>
        )}
      </div>

      {aviso && (
        // La X propia de la alerta se posiciona con el relleno estándar y se salía del cuadro al reducirlo
        <Alert variant={aviso.tipo} className="py-2 small d-flex align-items-center gap-3">
          <span className="flex-grow-1">{aviso.texto}</span>
          <CloseButton aria-label="Cerrar aviso" onClick={() => setAviso(null)} />
        </Alert>
      )}

      {/* Avance */}
      <div className="border rounded bg-white p-3 mb-3">
        <div className="d-flex align-items-center gap-3 flex-wrap mb-2">
          <div className="fw-semibold">
            Avance: {ap.items_completados} de {ap.total_items} ítems ({porcentaje}%)
          </div>

          {ap.items_vencidos > 0 && (
            <Badge bg="danger">
              {ap.items_vencidos} vencido{ap.items_vencidos === 1 ? "" : "s"}
            </Badge>
          )}

          <div className="ms-auto small text-muted">
            Creada por {ap.creado_por_nombre || "-"} · {fechaDia(ap.created_at)}
          </div>
        </div>

        <ProgressBar now={porcentaje} variant={porcentaje === 100 ? "success" : "primary"} style={{ height: 12 }} />
      </div>

      {/* Datos de la apertura */}
      <div className="border rounded bg-white p-3 mb-3">
        <div className="row g-3 align-items-end">
          <div className="col-12 col-md-4">
            <Form.Label className="small mb-0">Local</Form.Label>
            <Form.Control size="sm" value={datos.nombre} maxLength={200} onChange={(e) => setDatos((p) => ({ ...p, nombre: e.target.value }))} />
          </div>

          <div className="col-6 col-md-2">
            <Form.Label className="small mb-0">Empresa</Form.Label>
            <Form.Select size="sm" value={datos.empresa_id} onChange={(e) => setDatos((p) => ({ ...p, empresa_id: e.target.value }))}>
              <option value="">Sin definir</option>
              {empresas.map((e) => (
                <option key={e.id} value={e.id}>{e.nombre}</option>
              ))}
            </Form.Select>
          </div>

          <div className="col-6 col-md-2">
            <Form.Label className="small mb-0">Formato</Form.Label>
            <Form.Select size="sm" value={datos.formato} onChange={(e) => setDatos((p) => ({ ...p, formato: e.target.value }))}>
              <option value="">Sin definir</option>
              {FORMATOS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </Form.Select>
          </div>

          <div className="col-12 col-md-4">
            <Form.Label className="small mb-0">Fecha de apertura</Form.Label>
            <div className="d-flex gap-2 align-items-center">
              <Form.Control size="sm" type="date" value={datos.fecha_apertura} onChange={(e) => setDatos((p) => ({ ...p, fecha_apertura: e.target.value }))} />
              {datos.fecha_apertura ? (
                <Button size="sm" variant="outline-secondary" onClick={() => setDatos((p) => ({ ...p, fecha_apertura: "" }))} title="Dejar la fecha como pendiente">
                  Pendiente
                </Button>
              ) : (
                <Badge bg="secondary" className="fw-normal">Pendiente</Badge>
              )}
            </div>
          </div>

          <div className="col-12">
            <Form.Label className="small mb-0">Notas</Form.Label>
            <Form.Control as="textarea" rows={2} size="sm" value={datos.notas} maxLength={5000} onChange={(e) => setDatos((p) => ({ ...p, notas: e.target.value }))} />
          </div>

          <div className="col-12 d-flex align-items-center gap-2 flex-wrap">
            {ap.connection_id ? (
              <>
                <span className="small">
                  <i className="bi bi-link-45deg me-1" />
                  Vinculada al local <strong>{ap.local_codigo} - {ap.local_nombre}</strong>
                </span>
                <Button size="sm" variant="outline-primary" onClick={detectar} title="Marca los ítems que los datos del local ya cumplen">
                  <i className="bi bi-search me-1" />
                  Detectar avance
                </Button>
              </>
            ) : vinculando ? (
              <>
                <div style={{ minWidth: 280 }}>
                  <Select
                    autoFocus
                    options={locales || []}
                    isLoading={!locales}
                    value={localElegido}
                    onChange={setLocalElegido}
                    placeholder="Busque el local por código o nombre..."
                    noOptionsMessage={() => "Sin resultados"}
                  />
                </div>
                <Button size="sm" disabled={!localElegido} onClick={vincular}>Vincular</Button>
                <Button size="sm" variant="outline-secondary" onClick={() => setVinculando(false)}>Cancelar</Button>
              </>
            ) : (
              <>
                <span className="small text-muted">Local nuevo: aún no está vinculado a un local de la plataforma.</span>
                <Button size="sm" variant="outline-primary" onClick={abrirVinculo}>
                  <i className="bi bi-link-45deg me-1" />
                  Vincular a un local registrado
                </Button>
              </>
            )}

            <Button size="sm" className="ms-auto" disabled={!hayCambios || guardandoDatos} onClick={guardarDatos}>
              {guardandoDatos ? "Guardando..." : "Guardar cambios"}
            </Button>
          </div>
        </div>
      </div>

      {/* Ítems */}
      <div className="d-flex align-items-center mb-2">
        <h5 className="mb-0 me-auto">Ítems por cumplir</h5>
        <Button size="sm" onClick={() => setModalItem({ item: null })}>
          <i className="bi bi-plus-lg me-1" />
          Agregar ítem
        </Button>
      </div>

      {ap.items.length === 0 && <div className="text-muted text-center py-4">Esta apertura no tiene ítems.</div>}

      {grupos.map((grupo) => {
        const items = porGrupo.get(grupo);
        const hechos = items.filter((i) => i.completado).length;

        return (
          <div key={grupo} className="border rounded bg-white mb-3">
            <div className="d-flex align-items-center px-3 py-2 bg-light border-bottom">
              <span className="fw-semibold me-auto">{grupo}</span>
              <span className="small text-muted">{hechos} de {items.length}</span>
            </div>

            {items.map((item) => {
              const resp = responsableDe(item);

              return (
                <div key={item.id} className="d-flex gap-3 px-3 py-2 border-bottom align-items-center flex-wrap">
                  <Form.Check
                    type="checkbox"
                    checked={item.completado}
                    onChange={(e) => marcar(item, e.target.checked)}
                    aria-label={`Completado: ${item.titulo}`}
                  />

                  {/* Todo en una sola línea: ítem, responsable, fechas y estado; si no cabe, baja a la siguiente */}
                  <div
                    className="flex-grow-1 d-flex align-items-center gap-3 flex-wrap"
                    style={{ minWidth: 0, flexBasis: 320 }}
                  >
                    <div className="text-truncate" style={{ minWidth: 0, flex: "1 1 260px" }} title={item.descripcion || item.titulo}>
                      <span className={item.completado ? "text-decoration-line-through text-muted" : "fw-semibold"}>
                        {item.titulo}
                      </span>
                      {item.descripcion && <span className="small text-muted ms-2">{item.descripcion}</span>}
                    </div>

                    <div className="small d-flex gap-3 flex-wrap align-items-center text-nowrap">
                      {resp ? (
                        <span title={resp.email}>
                          <i className="bi bi-person me-1" />
                          {resp.nombre}
                          {!resp.email && <span className="text-danger ms-1">(sin correo)</span>}
                        </span>
                      ) : (
                        <span className="text-muted"><i className="bi bi-person-dash me-1" />Sin asignar</span>
                      )}

                      {item.fecha_limite && (
                        <span className={item.vencido ? "text-danger fw-semibold" : "text-muted"}>
                          <i className="bi bi-calendar-event me-1" />
                          {item.vencido ? "Vencido el " : "Vence el "}
                          {fechaCorta(item.fecha_limite)}
                        </span>
                      )}

                      {item.notificado_at && (
                        <span className="text-muted" title="Último correo de aviso enviado al responsable">
                          <i className="bi bi-envelope-check me-1" />
                          Avisado {fechaHora(item.notificado_at)}
                        </span>
                      )}

                      {item.completado && item.completado_at && (
                        <span className="text-success">
                          <i className="bi bi-check2 me-1" />
                          {item.completado_por_nombre ? `Completado por ${item.completado_por_nombre}` : "Completado"} el {fechaHora(item.completado_at)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="d-flex gap-1 flex-shrink-0">
                    {item.tiene_respaldo ? (
                      <Button size="sm" variant="outline-success" title={`Ver la imagen de respaldo (${item.respaldo_nombre})`} onClick={() => setRespaldoItem(item)}>
                        <i className="bi bi-image" />
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline-secondary" title="Adjuntar una imagen de respaldo (opcional)" onClick={() => elegirImagen(item)}>
                        <i className="bi bi-paperclip" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline-primary"
                      disabled={item.completado || !resp || !resp.email}
                      title={
                        item.completado
                          ? "Ítem completado: desmárquelo para volver a avisar"
                          : resp?.email
                            ? `Enviar correo de aviso a ${resp.email}`
                            : "El responsable necesita un correo"
                      }
                      onClick={() => notificar(item)}
                    >
                      <i className="bi bi-envelope" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      disabled={item.completado}
                      title={item.completado ? "Ítem completado: desmárquelo para editarlo" : "Editar"}
                      onClick={() => setModalItem({ item })}
                    >
                      <i className="bi bi-pencil" />
                    </Button>
                    <Button size="sm" variant="outline-danger" title="Eliminar" onClick={() => eliminarItem(item)}>
                      <i className="bi bi-trash" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}

      {esAdmin && (
        <div className="text-end mt-4">
          <Button size="sm" variant="outline-danger" onClick={eliminarApertura}>
            <i className="bi bi-trash me-1" />
            Eliminar apertura
          </Button>
        </div>
      )}

      <Modal show={Boolean(itemAEliminar)} onHide={() => setItemAEliminar(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fs-5">Eliminar ítem</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-2">«{itemAEliminar?.titulo}» está en la lista estándar, así que lo tienen todas las aperturas.</p>
          <p className="mb-0 small text-muted">
            «Todas las aperturas» lo quita de cada una (con su avance y responsable) y de las aperturas nuevas.
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setItemAEliminar(null)}>Cancelar</Button>
          <Button variant="outline-danger" onClick={() => confirmarEliminarItem(false)}>Solo esta apertura</Button>
          <Button variant="danger" onClick={() => confirmarEliminarItem(true)}>Todas las aperturas</Button>
        </Modal.Footer>
      </Modal>

      <input ref={inputImagenRef} type="file" accept="image/png,image/jpeg" hidden onChange={subirImagen} />

      <RespaldoItemModal
        token={token}
        api={api}
        item={respaldoItem}
        onClose={() => setRespaldoItem(null)}
        onCambio={async () => {
          await cargar();
          avisar("success", "Imagen de respaldo actualizada.");
        }}
      />

      <VisorPdf visor={visor} onClose={() => setVisor(null)} />

      <ItemAperturaModal
        show={Boolean(modalItem)}
        item={modalItem?.item || null}
        grupos={nombresGrupos}
        externos={externos}
        usuarios={usuarios}
        usuarioActualId={usuarioActual.id}
        onClose={() => setModalItem(null)}
        onGuardar={guardarItem}
      />
    </div>
  );
}
