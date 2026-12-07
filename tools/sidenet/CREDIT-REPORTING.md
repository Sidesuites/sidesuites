# SideNet rent credit reporting: partner comparison

Research date: December 7, 2026. Public web pages only. Nobody was contacted. Every fact has a source link. "Not published" means I could not find it on a public page. Anything marked **(estimate)** is my estimate, not a vendor number.

## Summary and recommendation

SideNet needs a partner that takes rent data from the platform (Stripe Connect ledger), reports on-time rent to all three bureaus, acts as the FCRA data furnisher, and handles disputes, at a price that works for tens to a few hundred leases. Only a few vendors sell that as a platform product with an API: Boom, Esusu, Piñata and CredHub. Boom is the only one with a published B2B price ($2 per renter per month, no monthly minimum, no implementation fee), but that price is stated for portfolios of 1,000+ units, so the small-volume price still needs a quote. Esusu has the strongest balance sheet, a documented dispute process, and is positive-only by policy, but its B2B price is quote-only and its client list is large operators. CredHub has a 50-unit minimum and is built around negative reporting. Jetty Credit and RentReporters are not set up for a platform like SideNet. LevelCredit is shutting down on January 6, 2027. Reporting directly to Experian and TransUnion is free, but it would make SideNet the furnisher with all the FCRA duties, which is too much at launch.

**Recommendation: talk to Boom first and Esusu second.**

1. **Boom (Rent Reporting-as-a-Service / BoomReport).** Built for "fintechs" and "system of record companies" with APIs, a sandbox, SDKs and webhooks. The partner sets the renter price, including $0. On-time-only reporting and opt-in enrollment are settings. Boom says it is an FCRA-regulated consumer reporting agency, manages Metro 2 furnishing, and resolves disputes with the bureaus. Watch-outs: the $2 price is for 1,000+ unit portfolios; Boom's main business is now a leasing CRM; many consumer complaints are about property managers auto-enrolling renters into a paid plan.
2. **Esusu (Embedded rent reporting / RaaS).** APIs, SDKs and a sandbox for fintechs. Reports on-time payments only, to all three bureaus, with up to 24 months of backfill at no extra cost to the renter. Residents of partner properties are enrolled free. Esusu is the furnisher, uses e-Oscar for disputes, and raised $50M at a $1.2B valuation in December 2025. Watch-outs: price is quote-only; it may not take a platform this small; it has BBB complaints about renters enrolled by landlords without consent.

**Backup:** Piñata ("Powered by Piñata"). It has an API link-out model for platforms, says it is the official data furnisher to all three bureaus, includes 24 months of back-reporting, and adds rewards that fit SideNet's loyalty idea. It did a similar deal with the rental platform RentSpree in November 2026. Platform pricing and dispute handling are not published.

**Day-one stopgap (no integration):** renters can sign up themselves for Self's free rent reporting (3 bureaus, bank link). SideNet would not be involved in the reporting.

## Comparison table

| Vendor | Who pays / price | Bureaus | Positive-only? | Back-reporting | Integration | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Boom** | Partner sets renter price (can be $0). B2B: $2/renter/month, no minimum, no setup fee, stated for 1,000+ unit portfolios. Custom quote for 100+ units. Renter-direct: $5/mo ($60/yr). | Experian, Equifax, TransUnion | Configurable. Standard plan is on-time only. "Full file" (late too) on Custom plan. | Renter-direct: up to 24 months for $25. B2B price not published. | REST APIs, SDKs, sandbox, webhooks, branded UI, PMS (Buildium, Yardi, Rent Manager, others), CSV, bank-ledger detection | Boom is the furnisher and a CRA; handles disputes. $15M Series A Aug 2026, now sells mostly leasing software. Complaints about auto-enroll and opt-out. |
| **Esusu** | B2B: quote only. Partner-property residents enrolled free. Renter-direct: $59/yr. | Experian, Equifax, TransUnion | Yes, always. | Up to 24 months, no extra cost. | APIs, SDKs, sandbox, Plaid, "85% of PMS", CSV, Excel template or portal | Esusu is the furnisher; joint dispute process via e-Oscar. $1.2B valuation (Dec 2025). Large-operator focus. |
| **Piñata** | Platform price not published. Brand-funded perks pay the platform a revenue share. Renter-direct: $5/mo billed yearly. | Experian, Equifax, TransUnion (an older page said 3 bureaus only on the paid plan) | Yes, on-time only; PM can ask for delinquent reporting case by case. | Up to 24 months, included. | Embed components, or API link-out (platform sends renter data, renter uses Piñata app). PMs send a monthly report. | "Official data furnisher." Rewards, ID theft and renters insurance add-ons. RentSpree deal Nov 2026. |
| **CredHub** | Custom pricing. PMs often charge residents a monthly fee. 50-unit minimum for PMs. | Equifax, Experian, Innovis; TransUnion listed on some pages, not others | Basic plan yes. Complete plan reports late and skipped payments and post move-out balances. | Up to 24 months. | CRaaS API for platforms; works with "any PMS" | Handles disputes and bureau audits. Who is furnisher of record is unclear. Built around negative reporting. |
| **Jetty Credit** | Free at properties with Fannie Mae or Freddie Mac loans; otherwise a renter subscription, price set per property. | Experian, Equifax, TransUnion | Late payers are unenrolled, not reported late. | Not published. | Major PMS integrations. No public API. | Jetty is the furnisher. Jetty merged with Rhino (Feb 2025); focus is deposit insurance. Pages date from 2023–2024. |
| **RentReporters** | Renter pays $94.95 setup + $10.95/mo or $105/yr. | Experian, Equifax, TransUnion | No. Late payments go to Equifax and TransUnion. | 2 years on current lease included; $50 per earlier lease. | Landlord confirms each month by text/email, or renter bank link. PM software tie-in (Rentec Direct), renter still pays. | Renter-paid only. No platform-paid program found. |
| **LevelCredit** | n/a | n/a | n/a | n/a | n/a | Shutting down January 6, 2027. Moving users to Self. Exclude. |
| **Experian RentBureau (direct)** | Free to furnish. SideNet carries all costs of being a furnisher. | Experian only | Only positive rent shows on Experian credit reports. | Furnisher decides. | Metro 2 file by secure transfer, or approved PMS | SideNet becomes the furnisher: credentialing, policies, e-Oscar disputes. Recommends 50+ records. |
| **TransUnion Resident Credit (direct)** | "Costs nothing." | TransUnion only | No. Accepts positive and negative. | Not published. | Not published (contact sales). | Same furnisher burden as above. Boom, CredHub, Esusu and Piñata are listed TU partner furnishers. |
| **Bloom Credit (Bloom+)** | Tiered, not published. | TransUnion and Experian only for consumer-permissioned rent | Yes. | Up to 24 months. | REST/GraphQL API | Bloom can be the furnisher. Rent must be paid "to verified property managers." Missing Equifax. |
| **Self (renter-direct)** | Free to the renter. | Experian, Equifax, TransUnion | Not stated on page read. | Not stated on page read. | Renter links bank via Plaid. No platform integration. | Day-one stopgap only. "Only available for Self users." |

## Vendor details

### Boom (boompay.app)

- **What it sells to platforms.** "Rent Reporting-as-a-Service": "Modern APIs and UI tools for property management software and fintechs." It targets "companies that serve as a source of truth for rental payment data." SideNet fits that, since rent moves through its Stripe account. [boompay.app/rent-reporting-as-a-service](https://www.boompay.app/rent-reporting-as-a-service)
- **Who pays.** "Configure pricing to make rent reporting revenue-generating or offer it at no cost." Partners may "offer rent reporting for free and absorb the cost." [same page](https://www.boompay.app/rent-reporting-as-a-service)
- **B2B price.** BoomReport Standard: $2 per renter per month. "No monthly minimum. No implementation fee." Fine print: "Pricing for companies with 1000+ unit portfolio size, subject to change." Custom tier: "Contact us," "100+ units." [boompay.app/boomreport](https://www.boompay.app/boomreport). A third-party review notes the $2 figure does not apply below 1,000 units and says to ask. [webpossible.com/vendors/boom](https://webpossible.com/vendors/boom/)
- **Renter-direct price (for reference).** $5/month billed $60/year. Past rent: $25 one time for up to 24 months. 7-day money-back. [boompay.app/renters](https://www.boompay.app/renters). A 2025 review listed $3/month, so the renter price has gone up. [Business Insider 2025](https://www.businessinsider.com/personal-finance/credit-score/best-rent-reporting-services)
- **Bureaus.** Experian, Equifax, TransUnion. [boompay.app/boomreport](https://www.boompay.app/boomreport)
- **Positive-only?** A setting. "Full file" or "On-time only." Standard plan lists "On-time only payment reporting." Custom lists "On-time or full file." [boompay.app/boomreport](https://www.boompay.app/boomreport). The RRaaS page says it can report "on-time/delinquent payments." [RRaaS page](https://www.boompay.app/rent-reporting-as-a-service)
- **Back-reporting for B2B.** Not published. Renter product offers 24 months for $25. [boompay.app/renters](https://www.boompay.app/renters)
- **Integration.** "Lifecycle APIs: Programmatically enroll users, pre-fill their data." Sandbox, SDKs, webhooks, changelog, dedicated Slack channel. Branded UI components or your own UI. Optional KYC module. "Ledger integrations: Detect rental payments ... via PMS or bank ledger." "Tradeline name customization on a user's credit report." SOC 2 Type 2. [RRaaS page](https://www.boompay.app/rent-reporting-as-a-service). PMS list: Buildium Premium, Entrata, ManageAmerica, Quext, Propertyware, Rent Manager, Rentvine, ResMan, Yardi, AppFolio (Lite). [boompay.app](https://www.boompay.app/). CSV upload also. Credentialing "in as few as 24 hours." [boompay.app/boomreport](https://www.boompay.app/boomreport)
- **Furnisher and disputes.** "FCRA-regulated CRA: Trust Boom to manage FCRA compliance, audit logs, and Metro 2 furnishment guidelines." "Rapid dispute management ... (.12% average rate), rely on Boom to resolve issues directly with the CRAs." [RRaaS page](https://www.boompay.app/rent-reporting-as-a-service). "Boom is a credentialed rental payment data furnisher with the three major credit bureaus." [boompay.app/renters](https://www.boompay.app/renters)
- **Opt-in model.** Three settings: Required, Opt-in, Opt-out. [boompay.app/boomreport](https://www.boompay.app/boomreport)
- **Fit issues.** No minimum, which suits SideNet. The published price is for large portfolios, so the small-volume price is unknown. It works for "fintechs," which suggests it can work with a payment platform rather than a property manager.
- **Company news.** $15M Series A announced August 18, 2026, led by S3 Ventures. [boompay.app/post](https://www.boompay.app/post/boomcrm-launch-series-a-funding). $20.5M raised since 2020. [s3vc.com](https://www.s3vc.com/news-and-insights/boom-raises-15m-series-a). The homepage now leads with "The Leasing Operating System" (BoomCRM, BoomScreen); rent reporting is one of three products. [boompay.app](https://www.boompay.app/)
- **Reviews.** Boom cites a 4.6 app rating from 1,300+ reviews. [boompay.app/renters](https://www.boompay.app/renters). Trustpilot and BBB have many 1-star reviews. Common themes: renters auto-enrolled by their property manager into a paid plan, hard to opt out, fee not disclosed up front, verification failures. [Trustpilot](https://www.trustpilot.com/review/boompay.app), [BBB](https://www.bbb.org/us/tx/austin/profile/financial-technology/boom-pay-inc-0825-1000219980/customer-reviews). Most of these come from opt-out, renter-paid setups. A free, opt-in setup avoids them.
- **Extras.** BoomReport+ adds identity theft protection (Aura, $1M insurance), price from sales. [boompay.app/boomreport](https://www.boompay.app/boomreport)

### Esusu (esusurent.com)

- **What it sells to platforms.** "Embedded Rent Reporting Solutions": "plug-and-play APIs and UI tools for property management and fintech partners." "Self-service docs, a sandbox, SDKs, APIs, and expert support." "Powered by Plaid." Proprietary "lease validation." [esusurent.com/banks-fintechs](https://www.esusurent.com/banks-fintechs)
- **Who pays.** B2B price: not published (demo request only). Renters at partner properties are "enrolled for free"; others pay $59/year for Core Membership. [esusurent.com/members](https://www.esusurent.com/members)
- **Bureaus.** Equifax, Experian, TransUnion. [esusurent.com/rent-reporting](https://www.esusurent.com/rent-reporting)
- **Positive-only?** Yes. "Esusu only reports on-time rent payments and does not report missed or late rent payments." [esusurent.com/rent-reporting](https://www.esusurent.com/rent-reporting)
- **Back-reporting.** Up to 24 months on the current lease. "The 24-month backfill reporting is at no additional cost." [esusurent.com/members](https://www.esusurent.com/members)
- **Integration.** "Integrates with 85% of Property Management Software" (RealPage, Yardi, Buildium, Entrata, MRI, Rent Manager, ResMan), plus CSV upload. [esusurent.com/real-estate](https://www.esusurent.com/real-estate). Without an API, partners fill a monthly template (Excel via secure Dropbox, or the Property Manager Portal), due by the 15th of each month. This document is dated September 1, 2021, so it may be out of date. [esusurent.com/data-submission-dispute-resolution](https://www.esusurent.com/data-submission-dispute-resolution)
- **Minimum units.** Not published.
- **Furnisher and disputes.** Esusu builds Metro 2 files and reports. If the partner ("Data Contributor") gets a dispute, it sends the tenant to Esusu. "Data Contributor and Company will jointly investigate and resolve the dispute ... Company will make use of ... e-Oscar." [data-submission page](https://www.esusurent.com/data-submission-dispute-resolution). Esusu's terms describe information Esusu provides "on its own behalf or on behalf of a third party such as your landlord" and refer to "Esusu's ... obligations as a data furnisher under the FCRA." [esusurent.com/terms-conditions](https://www.esusurent.com/terms-conditions)
- **Opt-in model.** Not stated for platforms. BBB complaints show property partners using opt-out enrollment ("you must opt out by January 25th"). [BBB complaints p.2](https://www.bbb.org/us/ny/manhattan/profile/financial-technology/esusu-inc-0121-87150984/complaints?page=2)
- **Fit issues.** Client list is large operators and Zillow. [esusurent.com/real-estate](https://www.esusurent.com/real-estate). A platform with tens of leases may be below its interest **(estimate)**.
- **Company news.** $50M Series C at a $1.2B valuation, December 2025. Funds aimed at "Rent Reporting as a Service." [CNBC](https://www.cnbc.com/2025/12/11/esusu-funding-renters-credit-scores.html), [FinTech Futures](https://www.fintechfutures.com/venture-capital-funding/esusu-lands-50m-in-series-c-funding). Esusu Pay (split rent, with Affirm) is live in 2026. [esusurent.com/members](https://www.esusurent.com/members)
- **Reviews.** BBB rating A+, 51 complaints in 3 years, 12 in the last 12 months. [BBB profile](https://www.bbb.org/us/ny/manhattan/profile/financial-technology/esusu-inc-0121-87150984). Complaint themes: landlord enrolled renter without consent; paid renter saw only one bureau reporting. [BBB complaints](https://www.bbb.org/us/ny/new-york/profile/loans/esusu-financial-inc-0121-87150984/complaints). WalletHub: 4.3/5 from 34 reviews. [WalletHub](https://wallethub.com/profile/esusu-70213917i)
- **Extras.** Esusu Passport (shareable rent record), credit monitoring, identity and income verification, rent relief, split rent. [esusurent.com/rent-reporting](https://www.esusurent.com/rent-reporting), [esusurent.com/real-estate](https://www.esusurent.com/real-estate)

### Piñata (pinata.ai)

- **What it sells to platforms.** "Powered by Piñata" for "property management software, resident benefits providers and fintech apps." Two models: embeddable components, or "Link out to Piñata: Pass renter data to us via API. Renters use Piñata directly." [pinata.ai/platforms](https://www.pinata.ai/platforms/)
- **Who pays.** Platform price: not published. Perks are "brand-funded" with a "revenue share to the platform." [pinata.ai/platforms](https://www.pinata.ai/platforms/). Renter-direct: $5/month billed yearly. [pinata.ai/for-renters](https://www.pinata.ai/for-renters/)
- **Bureaus.** Experian, Equifax, TransUnion. [pinata.ai/products/rent-credit-reporting](https://www.pinata.ai/products/rent-credit-reporting/). A 2024 help article says all three bureaus apply to a "paid membership." [help.pinata.ai](https://help.pinata.ai/en/articles/9631481-why-is-pinata-better-than-other-rent-reporting-services-on-the-market). A law-firm summary says the free option reports to TransUnion only. [thekimlawfirmllc.com](https://thekimlawfirmllc.com/pinata-rent-reporting/). Confirm which tier a platform's renters get.
- **Positive-only?** "Only on-time rent payments are reported to Experian, Equifax and TransUnion." [pinata.ai/for-renters](https://www.pinata.ai/for-renters/). The same law-firm summary quotes Piñata's PM page: on-time only "unless you as a management company ask us to report delinquent payments on a case by case basis." [thekimlawfirmllc.com](https://thekimlawfirmllc.com/pinata-rent-reporting/)
- **Back-reporting.** Up to 24 months, included. [pinata.ai/platforms](https://www.pinata.ai/platforms/)
- **Integration for property managers.** "You send a monthly scheduled report. No integration needed." [pinata.ai/property-managers](https://www.pinata.ai/property-managers/). Renters can also verify via Plaid. [pinata.ai/for-renters](https://www.pinata.ai/for-renters/)
- **Furnisher.** "Official data furnisher to all 3 bureaus. Metro 2 compliant, opt-in or opt-out." [pinata.ai/platforms](https://www.pinata.ai/platforms/)
- **Disputes.** Not published on the pages read.
- **Opt-in model.** Opt-in or opt-out, platform's choice. [pinata.ai/platforms](https://www.pinata.ai/platforms/)
- **Minimum units.** Not published.
- **Recent news.** Partnership with RentSpree, announced November 17, 2026. RentSpree renters "opt in right inside RentSpree." This is the closest public example to what SideNet wants. [Business Wire](https://www.businesswire.com/news/home/20261111007717/en/Piata-Partners-With-RentSpree-to-Make-Rent-Rewarding-New-Partnership-Helps-Millions-of-Renters-Build-Credit-and-Earn-Rewards-With-Every-On-Time-Rent-Payment). Claims 2,200 property managers. [pinata.ai/property-managers](https://www.pinata.ai/property-managers/). Funding: not checked.
- **Reviews.** A Reddit post reports a landlord enrolling a renter without permission. [Reddit](https://www.reddit.com/r/CRedit/comments/1nozqqb/landlord_signed_me_up_with_pi%C3%B1ata_without_my/)
- **Extras.** Monthly reward points, gifts for move-in or renewal, ID theft protection, renters insurance. [pinata.ai/platforms](https://www.pinata.ai/platforms/)

### CredHub (credhub.com)

- **Who pays / price.** "Custom" for both Basic and Complete. [credhub.com/pricing](https://credhub.com/pricing/) (page last modified March 2025). "Some of our clients charge an additional monthly reporting service fee." [credhub.com/faqs](https://credhub.com/faqs/). An older support site says managers "profit by $7.00 to $10.00 per month per tenant," which implies a resident fee. [credhubsupport.com](https://credhubsupport.com/home/)
- **Plans.** Basic: positive-only, one bureau or three. Complete: positive and negative, plus "post move-out reporting." [credhub.com/property_managers](https://credhub.com/property_managers/)
- **Bureaus.** Inconsistent across pages. FAQ: "Equifax, Experian, and Innovis." [credhub.com/faqs](https://credhub.com/faqs/). Homepage FAQ: "Equifax, Experian, TransUnion and Innovis." [credhub.com](https://credhub.com/). Developer page lists all four. [credhub.com/developers](https://credhub.com/developers/)
- **Positive-only?** Only on Basic. The pitch is negative reporting: "Most solutions only report on-time payments. We report everything." [credhub.com](https://credhub.com/)
- **Back-reporting.** "Up to 24 months." Price not published. [credhub.com/faqs](https://credhub.com/faqs/)
- **Integration.** "CRaaS" API for platforms; "We handle compliance and bureau reporting"; "Built-in dispute and support handling." [credhub.com/developers](https://credhub.com/developers/). PMS logos include Yardi, RealPage, Entrata, Buildium, MRI, Rent Manager, ResMan, Rentvine. [credhub.com](https://credhub.com/)
- **Minimum units.** "CredHub does have a 50 unit minimum to get started." [credhub.com/faqs](https://credhub.com/faqs/)
- **Furnisher and disputes.** "CredHub handles all questions and disputes with your residents." "CredHub handles credit bureau audits on behalf of platform providers." [credhub.com/faqs](https://credhub.com/faqs/). Who holds the bureau subscriber relationship is unclear. The FAQ says landlords "can now have a relationship with the major credit bureaus by partnering with CredHub" and that setting up a tradeline takes three to six weeks.
- **Fit issues.** The 50-unit minimum is a blocker at launch. Negative reporting is the core product, which SideNet does not want by default.
- **Reviews.** A Reddit post says a past landlord's CredHub reporting hurt a renter's score. [Reddit](https://www.reddit.com/r/personalfinance/comments/195tjmt/past_landlord_enrolled_me_in_credhub_tanked_my/)
- **Extras.** CredHub Perks, ID theft protection (Allstate/InfoArmor). [credhub.com/faqs](https://credhub.com/faqs/)

### Jetty Credit (jetty.com)

- **Who pays.** "Properties with existing Fannie Mae or Freddie Mac loans may be eligible to get Jetty Credit for free." Otherwise "a paid subscription for a low monthly fee to residents." [jetty.com/properties/jetty-credit](https://www.jetty.com/properties/jetty-credit). Price "can vary depending on your property or state" and is shown at sign-up. [Jetty help](https://jettyplusrhino.zendesk.com/hc/en-us/articles/36267759473940-Renter-How-much-does-Jetty-Credit-cost)
- **Bureaus.** TransUnion, Experian, Equifax, monthly. [Jetty help](https://jettyplusrhino.zendesk.com/hc/en-us/articles/36267722660500-Renter-How-does-Jetty-Credit-work)
- **Positive-only?** Late payers are removed, not reported late: "If you pay rent late or miss a payment, you'll be unenrolled." [Jetty help](https://jettyplusrhino.zendesk.com/hc/en-us/articles/36267803013140-Renter-Will-my-credit-score-go-down-if-I-pay-rent-late-or-miss-a-rent-payment-while-enrolled-in-Jetty-Credit)
- **Back-reporting.** Not published.
- **Integration.** "Integrated with all the major property management systems." No public API. [jetty.com/properties/jetty-credit](https://www.jetty.com/properties/jetty-credit)
- **Furnisher and disputes.** "Jetty furnishes resident rent payments to major credit reporting agencies." Jetty "will assist you in investigating"; renters may also dispute with the bureaus. [jetty.com/jetty-credit-terms](https://www.jetty.com/jetty-credit-terms) (effective February 5, 2024)
- **Opt-in model.** Auto-enroll with opt-out at Fannie/Freddie properties; invite-to-subscribe elsewhere. [jetty.com/properties/jetty-credit](https://www.jetty.com/properties/jetty-credit)
- **Fit issues.** Built for apartment communities. The free path needs a Fannie Mae or Freddie Mac loan, which single-unit ADU owners are unlikely to have **(estimate)**. Product pages were last modified in 2023.
- **Company news.** Jetty merged with Rhino in February 2025 to form a security deposit insurance company. [PR Newswire](https://www.prnewswire.com/news-releases/rhino-and-jetty-merge-to-create-the-largest-security-deposit-insurance-company-in-the-market-302370218.html)
- **Extras.** Deposit alternative (Jetty Deposit), renters insurance. [jetty.com/properties/jetty-credit](https://www.jetty.com/properties/jetty-credit)

### RentReporters (rentreporters.com)

- **Who pays.** The renter. $94.95 one-time, then $10.95/month, or $105/year. [rentreporters.com/faq](https://www.rentreporters.com/faq/) (updated November 2026). Business Insider listed $9.95/month in 2025, so the price has risen. [Business Insider](https://www.businessinsider.com/personal-finance/credit-score/rentreporters-review)
- **Bureaus.** Equifax, Experian, TransUnion. [rentreporters.com/faq](https://www.rentreporters.com/faq/)
- **Positive-only?** No. "Late rent payments are reported to Equifax and TransUnion." [Rentec Direct help](https://help.rentecdirect.com/article/690-integrations-rentreporters)
- **Back-reporting.** Two years on the current lease, included. Earlier leases $50 each. [rentreporters.com/faq](https://www.rentreporters.com/faq/)
- **Integration.** Landlord confirms rent each month by text or email, or the renter links a bank ("RentCheck"). [rentreporters.com/faq](https://www.rentreporters.com/faq/). Rentec Direct offers it in its tenant portal; tenants still pay $10.95/month ($10 in California). [Rentec Direct help](https://help.rentecdirect.com/article/690-integrations-rentreporters)
- **Furnisher and disputes.** RentReporters reports under the name "RR/Residence." Dispute process: not published on pages read.
- **Fit.** Renter-paid, reports lates, no platform API found. Not a fit.

### LevelCredit

- Shutting down. "All LevelCredit accounts will close on January 6, 2027." Users move to Self Rent & Bills. Tradelines "will be closed in good standing." [levelcredit.com](https://www.levelcredit.com/). Exclude.
- Lesson for SideNet: if a partner shuts down, renters' tradelines can be closed. Ask each vendor what happens to tradelines if the contract ends.

### Direct furnishing: Experian RentBureau and TransUnion Resident Credit

- **Experian RentBureau.** "RentBureau doesn't charge data furnishers for reporting rental data." Requires a credentialing application, a data release agreement, and "a copy of your company's policies and procedures regarding compliance." Data in Metro 2 by secure file transfer, or via an approved PMS. "No minimum ... but it's recommended to submit at least 50 records." SSN or date of birth is mandatory. Negative data is accepted, but "only positive rental history is included in Experian credit reports." The furnisher decides who opts in. Disputes come through e-Oscar. Experian does not sell Metro 2 software. [Experian RentBureau FAQ](https://www.experian.com/rental-property-solutions/rentbureau/frequently-asked-questions)
- **TransUnion TruVision Resident Credit.** "Reporting rental payment information to TransUnion is fast, easy and costs nothing." It "accepts and discloses both positive and negative data." Listed partner furnishers include Boom, CredHub, Esusu, Piñata, Self and RentPlus. [transunion.com](https://www.transunion.com/solution/truvision/tenant-risk/resident-credit-risk)
- **Equifax direct.** Not researched.
- **What direct means for SideNet.** SideNet would be the furnisher. Under Regulation V it must investigate direct disputes and finish within the same window a bureau has under FCRA section 611(a)(1), then correct the data with every bureau it reported to. [12 CFR 1022.43](https://www.law.cornell.edu/cfr/text/12/1022.43). It would need three bureau setups, Metro 2 software and written compliance policies. Not worth it below a few thousand leases **(estimate)**.

### Other options checked

- **Bloom Credit (Bloom+).** An API company. Two models: Bloom is the furnisher, or the client is the furnisher with Bloom's tools. Consumer-permissioned rent goes to TransUnion and Experian only; Equifax not yet. Positive-only. Up to 24 months back. Tiered pricing, not published. Eligible rent is rent paid "to verified property managers," which may exclude individual ADU owners. [bloomcredit.io/faqs](https://bloomcredit.io/faqs/)
- **Self.** Free rent reporting to all three bureaus for Self users; renter links a bank via Plaid. [LevelCredit/Self help](https://help.levelcredit.com/en/articles/whats-free-rent-reporting). Renter-direct, no platform role. Usable as a day-one stopgap.
- **Kikoff.** Rent goes to Equifax and TransUnion only. [kikoff.com/rent-reporting](https://kikoff.com/rent-reporting). Not three bureaus.
- **Rental Kharma.** TransUnion and Equifax; setup fee plus about $8.95/month. [Kikoff blog (a competitor)](https://blog.kikoff.com/posts/best-rent-reporting-apps). Not three bureaus.
- **Bilt.** "Credit Boost reports on-time rent payments to Experian, Equifax and TransUnion at no cost." Automatic at Bilt Alliance buildings (large multifamily owners). [bilt.com/home](https://www.bilt.com/home), [TransUnion newsroom](https://newsroom.transunion.com/transunion-and-bilt-rewards-bring-free-rent-payment-reporting--to-renters-and-property-managers-at-more-than-two-million-apartments/). No public platform API found. Not a fit.

## Florida notes

- Florida has no rent reporting statute today. A 2026 bill (SB 1626, House companion HB 1355) would have created section 83.684. Both died on March 13, 2026. [flsenate.gov SB 1626](https://www.flsenate.gov/Session/Bill/2026/1626)
- What the bill would have required: written consent at lease signing or renewal, explaining benefits and risks "including the possibility of negative reporting"; the right to opt out at any time; 30 days' notice before starting or stopping reporting; a renter fee capped at the lesser of actual cost or $10/month; no reporting of the fee itself; no retaliation for opting out. Landlords with 15 or fewer units were exempt unless corporate and owning more than one building. [SB 1626 text](https://www.flsenate.gov/Session/Bill/2026/1626/BillText/Filed/HTML)
- The bill could return in 2027 **(estimate)**. SideNet's plan (opt-in, free, positive-only) already meets every rule in it.
- California's AB 2747 and SB 1157 are the models vendors already build for. [Rentec Direct help](https://help.rentecdirect.com/article/690-integrations-rentreporters), [credhub.com/property_managers](https://credhub.com/property_managers/)

## Design notes for SideNet

- **Opt-in, free, on-time only.** Most complaints across Boom, Esusu, Piñata and CredHub come from auto-enrollment, opt-out windows and surprise fees. See the review links above.
- **Collect SSN or date of birth with consent.** Experian requires one of them. [Experian FAQ](https://www.experian.com/rental-property-solutions/rentbureau/frequently-asked-questions)
- **The $200 perk.** The renter pays rent minus $200 and Sidesuites tops up the owner (see `PLATFORM.md`). Experian says to report only the resident's own obligation and to exclude amounts paid by third parties. [Experian FAQ](https://www.experian.com/rental-property-solutions/rentbureau/frequently-asked-questions). Ask each vendor which amount to send.
- **Cost (estimate).** At $2–$5 per enrolled renter per month: 50 renters is about $100–$250/month; 300 renters is about $600–$1,500/month **(estimate)**. The low end is Boom's large-portfolio price; the high end is Boom's and Piñata's renter-direct price.

## Questions for Boom and Esusu

**Pricing at low volume**
1. What is the per-renter monthly price for 25, 100 and 300 enrolled renters? Is there a monthly minimum, setup fee or annual commitment?
2. Can SideNet pay the full cost so renters pay $0? Is there a cheaper "positive-only, opt-in" tier?
3. Is the 24-month backfill included for platform-sponsored renters, or extra? What does it cost?
4. Are there extra charges for disputes, bureau audits, API calls or support?

**API and data**
5. Can we send rent payments from our own ledger (Stripe Connect events) by API, without a PMS?
6. Is there a sandbox, and how long does a typical integration take?
7. Which fields do you need per renter and per payment? Is SSN required, or is date of birth enough?
8. How do you verify the lease and the payment? Will you accept our payment ledger as proof, or do you need each owner to confirm?
9. Our owners are mostly individuals with one ADU. Do the bureaus or your program accept rent paid to individual owners, with SideNet as the payee?
10. The renter pays rent minus a $200 platform credit. Which amount do we report as rent?
11. How are roommates, co-signers, move-outs, lease renewals and moves between SideNet homes handled?
12. Can the tradeline show "SideNet" as the name? (Boom says it can customize tradeline names.)

**Furnisher of record and disputes**
13. Who is the furnisher of record with each bureau: you or SideNet? Whose subscriber code is used?
14. Who receives and answers direct disputes and e-Oscar disputes? What is your average time to resolve? What do you need from us, and how fast?
15. Who keeps the written FCRA policies and procedures (Reg V accuracy and integrity) and handles bureau audits?
16. Is reporting positive-only by contract, or can it be switched to full-file later? Who controls that switch?

**Florida-specific**
17. Do you have Florida clients today? Any Florida-specific disclosures in your consent flow?
18. If Florida passes a bill like SB 1626 (2026), will your consent and opt-out flow comply? Who updates it?
19. Is your consent text written for SideNet as a platform, not a landlord?

**Contract and risk**
20. Contract length, auto-renewal and termination terms?
21. If we end the contract, or you shut down or are acquired, what happens to renters' tradelines? (LevelCredit is closing tradelines on January 6, 2027.)
22. SOC 2 report, data retention, and who owns the renter data?
23. Indemnity: who is liable for a reporting error, us or you?
24. For Boom: how central is rent reporting to the company now that it sells mainly leasing software? Any plans to sunset BoomReport or BoomReport for fintechs?
25. For Esusu: do you take platforms with under 100 renters? What is the smallest current RaaS client?
