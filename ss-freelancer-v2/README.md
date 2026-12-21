# S S FREELANCER — v2

A static one-page site: plain HTML, CSS and vanilla JavaScript. No packages and no build step. The page works offline; the enquiry form uses FormSubmit, so sending needs an internet connection and a one-time email confirmation.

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
assets/images/*.webp       compressed site photos
robots.txt / sitemap.xml   SEO files
```

## Draft markers

Draft mode has been removed from both pages. Orange TODO badges and `data-placeholder` markers no longer appear.

## Remaining before launch

| Item | Where | Status |
|---|---|---|
| FormSubmit activation | enquiry form + drawing page | Wired to `ssfreelancer@zohomail.in`; send real tests and confirm delivery |
| Final logo | header | Temporary logo still in use; replace with a clean PNG/SVG |
| Final URL | `<head>`, `sitemap.xml` | Assumes `https://ssfreelancer.in/`; confirm before launch |
| Browser tab title | `<head>` | Father disliked “Engineering & Manufacturing”; pick a replacement |
| Other registrations | About | ISO and GST added; confirm Udyam or others if needed |
| Phone / WhatsApp / email | contact, footer | Filled in; test each link on a phone |
| Google Maps embed | contact | Filled in; confirm it points to the workshop |

All photos, captions, business facts, hours, address, and certificates are in place. `LocalBusiness` structured data includes the phone, email, address, hours and GSTIN.

### Adding real photos

Put them in `assets/images/`. Good targets: hero 1600×1200, products 1200×900, gallery 1600×1200. Export as WebP or compressed JPG (aim for under 200 KB each) and add `loading="lazy"` to anything below the fold. Keep the `width` and `height` attributes on `<img>` to avoid layout shift.

### Enquiry form

The form posts to `ssfreelancer@zohomail.in` through FormSubmit. JavaScript first tries the AJAX endpoint; if that request is blocked or rejected, it falls back to a normal form submission and returns to `?sent=1` on this page with a success message. On the first submission, FormSubmit emails a confirmation link to that address — click it to activate the form. Until activation is complete, submissions will not be delivered.

To change the destination, update both `action` and `data-endpoint` on `<form id="enquiry-form">` in `index.html`, then activate the new address.

The hidden `_honey` field is a honeypot — leave it in place to reduce spam.

## Launch checklist

- [x] Draft markers removed from both pages
- [ ] Every phone/WhatsApp link tested on a phone
- [ ] FormSubmit activated; a real enquiry and a real drawing arrive in the inbox
- [ ] Google Maps embed shows the correct workshop
- [ ] Checked at 360px, 768px and desktop widths
- [ ] Images compressed; page loads fast on mobile data
- [ ] HTTPS works and `www` / non-`www` both resolve
- [ ] `sitemap.xml` URL confirmed

## Deployment later

These are plain static files: upload the **contents** of this folder (not the folder itself) to the web root, e.g. `public_html`, on GoDaddy cPanel hosting. Nothing needs compiling. If only Website Builder is available on the account, a basic hosting plan is needed to use this custom site.
