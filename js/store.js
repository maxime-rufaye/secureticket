/* SecureTicket - state, persistence and the rotating ticket code.
   Everything is kept in localStorage so the demo works on GitHub Pages with no server. */
(function () {
  const KEY = 'secureticket-v1';
  const CODE_WINDOW = 30000; // a new ticket code every 30 seconds

  // Small fast string hash (cyrb53) - good enough for a demo, NOT for real security.
  function hash(str, seed = 0) {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  function rng(seed) { let s = hash(seed); return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

  function seatId(r, c) { return String.fromCharCode(65 + r) + (c + 1); }

  function fresh() {
    const sold = {};
    SEED.events.forEach(e => {
      const rand = rng(e.id);
      sold[e.id] = [];
      for (let r = 0; r < e.rows; r++) for (let c = 0; c < e.cols; c++)
        if (e.soldPct >= 1 || rand() < e.soldPct) sold[e.id].push(seatId(r, c));
    });
    return {
      user: null,
      events: JSON.parse(JSON.stringify(SEED.events)),
      sold,
      tickets: [],
      notifications: [],
      waitlist: {},          // eventId -> true if this user joined
      flagged: SEED.flagged.map(f => ({ ...f, status: 'open' })),
      stats: {}              // eventId -> { transferred, soldBack, scanned }
    };
  }

  let state;
  function load() {
    try { state = JSON.parse(localStorage.getItem(KEY)) || fresh(); }
    catch (e) { state = fresh(); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked: keep in memory */ } }
  load();

  const Store = {
    get state() { return state; },
    save,
    reset() { state = fresh(); save(); },
    uid, seatId,
    hashPw(pw) { return hash('secureticket:' + pw, 7).toString(36); }, // demo only - a real app hashes on the server (bcrypt/argon2)

    // Sign in as the built-in demo fan. First time: create the verified account and give it two tickets.
    signInDemo() {
      const d = SEED.demoAccount, email = d.email.toLowerCase();
      state.user = { email, phone: d.phone, legalName: d.legalName, verified: true, step: 4, signedIn: true, pwHash: Store.hashPw(d.password), demo: true, createdAt: Date.now() };
      if (!state.tickets.some(t => t.ownerEmail === email || t.buyerEmail === email)) {
        [['spring-concert', 0], ['comedy-show', 1]].forEach(([eid, n]) => {
          const ev = Store.event(eid); if (!ev) return;
          const sold = state.sold[eid];
          let seat = null;
          for (let r = 0; r < ev.rows && !seat; r++) for (let c = 0; c < ev.cols && !seat; c++) { const s = seatId(r, c); if (!sold.includes(s)) seat = s; }
          if (!seat) return;
          sold.push(seat);
          state.tickets.push({ id: uid('tk'), orderId: uid('ord'), eventId: eid, seat, price: ev.price, buyerEmail: email, ownerEmail: email,
            holder: d.legalName, status: 'active', secret: uid('sec') + Math.random().toString(36).slice(2), purchasedAt: Date.now() - (n + 1) * 864e5 });
        });
        Store.notify('Welcome to the demo', 'You are signed in as Alex Rivera, a verified fan with 2 tickets.', 'green');
      }
      save();
    },

    event(id) { return state.events.find(e => e.id === id); },
    stat(id) { return state.stats[id] || (state.stats[id] = { transferred: 0, soldBack: 0, scanned: 0 }); },

    notify(title, body, kind = 'blue') {
      state.notifications.unshift({ id: uid('n'), title, body, kind, at: Date.now(), read: false });
      save();
    },
    unread() { return state.notifications.filter(n => !n.read).length; },

    verifiedUser(email) {
      const e = String(email || '').trim().toLowerCase();
      if (state.user && state.user.verified && state.user.email.toLowerCase() === e) return { email: e, name: state.user.legalName };
      return SEED.verifiedUsers.find(u => u.email === e) || null;
    },

    myTickets() {
      if (!state.user) return [];
      const me = state.user.email.toLowerCase();
      return state.tickets.filter(t => t.ownerEmail === me && ['active', 'pending', 'used'].includes(t.status));
    },
    ticketsFor(eventId) { return Store.myTickets().filter(t => t.eventId === eventId); },

    // Hours until the event starts (negative = already started).
    hoursUntil(ev) { return (new Date(ev.date + 'T' + ev.time) - Date.now()) / 36e5; },
    transfersOpen(ev) { return ev.rules.transfers && (!ev.rules.cutoff24h || Store.hoursUntil(ev) > 24); },

    // ---- Rotating code ----
    window(now = Date.now()) { return Math.floor(now / CODE_WINDOW); },
    secondsLeft(now = Date.now()) { return Math.ceil((CODE_WINDOW - (now % CODE_WINDOW)) / 1000); },
    codeFor(ticket, win = Store.window()) {
      const n = hash(ticket.secret + ':' + win).toString(36).toUpperCase().padStart(8, '0').slice(-8);
      return n.slice(0, 4) + '-' + n.slice(4);
    },
    qrText(ticket) { return 'ST1|' + ticket.id + '|' + Store.codeFor(ticket); },

    // Gate check: accepts the full QR text or only the 8-character code.
    verifyCode(input) {
      const raw = String(input || '').trim().toUpperCase();
      const code = (raw.split('|').pop() || '').replace(/\s/g, '');
      if (!/^[0-9A-Z]{4}-?[0-9A-Z]{4}$/.test(code)) return { kind: 'invalid', reason: 'That is not a SecureTicket code.' };
      const norm = code.length === 8 ? code.slice(0, 4) + '-' + code.slice(4) : code;
      const now = Store.window();
      for (const t of state.tickets) {
        if (!['active', 'used'].includes(t.status)) continue;
        if (Store.codeFor(t, now) === norm || Store.codeFor(t, now - 1) === norm) return { kind: t.status === 'used' ? 'used' : 'ok', ticket: t };
      }
      for (const t of state.tickets) {   // a code from a few minutes ago = screenshot
        for (let w = 2; w <= 20; w++) if (Store.codeFor(t, now - w) === norm) return { kind: 'expired', ticket: t };
      }
      return { kind: 'invalid', reason: 'No ticket matches this code.' };
    },

    admit(ticket) {
      ticket.status = 'used';
      ticket.usedAt = Date.now();
      ticket.usedGate = 'Gate 3';
      Store.stat(ticket.eventId).scanned++;
      save();
    }
  };

  window.Store = Store;
})();
