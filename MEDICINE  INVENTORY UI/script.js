const STORAGE_KEY = "meditrack_medicines_v1";

let medicines = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let editingId = null;

const $ = id => document.getElementById(id);

const todayISO = () => {
  const d = new Date();
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate()
  ).toISOString().slice(0, 10);
};

const escapeHTML = value =>
  String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));

const save = () =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify(medicines));

const daysUntil = date =>
  Math.ceil(
    (new Date(date + "T00:00:00") -
    new Date(todayISO() + "T00:00:00")) / 86400000
  );

const expiryStatus = medicine => {
  const days = daysUntil(medicine.expiryDate);

  if (days < 0)
    return { label: "Expired", cls: "expired", days };

  if (days <= 30)
    return { label: "Nearing expiry", cls: "near", days };

  return { label: "Safe / Not near expiry", cls: "safe", days };
};

const stockStatus = medicine =>
  Number(medicine.quantity) <= 10
    ? { label: "Low stock", cls: "low" }
    : { label: "In stock", cls: "normal" };


// PAGE NAVIGATION

function showPage(page) {
  document.querySelectorAll(".page").forEach(section => {
    section.classList.toggle("active", section.id === page);
  });

  document.querySelectorAll(".nav-link").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  const titles = {
    dashboard: "Dashboard",
    registration: "Medicine Registration",
    inventory: "Inventory Management",
    expiry: "Expiry Date Monitoring",
    reports: "Reports"
  };

  $("pageTitle").textContent = titles[page] || "Dashboard";

  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.go));
});

$("today").textContent = new Date().toLocaleDateString("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric"
});


// MODULE 1: MEDICINE REGISTRATION

function clearForm() {
  $("medicineForm").reset();
  editingId = null;
  $("formHeading").textContent = "Add medicine details";
  $("submitBtn").textContent = "Save medicine";
  $("formMessage").textContent = "";
}

$("clearBtn").addEventListener("click", clearForm);

$("medicineForm").addEventListener("submit", event => {
  event.preventDefault();

  const record = {
    name: $("medicineName").value.trim(),
    medicineId: $("medicineId").value.trim(),
    batchNumber: $("batchNumber").value.trim(),
    quantity: Number($("quantity").value),
    manufacturingDate: $("manufacturingDate").value,
    expiryDate: $("expiryDate").value
  };

  if (record.manufacturingDate > record.expiryDate) {
    $("formMessage").style.color = "#c44242";
    $("formMessage").textContent =
      "Expiry date must be after manufacturing date.";
    return;
  }

  const duplicate = medicines.some(m =>
    m.medicineId.toLowerCase() === record.medicineId.toLowerCase()
    && m.id !== editingId
  );

  if (duplicate) {
    $("formMessage").style.color = "#c44242";
    $("formMessage").textContent =
      "This Medicine ID already exists.";
    return;
  }

  if (editingId) {
    medicines = medicines.map(m =>
      m.id === editingId ? { ...record, id: editingId } : m
    );

    $("formMessage").textContent =
      "Medicine record updated successfully.";
  } else {
    record.id = crypto.randomUUID
      ? crypto.randomUUID()
      : String(Date.now());

    medicines.push(record);

    $("formMessage").textContent =
      "Medicine registered successfully.";
  }

  save();
  clearForm();
  renderAll();
  showPage("registration");
});

function renderRegistrationOutput() {
  const latest = medicines[medicines.length - 1];

  $("registrationOutput").innerHTML = latest
    ? `<strong>${escapeHTML(latest.name)}</strong>
       (ID: ${escapeHTML(latest.medicineId)})
       · Batch ${escapeHTML(latest.batchNumber)}
       · Quantity ${latest.quantity}
       · Manufactured ${latest.manufacturingDate}
       · Expires ${latest.expiryDate}`
    : "No medicine has been registered yet.";
}


// MODULE 2: INVENTORY MANAGEMENT

function editMedicine(id) {
  const m = medicines.find(item => item.id === id);
  if (!m) return;

  editingId = id;

  $("medicineName").value = m.name;
  $("medicineId").value = m.medicineId;
  $("batchNumber").value = m.batchNumber;
  $("quantity").value = m.quantity;
  $("manufacturingDate").value = m.manufacturingDate;
  $("expiryDate").value = m.expiryDate;

  $("formHeading").textContent = "Update medicine details";
  $("submitBtn").textContent = "Update medicine";

  showPage("registration");
}

function deleteMedicine(id) {
  const m = medicines.find(item => item.id === id);

  if (!m || !confirm(`Delete ${m.name} from inventory?`))
    return;

  medicines = medicines.filter(item => item.id !== id);

  save();
  renderAll();
}

function renderInventory() {
  const query = $("searchInput").value.trim().toLowerCase();

  const rows = medicines.filter(m =>
    [m.name, m.medicineId, m.batchNumber].some(v =>
      v.toLowerCase().includes(query)
    )
  );

  $("inventoryRows").innerHTML = rows.map(m => {
    const s = stockStatus(m);

    return `
      <tr>
        <td><strong>${escapeHTML(m.name)}</strong></td>
        <td>${escapeHTML(m.medicineId)}<br>
            ${escapeHTML(m.batchNumber)}</td>
        <td>${m.quantity}</td>
        <td>${m.expiryDate}</td>
        <td><span class="pill ${s.cls}">${s.label}</span></td>
        <td>
          <button class="action-btn" data-edit="${m.id}">Edit</button>
          <button class="action-btn delete" data-delete="${m.id}">
            Delete
          </button>
        </td>
      </tr>
    `;
  }).join("");

  $("inventoryEmpty").hidden = rows.length > 0;

  $("inventoryRows").querySelectorAll("[data-edit]").forEach(button => {
    button.addEventListener("click", () =>
      editMedicine(button.dataset.edit)
    );
  });

  $("inventoryRows").querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () =>
      deleteMedicine(button.dataset.delete)
    );
  });

  const low = medicines.filter(m => Number(m.quantity) <= 10).length;

  $("inventoryOutput").textContent =
    `${medicines.length} medicine records · ` +
    `${medicines.reduce((sum, m) => sum + Number(m.quantity), 0)} total units · ` +
    `${low} low-stock items.`;
}

$("searchInput").addEventListener("input", renderInventory);


// MODULE 3: EXPIRY DATE MONITORING

function renderExpiry() {
  const sorted = [...medicines].sort((a, b) =>
    a.expiryDate.localeCompare(b.expiryDate)
  );

  $("expiryRows").innerHTML = sorted.map(m => {
    const s = expiryStatus(m);

    const remaining = s.days < 0
      ? `${Math.abs(s.days)} day(s) ago`
      : s.days === 0
        ? "Expires today"
        : `${s.days} day(s)`;

    return `
      <tr>
        <td><strong>${escapeHTML(m.name)}</strong></td>
        <td>${escapeHTML(m.batchNumber)}</td>
        <td>${m.expiryDate}</td>
        <td>${remaining}</td>
        <td><span class="pill ${s.cls}">${s.label}</span></td>
      </tr>
    `;
  }).join("");

  $("expiryEmpty").hidden = sorted.length > 0;

  const expired = sorted.filter(m =>
    expiryStatus(m).cls === "expired"
  ).length;

  const near = sorted.filter(m =>
    expiryStatus(m).cls === "near"
  ).length;

  const safe = sorted.length - expired - near;

  $("expiryOutput").textContent =
    `Safe: ${safe} · Nearing expiry: ${near} · Expired: ${expired}.`;
}


// DASHBOARD

function renderDashboard() {
  const expired = medicines.filter(m =>
    expiryStatus(m).cls === "expired"
  ).length;

  const near = medicines.filter(m =>
    expiryStatus(m).cls === "near"
  ).length;

  $("totalCount").textContent = medicines.length;

  $("stockCount").textContent = medicines.reduce(
    (sum, m) => sum + Number(m.quantity), 0
  );

  $("nearCount").textContent = near;
  $("expiredCount").textContent = expired;

  const recent = [...medicines].slice(-5).reverse();

  $("recentRows").innerHTML = recent.map(m => {
    const status = expiryStatus(m);

    return `
      <tr>
        <td>${escapeHTML(m.name)}</td>
        <td>${escapeHTML(m.medicineId)}</td>
        <td>${m.quantity}</td>
        <td>${m.expiryDate}</td>
        <td><span class="pill ${status.cls}">${status.label}</span></td>
      </tr>
    `;
  }).join("");

  $("recentEmpty").hidden = recent.length > 0;
}


// REPORTS

function renderReports() {
  const units = medicines.reduce(
    (sum, m) => sum + Number(m.quantity), 0
  );

  const low = medicines.filter(m =>
    Number(m.quantity) <= 10
  ).length;

  const alerts = medicines.filter(m =>
    expiryStatus(m).cls !== "safe"
  ).length;

  $("reportTotal").textContent = medicines.length;
  $("reportUnits").textContent = units;
  $("reportLow").textContent = low;
  $("reportAlerts").textContent = alerts;

  $("reportDetails").innerHTML = `
    <strong>Inventory summary</strong><br>
    Registered medicine records: ${medicines.length}<br>
    Total units available: ${units}<br>
    Low-stock medicines: ${low}<br>
    Medicines requiring expiry attention: ${alerts}
  `;
}


// UPDATE ALL MODULES

function renderAll() {
  renderDashboard();
  renderInventory();
  renderExpiry();
  renderRegistrationOutput();
  renderReports();
}

$("printBtn").addEventListener("click", () => window.print());

renderAll();