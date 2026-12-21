# Test table

Automated tests: `npm test` (18 API tests, node:test, real MongoDB, separate `pawsonhold_test` database).
Last run by Aneeqa Zahid on 22 Dec 2026: 18 passing, 0 failing, 0 skipped (about 15 seconds).
Browser checks B1-B7 were first run with a scripted headless browser during development. The author also re-checked login, sign-up and chat by hand on the running site.

| ID | Requirement | Test steps | Expected result | Actual result | Pass |
|---|---|---|---|---|---|
| R1 | Owner registration | POST valid owner + pet data | 201, logged in via httpOnly SameSite=Lax cookie | As expected | Pass |
| R2 | Passwords hashed | Read user from DB after R1 | Value is a bcrypt hash, not the password | As expected | Pass |
| R3 | Unique email | Register same email twice | 409 with message on email field | As expected | Pass |
| R4 | University email only | Register with a gmail.com address | 400, "use your university email" | As expected | Pass |
| R5 | Password rules | Short password; mismatched confirmation | 400 with field errors | As expected | Pass |
| R6 | Required fields / dates | Empty name, reversed dates, past dates | 400 with field errors | As expected | Pass |
| R7 | Caregiver registration | No pet type chosen | 400 | As expected | Pass |
| R8 | Photo upload | PNG ok; HTML file; 3 MB file | PNG saved; others rejected, no account created | As expected | Pass |
| L1 | Login | Right password; wrong password; unknown email | 200; 401 with the same message for both failures | As expected | Pass |
| L2 | NoSQL injection | Login with `{"$ne": null}` objects | 400 | As expected | Pass |
| L3 | Protected routes | Call dashboard/matches/profile/me without cookie | 401 | As expected | Pass |
| L4 | Logout | Log in, log out, call /me | 200 then 401 | As expected | Pass |
| M1 | Automatic matching | Owner (cat, dates D1-D2) with 4 caregivers | Only caregivers free for all dates who like cats listed | As expected | Pass |
| M2 | Privacy | Inspect dashboard JSON (both roles) | No email, phone or hash anywhere | As expected | Pass |
| M3 | Tamper protection | Select a caregiver not on the dashboard; send object ids | 400 | As expected | Pass |
| M4 | One-sided selection | Owner selects, caregiver has not | Match count 0, `/api/matches` empty | As expected | Pass |
| M5 | Mutual match | Caregiver selects back | Both see each other's contact details | As expected | Pass |
| C1 | Chat | Both send; outsider reads/sends; empty and 501-char text | Members 201; outsider 404; invalid 400; HTML stored as text | As expected | Pass |
| C2 | Un-select | Owner clears selection | Match disappears for both | As expected | Pass |
| P1 | Profile read / update | GET, valid PUT, invalid PUT | Values saved; invalid gives field errors | As expected | Pass |
| P2 | Delete account | Wrong password, no password, correct password | 401, 400, 200; user removed; session ended | As expected | Pass |
| S1 | Security headers | GET / | CSP present, nosniff, no X-Powered-By | As expected | Pass |
| S2 | Error handling | Unknown page, unknown API route, malformed JSON | 404 page, 404 JSON, 400 | As expected | Pass |
| S3 | Rate limit scope | 5 logins then 10 /me calls | 4th-5th login blocked (429); /me never blocked | As expected | Pass |
| B1 | UI validation | Submit empty owner form in browser | Field error messages shown (9) | As expected | Pass |
| B2 | UI login/dashboard | Log in as demo owner | Redirect to owner dashboard, 7 caregiver cards, summary bar | As expected | Pass |
| B3 | UI selection + match | Select 2 caregivers, confirm | "1 new match"; My matches shows contact details | As expected | Pass |
| B4 | UI chat + XSS | Send `<b>x</b>` | Shown literally, not rendered as bold | As expected | Pass |
| B5 | Role guard | Caregiver opens owner dashboard | Redirected to caregiver dashboard | As expected | Pass |
| B6 | UI sign-up with photo | Fill owner form, attach PNG, submit | Preview shown, account created, dashboard opens | As expected | Pass |
| B7 | Responsive | Desktop, tablet (820 px), mobile (500 px) | No horizontal scrolling; mobile menu works | As expected | Pass |

## Bugs found and fixed during testing
1. **Rate limiter locked out normal users.** It was applied to all `/api/auth/*` routes, so the `/me` call every page makes used up the 20-per-15-minutes allowance. Fixed by limiting only login and register; regression test S3 added.
2. **Header "register" button and avatar lost their background** because the generic nav link style overrode the button style. Fixed with more specific selectors.
3. **Inline `style` attributes** on three pages would be blocked by the Content-Security-Policy (and break the "external CSS" requirement). Moved to the stylesheet.
