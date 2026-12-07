# SideNet platform plan

Draft, December 6, 2026. Built from the SideNet Plan (Dec 6), the Sailed Homes Web3 deck (SAI token, USDC pools) and the Tooly protocol whiteboard.

## What is live in this repo now

| Path | What it is |
| --- | --- |
| `/sidenet/` | The SideNet page: renters, owners, how rent flows, the door panel, founding members. |
| `/sidenet/renter/` | Renter sign-up: name, email, phone, ZIP, budget, move timing, household, pets, invite code. |
| `/sidenet/owner/` | Owner sign-up: name, email, phone, address, ZIP, ownership, Sidesuite stage, model, invite code. |
| `tools/team-backend/Code.gs` | New `sidenet_join` action: saves each member to a **SideNet** tab, gives a member number and invite link, and tells owners how many renters asked for their ZIP. |

Every sign-up is also emailed through Web3Forms, so nothing is lost before the backend is deployed. Member numbers and the "renters waiting near you" count appear once the Apps Script URL is pasted into `js/team-api.js` (steps in `tools/team-backend/README.md`; redeploy a new version after pulling the updated `Code.gs`).

## How rent should move (recommended)

**Phase 1: card and bank rails, live first.**

- **Stripe Connect.** The renter pays SideNet. Stripe splits the payment and sends the owner's share to the owner's bank. SideNet keeps its fee through Stripe's application fee. SideNet controls the flow but never holds the money itself, which is the model Uber and Airbnb use.
- **Apple Pay, Google Pay, cards and bank autopay (ACH)** all come with Stripe. Bank autopay costs far less than cards (about 0.8% capped at $5, against about 2.9% + 30¢), so it should be the default.
- **The $200 perk:** each month SideNet charges the renter rent minus $200, and Sidesuites tops up the owner's payout from its own balance. The rules (one per home, 12 months total, months carry over on a move) live in the SideNet database, keyed to the renter and the unit.

**The door panel.** Nest can't take payments. The closest thing to a "built-in Stripe box" is a **Stripe Reader S700**: an Android countertop reader with a screen that runs our own app and takes Apple Pay, Google Pay and card taps. Mounted by the door, it shows rent due, the perk, repairs and votes. Another option is a wall tablet with Tap to Pay on Android. Cost, power and Wi-Fi go in the unit plans.

**Phase 2: on-chain, once the legal answers are in.**

- **Recommended chain: Solana.** USDC is native there, fees are a fraction of a cent, Solana Pay works with a tap or a QR code, and Stripe can already pay out in USDC on Solana. Programs are written in **Rust** with the Anchor framework.
- **What goes on-chain first:** a rent-receipt record per unit per month (proof of on-time payment, which also feeds loyalty rewards), then USDC rent payments that split renter → owner + SideNet fee in a single transaction.
- **The SideNet token** (the old SAI idea): a rewards token renters earn for on-time rent and spend for rent discounts. Keep it as **non-transferable points** inside SideNet until a securities lawyer signs off. A token that can be bought and sold, or that promises rental income like the 2022 NFTs did, is likely a security.
- Ethereum works too, through a cheap layer 2 such as Base, but USDC on Solana is the simpler path for small monthly payments.

## Happy Tenant: paying with the token, without the crypto (decided Dec 6)

The founder's direction: renters see **"Pay with Happy Tenant"** as one more way to pay, next to Apple Pay, a card or a tap at the door. No wallet to set up, no seed phrase, no crypto words in the app or on the panel. It should feel like a safer, cheaper way to pay rent, not like crypto.

How that works under the hood (recommended):

- **Every member gets a Happy Tenant balance automatically** when they join, held in a wallet SideNet creates and manages for them on Solana (an embedded, custodial wallet from a provider such as Circle, Privy or Crossmint). The member signs in with email or Apple. They never see an address, a key or a blockchain.
- **Adding to the balance:** Apple Pay, card or bank, the same as any payment. SideNet converts it behind the scenes.
- **Earning:** on-time rent, referrals and member votes add to the balance (the loyalty rewards in the SideNet Plan).
- **Paying rent with it** gives the Happy Tenant discount. On the panel and in the app it is just a button: *Pay with Happy Tenant*.
- **On-chain record:** each payment settles on Solana, so the rent history is permanent and checkable later, which matters once the token grows into the bigger network.

Honest, not hidden: the app and panel stay plain, but the member terms must say clearly what a Happy Tenant balance is, who holds it and how to cash it out. Keeping the wording simple is good design. Leaving the facts out would bring back the "is this a scam?" worry, and break consumer-protection law.

### Decisions so far (Dec 6, founder)

- **Names:** people are **SideNet members**; the money is **Tennys** ("Pay with Tennys"), confirmed by the founder Dec 6. Happy Tenant is retired as a name for now (the founder has a logo for it, to decide where it goes).
- **Tennys float in price** (founder, Dec 6): rent stays fixed in dollars for the renter; the number of Tennys it takes changes with the price. This replaces the earlier "1 Tennys = $1". Proposed mechanics: the app locks a quote at payment ("$1,250 = 1,000 Tennys at $1.25"); the renter can pay with Apple Pay or a bank and the app buys the Tennys for them in the same step, so renters who don't want to hold Tennys carry no price risk; the owner is paid in dollars (USDC); a share of the SideNet fee buys Tennys back and burns them. A token sold to the public on the expectation of a rising price is a security: Reg A+ (or similar) filing before any public sale or exchange listing. The founder asked for "pegged to inflation, maybe to USDC". Those two pull in opposite directions; see the open question below.
- The $100 a month for paying with the token is **on top of** the $200 SideNet perk: up to $300 off a month in year one.
- **Tennys are used for payments** (rent, perks, Sidesuite purchases), and the founder wants people outside the network to be able to buy them on other platforms because they believe in SideNet. That makes Tennys a security: public sale only after an SEC filing.
- Chain: Solana recommended over Algorand (see the chat of Dec 6). Not yet confirmed.

### Where this comes from (earlier Sailed work, found Dec 6)

- **Sailed Homes, Tenants & Marketplace deck (Oct 2022, Canva):** *Happy Tenants* started as four NFT characters (with *Floaties*), 12,000 supply and 7–10% royalties. Holders got DAO membership and early access to the Sailed Marketplace.
- **The SAI token (same deck and the Nov 2022 Web3 deck):** 10 billion supply, 2 billion kept by Sailed Homes, used to buy Marketplace NFTs and to pay holders. Rent was collected into the **NFTed Tenant Payment Pool (NTP)** and paid to holders by smart contract. The units used **prepaid utility metering** ("reduce the risk of squatters", about 35% less energy).
- **Tooly Protocol whiteboard (Canva):** landowner pays $5K for site plan review → approved? → can afford $25K? (if not, a **layaway program**, 12 months) → triggers the **IWV** vault and a queue → **USDC** moves to the **IWP** (on-site prep), the **SoMP** (material orders) and the **TCP** (construction). It also has a **HIVE** with returns and landowner distributions.
- **Not found:** a Tooly white paper. Checked Gmail (including Giancarlo's emails), Google Drive, Canva and Notion.

What carries over to SideNet: rent collected in one pool and paid out by rules (the NTP becomes SideNet's rent flow), USDC as the settlement currency (as in the Tooly Protocol), and Happy Tenants as the renter-facing name. What changes per the founder: tenants never touch crypto directly, and Happy Tenant is a way to pay, not an investment NFT.

## Legal checks before rent runs through SideNet

1. **Florida Chapter 475 real estate licensing.** Collecting rent for someone else's property for pay needs a licensed broker, either in the company or as a partner. (Already open decision 3 in the plan.)
2. **Money transmission.** Stripe Connect keeps the money with Stripe, which avoids SideNet needing a money transmitter licence. Holding renters' funds or crypto ourselves would not.
3. **Florida Statute 83.67.** A landlord may not lock a tenant out or cut power or water to collect rent. The panel takes payments only. It must never control the lock, the AC or the utilities. The page already says so.
4. **Token and crypto discounts.** Securities law (the Howey test) and Florida money-services rules. Points first, token later.
5. **Fair housing.** Renter sign-ups can't screen on protected classes. The form asks only for budget, timing, household size and pets.

## Proposed next steps

1. Deploy the updated backend, so member numbers and the waiting counts go live.
2. SideNet accounts: sign in with email (magic link) or Apple, a member dashboard, and the waiting-near-you map for owners.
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
- The `SideNet AMI watch` GitHub Action checks HUD every Tuesday. When HUD publishes a new fiscal year or a correction, it updates the JSON and opens an issue. It reads HUD's public page; add a free `HUD_API_TOKEN` repository secret to use HUD's API instead.

## Decided Dec 7, 2026

- **SideNet fee:** 3% of rent, charged to the owner (stand-in).
- **Affordability:** 100% of area median income, utilities counted (see above).
- **Due date and on time:** rent is due each month on the day of the month the lease was signed; paid on or before that day is on time. Short months use their last day. Owner payouts go out the day after.
- **Invite reward:** $100 off the inviter's next rent when someone they invited signs a SideNet lease. Paid by Sidesuites; the owner still gets full rent. Rewards stack.
- **Points:** 1 SideNet point per $1 of rent paid on time. What points are worth and what they buy is still open (Tennys later).
- **Credit reporting:** renters opt in; on-time payments go to the bureaus through a partner (Esusu, Rent Reporters, Jetty Credit or similar, to choose). The partner handles credit-reporting law (FCRA) compliance.
