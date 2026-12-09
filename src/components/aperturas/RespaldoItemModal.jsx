import { useEffect, useRef, useState } from "react";
import { Alert, Button, Modal, Spinner } from "react-bootstrap";
import { descargarBlob, subirArchivo, validarImagen } from "./comunes";

/**
 * Imagen de respaldo de un ítem cumplido: se ve en grande y se puede reemplazar, descargar o quitar.
 * `api` es el cliente JSON de las aperturas (crearApi), usado para quitarla.
 */
export default function RespaldoItemModal({ token, item, api, onClose, onCambio }) {
  const [url, setUrl] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const ruta = item ? `/aperturas/items/${item.id}/respaldo` : null;

  useEffect(() => {
    if (!item) return undefined;

    let activo = true;
    let objeto = null;

    setUrl(null);
    setError("");
    setCargando(true);

    descargarBlob(token, ruta)
      .then((blob) => {
        if (!activo || !blob) return;
        objeto = URL.createObjectURL(blob);
        setUrl(objeto);
      })
      .catch((err) => activo && setError(err.message))
      .finally(() => activo && setCargando(false));

    return () => {
      activo = false;
      if (objeto) URL.revokeObjectURL(objeto);
    };
  }, [item, token, ruta]);

  const reemplazar = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";

    if (!archivo) return;

    const motivo = validarImagen(archivo);

    if (motivo) {
      setError(motivo);
      return;
    }

    setTrabajando(true);
    setError("");

    try {
      await subirArchivo(token, ruta, archivo);
      await onCambio();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setTrabajando(false);
    }
  };

  const quitar = async () => {
    if (!window.confirm("¿Quitar la imagen de respaldo de este ítem?")) return;

    setTrabajando(true);
    setError("");

    try {
      await api(ruta, { method: "DELETE" });
      await onCambio();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setTrabajando(false);
    }
  };

  return (
    <Modal show={Boolean(item)} onHide={() => !trabajando && onClose()} size="lg" centered scrollable>
      <Modal.Header closeButton className="py-2">
        <Modal.Title className="fs-6 text-truncate">Respaldo: {item?.titulo}</Modal.Title>
      </Modal.Header>

      <Modal.Body className="text-center">
        {error && <Alert variant="danger" className="py-2 small text-start">{error}</Alert>}

        {cargando && <Spinner animation="border" />}

        {url && <img src={url} alt={`Respaldo de ${item?.titulo}`} style={{ maxWidth: "100%", maxHeight: "65vh" }} />}

        {item?.respaldo_nombre && <div className="small text-muted mt-2">{item.respaldo_nombre}</div>}
      </Modal.Body>

      <Modal.Footer className="py-2">
        <input ref={inputRef} type="file" accept="image/png,image/jpeg" hidden onChange={reemplazar} />

        <Button size="sm" variant="outline-danger" className="me-auto" disabled={trabajando} onClick={quitar}>
          <i className="bi bi-trash me-1" />
          Quitar imagen
        </Button>

        {url && (
          <a className="btn btn-sm btn-outline-secondary" href={url} download={item?.respaldo_nombre || "respaldo"}>
            <i className="bi bi-download me-1" />
            Descargar
          </a>
        )}

        <Button size="sm" variant="outline-primary" disabled={trabajando} onClick={() => inputRef.current?.click()}>
          <i className="bi bi-arrow-repeat me-1" />
          Reemplazar
        </Button>

        <Button size="sm" variant="secondary" onClick={onClose} disabled={trabajando}>
          Cerrar
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
