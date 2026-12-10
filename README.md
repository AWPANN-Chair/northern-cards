# APWA Northern Branch Digital Business Cards

A digital business card for each Northern Branch officer (APWA Nevada Chapter, 2026-2027). Cards work on iPhone and Android.

## What is in the package

- **Card web page:** the cards as one web page, with a tab for each officer, hosted on GitHub Pages. Officers open it on their phone and add it to the home screen. The source file is `index.html`.
- **Card images (PNG):** one per officer, named `APWA_Card_First_Last.png`. These are a backup for anyone who cannot open the link.

**Card web address:** https://awpann-chair.github.io/northern-cards/

## What each card has

- Your name, title, company, and address.
- Call and Email buttons, each with a Copy button. If a button does nothing on your device, use Copy.
- **Save contact** QR code: the other person scans it with their phone camera and taps Add Contact.
- **Join the listserv** QR code: scanning it opens an email to Randy asking to join the Northern Nevada Branch listserv. The message starts with "Name: [INSERT NAME]". The sender replaces that with their name and sends it.
- **Sponsor a luncheon** QR code: scanning it opens an email to Frankie Vigil asking about sponsoring an APWA monthly luncheon, with blanks for name, company, and phone. The image is `Sponsor_QR_NorthernBranch.png`.

## Put your card on your phone's home screen

1. Open your personal address in your phone's browser. It is the card address plus your name, for example `https://awpann-chair.github.io/northern-cards/#kelly-dustin`.
2. **iPhone (Safari):** tap Share, then Add to Home Screen, then Add.
3. **Android (Chrome):** tap the three-dot menu, then Add to Home screen, then Add.
4. Tap the new icon any time to pull up your card. Turn the screen brightness up when someone scans it.

If the icon opens the first officer's card instead of yours, tap your name at the top.

Names to add: `#randall-rice`, `#kelly-dustin`, `#rachel-cave`, `#mike-wilhelm`, `#frankie-vigil`, `#michon-reede`, `#tanner-richardson`, `#launie-mcroberts`.

## Using the QR codes

- The card shows one code at a time, starting with **Save contact**. Swipe the code left or right, or tap **Contact**, **Listserv**, or **Sponsor** under it, to switch codes.

- Hold the phone camera 6 to 12 inches from the code, in good light.
- To share your contact, let the other person scan the **Save contact** code.
- On a slide, make a QR code at least 2 inches wide so it scans from across a room.
- If a scan does not work, move closer or turn up the screen brightness.

## Good to know

- Contact details come from nevada.apwa.org. Frankie Vigil's card shows only an email because no phone or address is listed.
- The Join the listserv code emails Randy for every card.
- Phone-based business card apps such as Blinq and HiHello are an alternative if officers want Apple Wallet or Google Wallet cards. They do not include the listserv QR code.

## Next branch event

Below the card is a box with the next branch event, with a countdown ("In 8 days", "Tomorrow", "Happening now") from the Square Online site (https://apwa-northern-nevada.square.site), with **Register** and **Add to calendar** buttons. It updates by itself once a day. When an event is over, the box moves on to the next one, and it hides when nothing is scheduled. To add an event, create it in Square Online as usual.

## Register QR code

Under the event box is a green **Register for the next luncheon** QR code. The same image is `Register_QR_NorthernBranch.png`, which can go on slides, flyers, or table tents. It opens https://awpann-chair.github.io/northern-cards/register/, and that page forwards to the registration page of the next upcoming event on Square Online. The daily rebuild keeps it pointing at the right event, so the QR code never needs to change or be reprinted. Scans are counted in GoatCounter as `event/register-qr`.

To recreate the image (only if the design should change): `cd build && node make-register-qr.mjs`.

## Luncheon table tents

For every upcoming event, a printable table tent is made automatically at https://awpann-chair.github.io/northern-cards/table-tents/. Each one is a single letter page that folds in half along the dashed line, with the event name, date, and place on both sides, plus three QR codes: **Register for next month** (green), **Join the listserv**, and **Sponsor a luncheon**. Print at actual size. New tents appear within a day of adding an event in Square Online, and past ones are removed. Every QR code is checked before a tent is published.

The green code skips any event that has already started. So at a luncheon, scanning it opens registration for the following one.

## Attendees tab (board only)

The last tab, **Attendees**, lists everyone registered for each upcoming event on Square Online: attendee name, additional attendees, ticket type, dietary restrictions, and the buyer's email. It has search, filters (event, ticket type, dietary needs only, not checked in only), a headcount by ticket type, check-in tick boxes, and a CSV download.

- It opens only with the **board passphrase**. Each phone can remember it. **Lock** forgets it on that phone.
- The list refreshes every hour from Square. It is **encrypted with the passphrase** before it is published (AES-256-GCM, key from PBKDF2-SHA256 with 1,000,000 rounds), and it is **never saved in this repository**. It exists only on the live site, as `attendees.enc.json`.
- **Shared check-in:** when `checkin_url` in `officers.yml` is set, ticks are shared between phones through the chapter's check-in Google Sheet, refreshed every 6 seconds, with who and when. Ticks made with no signal are sent once the phone reconnects. The hourly update also copies the full list into the Sheet's **Attendees** tab. The Google script is `build/checkin.gs`; it accepts only requests that know the board passphrase, so when the passphrase changes, update its `ATTENDEES_PASSPHRASE` script property too. With `checkin_url` empty, ticks are saved on each phone only.
- Setup and changes use two GitHub secrets on this repository: `SQUARE_TOKEN` (Square production access token) and `ATTENDEES_PASSPHRASE` (16 or more characters recommended; shorter ones work but are easier to guess). To change the passphrase, for example when a board member leaves, run `gh secret set ATTENDEES_PASSPHRASE -R AWPANN-Chair/northern-cards`, then Actions → Build cards → Run workflow. Everyone then needs the new passphrase.
- Security depends on the passphrase. Anyone who has it can read the list, and a short or guessable one could be cracked. Use a long, random one and share it only with the board.

## Works without signal

After a card has been opened once, it opens again with no internet connection (for example in a basement meeting room). If someone opens the page with no personal link, it shows the last card they viewed.

## View counts

Card views are counted with GoatCounter, without cookies or tracking of individuals. See the counts at https://apwann-chair.goatcounter.com. Each card shows up as `card/first-last`, and taps on Register and Add to calendar show up as `event/register` and `event/calendar`. These count visits to the web page. Scanning a QR code goes straight to the phone's contacts or email, so scans are not counted.

## Updating the cards

All officer details are in **`officers.yml`**. To change a name, title, phone number, or email, or to add or remove an officer:

1. On github.com, open `officers.yml` in this repository and click the pencil icon (or edit it in GitHub Desktop).
2. Change the details and save (Commit changes).
3. In a few minutes the web page, each officer's Save contact QR code, and the backup card images rebuild by themselves. Every QR code is checked before anything is published. Progress shows under the **Actions** tab.

If something in `officers.yml` is wrong (for example a missing email), the rebuild stops and the Actions tab shows what to fix. The live cards don't change until it is fixed.

The address stays the same, so officers do not need to redo their home screen icons.

### How it works (for whoever maintains this)

- `build/build.mjs` reads `officers.yml` and the Square events, and writes `index.html`, `sw.js`, `events.json`, and `events/*.ics`. Don't edit those generated files directly; edit `build/template.html` instead.
- `build/render.mjs` screenshots `build/card-image.html` for each officer into `APWA_Card_*.png` and checks every QR code.
- `.github/workflows/build-cards.yml` runs on every push and every hour, then publishes the site (GitHub Pages is set to deploy from Actions). GitHub pauses scheduled runs after 60 days with no activity in the repository. If the event box stops updating, open Actions → Build cards → Enable workflow.
- To run locally: `cd build && npm ci && node build.mjs && node render.mjs` (set `CHROME_PATH` to a Chrome or Edge executable).
