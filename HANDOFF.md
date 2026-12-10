# Handing the chair tools to the next Branch Chair

Everything here should belong to the **chapter**, not to one person, so a new chair can take over by being given access, not by rebuilding. This file says what to hand over and what to change each new term. It holds no passwords or keys: those are only in the accounts named below.

## 1. Accounts to hand over

| Account | What lives there |
|---|---|
| **Google: APWANN.Chair@gmail.com** | The check-in Google Sheet, its Apps Script (the APWA PDH menu), the **APWA** Apps Script project at script.google.com (check-in web app, file `Code.gs`), the **APWA PDH Certificates** Drive folder, the certificate template and `signature.png`, Gmail (certificate drafts), and the Google Cloud project used by List Sender |
| **GitHub: AWPANN-Chair** | This repository (cards, events, register page, table tents, attendee list), the jobs board (`apwa-nn-jobs-board`), the two repository secrets below, and GitHub Pages |
| **Square** (the account that runs apwa-northern-nevada.square.site) | Events and registrations. The `SQUARE_TOKEN` secret is an access token from this account |
| **GoatCounter: apwann-chair** | Card view counts (optional) |

For each Google and GitHub account, before handing over:
- **Two-step verification and recovery:** make sure the sign-in code and the recovery email/phone are not only on the outgoing chair's personal phone. Add the new chair's phone, or a chapter-held one, then remove the old one.
- **Change the password** after the handover.

## 2. Secrets (GitHub > AWPANN-Chair/northern-cards > Settings > Secrets and variables > Actions)

| Secret | What it is | How to replace it |
|---|---|---|
| `SQUARE_TOKEN` | Square access token, read-only use (orders, payments, customers) | Square Developer dashboard > the app > Credentials > Production access token. Paste the new value into the secret. Needed again if the Square account owner changes or the token is revoked |
| `ATTENDEES_PASSPHRASE` | The passphrase board members type to open the Attendees tab | Pick a new one each term, update the secret, and tell the board. The attendee list re-encrypts on the next hourly build |

## 3. Each new term (checklist)

- [ ] **officers.yml:** set `term:` and update the officers (names, roles, companies, phones, emails). The cards rebuild on their own.
- [ ] **Join the listserv QR** (`APWA_Northern_Nevada_QR.png`): it opens an email to the chair. Point it at the chapter address, or the new chair's, and update the "email Randy" wording in `index.html` and `build/card-image.html`.
- [ ] **Sponsor QR** (`Sponsor_QR_NorthernBranch.png`): emails the sponsorship contact. Update if that person changes.
- [ ] **PDH certificates:** on the Sheet's **PDH Settings** tab, change **Signed by** and **Signer title**. In the certificates Drive folder, replace `signature.png` with the new chair's signature (transparent PNG). Run **APWA PDH > Preview a sample certificate** to check.
- [ ] **Email wording:** the certificate email message on PDH Settings, and the new chair's Gmail signature in APWANN.Chair (Gmail > Settings > Signature; the drafts use it).
- [ ] **Rotate `ATTENDEES_PASSPHRASE`** (above).
- [ ] **List Sender:** the program is in a private GitHub repository. Give the new chair access (see 4).

## 4. List Sender

List Sender's code is in a private repository. Its Google sign-in uses the Google Cloud project owned by APWANN.Chair@gmail.com, so it keeps working when the chair changes. The client secret is not in git; the List Sender README says how to get it from Google Cloud to build the program on a new computer.

## 5. Things that stop quietly

- **GitHub pauses scheduled workflows** in a repository with no activity for 60 days. The hourly cards build and the weekly jobs board usually commit often enough, but if events, tents or the jobs board stop updating, open the repository's **Actions** tab and click **Enable workflow**.
- **The Square token** can be revoked or expire if the Square account changes. The hourly build then fails at the attendee step (GitHub emails the AWPANN-Chair account).
- **Apps Script authorizations** belong to whoever ran them. If a different Google account starts running the Sheet's menu, it asks for permission once.

## 6. Where the instructions are

- **README.md:** cards, events, register page, table tents, attendee list, check-in, and the PDH certificates (install, after each luncheon, Square description format).
- **build/certificates.gs** and **build/checkin.gs:** a note at the top of each says where it goes in Apps Script.
- **apwa-nn-jobs-board** README: the jobs board.
