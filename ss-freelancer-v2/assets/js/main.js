/* S.S FREELANCER — v2 interactions. Vanilla JS, no dependencies. */
(function () {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  /* ---- Footer year ---- */
  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---- Header shadow on scroll ---- */
  const header = $("#site-header");
  if (header) {
    const updateHeader = () => header.classList.toggle("scrolled", window.scrollY > 8);
    window.addEventListener("scroll", updateHeader, { passive: true });
    updateHeader();
  }

  /* ---- Mobile navigation ---- */
  const menuButton = $(".menu-toggle");
  const nav = $("#primary-nav");

  if (menuButton && nav) {
    const setMenu = (open) => {
      nav.classList.toggle("open", open);
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    };

    menuButton.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
    $$("a", nav).forEach((link) => link.addEventListener("click", () => setMenu(false)));

    document.addEventListener("click", (event) => {
      if (nav.classList.contains("open") && header && !header.contains(event.target)) setMenu(false);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && nav.classList.contains("open")) {
        setMenu(false);
        menuButton.focus();
      }
    });
  }

  /* ---- Highlight the section being viewed ---- */
  const navLinks = $$(".nav > a");
  const watched = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window && watched.length) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => {
          link.classList.toggle("active", link.getAttribute("href") === "#" + entry.target.id);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    watched.forEach((section) => observer.observe(section));
  }

  /* ---- Product enquiry buttons prefill the form ---- */
  const interest = $("#interest");
  const message = $("#message");
  const contact = $("#contact");

  $$("[data-enquire]").forEach((button) => {
    button.addEventListener("click", () => {
      if (interest) interest.value = button.dataset.enquire;
      if (contact) contact.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start"
      });
      if (message) message.focus({ preventScroll: true });
    });
  });

  /* ---- Gallery lightbox ---- */
  const galleryItems = $$(".gallery-item");
  const lightbox = $("#lightbox");

  if (galleryItems.length && lightbox) {
    const lightboxImage = $("#lightbox-image");
    const lightboxCaption = $("#lightbox-caption");
    const closeButton = $(".lightbox-close", lightbox);
    let current = 0;
    let opener = null;

    const render = () => {
      const item = galleryItems[current];
      const thumb = $("img", item);
      lightboxImage.src = item.dataset.full;
      lightboxImage.alt = (thumb.alt || "").replace(/^Placeholder:\s*/i, "") || "Enlarged photo";
      lightboxCaption.textContent = item.dataset.caption || "";
    };

    const open = (index, trigger) => {
      current = index;
      opener = trigger;
      render();
      lightbox.hidden = false;
      document.body.classList.add("lightbox-open");
      if (closeButton) closeButton.focus();
    };

    const close = () => {
      lightbox.hidden = true;
      document.body.classList.remove("lightbox-open");
      if (opener) opener.focus();
    };

    const step = (direction) => {
      current = (current + direction + galleryItems.length) % galleryItems.length;
      render();
    };

    galleryItems.forEach((item, index) => item.addEventListener("click", () => open(index, item)));
    if (closeButton) closeButton.addEventListener("click", close);
    const prev = $(".lightbox-prev", lightbox);
    const next = $(".lightbox-next", lightbox);
    if (prev) prev.addEventListener("click", () => step(-1));
    if (next) next.addEventListener("click", () => step(1));

    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) close();
    });

    document.addEventListener("keydown", (event) => {
      if (lightbox.hidden) return;
      if (event.key === "Escape") close();
      else if (event.key === "ArrowLeft") step(-1);
      else if (event.key === "ArrowRight") step(1);
    });

    lightbox.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const buttons = $$("button", lightbox);
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  /* ---- Enquiry form: validation only until a backend is connected ---- */
  const form = $("#enquiry-form");
  const status = $("#form-status");

  if (form) {
    const rules = {
      name: {
        element: $("#name", form),
        check: (value) => value.trim().length >= 2 || "Please enter your name."
      },
      phone: {
        element: $("#phone", form),
        check: (value) => (value.replace(/\D/g, "").length >= 7) || "Please enter a valid phone number."
      },
      email: {
        element: $("#email", form),
        check: (value) => !value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || "Please enter a valid email address."
      },
      message: {
        element: $("#message", form),
        check: (value) => value.trim().length >= 10 || "Please describe your requirement (at least 10 characters)."
      }
    };

    const consent = $("#consent", form);
    const honeypot = form.elements.website;

    const clearError = (element) => {
      if (!element) return;
      const wrapper = element.closest(".field");
      const error = document.getElementById(element.id + "-error");
      if (wrapper) wrapper.classList.remove("invalid");
      if (error) error.textContent = "";
      element.removeAttribute("aria-invalid");
    };

    const setError = (element, text) => {
      const wrapper = element.closest(".field");
      const error = document.getElementById(element.id + "-error");
      if (wrapper) wrapper.classList.add("invalid");
      if (error) error.textContent = text;
      element.setAttribute("aria-invalid", "true");
    };

    Object.keys(rules).forEach((key) => {
      const element = rules[key].element;
      if (!element) return;
      element.addEventListener("input", () => clearError(element));
      element.addEventListener("blur", () => {
        const result = rules[key].check(element.value);
        if (result === true) clearError(element);
      });
    });

    if (consent) consent.addEventListener("change", () => clearError(consent));

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      if (honeypot && honeypot.value) {
        if (status) {
          status.classList.add("error");
          status.textContent = "Enquiry could not be submitted.";
        }
        return;
      }

      let firstInvalid = null;
      Object.keys(rules).forEach((key) => {
        const { element, check } = rules[key];
        if (!element) return;
        const result = check(element.value);
        if (result === true) clearError(element);
        else {
          setError(element, result);
          if (!firstInvalid) firstInvalid = element;
        }
      });

      if (!consent || !consent.checked) {
        setError(consent, "Please confirm you agree to be contacted.");
        if (!firstInvalid) firstInvalid = consent;
      }

      if (firstInvalid) {
        if (status) {
          status.classList.add("error");
          status.textContent = "Please check the highlighted fields.";
        }
        firstInvalid.focus();
        return;
      }

      if (status) {
        status.classList.remove("error");
        status.textContent = "Looks good — this is a local demo. Connect a form service before launch.";
      }
    });
  }
})();
