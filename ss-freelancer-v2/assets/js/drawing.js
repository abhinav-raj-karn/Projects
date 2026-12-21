/* S S FREELANCER — multi-step drawing form. Vanilla JS, no dependencies. */
(function () {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const form = $("#drawing-form");
  if (!form) return;

  const steps = $$(".wizard-step", form);
  const stepItems = $$(".wizard-steps li");
  const progress = $("#wizard-progress-fill");
  const prevButton = $("#wizard-prev");
  const nextButton = $("#wizard-next");
  const submitButton = $("#wizard-submit");
  const status = $("#drawing-status");
  const fileInput = $("#draw-file");
  const consent = $("#draw-consent");
  const honeypot = $("[name='_honey']", form);
  const endpoint = form.dataset.endpoint;
  const nextField = $("[name='_next']", form);
  const replyTo = $("#draw-replyto");

  let current = 0;
  let fallbackAttempted = false;

  const validators = {
    "draw-name": (value) => value.trim().length >= 2 || "Please enter your name.",
    "draw-phone": (value) => value.replace(/\D/g, "").length >= 7 || "Please enter a valid phone number.",
    "draw-email": (value) => !value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || "Please enter a valid email address.",
    "draw-material": (value) => value.trim().length >= 2 || "Please tell us the material.",
    "draw-requirements": (value) => value.trim().length >= 10 || "Please add a few details (at least 10 characters)."
  };

  const stepFields = [
    ["draw-name", "draw-phone", "draw-email"],
    ["draw-material", "draw-requirements"],
    [],
    []
  ];

  const setError = (input, message) => {
    const wrapper = input.closest(".field");
    const error = document.getElementById(input.id + "-error");
    if (wrapper) wrapper.classList.add("invalid");
    if (error) error.textContent = message;
    input.setAttribute("aria-invalid", "true");
  };

  const clearError = (input) => {
    if (!input) return;
    const wrapper = input.closest(".field");
    const error = document.getElementById(input.id + "-error");
    if (wrapper) wrapper.classList.remove("invalid");
    if (error) error.textContent = "";
    input.removeAttribute("aria-invalid");
  };

  const validateFile = () => {
    const file = fileInput && fileInput.files[0];
    if (!file) return "Please attach your drawing.";
    if (file.size > 10 * 1024 * 1024) return "The file must be under 10 MB.";
    const extension = file.name.split(".").pop().toLowerCase();
    const allowed = ["pdf", "jpg", "jpeg", "png", "dwg", "dxf", "zip"];
    if (!allowed.includes(extension)) return "Use a PDF, image, DWG, DXF or ZIP file.";
    return true;
  };

  const validateStep = (index, focus = true) => {
    let valid = true;
    let firstInvalid = null;

    stepFields[index].forEach((id) => {
      const input = document.getElementById(id);
      if (!input || !validators[id]) return;
      const result = validators[id](input.value);
      if (result === true) clearError(input);
      else {
        setError(input, result);
        valid = false;
        if (!firstInvalid) firstInvalid = input;
      }
    });

    if (index === 2) {
      const result = validateFile();
      if (result === true) clearError(fileInput);
      else {
        setError(fileInput, result);
        valid = false;
        firstInvalid = fileInput;
      }
    }

    if (index === 3) {
      if (consent && consent.checked) clearError(consent);
      else {
        setError(consent, "Please confirm you agree to be contacted.");
        valid = false;
        firstInvalid = consent;
      }
    }

    if (!valid && focus && firstInvalid) firstInvalid.focus();
    return valid;
  };

  const valueOf = (id) => {
    const element = document.getElementById(id);
    return element && element.value.trim() ? element.value.trim() : "—";
  };

  const fillReview = () => {
    const file = fileInput && fileInput.files[0];
    const values = {
      "review-name": valueOf("draw-name"),
      "review-phone": valueOf("draw-phone"),
      "review-email": valueOf("draw-email"),
      "review-category": valueOf("draw-category"),
      "review-material": valueOf("draw-material"),
      "review-quantity": valueOf("draw-quantity"),
      "review-requirements": valueOf("draw-requirements"),
      "review-file": file ? file.name : "—"
    };
    Object.keys(values).forEach((id) => {
      const element = document.getElementById(id);
      if (element) element.textContent = values[id];
    });
    if (replyTo) replyTo.value = valueOf("draw-email") === "—" ? "" : valueOf("draw-email");
  };

  const goTo = (index) => {
    current = Math.max(0, Math.min(steps.length - 1, index));

    steps.forEach((step, i) => step.classList.toggle("is-active", i === current));
    stepItems.forEach((item, i) => {
      item.classList.toggle("is-active", i === current);
      item.classList.toggle("is-done", i < current);
    });

    if (progress) progress.style.width = ((current + 1) / steps.length) * 100 + "%";
    if (prevButton) prevButton.hidden = current === 0;
    if (nextButton) nextButton.hidden = current === steps.length - 1;
    if (submitButton) submitButton.hidden = current !== steps.length - 1;

    if (current === steps.length - 1) fillReview();

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    steps[current].scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  };

  Object.keys(validators).forEach((id) => {
    const input = document.getElementById(id);
    if (!input) return;
    input.addEventListener("input", () => clearError(input));
    input.addEventListener("blur", () => {
      const result = validators[id](input.value);
      if (result === true) clearError(input);
    });
  });

  if (fileInput) fileInput.addEventListener("change", () => clearError(fileInput));
  if (consent) consent.addEventListener("change", () => clearError(consent));

  if (nextButton) {
    nextButton.addEventListener("click", () => {
      if (validateStep(current)) goTo(current + 1);
    });
  }

  if (prevButton) {
    prevButton.addEventListener("click", () => goTo(current - 1));
  }

  const setBusy = (busy) => {
    form.setAttribute("aria-busy", String(busy));
    if (!submitButton) return;
    submitButton.disabled = busy;
    submitButton.textContent = busy ? "Sending…" : "Send drawing →";
    if (nextButton) nextButton.disabled = busy;
    if (prevButton) prevButton.disabled = busy;
  };

  const setNextUrl = () => {
    if (!nextField) return;
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("sent", "1");
    nextField.value = url.toString();
  };

  const sentParams = new URLSearchParams(window.location.search);
  if (sentParams.get("sent") === "1") {
    if (status) {
      status.classList.remove("error");
      status.textContent = "Thanks — your drawing has been sent. We'll be in touch within 1–2 working days.";
    }
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (window.location.protocol === "file:") {
      if (status) {
        status.classList.add("error");
        status.textContent = "Open this page through the local server (http://localhost:8000), then try again.";
      }
      return;
    }

    if (honeypot && honeypot.value) {
      if (status) {
        status.classList.add("error");
        status.textContent = "Drawing could not be submitted.";
      }
      return;
    }

    for (let index = 0; index < steps.length - 1; index += 1) {
      if (!validateStep(index, false)) {
        goTo(index);
        validateStep(index, true);
        if (status) {
          status.classList.add("error");
          status.textContent = "Please check the highlighted fields.";
        }
        return;
      }
    }

    if (!validateStep(steps.length - 1)) {
      if (status) {
        status.classList.add("error");
        status.textContent = "Please confirm you agree to be contacted.";
      }
      return;
    }

    if (!endpoint) {
      if (status) {
        status.classList.add("error");
        status.textContent = "Drawing service is unavailable. Please WhatsApp or email us instead.";
      }
      return;
    }

    fillReview();
    setBusy(true);
    if (status) {
      status.classList.remove("error");
      status.textContent = "Sending your drawing…";
    }

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new FormData(form)
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok || result.success === false || result.success === "false") {
        throw new Error(result.message || "The drawing service rejected the submission.");
      }

      form.reset();
      Object.keys(validators).forEach((id) => clearError(document.getElementById(id)));
      clearError(fileInput);
      clearError(consent);
      goTo(0);

      if (status) {
        status.classList.remove("error");
        status.textContent = "Thanks — your drawing has been sent. We'll be in touch within 1–2 working days.";
      }
    } catch (error) {
      console.warn("AJAX drawing submission failed; trying a normal form submission:", error);

      if (!fallbackAttempted && window.location.protocol !== "file:") {
        fallbackAttempted = true;
        setNextUrl();
        form.submit();
        return;
      }

      if (status) {
        status.classList.add("error");
        status.textContent = "Couldn't send right now. Please try again or WhatsApp +91 91555 01444.";
      }
      console.error("Drawing submission failed:", error);
    } finally {
      setBusy(false);
    }
  });

  goTo(0);
})();
