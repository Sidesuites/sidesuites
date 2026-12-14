# Update the backend for Patio Wars (December 2026)

The backend is already deployed. This adds the game (accounts, rounds, the drawings) and keeps the same Web app URL.
Paste the box into Claude in Chrome, in Chrome signed in to Google as contact@sidesuites.com.

```text
Update the Sidesuites team backend, a Google Apps Script project, in this browser. Work only in the Google account
contact@sidesuites.com. At each step marked ME, stop and hand control to me; don't type a password or click Allow on a
Google permission screen yourself. Don't change Script properties.

1. Open https://script.google.com, check the account in the top right is contact@sidesuites.com, and open the project
   "Sidesuites team backend".

2. For each file below: open the link in a new tab, select all the text (Cmd+A, or Ctrl+A on Windows) and copy it.
   In the Apps Script editor open the file with that name (if it doesn't exist, click + next to Files > Script and
   give it the name, without ".gs"), select everything in it, paste so the copied text replaces it all, and save (Cmd+S).
   - Code:      https://raw.githubusercontent.com/Sidesuites/sidesuites/refs/heads/claude/charming-hypatia-96lmfy/tools/team-backend/Code.gs
   - GameCore:  https://raw.githubusercontent.com/Sidesuites/sidesuites/refs/heads/claude/charming-hypatia-96lmfy/tools/team-backend/GameCore.gs
   - CatchCore: https://raw.githubusercontent.com/Sidesuites/sidesuites/refs/heads/claude/charming-hypatia-96lmfy/tools/team-backend/CatchCore.gs
   - Game:      https://raw.githubusercontent.com/Sidesuites/sidesuites/refs/heads/claude/charming-hypatia-96lmfy/tools/team-backend/Game.gs
   Check each one after saving: Code ends with "function setup()" near the bottom; Game starts with
   "/**" and has the line "function gameDraw_(team, pool)"; GameCore and CatchCore each start with "/*".

3. Pick "setup" in the function menu next to Run, and click Run. ME if Google asks for authorization.
   The Execution log must show a line "Sheet: https://docs.google.com/spreadsheets/...".

4. Deploy > Manage deployments > the pencil icon on the existing web app deployment > Version: New version >
   Description: "Patio Wars" > Deploy. Do NOT create a new deployment: the URL must stay the same.

5. Check: open https://script.google.com/macros/s/AKfycbwfoI4szdKcfluHg_zXDuQNqZHfJM1e8tUkpSI1Y0KC_nxstsu9r9ljqTbCX_CYYtiEug/exec
   in a new tab. It must show {"ok":true,"service":"sidesuites-team"}. Then open the Sheet link from step 3. It must
   have the tabs Iguana players, Iguana rounds, Iguana drawings and Iguana drawn.

6. Tell me what you did, and anything that went differently from these steps.
```

---

# Set up the team backend with Claude in Chrome

Paste everything in the box below into Claude in Chrome, in a Chrome window signed in to Google as
contact@sidesuites.com. The steps marked **ME** stop for you: the password and Google's permission screens.

When it's done, send the **Web app URL** (ends in `/exec`) to the Claude Code session. It goes into
`js/team-api.js`, and from then on every Sidenet sign-up lands in the Google Sheet with no monthly limit.

```text
Set up the Sidesuites team backend, a Google Apps Script web app, in this browser. Work only in the
Google account contact@sidesuites.com. At each step marked ME, stop and hand control to me; don't
type a password or click Allow on a Google permission screen yourself.

1. Open https://script.google.com and check the account in the top right is contact@sidesuites.com
   (switch to it if not). If a project named "Sidesuites team backend" already exists, open it.
   Otherwise click "New project" and rename it "Sidesuites team backend".

2. Code. In a new tab open
   https://raw.githubusercontent.com/Sidesuites/sidesuites/refs/heads/claude/tender-albattani-cbm5yh/tools/team-backend/Code.gs
   Select all the text (Cmd+A, or Ctrl+A on Windows) and copy it. In the Apps Script editor open
   Code.gs, select everything in it, paste so the copied text replaces it all, and save (Cmd+S).
   Check: the file starts with "/**", has about 365 lines, and the last function is "function setup()".

3. Manifest. Project Settings (gear icon on the left) > tick "Show "appsscript.json" manifest file
   in editor". Back in the Editor open appsscript.json and replace all of it with the text at
   https://raw.githubusercontent.com/Sidesuites/sidesuites/refs/heads/claude/tender-albattani-cbm5yh/tools/team-backend/appsscript.json
   then save.

4. Script properties. Project Settings > Script properties > "Add script property", twice:
   TEAM_EMAIL = contact@sidesuites.com
   TEAM_PASSWORD = ME (I type the team password myself)
   Click "Save script properties". If TEAM_EMAIL and TEAM_PASSWORD already exist, leave them as they are.

5. First run. In the Editor pick "setup" in the function menu next to Run, and click Run.
   ME: Google asks for authorization and may say "Google hasn't verified this app". I approve it
   (Review permissions > contact@sidesuites.com > Advanced > Go to Sidesuites team backend > Allow).
   Then check the Execution log shows a line "Sheet: https://docs.google.com/spreadsheets/..." and
   copy that link.

6. Deploy. Deploy > New deployment > gear icon next to "Select type" > Web app.
   Description: Sidenet backend v1
   Execute as: Me (contact@sidesuites.com)
   Who has access: Anyone
   Click Deploy (ME if Google asks to authorize again). Copy the "Web app URL"; it ends in /exec.
   If an earlier deployment already exists, use Deploy > Manage deployments > pencil icon >
   Version: New version > Deploy instead, so the URL stays the same.
   If "Anyone" is missing and only "Anyone within sidesuites.com" is offered, stop and tell me: the
   Google Workspace admin setting must allow sharing outside sidesuites.com first.

7. Check. Open the /exec URL in a new tab. It must show {"ok":true,"service":"sidesuites-team"}.
   Open the Sheet link from step 5. It must be named "Sidesuites team data" and have the tabs
   Waitlist, Lookups, Bookings and SideNet.

8. Tell me the Web app URL and the Sheet link, and anything that went differently from these steps.
```

## After the URL is in the site

Once the URL is in `js/team-api.js` and the site has updated (a few minutes after the push):

1. Open https://sidesuites.com/sidenet/ and sign up with a test name, email and phone, pick one
   neighborhood, enter a pay figure and finish.
2. In the Sheet's **SideNet** tab there's a new row with that name, email, phone, neighborhoods and income.
3. On the site, open your profile (the letter at the top right) > **Delete my account**. The test row
   disappears from the Sheet.

Connecting the backend also switches on, at the same moment:

* **Online booking** at `/book/`: open 30-minute slots on Mondays 9am–12pm and Wednesdays 12–4pm
  (Eastern), booked straight into the contact@sidesuites.com calendar with a Meet link. Until now that
  page only sent a call request by email. The hours are `HOURS` near the top of `Code.gs`.
* **Team login** at `/team-login/` with the TEAM_PASSWORD from step 4.
* Waitlist and Check My Lot entries are also saved in the Sheet (their emails still arrive).

Renter sign-ups stop arriving by email: they go to the Sheet and the team login's
**Sidenet renters** tab instead.
