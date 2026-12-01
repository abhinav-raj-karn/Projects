/* Admin console. No framework, no build step: it loads on the E1 too. */

const $ = (id) => document.getElementById(id);
const tokenInput = $("token");

tokenInput.value = localStorage.getItem("attendance_token") || "";

function setAuth(locked) {
  $("authBanner").classList.toggle("hidden", !locked);
  if (locked) {
    tokenInput.focus();
    tokenInput.select();
  }
}

function showToast(text) {
  const t = $("toast");
  t.textContent = text;
  t.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => t.classList.add("hidden"), 3000);
}

async function api(path, opts = {}) {
  const headers = Object.assign({}, opts.headers || {});
  headers["X-Admin-Token"] = tokenInput.value;
  const res = await fetch("/api/v1/admin" + path, { ...opts, headers });
  if (res.status === 401) {
    setAuth(true);
    showToast("Admin token required");
    throw new Error("unauthorized");
  }
  if (!res.ok) {
    let detail = res.statusText;
    try { detail = (await res.json()).detail || detail; } catch {}
    throw new Error(detail);
  }
  setAuth(false);
  return res.status === 204 ? null : res.json();
}

/* ---------- tabs ---------- */

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((p) => p.classList.add("hidden"));
    tab.classList.add("active");
    $("tab-" + tab.dataset.tab).classList.remove("hidden");
    if (tab.dataset.tab === "today") loadPunches();
    if (tab.dataset.tab === "employees") loadEmployees();
    if (tab.dataset.tab === "report") loadReport();
  });
});

$("saveToken").addEventListener("click", async () => {
  const candidate = tokenInput.value.trim();
  tokenInput.value = candidate;
  try {
    // Verify before storing: a rejected token must not be remembered.
    await api("/employees");
    localStorage.setItem("attendance_token", candidate);
    setAuth(false);
    showToast("Token saved — console unlocked");
    loadPunches();
  } catch {
    localStorage.removeItem("attendance_token");
    showToast("That token was rejected. Check config.toml");
  }
});

/* ---------- punches ---------- */

async function loadPunches() {
  const date = $("punchDate").value;
  const list = $("punchList");
  try {
    const rows = await api("/punches" + (date ? "?day=" + date : ""));
    if (!rows.length) {
      list.innerHTML = '<p class="muted">No punches for this day.</p>';
      return;
    }
    list.innerHTML = `<table><thead><tr>
        <th>Time</th><th>Code</th><th>Name</th><th>Direction</th><th>Source</th><th>Match</th>
      </tr></thead><tbody>${rows
        .map(
          (r) => `<tr>
          <td>${r.time}</td><td>${r.code}</td><td>${r.name}</td>
          <td><span class="tag ${r.direction === "IN" ? "in" : "out"}">${r.direction || "-"}</span></td>
          <td>${r.source === "face" ? "face" : `<span class="tag pin">${r.source}</span>`}</td>
          <td>${r.score ?? ""}</td>
        </tr>`,
        )
        .join("")}</tbody></table>`;
  } catch {
    list.innerHTML = '<p class="muted">Could not load punches. Check the admin token.</p>';
  }
}

$("refreshPunches").addEventListener("click", loadPunches);

/* ---------- employees ---------- */

async function loadEmployees() {
  const body = $("empTable").querySelector("tbody");
  try {
    const emps = await api("/employees");
    body.innerHTML = emps
      .map(
        (e) => `<tr>
        <td>${e.code}</td><td>${e.name}</td>
        <td>${e.templates}</td>
        <td>${e.active ? "yes" : "no"}</td>
        <td>
          <input type="file" accept="image/*" multiple data-enroll="${e.id}" />
          <button class="small" data-upload="${e.id}">Upload</button>
        </td>
      </tr>`,
      )
      .join("");
  } catch {
    body.innerHTML = "";
  }
}

$("refreshEmployees").addEventListener("click", loadEmployees);

$("addForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const body = {
    code: $("newCode").value.trim(),
    name: $("newName").value.trim(),
    pin: $("newPin").value.trim() || null,
  };
  try {
    const emp = await api("/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    $("addMsg").textContent = `Added ${emp.code}`;
    $("newCode").value = $("newName").value = $("newPin").value = "";
    loadEmployees();
  } catch (err) {
    $("addMsg").textContent = String(err.message);
  }
});

$("empTable").addEventListener("click", async (ev) => {
  const btn = ev.target.closest("[data-upload]");
  if (!btn) return;
  const id = btn.dataset.upload;
  const input = document.querySelector(`[data-enroll="${id}"]`);
  if (!input.files.length) {
    showToast("Choose photo files first");
    return;
  }
  const form = new FormData();
  for (const f of input.files) form.append("files", f);
  btn.disabled = true;
  try {
    const res = await api(`/employees/${id}/enroll`, { method: "POST", body: form });
    showToast(`Accepted ${res.accepted}, rejected ${res.rejected}`);
    console.log(res.messages);
    loadEmployees();
  } catch (err) {
    showToast(String(err.message));
  } finally {
    btn.disabled = false;
  }
});

/* ---------- report ---------- */

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

async function loadReport() {
  const month = $("reportMonth").value || currentMonth();
  const [year, mon] = month.split("-").map(Number);
  const body = $("reportTable").querySelector("tbody");
  try {
    const rows = await api(`/report?year=${year}&month=${mon}`);
    const present = rows.filter((r) => r.status === "present").length;
    const absent = rows.filter((r) => r.status === "absent").length;
    $("reportSummary").textContent = `${rows.length} employee-days · ${present} present · ${absent} absent`;
    body.innerHTML = rows
      .map(
        (r) => `<tr>
        <td>${r.code}</td><td>${r.name}</td><td>${r.date}</td>
        <td>${r.first_in}</td><td>${r.last_out}</td>
        <td>${r.worked_hours}</td><td>${r.late_minutes || ""}</td>
        <td><span class="tag ${r.status}">${r.status.replace("_", " ")}</span></td>
      </tr>`,
      )
      .join("");
  } catch {
    body.innerHTML = "";
  }
}

$("loadReport").addEventListener("click", loadReport);

$("downloadCsv").addEventListener("click", async () => {
  const month = $("reportMonth").value || currentMonth();
  const [year, mon] = month.split("-").map(Number);
  const res = await fetch(`/api/v1/admin/report.csv?year=${year}&month=${mon}`, {
    headers: { "X-Admin-Token": tokenInput.value },
  });
  if (!res.ok) {
    showToast("Download failed (token?)");
    return;
  }
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `attendance-${month}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
});

/* ---------- boot ---------- */

$("punchDate").value = "";
$("reportMonth").value = currentMonth();
if (tokenInput.value) {
  loadPunches();
} else {
  setAuth(true);
}
