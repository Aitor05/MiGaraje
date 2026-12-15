(() => {
  "use strict";
  const STORAGE_KEY = "mi-garaje-maintenance-v1";
  const VEHICLES_KEY = "mi-garaje-vehicles-v1";
  const ACTIVE_KEY = "mi-garaje-active-vehicle-v1";
  const THEME_KEY = "mi-garaje-theme-v1";
  const $ = id => document.getElementById(id);
  const knownTypes = ["Mantenimiento","Aceite y filtros","Motor","Frenos","Neumáticos","Suspensión y dirección","Electricidad","ITV y varios","Carrocería","Otros"];
  const makeId = prefix => `${prefix}-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
  let entries = loadEntries();
  let vehicles = loadVehicles();
  let activeVehicleId = localStorage.getItem(ACTIVE_KEY) || "";
  let activeFilter = "Todos";
  let pendingPhoto = "";
  let toastTimer;

  function normalizeVehicle(raw) {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name ?? raw.displayName ?? "").trim();
    if (!name) return null;
    const year = raw.year === "" || raw.year == null ? "" : String(raw.year);
    const odometer = raw.odometer === "" || raw.odometer == null ? null : Number(raw.odometer);
    if (year && (!/^\d{4}$/.test(year) || Number(year) < 1886 || Number(year) > 2100)) return null;
    if (odometer !== null && (!Number.isSafeInteger(odometer) || odometer < 0)) return null;
    const photo = typeof raw.photo === "string" && raw.photo.startsWith("data:image/") ? raw.photo : "";
    return { id: String(raw.id || makeId("vehicle")), name, make: String(raw.make || "").trim().slice(0,40), model: String(raw.model || "").trim().slice(0,50), version: String(raw.version || "").trim().slice(0,80), year, plate: String(raw.plate || "").trim().slice(0,15), odometer, photo };
  }
  function normalizeEntry(raw, fallbackVehicleId = "") {
    if (!raw || typeof raw !== "object") return null;
    const description = String(raw.description ?? raw.title ?? "").trim();
    const type = String(raw.type ?? raw.category ?? "Otros").trim();
    const date = String(raw.date ?? "");
    const km = Number(raw.km);
    if (!description || !type || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isSafeInteger(km) || km < 0) return null;
    return { id: String(raw.id || makeId("entry")), vehicleId: String(raw.vehicleId || fallbackVehicleId), description, type, date, km, notes: String(raw.notes ?? "").slice(0,1500) };
  }
  function loadEntries() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.map(e => normalizeEntry(e)).filter(Boolean) : [];
    } catch { return []; }
  }
  function loadVehicles() {
    try {
      const parsed = JSON.parse(localStorage.getItem(VEHICLES_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.map(normalizeVehicle).filter(Boolean) : [];
    } catch { return []; }
  }
  // Los registros de la versión anterior se asociaban al Focus que mostraba la interfaz.
  if (!vehicles.length && entries.length) {
    const legacyVehicle = normalizeVehicle({ id: makeId("vehicle"), name: "Mi Ford Focus", make: "Ford", model: "Focus", version: "Vehículo de la versión anterior" });
    vehicles = [legacyVehicle];
    entries = entries.map(e => ({ ...e, vehicleId: legacyVehicle.id }));
    persistAll();
  }
  if (!vehicles.some(v => v.id === activeVehicleId)) activeVehicleId = vehicles[0]?.id || "";
  function persistAll() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
      localStorage.setItem(VEHICLES_KEY, JSON.stringify(vehicles));
      if (activeVehicleId) localStorage.setItem(ACTIVE_KEY, activeVehicleId); else localStorage.removeItem(ACTIVE_KEY);
      return true;
    } catch (error) {
      toast(error?.name === "QuotaExceededError" ? "Almacenamiento lleno. Prueba con una foto más pequeña." : "No se pudieron guardar los cambios.");
      return false;
    }
  }
  const activeVehicle = () => vehicles.find(v => v.id === activeVehicleId) || null;
  const vehicleEntries = () => entries.filter(e => e.vehicleId === activeVehicleId);
  function sorted(list = vehicleEntries()) { return [...list].sort((a,b) => b.date.localeCompare(a.date) || b.km-a.km); }
  function fmtKm(km) { return Number(km).toLocaleString("es-ES") + " km"; }
  function fmtDate(iso) {
    const [y,m,d] = iso.split("-");
    const months = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
    return `${Number(d)} ${months[Number(m)-1]} ${y}`;
  }
  function esc(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function renderVehicle() {
    const v = activeVehicle();
    const select = $("vehicleSelect");
    select.innerHTML = vehicles.map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join("") || '<option value="">Sin vehículos</option>';
    select.value = v?.id || "";
    $("vehicleName").textContent = v?.name || "Añade tu primer vehículo";
    $("vehicleSubtitle").textContent = v ? [v.make, v.model, v.version].filter(Boolean).join(" · ") || "Sin detalles adicionales" : "Crea una ficha para empezar a guardar su historial.";
    $("vehicleTag").textContent = v ? [v.make, v.year].filter(Boolean).join(" · ").toUpperCase() || "VEHÍCULO" : "SIN VEHÍCULO";
    $("vehiclePlate").textContent = v?.plate ? `Matrícula · ${v.plate}` : "";
    $("vehiclePhoto").hidden = !v?.photo;
    $("vehiclePhoto").src = v?.photo || "";
    $("vehiclePhotoPlaceholder").hidden = !!v?.photo;
    $("vehiclePhotoPlaceholder").textContent = "🚘";
    $("vehicleSelect").disabled = !vehicles.length;
    $("addBtn").disabled = !v;
    $("addBtn").title = v ? "Añadir mantenimiento" : "Añade primero un vehículo";
  }
  function render() {
    renderVehicle();
    const list = sorted();
    $("totalCount").textContent = list.length;
    const recordedKm = list.length ? Math.max(...list.map(e=>e.km)) : null;
    const maxKm = Math.max(recordedKm ?? 0, activeVehicle()?.odometer ?? 0) || (recordedKm === 0 || activeVehicle()?.odometer === 0 ? 0 : null);
    $("currentKm").textContent = maxKm == null ? "— km" : fmtKm(maxKm);
    const latest = list[0];
    $("lastMaintenance").innerHTML = latest
      ? `<div class="last-entry"><div><h3>${esc(latest.description)}</h3><p>${fmtDate(latest.date)} · ${esc(latest.type)}</p></div><strong class="last-km">${fmtKm(latest.km)}</strong></div>`
      : "Todavía no has apuntado ningún arreglo o revisión.";
    const types = [...new Set(list.map(e=>e.type))].sort((a,b)=>a.localeCompare(b,"es"));
    if (activeFilter !== "Todos" && !types.includes(activeFilter)) activeFilter = "Todos";
    $("filterBar").innerHTML = ["Todos",...types].map(type => `<button type="button" class="filter-chip${activeFilter===type?" active":""}" data-filter="${esc(type)}" aria-pressed="${activeFilter===type}">${esc(type)}</button>`).join("");
    const query = $("searchInput").value.trim().toLocaleLowerCase("es");
    const visible = list.filter(e => (activeFilter==="Todos" || e.type===activeFilter) && (!query || `${e.description} ${e.type} ${e.notes}`.toLocaleLowerCase("es").includes(query)));
    $("recordsCount").textContent = `${visible.length} de ${list.length} ${list.length===1?"registro":"registros"}`;
    $("clearFilters").hidden = activeFilter==="Todos" && !query;
    $("maintenanceList").innerHTML = visible.length ? visible.map(e => `
      <article class="entry"><div class="entry-top"><div><h3>${esc(e.description)}</h3><div class="entry-meta"><span>${fmtDate(e.date)}</span><span>·</span><span>${fmtKm(e.km)}</span></div></div><span class="entry-km">${fmtKm(e.km)}</span></div>
      ${e.notes ? `<p class="entry-notes">${esc(e.notes)}</p>` : ""}
      <div class="entry-bottom"><span class="type-pill">${esc(e.type)}</span><div class="entry-actions"><button type="button" class="mini-btn" data-edit="${esc(e.id)}">Editar</button><button type="button" class="mini-btn delete" data-delete="${esc(e.id)}">Borrar</button></div></div></article>`).join("") :
      `<div class="empty-state"><strong>${list.length ? "No hay resultados" : (activeVehicle() ? "Tu historial empieza aquí" : "Tu garaje está vacío")}</strong>${list.length ? "Prueba con otro filtro o búsqueda." : (activeVehicle() ? "Pulsa «Añadir» para apuntar el primer arreglo o revisión." : "Pulsa «Gestionar» para añadir tu primer vehículo.")}</div>`;
  }
  function toast(message) { $("toast").textContent=message; $("toast").classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$ ("toast").classList.remove("show"),2400); }

  function openEntry(entry=null) {
    if (!activeVehicle()) { openVehicle(); return; }
    $("entryForm").reset(); $("formError").textContent=""; $("entryId").value=entry?.id||"";
    $("formEyebrow").textContent=entry?"EDITAR INTERVENCIÓN":"NUEVA INTERVENCIÓN";
    $("formTitle").textContent=entry?"Corregir arreglo":"Añadir arreglo"; $("saveEntry").textContent=entry?"Guardar cambios":"Guardar arreglo";
    $("description").value=entry?.description||""; $("entryDate").value=entry?.date||new Date().toLocaleDateString("en-CA");
    $("entryKm").value=entry?.km??(Math.max(sorted()[0]?.km||0,activeVehicle()?.odometer||0)||""); $("entryNotes").value=entry?.notes||"";
    const type=entry?.type|| (activeFilter!=="Todos"?activeFilter:"Mantenimiento");
    if (knownTypes.includes(type)) { $("entryType").value=type; $("customTypeWrap").classList.add("hidden"); $("customType").value=""; }
    else { $("entryType").value="__custom"; $("customTypeWrap").classList.remove("hidden"); $("customType").value=type; }
    $("deleteEntry").hidden=!entry; $("entryDialog").showModal(); $("description").focus();
  }
  $("addBtn").addEventListener("click",()=>openEntry());
  $("closeEntry").addEventListener("click",()=>$ ("entryDialog").close());
  $("cancelEntry").addEventListener("click",()=>$ ("entryDialog").close());
  $("entryType").addEventListener("change",()=>{const custom=$("entryType").value==="__custom";$("customTypeWrap").classList.toggle("hidden",!custom);if(custom)$("customType").focus();});
  $("entryForm").addEventListener("submit",event=>{
    event.preventDefault(); const id=$("entryId").value; const type=$("entryType").value==="__custom"?$("customType").value.trim():$("entryType").value;
    const km=Number($("entryKm").value), date=$("entryDate").value;
    if(!type){$("formError").textContent="Escribe el nombre del tipo de arreglo.";return;}
    if(!Number.isSafeInteger(km)||km<0){$("formError").textContent="Introduce un kilometraje válido.";return;}
    if(!date||!$("description").value.trim()){$("formError").textContent="Completa la descripción y la fecha.";return;}
    const item={id:id||makeId("entry"),vehicleId:activeVehicleId,description:$("description").value.trim(),type,date,km,notes:$("entryNotes").value.trim()};
    entries=id?entries.map(e=>e.id===id?item:e):[...entries,item]; if(!persistAll())return;
    $("entryDialog").close();render();toast(id?"Cambios guardados":"Arreglo añadido");
  });
  function deleteEntry(id) { const item=entries.find(e=>e.id===id); if(item&&confirm(`¿Borrar «${item.description}»? Esta acción no se puede deshacer.`)){entries=entries.filter(e=>e.id!==id);persistAll();$("entryDialog").close();render();toast("Arreglo borrado");} }
  $("deleteEntry").addEventListener("click",()=>deleteEntry($("entryId").value));
  $("maintenanceList").addEventListener("click",event=>{const edit=event.target.closest("[data-edit]"),del=event.target.closest("[data-delete]");if(edit){const item=entries.find(e=>e.id===edit.dataset.edit);if(item)openEntry(item);}if(del)deleteEntry(del.dataset.delete);});
  $("filterBar").addEventListener("click",event=>{const chip=event.target.closest("[data-filter]");if(!chip)return;activeFilter=chip.dataset.filter;$("searchInput").value="";render();});
  $("searchInput").addEventListener("input",render); $("clearFilters").addEventListener("click",()=>{activeFilter="Todos";$("searchInput").value="";render();});

  function openVehicle(vehicle=null) {
    $("vehicleForm").reset(); $("vehicleError").textContent=""; $("vehicleId").value=vehicle?.id||""; pendingPhoto=vehicle?.photo||"";
    $("vehicleFormTitle").textContent=vehicle?"Editar vehículo":"Añadir vehículo"; $("vehicleFormEyebrow").textContent=vehicle?"EDITAR FICHA":"NUEVO VEHÍCULO";
    $("vehicleDisplayName").value=vehicle?.name||""; $("vehicleMake").value=vehicle?.make||""; $("vehicleModel").value=vehicle?.model||"";
    $("vehicleVersion").value=vehicle?.version||""; $("vehicleYear").value=vehicle?.year||""; $("vehiclePlateInput").value=vehicle?.plate||""; $("vehicleOdometer").value=vehicle?.odometer??"";
    updatePhotoPreview(); $("deleteVehicle").hidden=!vehicle; $("vehicleDialog").showModal(); $("vehicleDisplayName").focus();
  }
  function updatePhotoPreview() { $("photoPreview").innerHTML=pendingPhoto?`<img src="${pendingPhoto}" alt="Vista previa del vehículo">`:"🚘"; $("removePhotoBtn").hidden=!pendingPhoto; }
  async function compressPhoto(file) {
    if(!file.type.startsWith("image/"))throw new Error("Selecciona un archivo de imagen.");
    const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
    const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=data;});
    const max=900, scale=Math.min(1,max/Math.max(img.width,img.height)); const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height); return canvas.toDataURL("image/jpeg",0.78);
  }
  $("vehiclePhotoInput").addEventListener("change",async event=>{const file=event.target.files?.[0];if(!file)return;try{pendingPhoto=await compressPhoto(file);updatePhotoPreview();}catch{$("vehicleError").textContent="No se pudo procesar la imagen. Prueba con otra foto.";}finally{event.target.value="";}});
  $("removePhotoBtn").addEventListener("click",()=>{pendingPhoto="";updatePhotoPreview();});
  $("closeVehicle").addEventListener("click",()=>$ ("vehicleDialog").close()); $("cancelVehicle").addEventListener("click",()=>$ ("vehicleDialog").close());
  $("vehicleForm").addEventListener("submit",event=>{
    event.preventDefault(); const id=$("vehicleId").value, year=$("vehicleYear").value.trim(), odo=$("vehicleOdometer").value.trim();
    if(year&&(!/^\d{4}$/.test(year)||Number(year)<1886||Number(year)>2100)){$("vehicleError").textContent="Introduce un año válido.";return;}
    if(odo&&(!Number.isSafeInteger(Number(odo))||Number(odo)<0)){$("vehicleError").textContent="Introduce un kilometraje válido.";return;}
    const item=normalizeVehicle({id:id||makeId("vehicle"),name:$("vehicleDisplayName").value,make:$("vehicleMake").value,model:$("vehicleModel").value,version:$("vehicleVersion").value,year,plate:$("vehiclePlateInput").value,odometer:odo?Number(odo):null,photo:pendingPhoto});
    if(!item){$("vehicleError").textContent="Indica al menos un nombre para el vehículo.";return;}
    vehicles=id?vehicles.map(v=>v.id===id?item:v):[...vehicles,item]; activeVehicleId=item.id;
    if(!persistAll())return; $("vehicleDialog").close();$("manageVehiclesDialog").close();activeFilter="Todos";$("searchInput").value="";render();toast(id?"Vehículo actualizado":"Vehículo añadido");
  });
  function renderVehicleManager() {
    $("vehicleManagerList").innerHTML=vehicles.length?vehicles.map(v=>`<div class="vehicle-manager-item"><div class="manager-thumb">${v.photo?`<img src="${v.photo}" alt="">`:"🚘"}</div><div class="manager-copy"><strong>${esc(v.name)}</strong><span>${esc([v.make,v.model,v.year].filter(Boolean).join(" · ")||"Sin detalles")}</span><small>${entries.filter(e=>e.vehicleId===v.id).length} registros</small></div><div class="manager-actions"><button class="mini-btn" type="button" data-select-vehicle="${esc(v.id)}">Abrir</button><button class="mini-btn" type="button" data-edit-vehicle="${esc(v.id)}">Editar</button></div></div>`).join(""):'<div class="empty-state"><strong>Aún no hay vehículos</strong>Añade uno para empezar a guardar mantenimientos.</div>';
  }
  $("manageVehiclesBtn").addEventListener("click",()=>{renderVehicleManager();$("manageVehiclesDialog").showModal();});
  $("closeManageVehicles").addEventListener("click",()=>$ ("manageVehiclesDialog").close());
  $("newVehicleBtn").addEventListener("click",()=>openVehicle());
  $("vehicleManagerList").addEventListener("click",event=>{
    const edit=event.target.closest("[data-edit-vehicle]"),select=event.target.closest("[data-select-vehicle]");
    if(edit){const v=vehicles.find(x=>x.id===edit.dataset.editVehicle);if(v)openVehicle(v);}
    if(select){activeVehicleId=select.dataset.selectVehicle;persistAll();activeFilter="Todos";$("searchInput").value="";$("manageVehiclesDialog").close();render();}
  });
  $("vehicleSelect").addEventListener("change",()=>{activeVehicleId=$("vehicleSelect").value;persistAll();activeFilter="Todos";$("searchInput").value="";render();});
  $("deleteVehicle").addEventListener("click",()=>{
    const id=$("vehicleId").value,v=vehicles.find(x=>x.id===id);if(!v)return;
    const count=entries.filter(e=>e.vehicleId===id).length;
    if(!confirm(`¿Eliminar «${v.name}» y sus ${count} registros de mantenimiento? Esta acción no se puede deshacer.`))return;
    vehicles=vehicles.filter(x=>x.id!==id);entries=entries.filter(e=>e.vehicleId!==id);activeVehicleId=vehicles[0]?.id||"";persistAll();$("vehicleDialog").close();$("manageVehiclesDialog").close();render();toast("Vehículo eliminado");
  });

  function openBackup(){$("backupError").textContent="";$("backupDialog").showModal();}
  $("backupBtn").addEventListener("click",openBackup); $("closeBackup").addEventListener("click",()=>$ ("backupDialog").close());
  $("exportBtn").addEventListener("click",()=>{
    const payload={app:"Mi Garaje",version:3,exportedAt:new Date().toISOString(),activeVehicleId,vehicles,entries};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download=`mi-garaje-copia-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast("Copia descargada");
  });
  $("importInput").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{
      const data=JSON.parse(await file.text());const rawEntries=Array.isArray(data)?data:data?.entries;if(!Array.isArray(rawEntries))throw new Error("invalid");
      const rawVehicles=Array.isArray(data?.vehicles)?data.vehicles:[];
      let importedVehicles=rawVehicles.map(normalizeVehicle);if(importedVehicles.some(v=>!v))throw new Error("invalid");
      if(!importedVehicles.length&&rawEntries.length){const legacy=normalizeVehicle({id:makeId("vehicle"),name:"Vehículo importado"});importedVehicles=[legacy];}
      const fallback=importedVehicles[0]?.id||vehicles[0]?.id||"";
      const importedEntries=rawEntries.map(e=>normalizeEntry(e,fallback));if(importedEntries.some(e=>!e))throw new Error("invalid");
      if(importedEntries.some(e=>!importedVehicles.some(v=>v.id===e.vehicleId)&&!vehicles.some(v=>v.id===e.vehicleId)))throw new Error("invalid");
      if(!confirm(`La copia contiene ${importedVehicles.length} vehículos y ${importedEntries.length} registros. Se combinará con los datos actuales. ¿Continuar?`))return;
      const vm=new Map(vehicles.map(v=>[v.id,v]));importedVehicles.forEach(v=>vm.set(v.id,v));vehicles=[...vm.values()];
      const em=new Map(entries.map(e=>[e.id,e]));importedEntries.forEach(e=>em.set(e.id,e));entries=[...em.values()];
      if(data?.activeVehicleId&&vehicles.some(v=>v.id===data.activeVehicleId))activeVehicleId=data.activeVehicleId;else if(!activeVehicleId)activeVehicleId=vehicles[0]?.id||"";
      if(!persistAll())throw new Error("storage");render();$("backupDialog").close();toast(`Copia importada: ${importedVehicles.length} vehículos y ${importedEntries.length} registros`);
    }catch{$("backupError").textContent="El archivo no es una copia válida de Mi Garaje o contiene datos incompletos.";}
    finally{event.target.value="";}
  });
  $("clearBtn").addEventListener("click",()=>{
    if(confirm("¿Borrar todos los vehículos, fotos y registros guardados en este dispositivo? No se puede deshacer. Exporta una copia antes si quieres conservarlos.")){
      entries=[];vehicles=[];activeVehicleId="";persistAll();render();$("backupDialog").close();toast("Todos los datos borrados");
    }
  });
  function applyTheme(theme) {
    document.documentElement.dataset.theme=theme;$("themeIcon").textContent=theme==="dark"?"☼":"☾";
    $("themeBtn").setAttribute("aria-label",theme==="dark"?"Cambiar a modo claro":"Cambiar a modo oscuro");$("themeColorMeta").content=theme==="dark"?"#17232b":"#f3f5f4";
  }
  const savedTheme=localStorage.getItem(THEME_KEY);applyTheme(savedTheme||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));
  $("themeBtn").addEventListener("click",()=>{const next=document.documentElement.dataset.theme==="dark"?"light":"dark";localStorage.setItem(THEME_KEY,next);applyTheme(next);});
  render();
  if(!vehicles.length){setTimeout(()=>openVehicle(),250);}
  if("serviceWorker" in navigator&&location.protocol!=="file:")addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));
})();
