# SecureTicket

**A personalized ticketing system that stops ticket scalping.**

SecureTicket ties every ticket to a verified person. Tickets are sold at face value, can only be passed on through official transfers or sell back, and show a QR code that changes every 30 seconds, so screenshots and forwarded emails can't be used to get in.

This repo is a working front-end prototype built from the SecureTicket low-fidelity design (Project Part III). It runs entirely in the browser with no server, so it can be hosted for free on GitHub Pages.

![Events page](docs/screenshots/01_events.png)

## Features

| Feature | What it does |
| --- | --- |
| Account + identity check | Email + password sign-in, a one-click demo account, and a 3-step sign-up: email and phone code, legal name and photo ID, optional selfie. Only verified accounts can buy. |
| Events and search | Search by name, venue or category, with filters (Free, Music, Sports, etc.). |
| Seat map + ticket limit | Pick seats on a map. Each verified account is limited per event (e.g. 4). |
| Named tickets / group orders | Each ticket gets a name. Friends must be verified, or their names can be added later. |
| Human check | A simple CAPTCHA question at checkout to slow down bots. |
| Rotating QR ticket | The ticket code changes every 30 seconds with a countdown. |
| Transfer | Send a ticket to a verified friend. The name changes and the old code stops working. |
| Sell back at face value | Return a ticket for a refund. It goes to the waitlist first. |
| Waitlist | Sold-out events let fans join a waitlist. |
| Gate scanner (staff) | Type or scan the code: green VALID with the holder's name, or red CHECK ID for used or old (screenshot) codes. Look up fans by name when their phone is dead. |
| Organizer dashboard | Create events, set rules (transfers, 24-hour cutoff, face-value resale, students only), see a sales report and review flagged activity. |
| Alerts | Order confirmations, transfers, refunds and security notices. |

## Try it

**Quickest way:** go to **Profile → Sign in** and click **Sign in as demo**, or type the demo login:

| Email | Password |
| --- | --- |
| `demo@secureticket.com` | `Demo1234` |

The demo account is a verified fan (Alex Rivera) who already has 2 tickets.

To try the full sign-up instead:

1. Go to **Profile → Create account** and choose a password. The demo shows the 6-digit phone code in a pop-up message.
2. Buy tickets for an event. For a friend's ticket, use a demo friend: `kevin@example.com` or `layahari@example.com`.
3. Open **My Tickets** to see the rotating QR code.
4. Open **Gate scanner**, type the code shown under the QR (or use the demo helper), and press **Check**. Check the same code again to see the "already used" warning.
5. Use **Organizer** to create an event and see it in the sales report.

Use **Profile → Reset demo data** to start over.

## Run it locally

No install is needed. Because the browser blocks some features on `file://` pages, serve the folder:

```bash
# Python 3
python -m http.server 8000
# then open http://localhost:8000
```

## Deploy to GitHub Pages

1. Create a new repository on GitHub (for example `secureticket`).
2. Upload these files to the root of the repo, or push them:
   ```bash
   git init
   git add .
   git commit -m "SecureTicket prototype"
   git branch -M main
   git remote add origin https://github.com/<your-username>/secureticket.git
   git push -u origin main
   ```
3. On GitHub, go to **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose **main** and **/ (root)**, then click **Save**.
5. After a minute or two, the site is live at `https://<your-username>.github.io/secureticket/`.

The `.nojekyll` file tells GitHub Pages to serve the files as they are.

## Project structure

```
index.html        page shell, navigation, script tags
css/styles.css    all styles (mobile first, desktop at 820px+)
js/data.js        seed events, demo verified users, flagged activity
js/store.js       state saved in localStorage + rotating ticket code + gate check
js/app.js         views and hash routing (#/, #/event/:id, #/tickets, #/scanner ...)
docs/screenshots  screenshots for this README
```

## Tech

- HTML, CSS and vanilla JavaScript (no framework, no build step)
- [qrcodejs](https://github.com/davidshimjs/qrcodejs) from cdnjs to draw QR codes
- `localStorage` for demo data
- Hash routing so every page works on GitHub Pages

## Limitations (demo only)

This is a prototype, not a production system:

- No real payments, SMS codes or ID checks. They are simulated.
- Passwords are hashed in the browser for the demo only. A real app would check passwords on a server with bcrypt or Argon2.
- All data is stored in one browser, so the scanner can only check tickets bought in the same browser.
- The rotating code uses a simple hash in the browser. A real version would generate and verify codes on a server (for example time-based one-time codes signed with a secret key) and use a payment provider such as Stripe and an identity-verification service.

## Author

Maxime Irie Boli, Montclair State University
