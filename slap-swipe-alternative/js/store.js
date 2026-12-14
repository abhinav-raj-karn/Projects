/* Slap — data store, seed data and billing math */
(function () {
  'use strict';

  var KEY = 'swipe_demo_db_v1';

  /* ---------- small helpers ---------- */
  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  function daysFromNow(n) { var d = new Date(); d.setDate(d.getDate() + n); return iso(d); }
  function daysAgo(n) { return daysFromNow(-n); }
  function addDays(dateStr, n) {
    var d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return iso(d);
  }
  function monthKey(dateStr) { return String(dateStr || '').slice(0, 7); }
  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  var AVATAR_COLORS = [
    ['#eef2ff', '#2045d1'], ['#fff3e0', '#a45b14'], ['#e6f6ea', '#09864a'],
    ['#f3edff', '#6d28d9'], ['#fff0f4', '#e11900'], ['#eef2ff', '#234ce8'],
    ['#fff6cd', '#a34a0b'], ['#ececf0', '#48484e']
  ];
  function avatarColor(seed) {
    var n = 0;
    for (var i = 0; i < String(seed).length; i++) n = (n + String(seed).charCodeAt(i)) % 997;
    return AVATAR_COLORS[n % AVATAR_COLORS.length];
  }

  /* ---------- seed ---------- */
  function seed() {
    var products = [
      { id: 'p1', name: 'Aashirvaad Atta 5kg', sku: 'ATT-5KG', hsn: '1101', category: 'Grocery', price: 285, tax: 5, stock: 42, unit: 'bag', lowAt: 10, cost: 246 },
      { id: 'p2', name: 'Tata Salt 1kg', sku: 'SALT-1KG', hsn: '2501', category: 'Grocery', price: 28, tax: 5, stock: 120, unit: 'pack', lowAt: 24, cost: 22 },
      { id: 'p3', name: 'Fortune Sunflower Oil 1L', sku: 'OIL-1L', hsn: '1512', category: 'Grocery', price: 145, tax: 5, stock: 8, unit: 'bottle', lowAt: 12, cost: 126 },
      { id: 'p4', name: 'Amul Butter 500g', sku: 'AMUL-BTR-500', hsn: '0405', category: 'Dairy', price: 275, tax: 12, stock: 3, unit: 'pack', lowAt: 8, cost: 241 },
      { id: 'p5', name: 'Nescafe Classic 100g', sku: 'NES-100G', hsn: '2101', category: 'Beverages', price: 310, tax: 18, stock: 26, unit: 'jar', lowAt: 8, cost: 268 },
      { id: 'p6', name: 'Surf Excel Easy Wash 1kg', sku: 'SRF-1KG', hsn: '3402', category: 'Household', price: 210, tax: 18, stock: 15, unit: 'pack', lowAt: 10, cost: 178 },
      { id: 'p7', name: 'Parle-G Gold Biscuit 800g', sku: 'PRL-G-800', hsn: '1905', category: 'Snacks', price: 90, tax: 18, stock: 0, unit: 'pack', lowAt: 12, cost: 76 },
      { id: 'p8', name: 'Colgate Strong Teeth 200g', sku: 'CLG-200G', hsn: '3306', category: 'Personal Care', price: 115, tax: 18, stock: 33, unit: 'tube', lowAt: 10, cost: 96 },
      { id: 'p9', name: 'India Gate Basmati Rice 5kg', sku: 'RICE-BAS-5', hsn: '1006', category: 'Grocery', price: 650, tax: 5, stock: 12, unit: 'bag', lowAt: 6, cost: 572 },
      { id: 'p10', name: 'Dettol Handwash 750ml', sku: 'DET-HW-750', hsn: '3401', category: 'Personal Care', price: 199, tax: 18, stock: 24, unit: 'bottle', lowAt: 8, cost: 164 },
      { id: 'p11', name: 'Havells LED Bulb 9W', sku: 'HVL-LED-9', hsn: '8539', category: 'Electricals', price: 120, tax: 18, stock: 60, unit: 'pc', lowAt: 15, cost: 84 },
      { id: 'p12', name: 'Prestige Pressure Cooker 3L', sku: 'PRS-PC-3L', hsn: '7615', category: 'Kitchen', price: 1850, tax: 18, stock: 5, unit: 'pc', lowAt: 4, cost: 1540 },
      { id: 'p13', name: 'Design & branding service', sku: 'SVC-DSGN', hsn: '9983', category: 'Services', price: 999, tax: 18, stock: null, unit: 'hr', lowAt: 0, cost: 0 },
      { id: 'p14', name: 'Bisleri Water 1L', sku: 'BIS-1L', hsn: '2201', category: 'Beverages', price: 20, tax: 18, stock: 96, unit: 'bottle', lowAt: 24, cost: 13 }
    ];

    var customers = [
      { id: 'c1', name: 'Ramesh Kirana Store', contact: 'Ramesh Gupta', phone: '98765 43210', email: 'ramesh.kirana@gmail.com', gstin: '29ABCDE1234F1Z5', address: '14, 5th Cross, Jayanagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560041', createdAt: daysAgo(120) },
      { id: 'c2', name: 'Lakshmi General Stores', contact: 'Lakshmi Narayan', phone: '98450 11223', email: 'lakshmi.stores@gmail.com', gstin: '29PQRSX4567G1Z2', address: '82, Market Road, Malleshwaram', city: 'Bengaluru', state: 'Karnataka', pincode: '560003', createdAt: daysAgo(96) },
      { id: 'c3', name: 'Suresh Enterprises', contact: 'Suresh Kumar', phone: '99001 55443', email: 'accounts@sureshent.in', gstin: '29LMNOP8899H1Z8', address: '5, Industrial Layout, Peenya', city: 'Bengaluru', state: 'Karnataka', pincode: '560058', createdAt: daysAgo(74) },
      { id: 'c4', name: 'Anand Traders', contact: 'Anand Rao', phone: '98860 77889', email: 'anand.traders@yahoo.com', gstin: '27AAACR1234B1Z6', address: '201, Lamington Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400007', createdAt: daysAgo(58) },
      { id: 'c5', name: 'Priya Boutique', contact: 'Priya Menon', phone: '97400 22334', email: 'hello@priyaboutique.in', gstin: '', address: '7, Church Street', city: 'Bengaluru', state: 'Karnataka', pincode: '560001', createdAt: daysAgo(31) },
      { id: 'c6', name: 'Walk-in Customer', contact: 'Counter sale', phone: '', email: '', gstin: '', address: '', city: 'Bengaluru', state: 'Karnataka', pincode: '', createdAt: daysAgo(200) },
      { id: 'c7', name: 'Kumar Medicals', contact: 'Vijay Kumar', phone: '90080 66554', email: 'kumarmeds@gmail.com', gstin: '29WXYZ1234K1Z9', address: '31, 8th Main, Indiranagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560038', createdAt: daysAgo(20) }
    ];

    var vendors = [
      { id: 'v1', name: 'Nandini Distributors', contact: 'Mahesh', phone: '98440 12345', gstin: '29NANDI1234A1Z1', city: 'Bengaluru', state: 'Karnataka' },
      { id: 'v2', name: 'Unilever Wholesale', contact: 'Rita Fernandes', phone: '98200 44556', gstin: '27UNILV5678B1Z3', city: 'Mumbai', state: 'Maharashtra' },
      { id: 'v3', name: 'Sri Balaji Agencies', contact: 'Balaji', phone: '99630 77881', gstin: '29BALAJ9911C1Z7', city: 'Bengaluru', state: 'Karnataka' }
    ];

    var company = {
      name: 'Sharma Traders',
      legalName: 'Sharma Traders',
      gstin: '29AAACS1234D1Z4',
      phone: '98801 23456',
      email: 'billing@sharmatraders.in',
      address: 'No. 42, 1st Main Road, Koramangala 5th Block',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560095',
      prefix: 'INV',
      terms: 'Goods once sold will not be taken back. Payment due within 15 days.',
      bank: 'HDFC Bank • Current A/c 50200012345678 • IFSC HDFC0001234',
      upi: 'sharmatraders@okhdfcbank',
      invoiceCounters: { invoice: 10, estimate: 3, purchase: 2 }
    };

    function line(pid, qty, disc) {
      var p = products.filter(function (x) { return x.id === pid; })[0];
      return { productId: p.id, name: p.name, hsn: p.hsn, qty: qty, rate: p.price, disc: disc || 0, tax: p.tax, unit: p.unit };
    }

    function doc(cfg) {
      return {
        id: cfg.id,
        type: cfg.type || 'invoice',
        number: cfg.number,
        customerId: cfg.customerId || null,
        vendorId: cfg.vendorId || null,
        date: cfg.date,
        dueDate: cfg.dueDate || cfg.date,
        items: cfg.items,
        extraDiscount: cfg.extraDiscount || 0,
        notes: cfg.notes || '',
        statusNote: '',
        payments: cfg.payments || [],
        draft: !!cfg.draft,
        stockApplied: (cfg.type || 'invoice') === 'invoice' ? 'done' : ((cfg.type || 'invoice') === 'purchase' ? 'seed' : true),
        createdAt: cfg.date + 'T10:00:00'
      };
    }

    function pay(id, amount, date, mode) {
      return { id: id, amount: amount, date: date, mode: mode || 'UPI', note: '' };
    }

    var invoices = [
      doc({ id: 'd1', number: 'INV-2026-0001', customerId: 'c1', date: daysAgo(28), dueDate: daysAgo(13), items: [line('p1', 4), line('p2', 10), line('p9', 2)], payments: [pay('pay1', 2600, daysAgo(24), 'UPI')] }),
      doc({ id: 'd2', number: 'INV-2026-0002', customerId: 'c2', date: daysAgo(21), dueDate: daysAgo(6), items: [line('p5', 3), line('p6', 6), line('p8', 5, 5)], payments: [pay('pay2', 1500, daysAgo(15), 'Cash')] }),
      doc({ id: 'd3', number: 'INV-2026-0003', customerId: 'c3', date: daysAgo(14), dueDate: daysAgo(1), items: [line('p12', 3, 5), line('p11', 20), line('p10', 6)], payments: [] }),
      doc({ id: 'd4', number: 'INV-2026-0004', customerId: 'c4', date: daysAgo(10), dueDate: daysAgo(-5), items: [line('p9', 8), line('p1', 6), line('p3', 12)], payments: [pay('pay3', 7000, daysAgo(9), 'Bank Transfer')] }),
      doc({ id: 'd5', number: 'INV-2026-0005', customerId: 'c5', date: daysAgo(6), dueDate: daysAgo(-9), items: [line('p13', 6), line('p6', 3)], payments: [] }),
      doc({ id: 'd6', number: 'INV-2026-0006', customerId: 'c6', date: daysAgo(3), dueDate: daysAgo(-12), items: [line('p2', 4), line('p14', 6), line('p7', 2)], payments: [pay('pay4', 200, daysAgo(3), 'Cash')] }),
      doc({ id: 'd7', number: 'INV-2026-0007', customerId: 'c1', date: daysAgo(1), dueDate: daysAgo(-14), items: [line('p1', 2), line('p4', 4), line('p9', 3)], payments: [] }),
      doc({ id: 'd8', number: 'INV-2026-0008', customerId: 'c7', date: daysAgo(2), dueDate: daysAgo(-13), items: [line('p3', 10), line('p8', 8), line('p10', 4)], payments: [pay('pay5', 1500, daysAgo(1), 'UPI')] }),
      doc({ id: 'd9', number: 'INV-2026-0009', customerId: 'c4', date: daysAgo(2), dueDate: daysAgo(-13), items: [line('p12', 2), line('p11', 10)], payments: [] }),
      doc({ id: 'd10', number: 'INV-2026-0010', customerId: 'c6', date: today(), dueDate: today(), items: [line('p2', 3), line('p14', 2)], payments: [pay('pay6', 100, today(), 'Cash')] })
    ];

    var estimates = [
      doc({ id: 'e1', type: 'estimate', number: 'EST-2026-0001', customerId: 'c2', date: daysAgo(5), dueDate: daysAgo(-10), items: [line('p9', 10), line('p1', 8)], payments: [] }),
      doc({ id: 'e2', type: 'estimate', number: 'EST-2026-0002', customerId: 'c5', date: daysAgo(3), dueDate: daysAgo(-12), items: [line('p13', 12)], payments: [] }),
      doc({ id: 'e3', type: 'estimate', number: 'EST-2026-0003', customerId: 'c3', date: daysAgo(1), dueDate: daysAgo(-14), items: [line('p12', 4), line('p11', 30), line('p10', 10)], payments: [] })
    ];

    var purchases = [
      doc({ id: 'pu1', type: 'purchase', number: 'PUR-2026-0001', vendorId: 'v1', date: daysAgo(12), dueDate: daysAgo(-3), items: [line('p4', 24), line('p5', 12), line('p14', 48)], payments: [pay('pp1', 8000, daysAgo(10), 'Bank Transfer')] }),
      doc({ id: 'pu2', type: 'purchase', number: 'PUR-2026-0002', vendorId: 'v2', date: daysAgo(4), dueDate: daysAgo(-11), items: [line('p6', 30), line('p7', 40), line('p8', 24)], payments: [] })
    ];

    var expenses = [
      { id: 'x1', date: daysAgo(1), category: 'Shop Rent', vendor: 'Landlord', amount: 18000, mode: 'Bank Transfer', note: 'December rent' },
      { id: 'x2', date: daysAgo(2), category: 'Electricity', vendor: 'BESCOM', amount: 3240, mode: 'UPI', note: 'Nov bill' },
      { id: 'x3', date: daysAgo(4), category: 'Transport', vendor: 'Porter', amount: 860, mode: 'UPI', note: 'Stock delivery' },
      { id: 'x4', date: daysAgo(7), category: 'Packaging', vendor: 'Sri Ram Traders', amount: 1450, mode: 'Cash', note: 'Carry bags & cartons' },
      { id: 'x5', date: daysAgo(9), category: 'Salaries', vendor: 'Staff', amount: 24000, mode: 'Bank Transfer', note: '2 staff — Nov' },
      { id: 'x6', date: daysAgo(16), category: 'Internet', vendor: 'Airtel', amount: 999, mode: 'UPI', note: 'Broadband' },
      { id: 'x7', date: daysAgo(20), category: 'Marketing', vendor: 'Meta Ads', amount: 2500, mode: 'Card', note: 'Local promotion' }
    ];

    var movements = [
      { id: 'm1', productId: 'p1', type: 'in', qty: 20, date: daysAgo(12), note: 'Purchase PUR-2026-0001' },
      { id: 'm2', productId: 'p4', type: 'out', qty: 4, date: daysAgo(1), note: 'Invoice INV-2026-0007' },
      { id: 'm3', productId: 'p7', type: 'out', qty: 2, date: daysAgo(3), note: 'Invoice INV-2026-0006' },
      { id: 'm4', productId: 'p11', type: 'in', qty: 40, date: daysAgo(8), note: 'Stock correction' },
      { id: 'm5', productId: 'p3', type: 'out', qty: 10, date: daysAgo(2), note: 'Invoice INV-2026-0008' }
    ];

    return {
      version: 1,
      company: company,
      customers: customers,
      vendors: vendors,
      products: products,
      documents: invoices.concat(estimates, purchases),
      expenses: expenses,
      movements: movements,
      activity: [
        { id: 'a1', date: daysAgo(1), text: 'Invoice INV-2026-0007 created for Ramesh Kirana Store', kind: 'invoice' },
        { id: 'a2', date: daysAgo(1), text: 'Payment of ₹1,500 recorded via UPI', kind: 'payment' },
        { id: 'a3', date: daysAgo(2), text: 'Invoice INV-2026-0009 created for Anand Traders', kind: 'invoice' },
        { id: 'a4', date: daysAgo(3), text: 'Low stock alert: Parle-G Gold Biscuit 800g', kind: 'stock' },
        { id: 'a5', date: daysAgo(4), text: 'Purchase PUR-2026-0002 added from Unilever Wholesale', kind: 'purchase' }
      ],
      createdAt: new Date().toISOString()
    };
  }

  /* ---------- persistence ---------- */
  var db;
  try {
    db = JSON.parse(localStorage.getItem(KEY));
  } catch (e) { db = null; }
  if (!db || !db.company || !Array.isArray(db.documents)) {
    db = seed();
    persist();
  }

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* storage may be unavailable */ }
  }

  function reset() {
    db = seed();
    persist();
    return db;
  }

  /* ---------- lookups ---------- */
  function product(id) { return db.products.filter(function (p) { return p.id === id; })[0] || null; }
  function customer(id) { return db.customers.filter(function (c) { return c.id === id; })[0] || null; }
  function vendor(id) { return db.vendors.filter(function (v) { return v.id === id; })[0] || null; }
  function docById(id) { return db.documents.filter(function (d) { return d.id === id; })[0] || null; }
  function party(doc) {
    if (!doc) return null;
    return doc.type === 'purchase' ? vendor(doc.vendorId) : customer(doc.customerId);
  }
  function docs(type) {
    return db.documents.filter(function (d) { return d.type === type; });
  }
  function invoices() { return docs('invoice'); }

  /* ---------- billing math ---------- */
  function docTotals(doc) {
    var subtotal = 0, itemDiscount = 0, taxable = 0, taxTotal = 0;
    (doc.items || []).forEach(function (it) {
      var qty = Number(it.qty) || 0;
      var rate = Number(it.rate) || 0;
      var disc = Number(it.disc) || 0;
      var taxRate = Number(it.tax) || 0;
      var base = qty * rate;
      var d = base * disc / 100;
      var t = base - d;
      subtotal += base;
      itemDiscount += d;
      taxable += t;
      taxTotal += t * taxRate / 100;
    });
    var extra = Number(doc.extraDiscount) || 0;
    var gross = taxable + taxTotal;
    var raw = gross - extra;
    var rounded = Math.round(raw);
    var roundOff = rounded - raw;
    var partyRec = party(doc);
    var companyState = (db.company.state || '').toLowerCase();
    var partyState = partyRec && partyRec.state ? partyRec.state.toLowerCase() : companyState;
    var interState = !!(partyState && companyState && partyState !== companyState);
    var cgst = interState ? 0 : taxTotal / 2;
    var sgst = interState ? 0 : taxTotal / 2;
    var igst = interState ? taxTotal : 0;
    return {
      subtotal: round2(subtotal),
      itemDiscount: round2(itemDiscount),
      taxable: round2(taxable),
      taxTotal: round2(taxTotal),
      extraDiscount: round2(extra),
      gross: round2(gross),
      roundOff: round2(roundOff),
      total: rounded,
      cgst: round2(cgst),
      sgst: round2(sgst),
      igst: round2(igst),
      interState: interState
    };
  }

  function docPaid(doc) {
    return round2((doc.payments || []).reduce(function (s, p) { return s + (Number(p.amount) || 0); }, 0));
  }
  function docBalance(doc) {
    return round2(docTotals(doc).total - docPaid(doc));
  }
  function docStatus(doc) {
    if (doc.draft) return 'draft';
    if (doc.type !== 'invoice' && doc.type !== 'purchase') {
      return doc.converted ? 'converted' : 'open';
    }
    var t = docTotals(doc);
    var paid = docPaid(doc);
    if (paid >= t.total - 0.01) return 'paid';
    if (paid > 0.01) return 'partial';
    if (doc.dueDate && doc.dueDate < today()) return 'overdue';
    return 'unpaid';
  }

  function customerBalance(customerId) {
    return round2(invoices().reduce(function (s, d) {
      if (d.draft || d.customerId !== customerId) return s;
      var b = docBalance(d);
      return b > 0 ? s + b : s;
    }, 0));
  }
  function vendorBalance(vendorId) {
    return round2(docs('purchase').reduce(function (s, d) {
      if (d.vendorId !== vendorId) return s;
      var b = docBalance(d);
      return b > 0 ? s + b : s;
    }, 0));
  }
  function customerSales(customerId) {
    return round2(invoices().reduce(function (s, d) {
      if (d.draft || d.customerId !== customerId) return s;
      return s + docTotals(d).total;
    }, 0));
  }

  /* ---------- numbering & mutations ---------- */
  function nextNumber(type) {
    var prefix = type === 'estimate' ? 'EST' : type === 'purchase' ? 'PUR' : (db.company.prefix || 'INV');
    var year = new Date().getFullYear();
    var max = 0;
    db.documents.forEach(function (d) {
      if (d.type !== (type || 'invoice')) return;
      var m = String(d.number || '').match(/(\d+)\s*$/);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    var n = max + 1;
    return prefix + '-' + year + '-' + String(n).padStart(4, '0');
  }

  function stockAppliedDone(doc) {
    return doc && (doc.stockApplied === 'done' || doc.stockApplied === true || doc.stockApplied === 'seed');
  }
  function addDocument(doc) {
    db.documents.unshift(doc);
    // Apply stock: invoice sells stock out (-1), purchase brings stock in (+1).
    if (!doc.draft && (doc.type === 'invoice' || doc.type === 'purchase') && !stockAppliedDone(doc)) {
      applyStock(doc, doc.type === 'purchase' ? 1 : -1);
    }
    addActivity((doc.type === 'invoice' ? 'Invoice ' : doc.type === 'estimate' ? 'Estimate ' : 'Purchase ') + doc.number + ' created' + (party(doc) ? ' for ' + party(doc).name : ''));
    persist();
    return doc;
  }

  function updateDocument(doc) {
    var idx = db.documents.findIndex(function (d) { return d.id === doc.id; });
    if (idx > -1) {
      var old = db.documents[idx];
      var oldSnap = JSON.parse(JSON.stringify(old));
      if (doc.type === 'invoice') {
        // Rely on the stored stockApplied marker, not oldSnap.draft (caller may have mutated the same object reference).
        var wasApplied = stockAppliedDone(oldSnap);
        var nowFinal = !doc.draft;
        if (nowFinal && !wasApplied) {
          /* Draft (never applied) being finalised: apply stock once. */
          applyStock(doc, -1);
          doc.stockApplied = 'done';
        } else if (nowFinal && wasApplied) {
          /* Already-applied invoice edited: reconcile line differences. */
          (oldSnap.items || []).forEach(function (it) {
            var p = product(it.productId);
            if (!p || p.stock === null) return;
            p.stock = Math.max(0, p.stock + (Number(it.qty) || 0));
          });
          (doc.items || []).forEach(function (it) {
            var p = product(it.productId);
            if (!p || p.stock === null) return;
            p.stock = Math.max(0, p.stock - (Number(it.qty) || 0));
          });
          doc.stockApplied = 'done';
        } else if (!nowFinal && wasApplied) {
          /* Finalised invoice reverted to draft: return stock. */
          (oldSnap.items || []).forEach(function (it) {
            var p = product(it.productId);
            if (!p || p.stock === null) return;
            var qty = Number(it.qty) || 0;
            p.stock = Math.max(0, p.stock + qty);
            db.movements.unshift({ id: uid('m'), productId: p.id, type: 'in', qty: qty, date: doc.date || today(), note: 'Invoice ' + (oldSnap.number || doc.number) + ' reverted to draft' });
          });
          doc.stockApplied = false;
        } else {
          /* Draft saved as draft: never touch stock. */
          doc.stockApplied = false;
        }
      } else if (doc.type === 'purchase') {
        // Purchases are recorded as final documents; reconcile if lines changed.
        var pWasApplied = stockAppliedDone(oldSnap);
        var pNowFinal = !doc.draft;
        if (pNowFinal && !pWasApplied) {
          applyStock(doc, 1);
          doc.stockApplied = 'done';
        } else if (pNowFinal && pWasApplied) {
          (oldSnap.items || []).forEach(function (it) {
            var p = product(it.productId);
            if (!p || p.stock === null) return;
            p.stock = Math.max(0, p.stock - (Number(it.qty) || 0));
          });
          (doc.items || []).forEach(function (it) {
            var p = product(it.productId);
            if (!p || p.stock === null) return;
            p.stock = Math.max(0, p.stock + (Number(it.qty) || 0));
          });
          doc.stockApplied = 'done';
        } else if (!pNowFinal && pWasApplied) {
          (oldSnap.items || []).forEach(function (it) {
            var p = product(it.productId);
            if (!p || p.stock === null) return;
            var qty = Number(it.qty) || 0;
            p.stock = Math.max(0, p.stock - qty);
            db.movements.unshift({ id: uid('m'), productId: p.id, type: 'out', qty: qty, date: doc.date || today(), note: 'Purchase ' + (oldSnap.number || doc.number) + ' reverted to draft' });
          });
          doc.stockApplied = false;
        } else {
          doc.stockApplied = !!doc.stockApplied && doc.stockApplied !== false ? doc.stockApplied : false;
        }
      }
      db.documents[idx] = doc;
    }
    persist();
    return doc;
  }

  function deleteDocument(id) {
    var doc = docById(id);
    if (!doc) return;
    if (doc.type === 'invoice' && stockAppliedDone(doc) && !doc.draft) applyStock(doc, 1);
    if (doc.type === 'purchase' && stockAppliedDone(doc) && !doc.draft) applyStock(doc, -1);
    db.documents = db.documents.filter(function (d) { return d.id !== id; });
    persist();
  }

  function applyStock(doc, sign) {
    if (!doc || doc.draft) return;
    if (doc.type !== 'invoice' && doc.type !== 'purchase') return;
    (doc.items || []).forEach(function (it) {
      var p = product(it.productId);
      if (!p || p.stock === null) return;
      var qty = Number(it.qty) || 0;
      p.stock = Math.max(0, p.stock + (sign * qty));
      db.movements.unshift({
        id: uid('m'),
        productId: p.id,
        type: sign > 0 ? 'in' : 'out',
        qty: qty,
        date: doc.date || today(),
        note: (doc.type === 'invoice' ? 'Invoice ' : 'Purchase ') + doc.number
      });
    });
    doc.stockApplied = sign !== 0 ? 'done' : doc.stockApplied;
  }

  function adjustStock(productId, delta, note, type) {
    var p = product(productId);
    if (!p) return;
    p.stock = Math.max(0, (p.stock === null ? 0 : p.stock) + delta);
    db.movements.unshift({ id: uid('m'), productId: p.id, type: type || (delta >= 0 ? 'in' : 'out'), qty: Math.abs(delta), date: today(), note: note || 'Manual adjustment' });
    persist();
  }

  function addPayment(docId, payment) {
    var doc = docById(docId);
    if (!doc) return null;
    payment.id = payment.id || uid('pay');
    payment.date = payment.date || today();
    doc.payments = doc.payments || [];
    doc.payments.push(payment);
    addActivity('Payment of ' + formatINR(payment.amount) + ' recorded for ' + doc.number);
    persist();
    return payment;
  }

  function deletePayment(docId, paymentId) {
    var doc = docById(docId);
    if (!doc) return;
    doc.payments = (doc.payments || []).filter(function (p) { return p.id !== paymentId; });
    persist();
  }

  function addExpense(exp) {
    exp.id = exp.id || uid('x');
    db.expenses.unshift(exp);
    addActivity('Expense of ' + formatINR(exp.amount) + ' recorded — ' + exp.category);
    persist();
    return exp;
  }

  function deleteExpense(id) {
    db.expenses = db.expenses.filter(function (e) { return e.id !== id; });
    persist();
  }

  function upsertCustomer(c) {
    if (c.id) {
      var i = db.customers.findIndex(function (x) { return x.id === c.id; });
      if (i > -1) db.customers[i] = Object.assign(db.customers[i], c);
    } else {
      c.id = uid('c');
      c.createdAt = today();
      db.customers.unshift(c);
    }
    persist();
    return c;
  }

  function upsertProduct(p) {
    if (p.id) {
      var i = db.products.findIndex(function (x) { return x.id === p.id; });
      if (i > -1) db.products[i] = Object.assign(db.products[i], p);
    } else {
      p.id = uid('p');
      db.products.unshift(p);
      db.movements.unshift({ id: uid('m'), productId: p.id, type: 'in', qty: Number(p.stock) || 0, date: today(), note: 'Opening stock' });
    }
    persist();
    return p;
  }

  function deleteProduct(id) {
    db.products = db.products.filter(function (p) { return p.id !== id; });
    persist();
  }

  function addActivity(text, kind) {
    db.activity.unshift({ id: uid('a'), date: today(), text: text, kind: kind || 'info' });
    db.activity = db.activity.slice(0, 40);
  }

  /* ---------- formatting ---------- */
  var inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  function formatINR(n, decimals) {
    var v = Number(n) || 0;
    return decimals === false ? inr0.format(v) : inr.format(v);
  }
  function formatNum(n) {
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(n) || 0);
  }
  function prettyDate(dateStr, opts) {
    if (!dateStr) return '—';
    var d = new Date(dateStr + (dateStr.length === 10 ? 'T12:00:00' : ''));
    if (isNaN(d)) return dateStr;
    return d.toLocaleDateString('en-IN', opts || { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function shortDate(dateStr) {
    if (!dateStr) return '—';
    var d = new Date(dateStr + 'T12:00:00');
    if (isNaN(d)) return dateStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  }
  function relativeDate(dateStr) {
    var d = new Date(dateStr + 'T12:00:00');
    var t = new Date(today() + 'T12:00:00');
    var diff = Math.round((t - d) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff > 1 && diff < 7) return diff + ' days ago';
    return shortDate(dateStr);
  }
  function dueLabel(doc) {
    if (!doc.dueDate) return '';
    var d = new Date(doc.dueDate + 'T12:00:00');
    var t = new Date(today() + 'T12:00:00');
    var diff = Math.round((d - t) / 86400000);
    if (diff === 0) return 'Due today';
    if (diff > 0) return 'Due in ' + diff + ' day' + (diff === 1 ? '' : 's');
    return 'Overdue by ' + Math.abs(diff) + ' day' + (Math.abs(diff) === 1 ? '' : 's');
  }

  var ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function twoDigits(n) {
    if (n < 20) return ONES[n];
    return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  }
  function threeDigits(n) {
    var out = '';
    if (n >= 100) { out += ONES[Math.floor(n / 100)] + ' Hundred'; n %= 100; if (n) out += ' '; }
    if (n) out += twoDigits(n);
    return out;
  }
  function amountInWords(amount) {
    var rupees = Math.floor(Math.abs(Number(amount) || 0));
    var paise = Math.round((Math.abs(Number(amount) || 0) - rupees) * 100);
    if (rupees === 0 && paise === 0) return 'Zero Rupees Only';
    var parts = [];
    var crore = Math.floor(rupees / 10000000); rupees %= 10000000;
    var lakh = Math.floor(rupees / 100000); rupees %= 100000;
    var thousand = Math.floor(rupees / 1000); rupees %= 1000;
    if (crore) parts.push(twoDigits(crore) + ' Crore');
    if (lakh) parts.push(twoDigits(lakh) + ' Lakh');
    if (thousand) parts.push(twoDigits(thousand) + ' Thousand');
    if (rupees) parts.push(threeDigits(rupees));
    var words = parts.join(' ').replace(/\s+/g, ' ').trim() + ' Rupees';
    if (paise) words += ' and ' + twoDigits(paise) + ' Paise';
    return words + ' Only';
  }

  /* ---------- analytics ---------- */
  function startOfRange(days) {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (days - 1));
    return iso(d);
  }

  function salesSeries(days) {
    var series = [];
    for (var i = days - 1; i >= 0; i--) {
      var date = daysAgo(i);
      var total = invoices().reduce(function (s, d) {
        if (d.draft || d.date !== date) return s;
        return s + docTotals(d).total;
      }, 0);
      series.push({ date: date, total: round2(total) });
    }
    return series;
  }

  function stats(days) {
    days = days || 30;
    var start = startOfRange(days);
    var prevStart = startOfRange(days * 2);
    var inRange = invoices().filter(function (d) { return !d.draft && d.date >= start; });
    var prev = invoices().filter(function (d) { return !d.draft && d.date >= prevStart && d.date < start; });
    var sales = round2(inRange.reduce(function (s, d) { return s + docTotals(d).total; }, 0));
    var prevSales = round2(prev.reduce(function (s, d) { return s + docTotals(d).total; }, 0));
    var outstanding = round2(invoices().reduce(function (s, d) {
      if (d.draft) return s;
      var b = docBalance(d);
      return b > 0 ? s + b : s;
    }, 0));
    var overdue = round2(invoices().reduce(function (s, d) {
      if (d.draft) return s;
      if (docStatus(d) !== 'overdue') return s;
      return s + Math.max(0, docBalance(d));
    }, 0));
    var expensesInRange = round2(db.expenses.filter(function (e) { return e.date >= start; }).reduce(function (s, e) { return s + Number(e.amount || 0); }, 0));
    var paymentsInRange = round2(invoices().reduce(function (s, d) {
      return s + (d.payments || []).filter(function (p) { return p.date >= start; }).reduce(function (x, p) { return x + Number(p.amount || 0); }, 0);
    }, 0));
    var collected = round2(invoices().reduce(function (s, d) {
      if (d.draft) return s;
      return s + (d.payments || []).reduce(function (x, p) { return x + Number(p.amount || 0); }, 0);
    }, 0));
    var cashPayments = round2(db.documents.reduce(function (s, d) {
      return s + (d.payments || []).filter(function (p) { return String(p.mode).toLowerCase() === 'cash'; }).reduce(function (x, p) { return x + Number(p.amount || 0); }, 0);
    }, 0));
    var cashExpenses = round2(db.expenses.filter(function (e) { return String(e.mode).toLowerCase() === 'cash'; }).reduce(function (s, e) { return s + Number(e.amount || 0); }, 0));
    var tax = { cgst: 0, sgst: 0, igst: 0, total: 0 };
    inRange.forEach(function (d) {
      var t = docTotals(d);
      tax.cgst += t.cgst; tax.sgst += t.sgst; tax.igst += t.igst; tax.total += t.taxTotal;
    });
    Object.keys(tax).forEach(function (k) { tax[k] = round2(tax[k]); });
    var trend = prevSales > 0 ? round2((sales - prevSales) / prevSales * 100) : (sales > 0 ? 100 : 0);
    return {
      days: days, start: start, sales: sales, prevSales: prevSales, trend: trend,
      count: inRange.length, outstanding: outstanding, overdue: overdue,
      expenses: expensesInRange, payments: paymentsInRange, collected: collected,
      cashInHand: round2(15000 + cashPayments - cashExpenses),
      tax: tax,
      series: salesSeries(Math.min(days, 30)),
      avgInvoice: inRange.length ? round2(sales / inRange.length) : 0
    };
  }

  function topProducts(days) {
    var start = startOfRange(days || 30);
    var map = {};
    invoices().forEach(function (d) {
      if (d.draft || d.date < start) return;
      (d.items || []).forEach(function (it) {
        var key = it.productId || it.name;
        if (!map[key]) map[key] = { name: it.name, qty: 0, revenue: 0 };
        map[key].qty += Number(it.qty) || 0;
        var base = (Number(it.qty) || 0) * (Number(it.rate) || 0) * (1 - (Number(it.disc) || 0) / 100);
        map[key].revenue += base;
      });
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.revenue - a.revenue; });
  }

  function topCustomers(days) {
    var start = startOfRange(days || 30);
    var map = {};
    invoices().forEach(function (d) {
      if (d.draft || d.date < start || !d.customerId) return;
      if (!map[d.customerId]) map[d.customerId] = { customerId: d.customerId, sales: 0, count: 0 };
      map[d.customerId].sales += docTotals(d).total;
      map[d.customerId].count++;
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.sales - a.sales; });
  }

  function lowStock() {
    return db.products.filter(function (p) {
      if (p.stock === null) return false;
      return p.stock <= (p.stock === 0 ? 0 : p.lowAt || 0);
    }).sort(function (a, b) { return a.stock - b.stock; });
  }

  function stockValue() {
    return round2(db.products.reduce(function (s, p) {
      if (p.stock === null) return s;
      return s + (Number(p.stock) || 0) * (Number(p.cost) || Number(p.price) || 0);
    }, 0));
  }

  function searchAll(q) {
    q = String(q || '').toLowerCase().trim();
    if (!q) return [];
    var out = [];
    invoices().forEach(function (d) {
      var p = party(d);
      var hay = (d.number + ' ' + (p ? p.name : '')).toLowerCase();
      if (hay.indexOf(q) > -1) out.push({ kind: 'Invoice', label: d.number, sub: p ? p.name : '', amount: formatINR(docTotals(d).total), route: '#/invoices/' + d.id, icon: 'invoice' });
    });
    db.customers.forEach(function (c) {
      if ((c.name + ' ' + (c.phone || '') + ' ' + (c.gstin || '')).toLowerCase().indexOf(q) > -1) {
        out.push({ kind: 'Customer', label: c.name, sub: c.phone || c.city || '', amount: formatINR(customerBalance(c.id)), route: '#/customers/' + c.id, icon: 'customers' });
      }
    });
    db.products.forEach(function (p) {
      if ((p.name + ' ' + (p.sku || '') + ' ' + (p.hsn || '')).toLowerCase().indexOf(q) > -1) {
        out.push({ kind: 'Product', label: p.name, sub: (p.sku || '') + ' • ' + formatINR(p.price), amount: p.stock === null ? 'Service' : p.stock + ' in stock', route: '#/products', icon: 'package' });
      }
    });
    return out.slice(0, 12);
  }

  function exportCsv(filename, rows) {
    if (!rows.length) return;
    var headers = Object.keys(rows[0]);
    var csv = [headers.join(',')].concat(rows.map(function (r) {
      return headers.map(function (h) {
        var v = r[h] == null ? '' : String(r[h]);
        return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(',');
    })).join('\n');
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename || 'export.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 100);
  }

  window.DB = {
    data: function () { return db; },
    persist: persist,
    reset: reset,
    uid: uid,
    today: today,
    daysAgo: daysAgo,
    addDays: addDays,
    monthKey: monthKey,
    round2: round2,
    avatarColor: avatarColor,
    product: product,
    customer: customer,
    vendor: vendor,
    party: party,
    docById: docById,
    docs: docs,
    invoices: invoices,
    docTotals: docTotals,
    docPaid: docPaid,
    docBalance: docBalance,
    docStatus: docStatus,
    customerBalance: customerBalance,
    customerSales: customerSales,
    vendorBalance: vendorBalance,
    nextNumber: nextNumber,
    addDocument: addDocument,
    updateDocument: updateDocument,
    deleteDocument: deleteDocument,
    adjustStock: adjustStock,
    addPayment: addPayment,
    deletePayment: deletePayment,
    addExpense: addExpense,
    deleteExpense: deleteExpense,
    upsertCustomer: upsertCustomer,
    upsertProduct: upsertProduct,
    deleteProduct: deleteProduct,
    addActivity: addActivity,
    formatINR: formatINR,
    formatNum: formatNum,
    prettyDate: prettyDate,
    shortDate: shortDate,
    relativeDate: relativeDate,
    dueLabel: dueLabel,
    amountInWords: amountInWords,
    stats: stats,
    topProducts: topProducts,
    topCustomers: topCustomers,
    lowStock: lowStock,
    stockValue: stockValue,
    searchAll: searchAll,
    exportCsv: exportCsv,
    clamp: clamp
  };
})();
