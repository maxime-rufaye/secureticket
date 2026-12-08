/* SecureTicket - views and routing (hash routes so it works on GitHub Pages). */
(function () {
  const S = Store;
  const app = document.getElementById('app');
  let timers = [];
  let selection = { eventId: null, seats: [] };
  let lastOrder = null;
  let signupTemp = {};

  // ---------- helpers ----------
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => n === 0 ? 'Free' : '$' + Number(n).toFixed(2);
  const fmtDate = (ev) => new Date(ev.date + 'T' + ev.time).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const fmtTime = (ms) => new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const me = () => (S.state.user && S.state.user.signedIn) ? S.state.user : null;
  const verified = () => !!(me() && me().verified);
  const go = (h) => { location.hash = h; };
  const $ = (sel, root = app) => root.querySelector(sel);
  const $$ = (sel, root = app) => [...root.querySelectorAll(sel)];
  function every(ms, fn) { const t = setInterval(fn, ms); timers.push(t); return t; }

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 3200);
  }
  function modal(html, bind) {
    const m = document.getElementById('modal');
    m.innerHTML = '<div class="card" role="dialog" aria-modal="true">' + html + '</div>';
    m.hidden = false;
    m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); };
    bind && bind(m);
    const f = m.querySelector('input, button'); f && f.focus();
  }
  function closeModal() { const m = document.getElementById('modal'); m.hidden = true; m.innerHTML = ''; }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  const ICON = {
    events: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    tickets: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/></svg>',
    alerts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/></svg>',
    profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>'
  };

  function renderNav(route) {
    const n = S.unread();
    const b = n ? '<span class="badge">' + n + '</span>' : '';
    const items = [['#/', 'Events', 'events'], ['#/tickets', 'My Tickets', 'tickets'], ['#/notifications', 'Alerts', 'alerts'], ['#/profile', 'Profile', 'profile']];
    const on = (h) => (h === '#/' ? (route === '' || route === 'event' || route === 'checkout' || route === 'confirm') : '#/' + route === h) ? 'on' : '';
    document.getElementById('tabbar').innerHTML = items.map(([h, l, i]) => `<a href="${h}" class="${on(h)}">${ICON[i]}<span>${l}${i === 'alerts' ? b : ''}</span></a>`).join('');
    document.getElementById('topnav').innerHTML = items.map(([h, l, i]) => `<a href="${h}" class="${on(h)}">${l}${i === 'alerts' ? b : ''}</a>`).join('')
      + `<a href="#/scanner" class="${on('#/scanner')}">Gate scanner</a><a href="#/organizer" class="${on('#/organizer')}">Organizer</a>`;
  }

  // ---------- Events ----------
  let filter = { q: '', cat: 'All' };
  function viewEvents() {
    const cats = ['All', 'Free', ...new Set(S.state.events.map(e => e.category))];
    app.innerHTML = `
      <div class="pagehead">
        <h1>Find your next event</h1>
        <p class="muted">Every ticket is tied to a verified name, sold at face value, and can't be resold for profit.</p>
        <form class="search" id="searchForm" role="search">
          <input id="q" type="search" placeholder="Search event, team, venue..." value="${esc(filter.q)}" aria-label="Search events">
          <button class="btn primary" type="submit">Search</button>
        </form>
        <div class="chips">${cats.map(c => `<button class="chip ${filter.cat === c ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      </div>
      <div class="grid" id="eventGrid"></div>`;
    const draw = () => {
      const q = filter.q.toLowerCase();
      const list = S.state.events.filter(e =>
        (!q || (e.name + ' ' + e.venue + ' ' + e.category).toLowerCase().includes(q)) &&
        (filter.cat === 'All' || (filter.cat === 'Free' ? e.price === 0 : e.category === filter.cat)))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      $('#eventGrid').innerHTML = list.length ? list.map(e => {
        const left = e.rows * e.cols - (S.state.sold[e.id] || []).length;
        return `<article class="card event">
          <div class="art" style="background:${esc(e.color)}"><span class="tag">${esc(e.category)}</span></div>
          <div class="body">
            <h3>${esc(e.name)}</h3>
            <div class="muted small">${esc(fmtDate(e))}</div>
            <div class="muted small">${esc(e.venue)}</div>
            <div class="row between" style="margin:6px 0 10px">
              <strong>${money(e.price)}</strong>
              ${left === 0 ? '<span class="pill red">Sold out</span>' : left < 10 ? `<span class="pill blue">${left} left</span>` : ''}
            </div>
            <a class="btn ${left ? 'primary' : ''}" href="#/event/${encodeURIComponent(e.id)}">${left ? 'Get tickets' : 'Join waitlist'}</a>
          </div></article>`;
      }).join('') : '<div class="empty">No events match your search.</div>';
    };
    draw();
    $('#searchForm').onsubmit = (e) => { e.preventDefault(); filter.q = $('#q').value; draw(); };
    $('#q').oninput = (e) => { filter.q = e.target.value; draw(); };
    $$('.chip').forEach(c => c.onclick = () => { filter.cat = c.dataset.cat; $$('.chip').forEach(x => x.classList.toggle('on', x === c)); draw(); });
  }

  // ---------- Event + seat map ----------
  function viewEvent(id) {
    const ev = S.event(id);
    if (!ev) return notFound();
    if (selection.eventId !== id) selection = { eventId: id, seats: [] };
    const sold = new Set(S.state.sold[id] || []);
    const owned = S.ticketsFor(id).length;
    const max = Math.max(0, ev.limit - owned);
    const soldOut = sold.size >= ev.rows * ev.cols;
    let rows = '';
    for (let r = 0; r < ev.rows; r++) {
      rows += `<div class="seatrow"><b>${String.fromCharCode(65 + r)}</b>`;
      for (let c = 0; c < ev.cols; c++) {
        const s = S.seatId(r, c);
        const cls = sold.has(s) ? 'sold' : selection.seats.includes(s) ? 'mine' : '';
        rows += `<button class="seat ${cls}" data-seat="${s}" ${sold.has(s) ? 'disabled' : ''} aria-label="Seat ${s}${sold.has(s) ? ', sold' : ''}" aria-pressed="${selection.seats.includes(s)}"></button>`;
      }
      rows += '</div>';
    }
    const ruleList = [
      ev.rules.faceValue && 'Resale only at face value, through SecureTicket',
      ev.rules.transfers ? 'Official transfers to verified friends' : 'Tickets cannot be transferred',
      ev.rules.cutoff24h && 'Transfers and sell back close 24 h before',
      ev.rules.studentsOnly && 'Verified students only'
    ].filter(Boolean);

    app.innerHTML = `
      <a href="#/" class="small">&larr; All events</a>
      <div class="pagehead" style="margin-top:8px">
        <h1>${esc(ev.name)}</h1>
        <p class="muted">${esc(fmtDate(ev))} &middot; ${esc(ev.venue)}</p>
      </div>
      <div class="split">
        <section class="card" aria-label="Seat map">
          <div class="stage">STAGE</div>
          <div class="seats" id="seats">${rows}</div>
          <div class="legend"><span><i></i>Open</span><span><i class="s"></i>Sold</span><span><i class="m"></i>Your pick</span></div>
        </section>
        <aside class="card stack" id="panel"></aside>
      </div>`;

    const panel = () => {
      const p = $('#panel');
      if (soldOut) {
        const joined = S.state.waitlist[id];
        p.innerHTML = `<h2>Sold out</h2>
          <p class="muted">${ev.waitlist || 0} fans are on the waitlist. When someone sells a ticket back, it's offered to the waitlist in order, at face value.</p>
          <button class="btn primary block" id="wl" ${joined ? 'disabled' : ''}>${joined ? 'You are on the waitlist' : 'Join waitlist'}</button>`;
        const b = $('#wl'); if (b && !joined) b.onclick = () => {
          if (!verified()) return askVerify();
          S.state.waitlist[id] = true; ev.waitlist = (ev.waitlist || 0) + 1; S.save();
          S.notify('Joined the waitlist', `You're #${ev.waitlist} for ${ev.name}.`, 'blue'); toast('You joined the waitlist.'); viewEvent(id); renderNav('event');
        };
        return;
      }
      const n = selection.seats.length;
      p.innerHTML = `
        <div class="row between"><h2 style="margin:0">Your tickets</h2><strong>${money(ev.price)} each</strong></div>
        <p class="muted small">Limit ${ev.limit} per verified account${owned ? ` &middot; you already have ${owned}` : ''}.</p>
        <p>${n ? 'Seats: <strong>' + selection.seats.map(esc).join(', ') + '</strong>' : 'Tap open seats on the map.'}</p>
        <div class="row between"><span>Total</span><strong>${money(ev.price * n)}</strong></div>
        <p class="hint">No hidden fees. This is the full price.</p>
        ${!verified() ? '<div class="notice warn">You need a verified account to buy. It takes about 3 minutes.</div>' : ''}
        ${max === 0 ? '<div class="notice warn">You have reached the ticket limit for this event.</div>' : ''}
        <button class="btn primary block" id="toCheckout" ${n === 0 ? 'disabled' : ''}>Continue to checkout</button>
        <ul class="small muted" style="margin:0;padding-left:18px">${ruleList.map(r => '<li>' + esc(r) + '</li>').join('')}</ul>`;
      $('#toCheckout').onclick = () => verified() ? go('#/checkout/' + encodeURIComponent(id)) : askVerify();
    };
    panel();
    $$('#seats .seat:not(.sold)').forEach(b => b.onclick = () => {
      const s = b.dataset.seat, i = selection.seats.indexOf(s);
      if (i >= 0) selection.seats.splice(i, 1);
      else if (selection.seats.length >= max) return toast(max === 0 ? 'You have reached the limit for this event.' : `You can pick up to ${max} seat${max > 1 ? 's' : ''}.`);
      else selection.seats.push(s);
      b.classList.toggle('mine', selection.seats.includes(s));
      b.setAttribute('aria-pressed', selection.seats.includes(s));
      panel();
    });
  }

  function askVerify() {
    modal(`<h2>Verify your account first</h2>
      <p class="muted">SecureTicket ties every ticket to a real, verified person so bots and scalpers can't buy them up.</p>
      <div class="row"><a class="btn primary" href="#/signup" data-close>Create account</a><a class="btn ghost" href="#/signin" data-close>I have an account</a></div>`);
  }

  // ---------- Checkout ----------
  function viewCheckout(id) {
    const ev = S.event(id);
    if (!ev) return notFound();
    if (!verified()) { go('#/signup'); return; }
    if (selection.eventId !== id || !selection.seats.length) { go('#/event/' + encodeURIComponent(id)); return; }
    const a = 2 + Math.floor(Math.random() * 7), b = 1 + Math.floor(Math.random() * 8);
    const seats = selection.seats;
    app.innerHTML = `
      <a href="#/event/${encodeURIComponent(id)}" class="small">&larr; Back to seats</a>
      <div class="pagehead" style="margin-top:8px"><h1>Checkout</h1><p class="muted">${esc(ev.name)} &middot; ${esc(fmtDate(ev))}</p></div>
      <div class="split">
        <form class="card" id="co" novalidate>
          <h2>Name on each ticket</h2>
          <p class="muted small">Each friend gets their own ticket in their own SecureTicket app. Friends must have a verified account.</p>
          <div class="field"><label>Seat ${esc(seats[0])}</label><input value="${esc(me().legalName)} (you)" disabled></div>
          ${seats.slice(1).map((s, i) => `
            <div class="field">
              <label for="f${i}">Seat ${esc(s)} &middot; friend's email</label>
              <input id="f${i}" type="email" placeholder="Leave empty to add a name later" data-friend>
              <div class="hint" id="h${i}"></div>
            </div>`).join('')}
          ${seats.length > 1 ? '<p class="hint">Names left empty must be added at least 24 hours before the event. Demo friends: kevin@example.com, layahari@example.com</p>' : ''}
          <h2 style="margin-top:18px">Quick human check</h2>
          <div class="field"><label for="cap">What is ${a} + ${b}?</label><input id="cap" inputmode="numeric" autocomplete="off"></div>
          <div class="error" id="err"></div>
          <button class="btn primary block" type="submit">Pay ${money(ev.price * seats.length)}</button>
          <p class="hint" style="text-align:center">Demo checkout: no card is charged.</p>
        </form>
        <aside class="card">
          <h2>Order summary</h2>
          <table><tbody>
            ${seats.map(s => `<tr><td>Seat ${esc(s)}</td><td class="num">${money(ev.price)}</td></tr>`).join('')}
            <tr><th>Total</th><th class="num">${money(ev.price * seats.length)}</th></tr>
          </tbody></table>
          <p class="hint" style="margin-top:10px">Fees: $0.00. You only pay face value.</p>
        </aside>
      </div>`;
    $$('[data-friend]').forEach((inp, i) => inp.oninput = () => {
      const v = inp.value.trim(), u = v && S.verifiedUser(v), h = $('#h' + i);
      h.innerHTML = !v ? '' : u ? `<span style="color:var(--green)">&#10003; ${esc(u.name)} - verified</span>` : '<span style="color:var(--red)">Not a verified SecureTicket user yet</span>';
    });
    $('#co').onsubmit = (e) => {
      e.preventDefault();
      const err = $('#err');
      if (Number($('#cap').value) !== a + b) { err.textContent = 'The answer to the human check is wrong.'; return; }
      const friends = $$('[data-friend]').map(i => i.value.trim());
      for (const f of friends) if (f && !S.verifiedUser(f)) { err.textContent = `${f} is not a verified user. Leave it empty to add a name later.`; return; }
      if (friends.filter(Boolean).some(f => f.toLowerCase() === me().email.toLowerCase())) { err.textContent = 'You already hold the first ticket.'; return; }
      // Re-check seats are still free (another tab could have bought them)
      const sold = S.state.sold[id];
      if (seats.some(s => sold.includes(s))) { err.textContent = 'One of your seats was just sold. Please pick again.'; selection.seats = []; return; }
      const orderId = S.uid('ord'), mine = me().email.toLowerCase();
      seats.forEach((s, i) => {
        const f = i === 0 ? null : friends[i - 1];
        const u = f ? S.verifiedUser(f) : null;
        S.state.tickets.push({
          id: S.uid('tk'), orderId, eventId: id, seat: s, price: ev.price,
          buyerEmail: mine,
          ownerEmail: u ? u.email : mine,
          holder: i === 0 ? me().legalName : u ? u.name : null,
          status: i === 0 || u ? 'active' : 'pending',
          secret: S.uid('sec') + Math.random().toString(36).slice(2),
          purchasedAt: Date.now()
        });
        sold.push(s);
      });
      S.notify('Order confirmed', `${seats.length} ticket${seats.length > 1 ? 's' : ''} for ${ev.name}. A confirmation email is on the way.`, 'green');
      lastOrder = { orderId, eventId: id, seats: seats.slice() };
      selection = { eventId: null, seats: [] };
      S.save();
      go('#/confirm');
    };
  }

  function viewConfirm() {
    if (!lastOrder) return go('#/tickets');
    const ev = S.event(lastOrder.eventId);
    const tks = S.state.tickets.filter(t => t.orderId === lastOrder.orderId);
    app.innerHTML = `
      <div class="card" style="max-width:560px;margin:0 auto;text-align:center">
        <div style="font-size:46px;color:var(--green)">&#10003;</div>
        <h1>You're going!</h1>
        <p class="muted">${esc(ev.name)} &middot; ${esc(fmtDate(ev))}</p>
        <table style="margin:14px 0"><thead><tr><th>Seat</th><th>Name on ticket</th></tr></thead><tbody>
          ${tks.map(t => `<tr><td>${esc(t.seat)}</td><td>${t.holder ? esc(t.holder) : '<span class="pill grey">Add later</span>'}</td></tr>`).join('')}
        </tbody></table>
        <p class="small muted">We sent a confirmation to ${esc(me().email)}. Your ticket code only appears in the app, so a forwarded email can't be used to get in.</p>
        <a class="btn primary" href="#/tickets">Go to My Tickets</a>
      </div>`;
  }

  // ---------- Account ----------
  function viewSignup() {
    const u = S.state.user;
    if (u && u.verified && u.signedIn) return go('#/profile');
    const step = u && !u.verified ? u.step : 1;
    const pct = [0, 10, 45, 80][step] || 0;
    const stepList = ['Email and phone code', 'Legal name and photo ID', 'Selfie match (optional)'];
    app.innerHTML = `
      <div class="card" style="max-width:520px;margin:0 auto">
        <h1>Create your account</h1>
        <p class="muted small">Step ${step} of 3 &middot; about ${4 - step} min left</p>
        <div class="progress"><span style="width:${pct}%"></span></div>
        <ol class="steps">${stepList.map((s, i) => `<li class="${i + 1 < step ? 'done' : i + 1 === step ? 'now' : 'todo'}">${i + 1 < step ? '&#10003; ' : (i + 1) + '. '}${s}</li>`).join('')}</ol>
        <form id="sf" novalidate></form>
        <p class="hint" style="margin-top:14px">Why do we ask? So only real fans can buy. Your ID is used once to confirm your name and is never shared with sellers. (Demo: nothing is uploaded.)</p>
      </div>`;
    const f = $('#sf');
    if (step === 1) {
      f.innerHTML = `
        <div class="field"><label for="em">Email</label><input id="em" type="email" autocomplete="email" value="${esc(signupTemp.email || '')}"></div>
        <div class="field"><label for="ph">Mobile phone</label><input id="ph" type="tel" autocomplete="tel" value="${esc(signupTemp.phone || '')}"></div>
        <div class="field"><label for="pw">Password</label><input id="pw" type="password" autocomplete="new-password" value="${esc(signupTemp.pw || '')}"><div class="hint">At least 8 characters, with a number.</div></div>
        <div class="field" id="codeField" ${signupTemp.code ? '' : 'hidden'}><label for="cd">6-digit code we texted you</label><input id="cd" inputmode="numeric" maxlength="6"></div>
        <div class="error" id="err"></div>
        <button class="btn primary block" type="submit">${signupTemp.code ? 'Verify code' : 'Send code'}</button>
        <p class="small" style="text-align:center;margin-top:10px">Already have an account? <a href="#/signin">Sign in</a></p>`;
      f.onsubmit = (e) => {
        e.preventDefault();
        const em = $('#em').value.trim(), ph = $('#ph').value.trim(), err = $('#err');
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return err.textContent = 'Enter a valid email.';
        if (ph.replace(/\D/g, '').length < 10) return err.textContent = 'Enter a phone number with at least 10 digits.';
        const pw = $('#pw').value;
        if (pw.length < 8 || !/\d/.test(pw)) return err.textContent = 'Password needs at least 8 characters, including a number.';
        if (em.toLowerCase() === SEED.demoAccount.email) return err.textContent = 'That email is the demo account. Use "Sign in as demo" on the sign-in page.';
        if (!signupTemp.code) {
          signupTemp = { email: em, phone: ph, pw, code: String(100000 + Math.floor(Math.random() * 900000)) };
          toast('Demo text message: your SecureTicket code is ' + signupTemp.code);
          return viewSignup();
        }
        if ($('#cd').value.trim() !== signupTemp.code) return err.textContent = 'That code is not right. Check the message and try again.';
        S.state.user = { email: em, phone: ph, legalName: '', verified: false, step: 2, signedIn: true, pwHash: S.hashPw(signupTemp.pw), createdAt: Date.now() };
        S.save(); signupTemp = {}; viewSignup();
      };
    } else if (step === 2) {
      f.innerHTML = `
        <div class="field"><label for="ln">Legal name (exactly as on your ID)</label><input id="ln" autocomplete="name"></div>
        <label class="drop" for="idf" id="dropLbl">Tap to add a photo of the front of your ID</label>
        <input id="idf" type="file" accept="image/*" capture="environment" hidden>
        <div class="error" id="err"></div>
        <button class="btn primary block" type="submit" style="margin-top:14px">Continue</button>`;
      let hasId = false;
      $('#idf').onchange = (e) => {
        const file = e.target.files[0]; if (!file) return;
        const r = new FileReader();
        r.onload = () => { $('#dropLbl').innerHTML = `<img src="${r.result}" alt="ID preview">ID added. Tap to change.`; hasId = true; };
        r.readAsDataURL(file);
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        const ln = $('#ln').value.trim(), err = $('#err');
        if (ln.split(/\s+/).length < 2) return err.textContent = 'Enter your first and last name.';
        if (!hasId) return err.textContent = 'Add a photo of your ID to continue.';
        Object.assign(S.state.user, { legalName: ln, step: 3 }); S.save(); viewSignup();
      };
    } else {
      f.innerHTML = `
        <p>A quick selfie lets gate staff skip ID checks for you. You can skip this.</p>
        <div class="row"><button class="btn primary" type="button" id="selfie">Take selfie</button><button class="btn ghost" type="button" id="skip">Skip for now</button></div>`;
      const done = (selfie) => {
        Object.assign(S.state.user, { verified: true, selfie, step: 4 }); S.save();
        S.notify('Account verified', 'Welcome to SecureTicket! You can now buy tickets.', 'green');
        toast('You are verified!');
        go(selection.eventId ? '#/event/' + encodeURIComponent(selection.eventId) : '#/');
      };
      $('#selfie').onclick = () => done(true);
      $('#skip').onclick = () => done(false);
    }
  }

  function viewSignin() {
    const d = SEED.demoAccount;
    app.innerHTML = `
      <div style="max-width:440px;margin:0 auto" class="stack">
        <div class="card">
          <h1>Sign in</h1>
          <form id="si" novalidate>
            <div class="field"><label for="em">Email</label><input id="em" type="email" autocomplete="username"></div>
            <div class="field"><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password"></div>
            <div class="error" id="err"></div>
            <button class="btn primary block" type="submit">Sign in</button>
          </form>
          <p class="small" style="text-align:center;margin-top:12px">New here? <a href="#/signup">Create an account</a></p>
        </div>
        <div class="card" style="background:var(--blue-soft);border-color:#c9d6f3">
          <h2 style="margin-bottom:4px">Try the demo account</h2>
          <p class="small muted">A verified fan who already has 2 tickets, so you can try every feature right away.</p>
          <table style="margin:8px 0 12px"><tbody>
            <tr><th>Email</th><td><code>${esc(d.email)}</code></td></tr>
            <tr><th>Password</th><td><code>${esc(d.password)}</code></td></tr>
          </tbody></table>
          <div class="row">
            <button class="btn primary" id="demoGo">Sign in as demo</button>
            <button class="btn" id="demoFill">Fill in the form</button>
          </div>
        </div>
      </div>`;
    const finish = () => { toast('Signed in as ' + (S.state.user.legalName || S.state.user.email)); go(selection.eventId ? '#/event/' + encodeURIComponent(selection.eventId) : '#/tickets'); };
    $('#demoGo').onclick = () => { S.signInDemo(); finish(); };
    $('#demoFill').onclick = () => { $('#em').value = d.email; $('#pw').value = d.password; $('#pw').focus(); };
    $('#si').onsubmit = (e) => {
      e.preventDefault();
      const em = $('#em').value.trim().toLowerCase(), pw = $('#pw').value, err = $('#err'), u = S.state.user;
      if (!em || !pw) return err.textContent = 'Enter your email and password.';
      if (em === d.email) {
        if (pw !== d.password) return err.textContent = 'Wrong password for the demo account. It is ' + d.password + '.';
        S.signInDemo(); return finish();
      }
      if (!u || u.email.toLowerCase() !== em) return err.textContent = 'No account with that email on this device. Create one, or use the demo account.';
      if (u.pwHash && u.pwHash !== S.hashPw(pw)) return err.textContent = 'Wrong password. Try again.';
      u.signedIn = true; S.save(); finish();
    };
  }

  function viewProfile() {
    const u = me();
    app.innerHTML = `
      <div class="pagehead"><h1>Profile</h1></div>
      <div class="split">
        <section class="card stack">
          ${u ? `
            <div class="row between"><h2 style="margin:0">${esc(u.legalName || u.email)}</h2>${u.verified ? '<span class="pill green">Verified</span>' : '<span class="pill red">Not verified</span>'}</div>
            <p class="muted small">${esc(u.email)} &middot; ${esc(u.phone)}</p>
            ${!u.verified ? '<a class="btn primary" href="#/signup">Finish verification</a>' : ''}
            <button class="btn ghost" id="out">Sign out</button>`
          : `<h2>You're not signed in</h2><div class="row"><a class="btn primary" href="#/signin">Sign in</a><a class="btn ghost" href="#/signup">Create account</a></div><p class="small muted">Just looking? Sign in with the demo account.</p>`}
        </section>
        <section class="card stack">
          <h2>Staff and organizer tools</h2>
          <a class="btn" href="#/scanner">Gate scanner</a>
          <a class="btn" href="#/organizer">Organizer dashboard</a>
          <hr style="border:0;border-top:1px solid var(--line)">
          <p class="small muted">Demo data lives only in this browser.</p>
          <button class="btn danger" id="reset">Reset demo data</button>
        </section>
      </div>`;
    const o = $('#out'); if (o) o.onclick = () => { u.signedIn = false; S.save(); toast('Signed out.'); route(); };
    $('#reset').onclick = () => modal(`<h2>Reset demo data?</h2><p class="muted">This deletes your account, tickets and alerts in this browser.</p>
      <div class="row"><button class="btn danger primary" id="yes">Reset</button><button class="btn ghost" data-close>Cancel</button></div>`,
      m => m.querySelector('#yes').onclick = () => { S.reset(); closeModal(); toast('Demo data reset.'); go('#/'); route(); });
  }

  // ---------- My tickets ----------
  function viewTickets() {
    if (!me()) {
      app.innerHTML = `<div class="card empty"><h2>Sign in to see your tickets</h2><div class="row" style="justify-content:center"><a class="btn primary" href="#/signin">Sign in</a><a class="btn ghost" href="#/signup">Create account</a></div></div>`;
      return;
    }
    const mine = S.myTickets();
    const upcoming = mine.filter(t => t.status !== 'used'), used = mine.filter(t => t.status === 'used');
    const email = me().email.toLowerCase();
    const sent = S.state.tickets.filter(t => t.buyerEmail === email && t.ownerEmail !== email && t.status === 'active');
    const card = (t) => {
      const ev = S.event(t.eventId);
      const pill = t.status === 'pending' ? '<span class="pill red">Name needed</span>' : t.status === 'used' ? '<span class="pill grey">Used</span>' : '<span class="pill green">Ready</span>';
      return `<a class="card" href="#/ticket/${encodeURIComponent(t.id)}">
        <div class="stub" style="background:${esc(ev.color)}"></div>
        <div style="flex:1"><h3>${esc(ev.name)}</h3><div class="muted small">${esc(fmtDate(ev))} &middot; Seat ${esc(t.seat)}</div></div>${pill}</a>`;
    };
    app.innerHTML = `
      <div class="pagehead"><h1>My Tickets</h1><p class="muted">Your ticket code changes every 30 seconds, so screenshots won't get anyone in.</p></div>
      <div class="tlist stack">${upcoming.length ? upcoming.map(card).join('') : '<div class="card empty">No upcoming tickets. <a href="#/">Browse events</a></div>'}</div>
      ${sent.length ? `<h2 style="margin-top:28px">Sent to friends</h2><div class="card scroll"><table><thead><tr><th>Event</th><th>Seat</th><th>Holder</th></tr></thead><tbody>
        ${sent.map(t => `<tr><td>${esc(S.event(t.eventId).name)}</td><td>${esc(t.seat)}</td><td>${esc(t.holder)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${used.length ? `<h2 style="margin-top:28px">Past</h2><div class="tlist stack">${used.map(card).join('')}</div>` : ''}`;
  }

  function viewTicket(id) {
    const t = S.state.tickets.find(x => x.id === id);
    if (!t || !me() || t.ownerEmail !== me().email.toLowerCase()) return notFound('This ticket is not in your account.');
    const ev = S.event(t.eventId);
    const open = S.transfersOpen(ev);
    if (t.status === 'pending') {
      app.innerHTML = `
        <a href="#/tickets" class="small">&larr; My Tickets</a>
        <div class="card ticket" style="margin-top:10px">
          <h2>${esc(ev.name)}</h2><p class="muted">${esc(fmtDate(ev))} &middot; Seat ${esc(t.seat)}</p>
          <div class="notice warn">Add your friend's name at least 24 hours before the event, or the ticket goes back to you.</div>
          <form id="nm" style="text-align:left;margin-top:14px" novalidate>
            <div class="field"><label for="fe">Friend's email</label><input id="fe" type="email" placeholder="kevin@example.com"><div class="hint" id="fh"></div></div>
            <button class="btn primary block">Send ticket to friend</button>
          </form>
          <button class="btn ghost block" id="keep" style="margin-top:10px">Keep it in my name for now</button>
        </div>`;
      $('#fe').oninput = (e) => { const u = S.verifiedUser(e.target.value); $('#fh').innerHTML = e.target.value ? (u ? `<span style="color:var(--green)">&#10003; ${esc(u.name)} - verified</span>` : '<span style="color:var(--red)">Not a verified user yet</span>') : ''; };
      $('#nm').onsubmit = (e) => {
        e.preventDefault(); const u = S.verifiedUser($('#fe').value);
        if (!u || u.email === me().email.toLowerCase()) return toast('Enter the email of a verified friend.');
        Object.assign(t, { holder: u.name, ownerEmail: u.email, status: 'active' }); S.save();
        S.notify('Ticket sent', `${u.name} now has seat ${t.seat} for ${ev.name}.`, 'blue'); toast('Ticket sent to ' + u.name); go('#/tickets');
      };
      $('#keep').onclick = () => { Object.assign(t, { holder: me().legalName, status: 'active' }); S.save(); viewTicket(id); };
      return;
    }
    app.innerHTML = `
      <a href="#/tickets" class="small">&larr; My Tickets</a>
      <div class="card ticket" style="margin-top:10px">
        <h2 style="margin-bottom:2px">${esc(ev.name)}</h2>
        <p class="muted small">${esc(fmtDate(ev))} &middot; ${esc(ev.venue)} &middot; Seat ${esc(t.seat)}</p>
        <div class="holder">${esc((t.holder || '').toUpperCase())}</div>
        ${t.status === 'used' ? `<div class="result bad" style="padding:18px"><strong>Used</strong> at ${esc(fmtTime(t.usedAt))}, ${esc(t.usedGate || '')}</div>` : `
          <div class="qrbox" id="qr" aria-label="Ticket QR code"></div>
          <div class="code" id="code"></div>
          <div class="ring"><span id="ring"></span></div>
          <div class="countdown" id="cd"></div>
          <p class="hint">Show this screen at the gate. Brightness up!</p>
          <div class="row" style="justify-content:center;margin-top:14px">
            <button class="btn" id="tr" ${open ? '' : 'disabled'}>Transfer</button>
            <button class="btn" id="sb" ${open ? '' : 'disabled'}>Sell back</button>
          </div>
          ${open ? '' : '<p class="hint">Transfers and sell back are closed for this ticket (within 24 h of the event or not allowed by the organizer).</p>'}`}
      </div>`;
    if (t.status === 'used') return;
    let shownWin = -1;
    const tick = () => {
      const w = S.window();
      if (w !== shownWin) { shownWin = w; drawQR($('#qr'), S.qrText(t)); $('#code').textContent = S.codeFor(t); }
      const left = S.secondsLeft();
      $('#cd').textContent = 'New code in 0:' + String(left).padStart(2, '0');
      $('#ring').style.width = (left / 30 * 100) + '%';
    };
    tick(); every(1000, tick);
    $('#tr').onclick = () => transferModal(t, ev);
    $('#sb').onclick = () => sellBackModal(t, ev);
  }

  function drawQR(el, text) {
    el.innerHTML = '';
    if (window.QRCode) {
      new QRCode(el, { text, width: 200, height: 200, correctLevel: QRCode.CorrectLevel.M });
    } else { // offline fallback: a pattern drawn from the code (not scannable)
      const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d');
      let h = 0; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      for (let i = 0; i < 25; i++) for (let j = 0; j < 25; j++) { h = (h * 1103515245 + 12345) >>> 0; if ((h >> 16) & 1 || (i < 7 && j < 7) || (i < 7 && j > 17) || (i > 17 && j < 7)) x.fillRect(i * 8, j * 8, 8, 8); }
      el.appendChild(c);
    }
  }

  function transferModal(t, ev) {
    modal(`<h2>Transfer ticket</h2>
      <p class="muted small">Send seat ${esc(t.seat)} to a friend with a verified SecureTicket account. The name on the ticket changes to theirs.</p>
      <div class="field"><label for="te">Friend's email or phone</label><input id="te" type="email" placeholder="kevin@example.com"><div class="hint" id="th">Demo friends: kevin@example.com, layahari@example.com</div></div>
      <div class="notice warn small">Transfers close 24 hours before the event.</div>
      <div class="row" style="margin-top:14px"><button class="btn primary" id="send" disabled>Send ticket</button><button class="btn ghost" data-close>Cancel</button></div>`,
      m => {
        const inp = m.querySelector('#te'), send = m.querySelector('#send'), th = m.querySelector('#th');
        inp.oninput = () => {
          const u = S.verifiedUser(inp.value);
          const self = u && u.email === me().email.toLowerCase();
          send.disabled = !u || self;
          th.innerHTML = !inp.value ? 'Demo friends: kevin@example.com, layahari@example.com' : self ? 'You already hold this ticket.' : u ? `<span style="color:var(--green)">&#10003; ${esc(u.name)} - verified</span>` : '<span style="color:var(--red)">Not a verified user. They need to create an account first.</span>';
        };
        send.onclick = () => {
          const u = S.verifiedUser(inp.value);
          Object.assign(t, { ownerEmail: u.email, holder: u.name, transferredAt: Date.now() });
          t.secret = S.uid('sec') + Math.random().toString(36).slice(2); // old codes stop working
          S.stat(ev.id).transferred++; S.save();
          S.notify('Ticket transferred', `${u.name} now has seat ${t.seat} for ${ev.name}.`, 'blue');
          closeModal(); toast('Sent to ' + u.name); go('#/tickets');
        };
      });
  }

  function sellBackModal(t, ev) {
    const wl = ev.waitlist || 0;
    modal(`<h2>Sell back</h2>
      <p class="muted small">${esc(ev.name)} &middot; Seat ${esc(t.seat)}</p>
      <div class="notice"><strong>You get back ${money(t.price)}</strong> (face value, no markup).<br>${wl ? `It will be offered to ${wl} fans on the waitlist, in order.` : 'It goes back on sale at face value.'}</div>
      <p class="small" style="margin-top:12px">Your refund is sent when someone buys it. You can't undo this.</p>
      <div class="row"><button class="btn primary" id="ok">Confirm sell back</button><button class="btn ghost" data-close>Cancel</button></div>`,
      m => m.querySelector('#ok').onclick = () => {
        t.status = 'sold-back'; t.soldBackAt = Date.now();
        const sold = S.state.sold[ev.id], i = sold.indexOf(t.seat);
        if (wl > 0) { ev.waitlist = wl - 1; }          // goes straight to the next fan on the waitlist
        else if (i >= 0) sold.splice(i, 1);             // seat opens up again
        S.stat(ev.id).soldBack++; S.save();
        S.notify('Ticket sold back', `${money(t.price)} refund for ${ev.name} is on the way.`, 'green');
        closeModal(); toast('Sold back. Refund on the way.'); go('#/tickets');
      });
  }

  // ---------- Notifications ----------
  function viewNotifications() {
    const list = S.state.notifications;
    const col = { green: 'var(--green)', blue: 'var(--blue)', red: 'var(--red)' };
    app.innerHTML = `<div class="pagehead"><h1>Alerts</h1></div>
      <div class="stack">${list.length ? list.map(n => `<div class="card note"><span class="dot" style="background:${col[n.kind] || col.blue}"></span>
        <div style="flex:1"><div class="row between"><strong>${esc(n.title)}</strong><span class="small muted">${esc(fmtTime(n.at))}</span></div><div class="muted">${esc(n.body)}</div></div></div>`).join('')
        : '<div class="card empty">No alerts yet. Order confirmations, transfers, refunds and reminders show up here.</div>'}</div>`;
    list.forEach(n => n.read = true); S.save(); renderNav('notifications');
  }

  // ---------- Gate scanner (staff) ----------
  let scanCount = 0;
  function viewScanner() {
    const evs = S.state.events;
    const demo = S.state.tickets.filter(t => t.status === 'active').slice(0, 6);
    app.innerHTML = `
      <div class="pagehead"><h1>Gate scanner</h1><p class="muted">For event staff. Scan or type the code under the fan's QR. <span id="cnt">${scanCount}</span> scanned this session.</p></div>
      <div class="split">
        <section class="card stack">
          <form id="scan" class="search" style="margin:0">
            <input id="sc" placeholder="Ticket code, e.g. 4F2A-91KD" autocomplete="off" aria-label="Ticket code">
            <button class="btn primary">Check</button>
          </form>
          <div id="res"><div class="empty">Waiting for a ticket...</div></div>
          ${demo.length ? `<details><summary class="small">Demo helper: use a live code from tickets in this browser</summary>
            <div class="stack" style="margin-top:10px">${demo.map(t => `<button class="btn ghost" data-demo="${esc(t.id)}">${esc(t.holder)} &middot; ${esc(S.event(t.eventId).name)} &middot; ${esc(t.seat)}</button>`).join('')}</div></details>` : ''}
        </section>
        <section class="card stack">
          <h2>Look up a fan</h2>
          <p class="muted small">Phone dead or no smartphone? Find the ticket by name, then match their photo ID.</p>
          <div class="field"><label for="lnm">Last name</label><input id="lnm"></div>
          <div class="field"><label for="lev">Event</label><select id="lev">${evs.map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}</select></div>
          <button class="btn" id="look">Search</button>
          <div id="lres"></div>
        </section>
      </div>`;
    const show = (r) => {
      const box = $('#res');
      if (r.kind === 'ok') {
        const ev = S.event(r.ticket.eventId);
        box.innerHTML = `<div class="result ok"><div class="big">VALID</div><h2 style="margin:8px 0 2px">${esc(r.ticket.holder)}</h2>
          <div>${esc(ev.name)} &middot; Seat ${esc(r.ticket.seat)}</div><p class="small" style="margin-top:8px">No ID check needed.</p>
          <button class="btn primary" id="adm" style="background:var(--green);border-color:var(--green)">Admit &amp; next fan</button></div>`;
        $('#adm').onclick = () => { S.admit(r.ticket); scanCount++; $('#cnt').textContent = scanCount; box.innerHTML = '<div class="empty">Admitted. Ready for the next fan.</div>'; $('#sc').value = ''; $('#sc').focus(); };
      } else if (r.kind === 'used') {
        box.innerHTML = `<div class="result bad"><div class="big">CHECK ID</div><h2 style="margin:8px 0 2px">Ticket already used</h2>
          <div>at ${esc(fmtTime(r.ticket.usedAt))}, ${esc(r.ticket.usedGate)}</div><div style="margin-top:6px">Holder: <strong>${esc(r.ticket.holder)}</strong></div>
          <div class="row" style="justify-content:center;margin-top:12px"><button class="btn danger primary" data-clear>Deny entry</button></div></div>`;
      } else if (r.kind === 'expired') {
        box.innerHTML = `<div class="result bad"><div class="big">CHECK ID</div><h2 style="margin:8px 0 2px">Old code (likely a screenshot)</h2>
          <div>Ticket holder: <strong>${esc(r.ticket.holder)}</strong>. Ask them to open the live ticket, or match photo ID.</div>
          <div class="row" style="justify-content:center;margin-top:12px">
            ${r.ticket.status === 'active' ? '<button class="btn" id="idok">ID matches - admit</button>' : ''}<button class="btn danger primary" data-clear>Deny entry</button></div></div>`;
        const b = $('#idok'); if (b) b.onclick = () => { S.admit(r.ticket); scanCount++; $('#cnt').textContent = scanCount; box.innerHTML = '<div class="empty">Admitted after ID check.</div>'; };
      } else {
        box.innerHTML = `<div class="result bad"><div class="big">INVALID</div><p style="margin-top:8px">${esc(r.reason)}</p><button class="btn danger primary" data-clear>Deny entry</button></div>`;
      }
      $$('[data-clear]', box).forEach(b => b.onclick = () => { box.innerHTML = '<div class="empty">Waiting for a ticket...</div>'; $('#sc').value = ''; });
    };
    $('#scan').onsubmit = (e) => { e.preventDefault(); show(S.verifyCode($('#sc').value)); };
    $$('[data-demo]').forEach(b => b.onclick = () => { const t = S.state.tickets.find(x => x.id === b.dataset.demo); $('#sc').value = S.codeFor(t); show(S.verifyCode($('#sc').value)); });
    $('#look').onclick = () => {
      const ln = $('#lnm').value.trim().toLowerCase(), evId = $('#lev').value;
      const hits = S.state.tickets.filter(t => t.eventId === evId && t.holder && ['active', 'used'].includes(t.status) && t.holder.toLowerCase().split(/\s+/).pop().startsWith(ln));
      $('#lres').innerHTML = !ln ? '<p class="error">Type a last name.</p>' : hits.length ? hits.map(t => `
        <div class="card" style="box-shadow:none;margin-top:10px"><strong>${esc(t.holder)}</strong><div class="small muted">Seat ${esc(t.seat)} &middot; ${t.status === 'used' ? 'Already used' : 'Not scanned yet'}</div>
        ${t.status === 'active' ? `<p class="small" style="color:var(--red);margin:6px 0">Match photo ID, then admit.</p><button class="btn primary" data-adm="${esc(t.id)}">Admit &amp; mark used</button>` : ''}</div>`).join('')
        : '<p class="muted small" style="margin-top:10px">No ticket found for that name at this event.</p>';
      $$('[data-adm]').forEach(b => b.onclick = () => { S.admit(S.state.tickets.find(x => x.id === b.dataset.adm)); scanCount++; $('#cnt').textContent = scanCount; toast('Admitted.'); $('#look').click(); });
    };
  }

  // ---------- Organizer ----------
  function viewOrganizer() {
    const evs = S.state.events;
    const rows = evs.map(e => {
      const st = S.stat(e.id), cap = e.rows * e.cols, sold = (S.state.sold[e.id] || []).length;
      return { e, cap, sold, st, rev: sold * e.price };
    });
    const maxSold = Math.max(1, ...rows.map(r => r.sold));
    app.innerHTML = `
      <div class="pagehead"><h1>Organizer dashboard</h1><p class="muted">Create events, set anti-scalping rules and watch for suspicious activity.</p></div>
      <div class="split">
        <form class="card" id="ce" novalidate>
          <h2>Create event</h2>
          <div class="field"><label for="n">Event name</label><input id="n" required></div>
          <div class="row" style="align-items:flex-start">
            <div class="field" style="flex:1 1 140px"><label for="d">Date</label><input id="d" type="date"></div>
            <div class="field" style="flex:1 1 110px"><label for="t">Time</label><input id="t" type="time" value="19:00"></div>
          </div>
          <div class="field"><label for="v">Venue</label><input id="v"></div>
          <div class="row" style="align-items:flex-start">
            <div class="field" style="flex:1 1 110px"><label for="p">Price ($0 = free)</label><input id="p" type="number" min="0" step="0.5" value="10"></div>
            <div class="field" style="flex:1 1 110px"><label for="cap">Capacity</label><select id="cap"><option value="5">50 seats</option><option value="8">80 seats</option><option value="10">100 seats</option></select></div>
            <div class="field" style="flex:1 1 110px"><label for="lim">Limit per person</label><select id="lim"><option>1</option><option>2</option><option selected>4</option><option>6</option></select></div>
          </div>
          <div class="field"><label for="cat">Category</label><select id="cat"><option>Music</option><option>Sports</option><option>Talks</option><option>Comedy</option><option>Film</option></select></div>
          <label>Rules</label>
          <label class="check"><input type="checkbox" id="r1" checked> Allow official transfers</label>
          <label class="check"><input type="checkbox" id="r2" checked> Close transfers 24 h before</label>
          <label class="check"><input type="checkbox" id="r3" checked> Resale capped at face value</label>
          <label class="check"><input type="checkbox" id="r4"> Verified students only (.edu)</label>
          <div class="error" id="err"></div>
          <button class="btn primary block" style="margin-top:8px">Publish event</button>
        </form>
        <div class="stack">
          <section class="card">
            <h2>Flagged activity</h2>
            ${S.state.flagged.map(f => `<div class="flag"><strong>${esc(f.text)}</strong><div class="small muted">${esc(f.event)}</div>
              <div class="row" style="margin-top:8px">${f.status === 'open'
                ? `<button class="btn ghost" data-f="${esc(f.id)}" data-s="reviewed">Mark reviewed</button><button class="btn danger" data-f="${esc(f.id)}" data-s="blocked">Block accounts</button>`
                : `<span class="pill ${f.status === 'blocked' ? 'red' : 'grey'}">${f.status === 'blocked' ? 'Accounts blocked' : 'Reviewed'}</span>`}</div></div>`).join('')}
          </section>
          <section class="card">
            <h2>Tickets sold</h2>
            <div class="bars">${rows.map(r => `<div class="bar"><span>${esc(r.e.name.length > 14 ? r.e.name.slice(0, 13) + '…' : r.e.name)}</span><div class="track"><div class="fill" style="width:${r.sold / maxSold * 100}%"></div></div><span class="n">${r.sold}</span></div>`).join('')}</div>
          </section>
        </div>
      </div>
      <section class="card" style="margin-top:20px">
        <h2>Sales report</h2>
        <div class="scroll"><table>
          <thead><tr><th>Event</th><th>Date</th><th class="num">Sold / cap.</th><th class="num">Transferred</th><th class="num">Sold back</th><th class="num">Scanned</th><th class="num">Revenue</th></tr></thead>
          <tbody>${rows.map(r => `<tr><td>${esc(r.e.name)}</td><td>${esc(r.e.date)}</td><td class="num">${r.sold} / ${r.cap}</td><td class="num">${r.st.transferred}</td><td class="num">${r.st.soldBack}</td><td class="num">${r.st.scanned}</td><td class="num">$${r.rev.toFixed(2)}</td></tr>`).join('')}</tbody>
        </table></div>
      </section>`;
    $$('[data-f]').forEach(b => b.onclick = () => { S.state.flagged.find(f => f.id === b.dataset.f).status = b.dataset.s; S.save(); viewOrganizer(); });
    $('#ce').onsubmit = (e) => {
      e.preventDefault();
      const name = $('#n').value.trim(), date = $('#d').value, venue = $('#v').value.trim(), err = $('#err');
      if (!name || !date || !venue) return err.textContent = 'Fill in the name, date and venue.';
      if (new Date(date + 'T' + $('#t').value) < new Date()) return err.textContent = 'Pick a date in the future.';
      const colors = ['linear-gradient(135deg,#2457c5,#16a085)', 'linear-gradient(135deg,#8e44ad,#2457c5)', 'linear-gradient(135deg,#d35400,#c0392b)', 'linear-gradient(135deg,#1f8a4c,#2457c5)'];
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) + '-' + Date.now().toString(36).slice(-4);
      S.state.events.push({
        id, name, category: $('#cat').value, date, time: $('#t').value || '19:00', venue,
        price: Math.max(0, Number($('#p').value) || 0), rows: Number($('#cap').value), cols: 10, limit: Number($('#lim').value), soldPct: 0,
        rules: { transfers: $('#r1').checked, cutoff24h: $('#r2').checked, faceValue: $('#r3').checked, studentsOnly: $('#r4').checked },
        color: colors[Math.floor(Math.random() * colors.length)]
      });
      S.state.sold[id] = []; S.save(); toast('Event published.'); go('#/event/' + id);
    };
  }

  function notFound(msg) {
    app.innerHTML = `<div class="card empty"><h2>Not found</h2><p>${esc(msg || "We couldn't find that page.")}</p><a class="btn primary" href="#/">Back to events</a></div>`;
  }

  // ---------- Router ----------
  function route() {
    timers.forEach(clearInterval); timers = [];
    closeModal();
    const [, name = '', arg = ''] = (location.hash || '#/').split('/');
    const id = decodeURIComponent(arg);
    renderNav(name);
    const views = {
      '': viewEvents, event: () => viewEvent(id), checkout: () => viewCheckout(id), confirm: viewConfirm,
      signup: viewSignup, signin: viewSignin, profile: viewProfile, tickets: viewTickets, ticket: () => viewTicket(id),
      notifications: viewNotifications, scanner: viewScanner, organizer: viewOrganizer
    };
    (views[name] || (() => notFound()))();
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', route);
  route();
})();
