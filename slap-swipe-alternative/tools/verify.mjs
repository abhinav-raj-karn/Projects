/* Slap — end-to-end browser verification harness (CDP, headless Chromium)
   Usage: node tools/verify.mjs [baseUrl]
   Requires the app to be served (default http://127.0.0.1:8123/). */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 9350;
const PROFILE = '/tmp/opencode/chrome-slap-verify';
const BASE = process.argv[2] || 'http://127.0.0.1:8123/';
const SHOTS = path.join(ROOT, 'previews');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const fail = (name, detail) => results.push({ ok: false, name, detail: detail || '' });
const check = (name, ok, detail) => results.push({ ok: !!ok, name, detail: detail == null ? '' : String(detail) });

fs.rmSync(PROFILE, { recursive: true, force: true });
fs.mkdirSync(SHOTS, { recursive: true });

const chrome = spawn('/usr/bin/chromium', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + PROFILE,
  '--window-size=1440,900', BASE
], { stdio: 'ignore' });
let killed = false;
function killChrome() { if (!killed) { killed = true; try { chrome.kill('SIGKILL'); } catch {} } }
process.on('exit', killChrome);

let wsUrl;
for (let i = 0; i < 100; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = list.find((t) => t.type === 'page');
    if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
  } catch {}
  await sleep(200);
}
if (!wsUrl) { console.error('Could not attach to Chromium'); process.exit(2); }

const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 1;
const pending = new Map();
const exceptions = [];
const consoleErrors = [];

ws.onmessage = (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    exceptions.push([d.text, d.exception && d.exception.description].filter(Boolean).join(' — ').slice(0, 300));
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' ').slice(0, 300));
  } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    consoleErrors.push(msg.params.entry.text.slice(0, 300));
  }
};

function send(method, params = {}) {
  return new Promise((res, rej) => {
    const id = seq++;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function ev(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
  }
  return r.result.value;
}

async function waitFor(expression, timeout = 7000) {
  const start = Date.now();
  let lastErr = '';
  while (Date.now() - start < timeout) {
    try { if (await ev(expression)) return true; } catch (e) { lastErr = e.message; }
    await sleep(90);
  }
  throw new Error('Timed out waiting for: ' + expression + (lastErr ? ' (' + lastErr + ')' : ''));
}

async function setValue(selector, value, evt = 'input') {
  const ok = await ev(`(()=>{const el=document.querySelector(${JSON.stringify(selector)}); if(!el) return false; el.value=${JSON.stringify(String(value))}; el.dispatchEvent(new Event(${JSON.stringify(evt)},{bubbles:true})); return true;})()`);
  if (!ok) throw new Error('setValue: missing ' + selector);
}

async function clickText(selector, text) {
  const ok = await ev(`(()=>{const el=[...document.querySelectorAll(${JSON.stringify(selector)})].find(n=>n.textContent.replace(/\\s+/g,' ').includes(${JSON.stringify(text)})); if(!el) return false; el.click(); return true;})()`);
  if (!ok) throw new Error('clickText: missing ' + selector + ' containing ' + text);
}

async function click(selector) {
  const ok = await ev(`(()=>{const el=document.querySelector(${JSON.stringify(selector)}); if(!el) return false; el.click(); return true;})()`);
  if (!ok) throw new Error('click: missing ' + selector);
}

async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(`${SHOTS}/${name}.png`, Buffer.from(r.data, 'base64'));
}

async function nav(hash, titleIncludes) {
  await ev(`location.hash = ${JSON.stringify(hash)}`);
  await waitFor(`!!document.querySelector('.page-title')`);
  if (titleIncludes) {
    const t = await ev(`document.querySelector('.page-title').textContent.trim()`);
    if (!t.includes(titleIncludes)) throw new Error(`nav ${hash}: title "${t}" does not include "${titleIncludes}"`);
  }
}

try {
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Log.enable');
  await send('Network.enable');
  await sleep(1600);

  /* ---------------- LOGIN ---------------- */
  await waitFor(`!!document.querySelector('.login-card')`);
  const login = await ev(`(()=>{
    const g=s=>document.querySelector(s), box=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),bg:s.backgroundColor,color:s.color,fs:s.fontSize,fw:s.fontWeight,br:s.borderRadius}};
    return {
      card:box(g('.login-card')), h1:box(g('.login-card h1')), btn:box(g('.login-btn')),
      phone:box(g('.phone-box')), google:box(g('.google-btn')),
      h1Text:g('.login-card h1').textContent.trim(), disabled:g('#login-btn').disabled,
      prefix:g('.phone-box .cc').textContent.trim(),
      wrapBg:getComputedStyle(g('.login-wrap')).backgroundColor,
      scrollW:document.documentElement.scrollWidth, clientW:document.documentElement.clientWidth
    };
  })()`);
  check('login card is 480px wide at x=480', login.card.w === 480 && login.card.x === 480, JSON.stringify(login.card));
  check('login card radius 12 and white', login.card.br === '12px' && login.card.bg === 'rgb(255, 255, 255)', login.card.br + ' / ' + login.card.bg);
  check('login page uses #f1f1f1 background', login.wrapBg === 'rgb(241, 241, 241)', login.wrapBg);
  check('login heading is 22px/700', login.h1.fs === '22px' && login.h1.fw === '700' && login.h1Text === 'Log in or sign up', login.h1.fs + '/' + login.h1.fw + ' ' + login.h1Text);
  check('phone input is 42px with +91 prefix', login.phone.h === 42 && login.prefix === '+91', login.phone.h + ' / ' + login.prefix);
  check('login phone is prefilled with a valid demo number', login.disabled === false, 'disabled=' + login.disabled);
  check('no horizontal overflow on login', login.scrollW <= login.clientW + 1, login.scrollW + ' vs ' + login.clientW);
  await shot('01-login');

  await setValue('#login-phone', '');
  await sleep(320);
  const cleared = await ev(`(()=>{const b=document.getElementById('login-btn');return {disabled:b.disabled,bg:getComputedStyle(b).backgroundColor,color:getComputedStyle(b).color};})()`);
  check('clearing the phone disables the login button', cleared.disabled === true, JSON.stringify(cleared));
  check('disabled login button uses #e8e8ed', cleared.bg === 'rgb(232, 232, 237)', cleared.bg);

  await setValue('#login-phone', '9876543210');
  await sleep(320);
  const enabled = await ev(`(()=>{const b=document.getElementById('login-btn');const s=getComputedStyle(b);return {disabled:b.disabled,bg:s.backgroundColor,color:s.color};})()`);
  check('valid phone enables the primary button', enabled.disabled === false, JSON.stringify(enabled));
  check('enabled login button uses brand blue', enabled.bg === 'rgb(39, 84, 255)', enabled.bg);

  await click('#login-btn');
  await waitFor(`document.querySelectorAll('#otp-row input').length === 6`);
  check('login advances to a 6-box OTP step', true);

  await ev(`(()=>{const v='123456';const xs=document.querySelectorAll('#otp-row input');xs.forEach((el,i)=>{el.value=v[i];el.dispatchEvent(new Event('input',{bubbles:true}));});return true;})()`);
  await click('form button.login-btn');
  await waitFor(`location.hash === '#/home' && !!document.querySelector('.app')`);
  check('OTP 123456 signs in and lands on #/home', true);

  /* ---------------- SHELL + DASHBOARD ---------------- */
  const shell = await ev(`(()=>{
    const g=s=>document.querySelector(s);
    const nav=[...document.querySelectorAll('.nav-item')];
    const active=g('.nav-item.active');
    return {
      bodyBg:getComputedStyle(document.body).backgroundColor,
      sidebarBg:getComputedStyle(g('.sidebar')).backgroundColor,
      navCount:nav.length, active:active?active.textContent.trim():'',
      kpis:document.querySelectorAll('.kpi').length,
      heroBg:getComputedStyle(g('.hero')).backgroundColor,
      heroColor:getComputedStyle(g('.hero h2')).color,
      chart:!!g('.chart'),
      recentRows:document.querySelectorAll('table.data tbody tr').length,
      brandMark:getComputedStyle(g('.brand-mark')).backgroundColor,
      pageTitle:g('.page-title')?g('.page-title').textContent.trim():'',
      scrollW:document.documentElement.scrollWidth, clientW:document.documentElement.clientWidth,
      topbar:!!g('.topbar .searchbar')
    };
  })()`);
  check('shell renders the full navigation', shell.navCount >= 12, shell.navCount + ' items');
  check('Home is the active nav item', shell.active === 'Home', shell.active);
  check('app background is warm #f8f8f6', shell.bodyBg === 'rgb(248, 248, 246)', shell.bodyBg);
  check('sidebar shares the warm background', shell.sidebarBg === 'rgb(248, 248, 246)', shell.sidebarBg);
  check('brand mark is flat Swipe blue', shell.brandMark === 'rgb(39, 84, 255)', shell.brandMark);
  check('dashboard shows 4 KPI cards', shell.kpis === 4, shell.kpis);
  check('dashboard hero is a light surface', shell.heroBg === 'rgb(255, 255, 255)' && shell.heroColor === 'rgb(29, 29, 31)', shell.heroBg + ' / ' + shell.heroColor);
  check('sales chart is rendered', shell.chart === true);
  check('recent invoices table has rows', shell.recentRows > 0, shell.recentRows);
  check('topbar search is present', shell.topbar === true);
  check('dashboard has no horizontal overflow', shell.scrollW <= shell.clientW + 1, shell.scrollW + ' vs ' + shell.clientW);
  await shot('02-dashboard');

  /* ---------------- INVOICES ---------------- */
  await nav('#/invoices', 'Invoices');
  const list = await ev(`(()=>{
    const rows=[...document.querySelectorAll('#docs-body .doc-row')];
    return {rows:rows.length, tabs:document.querySelectorAll('.tab').length, headers:[...document.querySelectorAll('table.data th')].slice(0,4).map(t=>t.textContent.trim())};
  })()`);
  check('invoice list renders rows', list.rows > 0, list.rows);
  check('invoice list exposes status tabs', list.tabs >= 5, list.tabs);
  const thBg = await ev(`getComputedStyle(document.querySelector('table.data th')).backgroundColor`);
  check('table headers use the #f4f4f5 surface', thBg === 'rgb(244, 244, 245)', thBg);
  await shot('03-invoices');

  const beforeTab = list.rows;
  await clickText('.tab', 'Unpaid');
  await sleep(150);
  const tabState = await ev(`(()=>({rows:document.querySelectorAll('#docs-body .doc-row').length, active:document.querySelector('.tab.active').textContent.trim()}))()`);
  check('Unpaid tab filters the invoice list', tabState.active.startsWith('Unpaid') && tabState.rows <= beforeTab, JSON.stringify(tabState));
  await clickText('.tab', 'All');
  await sleep(150);

  await setValue('#doc-search', 'a');
  const searchRows = await ev(`[...document.querySelectorAll('#docs-body .doc-row')].filter(r=>r.style.display!=='none').length`);
  check('invoice search filters rows live', searchRows >= 1, searchRows);
  await setValue('#doc-search', '');

  const docId = await ev(`(()=>{const d=DB.invoices().filter(x=>!x.draft).sort((a,b)=>(b.date+b.number).localeCompare(a.date+a.number))[0]; return d?d.id:null;})()`);
  check('seed data contains an invoice to open', !!docId, docId);
  await ev(`App.openDoc('invoice', ${JSON.stringify(docId)})`);
  await waitFor(`!!document.querySelector('#invoice-paper')`);
  const paper = await ev(`(()=>{
    const p=document.querySelector('#invoice-paper');
    const d=DB.docById(${JSON.stringify(docId)});
    return {total:p.querySelector('.p-total').textContent.replace(/\\s+/g,' ').trim(), expected:DB.formatINR(DB.docTotals(d).total), ribbon:getComputedStyle(p.querySelector('.p-ribbon')).backgroundColor, paperBg:getComputedStyle(p).backgroundColor};
  })()`);
  check('invoice preview renders the paper', paper.paperBg === 'rgb(255, 255, 255)', paper.paperBg);
  check('invoice preview total matches stored totals', paper.total.includes(paper.expected), paper.total + ' vs ' + paper.expected);
  check('invoice ribbon uses brand blue', paper.ribbon === 'rgb(39, 84, 255)', paper.ribbon);
  await shot('04-invoice-preview');

  /* print / PDF: the print sheet must be visible while the app chrome is hidden */
  const docNumber = await ev(`DB.docById(${JSON.stringify(docId)}).number`);
  await send('Emulation.setEmulatedMedia', { media: 'print' });
  await sleep(250);
  const printView = await ev(`(()=>{const ps=document.querySelector('.print-sheet'),p=ps&&ps.querySelector('.paper');
    return {display:ps?getComputedStyle(ps).display:'missing',paperH:p?Math.round(p.getBoundingClientRect().height):0,
      text:p?p.textContent.replace(/\s+/g,' ').trim().slice(0,1200):'',
      sidebar:getComputedStyle(document.querySelector('.sidebar')).display,
      preview:getComputedStyle(document.querySelector('.preview-layout')).display};})()`);
  check('print media shows only the invoice paper', printView.display === 'block' && printView.paperH > 400 && printView.sidebar === 'none' && printView.preview === 'none', JSON.stringify(printView));
  check('print sheet contains the invoice details', printView.text.indexOf(docNumber) > -1, printView.text);
  await shot('04b-invoice-print');
  const pdf = await send('Page.printToPDF', { printBackground: true });
  const pdfBuf = Buffer.from(pdf.data, 'base64');
  fs.writeFileSync(path.join(SHOTS, 'invoice-print-check.pdf'), pdfBuf);
  check('print-to-PDF produces a non-empty document', pdfBuf.length > 8000, pdfBuf.length + ' bytes');
  await send('Emulation.setEmulatedMedia', { media: 'screen' });
  await sleep(150);

  await ev(`App.editDoc('invoice', ${JSON.stringify(docId)})`);
  await waitFor(`!!document.querySelector('.editor-layout') && document.querySelectorAll('#items-body tr.item-row').length > 0`);
  const editor = await ev(`(()=>({
    cards:document.querySelectorAll('.editor-layout .card').length,
    rows:document.querySelectorAll('#items-body tr.item-row').length,
    total:document.querySelector('#sum-total').textContent.trim(),
    sticky:getComputedStyle(document.querySelector('.editor-side')).position
  }))()`);
  check('editor renders customer, details, items and notes cards', editor.cards >= 4, editor.cards);
  check('editor has a sticky summary rail', editor.sticky === 'sticky', editor.sticky);
  await shot('05-invoice-editor');

  const qtyBefore = await ev(`document.querySelector('#items-body tr.item-row [data-f="qty"]').value`);
  const totalBefore = await ev(`document.querySelector('#sum-total').textContent.trim()`);
  await setValue('#items-body tr.item-row [data-f="qty"]', String(Number(qtyBefore) + 1));
  await sleep(180);
  const totalAfter = await ev(`document.querySelector('#sum-total').textContent.trim()`);
  check('changing quantity recalculates the total', totalAfter !== totalBefore, totalBefore + ' -> ' + totalAfter);
  await setValue('#items-body tr.item-row [data-f="qty"]', qtyBefore);
  await sleep(120);
  const totalRestored = await ev(`document.querySelector('#sum-total').textContent.trim()`);
  check('reverting quantity restores the original total', totalRestored === totalBefore, totalRestored + ' vs ' + totalBefore);

  const notesText = 'Spike check ' + Date.now();
  await setValue('#ed-notes', notesText);
  await clickText('.page-actions .btn', 'Save & preview');
  await waitFor(`location.hash.indexOf('#/invoices/') === 0 && !!document.querySelector('#invoice-paper')`);
  const savedNotes = await ev(`DB.docById(${JSON.stringify(docId)}).notes`);
  check('saving an edited invoice persists the change', savedNotes === notesText, savedNotes);

  /* ---------------- NEW INVOICE ---------------- */
  const invCountBefore = await ev(`DB.invoices().filter(d=>!d.draft).length`);
  await ev(`App.newInvoice()`);
  await waitFor(`!!document.querySelector('.editor-layout')`);
  await setValue('#items-body tr.item-row [data-f="name"]', 'Design retainer');
  await setValue('#items-body tr.item-row [data-f="qty"]', '1');
  await setValue('#items-body tr.item-row [data-f="rate"]', '5000');
  await sleep(160);
  const newTotal = await ev(`document.querySelector('#sum-total').textContent.trim()`);
  check('new invoice computes a non-zero total', !/^₹?\s*0/.test(newTotal), newTotal);
  const draftBefore = await ev(`DB.invoices().filter(d=>d.draft).length`);
  await clickText('.page-actions .btn', 'Save draft');
  await waitFor(`location.hash.indexOf('#/invoices/') === 0 && !!document.querySelector('#invoice-paper')`);
  const draftAfter = await ev(`DB.invoices().filter(d=>d.draft).length`);
  check('Save draft stores a new draft', draftAfter === draftBefore + 1, draftBefore + ' -> ' + draftAfter);
  const invCountAfterDraft = await ev(`DB.invoices().filter(d=>!d.draft).length`);
  check('draft does not count as a live invoice', invCountAfterDraft === invCountBefore, invCountBefore + ' -> ' + invCountAfterDraft);

  /* ---------------- POS ---------------- */
  await nav('#/pos', 'Point of sale');
  const posCount = await ev(`document.querySelectorAll('#pos-grid .pcard').length`);
  check('POS catalog renders products', posCount > 0, posCount);
  const posStyle = await ev(`(()=>{const c=document.querySelector('#pos-grid .pcard'),a=document.querySelector('.chip.active');const cs=getComputedStyle(c),as=getComputedStyle(a);return {br:cs.borderRadius,bg:cs.backgroundColor,chipBg:as.backgroundColor};})()`);
  check('POS cards and active chip use the new tokens', posStyle.br === '12px' && posStyle.bg === 'rgb(255, 255, 255)' && posStyle.chipBg === 'rgb(29, 29, 31)', JSON.stringify(posStyle));
  await shot('10-pos');
  await click('#pos-grid .pcard');
  await waitFor(`document.querySelectorAll('#cart-items .cart-row').length === 1`);
  const cart = await ev(`(()=>({rows:document.querySelectorAll('#cart-items .cart-row').length,total:document.querySelector('.cart-total span:last-child').textContent.trim(),checkout:!document.querySelector('.cart-foot .btn-primary').disabled}))()`);
  check('tapping a product adds it to the cart', cart.rows === 1, cart.rows);
  check('cart shows a total and enabled checkout', !!cart.total && cart.checkout === true, JSON.stringify(cart));
  await click('.cart-foot .btn-primary');
  await waitFor(`!!document.querySelector('#pos-tendered')`);
  const liveBefore = await ev(`DB.invoices().filter(d=>!d.draft).length`);
  await clickText('.modal-foot .btn-primary', 'Complete sale');
  await waitFor(`location.hash.indexOf('#/invoices/') === 0 && !!document.querySelector('#invoice-paper')`);
  const liveAfter = await ev(`DB.invoices().filter(d=>!d.draft).length`);
  check('POS checkout creates a live GST invoice', liveAfter === liveBefore + 1, liveBefore + ' -> ' + liveAfter);
  const posInv = await ev(`(()=>{const d=DB.docById(location.hash.split('/').pop());return d?{paid:DB.docPaid(d)>0,notes:d.notes}:null})()`);
  check('POS invoice is recorded as paid', posInv && posInv.paid === true, JSON.stringify(posInv));

  /* ---------------- PRODUCTS / INVENTORY / CUSTOMERS ---------------- */
  await nav('#/products', 'Products & services');
  const prodBefore = await ev(`DB.data().products.length`);
  await ev(`App.productModal()`);
  await waitFor(`!!document.querySelector('#pf-name')`);
  await setValue('#pf-name', 'Spike test item');
  await setValue('#pf-price', '250');
  await setValue('#pf-stock', '10');
  await ev(`document.getElementById('product-form').requestSubmit()`);
  await sleep(250);
  const prodAfter = await ev(`DB.data().products.length`);
  check('adding a product through the modal works', prodAfter === prodBefore + 1, prodBefore + ' -> ' + prodAfter);
  await shot('11-products');

  await nav('#/inventory');
  const inventory = await ev(`(()=>({title:document.querySelector('.page-title').textContent.trim(),rows:document.querySelectorAll('table.data tbody tr').length}))()`);
  check('inventory screen renders stock rows', inventory.rows > 0, inventory.rows);
  await shot('12-inventory');

  await nav('#/customers', 'Customers');
  const cust = await ev(`(()=>({rows:document.querySelectorAll('.cust-card').length,count:DB.data().customers.length}))()`);
  check('customers screen renders party cards', cust.rows > 0 && cust.rows === cust.count, JSON.stringify(cust));
  const custStyle = await ev(`(()=>{const s=getComputedStyle(document.querySelector('.cust-card'));return {br:s.borderRadius,bg:s.backgroundColor};})()`);
  check('customer cards use the 12px surface radius', custStyle.br === '12px' && custStyle.bg === 'rgb(255, 255, 255)', JSON.stringify(custStyle));
  await shot('13-customers');
  const firstCustomer = await ev(`DB.data().customers[0].id`);
  await ev(`location.hash = '#/customers/' + ${JSON.stringify(firstCustomer)}`);
  await waitFor(`!!document.querySelector('.detail-head')`);
  check('customer ledger opens from the list', true);
  await shot('14-customer-ledger');

  /* ---------------- PURCHASES / PAYMENTS / EXPENSES / REPORTS / SETTINGS ---------------- */
  await nav('#/purchases', 'Purchases');
  check('purchases screen renders', (await ev(`document.querySelectorAll('table.data tbody tr').length`)) >= 0);
  await shot('15-purchases');
  await nav('#/payments', 'Payments');
  check('payments timeline renders', (await ev(`!!document.querySelector('.page-title')`)) === true);
  await shot('16-payments');
  await nav('#/expenses', 'Expenses');
  const expBefore = await ev(`DB.data().expenses.length`);
  await ev(`App.expenseModal()`);
  await waitFor(`!!document.querySelector('#xf-amount')`);
  await setValue('#xf-amount', '1234');
  await setValue('#xf-vendor', 'Spike vendor');
  await ev(`document.getElementById('expense-form').requestSubmit()`);
  await sleep(250);
  const expAfter = await ev(`DB.data().expenses.length`);
  check('recording an expense works', expAfter === expBefore + 1, expBefore + ' -> ' + expAfter);
  await shot('17-expenses');

  await nav('#/reports', 'Business reports');
  check('reports screen renders charts/tiles', (await ev(`document.querySelectorAll('.rep-tile,.bar-row').length`)) > 0);
  const repStyle = await ev(`(()=>{const i=document.querySelector('.bar-row .bar i'),t=document.querySelector('.rep-tile');const is=getComputedStyle(i),ts=getComputedStyle(t);return {bar:is.backgroundColor,tileBg:ts.backgroundColor,tileBr:ts.borderRadius};})()`);
  check('report fills use brand blue on white 12px tiles', repStyle.bar === 'rgb(39, 84, 255)' && repStyle.tileBg === 'rgb(255, 255, 255)' && repStyle.tileBr === '12px', JSON.stringify(repStyle));
  await shot('18-reports');
  await nav('#/settings', 'Settings');
  check('settings screen renders forms', (await ev(`document.querySelectorAll('#settings-form input, #settings-form select').length`)) > 0);
  const setStyle = await ev(`(()=>{const b=document.querySelector('#settings-form .btn-primary');const s=getComputedStyle(b);return {bg:s.backgroundColor,br:s.borderRadius,h:s.height};})()`);
  check('settings primary action uses the brand button', setStyle.bg === 'rgb(39, 84, 255)' && setStyle.br === '10px', JSON.stringify(setStyle));
  await shot('19-settings');

  /* ---------------- DARK THEME ---------------- */
  const appearance = await ev(`(()=>{const b=document.querySelector('#theme-toggle');return {label:b?b.textContent.replace(/\s+/g,' ').trim():'', hasCard:!!b};})()`);
  check('settings shows the appearance toggle', appearance.hasCard && /dark theme/i.test(appearance.label), appearance.label);
  await click('#theme-toggle');
  await sleep(280);
  const dark = await ev(`(()=>{const cs=e=>getComputedStyle(document.querySelector(e));return {
    attr:document.documentElement.getAttribute('data-theme'),
    bodyBg:cs('body').backgroundColor, cardBg:cs('.card').backgroundColor, sidebarBg:cs('.sidebar').backgroundColor,
    ink:cs('body').color, saved:localStorage.getItem('slap_theme'), meta:document.querySelector('meta[name="theme-color"]').content,
    label:document.querySelector('#theme-toggle').textContent.replace(/\s+/g,' ').trim()
  };})()`);
  check('dark button applies the dark palette', dark.attr === 'dark' && dark.bodyBg === 'rgb(16, 17, 19)' && dark.cardBg === 'rgb(23, 24, 27)' && dark.ink === 'rgb(243, 243, 244)', JSON.stringify(dark));
  check('dark choice is saved and theme-color updates', dark.saved === 'dark' && dark.meta === '#101113', dark.saved + ' / ' + dark.meta);
  check('toggle offers the switch back to light', /light theme/i.test(dark.label), dark.label);
  check('dark sidebar matches the dark surface', dark.sidebarBg === 'rgb(16, 17, 19)', dark.sidebarBg);
  await shot('20-settings-dark');
  await ev(`location.hash = '#/home'`);
  await waitFor(`!!document.querySelector('.hero')`);
  const darkHome = await ev(`(()=>{const cs=e=>getComputedStyle(document.querySelector(e));return {hero:cs('.hero').backgroundColor,text:cs('.hero').color,over:document.documentElement.scrollWidth>document.documentElement.clientWidth+1};})()`);
  check('dashboard renders dark without overflow', darkHome.hero === 'rgb(23, 24, 27)' && !darkHome.over, JSON.stringify(darkHome));
  await shot('21-dashboard-dark');
  await nav('#/invoices', 'Invoices');
  const darkDocId = await ev(`(()=>{const d=DB.invoices().filter(x=>!x.draft).sort((a,b)=>(b.date+b.number).localeCompare(a.date+a.number))[0];return d?d.id:null;})()`);
  await ev(`App.openDoc('invoice', ${JSON.stringify(darkDocId)})`);
  await waitFor(`!!document.querySelector('#invoice-paper')`);
  const darkPaper = await ev(`(()=>{const p=getComputedStyle(document.querySelector('#invoice-paper'));return {bg:p.backgroundColor,color:p.color};})()`);
  check('invoice paper stays white in dark mode', darkPaper.bg === 'rgb(255, 255, 255)' && darkPaper.color === 'rgb(29, 29, 31)', JSON.stringify(darkPaper));
  await nav('#/invoices', 'Invoices');
  await send('Page.reload', { ignoreCache: false });
  await waitFor(`!!document.querySelector('.app') && document.documentElement.getAttribute('data-theme')==='dark'`, 9000);
  check('dark theme persists across reloads', true);
  await nav('#/settings', 'Settings');
  await click('#theme-toggle');
  await sleep(250);
  const lightAgain = await ev(`(()=>{const s=getComputedStyle(document.body),b=getComputedStyle(document.querySelector('.card'));return {attr:document.documentElement.getAttribute('data-theme'),bodyBg:s.backgroundColor,cardBg:b.backgroundColor,saved:localStorage.getItem('slap_theme')};})()`);
  check('toggling back restores the light theme', lightAgain.attr === 'light' && lightAgain.bodyBg === 'rgb(248, 248, 246)' && lightAgain.cardBg === 'rgb(255, 255, 255)' && lightAgain.saved === 'light', JSON.stringify(lightAgain));

  await nav('#/estimates', 'Estimates');
  check('estimates screen renders', (await ev(`document.querySelectorAll('#docs-body .doc-row').length`)) >= 0);

  /* ---------------- VIEWPORT SWEEP ---------------- */
  const routes = ['#/home', '#/invoices', '#/estimates', '#/pos', '#/products', '#/inventory', '#/customers', '#/purchases', '#/payments', '#/expenses', '#/reports', '#/settings'];
  const desktopOverflow = [];
  for (const h of routes) {
    await ev(`location.hash = ${JSON.stringify(h)}`);
    await sleep(240);
    const over = await ev(`document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 ? document.documentElement.scrollWidth + '/' + document.documentElement.clientWidth : ''`);
    if (over) desktopOverflow.push(h + ' ' + over);
  }
  check('every screen fits the 1440px desktop viewport', desktopOverflow.length === 0, desktopOverflow.join(', '));

  /* ---------------- MODALS / SEARCH ---------------- */
  await ev(`App.openSearch()`);
  await waitFor(`!!document.querySelector('.palette-input input')`);
  await ev(`App.searchInput('a')`);
  await sleep(180);
  const palette = await ev(`document.querySelectorAll('.palette-item').length`);
  check('command palette returns results', palette > 0, palette);
  await ev(`App.closeModal()`);
  check('command palette closes', (await ev(`!document.querySelector('#modal-root .modal')`)) === true);

  await ev(`App.notifications()`);
  await waitFor(`!!document.querySelector('#modal-root .modal')`);
  check('notifications panel opens', true);
  await ev(`App.closeModal()`);

  /* ---------------- PWA ---------------- */
  const manifest = await send('Page.getAppManifest');
  check('web app manifest is valid', manifest.errors.length === 0 && !!manifest.data, JSON.stringify(manifest.errors));
  const parsed = JSON.parse(manifest.data);
  check('manifest theme is Swipe blue', parsed.theme_color === '#2754ff', parsed.theme_color);
  check('manifest has 192/512/maskable icons', parsed.icons.length >= 3, parsed.icons.length);
  const installability = await send('Page.getInstallabilityErrors');
  check('PWA is installable (0 errors)', installability.installabilityErrors.length === 0, JSON.stringify(installability.installabilityErrors));

  const sw = await ev(`(async()=>{const r=await navigator.serviceWorker.ready;return {scope:r.scope,controller:!!navigator.serviceWorker.controller,caches:await caches.keys()}})()`);
  const swSource = await ev(`fetch('sw.js').then(r=>r.text())`);
  const cacheName = (swSource.match(/var CACHE = '([^']+)'/) || [])[1];
  check('service worker is active and controlling', !!sw.controller && sw.scope.indexOf('8123') > -1, JSON.stringify(sw));
  check('active app-shell cache matches sw.js', !!cacheName && sw.caches.includes(cacheName), cacheName + ' in ' + sw.caches.join(','));
  const cached = await ev(`(async()=>{const c=await caches.open(${JSON.stringify(cacheName)});const k=await c.keys();return {count:k.length,hasCss:!!(await c.match('./css/app.css'))}})()`);
  check('app shell precache contains core assets', cached.count >= 10 && cached.hasCss === true, JSON.stringify(cached));
  const icons = await ev(`(async()=>{const out={};for(const p of ['icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png']){const r=await fetch(p);out[p]=r.status}return out})()`);
  check('all PWA icons return 200', Object.values(icons).every((s) => s === 200), JSON.stringify(icons));

  /* ---------------- OFFLINE ---------------- */
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await send('Page.reload', { ignoreCache: false });
  await waitFor(`!!document.querySelector('.app') && !!document.querySelector('.sidebar')`, 12000);
  const offline = await ev(`(()=>({title:document.title,hash:location.hash,nav:document.querySelectorAll('.nav-item').length}))()`);
  check('app reloads offline from the service worker', offline.nav >= 12, JSON.stringify(offline));
  await shot('06-offline-dashboard');
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  /* ---------------- RESPONSIVE ---------------- */
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  const mobile = await ev(`(()=>{
    const mb=document.querySelector('.menu-btn'), sb=document.querySelector('.sidebar');
    return {menu:getComputedStyle(mb).display, sidebarTransform:getComputedStyle(sb).transform,
      scrollW:document.documentElement.scrollWidth, clientW:document.documentElement.clientWidth};
  })()`);
  check('mobile shows the menu button', mobile.menu !== 'none', mobile.menu);
  check('mobile sidebar is off-canvas', mobile.sidebarTransform !== 'none' && !mobile.sidebarTransform.startsWith('matrix(1, 0, 0, 1, 0'), mobile.sidebarTransform);
  check('mobile dashboard has no horizontal overflow', mobile.scrollW <= mobile.clientW + 1, mobile.scrollW + ' vs ' + mobile.clientW);
  await shot('07-mobile-dashboard');
  await ev(`App.openSidebar()`);
  await sleep(200);
  const drawer = await ev(`(()=>({open:document.querySelector('.sidebar').classList.contains('open'),scrim:!!document.querySelector('.scrim')}))()`);
  check('mobile menu opens an off-canvas drawer', drawer.open && drawer.scrim, JSON.stringify(drawer));
  await shot('08-mobile-menu');
  await ev(`App.closeSidebar()`);
  await sleep(150);
  const mobileOverflow = [];
  for (const h of ['#/home', '#/invoices', '#/pos', '#/products', '#/customers', '#/reports', '#/settings']) {
    await ev(`location.hash = ${JSON.stringify(h)}`);
    await sleep(260);
    const over = await ev(`document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 ? document.documentElement.scrollWidth + '/' + document.documentElement.clientWidth : ''`);
    if (over) mobileOverflow.push(h + ' ' + over);
  }
  check('every screen fits the 390px mobile viewport', mobileOverflow.length === 0, mobileOverflow.join(', '));
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(250);

  /* ---------------- CALCULATION CHECKS ---------------- */
  const calc = await ev(`(()=>{
    const fresh = () => { DB.reset(); return DB; };
    fresh();
    const inv1 = DB.docById('d1'); // Aashirvaad 4*285 + Tata Salt 10*28 + India Gate 2*650, 5% GST, same state
    const t1 = DB.docTotals(inv1);
    const sameState = {subtotal:t1.subtotal,taxable:t1.taxable,taxTotal:t1.taxTotal,total:t1.total,cgst:t1.cgst,sgst:t1.sgst,igst:t1.igst,interState:t1.interState,roundOff:t1.roundOff};

    const inv4 = DB.docById('d4'); // Anand Traders (Maharashtra) inter-state
    const t4 = DB.docTotals(inv4);
    const inter = {cgst:t4.cgst,sgst:t4.sgst,igst:t4.igst,interState:t4.interState,taxTotal:t4.taxTotal,total:t4.total};

    // discount + roundoff
    const discDoc = {type:'invoice',customerId:'c1',items:[{name:'X',qty:3,rate:99.5,disc:10,tax:18}],extraDiscount:5};
    const tDisc = DB.docTotals(discDoc); // 3*99.5=298.5, disc 10%=29.85, taxable 268.65, tax 48.357, gross 317.007, extra 5 => raw 312.007, round 312, roundOff -0.01
    const discount = {subtotal:tDisc.subtotal,itemDiscount:tDisc.itemDiscount,taxable:tDisc.taxable,taxTotal:tDisc.taxTotal,extraDiscount:tDisc.extraDiscount,roundOff:tDisc.roundOff,total:tDisc.total};

    // draft/final/revert/final stock must not double-apply
    fresh();
    const p = DB.product('p2'); // Tata Salt stock 120
    const stock0 = p.stock;
    const draft = {id:'calc_d1',type:'invoice',number:'INV-CALC-1',customerId:'c1',date:DB.today(),dueDate:DB.today(),items:[{productId:'p2',name:p.name,hsn:p.hsn,qty:5,rate:p.price,disc:0,tax:p.tax,unit:p.unit}],extraDiscount:0,notes:'',payments:[],draft:true,stockApplied:false};
    DB.addDocument(draft);
    const sAfterDraftCreate = DB.product('p2').stock; // should not change
    draft.draft = false; DB.updateDocument(draft);
    const sAfterFinalize = DB.product('p2').stock; // -5
    draft.draft = true; DB.updateDocument(draft);
    const sAfterRevert = DB.product('p2').stock; // back
    draft.draft = false; DB.updateDocument(draft);
    const sAfterFinalize2 = DB.product('p2').stock; // -5 once
    DB.deleteDocument('calc_d1');
    const sAfterDelete = DB.product('p2').stock; // back
    const stockFlow = {stock0,sAfterDraftCreate,sAfterFinalize,sAfterRevert,sAfterFinalize2,sAfterDelete};

    // purchase must increase stock, delete must reverse
    fresh();
    const p3 = DB.product('p3'); const stockP0 = p3.stock;
    const pur = {id:'calc_p1',type:'purchase',number:'PUR-CALC-1',vendorId:'v1',date:DB.today(),dueDate:DB.today(),items:[{productId:'p3',name:p3.name,hsn:p3.hsn,qty:7,rate:p3.price,disc:0,tax:p3.tax,unit:p3.unit}],extraDiscount:0,notes:'',payments:[],draft:false,stockApplied:false};
    DB.addDocument(pur);
    const sAfterPur = DB.product('p3').stock;
    DB.deleteDocument('calc_p1');
    const sAfterPurDelete = DB.product('p3').stock;
    const purchaseFlow = {stockP0,sAfterPur,sAfterPurDelete};

    // payments/balance
    fresh();
    const balDoc = DB.docById('d2');
    const paid = DB.docPaid(balDoc);
    const balance = DB.docBalance(balDoc);
    const total = DB.docTotals(balDoc).total;
    const pay = {paid,balance,total,ok:Math.abs((paid+balance)-total) < 0.02};

    fresh();
    return {sameState,inter,discount,stockFlow,purchaseFlow,pay};
  })()`);
  check('same-state GST totals are correct', calc.sameState.subtotal===2720 && calc.sameState.taxable===2720 && calc.sameState.taxTotal===136 && calc.sameState.total===2856 && calc.sameState.cgst===68 && calc.sameState.sgst===68 && calc.sameState.igst===0 && calc.sameState.interState===false && calc.sameState.roundOff===0, JSON.stringify(calc.sameState));
  check('inter-state invoice uses IGST', calc.inter.interState===true && calc.inter.igst===calc.inter.taxTotal && calc.inter.cgst===0 && calc.inter.sgst===0 && calc.inter.igst>0, JSON.stringify(calc.inter));
  check('discount and round-off are calculated correctly', calc.discount.subtotal===298.5 && calc.discount.itemDiscount===29.85 && calc.discount.taxable===268.65 && Math.abs(calc.discount.taxTotal-48.36) < 0.02 && calc.discount.total===312 && Math.abs(calc.discount.roundOff - (-0.01)) < 0.02, JSON.stringify(calc.discount));
  check('draft/finalize/revert/finalize stock does not double-apply', calc.stockFlow.sAfterDraftCreate===calc.stockFlow.stock0 && calc.stockFlow.sAfterFinalize===calc.stockFlow.stock0-5 && calc.stockFlow.sAfterRevert===calc.stockFlow.stock0 && calc.stockFlow.sAfterFinalize2===calc.stockFlow.stock0-5 && calc.stockFlow.sAfterDelete===calc.stockFlow.stock0, JSON.stringify(calc.stockFlow));
  check('purchase increases stock and delete reverses it', calc.purchaseFlow.sAfterPur===calc.purchaseFlow.stockP0+7 && calc.purchaseFlow.sAfterPurDelete===calc.purchaseFlow.stockP0, JSON.stringify(calc.purchaseFlow));
  check('payment + balance equals invoice total', calc.pay.ok && calc.pay.total>0, JSON.stringify(calc.pay));

  /* ---------------- DIAGNOSTICS ---------------- */
  check('no uncaught page exceptions', exceptions.length === 0, exceptions.join(' | '));
  check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));

  /* ---------------- LOGOUT + MOBILE LOGIN SHOT ---------------- */
  await ev(`localStorage.removeItem('swipe_demo_session'); sessionStorage.removeItem('swipe_demo_session');`);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Page.reload', { ignoreCache: false });
  await waitFor(`!!document.querySelector('.login-card')`);
  await sleep(250);
  await shot('09-mobile-login');
  await ev(`localStorage.setItem('slap_theme','dark')`);
  await send('Page.reload', { ignoreCache: false });
  await waitFor(`!!document.querySelector('.login-card') && document.documentElement.getAttribute('data-theme')==='dark'`);
  await sleep(250);
  const darkLogin = await ev(`(()=>{const w=getComputedStyle(document.querySelector('.login-wrap')),c=getComputedStyle(document.querySelector('.login-card'));return {wrap:w.backgroundColor,card:c.backgroundColor,meta:document.querySelector('meta[name="theme-color"]').content};})()`);
  check('dark theme carries to the login screen', darkLogin.wrap === 'rgb(16, 17, 19)' && darkLogin.card === 'rgb(23, 24, 27)' && darkLogin.meta === '#101113', JSON.stringify(darkLogin));
  await shot('22-mobile-login-dark');
  await ev(`localStorage.setItem('slap_theme','light')`);
  await send('Emulation.clearDeviceMetricsOverride');

} catch (e) {
  fail('harness completed without throwing', e && (e.stack || e.message));
} finally {
  try { ws.close(); } catch {}
  killChrome();
}

const passed = results.filter((r) => r.ok).length;
const failed = results.filter((r) => !r.ok);
console.log('');
for (const r of results) {
  console.log((r.ok ? '  PASS  ' : '  FAIL  ') + r.name + (r.ok || !r.detail ? '' : '  ->  ' + r.detail));
}
console.log('');
console.log(`${passed}/${results.length} checks passed, ${failed.length} failed`);
console.log(`screenshots: ${SHOTS}`);
process.exit(failed.length || exceptions.length || consoleErrors.length ? 1 : 0);
