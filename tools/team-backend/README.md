# Sidesuites team backend

One small Google Apps Script web app, run by the **contact@sidesuites.com** Google account. It powers:

| Page | What it does |
| --- | --- |
| `/book/` | Shows the open 30-minute consultation slots and books them straight into the contact@sidesuites.com Google Calendar. The customer gets a calendar invitation with a Google Meet link. |
| Home page waitlist form, Check My Lot | Every waitlist sign-up is saved to the **Waitlist** tab of a Google Sheet. The Web3Forms email still arrives as before. |
| Check My Lot | Every address checked is saved to the **Lookups** tab with its likelihood: Highly likely / Likely / Unlikely / Outside service area / Address not found. |
| `/sidenet/` (renters) | Sign-up (`sidenet_join`, which returns a member number and a signed token), the renter's answers: neighborhoods in order, yearly pay, household, move timing, pets, car (`sidenet_update`), "Delete my account" (`sidenet_delete`), and logging in on another device with a 6-digit code sent by email (`sidenet_code`, `sidenet_login`). Everything lands in the **SideNet** tab. Until this script is deployed, the page emails each sign-up and each set of answers to the team through Web3Forms instead, and log-in works only on the device the renter signed up with. |
| `/sidenet/owner/`, Check My Lot, `/sidenet/owner/returns/` | "X people want to rent a Sidesuites home near you": the `sidenet_demand` action counts Sidenet renters who joined in the last 6 months and picked that ZIP code or one within 3 miles (each email once; counts only), and from 3 renters who gave their pay, their typical budget (30% of the middle renter's pay, rounded to $25). Pages show nothing until this script is deployed, or when fewer than 3 renters are near. |
| `/iguanas/` (the iguana game) | Player sign-up with an emailed 6-digit code (`game_code`, `game_login`, `game_join`), starting a round (`game_start`), checking and saving a finished round (`game_submit`), the public leaderboard (`game_board`), and for the team: the review queue, replays, approve/reject and disqualify (`game_admin`, `game_review`, `game_player`) at `/iguanas/admin/`. Lives in `Game.gs` and `GameCore.gs`; data in the **Iguana players** and **Iguana rounds** tabs. |
| `/team-login/` | Team login. It shows the waitlist, the lookups grouped by likelihood, booked calls, **Sidenet renters** (renters per neighborhood, top picks, typical budget and the AMI mix, plus each renter's answers) and the heat map (`/internal/adu-map/`, with its Batch check). |

The site is static (GitHub Pages), so this script is where the data lives and where the password is checked.
**The password is never stored in this repository.** It is kept in the script's private Script properties.

## Booking rules

These are set at the top of `Code.gs`:

* 30-minute calls (`SLOT_MIN`)
* from tomorrow through the next 31 days (`DAYS_AHEAD`), with at least 12 hours' notice (`MIN_NOTICE_HOURS`)
* Mondays 9am–12pm and Wednesdays 12pm–4pm, Eastern Time (`HOURS`)
* A slot is hidden when the calendar already has an event at that time, including calls already booked.

To change the hours later, edit `HOURS` in the Apps Script editor and deploy a new version (**Deploy → Manage deployments → Edit → Version: New version**). The URL stays the same.

## One-time setup (about 10 minutes)

With Claude in Chrome: paste the prompt in [SETUP-CLAUDE-IN-CHROME.md](SETUP-CLAUDE-IN-CHROME.md). By hand:

1. Sign in to Google as **contact@sidesuites.com** and open <https://script.google.com> → **New project**. Name it `Sidesuites team backend`.
2. Replace the contents of `Code.gs` with this folder's `Code.gs`.
3. **Project Settings** (gear icon) → tick **Show "appsscript.json" manifest file in editor**. Back in the editor, replace `appsscript.json` with this folder's `appsscript.json`. This turns on the Calendar service, which creates the Meet links.
4. **Project Settings → Script properties → Add script property**. Add two properties:
   * `TEAM_EMAIL` = `contact@sidesuites.com`
   * `TEAM_PASSWORD` = the team password
5. In the editor, pick the `setup` function and click **Run**. Approve the permissions: Calendar, Sheets, and Drive (needed to create the Sheet). The log shows the new Sheet's link, **Sidesuites team data**.
6. **Deploy → New deployment → Select type: Web app**.
   * Execute as: **Me (contact@sidesuites.com)**
   * Who has access: **Anyone**
   * Click **Deploy**, then copy the **Web app URL**. It ends in `/exec`.
7. Paste that URL into `js/team-api.js` (`var URL = '...'`), then commit and push. Once GitHub Pages updates, everything is live.

## Updating an existing deployment

When `Code.gs` changes (for example the Sidenet renter actions added in December 2026):

1. Paste the new `Code.gs` into the Apps Script editor and save.
2. Run `setup` once and approve the new permission: **Send email as you** (for the log-in codes). It also adds the new columns to the end of the **SideNet** tab's header row; existing rows are kept.
3. **Deploy → Manage deployments → Edit → Version: New version → Deploy.** The URL stays the same.

## The iguana games (`Game.gs`, `GameCore.gs`, `CatchCore.gs`)

Two games share the accounts, leaderboard and checks: **Patio Wars** (`/iguanas/`, tap to net) and **Lluvia de Iguanas** (`/iguanas/catch/`, catch the falling iguanas and dodge coconuts). `GAME.game` in `Game.gs` picks the one the contest runs on; the other plays as practice.

Adding it to the deployed script, once:

1. In the Apps Script editor, paste the new `Code.gs` over the old one.
2. **+ (Add a file) → Script**, name it `GameCore`, and paste `GameCore.gs`. Do the same for `CatchCore` (`CatchCore.gs`) and `Game` (`Game.gs`).
3. Run `setup` once. It adds the **Iguana players**, **Iguana rounds**, **Iguana drawings** and **Iguana drawn** tabs, and the new columns.
4. **Deploy → Manage deployments → Edit → Version: New version → Deploy.** The URL stays the same.

`GameCore.gs` and `CatchCore.gs` must always be exact copies of `iguanas/core.js` and `iguanas/catch/core.js`: the server replays each round with it, so if the two
differ, honest rounds get flagged. After changing the game's rules, copy the file over and paste it again.
`node tools/iguanas/test.js` checks the copy and plays honest rounds and cheating attempts against this script.

Contest settings are at the top of `Game.gs` (`GAME`): when rounds start and stop counting (`opens`, `closes`), rounds
per hour, and the automated-play checks. **Before launch:** set `opens` to the launch date once the official rules are
filed. Until it is set, people can sign up and play, but nobody is entered in the drawing, and set `reviewAbove` just above the best scores from playtesting, so any
score higher than real people reach is watched by the team before it goes on the board.

How a score is protected: the browser never sends a score the server believes. It sends the round's taps; the server
replays the round from the seed it handed out and keeps its own score. Each round id counts once, only a player's
newest round can be sent, and it must arrive 45–60 seconds after it started by the server's clock. Rounds that look
automated go to the review list at `/iguanas/admin/`, where the team watches the replay and approves or rejects it.
The board breaks ties by fewer swings, then by who got there first, so it never shows two players tied.

### The prizes are a drawing, not a high score

Signing up for the game creates a Sidenet account and enters one of two drawings: the **Sidesuite** (with the backyard
they'd use, theirs or someone else's, in Broward County, the City of Miami or unincorporated Miami-Dade, checked with
Check My Lot) or **6 months of free rent** (with the ZIP where they want to rent). The Sidesuite winner needn't own a
home: the property's owner hosts the unit and shares the rent under the Sidesuite Host Agreement. Playing one round while the contest is open enters them once (`Entered` in **Iguana players**).
Scores and boards are for fun.

After `closes`, the team opens `/iguanas/admin/` and presses **Draw** for each pool (`game_draw`). Each pool draws
once: a winner and `GAME.alternates` alternates, in order, from one entry per phone number, leaving out disqualified
players. The seed and a hash of the entry list are saved
in **Iguana drawings**; the names drawn, in order, in **Iguana drawn**, where the team writes each Outcome (qualified,
yard doesn't qualify, no answer...). The same page shows demand by area and renter ZIP for cities and counties.

## Notes

* **Size.** One Google Sheet holds 10 million cells: about 300,000 renter rows at the SideNet tab's 27 columns. Sign-ups stay quick at any size: they find an email with the Sheet's own search, and the last member number is kept in the `LAST_MEMBER` script property (written by the first sign-up; don't edit it). The header check runs on `setup` and then at most every 6 hours. The team login page still loads every row, so past roughly 20,000 renters open the Sheet directly.
* Sidenet renter tokens don't expire: they are signed with the same `TOKEN_SECRET`, so deleting that property also signs every renter out (they log back in with an emailed code).
* Log-in codes: 6 digits, good for 10 minutes and 5 tries, at most one email a minute and 5 an hour per address.
* Logins last 12 hours per browser tab. A token is signed with a random secret the script creates (`TOKEN_SECRET`). To log everyone out, delete that property.
* To change the password, change `TEAM_PASSWORD` in Script properties. No redeploy is needed.
* The data is also in the Google Sheet, which only contact@sidesuites.com, and anyone it's shared with, can open.
* `/internal/adu-map/` itself is still a public, unlisted URL (`noindex`). A static site can't put a real password on a file. The login protects the waitlist and lookup data, which only the script serves.
