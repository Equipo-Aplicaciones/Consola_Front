import { useEffect, useState } from "react";
import { Alert, Button, Form, Modal } from "react-bootstrap";

const VACIO = {
  titulo: "",
  descripcion: "",
  grupo: "",
  fecha_limite: "",
  tipo: "usuario", // usuario | externo | ninguno
  usuarioId: "",
  externoNombre: "",
  externoEmail: "",
  notificar: false
};

/**
 * Alta y edición de un ítem de apertura. El responsable puede ser un usuario del sistema o una
 * persona externa (solo con su correo); por defecto, quien lo crea.
 */
export default function ItemAperturaModal({ show, item, grupos, externos = [], usuarios, usuarioActualId, onClose, onGuardar }) {
  const [form, setForm] = useState(VACIO);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!show) return;

    setError("");
    setGuardando(false);

    if (!item) {
      setForm({ ...VACIO, usuarioId: usuarioActualId ? String(usuarioActualId) : "" });
      return;
    }

    setForm({
      titulo: item.titulo || "",
      descripcion: item.descripcion || "",
      grupo: item.grupo || "",
      fecha_limite: item.fecha_limite || "",
      tipo: item.asignado_a ? "usuario" : item.asignado_externo_email ? "externo" : "ninguno",
      usuarioId: item.asignado_a ? String(item.asignado_a) : "",
      externoNombre: item.asignado_externo_nombre || "",
      externoEmail: item.asignado_externo_email || "",
      notificar: false
    });
  }, [show, item, usuarioActualId]);

  const cambiar = (campo) => (e) => setForm((prev) => ({ ...prev, [campo]: e.target.value }));

  // Las personas externas ya usadas en otras aperturas se sugieren como los grupos: al elegir una
  // (por su correo o por su nombre) se completan los dos campos.
  const sinMayusculas = (texto) => String(texto || "").trim().toLowerCase();

  const elegirExterno = (campo) => (e) => {
    const valor = e.target.value;
    const conocida = externos.find((x) => sinMayusculas(campo === "externoEmail" ? x.email : x.nombre) === sinMayusculas(valor));

    setForm((prev) => ({
      ...prev,
      [campo]: valor,
      ...(conocida && campo === "externoEmail" && !prev.externoNombre.trim() ? { externoNombre: conocida.nombre || "" } : {}),
      ...(conocida && campo === "externoNombre" && !prev.externoEmail.trim() ? { externoEmail: conocida.email } : {})
    }));
  };

  const usuario = usuarios.find((u) => String(u.id) === String(form.usuarioId));

  // Correo al que llegaría el aviso con la elección actual
  const correoDestino =
    form.tipo === "usuario" ? usuario?.email || "" : form.tipo === "externo" ? form.externoEmail.trim() : "";

  const guardar = async (e) => {
    e.preventDefault();

    if (!form.titulo.trim()) {
      setError("Debe ingresar un título.");
      return;
    }

    if (form.tipo === "usuario" && !form.usuarioId) {
      setError("Seleccione el usuario responsable.");
      return;
    }

    if (form.tipo === "externo" && !form.externoEmail.trim()) {
      setError("Ingrese el correo de la persona externa.");
      return;
    }

    const cuerpo = {
      titulo: form.titulo.trim(),
      descripcion: form.descripcion.trim(),
      grupo: form.grupo.trim(),
      fecha_limite: form.fecha_limite || null,
      notificar: form.notificar && Boolean(correoDestino)
    };

    if (form.tipo === "usuario") {
      cuerpo.asignado_a = Number(form.usuarioId);
    } else if (form.tipo === "externo") {
      cuerpo.externo_nombre = form.externoNombre.trim();
      cuerpo.externo_email = form.externoEmail.trim();
    } else {
      cuerpo.asignado_a = null;
    }

    setGuardando(true);
    setError("");

    try {
      await onGuardar(cuerpo);
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  return (
    <Modal show={show} onHide={() => !guardando && onClose()} centered>
      <Form onSubmit={guardar}>
        <Modal.Header closeButton>
          <Modal.Title className="fs-5">{item ? "Editar ítem" : "Agregar ítem"}</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {error && <Alert variant="danger" className="py-2 small">{error}</Alert>}

          <Form.Group className="mb-3">
            <Form.Label>Título</Form.Label>
            <Form.Control value={form.titulo} maxLength={200} onChange={cambiar("titulo")} autoFocus />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Detalle (opcional)</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.descripcion} maxLength={5000} onChange={cambiar("descripcion")} />
          </Form.Group>

          {(!item || item.plantilla_id) && (
            <div className="small text-muted mb-3">
              <i className="bi bi-info-circle me-1" />
              {item
                ? "El título, el detalle y el grupo se cambian en todas las aperturas. El responsable y la fecha límite son solo de esta."
                : "El ítem se agrega a todas las aperturas en preparación y a las que se creen después. El responsable y la fecha límite son solo de esta apertura."}
            </div>
          )}

          <div className="row g-3 mb-3">
            <div className="col-6">
              <Form.Label>Grupo (opcional)</Form.Label>
              <Form.Control list="grupos-apertura" value={form.grupo} maxLength={60} onChange={cambiar("grupo")} />
              <datalist id="grupos-apertura">
                {grupos.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>

            <div className="col-6">
              <Form.Label>Fecha límite (opcional)</Form.Label>
              <Form.Control type="date" value={form.fecha_limite} onChange={cambiar("fecha_limite")} />
            </div>
          </div>

          <Form.Label className="mb-1">Responsable</Form.Label>
          <div className="d-flex gap-3 mb-2 flex-wrap">
            {[
              ["usuario", "Usuario del sistema"],
              ["externo", "Persona externa"],
              ["ninguno", "Sin asignar"]
            ].map(([valor, etiqueta]) => (
              <Form.Check
                inline
                type="radio"
                key={valor}
                id={`resp-${valor}`}
                name="tipo-responsable"
                label={etiqueta}
                checked={form.tipo === valor}
                onChange={() => setForm((prev) => ({ ...prev, tipo: valor }))}
              />
            ))}
          </div>

          {form.tipo === "usuario" && (
            <Form.Select value={form.usuarioId} onChange={cambiar("usuarioId")} className="mb-2">
              <option value="">Seleccione un usuario</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} {u.email ? `(${u.email})` : "(sin correo)"}
                </option>
              ))}
            </Form.Select>
          )}

          {form.tipo === "externo" && (
            <div className="row g-2 mb-2">
              <div className="col-12 col-md-5">
                <Form.Control list="externos-nombres" placeholder="Nombre (opcional)" value={form.externoNombre} maxLength={120} onChange={elegirExterno("externoNombre")} />
                <datalist id="externos-nombres">
                  {externos.filter((x) => x.nombre).map((x) => (
                    <option key={x.email} value={x.nombre}>{x.email}</option>
                  ))}
                </datalist>
              </div>
              <div className="col-12 col-md-7">
                <Form.Control type="email" list="externos-correos" placeholder="Correo de la persona" value={form.externoEmail} maxLength={200} onChange={elegirExterno("externoEmail")} />
                <datalist id="externos-correos">
                  {externos.map((x) => (
                    <option key={x.email} value={x.email}>{x.nombre || ""}</option>
                  ))}
                </datalist>
              </div>
              <div className="col-12 small text-muted">
                No necesita tener usuario en la plataforma: recibirá los avisos por correo y responderá a aplicaciones.
                {externos.length > 0 && " Las personas externas que ya usó en otras aperturas aparecen al escribir su nombre o su correo."}
              </div>
            </div>
          )}

          <Form.Check
            type="checkbox"
            id="notificar-item"
            className="mt-2"
            disabled={!correoDestino}
            checked={form.notificar && Boolean(correoDestino)}
            onChange={(e) => setForm((prev) => ({ ...prev, notificar: e.target.checked }))}
            label={
              correoDestino
                ? `Enviar correo de aviso a ${correoDestino} al guardar`
                : "Enviar correo de aviso al guardar (el responsable necesita un correo)"
            }
          />
        </Modal.Body>

        <Modal.Footer>
          <Button variant="danger" onClick={onClose} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? "Guardando..." : "Guardar"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
