# Changes since the design stage (with reasons)

| # | Change | Reason |
|---|---|---|
| 1 | Visible text labels above every form field (the Figma design shows the label inside the box) | Accessibility: labels must stay visible and be linked to inputs for screen readers |
| 2 | "Dates" are two date pickers (from / to) | Matching needs a start and an end date; one box cannot be validated |
| 3 | Pet type, home type and experience are a drop-down, drop-down and number | Consistent data so matching can compare values |
| 4 | Caregiver sign-up right column titled "Your availability" (design said "About Pet") | Looks like a copy-paste slip in the design; the column holds caregiver details |
| 5 | Submit button sits below both columns | Keeps the correct order on phones (details first, then submit) |
| 6 | Cards show "Home" instead of "Area: hostel 4" | Caregiver form asks for type of home, not a hostel number |
| 7 | Dashboard summary bar shows a date range and the pet type; wireframe's "Area: Campus" kept as a fixed label | All users are on one campus |
| 8 | FAQ "When do I see contact details?" now says "after you have selected each other" | Matches the Assignment 2 change from accept/decline to mutual selection |
| 9 | Home step 3 and FAQ mention the safety checklist as "coming in the next version" | Checklist is not implemented (future work) |
| 10 | Added My matches (contact details + chat), My profile (edit/delete) and 404 pages | Needed so matching leads somewhere useful; chat is core to the concept (Assignment 2) |
| 11 | Header gains "dashboard" and "log out" when logged in; hamburger menu on phones | Required for navigation and responsiveness |
| 12 | Fonts are self-hosted instead of loaded from Figma's library | Works offline and keeps the CSP strict |
| 13 | Subtle animations added (fade-in on load, scroll reveal, hover lift, pop-in chat messages, sliding mobile menu) | Polish and clearer feedback; all inside `prefers-reduced-motion: no-preference` so they switch off for users who need that, and nothing loops |

# SRS mapping

**The SRS from the proposal stage was not in the files given, so these rows use descriptive names.
Replace the "SRS ID" column with your real requirement IDs before submitting.**

| SRS ID | Requirement (descriptive) | Implemented? | Justification / note |
|---|---|---|---|
| [ID] | Register with a university email (owner / caregiver) | Yes | Core: only campus members join |
| [ID] | Owner adds pet profile (photo, type, age, dates, diet, notes) | Yes | Needed for matching |
| [ID] | Caregiver sets availability, home, experience, preferred pets | Yes | Needed for matching |
| [ID] | Login / logout | Yes | Protects personal data |
| [ID] | Automatic matching on dates and pet type | Yes | Replaces manual browsing (Assignment 2) |
| [ID] | Select several profiles and confirm | Yes | Mutual selection creates the match |
| [ID] | Contact details hidden until a match | Yes | Privacy requirement |
| [ID] | Chat between matched users | Yes | Core from Assignment 2 |
| [ID] | Edit and delete own profile | Yes | Dates change; right to delete data |
| [ID] | About and FAQ | Yes | Static content |
| [ID] | Safety checklist before booking | **No - future work** | Not in the design prototype; needs its own screens and rules |
| [ID] | Booking confirmation and reviews / ratings | **No - future work** | Beyond minimum scope |
| [ID] | Email verification of university address | **No - future work** | Domain is checked, but ownership of the mailbox is not proved |
| [ID] | Notifications (email / push) when matched or messaged | **No - future work** | Chat uses polling; no push channel built |
