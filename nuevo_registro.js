// ============================================================================
// nuevo_registro.js - Formulario de Nuevo Registro (Exclusivo rol admin)
// ============================================================================

let fechaHoraActualMadrid = "";
let anioActualMadrid = "";
let modoSeleccionado = "1Value";
window.esSureFB = false;

function obtenerPerfilNuevoRegistro() {
  if (window.appState?.perfil) return window.appState.perfil;
  try {
    const raw = localStorage.getItem("zzasesor_sesion_activa");
    if (raw) {
      const p = JSON.parse(raw);
      if (p?.id) return p;
    }
  } catch (_) {}
  return null;
}

function esAdminNuevoRegistro() {
  const perfil = obtenerPerfilNuevoRegistro();
  return Boolean(window.appState?.esAdmin || perfil?.rol === "admin");
}

function sincronizarVisibilidadBotonNuevoRegistro() {
  const btnAdmin = document.getElementById("btnNuevoRegistroAdmin");
  const modal = document.getElementById("modalNuevoRegistro");
  const permitido = esAdminNuevoRegistro();

  if (btnAdmin) {
    btnAdmin.style.display = permitido ? "inline-flex" : "none";
    btnAdmin.disabled = !permitido;
    if (permitido && !btnAdmin.dataset.boundNuevoRegistro) {
      btnAdmin.dataset.boundNuevoRegistro = "1";
      btnAdmin.addEventListener("click", (e) => {
        e.preventDefault();
        window.abrirModalNuevoRegistro();
      });
    }
  }

  if (!permitido && modal) {
    modal.style.display = "none";
  }

  return permitido;
}

window.abrirModalNuevoRegistro = function () {
  if (!sincronizarVisibilidadBotonNuevoRegistro()) {
    alert("Acceso restringido: este módulo solo está disponible para administradores.");
    return;
  }

  const modal = document.getElementById("modalNuevoRegistro");
  if (!modal) return;

  modal.style.display = "block";

  const ahora = new Date();
  fechaHoraActualMadrid = ahora.toLocaleString("sv-SE", { timeZone: "Europe/Madrid" }).replace(" ", "T");
  anioActualMadrid = ahora.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid", year: "numeric" });

  const labelFecha = document.getElementById("labelFechaHoy");
  if (labelFecha) {
    labelFecha.innerHTML = `📅 <span id="textoFechaActual">${fechaHoraActualMadrid.replace("T", " ")}</span>`;
  }

  cargarCasasApuestas();
  resetearBloqueosFormulario();

  const tasaInput = document.getElementById("tasaUSDT");
  if (tasaInput) {
    const ultimaTasa = localStorage.getItem("ultimaTasaUSDT");
    if (ultimaTasa) tasaInput.value = ultimaTasa;
  }

  const cantidadInput = document.getElementById("STAKE");
  if (cantidadInput) {
    const ultimacantidad = localStorage.getItem("ultimacantidad");
    if (ultimacantidad) cantidadInput.value = ultimacantidad;
  }

  actualizarTooltipsUSDT();
};

window.cerrarModalNuevoRegistro = function () {
  const modal = document.getElementById("modalNuevoRegistro");
  if (modal) modal.style.display = "none";
};

async function cargarCasasApuestas() {
  try {
    if (!esAdminNuevoRegistro()) return;

    const { data, error } = await db
      .from("zzasesor_casas_apuestas")
      .select("id, nombre, activa")
      .order("nombre", { ascending: true });

    if (error) throw error;

    ["casa1", "casa2", "sureCasaA", "sureCasaB"].forEach((idCampo) => {
      const selectCasa = document.getElementById(idCampo);
      if (selectCasa && data) {
        selectCasa.innerHTML = '<option value="">Selecciona casa...</option>';
        data.forEach((casa) => {
          const option = document.createElement("option");
          option.value = casa.id;
          option.textContent = casa.nombre;
          selectCasa.appendChild(option);
        });
      }
    });
  } catch (error) {
    console.error("Error al cargar las casas de apuestas:", error);
  }
}

function resetearBloqueosFormulario() {
  const modal = document.getElementById("modalNuevoRegistro");
  if (!modal) return;

  const elementos = modal.querySelectorAll("input, select");
  elementos.forEach((el) => {
    if (el.id !== "STAKE" && el.id !== "tasaUSDT" && el.type !== "checkbox") {
      if (el.tagName.toLowerCase() === "select") {
        el.selectedIndex = 0;
      } else {
        el.value = "";
      }
    }

    if (el.id !== "STAKE" && el.id !== "tasaUSDT") {
      el.disabled = true;
      if (["KA", "BVA", "KB", "BVB", "Q_combo", "EV_combo", "K_combo", "Beneficio_combo", "sureErrorA", "sureErrorB", "sureCantA", "sureBeneficioA", "sureCantB", "sureBeneficioB", "sureQCombA", "sureRoiA", "sureQCombB", "sureRoiB"].includes(el.id)) {
        el.style.backgroundColor = "#fef9c3";
      } else {
        el.style.backgroundColor = "#e2e8f0";
      }
    } else {
      el.disabled = false;
      el.style.backgroundColor = "#ffffff";
    }
    el.style.color = "#0f172a";
  });

  const stakeInput = document.getElementById("STAKE");
  if (stakeInput) {
    stakeInput.disabled = false;
    if (!stakeInput.value) stakeInput.value = "50";
    stakeInput.style.backgroundColor = "#ffffff";
  }

  document.querySelectorAll(".btn-calc").forEach((btn) => {
    btn.disabled = true;
    btn.style.backgroundColor = "#94a3b8";
    btn.style.color = "#cbd5e1";
    btn.style.cursor = "not-allowed";
  });

  const btnRegistrar = document.getElementById("btnRegistrarDatos");
  if (btnRegistrar) {
    btnRegistrar.disabled = true;
    btnRegistrar.style.backgroundColor = "#94a3b8";
    btnRegistrar.style.cursor = "not-allowed";
    btnRegistrar.style.opacity = "0.6";
  }

  document.querySelectorAll(".btn-barra1").forEach((btn) => {
    btn.style.borderColor = "transparent";
    btn.style.opacity = "0.8";
  });

  ["btnAbrirAutorelleno", "btnAbrirAutorellenoB", "btnAbrirAutorellenoSure"].forEach((idBtn) => {
    const btn = document.getElementById(idBtn);
    if (btn) {
      btn.disabled = true;
      btn.style.opacity = "0.5";
      btn.style.cursor = "not-allowed";
    }
  });

  if (typeof cerrarModalAutorelleno === "function") cerrarModalAutorelleno();
  if (typeof cerrarModalAutorellenoB === "function") cerrarModalAutorellenoB();
  if (typeof cerrarModalAutorellenoSure === "function") cerrarModalAutorellenoSure();
}

window.limpiarFormulario = function () {
  const modal = document.getElementById("modalNuevoRegistro");
  if (modal) {
    modal.querySelectorAll("input").forEach((input) => {
      if (input.id !== "STAKE" && input.id !== "tasaUSDT") {
        if (input.type === "checkbox" || input.type === "radio") {
          input.checked = false;
        } else {
          input.value = "";
        }
      } else if (input.id === "STAKE") {
        input.value = "50";
        input.disabled = false;
        input.style.backgroundColor = "#ffffff";
      } else if (input.id === "tasaUSDT") {
        input.disabled = false;
        input.style.backgroundColor = "#ffffff";
        const ultimaTasa = localStorage.getItem("ultimaTasaUSDT");
        input.value = ultimaTasa ? ultimaTasa : (input.value || "1.00");
      }
    });

    ["casa1", "casa2", "sureCasaA", "sureCasaB"].forEach((idSelect) => {
      const sel = document.getElementById(idSelect);
      if (sel) {
        sel.selectedIndex = 0;
        sel.disabled = true;
        sel.style.backgroundColor = "#e2e8f0";
      }
    });
  }

  ["btnAbrirAutorelleno", "btnAbrirAutorellenoB", "btnAbrirAutorellenoSure"].forEach((idBtn) => {
    const btn = document.getElementById(idBtn);
    if (btn) {
      btn.setAttribute("disabled", "true");
      btn.style.opacity = "0.5";
      btn.style.cursor = "not-allowed";
    }
  });

  if (typeof cerrarModalAutorelleno === "function") cerrarModalAutorelleno();
  if (typeof cerrarModalAutorellenoB === "function") cerrarModalAutorellenoB();
  if (typeof cerrarModalAutorellenoSure === "function") cerrarModalAutorellenoSure();

  document.querySelectorAll(".btn-calc").forEach((btn) => {
    btn.disabled = true;
    btn.style.backgroundColor = "#94a3b8";
    btn.style.color = "#cbd5e1";
    btn.style.cursor = "not-allowed";
  });

  const btnRegistrar = document.getElementById("btnRegistrarDatos");
  if (btnRegistrar) {
    btnRegistrar.disabled = true;
    btnRegistrar.style.backgroundColor = "#94a3b8";
    btnRegistrar.style.cursor = "not-allowed";
    btnRegistrar.style.opacity = "0.6";
  }

  document.querySelectorAll(".btn-barra1").forEach((btn) => {
    btn.style.borderColor = "transparent";
    btn.style.opacity = "0.8";
  });
};

window.seleccionarOpcionBarra1 = function (opcion) {
  if (!esAdminNuevoRegistro()) return;
  modoSeleccionado = opcion;

  document.querySelectorAll(".btn-barra1").forEach((btn) => {
    btn.style.borderColor = "transparent";
    btn.style.opacity = "0.8";
  });

  const mapBotones = {
    "1Value": "btnBarra1Value",
    "2Value": "btnBarra2Value",
    "Sure": "btnBarraSure",
    "Hibrido": "btnBarraHibrido",
    "SureFB": "btnBarraSureFB"
  };

  const btnSeleccionado = document.getElementById(mapBotones[opcion]);
  if (btnSeleccionado) {
    btnSeleccionado.style.borderColor = "#f59e0b";
    btnSeleccionado.style.opacity = "1";
  }

  const modal = document.getElementById("modalNuevoRegistro");
  if (modal) {
    modal.querySelectorAll("input, select").forEach((el) => {
      el.disabled = true;
      if (["KA", "BVA", "KB", "BVB", "Q_combo", "EV_combo", "K_combo", "Beneficio_combo", "sureErrorA", "sureErrorB", "sureCantA", "sureBeneficioA", "sureCantB", "sureBeneficioB", "sureQCombA", "sureRoiA", "sureQCombB", "sureRoiB"].includes(el.id)) {
        el.style.backgroundColor = "#fef9c3";
      } else {
        el.style.backgroundColor = "#e2e8f0";
      }
      el.style.color = "#0f172a";
    });

    ["STAKE", "tasaUSDT"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.disabled = false;
        el.style.backgroundColor = "#ffffff";
      }
    });
  }

  document.querySelectorAll(".btn-calc").forEach((btn) => {
    btn.disabled = true;
    btn.style.backgroundColor = "#94a3b8";
    btn.style.color = "#cbd5e1";
    btn.style.cursor = "not-allowed";
  });

  ["btnAbrirAutorelleno", "btnAbrirAutorellenoB", "btnAbrirAutorellenoSure"].forEach((idBtn) => {
    const btn = document.getElementById(idBtn);
    if (btn) {
      btn.disabled = true;
      btn.style.opacity = "0.5";
      btn.style.cursor = "not-allowed";
    }
  });

  if (opcion === "1Value") {
    const idsPermitidos = [
      "inputAno1", "inputFecha1", "evento1", "mercado1", "Deporte1",
      "casa1", "QvA", "EvA", "KA", "BVA", "comentarios1", "STAKE", "tasaUSDT"
    ];
    idsPermitidos.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.disabled = false;
        el.style.backgroundColor = (id === "KA" || id === "BVA") ? "#fef9c3" : "#ffffff";
      }
    });
    const inputAno = document.getElementById("inputAno1");
    if (inputAno && !inputAno.value) inputAno.value = anioActualMadrid;
    const inputFecha = document.getElementById("inputFecha1");
    if (inputFecha && !inputFecha.value && fechaHoraActualMadrid) {
      inputFecha.value = fechaHoraActualMadrid.substring(0, 16);
    }
    const btnCalc1 = document.getElementById("btnCalc1Value");
    if (btnCalc1) {
      btnCalc1.disabled = false;
      btnCalc1.style.backgroundColor = "#0f172a";
      btnCalc1.style.color = "#ffffff";
      btnCalc1.style.cursor = "pointer";
    }
    const btnAutorelleno = document.getElementById("btnAbrirAutorelleno");
    if (btnAutorelleno) {
      btnAutorelleno.disabled = false;
      btnAutorelleno.style.opacity = "1";
      btnAutorelleno.style.cursor = "pointer";
    }
  }

  if (opcion === "2Value") {
    const idsPermitidos2 = [
      "inputAno1", "inputFecha1", "evento1", "mercado1", "Deporte1", "casa1", "QvA", "EvA",
      "btnDatosCombinada",
      "inputAno2", "inputFecha2", "evento2", "mercado2", "Deporte2", "casa2", "QvB", "EvB",
      "comentarios1", "STAKE", "tasaUSDT"
    ];
    idsPermitidos2.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.disabled = false;
        el.style.backgroundColor = ["KA", "BVA", "KB", "BVB", "Q_combo", "EV_combo", "K_combo", "Beneficio_combo"].includes(id)
          ? "#fef9c3"
          : "#ffffff";
      }
    });
    ["inputAno1", "inputAno2"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.value) el.value = anioActualMadrid;
    });
    ["inputFecha1", "inputFecha2"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.value && fechaHoraActualMadrid) {
        el.value = fechaHoraActualMadrid.substring(0, 16);
      }
    });
    const btnCalc2 = document.getElementById("btnCalc2Values");
    if (btnCalc2) {
      btnCalc2.disabled = false;
      btnCalc2.style.backgroundColor = "#0f172a";
      btnCalc2.style.color = "#ffffff";
      btnCalc2.style.cursor = "pointer";
    }
    ["btnAbrirAutorelleno", "btnAbrirAutorellenoB"].forEach((idBtn) => {
      const btn = document.getElementById(idBtn);
      if (btn) {
        btn.disabled = false;
        btn.style.opacity = "1";
        btn.style.cursor = "pointer";
      }
    });
  }

  if (opcion === "Sure" || opcion === "SureFB") {
    const idsPermitidosSure = [
      "sureCasaA", "sureQA", "sureAno", "sureFecha", "sureEvento", "sureMercado", "sureDeporte",
      "sureCasaB", "sureQB", "comentarios1", "STAKE", "tasaUSDT"
    ];
    idsPermitidosSure.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.disabled = false;
        el.style.backgroundColor = "#ffffff";
      }
    });
    const chkManual = document.getElementById("sureManual");
    if (chkManual) {
      chkManual.disabled = true;
      chkManual.checked = false;
    }
    ["sureErrorA", "sureErrorB", "sureCantA", "sureBeneficioA", "sureQCombA", "sureRoiA", "sureCantB", "sureBeneficioB", "sureQCombB", "sureRoiB"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.disabled = true;
        el.style.backgroundColor = "#fef9c3";
      }
    });
    const inputAno = document.getElementById("sureAno");
    if (inputAno && !inputAno.value) inputAno.value = anioActualMadrid;
    const inputFecha = document.getElementById("sureFecha");
    if (inputFecha && !inputFecha.value && fechaHoraActualMadrid) {
      inputFecha.value = fechaHoraActualMadrid.substring(0, 16);
    }
    const btnCalcSure = document.getElementById(opcion === "SureFB" ? "btnCalcSureFB" : "btnCalcSure");
    if (btnCalcSure) {
      btnCalcSure.disabled = false;
      btnCalcSure.style.backgroundColor = "#0f172a";
      btnCalcSure.style.color = "#ffffff";
      btnCalcSure.style.cursor = "pointer";
    }
    const btnAutorellenoSure = document.getElementById("btnAbrirAutorellenoSure");
    if (btnAutorellenoSure) {
      btnAutorellenoSure.disabled = false;
      btnAutorellenoSure.style.opacity = "1";
      btnAutorellenoSure.style.cursor = "pointer";
    }
  }

  if (opcion === "Hibrido") {
    const idsPermitidosHibrido = [
      "inputAno1", "inputFecha1", "evento1", "mercado1", "Deporte1", "casa1", "QvA", "EvA",
      "inputAno2", "inputFecha2", "evento2", "mercado2", "Deporte2", "casa2", "QvB", "EvB",
      "sureCasaA", "sureQA", "sureAno", "sureFecha", "sureEvento", "sureMercado", "sureDeporte",
      "sureCasaB", "sureQB", "comentarios1", "STAKE", "tasaUSDT"
    ];
    idsPermitidosHibrido.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.disabled = false;
        el.style.backgroundColor = "#ffffff";
      }
    });
    const chkManual = document.getElementById("sureManual");
    if (chkManual) {
      chkManual.disabled = true;
      chkManual.checked = false;
    }
    ["KA", "BVA", "KB", "BVB", "Q_combo", "EV_combo", "K_combo", "Beneficio_combo", "sureErrorA", "sureErrorB", "sureCantA", "sureBeneficioA", "sureQCombA", "sureRoiA", "sureCantB", "sureBeneficioB", "sureQCombB", "sureRoiB"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.disabled = true;
        el.style.backgroundColor = "#fef9c3";
      }
    });
    ["inputAno1", "inputAno2", "sureAno"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.value) el.value = anioActualMadrid;
    });
    ["inputFecha1", "inputFecha2", "sureFecha"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.value && fechaHoraActualMadrid) {
        el.value = fechaHoraActualMadrid.substring(0, 16);
      }
    });
    const btnCalcHibrido = document.getElementById("btnCalcHibrido");
    if (btnCalcHibrido) {
      btnCalcHibrido.disabled = false;
      btnCalcHibrido.style.backgroundColor = "#0f172a";
      btnCalcHibrido.style.color = "#ffffff";
      btnCalcHibrido.style.cursor = "pointer";
    }
    const inputQvA = document.getElementById("QvA");
    if (inputQvA && !inputQvA.value) inputQvA.value = "1";
    const inputQvB = document.getElementById("QvB");
    if (inputQvB && !inputQvB.value) inputQvB.value = "1";

    ["btnAbrirAutorelleno", "btnAbrirAutorellenoB", "btnAbrirAutorellenoSure"].forEach((idBtn) => {
      const btn = document.getElementById(idBtn);
      if (btn) {
        btn.disabled = false;
        btn.style.opacity = "1";
        btn.style.cursor = "pointer";
      }
    });
  }

  const btnRegistrar = document.getElementById("btnRegistrarDatos");
  if (btnRegistrar) {
    btnRegistrar.disabled = false;
    btnRegistrar.style.backgroundColor = "#16a34a";
    btnRegistrar.style.cursor = "pointer";
    btnRegistrar.style.opacity = "1";
  }
};

window.calcularFormularioSure = function () {
  window.esSureFB = false;
  const stake = parseFloat(document.getElementById("STAKE")?.value) || 0;
  const qA = parseFloat(document.getElementById("sureQA")?.value) || 0;
  const qB = parseFloat(document.getElementById("sureQB")?.value) || 0;

  if (!stake || stake <= 0) {
    alert("⚠️ Atención: Debes introducir un valor válido para el STAKE.");
    return;
  }
  if (!qA || !qB || qA <= 1 || qB <= 1) {
    alert("⚠️ Atención: Ambas cuotas (Q Sure A y Q Sure B) deben ser mayores a 1.");
    return;
  }

  const inversoSuma = (1 / qA) + (1 / qB);
  const errorPct = ((1 / inversoSuma) - 1) * 100;
  const cantidadA = stake / qA / inversoSuma;
  const cantidadB = stake / qB / inversoSuma;
  const beneficioA = (cantidadA * (qA - 1)) - cantidadB;
  const beneficioB = (cantidadB * (qB - 1)) - cantidadA;
  const errorTexto = errorPct.toFixed(2) + "%";

  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) {
      el.value = v;
      el.style.backgroundColor = "#fef9c3";
    }
  };

  setVal("sureErrorA", errorTexto);
  setVal("sureErrorB", errorTexto);
  setVal("sureCantA", cantidadA.toFixed(2));
  setVal("sureCantB", cantidadB.toFixed(2));
  setVal("sureBeneficioA", beneficioA.toFixed(2));
  setVal("sureBeneficioB", beneficioB.toFixed(2));

  const chkManual = document.getElementById("sureManual");
  if (chkManual) chkManual.disabled = false;

  alert("¡Cálculos de Sure realizados con éxito!");
};

window.calcularFormularioSureFB = function () {
  window.esSureFB = true;
  const stake = parseFloat(document.getElementById("STAKE")?.value) || 0;
  const qA = parseFloat(document.getElementById("sureQA")?.value) || 0;
  const qB = parseFloat(document.getElementById("sureQB")?.value) || 0;

  if (!stake || stake <= 0) {
    alert("⚠️ Atención: Debes introducir un valor válido para el STAKE.");
    return;
  }
  if (!qA || !qB || qA <= 1 || qB <= 1) {
    alert("⚠️ Atención: Ambas cuotas (Q Sure A y Q Sure B) deben ser mayores a 1.");
    return;
  }

  const esAmayor = qA >= qB;
  const qFB = esAmayor ? qA : qB;
  const qMenor = esAmayor ? qB : qA;
  const cantidadFB = stake;
  const cantidadQ = (stake * (qFB - 1)) / qMenor;
  const cantidadA = esAmayor ? cantidadFB : cantidadQ;
  const cantidadB = esAmayor ? cantidadQ : cantidadFB;
  const beneficioFB = (cantidadFB * (qFB - 1)) - cantidadQ;
  const beneficioQ = cantidadQ * (qMenor - 1);
  const beneficioA = esAmayor ? beneficioFB : beneficioQ;
  const beneficioB = esAmayor ? beneficioQ : beneficioFB;

  const inversoSuma = (1 / qA) + (1 / qB);
  const errorPct = ((1 / inversoSuma) - 1) * 100;
  const errorTexto = errorPct.toFixed(2) + "%";

  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) {
      el.value = v;
      el.style.backgroundColor = "#fef9c3";
    }
  };

  setVal("sureErrorA", errorTexto);
  setVal("sureErrorB", errorTexto);
  setVal("sureCantA", cantidadA.toFixed(2));
  setVal("sureCantB", cantidadB.toFixed(2));
  setVal("sureBeneficioA", beneficioA.toFixed(2));
  setVal("sureBeneficioB", beneficioB.toFixed(2));

  const chkManual = document.getElementById("sureManual");
  if (chkManual) chkManual.disabled = false;

  alert("¡Cálculos de Sure FB realizados con éxito!");
};

window.calcularFormularioHibrido = function () {
  window.esSureFB = false;
  const stake = parseFloat(document.getElementById("STAKE")?.value) || 0;
  if (!stake || stake <= 0) {
    alert("⚠️ Atención: Debes introducir un valor válido para el STAKE.");
    return;
  }

  const qva = parseFloat(document.getElementById("QvA")?.value) || 0;
  const evaA = parseFloat((document.getElementById("EvA")?.value || "0").replace("%", "")) || 0;
  const qvb = parseFloat(document.getElementById("QvB")?.value) || 0;
  const evaB = parseFloat((document.getElementById("EvB")?.value || "0").replace("%", "")) || 0;

  if (!qva || !qvb || qva < 1 || qvb < 1) {
    alert("⚠️ Atención: Las cuotas de Value (QvA y QvB) deben ser válidas.");
    return;
  }

  const bvaInput = document.getElementById("BVA");
  if (bvaInput) {
    bvaInput.value = ((stake * qva) - stake).toFixed(1);
    bvaInput.style.backgroundColor = "#fef9c3";
  }

  const kaInput = document.getElementById("KA");
  if (kaInput) {
    kaInput.value = (qva - 1) !== 0 ? (evaA / (qva - 1)).toFixed(2) + "%" : "Error (Q=1)";
    kaInput.style.backgroundColor = "#fef9c3";
  }

  const bvbInput = document.getElementById("BVB");
  if (bvbInput) {
    bvbInput.value = ((stake * qvb) - stake).toFixed(1);
    bvbInput.style.backgroundColor = "#fef9c3";
  }

  const kbInput = document.getElementById("KB");
  if (kbInput) {
    kbInput.value = (qvb - 1) !== 0 ? (evaB / (qvb - 1)).toFixed(2) + "%" : "Error (Q=1)";
    kbInput.style.backgroundColor = "#fef9c3";
  }

  const qSureA = parseFloat(document.getElementById("sureQA")?.value) || 0;
  const qSureB = parseFloat(document.getElementById("sureQB")?.value) || 0;

  if (!qSureA || !qSureB || qSureA <= 1 || qSureB <= 1) {
    alert("⚠️ Atención: Ambas cuotas de Sure (Q Sure A y Q Sure B) deben ser mayores a 1.");
    return;
  }

  const inversoSumaSure = (1 / qSureA) + (1 / qSureB);
  const errorPctSure = ((1 / inversoSumaSure) - 1) * 100;
  const errorTexto = errorPctSure.toFixed(2) + "%";

  const qcombA = qSureA * qva;
  const qcombB = qSureB * qvb;
  const denomComb = (1 / qcombA) + (1 / qcombB);
  const cantidadA = stake / qcombA / denomComb;
  const cantidadB = stake / qcombB / denomComb;
  const beneficioA = (cantidadA * (qcombA - 1)) - cantidadB;
  const beneficioB = (cantidadB * (qcombB - 1)) - cantidadA;

  const parte1Retorno = ((1 / qSureA) / ((1 / qSureA) + (1 / qSureB))) * ((1 + (evaA / 100)) / qva) * cantidadA * qcombA;
  const parte2Retorno = ((1 / qSureB) / ((1 / qSureB) + (1 / qSureA))) * ((1 + (evaB / 100)) / qvb) * cantidadB * qcombB;
  const retorno = parte1Retorno + parte2Retorno;
  const roi = ((retorno - stake) * 100) / stake;

  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) {
      el.value = v;
      el.style.backgroundColor = "#fef9c3";
    }
  };

  setVal("sureErrorA", errorTexto);
  setVal("sureErrorB", errorTexto);
  setVal("sureQCombA", qcombA.toFixed(2));
  setVal("sureQCombB", qcombB.toFixed(2));
  setVal("sureCantA", cantidadA.toFixed(2));
  setVal("sureCantB", cantidadB.toFixed(2));
  setVal("sureBeneficioA", beneficioA.toFixed(2));
  setVal("sureBeneficioB", beneficioB.toFixed(2));
  setVal("sureRoiA", roi.toFixed(2) + "%");
  setVal("sureRoiB", roi.toFixed(2) + "%");

  const chkManual = document.getElementById("sureManual");
  if (chkManual) chkManual.disabled = false;

  alert("¡Cálculos de Híbrido realizados con éxito!");
};

window.calcularFormulario1value = function () {
  const stake = parseFloat(document.getElementById("STAKE")?.value) || 0;
  const qva = parseFloat(document.getElementById("QvA")?.value) || 0;
  const eva = parseFloat((document.getElementById("EvA")?.value || "0").replace("%", "")) || 0;

  const bvaInput = document.getElementById("BVA");
  if (bvaInput) {
    bvaInput.value = ((stake * qva) - stake).toFixed(1);
    bvaInput.style.backgroundColor = "#fef9c3";
  }

  const evaInput = document.getElementById("EvA");
  if (evaInput) evaInput.value = eva.toFixed(2) + "%";

  const kaInput = document.getElementById("KA");
  if (kaInput) {
    kaInput.value = (qva - 1) !== 0 ? (eva / (qva - 1)).toFixed(2) + "%" : "Error (QvA=1)";
    kaInput.style.backgroundColor = "#fef9c3";
  }

  alert("¡Cálculos de 1 Value realizados con éxito!");
};

window.calcularFormulario2Values = function () {
  const stake = parseFloat(document.getElementById("STAKE")?.value) || 0;
  const qva = parseFloat(document.getElementById("QvA")?.value) || 0;
  const evaA = parseFloat((document.getElementById("EvA")?.value || "0").replace("%", "")) / 100 || 0;
  const qvb = parseFloat(document.getElementById("QvB")?.value) || 0;
  const evaB = parseFloat((document.getElementById("EvB")?.value || "0").replace("%", "")) / 100 || 0;

  if (!qva || !qvb || qva <= 1 || qvb <= 1) {
    alert("⚠️ Atención: Faltan cuotas o alguna es menor o igual a 1.");
    return;
  }

  const bvaInput = document.getElementById("BVA");
  if (bvaInput) bvaInput.value = ((stake * qva) - stake).toFixed(1);

  const kaInput = document.getElementById("KA");
  if (kaInput) kaInput.value = (qva - 1) !== 0 ? ((evaA * 100) / (qva - 1)).toFixed(2) + "%" : "Error (Q=1)";

  const bvbInput = document.getElementById("BVB");
  if (bvbInput) bvbInput.value = ((stake * qvb) - stake).toFixed(1);

  const kbInput = document.getElementById("KB");
  if (kbInput) kbInput.value = (qvb - 1) !== 0 ? ((evaB * 100) / (qvb - 1)).toFixed(2) + "%" : "Error (Q=1)";

  const qCombo = qva * qvb;
  const qComboInput = document.getElementById("Q_combo");
  if (qComboInput) qComboInput.value = qCombo.toFixed(2);

  const evComboPorcentaje = (((1 + evaA) * (1 + evaB)) - 1) * 100;
  const evComboInput = document.getElementById("EV_combo");
  if (evComboInput) evComboInput.value = evComboPorcentaje.toFixed(2) + "%";

  const kComboInput = document.getElementById("K_combo");
  if (kComboInput) kComboInput.value = (qCombo - 1) !== 0 ? (evComboPorcentaje / (qCombo - 1)).toFixed(2) + "%" : "Error (Q=1)";

  const beneficioComboInput = document.getElementById("Beneficio_combo");
  if (beneficioComboInput) beneficioComboInput.value = ((qCombo - 1) * stake).toFixed(1);

  ["KA", "BVA", "KB", "BVB", "Q_combo", "EV_combo", "K_combo", "Beneficio_combo"].forEach((id) => {
    const campo = document.getElementById(id);
    if (campo) campo.style.backgroundColor = "#fef9c3";
  });

  alert("¡Cálculos de 2 Values y Combinada realizados con éxito!");
};

async function obtenerGrupoCasa(casaId) {
  try {
    const { data, error } = await db
      .from("zzasesor_casas_apuestas")
      .select("uso")
      .eq("id", casaId)
      .single();
    if (error || !data) return "";
    return data.uso || "";
  } catch (_) {
    return "";
  }
}

function refrescarVistasTrasGuardar() {
  if (typeof loadApuestas === "function") loadApuestas();
  if (typeof poblarFiltrosCabecera === "function") poblarFiltrosCabecera();
  if (typeof loadDashboard === "function") loadDashboard();
  if (typeof loadDashboardTablaCentral === "function") loadDashboardTablaCentral();
  if (typeof loadEvolucionTemporal === "function") loadEvolucionTemporal();
}

window.guardarNuevoRegistroApuesta = async function () {
  if (!esAdminNuevoRegistro()) {
    alert("Acceso restringido: solo el rol admin puede registrar apuestas desde este formulario.");
    return;
  }

  const perfil = obtenerPerfilNuevoRegistro();
  const perfilId = perfil?.id || null;

  if (!fechaHoraActualMadrid) {
    const ahora = new Date();
    fechaHoraActualMadrid = ahora.toLocaleString("sv-SE", { timeZone: "Europe/Madrid" }).replace(" ", "T");
    anioActualMadrid = ahora.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid", year: "numeric" });
  }

  if (modoSeleccionado === "Hibrido") {
    if (!confirm("¿Estás seguro de que deseas registrar esta apuesta Híbrida (2 apuestas)?")) return;

    const ano = parseInt(document.getElementById("sureAno")?.value, 10) || parseInt(anioActualMadrid, 10);
    const fechaVal = document.getElementById("sureFecha")?.value;
    const fechaFormateada = fechaVal ? fechaVal.replace("T", " ") + ":00" : fechaHoraActualMadrid.replace("T", " ") + ":00";

    const fecha1Val = document.getElementById("inputFecha1")?.value;
    const fecha2Val = document.getElementById("inputFecha2")?.value;
    const fechaFinalA = fecha1Val && (fecha1Val.replace("T", " ") + ":00") > fechaFormateada
      ? fecha1Val.replace("T", " ") + ":00"
      : fechaFormateada;
    const fechaFinalB = fecha2Val && (fecha2Val.replace("T", " ") + ":00") > fechaFormateada
      ? fecha2Val.replace("T", " ") + ":00"
      : fechaFormateada;

    const evento = document.getElementById("sureEvento")?.value.trim() || "";
    const mercado = document.getElementById("sureMercado")?.value.trim() || "";
    const deporte = document.getElementById("sureDeporte")?.value || "";
    const comentarios = document.getElementById("comentarios1")?.value || "";
    const errorVal = parseFloat((document.getElementById("sureErrorA")?.value || "0").replace("%", "")) || 0;
    const roiVal = parseFloat((document.getElementById("sureRoiA")?.value || "0").replace("%", "")) || 0;

    const casaAId = parseInt(document.getElementById("sureCasaA")?.value, 10) || 0;
    const qCombA = parseFloat(document.getElementById("sureQCombA")?.value) || 0;
    const cantA = parseFloat(document.getElementById("sureCantA")?.value) || 0;

    const casaBId = parseInt(document.getElementById("sureCasaB")?.value, 10) || 0;
    const qCombB = parseFloat(document.getElementById("sureQCombB")?.value) || 0;
    const cantB = parseFloat(document.getElementById("sureCantB")?.value) || 0;

    if (!casaAId || !casaBId || qCombA <= 1 || qCombB <= 1 || cantA <= 0 || cantB <= 0) {
      alert("⚠️ Atención: Faltan casas de apuestas, las cuotas combinadas deben ser mayores a 1 o las cantidades son inválidas.");
      return;
    }

    const usoA = await obtenerGrupoCasa(casaAId);
    const usoB = await obtenerGrupoCasa(casaBId);
    const esCruzadoHibrido = (usoA.includes(".es") && usoB.includes(".com")) || (usoA.includes(".com") && usoB.includes(".es"));
    const valorEsComHibrido = esCruzadoHibrido ? 1 : 0;

    const registroA = {
      perfil_id: perfilId,
      tipo: "Híbrido",
      ano,
      fecha: fechaFinalA,
      casa_id: casaAId,
      evento: evento + " / " + (document.getElementById("evento1")?.value.trim() || ""),
      mercado: mercado + " / " + (document.getElementById("mercado1")?.value.trim() || ""),
      deporte: [deporte, document.getElementById("Deporte1")?.value].filter(Boolean).map((d) => d.trim()).sort().join(" + "),
      error_pct: errorVal,
      cuota: qCombA,
      cantidad: cantA,
      roi: roiVal,
      libre: comentarios,
      fecha_click: fechaHoraActualMadrid.replace("T", " "),
      es_com: valorEsComHibrido
    };

    const registroB = {
      perfil_id: perfilId,
      tipo: "Híbrido",
      ano,
      fecha: fechaFinalB,
      casa_id: casaBId,
      evento: evento + " / " + (document.getElementById("evento2")?.value.trim() || ""),
      mercado: "Contra_" + (mercado + " / " + (document.getElementById("mercado2")?.value.trim() || "")),
      deporte: [deporte, document.getElementById("Deporte2")?.value].filter(Boolean).map((d) => d.trim()).sort().join(" + "),
      error_pct: errorVal,
      cuota: qCombB,
      cantidad: cantB,
      roi: roiVal,
      libre: comentarios,
      fecha_click: fechaHoraActualMadrid.replace("T", " "),
      es_com: valorEsComHibrido
    };

    try {
      const { error } = await db.from("zzasesor_apuestas").insert([registroA, registroB]);
      if (error) throw new Error(error.message || JSON.stringify(error));
      alert("¡Apuesta Híbrida registrada correctamente (2 apuestas guardadas)!");
      window.cerrarModalNuevoRegistro();
      window.limpiarFormulario();
      refrescarVistasTrasGuardar();
    } catch (error) {
      alert("Error de Supabase: " + error.message);
    }
    return;
  }

  if (modoSeleccionado === "Sure") {
    if (!confirm("¿Estás seguro de que deseas registrar esta Surebet (2 apuestas)?")) return;

    const ano = parseInt(document.getElementById("sureAno")?.value, 10) || parseInt(anioActualMadrid, 10);
    const fechaVal = document.getElementById("sureFecha")?.value;
    const fechaFormateada = fechaVal ? fechaVal.replace("T", " ") + ":00" : fechaHoraActualMadrid.replace("T", " ") + ":00";
    const evento = document.getElementById("sureEvento")?.value.trim() || "";
    const mercado = document.getElementById("sureMercado")?.value.trim() || "";
    const deporte = document.getElementById("sureDeporte")?.value || "";
    const comentarios = document.getElementById("comentarios1")?.value || "";
    const errorVal = parseFloat((document.getElementById("sureErrorA")?.value || "0").replace("%", "")) || 0;

    const casaAId = parseInt(document.getElementById("sureCasaA")?.value, 10) || 0;
    const qA = parseFloat(document.getElementById("sureQA")?.value) || 0;
    const cantA = parseFloat(document.getElementById("sureCantA")?.value) || 0;

    const casaBId = parseInt(document.getElementById("sureCasaB")?.value, 10) || 0;
    const qB = parseFloat(document.getElementById("sureQB")?.value) || 0;
    const cantB = parseFloat(document.getElementById("sureCantB")?.value) || 0;

    if (!casaAId || !casaBId || qA <= 1 || qB <= 1 || cantA <= 0 || cantB <= 0) {
      alert("⚠️ Atención: Faltan casas de apuestas, las cuotas deben ser mayores a 1 o las cantidades son inválidas.");
      return;
    }

    const usoASure = await obtenerGrupoCasa(casaAId);
    const usoBSure = await obtenerGrupoCasa(casaBId);
    const esCruzadoSure = (usoASure.includes(".es") && usoBSure.includes(".com")) || (usoASure.includes(".com") && usoBSure.includes(".es"));
    const valorEsComSure = esCruzadoSure ? 1 : 0;

    const registroA = {
      perfil_id: perfilId,
      tipo: "Sure",
      ano,
      fecha: fechaFormateada,
      casa_id: casaAId,
      evento,
      mercado,
      deporte,
      error_pct: errorVal,
      cuota: qA,
      cantidad: cantA,
      libre: comentarios,
      fecha_click: fechaHoraActualMadrid.replace("T", " "),
      es_com: valorEsComSure
    };

    const registroB = {
      perfil_id: perfilId,
      tipo: "Sure",
      ano,
      fecha: fechaFormateada,
      casa_id: casaBId,
      evento,
      mercado: "Contra_" + mercado,
      deporte,
      error_pct: errorVal,
      cuota: qB,
      cantidad: cantB,
      libre: comentarios,
      fecha_click: fechaHoraActualMadrid.replace("T", " "),
      es_com: valorEsComSure
    };

    try {
      const { error } = await db.from("zzasesor_apuestas").insert([registroA, registroB]);
      if (error) throw new Error(error.message || JSON.stringify(error));
      alert("¡Surebet registrada correctamente (2 apuestas guardadas)!");
      window.cerrarModalNuevoRegistro();
      window.limpiarFormulario();
      refrescarVistasTrasGuardar();
    } catch (error) {
      alert("Error de Supabase: " + error.message);
    }
    return;
  }

  if (modoSeleccionado === "Sure FB" || window.esSureFB) {
    if (!confirm("¿Estás seguro de que deseas registrar esta Sure FB (2 apuestas)?")) return;

    const ano = parseInt(document.getElementById("sureAno")?.value, 10) || parseInt(anioActualMadrid, 10);
    const fechaVal = document.getElementById("sureFecha")?.value;
    const fechaFormateada = fechaVal ? fechaVal.replace("T", " ") + ":00" : fechaHoraActualMadrid.replace("T", " ") + ":00";
    const evento = document.getElementById("sureEvento")?.value.trim() || "";
    const mercado = document.getElementById("sureMercado")?.value.trim() || "";
    const deporte = document.getElementById("sureDeporte")?.value || "";
    const comentarios = document.getElementById("comentarios1")?.value || "";
    const errorVal = parseFloat((document.getElementById("sureErrorA")?.value || "0").replace("%", "")) || 0;

    const casaAId = parseInt(document.getElementById("sureCasaA")?.value, 10) || 0;
    const qA = parseFloat(document.getElementById("sureQA")?.value) || 0;
    const cantA = parseFloat(document.getElementById("sureCantA")?.value) || 0;

    const casaBId = parseInt(document.getElementById("sureCasaB")?.value, 10) || 0;
    const qB = parseFloat(document.getElementById("sureQB")?.value) || 0;
    const cantB = parseFloat(document.getElementById("sureCantB")?.value) || 0;

    if (!casaAId || !casaBId || qA <= 1 || qB <= 1 || cantA <= 0 || cantB <= 0) {
      alert("⚠️ Atención: Faltan casas de apuestas, las cuotas deben ser mayores a 1 o las cantidades son inválidas.");
      return;
    }

    const esAmayor = qA >= qB;

    const registroA = {
      perfil_id: perfilId,
      tipo: esAmayor ? "Sure FB" : "Sure",
      ano,
      fecha: fechaFormateada,
      casa_id: casaAId,
      evento,
      mercado,
      deporte,
      error_pct: errorVal,
      cuota: qA,
      cantidad: cantA,
      libre: comentarios,
      fecha_click: fechaHoraActualMadrid.replace("T", " ")
    };

    const registroB = {
      perfil_id: perfilId,
      tipo: esAmayor ? "Sure" : "Sure FB",
      ano,
      fecha: fechaFormateada,
      casa_id: casaBId,
      evento,
      mercado: "Contra_" + mercado,
      deporte,
      error_pct: errorVal,
      cuota: qB,
      cantidad: cantB,
      libre: comentarios,
      fecha_click: fechaHoraActualMadrid.replace("T", " ")
    };

    try {
      const { error } = await db.from("zzasesor_apuestas").insert([registroA, registroB]);
      if (error) throw new Error(error.message || JSON.stringify(error));
      alert("¡Sure FB registrada correctamente (2 apuestas guardadas)!");
      window.cerrarModalNuevoRegistro();
      window.limpiarFormulario();
      refrescarVistasTrasGuardar();
    } catch (error) {
      alert("Error de Supabase: " + error.message);
    }
    return;
  }

  const casa1 = document.getElementById("casa1")?.value;
  const stake = parseFloat(document.getElementById("STAKE")?.value) || 100;

  if (!casa1) {
    alert("⚠️ Faltan campos obligatorios. Por favor, asegúrate de seleccionar la Casa.");
    return;
  }

  let nuevoRegistro = null;

  if (modoSeleccionado === "1Value") {
    const evento = document.getElementById("evento1")?.value.trim();
    const mercado = document.getElementById("mercado1")?.value.trim();
    const cuotaVal = parseFloat(document.getElementById("QvA")?.value) || 0;

    if (!evento || !mercado || !cuotaVal || cuotaVal <= 1) {
      alert("⚠️ Faltan campos obligatorios o la cuota debe ser mayor que 1.");
      return;
    }

    const evaVal = parseFloat((document.getElementById("EvA")?.value || "0").replace("%", "")) || 0;
    const kaVal = parseFloat((document.getElementById("KA")?.value || "0").replace("%", "")) || 0;
    const inputFechaVal = document.getElementById("inputFecha1")?.value;
    const fechaFormateada = inputFechaVal ? inputFechaVal.replace("T", " ") + ":00" : fechaHoraActualMadrid.replace("T", " ") + ":00";

    nuevoRegistro = {
      perfil_id: perfilId,
      tipo: "1 Value",
      ano: parseInt(document.getElementById("inputAno1")?.value, 10) || parseInt(anioActualMadrid, 10),
      fecha: fechaFormateada,
      casa_id: parseInt(casa1, 10),
      evento,
      mercado,
      deporte: document.getElementById("Deporte1")?.value || "",
      error_pct: evaVal,
      cuota: cuotaVal,
      k_pct: kaVal,
      cantidad: stake,
      libre: document.getElementById("comentarios1")?.value || "",
      fecha_click: fechaHoraActualMadrid.replace("T", " ")
    };
  } else if (modoSeleccionado === "2Value") {
    const evento1 = document.getElementById("evento1")?.value.trim();
    const evento2 = document.getElementById("evento2")?.value.trim();
    const mercado1 = document.getElementById("mercado1")?.value.trim();
    const mercado2 = document.getElementById("mercado2")?.value.trim();
    const qva = parseFloat(document.getElementById("QvA")?.value) || 0;
    const qvb = parseFloat(document.getElementById("QvB")?.value) || 0;
    const qComboVal = parseFloat(document.getElementById("Q_combo")?.value) || (qva * qvb);

    if (!evento1 || !evento2 || !mercado1 || !mercado2 || qva <= 1 || qvb <= 1 || qComboVal <= 1) {
      alert("⚠️ Atención: Faltan eventos/mercados, o la cuota combinada debe ser mayor que 1.");
      return;
    }

    const anoVal = parseInt(document.getElementById("inputAno1")?.value, 10) || parseInt(anioActualMadrid, 10);
    const fecha1Val = document.getElementById("inputFecha1")?.value;
    const fecha2Val = document.getElementById("inputFecha2")?.value;

    let fechaFinal = fechaHoraActualMadrid.replace("T", " ") + ":00";
    if (fecha1Val && fecha2Val) {
      fechaFinal = (fecha1Val > fecha2Val ? fecha1Val : fecha2Val).replace("T", " ") + ":00";
    } else if (fecha1Val) {
      fechaFinal = fecha1Val.replace("T", " ") + ":00";
    } else if (fecha2Val) {
      fechaFinal = fecha2Val.replace("T", " ") + ":00";
    }

    const deporte1 = (document.getElementById("Deporte1")?.value || "").trim();
    const deporte2 = (document.getElementById("Deporte2")?.value || "").trim();
    const deportesOrdenados = [deporte1, deporte2].filter(Boolean).sort().join(" + ");

    const evComboVal = parseFloat((document.getElementById("EV_combo")?.value || "0").replace("%", "")) || 0;
    const kComboVal = parseFloat((document.getElementById("K_combo")?.value || "0").replace("%", "")) || 0;

    nuevoRegistro = {
      perfil_id: perfilId,
      tipo: "2 Values comb.",
      ano: anoVal,
      fecha: fechaFinal,
      casa_id: parseInt(casa1, 10),
      evento: `${evento1} + ${evento2}`,
      mercado: `${mercado1} + ${mercado2}`,
      deporte: deportesOrdenados,
      error_pct: evComboVal,
      cuota: qComboVal,
      k_pct: kComboVal,
      cantidad: stake,
      libre: document.getElementById("comentarios1")?.value || "",
      fecha_click: fechaHoraActualMadrid.replace("T", " ")
    };
  }

  if (!nuevoRegistro) return;
  if (!confirm("¿Estás seguro de que deseas registrar estos datos?")) return;

  try {
    const { error } = await db.from("zzasesor_apuestas").insert([nuevoRegistro]);
    if (error) throw new Error(error.message || JSON.stringify(error));
    alert("¡Registro guardado correctamente en la base de datos!");
    window.cerrarModalNuevoRegistro();
    window.limpiarFormulario();
    refrescarVistasTrasGuardar();
  } catch (error) {
    alert("Error de Supabase: " + error.message);
  }
};

function abrirModalAutorelleno() {
  const btn = document.getElementById("btnAbrirAutorelleno");
  if (!btn || btn.hasAttribute("disabled") || btn.disabled) return;
  const modal = document.getElementById("modalAutorelleno");
  const ta = document.getElementById("textoPegadoScanner");
  if (modal) modal.style.display = "flex";
  if (ta) {
    ta.value = "";
    ta.focus();
  }
}

function cerrarModalAutorelleno() {
  const modal = document.getElementById("modalAutorelleno");
  if (modal) modal.style.display = "none";
}

function abrirModalAutorellenoB() {
  const btn = document.getElementById("btnAbrirAutorellenoB");
  if (!btn || btn.hasAttribute("disabled") || btn.disabled) return;
  const modal = document.getElementById("modalAutorellenoB");
  const ta = document.getElementById("textoPegadoScannerB");
  if (modal) modal.style.display = "flex";
  if (ta) {
    ta.value = "";
    ta.focus();
  }
}

function cerrarModalAutorellenoB() {
  const modal = document.getElementById("modalAutorellenoB");
  if (modal) modal.style.display = "none";
}

function abrirModalAutorellenoSure() {
  const btn = document.getElementById("btnAbrirAutorellenoSure");
  if (!btn || btn.hasAttribute("disabled") || btn.disabled) return;
  const modal = document.getElementById("modalAutorellenoSure");
  const ta = document.getElementById("textoPegadoScannerSure");
  if (modal) modal.style.display = "flex";
  if (ta) {
    ta.value = "";
    ta.focus();
  }
}

function cerrarModalAutorellenoSure() {
  const modal = document.getElementById("modalAutorellenoSure");
  if (modal) modal.style.display = "none";
}

function mapearCasaASelect(selectId, nombreRaw) {
  const selectCasa = document.getElementById(selectId);
  if (!selectCasa || selectCasa.tagName.toLowerCase() !== "select") return;
  const nombreLimpio = nombreRaw.toLowerCase().trim().replace(/\s*\(.*?\)\s*/g, "").replace(/\.(game|com|bet|net|org)/g, "").trim();

  for (let i = 0; i < selectCasa.options.length; i++) {
    const textoOption = selectCasa.options[i].text.toLowerCase().trim();
    if (
      textoOption.includes(nombreLimpio) ||
      nombreLimpio.includes(textoOption) ||
      (nombreLimpio.length > 3 && textoOption.substring(0, 4) === nombreLimpio.substring(0, 4))
    ) {
      selectCasa.value = selectCasa.options[i].value;
      break;
    }
  }
}

function parsearBloqueValue(textoCrudo, sufijo) {
  const celdas = [];
  textoCrudo.trim().split("\n").forEach((linea) => {
    linea.split("\t").forEach((col) => {
      const limpio = col.trim();
      if (limpio !== "" && !/^\d+[hmd]$/i.test(limpio)) {
        celdas.push(limpio);
      }
    });
  });

  const evMatch = celdas.find((c) => c.includes("%"));
  if (evMatch) {
    const el = document.getElementById(sufijo === "A" ? "EvA" : "EvB");
    if (el) el.value = evMatch.replace("%", "").replace("+", "").trim().replace(",", ".");
  }

  const casaMatch = celdas[1];
  if (casaMatch && !casaMatch.includes("%")) {
    mapearCasaASelect(sufijo === "A" ? "casa1" : "casa2", casaMatch);
  }

  if (celdas.length >= 2) {
    const cuotaLimpia = celdas[celdas.length - 2].replace(",", ".");
    if (!isNaN(cuotaLimpia) && parseFloat(cuotaLimpia) > 1) {
      const el = document.getElementById(sufijo === "A" ? "QvA" : "QvB");
      if (el) el.value = cuotaLimpia;
    }
  }

  const deportesConocidos = ["voleibol", "fútbol", "futbol", "baloncesto", "tenis", "e-sports", "hockey", "balonmano"];
  const deporteMatch = celdas.find((c) => deportesConocidos.some((d) => c.toLowerCase().includes(d)));
  if (deporteMatch) {
    const el = document.getElementById(sufijo === "A" ? "Deporte1" : "Deporte2");
    if (el) el.value = deporteMatch.replace(/\d{2}\/\d{2}.*/, "").trim();
  }

  const eventoMatch = celdas.find((c) => c.includes("–") || c.includes(" - ") || c.includes(" vs "));
  if (eventoMatch) {
    const el = document.getElementById(sufijo === "A" ? "evento1" : "evento2");
    if (el) el.value = eventoMatch.trim();
  }

  if (celdas[7]) {
    const el = document.getElementById(sufijo === "A" ? "mercado1" : "mercado2");
    if (el) el.value = celdas[7].trim();
  }

  const fechaMatch = celdas.find((c) => /\d{2}\/\d{2}/.test(c));
  const horaMatch = celdas.find((c) => /\d{2}:\d{2}/.test(c));
  if (fechaMatch) {
    const [dia, mes] = fechaMatch.match(/\d{2}\/\d{2}/)[0].split("/");
    const hora = horaMatch ? horaMatch.match(/\d{2}:\d{2}/)[0] : "00:00";
    const anio = new Date().getFullYear();
    const elFecha = document.getElementById(sufijo === "A" ? "inputFecha1" : "inputFecha2");
    const elAno = document.getElementById(sufijo === "A" ? "inputAno1" : "inputAno2");
    if (elFecha) elFecha.value = `${anio}-${mes}-${dia}T${hora}`;
    if (elAno) elAno.value = anio;
  }
}

function trasladarAlFormulario() {
  const textoCrudo = document.getElementById("textoPegadoScanner")?.value || "";
  if (!textoCrudo.trim()) {
    alert("Por favor, pega el texto primero.");
    return;
  }
  parsearBloqueValue(textoCrudo, "A");
  alert("¡Datos trasladados al formulario con éxito! Revisa los campos.");
  cerrarModalAutorelleno();
}

function trasladarAlFormularioB() {
  const textoCrudo = document.getElementById("textoPegadoScannerB")?.value || "";
  if (!textoCrudo.trim()) {
    alert("Por favor, pega el texto primero.");
    return;
  }
  parsearBloqueValue(textoCrudo, "B");
  alert("¡Datos del Value B trasladados al formulario con éxito!");
  cerrarModalAutorellenoB();
}

function trasladarAlFormularioSure() {
  const textoCrudo = document.getElementById("textoPegadoScannerSure")?.value || "";
  if (!textoCrudo.trim()) {
    alert("Por favor, pega el texto primero.");
    return;
  }

  const lineas = textoCrudo.trim().split("\n").filter((l) => l.trim() !== "");
  if (lineas.length < 3) {
    alert("El texto no tiene el formato completo de Surebet (se esperaban al menos 3 líneas).");
    return;
  }

  const colsGen = lineas[0].split("\t").map((c) => c.trim());
  if (colsGen[0] && colsGen[0].includes("-")) {
    const partes = colsGen[0].split(" ");
    if (partes.length >= 2) {
      const [fecha, hora] = partes;
      const anio = fecha.split("-")[0];
      const inputAno = document.getElementById("sureAno");
      const inputFecha = document.getElementById("sureFecha");
      if (inputAno) inputAno.value = anio;
      if (inputFecha) inputFecha.value = `${fecha}T${hora}`;
    }
  }

  const eventoCol = colsGen.find((c) => c.includes("–") || c.includes(" - ") || c.includes(" vs "));
  if (eventoCol) {
    const el = document.getElementById("sureEvento");
    if (el) el.value = eventoCol.trim();
  }

  const deporteCol = colsGen.find((c) => c.includes("/"));
  if (deporteCol) {
    const el = document.getElementById("sureDeporte");
    if (el) el.value = deporteCol.split("/")[0].trim();
  }

  const colsA = lineas[1].split("\t").map((c) => c.trim()).filter((c) => c !== "");
  if (colsA.length > 0) mapearCasaASelect("sureCasaA", colsA[0]);
  if (colsA.length > 1) {
    const el = document.getElementById("sureMercado");
    if (el) el.value = colsA[1].trim();
  }
  if (colsA.length > 2) {
    const cuotaA = colsA[2].replace(",", ".");
    if (!isNaN(cuotaA) && parseFloat(cuotaA) > 1.0) {
      const el = document.getElementById("sureQA");
      if (el) el.value = cuotaA;
    }
  }

  const colsB = lineas[2].split("\t").map((c) => c.trim()).filter((c) => c !== "");
  if (colsB.length > 0) mapearCasaASelect("sureCasaB", colsB[0]);
  if (colsB.length > 2) {
    const cuotaB = colsB[2].replace(",", ".");
    if (!isNaN(cuotaB) && parseFloat(cuotaB) > 1.0) {
      const el = document.getElementById("sureQB");
      if (el) el.value = cuotaB;
    }
  }

  alert("¡Datos de la Surebet trasladados con éxito!");
  cerrarModalAutorellenoSure();
}

function obtenerValorCampoUSDT(id) {
  const el = document.getElementById(id);
  if (!el) return 0;
  let texto = el.value !== undefined ? el.value : el.innerText;
  if (!texto) return 0;
  let valorLimpio = String(texto).trim();
  if (valorLimpio.includes(",") && !valorLimpio.includes(".")) {
    valorLimpio = valorLimpio.replace(",", ".");
  }
  return parseFloat(valorLimpio) || 0;
}

function actualizarTooltipsUSDT() {
  const tasa = obtenerValorCampoUSDT("tasaUSDT") || 1;
  ["STAKE", "sureCantA", "sureCantB", "sureBeneficioA", "sureBeneficioB"].forEach((id) => {
    const inputElem = document.getElementById(id);
    if (inputElem) {
      const valorEuros = obtenerValorCampoUSDT(id);
      const valorUSDT = tasa > 0 ? (valorEuros / tasa).toFixed(2) : "0.00";
      inputElem.title = `Equivalente: ${valorUSDT} USDT (Cotización: ${tasa.toFixed(3)} €)`;
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  sincronizarVisibilidadBotonNuevoRegistro();
  setInterval(sincronizarVisibilidadBotonNuevoRegistro, 600);

  const inputErrorA = document.getElementById("sureErrorA");
  const inputErrorB = document.getElementById("sureErrorB");
  if (inputErrorA && inputErrorB) {
    inputErrorA.addEventListener("input", () => {
      inputErrorB.value = inputErrorA.value;
    });
  }

  const inputTasa = document.getElementById("tasaUSDT");
  if (inputTasa) {
    inputTasa.disabled = false;
    inputTasa.readOnly = false;
    const ultimaTasa = localStorage.getItem("ultimaTasaUSDT");
    if (ultimaTasa) inputTasa.value = ultimaTasa;
    inputTasa.addEventListener("input", () => {
      localStorage.setItem("ultimaTasaUSDT", inputTasa.value);
      actualizarTooltipsUSDT();
    });
  }

  const inputStake = document.getElementById("STAKE");
  if (inputStake) {
    inputStake.addEventListener("input", () => {
      localStorage.setItem("ultimacantidad", inputStake.value);
      actualizarTooltipsUSDT();
    });
  }

  document.getElementById("btnCalcSure")?.addEventListener("click", () => window.calcularFormularioSure());
  document.getElementById("btnCalcHibrido")?.addEventListener("click", () => window.calcularFormularioHibrido());
  document.getElementById("btnCalcSureFB")?.addEventListener("click", () => window.calcularFormularioSureFB());
  document.getElementById("btnCalc1Value")?.addEventListener("click", () => window.calcularFormulario1value());
  document.getElementById("btnCalc2Values")?.addEventListener("click", () => window.calcularFormulario2Values());

  const chkManual = document.getElementById("sureManual");
  if (chkManual) {
    chkManual.addEventListener("change", (e) => {
      const inputCantA = document.getElementById("sureCantA");
      const inputCantB = document.getElementById("sureCantB");
      if (e.target.checked) {
        if (window.esSureFB) {
          const qA = parseFloat(document.getElementById("sureQA")?.value) || 0;
          const qB = parseFloat(document.getElementById("sureQB")?.value) || 0;
          const esAmayor = qA >= qB;
          if (inputCantA) {
            inputCantA.disabled = esAmayor;
            inputCantA.style.backgroundColor = esAmayor ? "#fef9c3" : "#ffffff";
          }
          if (inputCantB) {
            inputCantB.disabled = !esAmayor;
            inputCantB.style.backgroundColor = !esAmayor ? "#fef9c3" : "#ffffff";
          }
        } else {
          [inputCantA, inputCantB].forEach((inp) => {
            if (inp) {
              inp.disabled = false;
              inp.style.backgroundColor = "#ffffff";
            }
          });
        }
      } else {
        [inputCantA, inputCantB].forEach((inp) => {
          if (inp) {
            inp.disabled = true;
            inp.style.backgroundColor = "#fef9c3";
          }
        });
      }
    });
  }

  const inputCantA = document.getElementById("sureCantA");
  const inputCantB = document.getElementById("sureCantB");
  const recalcularManual = (origen) => {
    const chk = document.getElementById("sureManual");
    if (!chk || !chk.checked) return;
    const qA = parseFloat(document.getElementById("sureQA")?.value) || 0;
    const qB = parseFloat(document.getElementById("sureQB")?.value) || 0;
    const stake = parseFloat(document.getElementById("STAKE")?.value) || 0;
    if (qA <= 1 || qB <= 1 || stake <= 0) return;

    const valCantA = parseFloat(inputCantA?.value) || 0;
    const valCantB = parseFloat(inputCantB?.value) || 0;

    if (window.esSureFB) {
      const esAmayor = qA >= qB;
      const cantidadFB = stake;
      const cantidadQ = esAmayor ? valCantB : valCantA;
      const beneficioMayor = (cantidadFB * ((esAmayor ? qA : qB) - 1)) - cantidadQ;
      const beneficioMenor = cantidadQ * ((esAmayor ? qB : qA) - 1);
      const benAEl = document.getElementById("sureBeneficioA");
      const benBEl = document.getElementById("sureBeneficioB");
      if (benAEl) benAEl.value = (esAmayor ? beneficioMayor : beneficioMenor).toFixed(2);
      if (benBEl) benBEl.value = (esAmayor ? beneficioMenor : beneficioMayor).toFixed(2);
    } else {
      const qCombA = parseFloat(document.getElementById("sureQCombA")?.value) || qA;
      const qCombB = parseFloat(document.getElementById("sureQCombB")?.value) || qB;
      if (origen === "A" && valCantA > 0) {
        const cantB = (valCantA * qCombA) / qCombB;
        if (inputCantB) inputCantB.value = cantB.toFixed(2);
        const benAEl = document.getElementById("sureBeneficioA");
        const benBEl = document.getElementById("sureBeneficioB");
        if (benAEl) benAEl.value = ((valCantA * (qCombA - 1)) - cantB).toFixed(2);
        if (benBEl) benBEl.value = ((cantB * (qCombB - 1)) - valCantA).toFixed(2);
      } else if (origen === "B" && valCantB > 0) {
        const cantA = (valCantB * qCombB) / qCombA;
        if (inputCantA) inputCantA.value = cantA.toFixed(2);
        const benAEl = document.getElementById("sureBeneficioA");
        const benBEl = document.getElementById("sureBeneficioB");
        if (benAEl) benAEl.value = ((cantA * (qCombA - 1)) - valCantB).toFixed(2);
        if (benBEl) benBEl.value = ((valCantB * (qCombB - 1)) - cantA).toFixed(2);
      }
    }
  };

  inputCantA?.addEventListener("change", () => recalcularManual("A"));
  inputCantB?.addEventListener("change", () => recalcularManual("B"));

  resetearBloqueosFormulario();
  actualizarTooltipsUSDT();
});