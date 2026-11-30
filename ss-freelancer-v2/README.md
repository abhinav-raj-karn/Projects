# SS FREELANCER — v2

A static one-page site: plain HTML, CSS and vanilla JavaScript. No packages, no build step, no external requests — it works offline.

## Run it locally

```bash
cd /home/calm/Projects/ss-freelancer-v2
python3 -m http.server 8000
```

Then open **http://localhost:8000**. Opening `index.html` directly also works, but a local server behaves more like a real host.

## File layout

```
index.html                 all page content
assets/css/style.css       styles
assets/js/main.js          menu, active nav, lightbox, form validation
assets/favicon.svg         tab icon
assets/images/*.svg        temporary placeholder artwork
robots.txt / sitemap.xml   SEO files
```

## Draft markers

`<body class="is-draft">` draws an orange dashed outline and a **TODO** badge around every element marked `data-placeholder`. This makes it impossible to miss unfinished content while testing.

Before launch, delete the `is-draft` class from `<body>` in `index.html`, then confirm nothing is left behind:

```bash
grep -R "TODO\|data-placeholder" index.html assets
```

## What to fill in

Search `index.html` for `data-placeholder` / `TODO`. The list is:

| Placeholder | Where | What to do |
|---|---|---|
| WhatsApp number | hero, contact list | Replace `910000000000` in `wa.me` links and the displayed `+91 00000 00000` |
| Phone number | hero, contact list, footer | Replace `+910000000000` in `tel:` links and displayed numbers |
| Email address | contact list, footer | Added `ssfreelancer@zohomail.in` — confirm with owner before launch |
| Hero photo | hero figure | Replace `assets/images/hero-workshop.svg` with a real workshop photo |
| Hero facts | hero | Add real years / projects / sectors, or delete the facts row |
| Products introduction, descriptions, specs | products | Add real materials, sizes, ratings, lead times |
| Process steps | process | Confirm the five steps with the workshop |
| Company story and facts | about | Add founding story, year, team, machinery, certifications |
| Gallery | gallery | Replace six SVGs with real photos; update `data-caption`, `alt` and `data-full` |
| Google Maps embed | contact | Replace `src="about:blank"` on the iframe with the Maps embed URL |
| Workshop address | contact | Add the full address |
| Response time / working hours | contact | Add real details |
| Form backend note | contact | Remove once the form actually sends enquiries |
| Footer contact details | footer | Replace phone/email |
| Social preview image | `<head>` | Replace `og-image.svg` with a real 1200×630 PNG/JPG |
| Canonical / structured data | `<head>` | Confirm URL; add `LocalBusiness` JSON-LD with real name, phone, address, hours |

### Adding real photos

Put them in `assets/images/`. Good targets: hero 1600×1200, products 1200×900, gallery 1600×1200. Export as WebP or compressed JPG (aim for under 200 KB each) and add `loading="lazy"` to anything below the fold. Keep the `width` and `height` attributes on `<img>` to avoid layout shift.

### Wiring the enquiry form

The form currently validates locally and shows a demo message — nothing is sent. To make it live:

1. Choose a destination (a free FormSubmit/Formspree endpoint, or a small PHP mailer if GoDaddy hosting supports PHP).
2. Set `action` and `method="POST"` on `<form id="enquiry-form">`.
3. In `assets/js/main.js`, replace the final demo `status.textContent = ...` line with `form.submit()`.
4. Remove the `data-placeholder` note under the form.
5. Test a real submission and confirm the email arrives (check spam too).

The hidden `website` field is a honeypot — leave it in place to reduce spam.

## Launch checklist

- [ ] No `is-draft` class, no `TODO` or `data-placeholder` left
- [ ] Every phone/WhatsApp link tested on a phone
- [ ] Enquiry form sends and the owner receives it
- [ ] Google Maps embed shows the correct workshop
- [ ] Checked at 360px, 768px and desktop widths
- [ ] Images compressed; page loads fast on mobile data
- [ ] HTTPS works and `www` / non-`www` both resolve
- [ ] `sitemap.xml` URL confirmed

## Deployment later

These are plain static files: upload the **contents** of this folder (not the folder itself) to the web root, e.g. `public_html`, on GoDaddy cPanel hosting. Nothing needs compiling. If only Website Builder is available on the account, a basic hosting plan is needed to use this custom site.
