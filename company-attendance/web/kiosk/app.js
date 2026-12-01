/* Kiosk logic: capture on demand, never a live preview.
 *
 * The camera is opened only when a punch is requested, then released after
 * idle time. On the AMD E1 this keeps CPU usage at ~0 between punches, which
 * is the entire reason the hardware budget works.
 */

const $ = (id) => document.getElementById(id);
const video = $("video");
const canvas = $("canvas");
const ctx = canvas.getContext("2d");

const state = {
  stream: null,
  busy: false,
  idleTimer: null,
  hideTimer: null,
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function setStatus(text) {
  $("status").textContent = text || "";
}

function showPanel(which) {
  $("idle").classList.toggle("hidden", which !== "idle");
  $("result").classList.toggle("hidden", which !== "result");
  $("pinPanel").classList.toggle("hidden", which !== "pin");
}

/* ---------- camera ---------- */

async function ensureStream() {
  if (state.stream) return state.stream;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("This browser cannot access the camera");
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      width: { ideal: 640 },
      height: { ideal: 480 },
      facingMode: "user",
    },
  });
  video.srcObject = stream;
  await video.play();
  await sleep(700); // let auto-exposure settle before the first frame
  state.stream = stream;
  return stream;
}

function releaseStream() {
  if (!state.stream) return;
  state.stream.getTracks().forEach((t) => t.stop());
  state.stream = null;
  video.srcObject = null;
}

function scheduleIdleRelease() {
  clearTimeout(state.idleTimer);
  state.idleTimer = setTimeout(releaseStream, 60000);
}

function grabFrame() {
  const w = video.videoWidth || 640;
  const h = video.videoHeight || 480;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  ctx.drawImage(video, 0, 0, w, h);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
}

/* ---------- results ---------- */

function renderResult(data) {
  const { status, name, message, direction, ts, score } = data;

  const panel = $("result");
  panel.className = "result";

  let badge = "Notice";
  if (status === "ok" && direction === "IN") { panel.classList.add("ok"); badge = "Checked In"; }
  else if (status === "ok" && direction === "OUT") { panel.classList.add("out"); badge = "Checked Out"; }
  else if (status === "cooldown") { panel.classList.add("warn"); badge = "Already Recorded"; }
  else { panel.classList.add("bad"); badge = "Try Again"; }

  $("resultBadge").textContent = badge;
  $("resultName").textContent = name || "";
  $("resultName").classList.toggle("hidden", !name);

  let msg = message || "";
  if (status === "ok" && ts) {
    msg = ts.slice(11, 16) + " • " + msg;
  }
  $("resultMessage").textContent = msg;

  const meta = [];
  if (status === "ok" && typeof score === "number") meta.push("match " + score.toFixed(2));
  $("resultMeta").textContent = meta.join("  ·  ");

  showPanel("result");
  setStatus("");

  clearTimeout(state.hideTimer);
  state.hideTimer = setTimeout(
    () => {
      showPanel("idle");
      $("punchBtn").focus();
    },
    status === "ok" || status === "cooldown" ? 4000 : 6000,
  );
}

/* ---------- punch ---------- */

async function punch() {
  if (state.busy) return;
  state.busy = true;
  setStatus("Starting camera…");

  try {
    await ensureStream();
    let last = { status: "unknown", message: "Camera failed" };

    // Send up to 3 frames: a rejected (blurry/dark/moved) frame is retried
    // rather than failing the person outright.
    for (let i = 0; i < 3; i++) {
      setStatus(i === 0 ? "Look at the camera…" : "Hold still, trying again…");
      const blob = await grabFrame();
      if (!blob) break;

      const form = new FormData();
      form.append("file", blob, "frame.jpg");

      const res = await fetch("/api/v1/punch", { method: "POST", body: form });
      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        last = { status: "unknown", message: detail.detail || "Server error" };
        break;
      }
      last = await res.json();
      if (last.status !== "retry") break;
      await sleep(350);
    }

    renderResult(last);
  } catch (err) {
    renderResult({
      status: "unknown",
      message: "Camera unavailable — use code and PIN",
    });
    setStatus(String(err.message || err));
  } finally {
    state.busy = false;
    setStatus("");
    scheduleIdleRelease();
  }
}

/* ---------- PIN fallback ---------- */

function openPin() {
  clearTimeout(state.hideTimer);
  showPanel("pin");
  $("pinHint").textContent = "";
  $("pinCode").value = "";
  $("pinValue").value = "";
  $("pinCode").focus();
}

async function submitPin() {
  const code = $("pinCode").value.trim();
  const pin = $("pinValue").value.trim();
  if (!code || !pin) {
    $("pinHint").textContent = "Enter both code and PIN";
    return;
  }
  try {
    const res = await fetch("/api/v1/punch/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, pin }),
    });
    const data = await res.json();
    if (data.status === "ok" || data.status === "cooldown") {
      renderResult(data);
    } else {
      $("pinHint").textContent = data.message || "Could not verify";
      $("pinValue").value = "";
      $("pinValue").focus();
    }
  } catch {
    $("pinHint").textContent = "Server unreachable";
  }
}

/* ---------- clock + wiring ---------- */

function tick() {
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

setInterval(tick, 1000);
tick();

$("punchBtn").addEventListener("click", punch);
$("pinToggle").addEventListener("click", openPin);
$("pinCancel").addEventListener("click", () => {
  showPanel("idle");
  $("punchBtn").focus();
});
$("pinSubmit").addEventListener("click", submitPin);
$("pinValue").addEventListener("keydown", (e) => {
  if (e.key === "Enter") submitPin();
});
$("pinCode").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("pinValue").focus();
});

document.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.code === "Space" || e.code === "Enter") {
    e.preventDefault();
    if ($("result").classList.contains("hidden")) punch();
  }
  if (e.key === "Escape") {
    showPanel("idle");
    $("punchBtn").focus();
  }
});

// Warm the camera permission prompt at startup so the first punch is not slow.
window.addEventListener("load", () => {
  setStatus("Ready");
  $("punchBtn").focus();
});
