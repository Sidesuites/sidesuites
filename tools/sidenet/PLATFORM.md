# Sidenet platform plan

Draft, December 6, 2026. Built from the Sidenet Plan (Dec 6), the Sailed Homes Web3 deck (SAI token, USDC pools) and the Tooly protocol whiteboard.

## What is live in this repo now

| Path | What it is |
| --- | --- |
| `/sidenet/` | The Sidenet page: renters, owners, how rent flows, the door panel, founding members. |
| `/sidenet/renter/` | Renter sign-up: name, email, phone, ZIP, budget, move timing, household, pets, invite code. |
| `/sidenet/owner/` | Owner sign-up: name, email, phone, address, ZIP, ownership, Sidesuite stage, model, invite code. |
| `tools/team-backend/Code.gs` | New `sidenet_join` action: saves each member to the **SideNet** sheet tab (the live sheet keeps that tab name), gives a member number and invite link, and tells owners how many renters asked for their ZIP. |

Every sign-up is also emailed through Web3Forms, so nothing is lost before the backend is deployed. Member numbers and the "renters waiting near you" count appear once the Apps Script URL is pasted into `js/team-api.js` (steps in `tools/team-backend/README.md`; redeploy a new version after pulling the updated `Code.gs`).

## How rent should move (recommended)

**Phase 1: card and bank rails, live first.**

- **Stripe Connect.** The renter pays Sidenet. Stripe splits the payment and sends the owner's share to the owner's bank. Sidenet keeps its fee through Stripe's application fee. Sidenet controls the flow but never holds the money itself, which is the model Uber and Airbnb use.
- **Apple Pay, Google Pay, cards and bank autopay (ACH)** all come with Stripe. Bank autopay costs far less than cards (about 0.8% capped at $5, against about 2.9% + 30¢), so it should be the default.
- **The $200 perk:** each month Sidenet charges the renter rent minus $200, and Sidesuites tops up the owner's payout from its own balance. The rules (one per home, 12 months total, months carry over on a move) live in the Sidenet database, keyed to the renter and the unit.

**The door panel.** Nest can't take payments. The closest thing to a "built-in Stripe box" is a **Stripe Reader S700**: an Android countertop reader with a screen that runs our own app and takes Apple Pay, Google Pay and card taps. Mounted by the door, it shows rent due, the perk, repairs and votes. Another option is a wall tablet with Tap to Pay on Android. Cost, power and Wi-Fi go in the unit plans.

**Phase 2: on-chain, once the legal answers are in.**

- **Recommended chain: Solana.** USDC is native there, fees are a fraction of a cent, Solana Pay works with a tap or a QR code, and Stripe can already pay out in USDC on Solana. Programs are written in **Rust** with the Anchor framework.
- **What goes on-chain first:** a rent-receipt record per unit per month (proof of on-time payment, which also feeds loyalty rewards), then USDC rent payments that split renter → owner + Sidenet fee in a single transaction.
- **The Sidenet token** (the old SAI idea): a rewards token renters earn for on-time rent and spend for rent discounts. Keep it as **non-transferable points** inside Sidenet until a securities lawyer signs off. A token that can be bought and sold, or that promises rental income like the 2022 NFTs did, is likely a security.
- Ethereum works too, through a cheap layer 2 such as Base, but USDC on Solana is the simpler path for small monthly payments.

## Happy Tenant: paying with the token, without the crypto (decided Dec 6)

The founder's direction: renters see **"Pay with Happy Tenant"** as one more way to pay, next to Apple Pay, a card or a tap at the door. No wallet to set up, no seed phrase, no crypto words in the app or on the panel. It should feel like a safer, cheaper way to pay rent, not like crypto.

How that works under the hood (recommended):

- **Every member gets a Happy Tenant balance automatically** when they join, held in a wallet Sidenet creates and manages for them on Solana (an embedded, custodial wallet from a provider such as Circle, Privy or Crossmint). The member signs in with email or Apple. They never see an address, a key or a blockchain.
- **Adding to the balance:** Apple Pay, card or bank, the same as any payment. Sidenet converts it behind the scenes.
- **Earning:** on-time rent, referrals and member votes add to the balance (the loyalty rewards in the Sidenet Plan).
- **Paying rent with it** gives the Happy Tenant discount. On the panel and in the app it is just a button: *Pay with Happy Tenant*.
- **On-chain record:** each payment settles on Solana, so the rent history is permanent and checkable later, which matters once the token grows into the bigger network.

Honest, not hidden: the app and panel stay plain, but the member terms must say clearly what a Happy Tenant balance is, who holds it and how to cash it out. Keeping the wording simple is good design. Leaving the facts out would bring back the "is this a scam?" worry, and break consumer-protection law.

### Decisions so far (Dec 6, founder)

- **Names:** people are **Sidenet members**; the money is **Tennys** ("Pay with Tennys"), confirmed by the founder Dec 6. Happy Tenant is retired as a name for now (the founder has a logo for it, to decide where it goes).
- **Tennys float in price** (founder, Dec 6): rent stays fixed in dollars for the renter; the number of Tennys it takes changes with the price. This replaces the earlier "1 Tennys = $1". Proposed mechanics: the app locks a quote at payment ("$1,250 = 1,000 Tennys at $1.25"); the renter can pay with Apple Pay or a bank and the app buys the Tennys for them in the same step, so renters who don't want to hold Tennys carry no price risk; the owner is paid in dollars (USDC); a share of the Sidenet fee buys Tennys back and burns them. A token sold to the public on the expectation of a rising price is a security: Reg A+ (or similar) filing before any public sale or exchange listing. The founder asked for "pegged to inflation, maybe to USDC". Those two pull in opposite directions; see the open question below.
- The $100 a month for paying with the token is **on top of** the $200 Sidenet perk: up to $300 off a month in year one.
- **Tennys are used for payments** (rent, perks, Sidesuite purchases), and the founder wants people outside the network to be able to buy them on other platforms because they believe in Sidenet. That makes Tennys a security: public sale only after an SEC filing.
- Chain: Solana recommended over Algorand (see the chat of Dec 6). Not yet confirmed.

### Where this comes from (earlier Sailed work, found Dec 6)

- **Sailed Homes, Tenants & Marketplace deck (Oct 2022, Canva):** *Happy Tenants* started as four NFT characters (with *Floaties*), 12,000 supply and 7–10% royalties. Holders got DAO membership and early access to the Sailed Marketplace.
- **The SAI token (same deck and the Nov 2022 Web3 deck):** 10 billion supply, 2 billion kept by Sailed Homes, used to buy Marketplace NFTs and to pay holders. Rent was collected into the **NFTed Tenant Payment Pool (NTP)** and paid to holders by smart contract. The units used **prepaid utility metering** ("reduce the risk of squatters", about 35% less energy).
- **Tooly Protocol whiteboard (Canva):** landowner pays $5K for site plan review → approved? → can afford $25K? (if not, a **layaway program**, 12 months) → triggers the **IWV** vault and a queue → **USDC** moves to the **IWP** (on-site prep), the **SoMP** (material orders) and the **TCP** (construction). It also has a **HIVE** with returns and landowner distributions.
- **Not found:** a Tooly white paper. Checked Gmail (including Giancarlo's emails), Google Drive, Canva and Notion.

What carries over to Sidenet: rent collected in one pool and paid out by rules (the NTP becomes Sidenet's rent flow), USDC as the settlement currency (as in the Tooly Protocol), and Happy Tenants as the renter-facing name. What changes per the founder: tenants never touch crypto directly, and Happy Tenant is a way to pay, not an investment NFT.

## Legal checks before rent runs through Sidenet

1. **Florida Chapter 475 real estate licensing.** Collecting rent for someone else's property for pay needs a licensed broker, either in the company or as a partner. (Already open decision 3 in the plan.)
2. **Money transmission.** Stripe Connect keeps the money with Stripe, which avoids Sidenet needing a money transmitter licence. Holding renters' funds or crypto ourselves would not.
3. **Florida Statute 83.67.** A landlord may not lock a tenant out or cut power or water to collect rent. The panel takes payments only. It must never control the lock, the AC or the utilities. The page already says so.
4. **Token and crypto discounts.** Securities law (the Howey test) and Florida money-services rules. Points first, token later.
5. **Fair housing.** Renter sign-ups can't screen on protected classes. The form asks only for budget, timing, household size and pets.

## Proposed next steps

1. Deploy the updated backend, so member numbers and the waiting counts go live.
2. Sidenet accounts: sign in with email (magic link) or Apple, a member dashboard, and the waiting-near-you map for owners.
3. A Stripe Connect sandbox: owner onboarding, a test rent charge with the $200 perk and the fee split.
4. A door-panel app prototype for the S700.
5. A Solana devnet program in Rust/Anchor for rent receipts and rewards points.

## Added Dec 7, 2026: ratings and affordability caps

**Ratings.** Renters and owners rate each other, 1 to 5 stars with an optional comment (up to 500 characters), once they have shared a paid month. Reviews are double-blind: a review shows once the other person reviews back, or after 14 days, so nobody rates in retaliation. Ratings show on listings (owner stars), in the home sheet, on the owner's unit card (renter stars) and in Account. The rating sheet reminds people to leave out protected traits (Fair Housing). Anyone can edit their own review.

**Affordability caps.** Every rent stays within a HUD income-limit cap for its county and bedroom count:
- Cap = rent **plus utilities** no more than 30% of the HUD income limit at 100% of area median income (Florida Statutes 420.0004 counts up to 120% as affordable), for the household size HUD assigns the bedroom count (studio = 1 person, one bedroom = 1.5), divided by 12. When the renter pays utilities, the owner's monthly estimate comes off the rent limit.
- Numbers live in `sidenet/app/ami-limits.json` (HUD FY2026: Miami-Dade median family income $89,800, Broward $102,500).
- At 100% of median, FY2026 limits (rent + utilities) are: Miami-Dade studio $2,385, one bedroom $2,555; Broward studio $2,217, one bedroom $2,376.
- Owners cannot save a rent above the cap. If HUD lowers a cap, renters are charged the cap until the owner sets a new rent.
- The `Sidenet AMI watch` GitHub Action checks HUD every Tuesday. When HUD publishes a new fiscal year or a correction, it updates the JSON and opens an issue. It reads HUD's public page; add a free `HUD_API_TOKEN` repository secret to use HUD's API instead.

## Decided Dec 7, 2026

- **Sidenet fee:** a share of rent, charged to the owner. The amount is not decided yet (Dec 13), so the site, the app and the returns calculator show no fee and take none (`NETWORK_FEE = null` in `sidenet/app/store.js`, `fee: 0` in `calc.js`).
- **Affordability:** 100% of area median income, utilities counted (see above). *Changed later on Dec 7: 80% plus a ZIP code limit; see below.*
- **Due date and on time:** rent is due each month on the day of the month the lease was signed; paid on or before that day is on time. Short months use their last day. Owner payouts go out the day after.
- **Invite reward:** $100 off the inviter's next rent when someone they invited signs a Sidenet lease. Paid by Sidesuites; the owner still gets full rent. Rewards stack. *Flagged Dec 7: conflicts with Florida s. 475.25(1)(h); see "Owner invite reward" below.*
- **Points:** 1 Sidenet point per $1 of rent paid on time. What points are worth and what they buy is still open (Tennys later).
- **Credit reporting:** renters opt in; on-time payments go to the bureaus through a partner, free to the renter. The partner handles credit-reporting law (FCRA) compliance. Partner comparison in `CREDIT-REPORTING.md` (Boom first, Esusu second, Piñata as backup; founder to choose).

## Added Dec 7, 2026: owner returns calculator

`/sidenet/owner/returns/` (public, linked from the landing page and the owner sign-up page) and **Returns** in the owner app use the same script, `sidenet/owner/returns/calc.js`. It models every month from loan closing:

- **Cost:** The Cesar $125,000 and The Marcos $140,000 all in by default (Sidesuites quotes $115,000–$150,000).
- **Cash and loan:** $10,000 cash. The loan covers the rest plus 2% closing costs at 8.5% for 20 years (RenoFi ADU loans run 8.5%–11%, HELOCs 7.5%–9.5%). Loan payments start right away, and the 4 build months with no rent count as money the owner puts in.
- **Rent:** defaults to HUD's FY2027 Fair Market Rent minus the renter's utilities. Miami-Dade: studio $1,953, one bedroom $2,121 (with utilities). Broward: $1,759 and $1,902. The slider stops at the Sidenet affordability limit.
- **Costs:**
  - Empty weeks 5%.
  - Sidenet fee: none shown until it is decided (see above).
  - Property tax 1.4% of cost a year. The county adds about 60%–80% of the cost to the home's value, at about 17–22 mills.
  - Insurance $1,200 a year. This is higher than the $60/mo on `/adu-rental-income/`, on purpose: Florida premiums.
  - Upkeep $100/mo.
  - Utilities only if included in rent.
- **Growth:** rent +2% a year, costs +3%. The loan payment stays fixed.
- **Not counted:** income tax (the notes show the year-one interest and depreciation deductions) and the home's higher value.

Results at the default numbers ($10,000 cash, 20-year loan at 8.5%), after every cost:

| Sidesuites ADU | Rent | Keeps a month, year 1 | Year 1 | Money back after move-in | After payoff (yr 21) |
| --- | --- | --- | --- | --- | --- |
| Marcos, Miami-Dade (at the Sidenet limit) | $1,930 | $319 | $3,833 | 3 yrs 6 mos | $24,819 |
| Cesar, Miami-Dade (at the Sidenet limit) | $1,810 | $356 | $4,269 | 3 yrs 1 mo | $23,166 |
| Marcos, Broward | $1,775 | $172 | $2,066 | 5 yrs 6 mos | $22,194 |
| Cesar, Broward | $1,650 | $204 | $2,445 | 4 yrs 10 mos | $20,455 |
| Marcos, Miami-Dade, 30-year loan | $1,930 | $451 | $5,407 | 2 yrs 6 mos | $29,271 (yr 31) |
| Marcos, Miami-Dade, $1,500 rent | $1,500 | −$89 | −$1,069 | 17 yrs 9 mos | $17,535 |

In Miami-Dade the typical rent ($2,000 Marcos, $1,850 Cesar, before utilities) is above the Sidenet limit, so the calculator starts at the limit. Before Dec 13 its slider showed the limit while the math still used the typical rent; that is fixed.

These are with no Sidenet fee (not decided yet). Recompute with `SNReturns.model` in `calc.js` once it is set.

Rents in the app's sample data ($1,250–$1,525) are below what a financed owner needs. At those rents with a 20-year loan, owners lose money every month for years. Rents at or near the Sidenet limit work: in Miami-Dade the limit sits a little under the typical (Fair Market) rent, in Broward a little over it.

## Utiliflex (prepaid utility meters), reviewed Dec 7, 2026

- **What it is.** Utiliflex sells prepaid smart-meter software to utilities. When the prepaid balance runs out, the meter cuts the power through a disconnect relay. Sailed talked to them in 2020–2022 about the EMT low-income housing project, not about Sidesuites.
- **What they offered then.**
  - Joe Gordon said the platform "can collect rent and other costs along with the cost of electricity."
  - Meters ran about $100 without a connection and about $250–$300 with cellular.
  - Prepay cut electricity use about 15% in US and EU studies.
  - Submetering needs a master meter from the utility.
  - In April 2022 he said it was "not going to be the quick fix you need."
- **Why it can't be used as designed for Sidenet.** Florida Statutes 83.67 bars a landlord from cutting off a tenant's utilities, electricity included, even for unpaid rent. A prepaid shut-off on a Sidenet rental would break that law. The door panel rule already says Sidenet never controls the door, power or water, and the same applies here.
- **What Sidenet can borrow.**
  - **Usage you can see.** Show the renter's electric and water use in the app, without any shut-off. That gets the conservation effect.
  - **One payment.** Rent and utilities in one payment, when the owner includes utilities or bills them back at cost under the lease.

## Owner invite reward (decided Dec 7, 2026)

**The reward.** When an owner invites someone who then has a Sidesuite installed, the inviting owner gets:
- **$1,000 cash**, paid by Sidesuites.
- **12 months with no Sidenet fee** on their own rent. The free year starts the month after the install. Free years from more than one install run back to back.

**What triggers it.** The founder asked for "installed and listed". The app pays on **installed** only, meaning the Sidesuite passed final inspection. The new owner does not have to list on Sidenet. Reasons:
- A listing trigger pays the inviter for bringing a landlord onto a rental platform. That is "procuring a lessor" under Florida law, which needs a real estate license.
- An install trigger pays for a product sale.
- The new owner is still invited to list. The reward just doesn't depend on it.

**Caps on referral rewards to unlicensed people** (researched Dec 7, 2026; not legal advice):

| Kind of referral | Florida | Federal |
|---|---|---|
| Real estate: finding renters, landlords, buyers or sellers | **$0.** Licensees may not pay unlicensed people for real estate referrals (s. 475.25(1)(h)). Taking pay to procure a lessor or lessee is brokering (s. 475.01(1)(a)), and unlicensed brokering is a third-degree felony (s. 475.42(1)(a)). One exception: an apartment complex owner or manager may pay its own tenant up to $50 per referral (s. 475.011(13)). | No federal cap. State law governs. |
| Mortgage or other settlement services | — | **$0.** RESPA section 8 (12 CFR 1024.14) bars any payment for referring settlement-service business. Never tie the reward to RenoFi or any lender. |
| A product sale (buying a Sidesuite, design and construction) | No cap. Section 489.147 bars contractor inducements only for roof inspections and insurance claims. | No cap. The reward is taxable: collect a W-9 before paying, and file a 1099-MISC once one person's rewards reach $2,000 in a year (the threshold for payments after 2025). Under the FTC Endorsement Guides, referrers must say they get a reward when they promote. The app's share message does this. |

**Still for counsel to confirm:**
- **The fee-free year is the grayer half.** It is paid in Sidenet fees, and Sidenet will collect rent for others. Keep it funded by Sidesuites and tied only to the Sidesuite purchase.
- **Cost:** 12 months of waived Sidenet fees per install (the fee amount is not set yet), plus the $1,000 per Sidesuites ADU sold through an invite.

**The renter invite has the same problem.** The $100 renter reward (decided earlier) is paid when the invited friend signs a Sidenet lease. That is a payment to an unlicensed person for procuring a lessee, which conflicts with s. 475.25(1)(h). The $50 exception does not cover it: Sidenet is not the apartment owner or manager, and the homes are not an apartment complex.
- **Recommended fix:** give the $100 to the new renter as a welcome credit, with no paid reward to the inviter. Inviting can still move people up the waiting list, which is not compensation.
- **Status:** founder to decide. Unchanged in the app until then.

## Changed Dec 7, 2026 (evening): 80% of median, a ZIP code limit, renters first

The founder moved the cap to 80% of area median income and added a ZIP code limit, so homes are "in your budget" and the network fills with renters first. Owners and buyers then see "X people want to rent a Sidesuite near you."

**The cap now.** Rent plus utilities stays at or under the **lower** of:
1. 30% of HUD's income limit at **80%** of area median (HUD's published "Low (80%)" limits), for the household size HUD assigns the bedroom count, divided by 12. FY2026: Miami-Dade studio **$1,907**, one bedroom **$2,043**; Broward studio **$1,775**, one bedroom **$1,901**.
2. HUD's **Small Area Fair Market Rent** for the home's ZIP code (FY2027; the 40th-percentile rent plus utilities for a typical home there, and the voucher limit both counties already use). Westchester 33155 one bedroom: $2,290, so the 80% limit ($2,043) applies. Palmetto Estates 33157: $1,910, so the ZIP limit applies.
- Both parts live in `sidenet/app/ami-limits.json` (`policy.amiPercent: 80`, `policy.zipLimit: true`, `policy.zipPercent: 100`, and `safmr` with every Miami-Dade and Broward ZIP code). The same rule runs in the app (`store.js capFor`), the public page (`sidenet/caps.js`) and the returns calculator (`calc.js capGross`). A browser test checks that all three agree for every ZIP code.
- `zipPercent` is one number to change if the ZIP limit is too tight: HUD lets housing authorities set voucher limits at 90% to 110% of these rents.
- The weekly `Sidenet AMI watch` Action now refreshes both parts. HUD publishes the ZIP rents each September for the year starting October 1. A bad read never lowers rents: the Action keeps the old numbers when a page fails its sanity checks.

**Owner floor on the ZIP limit (founder's decision, Dec 7 2026).** At HUD's ZIP rent, owners lost money in 11 of the 77 ADU-friendly ZIP codes (the Marcos in all 11, the Cesar in 3: 33023, 33060, 33127). The founder's rule: a homeowner should never pay for a tenant to live in their backyard. So `policy.zipFloor` = $1,775: HUD's ZIP rent sets the cap only where it is at least that much. Below it, the 80% AMI limit alone applies. With the calculator's typical numbers (all-in $140,000 Marcos / $125,000 Cesar, $10,000 cash, 8.5% for 20 years, renter pays utilities) a Marcos owner breaks even at about $1,704 a month with utilities and a Cesar owner at about $1,531 (with no Sidenet fee; a fee raises both); one floor covers both, including the Marcos renting as a studio in the City of Miami. It also lifts the studio limit in ZIP codes where HUD's studio rent is between $1,531 and $1,775.

Result: every ADU-friendly ZIP code is positive in year one. The thinnest is 33024 Pembroke Pines (+$82 a month for the Marcos, with no Sidenet fee). In the 11 former losers, the Marcos owner now keeps about $187 (Broward), $322 (Miami-Dade) or $193 (City of Miami, as a studio). HUD's ZIP rent now sets the cap in 17 of the 77.

Market check for those 11 ZIP codes (Zillow, Dec 7 2026). Typical asking rent for all homes (ZORI, October 2026): 33023 $2,512, 33060 $2,379, 33138 $2,380, 33150 $2,330, 33034 $2,537, 33004 $2,561, 33127 $2,904, 33135 $2,029, 33136 $2,528, 33128 $2,472 (33030 not published). Miami metro: single-family homes $3,407 vs apartments $2,421, but single-family homes are mostly 2 to 4 bedrooms. Small detached homes listed for rent in these ZIP codes the same day (houses with a studio or one bedroom, 900 sq ft or less; 17 listings, rent usually without utilities): $925 to $2,500, median $1,500, average about $1,640. The newer ones (450 to 800 sq ft in 33127 and 33138) ask $2,000 to $2,500. So a new Sidesuite at the 80% limit ($1,901 to $2,043 with utilities) sits at the top of what small detached homes rent for there: it should lease, but slower than in Westchester or Kendall. Going above 80% AMI (100% would be about $2,550 for a one bedroom in Miami-Dade) would price these homes above that market.

**Renters near you.** Backend action `sidenet_demand` (`tools/team-backend/Code.gs`): renters who signed up in the last 180 days, each email once, whose ZIP code's center is within 3 miles of the asked ZIP code's center (Census ZCTA shapes from the heat map, also in `sidenet/app/zips.json`). Counts only, never names. Cached 10 minutes. Shown on the owner sign-up page (as the owner types a ZIP code, and after joining), on Check My Lot results (when renting is possible) and in the returns calculator (once a ZIP code is entered), through `sidenet/demand.js`. Nothing shows until the backend is deployed, or when fewer than 3 renters are near: no estimated or padded numbers.

**Renter first.** `/sidenet/` now leads with "Rent homes in your budget, finally.", the four county limits (read live from the JSON) and a ZIP code checker. The renter sign-up page has the same headline and asks for a budget with utilities included ($1,800 to $2,100 replaces "Over $1,800", since no home can go above $2,043).

**Sample homes** in the preview app moved to the top of the heat map ranking (Westchester 33155, Miramar 33029 and 33027, Palmetto Estates 33157, Pompano Beach 33064, Olympia Heights 33165, Kendall 33176, Miami Gardens 33056), each a model the local code allows: no Cesar (352 sq ft) where the minimum is 400 (unincorporated Miami-Dade, Miami Gardens, Plantation); no Marcos sold as a one bedroom in the City of Miami (450 minimum). Hollywood, North Miami and Hialeah are out of the samples (the heat map rates them too tough or conditional).


## Renter site (Dec 7, 2026, night): /sidenet/ is white and renter-only

The founder paused the owner side and asked for a renter sign-up that people who know nothing about housing can use.

* **Flow:** Sign up (name, email, optional phone) → the Sidenet Pass ($200 off rent a month, first 12 months in a Sidesuite) is saved right away, rules behind "Learn more" → pick neighborhoods in order on the map (up to 10) → yearly pay (per year, month or hour) and household size, with a live budget (30% of pay) against the most a Sidesuite in their top pick can rent for → "Thank you" with their neighborhoods lighting up on a map → a signed-in home (pass, budget, neighborhoods, optional move timing, pets, car, share link).
* **Map:** `sidenet/rent/areas.json`, built by `tools/sidenet/build_areas.mjs` from the ADU heat map. Each ZIP code takes its main city's verdict: GO = blue (pickable), CONDITIONAL = light blue "a few allowed" (pickable), TOO TOUGH = gray "not yet" (shown, not pickable). 93 pickable. 33101 (post-office boxes) is left out and Fisher Island is gray.
* **Pay is never called AMI on the page.** What the team receives adds each renter's pay as a % of HUD's area median for their household size (HUD's 50% limit × 2) and a band: up to 50%, 50 to 80%, 80 to 120%, over 120%.
* **Until the backend is deployed:** each sign-up, each set of answers and each later change is emailed to the team through Web3Forms (subject "Sidenet: new renter", "renter answers", "renter update"). Sends wait in the browser and retry if the connection drops. Log-in works only on the device the renter signed up with. Web3Forms' free plan allows 250 emails a month, about 120 renters; past that it stops accepting until the next month. Paid plans upgrade the same key with no code change: Pro $149 a year (about $12 a month) for 10,000 a month, about 5,000 renters; Agency $399 a year for 20,000. The way to no limit at all is the backend: once its URL is in `js/team-api.js`, sign-ups go to the Google Sheet and stop using Web3Forms. Taps on the move, pets and car chips are sent to the backend only, never emailed, to save the allowance.
* **Map labels (Dec 8):** the neighborhood map shows each ZIP code's number on its own shape, and its name under it once zoomed in enough to fit. Labels that would overlap wait for more zoom (picked areas first, then bigger shapes); city names show only zoomed out. Label points are inside each shape (`build_areas.mjs`, x/y/r in `areas.json`).
* **Invite a friend, get $100 (Dec 8, founder's request):** each friend who signs up with your link takes $100 more off your first month's rent, on top of the $200 pass, up to 5 friends ($500). Shown on the home tile, the thank-you button and the pass rules. Links carry `?ref=<member number>`, saved in the Sheet's "Invited by" column; credits aren't counted or shown in the app yet. Legal flag: Florida s. 475.011(13) lets an apartment owner pay a tenant referral fee only up to $50 per transaction, and s. 475.25(1)(h) bars paying unlicensed people for referrals otherwise; check with counsel before the first credit is applied at move-in.
* **Members from before the backend** (their sign-up was emailed) are added to the Sheet on their next visit, once, with everything they gave; no second email.
* **Backend connected (Dec 8):** the Apps Script web app (project "Sidesuites team backend" in contact@sidesuites.com, deployment "Sidenet backend v1") is in `js/team-api.js`. Renter sign-ups, answers, edits, code log-ins and deletes go to the Sheet's SideNet tab with no monthly limit, and no longer use Web3Forms; if the backend fails, the page falls back to the Web3Forms email. Online booking at /book/ and the team login are on from the same moment. Code changes need a new version of the same deployment (Manage deployments > Edit > New version) so the URL stays the same.
* **Required at sign-up (Dec 7, late):** full name (first and last), email and a 10-digit phone, stored as (305) 555-0123; +country numbers are kept as typed. Annual income is required to finish step 2. A member saved without a phone is asked for one once a visit, in a small sheet.
* **After the backend is deployed:** rows go to the SideNet tab (new columns: Areas, Area ZIPs, Income, Pay entered, AMI %, AMI band, Car, Updated), emails stop for renters whose save worked, log-in on any device uses a 6-digit emailed code, and the team page's **Sidenet renters** tab shows renters per neighborhood, top picks, typical budget and the AMI mix. Owner pages show "X people want to rent near you" plus their typical budget from 3 renters up.
* **Moved:** the old dark landing is now `/sidenet/how/` (linked from the footer and the owner pages). `/sidenet/renter/` forwards to the sign-up, keeping `?ref=`.
* **Not built (ideas for later):** Spanish; "near my work" (type a work ZIP to see neighborhoods within a short drive); a text message when a home opens; a weekly "people in your neighborhood" count once the backend is live.
