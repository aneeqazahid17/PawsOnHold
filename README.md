# PawsOnHold - Campus Pet Care

A free, campus-only web platform that connects pet owners with trusted student caregivers.
Owners register with their pet's details, caregivers register with their availability, and the site **automatically matches** them.
When an owner and a caregiver **select each other**, contact details and a chat unlock.

Course project: CS Web Engineering, NUST SEECS (Fall 2026) - Website Implementation stage.

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| Front end | Semantic HTML5, one external CSS file, vanilla JavaScript (`fetch`) | Simple, no build step, easy to explain |
| Server | Node.js + Express 4 | REST API and static file hosting |
| Database | MongoDB + Mongoose | Document model fits profiles; Mongoose gives schemas and validation |
| Auth | bcryptjs (password hashing) + JSON Web Token in an `httpOnly` cookie | No plain-text passwords, token not readable by page scripts |
| Security | helmet (headers + CSP), express-rate-limit, multer (upload limits) | See "Security measures" |
| Fonts | Inter and Poppins (self-hosted, SIL Open Font License) | Works offline |
| Tests | Node's built-in test runner (`node --test`) | No extra dependency |

Libraries used (cited as required): express, mongoose, bcryptjs, jsonwebtoken, cookie-parser, multer, helmet, express-rate-limit, dotenv.

## Run it locally

You need **Node.js 18+** and **MongoDB** (local install, or a free MongoDB Atlas cluster).

```bash
npm install
cp .env.example .env          # then edit .env (see below)
npm run seed                  # optional: demo data so dashboards are not empty
npm start                     # open http://localhost:3000
```

Edit `.env`:

* `MONGO_URI` - `mongodb://127.0.0.1:27017/pawsonhold` for local MongoDB, or your Atlas connection string.
* `JWT_SECRET` - a long random string: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
* `ALLOWED_EMAIL_DOMAINS` - comma-separated university email domains allowed to register (subdomains are included).

**Demo logins** (after `npm run seed`, password `Demo1234`): `demo.owner@nust.edu.pk` and `demo.caregiver@nust.edu.pk`.
Try it: log in as the demo owner, select **Sara Fawad** and press *Confirm selection* - she has already selected the owner, so it becomes a match. Open *my matches* to see contact details and chat.

> Seed dates are relative to the day you run `npm run seed` (caregivers free today to +14 days, pets need care +2 to +6 days), so the demo always works.

## Run the tests

```bash
npm test      # 18 automated API tests, uses a separate database "pawsonhold_test"
```

## Deploy (free)

1. **Database:** create a free cluster on MongoDB Atlas, add a database user, allow network access (0.0.0.0/0 for a demo), copy the connection string.
2. **Code:** push this repository to GitHub (the `.env` file is git-ignored, so no secrets are committed).
3. **Server:** create a *Web Service* on Render (or Railway) from the repo. Build command `npm install`, start command `npm start`.
4. **Environment variables** on the host: `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, `ALLOWED_EMAIL_DOMAINS`.
5. Optional: run `npm run seed` once (Render shell, or locally with the Atlas `MONGO_URI`) for demo data.

Note: free hosts have an ephemeral disk, so uploaded photos can disappear after a restart. For a permanent deployment store photos in object storage (future work).

## Public demo link (no hosting account needed)

While the site runs locally (`npm start`), a free Cloudflare quick tunnel gives it a temporary public `https://` address that works on any phone or laptop:

```bash
cloudflared tunnel --url http://localhost:3000
```

Open the `https://...trycloudflare.com` address it prints. The link works only while `npm start` and the tunnel are running, and changes each time the tunnel is restarted.

Repository: https://github.com/aneeqazahid17/PawsOnHold

## Project structure

```
server.js                 starts the server and connects to MongoDB
src/app.js                Express app: security headers, routes, static files, error handling
src/config.js             settings read from environment variables
src/models/               Mongoose schemas: User, Pet, Match, Message
src/routes/               auth.js, dashboard.js, matches.js, profile.js
src/middleware/           auth (JWT cookie), upload (multer), errors (central handler)
src/utils/                validate.js (server-side validation), matching.js (matching rules)
scripts/seed.js           demo data
tests/api.test.js         automated tests
public/                   the website: 11 HTML pages, css/, js/, img/, fonts/
docs/                     database schema, test table, design deviations, SRS mapping
```

## Pages

Home, Register (role choice), Owner Sign Up, Caregiver Sign Up, Login, About & FAQ, Owner Dashboard, Caregiver Dashboard, My Matches (+ chat), My Profile (edit / delete account), 404.

## REST API

| Method and path | Purpose | Login needed |
|---|---|---|
| POST `/api/auth/register/owner` | Create owner + pet (multipart, optional photo) | no |
| POST `/api/auth/register/caregiver` | Create caregiver (multipart, optional photo) | no |
| POST `/api/auth/login` | Log in, sets httpOnly cookie | no |
| POST `/api/auth/logout` | Clear cookie | no |
| GET `/api/auth/me` | Who am I (used by the header) | yes |
| GET `/api/dashboard` | Automatic matches for my role | yes |
| POST `/api/matches/select` | Save my selection (`{targetIds: [...]}`) | yes |
| GET `/api/matches` | Mutual matches with contact details | yes |
| GET / POST `/api/matches/:id/messages` | Read / send chat messages | yes, members only |
| GET / PUT / DELETE `/api/profile` | Read, update, delete my account | yes |

## How matching works

A caregiver appears on an owner's dashboard when (1) they are available for the **whole** period the owner needs and (2) they chose the owner's pet type. Caregivers see the reverse. The same rule is re-checked on the server when someone presses *Confirm selection*, so edited requests cannot select strangers.

## Security measures

| Measure | Threat it addresses | Where |
|---|---|---|
| Server-side validation of every field | Bad / malicious input, broken data | `src/utils/validate.js` |
| Password hashing with bcrypt (10 rounds) | Stolen database exposing passwords | `routes/auth.js` |
| `typeof` checks on all input | NoSQL injection (`{"$ne": null}`) | `validate.js`, login route |
| `httpOnly` + `SameSite=Lax` (+ `Secure` in production) cookie | Token theft by XSS, cross-site request forgery | `middleware/auth.js` |
| Content-Security-Policy, nosniff, other helmet headers | XSS, clickjacking, MIME sniffing | `src/app.js` |
| Output written with `textContent`, never `innerHTML` | Stored XSS from names, chat, notes | `public/js/*.js` |
| Rate limit on login/register | Password guessing | `src/app.js` |
| Upload type/size limits, random file names | Malicious uploads, overwriting files | `middleware/upload.js` |
| Contact details only returned for mutual matches | Privacy leaks | `routes/matches.js` |
| Secrets in `.env` (git-ignored) | Leaked keys in the repository | `.gitignore`, `config.js` |
