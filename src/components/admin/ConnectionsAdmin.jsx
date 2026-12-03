import React, { useEffect, useState } from "react";
import { Collapse, Dropdown } from "react-bootstrap";
import { API_BASE_URL } from "../../config";
import MobileActions from "../utils/MobileActions";
import ConnectionDetalleModal from "./ConnectionDetalleModal";
import CaracteristicasModal from "./CaracteristicasModal";
import IncidenciasLocalModal from "../incidencias/IncidenciasLocalModal";
import { LocalIncidenciaIcono } from "../incidencias/comunes";
import Select from "react-select";
import * as XLSX from "xlsx";
import { logout } from "../utils/logout";

function ConnectionsAdmin({ token }) {
  // Solo el Admin puede cerrar locales (el servidor también lo exige)
  const esAdmin = JSON.parse(localStorage.getItem("authUser") || "{}").role === "Admin";

  const emptyForm = {
    id: null,
    name: "",
    host: "",
    codLocal: "",
    kiosko: false,
    ck: "",
    kds: false,
    c_kds: "",
    llamador: false,
    c_llamador: "",
    activo: true,
    rut: "",
    razon_social: "",
    empresa_id: null,
    formato: ""
  };

  const [data, setData] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [showDetalle, setShowDetalle] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [showCaracteristicas, setShowCaracteristicas] = useState(false);
  const [connectionCaracteristicas, setConnectionCaracteristicas] = useState(null);
  const [connectionIncidencias, setConnectionIncidencias] = useState(null);
  const [empresas, setEmpresas] = useState([]);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [showSearchMobile, setShowSearchMobile] = useState(false);
  const [showForm, setShowForm] = useState(false);
    
  
  // 🔥 OPCIONES EMPRESA
  const empresasOptions = [
    { rut: "89505200-0", razon_social: "Comercial Tarragona S.A" },
    { rut: "77686950-3", razon_social: "Administradora Arbal Ltda." },
    { rut: "81256700-4", razon_social: "Avicola Montserrat Ltda." },
    { rut: "84128600-6", razon_social: "Distribuidora Montserrat" },
    { rut: "83037300-4", razon_social: "Comercial Juan Batlle" },
  ];

  const [filtros, setFiltros] = useState({
    texto: "",
    empresa: "",
    razonSocial: "",
    kiosko: "",
    kds: "",
    llamador: "",
    activo: "",
    caracteristicas: ""
  });

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };

  const cargar = async () => {
    setLoading(true);

    try {
      const res = await fetch(
        `${API_BASE_URL}/connections/paneladmin?search=${search}`,
        { headers }
      );

      // Sesión expirada
      if (res.status === 401) {
          setSessionExpired(true);
          alert("Su sesión ha expirado. Debe volver a iniciar sesión.");
          logout();
          return;
      }

      const json = await res.json();
      
      setData(json);
    } catch (err) {
      console.error(err);
    }

    setLoading(false);
  };

  // 🔹 Cargar Empresa
  async function cargarEmpresas() {
    try {
      const res = await fetch(`${API_BASE_URL}/empresas`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      // Sesión expirada
      if (res.status === 401) {

        alert("Su sesión ha expirado. Debe volver a iniciar sesión.");

        localStorage.clear();

        window.location.href = "/login";

        return;
      }

      const data = await res.json();
      setEmpresas(Array.isArray(data) ? data : []);

    } catch {
      setEmpresas([]);
    }
  }

  useEffect(() => {
    cargarEmpresas();
    cargar();
  }, []);

  const guardar = async () => {
    if (!form.empresa_id ) {
      alert("Debe seleccionar una empresa.");
      return;
    }
    try {
      const method = form.id ? "PUT" : "POST";
      const url = form.id
        ? `${API_BASE_URL}/connections/${form.id}`
        : `${API_BASE_URL}/connections`;

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(form)
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Error al guardar el local.");
      }

      alert(
        form.id
          ? "✅ Local actualizado correctamente."
          : "✅ Local creado correctamente."
      );

      setForm(emptyForm);
      setShowForm(false);
      cargar();
    } catch (err) {
      console.error(err);
      alert(`❌ ${err.message}`);
    }
  };

  const editar = (row) => {
    setForm(row);
    setShowForm(true);
  };

  // Cerrar un local: cerró definitivamente. Deja de aparecer en todos los listados de la plataforma
  // y conserva su historial.
  const cerrarLocal = async (row) => {
    const mensaje =
      `¿Marcar el local "${row.name}" (cód. ${row.codLocal}) como CERRADO?\n\n` +
      "Dejará de aparecer en este listado y en todos los demás de la plataforma. " +
      "Esta acción no se puede deshacer desde la plataforma.";

    if (!window.confirm(mensaje)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/connections/${row.id}/cerrar`, {
        method: "PATCH",
        headers
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        window.alert(data.error || "No se pudo cerrar el local.");
        return;
      }
    } catch {
      window.alert("No se pudo cerrar el local.");
      return;
    }

    cargar();
  };

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const toggleActivo = async (id, value) => {
      if (!window.confirm("¿Seguro de cambiar el estado del local?")) return;
  
      await fetch(`${API_BASE_URL}/connections/estado/${id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ activo: value }),
      });
  
      cargar();
    };

  // Acciones secundarias de cada local: menú "…" en escritorio y parte del menú de móvil
  const accionesMas = (row) => [
    {
      label: "Incidencias",
      icon: "bi bi-exclamation-triangle text-warning",
      onClick: () => setConnectionIncidencias(row),
    },
    {
      label: row.activo ? "Desactivar" : "Activar",
      icon: row.activo ? "bi bi-toggle-on text-success" : "bi bi-toggle-off text-secondary",
      onClick: () => toggleActivo(row.id, !row.activo),
    },
    ...(esAdmin
      ? [
          {
            label: "Cerrar local",
            icon: "bi bi-door-closed text-danger",
            onClick: () => cerrarLocal(row),
          },
        ]
      : []),
  ];

    const dataFiltrada = data.filter(item => {
      const cumpleTexto =
        !filtros.texto ||

        item.name?.toLowerCase().includes(
          filtros.texto.toLowerCase()
        ) ||

        item.codLocal?.toString().includes(
          filtros.texto
        );

      const cumpleEmpresa =
        filtros.empresa === "" ||
        Number(item.empresa_id) === Number(filtros.empresa);

      const cumpleRazonSocial =
        !filtros.razonSocial ||

        item.razon_social === filtros.razonSocial;

      const cumpleKiosko =
        filtros.kiosko === "" ||

        item.kiosko ===
          (filtros.kiosko === "true");

      const cumpleKds =
        filtros.kds === "" ||

        item.kds ===
          (filtros.kds === "true");

      const cumpleActivo =
        filtros.activo === "" ||

        item.activo ===
          (filtros.activo === "true");

      const cumpleCaracteristicas =
        !filtros.caracteristicas ||
        Object.entries(item.caracteristicas || {}).some(
          ([categoria, campos]) =>
            categoria
              .toLowerCase()
              .includes(filtros.caracteristicas.toLowerCase()) ||

            Object.entries(campos || {}).some(
              ([clave, valor]) =>
                clave
                  .toLowerCase()
                  .includes(filtros.caracteristicas.toLowerCase()) ||

                String(valor)
                  .toLowerCase()
                  .includes(filtros.caracteristicas.toLowerCase())
            )
        );

      return (
        cumpleTexto &&
        cumpleEmpresa &&
        cumpleRazonSocial &&
        cumpleKiosko &&
        cumpleKds &&
        cumpleActivo &&
        cumpleCaracteristicas
      );
    });

    // Hay algún filtro aplicado (el total muestra "N de M" en vez de solo el total)
    const hayFiltro = Object.values(filtros).some(valor => valor !== "");

    const exportarExcel = (extenso = false) => {
      const rows = dataFiltrada.map(local => ({
        "Código Local": local.codLocal,
        "Nombre Local": local.name,
        "RUT": local.rut,
        "Razón Social": local.razon_social,
        "Host": local.host,
        "Formato": local.formato || "",
        "Activo": local.activo ? "Sí" : "No",
        "Kiosko": local.kiosko ? "Sí" : "No",
        "Cant. Kiosko": local.ck || 0,
        "KDS": local.kds ? "Sí" : "No",
        "Cant. KDS": local.c_kds || 0,
        "Llamador": local.llamador ? "Sí" : "No",
        "Cant. Llamador": local.c_llamador || 0,
        "Zonal": local.zonal_nombre || ""
      }));

      const workbook = XLSX.utils.book_new();

      const worksheet =
        XLSX.utils.json_to_sheet(rows);

      XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Locales"
      );

      if (extenso) {
        const filasCaracteristicas = [];

        dataFiltrada.forEach(local => {
          const categorias = Object.entries(local.caracteristicas || {});

          categorias.forEach(([categoria, valores]) => {
            Object.entries(valores || {}).forEach(([clave, valor]) => {
              filasCaracteristicas.push({
                "Código Local": local.codLocal,
                "Nombre Local": local.name,
                "Categoría": categoria,
                "Clave": clave,
                "Valor": valor
              });
            });
          });
        });

        const hojaCaracteristicas = XLSX.utils.json_to_sheet(
          filasCaracteristicas.length
            ? filasCaracteristicas
            : [{ "Sin datos": "No hay características registradas" }]
        );

        XLSX.utils.book_append_sheet(
          workbook,
          hojaCaracteristicas,
          "Características"
        );
      }

      const fecha = new Date()
        .toISOString()
        .split("T")[0];

      XLSX.writeFile(
        workbook,
        `Locales${extenso ? "_extenso" : ""}_${fecha}.xlsx`
      );
    };

  if (sessionExpired) {
    return null;
  }

  return (
    <div className="card shadow-sm">
      <div className="card-header d-flex align-items-center gap-2 position-relative">
        {showSearchMobile && (
          <div
            className="d-md-none position-absolute top-0 start-0 h-100 bg-white d-flex align-items-center"
            style={{ right: 0, paddingLeft: 12, paddingRight: 60, zIndex: 2 }}
          >
            <input
              className="form-control"
              autoFocus
              placeholder="Buscar local..."
              value={filtros.texto}
              onChange={(e) =>
                setFiltros(prev => ({
                  ...prev,
                  texto: e.target.value
                }))
              }
            />
          </div>
        )}

        <h5 className="mb-0 text-nowrap">Administrar Locales</h5>

        <div className="d-flex align-items-center gap-2 ms-auto d-md-none" style={{ position: "relative", zIndex: 3 }}>
          <button
            type="button"
            className={`btn ${showSearchMobile ? "btn-secondary" : "btn-outline-secondary"}`}
            title="Buscar"
            onClick={() => setShowSearchMobile(v => !v)}
          >
            <i className="bi bi-search"></i>
          </button>

          {!showSearchMobile && (
            <button
              type="button"
              className="btn btn-success"
              title="Agregar local"
              onClick={() => {
                setForm(emptyForm);
                setShowForm(true);
              }}
            >
              <i className="bi bi-plus-lg"></i>
            </button>
          )}
        </div>

        <div className="d-none d-md-flex align-items-center gap-2 ms-md-auto flex-wrap">
          <button
            type="button"
            className="btn btn-success d-none d-md-inline-flex align-items-center gap-2 text-nowrap"
            title={showForm ? "Ocultar formulario" : "Mostrar formulario para crear o editar locales"}
            aria-expanded={showForm}
            onClick={() => setShowForm(v => !v)}
          >
            <i className={`bi ${form.id ? "bi-pencil" : "bi-plus-lg"}`}></i>
            {form.id ? "Editando" : "Nuevo"}
            <i
              className="bi bi-chevron-down"
              style={{
                fontSize: "0.75rem",
                transition: "transform 0.2s ease",
                transform: showForm ? "rotate(180deg)" : "none"
              }}
            ></i>
          </button>

          <input
            className="form-control"
            style={{ width: 150 }}
            placeholder="Buscar local..."
            value={filtros.texto}
            onChange={(e) =>
              setFiltros(prev => ({
                ...prev,
                texto: e.target.value
              }))
            }
          />

          <div className="d-flex align-items-center gap-2">
            <select className="form-select" style={{ width: 120 }} value={filtros.empresa}
              onChange={(e) =>
                setFiltros(prev => ({
                  ...prev,
                  empresa: e.target.value
                }))
              } >
              <option value="">Empresa</option>
              {empresas.map(emp => (
                <option key={emp.id} value={emp.id} >
                  {emp.nombre}
                </option>
              ))}
            </select>

            <select className="form-select" style={{ width: 120 }} value={filtros.razonSocial}
              onChange={(e) =>
                setFiltros(prev => ({
                  ...prev,
                  razonSocial: e.target.value
                }))
              } >
              <option value="">Rut</option>

              {[...new Set(data.map(x => x.razon_social))]
                .filter(Boolean)
                .sort()
                .map(rs => (
                  <option key={rs} value={rs}>
                    {rs}
                  </option>
                ))}
            </select>

            <select className="form-select" style={{ width: 100 }} value={filtros.kiosko}
              onChange={(e) =>
                setFiltros(prev => ({
                  ...prev,
                  kiosko: e.target.value
                }))
              } >
              <option value="">Kiosko</option>
              <option value="true">Sí</option>
              <option value="false">No</option>
            </select>

            <select className="form-select" style={{ width: 100 }} value={filtros.kds}
              onChange={(e) =>
                setFiltros(prev => ({
                  ...prev,
                  kds: e.target.value
                }))
              } >
              <option value="">KDS</option>
              <option value="true">Sí</option>
              <option value="false">No</option>
            </select>

            <input
              className="form-control"
              style={{ width: 160 }}
              placeholder="Características..."
              value={filtros.caracteristicas}
              onChange={(e) =>
                setFiltros(prev => ({
                  ...prev,
                  caracteristicas: e.target.value
                }))
              }
            />

            <button className="btn btn-outline-secondary" onClick={() =>
                setFiltros({
                  texto: "",
                  empresa: "",
                  razonSocial: "",
                  kiosko: "",
                  kds: "",
                  llamador: "",
                  activo: "",
                  caracteristicas: ""
                })
              } > <i className="bi bi-arrow-clockwise"></i> </button>
          </div>

        </div>
      </div>

      <Collapse in={showForm}>
      <div>
      <div className="card-body border-bottom">
        <div className="row g-2">

          <div className="col-6 col-md-2">
            <input className="form-control" name="name" placeholder="Nombre"
              value={form.name} onChange={onChange} />
          </div>

          <div className="col-6 col-md-2">
            <input className="form-control" name="host" placeholder="Host"
              value={form.host} onChange={onChange} />
          </div>

          <div className="col-6 col-md-2">
            <input className="form-control" name="codLocal" placeholder="CodLocal"
              value={form.codLocal} onChange={onChange} />
          </div>

          <div className="col-6 col-md-2">
            <select className="form-select" name="formato" value={form.formato || ""} onChange={onChange}>
              <option value="">Formato</option>
              <option value="CALLE">Calle</option>
              <option value="MALL">Mall</option>
              <option value="SUPER">Super</option>
              <option value="TERMINAL">Terminal</option>
            </select>
          </div>

          <div className="col-12 col-md-4">
            <Select
              placeholder="Seleccione Rut"
              isClearable
              value={
                form.rut
                  ? {
                      value: `${form.rut}|${form.razon_social}`,
                      label: `${form.rut} - ${form.razon_social}`
                    }
                  : null
              }
              options={empresasOptions.map(empresa => ({
                value: `${empresa.rut}|${empresa.razon_social}`,
                label: `${empresa.rut} - ${empresa.razon_social}`
              }))}
              menuPortalTarget={document.body}
              menuPosition="fixed"
              styles={{
                menuPortal: base => ({
                  ...base,
                  zIndex: 9999
                }),
                menu: base => ({
                  ...base,
                  width: "max-content",
                  minWidth: "100%",
                  maxWidth: "calc(100vw - 32px)"
                })
              }}
              onChange={(opt) => {
                if (!opt) {
                  setForm(prev => ({
                    ...prev,
                    rut: "",
                    razon_social: ""
                  }));
                  return;
                }

                const [rut, razon_social] = opt.value.split("|");
                setForm(prev => ({
                  ...prev,
                  rut,
                  razon_social
                }));
              }}
            />
          </div>

          <div className="col-12">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <div style={{ flex: "0 0 200px", maxWidth: "100%" }}>
                <Select placeholder="Empresa" isClearable
                  value={ empresas .map(emp => ({ value: emp.id, label: emp.nombre }))
                          .find(opt => opt.value === form.empresa_id) || null }
                  options={empresas.map(emp => ({ value: emp.id, label: emp.nombre }))}
                  menuPortalTarget={document.body}
                  menuPosition="fixed"
                  styles={{
                      menuPortal: base => ({
                          ...base,
                          zIndex: 9999
                      })
                  }}
                  onChange={(opt) => {
                      setForm(prev => ({
                          ...prev,
                          empresa_id: opt ? opt.value : null
                      }));
                  }} />
              </div>

              <div className="d-flex align-items-center gap-2 flex-shrink-0">
                <label className="d-flex align-items-center gap-1 text-nowrap mb-0">
                  <input type="checkbox" name="kiosko" checked={form.kiosko} onChange={onChange} /> Kiosko
                </label>
                <input className="form-control" style={{ width: 80 }} name="ck" placeholder="Cant."
                  title="Cantidad de kioskos" value={form.ck} onChange={onChange} disabled={!form.kiosko} />
              </div>

              <div className="d-flex align-items-center gap-2 flex-shrink-0">
                <label className="d-flex align-items-center gap-1 text-nowrap mb-0">
                  <input type="checkbox" name="kds" checked={form.kds} onChange={onChange} /> KDS
                </label>
                <input className="form-control" style={{ width: 80 }} name="c_kds" placeholder="Cant." title="Cantidad de KDS"
                  value={form.c_kds} onChange={onChange} disabled={!form.kds} />
              </div>

              <div className="d-flex align-items-center gap-2 flex-shrink-0">
                <label className="d-flex align-items-center gap-1 text-nowrap mb-0">
                  <input type="checkbox" name="llamador" checked={form.llamador} onChange={onChange} /> Llamador
                </label>
                <input className="form-control" style={{ width: 80 }} name="c_llamador" title="IP del Llamador, solo ultimo octeto" placeholder="IP."
                  value={form.c_llamador} onChange={onChange} disabled={!form.llamador} />
              </div>

              <div className="d-flex gap-2 ms-auto flex-shrink-0">
                <button className="btn btn-success" onClick={guardar}>
                  {form.id ? "Actualizar" : "Crear"}
                </button>

                <button className="btn btn-secondary"
                  onClick={() => {
                    setForm(emptyForm);
                    setShowForm(false);
                  }}>
                  Limpiar
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>
      </div>
      </Collapse>

      <div className="table-responsive" style={{ maxHeight: 400, overflowY: "auto" }}>
        <table className="table table-sm table-hover mb-0">
          <thead className="table-light sticky-top align-middle">
            <tr>
              <th>
                Local
                {!loading && (
                  <span
                    className={`badge ms-2 fw-normal ${hayFiltro ? "text-bg-primary" : "text-bg-secondary"}`}
                    title={hayFiltro ? `Locales que cumplen el filtro, de un total de ${data.length}` : "Total de locales"}
                    aria-live="polite"
                  >
                    {hayFiltro ? `${dataFiltrada.length} de ${data.length}` : data.length}
                  </span>
                )}
              </th>
              <th>Cod</th>
              <th>Host</th>
              <th>Formato</th>
              <th>Kiosko</th>
              <th>KDS</th>
              <th>Llamador IP</th>
              <th className="text-center">Acciones
                <Dropdown className="d-inline-block mx-2">
                  <Dropdown.Toggle variant="outline-secondary" size="sm" id="dropdown-exportar-locales">
                    <i className="bi bi-file-earmark-excel me-1"></i>
                    Exportar
                  </Dropdown.Toggle>
                  <Dropdown.Menu>
                    <Dropdown.Item onClick={() => exportarExcel(false)}>
                      Básico
                    </Dropdown.Item>
                    <Dropdown.Item onClick={() => exportarExcel(true)}>
                      Extenso (con características)
                    </Dropdown.Item>
                  </Dropdown.Menu>
                </Dropdown>
              </th>
            </tr>
          </thead>

          <tbody>
            {loading && (
              <tr><td colSpan="8">Cargando...</td></tr>
            )}

            {!loading && dataFiltrada.map((row) => (
              <tr key={row.id}>
                <td>
                  {row.name}
                  <LocalIncidenciaIcono
                    estado={row.incidencia_estado}
                    pendientes={row.incidencias_pendientes}
                    onClick={() => setConnectionIncidencias(row)}
                  />
                </td>
                <td>{row.codLocal}</td>
                <td>{row.host}</td>
                <td>{row.formato || "-"}</td>
                <td>{row.kiosko ? `✔ (${row.ck || 0})` : "-"}</td>
                <td>{row.kds ? `✔ (${row.c_kds || 0})` : "-"}</td>
                <td>{row.llamador ? `✔ (${row.c_llamador || 0})` : "-"}</td>
                <td className="text-center">
                    <div className="d-flex justify-content-center align-items-center">
                        <div className="d-none d-md-flex gap-2">

                            <button className="btn btn-sm btn-outline-primary" title="Ver Detalle" onClick={() => {
                                setSelectedId(row.id);
                                setShowDetalle(true);
                                }}
                              > 👁️
                              </button>

                            <button title="Editar local" className="btn btn-sm btn-primary" onClick={() => editar(row)} >
                                ✏️
                            </button>
                            <button title="Características (RAM, disco, etc.)" className="btn btn-sm btn-outline-dark" onClick={() => {
                                setConnectionCaracteristicas(row);
                                setShowCaracteristicas(true);
                                }}>
                                🖥️
                            </button>
                            <MobileActions
                                className=""
                                icon="bi-three-dots"
                                title="Más funciones"
                                actions={accionesMas(row)}
                            />
                        </div>
                        <MobileActions
                            actions={[
                                {
                                label: "Ver Detalle",
                                icon: "bi bi-eye",
                                onClick: () => {
                                  setSelectedId(row.id);
                                  setShowDetalle(true);
                                },
                                },
                                {
                                label: "Editar",
                                icon: "bi bi-pencil",
                                onClick: () => editar(row),
                                },
                                {
                                label: "Características",
                                icon: "bi bi-pc-display",
                                onClick: () => {
                                  setConnectionCaracteristicas(row);
                                  setShowCaracteristicas(true);
                                },
                                },
                                ...accionesMas(row),
                            ]}
                        />
                    </div>
                </td>
              </tr>
            ))}
          </tbody>

        </table>
      </div>

      {showDetalle && (
        <ConnectionDetalleModal
          show={showDetalle}
          onHide={() => setShowDetalle(false)}
          connectionId={selectedId}
          token={token}
        />
      )}

      <CaracteristicasModal
        show={showCaracteristicas}
        onClose={() => setShowCaracteristicas(false)}
        refresh={cargar}
        connection={connectionCaracteristicas}
        token={token}
      />

      <IncidenciasLocalModal
        show={Boolean(connectionIncidencias)}
        onClose={() => setConnectionIncidencias(null)}
        connection={connectionIncidencias}
        onCambio={cargar}
        token={token}
      />

    </div>

  );

  
}

export default ConnectionsAdmin;