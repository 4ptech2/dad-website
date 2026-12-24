# Meridian Nine Mindsports: website build brief

Version 1, 24 December 2026. Written for Claude Code, from the owner's request (RFQ) and reference notes of the same date.

This file holds everything needed to build the site in one GitHub repository: the facts, the legal limits, draft copy, the design, the waitlist and admin, the technical plan, tests, and the questions still open. It does not contain the price quote, timeline quote or support terms that the RFQ also asks for.

**Contents**

1. [How to use this file](#1-how-to-use-this-file)
2. [The project](#2-the-project)
3. [Legal limits](#3-legal-limits)
4. [Site modes](#4-site-modes)
5. [Pages and structure](#5-pages-and-structure)
6. [Copy](#6-copy)
7. [Design](#7-design)
8. [Waitlist form](#8-waitlist-form)
9. [Admin](#9-admin)
10. [Videos and images](#10-videos-and-images)
11. [Technical plan](#11-technical-plan)
12. [Speed and in-app browsers](#12-speed-and-in-app-browsers)
13. [Accessibility](#13-accessibility)
14. [Analytics, search and sharing](#14-analytics-search-and-sharing)
15. [Security and privacy](#15-security-and-privacy)
16. [Phases, gates and prompts](#16-phases-gates-and-prompts)
17. [Acceptance tests](#17-acceptance-tests)
18. [Handover and runbook](#18-handover-and-runbook)
19. [Open questions](#19-open-questions)
20. [RFQ checklist](#20-rfq-checklist)
21. [Sources](#21-sources)
22. [Appendix: tested code](#22-appendix-tested-code)

---

## 1. How to use this file

### For the owner

1. Create a **private** GitHub repository under an account the LLP owns. Keep it private: this file contains legal notes.
2. Save this file in it as `docs/BRIEF.md`.
3. Answer what you can in [section 19](#19-open-questions), directly in the file.
4. Open Claude Code in the repository and paste the Phase 0 prompt from [section 16](#16-phases-gates-and-prompts).

### For Claude Code

- Build one phase at a time and stop at each gate.
- Facts come only from [section 2](#2-the-project) and from answers written in [section 19](#19-open-questions). If one is missing, show its marker (for example `[[Q7]]`) on the preview and leave the line out of the public build. Never invent a number, address, review, member count or legal claim.
- [Section 3](#3-legal-limits) outranks everything else here, including the copy.
- Library versions move quickly. Before installing anything, read the two setup pages named in [section 11.2](#112-setup-notes-checked-24-december-2026).
- Write down every choice that differs from this brief in `docs/DECISIONS.md`, with the reason.

### `CLAUDE.md` for the repository root

Copy this block into `CLAUDE.md` during Phase 0.

```md
# Meridian Nine website

Read docs/BRIEF.md before any work. Its section 3 (legal limits) outranks everything else.

- No online play, payments, deposits, wallets, chip balances or e-commerce.
- Never collect or ask for Aadhaar, PAN, date of birth or ID photos: not on the site, not by email, not on WhatsApp.
- Never add a fact, figure, review or legal claim that is not in the brief or given by the owner.
- Public modes need recorded approvals in src/content/site.yaml. Never fill in an approval yourself.
- Personal data never goes into logs, test fixtures, screenshots, commits or analytics events.
- No tracking before consent.
- Mobile first: check 360 px wide before desktop.
- Before calling a task done: npm run check && npm test && npm run build
- Ask the owner before adding a third-party script, a dependency that ships to the browser,
  a migration that drops data, or anything that changes the live domain.
```

---

## 2. The project

### Facts

| Item | Value |
|---|---|
| Name | Meridian Nine Mindsports |
| Owner | Meridian Nine Mindsports LLP |
| What it is | A members' club for poker and mind sports: 6 tables, about 3,000 sq. ft., no alcohol |
| Where | Golf Course Extension Road (Sectors 53–65), Gurugram. Exact address not final |
| Opening | April–May 2027 (target) |
| Run by | One person, so the admin has to be quick and work on a phone |
| Game | No-limit hold'em, ₹100/₹200 blinds, ₹10,000 buy-in |
| Charge | Flat seat fee of ₹650 per 45 minutes. No rake |
| Comparison the owner wants | A traditional room that takes 5% of each pot, capped at ₹5,000 |
| M9 promotion | A ₹2,50,000 weekly "comeback pool" for the nine registered members with the largest net losses that week, released through daily match-play unlocks. **Off until approved, see [3.4](#34-the-m9-promotion)** |
| Videos | Two explainers of 45–60 seconds each, with room for more |
| Visitors | 90% or more on phones, arriving from WhatsApp and Meta ads |
| Site ready | Early February 2027 |
| Waitlist push | February–March 2027 |

### What the site has to do

1. In 10 seconds on a phone, make clear what the club is, what a seat costs and how to join.
2. Turn a visit into a waitlist entry in under a minute.
3. Give the owner one clean, exportable list of applicants.
4. Stay inside the legal limits even when someone edits it in a hurry.

### Not in scope

Online play of any kind, demo tables, payments, deposits, wallets, seat booking, member accounts, a tournament system, live waitlists, chat bots, blog, Hindi version. Leave no half-built hooks for them.

### Reference sites

| Site | Take | Leave |
|---|---|---|
| REXO9 (rexo9.club) | Short founding-member form, address shared only with approved members, calm page on the law, images labelled as concept views | Its look. It is the closest local club and uses near-black `#0A0A0A` |
| Texas Card House (texascardhouse.com) | The price per unit of time comes before everything else | Long promotion lists |
| The Lodge (thelodgepokerclub.com) | Clear order on a phone: games, promotions, rules, join | Live table counts |
| TILT (tiltpokerroom.com) | Direct WhatsApp contact, plain list of games | Leftover template images and text |
| Deltin Royale (deltin.com) | Suggested by the owner for its dark hospitality look. Not reviewed for this brief | Casino imagery |

Learn from the structure only. Do not copy their words, images or code.

---

## 3. Legal limits

This is background for building, not legal advice. A lawyer approves the public copy before launch ([gate B](#gates)).

### 3.1 Where things stand on 24 December 2026

- Haryana's gambling law (Act 11 of 2025) leaves games of skill outside "gaming". On 10 September 2026 the state notified "Rummy" and "Poker" as games of skill. [S1, S2]
- Operating guidelines followed on 15 September. This brief relies on two published summaries of them, so **the official text still has to be obtained**. As reported, a club must register with the District Magistrate, admit members only, complete KYC for every member with Aadhaar and PAN, keep out anyone under 18, keep 15 days of CCTV footage, accept police visits, comply with GST and income tax, and apply limits on deposits and transactions. It may charge for membership, food and the table. It may not take a rake, a commission or any share of the stakes. Breaking one condition removes the protection. [S3, S4]
- A public interest petition asks the High Court to strike down the notification. The next hearing is on **14 January 2027**. No stay had been reported by 10 December. [S4, S5]
- Online money games, poker and rummy included, have been banned across India since 1 May 2026. [S3, S4]

### 3.2 What that means for the site

| Rule | Build | Never |
|---|---|---|
| Members only | "Join the waitlist", later "Apply for membership". The club decides who is admitted | "Walk in", "Book a seat now", public events |
| 18 and over | Age line in the hero and footer, required tick box in the form | Anything aimed at under-18s: cartoon style, student offers |
| KYC in person | Say that ID is checked at the club | Upload fields, or asking for Aadhaar or PAN by form, email or WhatsApp |
| No rake | State the seat fee, and that nothing is taken from the pot | Any fee shown as a share of a pot, a buy-in or winnings |
| Registration | A place for the registration number in the footer and on the legal page. `open` mode cannot build without it | "Licensed", "government approved", "100% legal" |
| Responsible play | A page of its own, linked in the footer | Urgency, "win back", "recover your losses", play as income |
| No online money games | Say plainly that there is no online play | Play buttons, demo hands, wallets, app badges, links to online rooms |
| Court challenge | A `paused` mode the owner can switch on from a phone | Legal statements hard-coded in templates |

### 3.3 Meta ads and WhatsApp

**Meta ads.** India is on Meta's list of markets where online gambling ads cannot run. A physical venue may advertise without Meta's prior authorisation, provided neither the ad nor the landing page promotes or enables online gambling. Ads may not target anyone under 18. [S6]

- The landing page counts as much as the ad, so one "play now" button could stop the whole campaign.
- Keep a short note ready for ad review: "Physical members' club in Gurugram. No online play, payments or app."

**WhatsApp.** This affects the plan to run enquiries through WhatsApp. WhatsApp's business policy treats real-money gaming as a restricted category. It cannot be discussed from the ordinary WhatsApp Business app. On the WhatsApp Business Platform (the paid API, usually bought through a provider), physical venues do not need Meta's permission, but they must follow local law and message adults only. The policy also bars asking people for ID card numbers in chat. [S7]

- Keep `features.whatsapp` off until the club has a number on the Business Platform, or its lawyer approves another route.
- The link opens a neutral message: `Hi, I have a question about Meridian Nine.`
- Always show an email address beside it, so enquiries survive if the number is restricted.
- Send updates only to people who ticked the WhatsApp box.

### 3.4 The M9 promotion

This is the riskiest item in the request. Build it last, behind `features.m9`, and keep it off until the lawyer and the chartered accountant approve it in writing.

- It pays people for losing. That can push a member to keep playing to reach the top nine, which sits badly with the reported duty to apply responsible-play limits.
- The club would have to track each member's net result and pay out money tied to stakes. One guide lists rakeback and house-backed play as grey areas under the "no share of the stakes" rule, and this comes close to both. [S4]
- In an ad or on a landing page, a "comeback pool" can read as an inducement to gamble.

If it is approved, the section needs: who qualifies, how net loss is measured, how the ₹2,50,000 is split between nine people, what a match-play unlock is and when it expires, the weekly cut-off, the tax treatment, and how to opt out ([Q14](#19-open-questions)).

If it is not approved, ask about a reward that does not depend on results, such as a free first session for new members.

### 3.5 Personal data

The main duties under the Digital Personal Data Protection Rules, 2025 apply from **13 May 2027**, about when the club opens. [S8] Build to them now:

- A plain notice at the point of collection: what is collected, why, for how long, and how to withdraw.
- Separate, unticked boxes for contact and for WhatsApp updates. Record when each was ticked and which version of the notice was shown.
- Access, correction and deletion on request, with a named contact.
- Collect only the fields in [section 8](#8-waitlist-form). No date of birth, ID numbers, income or playing history.

### 3.6 Approvals

| Item | Approved by | Recorded in `site.yaml` | Needed for |
|---|---|---|---|
| Public copy: home, FAQ, legal page, terms | Lawyer | `approvals.legalCopy` | `waitlist`, `open` |
| Privacy notice and retention periods | Lawyer | `approvals.privacyNotice` | `waitlist`, `open` |
| Rake example | Lawyer | `approvals.rakeExample` | Showing it in public |
| M9 promotion | Lawyer and CA | `approvals.m9` | Showing it in public |
| Price wording, including GST | CA | `seatFee.taxText` | `waitlist` |
| District Magistrate registration number | Owner | `legal.dmRegistration` | `open` |

The schema in the [appendix](#22-appendix-tested-code) refuses to build a public mode while a required approval is empty.

---

## 4. Site modes

One line in `src/content/site.yaml` sets the mode, and merging the change publishes it. For an emergency there is also a "Pause the site" workflow in GitHub that the owner can run from a phone. It sets `paused`, skips the slow checks and publishes straight away.

| | `locked` | `waitlist` | `open` | `paused` |
|---|---|---|---|---|
| When | Now, until the waitlist push | February 2027 until opening | From opening | If a court order or the lawyer requires it |
| Visitors see | One screen: name, "Opening in Gurugram, April–May 2027", email if set | Full site and waitlist form | Full site, address, map, hours | One screen with a neutral notice |
| Mentions poker, fees | No | Yes | Yes | No |
| Form | None | "Join the waitlist" | "Apply for membership" | Closed |
| Street address and hours | Hidden | Hidden | Shown | Hidden |
| Privacy page | None | Shown | Shown | Stays up |
| Search engines | `noindex` | Indexed | Indexed | `noindex` |
| Meta Pixel | Never | With consent | With consent | Never |

- `locked` and `paused` must always build. Missing approvals or content must never block them.
- The full site stays viewable on the preview address in every mode, behind a sign-in, with `noindex`.
- In `paused` mode the admin still works, so the owner can answer deletion requests.

---

## 5. Pages and structure

| Path | Page | Modes |
|---|---|---|
| `/` | Home | All |
| `/faq` | All questions | `waitlist`, `open` |
| `/legal` | Where the club stands in law | `waitlist`, `open` |
| `/responsible-play` | Playing within your limits | `waitlist`, `open` |
| `/privacy` | Privacy notice | All except `locked` |
| `/terms` | Website terms | `waitlist`, `open` |
| `/welcome` | After joining, `noindex` | `waitlist`, `open` |
| `/admin` | Applicant list, behind a sign-in | All |
| `404` | Page not found, with a link home | All |

### Home, in order

1. **Hero.** What the club is, where, when, and the button.
2. **Seat fee.** The dial, what a session costs, the rake example.
3. **The room and the game.** Size, tables, blinds, buy-in, no alcohol.
4. **How to join.** Four steps, then the form straight after.
5. **Videos.**
6. **M9 promotion**, only when `features.m9` is on.
7. **Questions.** Five from the FAQ, then a link to the rest.
8. **Footer.**

A slim bar fixed to the bottom of the phone screen carries the main button, plus WhatsApp when that is on. It hides while the form or the hero button is in view, and never covers a field or the keyboard.

"Ask a question" in the header is the direct contact link. It opens WhatsApp when that is on, and an email otherwise.

### Phone layout, 390 px wide

```
┌───────────────────────────────┐   ┌──────────────────────────────┐
│ Meridian Nine   Ask a question│   │ You pay for time at the      │
│ Mindsports                    │   │ table, never from the pot    │
│                               │   │                              │
│      (lamplit table,          │   │          12                  │
│       cropped off the         │   │        ╭ ─ ─ ▇▇▇             │
│       right edge)             │   │      ╱         ▇▇            │
│                               │   │   9 ▇   ₹650    ▇            │
│                               │   │     ▇ for 45 min ▇           │
│ A private club                │   │      ▇▇        ▇▇            │
│ for poker and                 │   │        ▇▇▇▇▇▇▇               │
│ mind sports                   │   │                              │
│                               │   │ What a session costs         │
│ Six tables, no alcohol, on    │   │ 45 minutes             ₹650  │
│ Golf Course Extension Road…   │   │ ──────────────────────────── │
│ ┌───────────────────────────┐ │   │ 1 hour 30 minutes    ₹1,300  │
│ │     Join the waitlist     │ │   │ ──────────────────────────── │
│ └───────────────────────────┘ │   │ 3 hours              ₹2,600  │
│ Members only. 18 and over.    │   │                              │
└───────────────────────────────┘   └──────────────────────────────┘
```

### Desktop, 1280 px wide

Text stays left aligned. The hero puts the words in the left five columns and lets the table image fill the right seven to the edge. The dial sits left with the two price tables beside it. The form is one column, never wider than 520 px.

---

## 6. Copy

This is near-final draft copy. It uses only facts from sections 2 and 3. Markers such as `[[Q5]]` point to [open questions](#19-open-questions); the public build leaves those lines out until they are answered.

### Voice

Calm, exact, hospitable. Short sentences. Sentence case everywhere, including buttons. Prices always with ₹ and Indian grouping (₹2,50,000). Explain a poker term the first time it appears.

| Say | Not |
|---|---|
| Members' club, room, table, seat, session | Casino, den, joint, arena |
| Seat fee | Rake-free money, commission |
| Join the waitlist, apply for membership | Register to play, sign up and win |
| Lose, win (as plain facts) | Win big, jackpot, lucky, easy money, earn, profit |
| Notified as a game of skill in Haryana | Licensed, approved, 100% legal |

### Hero

> # A private club for poker and mind sports
> Six tables, no alcohol, on Golf Course Extension Road, Gurugram. Opening April–May 2027.
>
> **[Join the waitlist]**
>
> Members only. 18 and over.

### Seat fee

> ## You pay for time at the table, never from the pot
> One seat for 45 minutes costs ₹650. The club takes no rake, whatever the size of the pot. (Rake is a share that some rooms take from each pot.)

**What a session costs**

| Time at the table | Seat fee |
|---|---:|
| 45 minutes | ₹650 |
| 1 hour 30 minutes | ₹1,300 |
| 3 hours | ₹2,600 |
| 4 hours 30 minutes | ₹3,900 |

> The fee is the same whether you win or lose. `[[Q4: how a part-used block is charged]]` `[[Q5: GST]]`

**What comes out of a pot** (only when `features.rakeExample` is on)

| Pot | Here | In a room that takes 5%, capped at ₹5,000 |
|---:|---:|---:|
| ₹10,000 | ₹0 | ₹500 |
| ₹50,000 | ₹0 | ₹2,500 |
| ₹1,00,000 or more | ₹0 | ₹5,000 |

Work both tables out in code from `site.yaml` (functions in the appendix). Never type the results in.

### The room and the game

> ## Small on purpose
> About 3,000 sq. ft. and six tables. No alcohol is served, so the room stays quiet and the play stays sharp.

| | |
|---|---|
| Game | No-limit hold'em |
| Blinds | ₹100/₹200 (the forced opening stakes in each hand) |
| Buy-in | ₹10,000 (the chips you sit down with) `[[Q7]]` |
| Other mind sports | `[[Q6]]` |

### How to join

> ## How to join
> 1. **Join the waitlist.** Leave your name, number, email and area.
> 2. **We contact you before opening.** Joining the list doesn't guarantee membership.
> 3. **Bring your ID to the club.** We verify every member in person with Aadhaar and PAN. Never send ID documents to us on WhatsApp, by email or through this site.
> 4. **Take your seat.**

### Form

> ## Join the waitlist
> It costs nothing and takes less than a minute.

Labels, hints and errors are in [section 8](#8-waitlist-form).

### After joining (`/welcome`)

> # You're on the waitlist
> We'll contact you before we open in April–May 2027.
>
> Changed your mind? Write to {contact.email} and we'll delete your details.

### Questions

| Question | Answer |
|---|---|
| When do you open? | We plan to open in April–May 2027. People on the waitlist hear first. |
| Where is the club? | On Golf Course Extension Road, Gurugram. We'll publish the exact address here before we open. |
| What does it cost to play? | ₹650 for each 45 minutes at the table. You also need a ₹10,000 buy-in, which is the chips you play with. `[[Q8: membership fee]]` |
| Do you take a rake? | No. Nothing is taken from any pot. |
| Is a seat fee always cheaper than a rake? | Not always. A seat fee is fixed, so it depends on how long you play and how big the pots are. You always know the rate before you sit down. |
| Who can join? | Anyone 18 or over who passes our ID check. `[[Q9: minimum age]]` |
| What ID will I need? | Aadhaar and PAN, checked in person at the club. Please don't send them to us any other way. |
| I'm new to poker. Can I come? | `[[Q10]]` |
| Can I bring a guest? | `[[Q11]]` |
| Do you serve alcohol? | No. `[[Q12: what is served]]` |
| Is this legal? | Haryana notified poker and rummy as games of skill on 10 September 2026, with conditions for clubs. Our legal page explains them. |
| Can I play online? | No. We have no online games, app or wallet. Anyone offering online play in our name isn't us. |
| What happens to my details? | We use them only to contact you about membership. Ask us to delete them at any time. |

### Legal page (`/legal`)

> # Where the club stands in law
> Haryana notified poker and rummy as games of skill on 10 September 2026, under the Haryana Prevention of Public Gambling Act, 2025. Clubs must register with the District Magistrate, admit verified members only, keep out anyone under 18, and take no share of the stakes.
>
> We are setting up Meridian Nine to meet those conditions. `[[registration number, once issued]]`
>
> The notification is being challenged in the Punjab and Haryana High Court. We'll update this page if the position changes. Last reviewed: {date}.

### Responsible play (`/responsible-play`)

> # Playing within your limits
> Poker is a game of skill, and you can still lose money at it. Play only with money you can afford to lose.
>
> **Set a limit before you sit down.** `[[the club's own deposit and transaction limits]]`
>
> **Take a break, or stop.** Ask at any time and we'll keep you off the tables for as long as you choose. `[[owner to confirm]]`
>
> **If play is causing harm, talk to someone.** Tele-MANAS, India's mental-health helpline, is free day and night on 14416. `[[check the number before launch]]`

### Cookie choice

> May we use Meta's pixel to see which ads bring people here? It sets cookies on your phone. The site works the same either way.
>
> **[Allow]** **[Don't allow]**

Both buttons get the same size and weight. A "Cookie choices" link in the footer reopens it.

### Footer

> Meridian Nine Mindsports LLP. `[[Q16: LLPIN and registered office]]`
>
> Members only. 18 and over. No online play.
>
> Questions, Legal, Responsible play, Privacy, Terms, Cookie choices

### Locked and paused screens

> **Locked:** Meridian Nine Mindsports. Opening in Gurugram, April–May 2027. {contact.email}

> **Paused:** Meridian Nine Mindsports. Our website is paused for now. If you're on our waitlist, you can ask us to delete your details at any time: {contact.email}

### Privacy notice and terms

Draft both in plain English for the lawyer to edit.

- **Privacy notice:** who we are, what we collect, why, how long we keep it, who processes it for us (host, email provider, Meta only with consent), your rights and how to use them, how to complain, no under-18s, date and version number.
- **Terms:** the site gives information and is not an offer of membership, joining the list guarantees nothing, no online play, plans may change before opening, who runs the site.

---

## 7. Design

### 7.1 The idea

The name already explains the price. On a clock, 45 minutes starts at 12, the meridian, and ends at 9. That is exactly one seat-fee block, and it divides into nine five-minute parts.

So the site has one memorable element: **the 45-minute dial**. Nine segments run clockwise from 12 to 9 and light up like lamps. Everything around it stays quiet.

Use the dial for the seat fee, the "You're on the waitlist" screen, the sharing image and, simplified to a three-quarter ring, the favicon. Nowhere else.

This reading of the name is a proposal from this brief, not something the owner said. Get a yes first ([Q2](#19-open-questions)).

### 7.2 Colour

A lamplit room at night. The dark is a plum rather than black, because black with gold is what casino templates look like, and the closest local club already uses near-black.

```css
:root {
  --plum:   #21182E; /* page */
  --velvet: #2E2340; /* raised areas, inputs */
  --seam:   #54456B; /* dividers only, too faint for borders that matter */
  --bone:   #F2EBE1; /* main text */
  --mist:   #B9AEC6; /* secondary text, input borders */
  --lamp:   #F3BE85; /* buttons, dial, focus ring */
  --baize:  #7FB59B; /* success */
  --ember:  #FF9C86; /* errors */
}
```

| Pair | Contrast | Use |
|---|---:|---|
| Bone on plum | 14.4 : 1 | Text |
| Bone on velvet | 12.4 : 1 | Text in inputs |
| Mist on plum | 8.0 : 1 | Secondary text |
| Mist on velvet | 6.9 : 1 | Hints, input borders |
| Plum on lamp | 10.1 : 1 | Button text |
| Ember on plum | 8.4 : 1 | Errors |
| Baize on plum | 7.3 : 1 | Success |
| Seam on plum | 2.0 : 1 | Decoration only |

Lamp is the only bright colour. Use it for the main button, the dial and focus. If a screen has three lamp-coloured things, remove one.

### 7.3 Type

One family: **Anek Latin** (Ek Type, SIL Open Font License). Its width axis does the work of a second typeface: wide and light for headings, normal width for reading.

| Style | Size | Width | Weight | Line height | Tracking |
|---|---|---:|---:|---:|---:|
| H1 | `clamp(2.5rem, 1.9rem + 2.8vw, 4.75rem)` | 118% | 400 | 1.08 | -0.022em |
| H2 | `clamp(1.9rem, 1.6rem + 1.4vw, 3rem)` | 116% | 400 | 1.12 | -0.018em |
| H3 | 1.25rem | 100% | 600 | 1.3 | 0 |
| Body | 1.0625rem | 100% | 400 | 1.5 | 0 |
| Small | 0.9375rem | 100% | 400 | 1.45 | 0 |

- Set `font-variant-numeric: tabular-nums` on prices in tables.
- Keep lines under 65 characters. Use `text-wrap: balance` on headings.
- In the ready-made web-font packages, the ₹ sign sits in the separate "latin-ext" file, so it loads late or falls back to another font. Make one small file of our own instead. This command gave a 65 KB file that includes ₹ and both axes:

```sh
pyftsubset "AnekLatin[wdth,wght].ttf" \
  --unicodes="U+0020-007E,U+00A0,U+00A9,U+00B7,U+00D7,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+20B9,U+2212" \
  --layout-features="kern,liga,mark,mkmk,ccmp,locl,tnum,lnum" \
  --flavor=woff2 --output-file=public/fonts/anek-m9.woff2
```

The source file is in the `google/fonts` repository under `ofl/aneklatin`. Keep the licence file next to the font.

### 7.4 Layout and shape

- Left aligned. 20 px side margins on phones. Section spacing of 64 px on phones, 112 px on desktop.
- Corners: 4 px on buttons and inputs, none on images. No cards, no drop shadows, no gradients used as decoration.
- Lines appear only inside tables, where they separate rows.
- No small label above every heading. Numbers appear only in "How to join", because that really is a sequence.

### 7.5 Motion

One moment only. When the dial first comes into view, its nine segments light in order over 900 ms, once. The same happens on `/welcome`. With `prefers-reduced-motion`, show it already lit.

No fade-ups on scroll, no parallax, no autoplay, no hover lifts on touch screens.

### 7.6 Avoid

Neon, gold gradients, slot or roulette imagery, piles of chips or cash, playing-card clip art, champagne or bar scenes (the club is alcohol free), people as decoration, countdown timers, "only 9 seats left", flashing banners.

---

## 8. Waitlist form

### Fields

| Field | Label | Type | Required | Rule | Error text |
|---|---|---|---|---|---|
| `full_name` | Full name | text, `autocomplete="name"` | Yes | 2–80 characters | Enter your full name. |
| `phone` | WhatsApp or mobile number | tel, `autocomplete="tel"` | Yes | `toE164()` in the appendix. Accept 10 digits, 0 or +91 in front, or another country code | Enter a 10-digit Indian mobile number, or include the country code. |
| `email` | Email | email, `autocomplete="email"` | Yes | Valid address, up to 120 characters | Enter an email address, like name@example.com. |
| `area` | Sector or area | text with suggestions | Yes | 2–60 characters | Enter your sector or area, like Sector 65. |
| `games` | What would you like to play? (optional) | tick boxes | No | From a fixed list `[[Q6]]` | |
| `age_confirmed` | I am 18 or over. | tick box | Yes | Ticked | You must be 18 or over to join. |
| `contact_consent` | Meridian Nine may use these details to contact me about membership. I have read the privacy notice. | tick box | Yes | Ticked | We need your permission to contact you. |
| `whatsapp_opt_in` | Also send me updates on WhatsApp. (optional) | tick box | No | Unticked by default. Hide while `features.whatsapp` is off | |

Suggestions for `area`: Sectors 53 to 65, Golf Course Road, Sohna Road, DLF Phases 1 to 5, New Gurugram, Delhi, Faridabad, Noida. People can type anything.

Hidden values: `utm_source`, `utm_medium`, `utm_campaign`, the privacy notice version, a trap field that people never see, and the bot-check token.

Ask for nothing else. Every extra field costs entries and adds data to protect.

### Behaviour

- One screen, one column, 48 px high inputs, 16 px text or larger so iPhones don't zoom in.
- Check each field when the person leaves it, and everything on submit. On errors, move focus to the first one and keep what was typed.
- While saving, the button reads "Joining…" and can't be pressed twice.
- The form must work without JavaScript as a normal post, then land on `/welcome`.
- Never reveal that a number or email is already on the list. A repeat entry gets the same success screen.

| Problem | Message |
|---|---|
| Some fields need fixing | Check the details marked below. |
| Connection dropped | We couldn't save your details. Check your connection and press Join the waitlist again. |
| Too many tries | Too many tries from this network. Wait ten minutes, or write to {contact.email}. |
| Form closed | The waitlist is closed right now. |

### `POST /api/waitlist`

Check in this order:

1. The mode allows entries, otherwise 503.
2. The request comes from our own site and is under 10 KB.
3. The trap field is empty. If not, answer as if it worked and save nothing.
4. No more than 20 requests in 10 minutes from one IP address, otherwise 429. Keep this limit loose, because Indian mobile networks put many people behind one address. Do not store the address.
5. Fields are valid, otherwise 422 with one message per field. Then allow 3 entries a day per phone number, otherwise 429.
6. Bot check (Cloudflare Turnstile). If it fails or can't load, save the entry with `needs_review = 1` instead of refusing it. In-app browsers sometimes block such checks, and a real applicant must never be lost to one.
7. Save. If the phone number is already there, save a new row that points to the first one in `duplicate_of`. Never overwrite the older row, or a stranger could change someone's details.

Entries sent without JavaScript carry no bot check, so they are marked for review too.

Answers: 303 to `/welcome` for a normal post; for `fetch`, 201 `{ "ok": true }`, 422 `{ "errors": { "phone": "…" } }`, 429 or 503.

### Messages

- **To the owner:** at most one email an hour, sent by a scheduled job when there is something new. Subject "3 new waitlist entries", body "Open the list: {admin link}" and how many need review. No names, numbers or emails in it. If sending fails, the next run picks it up.
- **To the applicant** (optional, needs a sending domain with SPF, DKIM and DMARC): subject "You're on the Meridian Nine waitlist". Repeat the `/welcome` text and how to be deleted.

---

## 9. Admin

One person runs the club, often from a phone. The admin is one list, not a dashboard.

**Sign-in.** Put `/admin` and `/api/admin/*` behind Cloudflare Access, which emails a one-time code to approved addresses. That way the site stores no passwords. The Worker must also verify the Access token on every admin request (signature, audience, expiry), and the public `workers.dev` address must be switched off, otherwise someone could go around the sign-in.

**List**

- Newest first: name, area, games, status, time joined in IST.
- Search by name, phone or email. Filter by status, area and date.
- Entries that need review sit behind their own filter with a count, not in the main list. Duplicates are grouped under the first entry.
- Tap a row for full details, call and WhatsApp links, status, and a notes box that saves by itself.
- Status: `new`, `contacted`, `approved`, `declined`, `withdrawn`.
- Empty state: "No one has joined yet. Share the link: {site address}" with a copy button.

**Export.** A CSV of the current filter, opening cleanly in Excel and Google Sheets. Columns: Joined (IST), Status, Name, Phone, Email, Area, Games, WhatsApp updates, Source, Campaign, Notes. Use `toCsv()` and `csvPhone()` from the appendix: they keep phone numbers as text and stop cells from running as formulas.

**Delete.** "Delete this person" removes the row and its duplicates after a confirmation, and keeps a line in `admin_events` with no personal details as proof.

**Record.** Log every opening of the list, status change, note, export and deletion with the admin's email and the time.

**Google Sheet.** The CSV covers this at launch. A live link to a Sheet can come later, once the owner decides who may open the Sheet, because a shared Sheet is the easiest place for this list to leak.

KYC papers and numbers do not belong here. They stay in the club's own system.

---

## 10. Videos and images

### Videos

Two slots at launch, controlled by `src/content/videos.yaml`. More entries appear by themselves.

```yaml
- id: seat-fee
  title: How the seat fee works
  file: seat-fee-v1.mp4
  poster: seat-fee-v1.avif
  captions: seat-fee-v1.vtt
  seconds: 52
  show: false        # nothing appears until the files exist
```

| Item | Target |
|---|---|
| Shape | 4:5 upright, 1080 × 1350, with key content inside the middle square |
| Length | 45–60 seconds |
| File | H.264 with AAC sound, 720 px wide version of 10 MB or less |
| Poster | AVIF, 60 KB or less, showing a real frame |
| Captions | `.vtt` file, required |
| Loading | Nothing but the poster until the person taps play |

- Host the files in a Cloudflare R2 bucket on a subdomain such as `media.`. Do not commit video to Git. iPhones request video in pieces (range requests), so test playback on a real iPhone.
- If a slot is empty, hide it. Never show a "coming soon" box.
- The scripts follow the limits in section 3 as well, since they will also run as ads.

### Images

- Use only the club's own photographs, or original illustrations and renders made for it. No stock casino pictures and nothing taken from other clubs' sites.
- Until the room exists, label any picture of it "Concept image".
- Hero: one lamplit table edge in the dark, cropped by the right side of the screen, no people, no brand marks on cards or chips.
- Record where every picture came from in `docs/ASSETS.md`.

---

## 11. Technical plan

### 11.1 Choices

| Part | Choice | Why |
|---|---|---|
| Site | Astro with TypeScript | Sends finished pages with almost no JavaScript, which suits ad traffic on phones |
| Hosting | Cloudflare Workers | One account the LLP owns covers hosting, SSL, database, files and sign-in |
| Database | Cloudflare D1 (SQLite) | One small table, simple to export |
| Bot check | Cloudflare Turnstile | Rarely asks people to do anything |
| Admin sign-in | Cloudflare Access | No passwords to build, store or lose |
| Video files | Cloudflare R2 | Keeps large files out of Git |
| Content | YAML and Markdown in the repository | Every change has a history and can be undone |
| Tests | Vitest and Playwright | |

**Considered instead.** Next.js with Vercel and Supabase makes sense if member accounts are coming, but it has more to maintain and sends more JavaScript. WordPress or Webflow makes visual editing easier, but Claude Code can't look after it fully from a repository. If the owner prefers either, change this section before Phase 0.

Before signing up, check current prices and each provider's rules for gambling-related businesses. Do not assume a free plan covers this.

### 11.2 Setup notes, checked 24 December 2026

- The Astro adapter page was on version 15 for Astro 7.4 and later. It uses a `cloudflare.config.ts` file and the new `cf` command, and no longer supports Cloudflare Pages. Deploy to **Workers**. [S9]
- Cloudflare's own Astro page still showed Wrangler files and commands. [S10] If the two disagree, follow the adapter's page for the installed version.
- Read settings with `import { env } from 'cloudflare:workers'`. The older `Astro.locals.runtime` has been removed.
- Pages are static by default. Only `/api/*` and `/admin` run on request.

### 11.3 Repository

```
.
├── CLAUDE.md
├── astro.config.mjs
├── cloudflare.config.ts
├── docs/
│   ├── BRIEF.md            this file
│   ├── DECISIONS.md        choices that differ from it
│   ├── RUNBOOK.md          how to change things (section 18)
│   └── ASSETS.md           where every image, font and video came from
├── migrations/0001_applications.sql
├── public/fonts/
├── scripts/check-content.mjs
├── src/
│   ├── content/
│   │   ├── site.yaml       mode, facts, prices, switches, approvals
│   │   ├── videos.yaml
│   │   ├── faq.yaml
│   │   └── pages/          legal, privacy, terms, responsible-play
│   ├── components/         Dial, SeatFee, WaitlistForm, VideoSlot, StickyBar, CookieChoice
│   ├── layouts/Base.astro
│   ├── lib/                fees, phone, csv, dial, site-schema, db, access, consent
│   ├── pages/              routes from section 5, api/, admin/
│   └── styles/             tokens.css, base.css
└── tests/                  unit/, e2e/
```

### 11.4 Settings

| Name | Kind | Use |
|---|---|---|
| `DB` | D1 binding | Applicant list |
| `TURNSTILE_SITE_KEY` | Public setting | Bot check in the page |
| `TURNSTILE_SECRET_KEY` | Secret | Bot check on the server |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` | Settings | Verifying admin sign-ins |
| `EMAIL_API_KEY` | Secret | Sending the hourly email |
| `OWNER_NOTIFY_EMAIL` | Setting | Where it goes |

Secrets never enter Git. List their names, without values, in `.dev.vars.example`.

### 11.5 Branches and publishing

- `main` is what the public sees. Work on branches and merge through pull requests.
- Publish `main` from GitHub Actions once the checks pass, with a Cloudflare token limited to this project.
- Every pull request gets a preview address behind the sign-in, using a separate preview database with made-up entries.
- GitHub Actions runs on every pull request: types, lint, unit tests, content check, build, browser tests, accessibility and speed budgets. A failure blocks the merge.
- Keep the previous version ready to restore from the Cloudflare dashboard.

### 11.6 Content check

`scripts/check-content.mjs` runs on the built pages. In `waitlist` and `open` it fails the build when visible text contains an unanswered marker (`[[`) or a phrase from this list. The word "gambling" is allowed only on `/legal`, where it is part of the Act's name.

```
casino | jackpot | lucky | betting | wager | win big | win back | recover your losses |
easy money | guaranteed win | risk-free | earn | profit | play now | licensed |
government approved | 100% legal
```

---

## 12. Speed and in-app browsers

Most visitors tap an ad or a WhatsApp link and land inside that app's own browser, on a mid-range Android phone.

### Budgets, measured on the preview with Lighthouse for mobile

| Measure | Limit |
|---|---:|
| Largest Contentful Paint | 2.0 s |
| Cumulative Layout Shift | 0.05 |
| Total Blocking Time | 150 ms |
| Our own JavaScript, compressed | 30 KB |
| Everything on first load of `/`, compressed | 400 KB |
| Hero image on a phone | 90 KB |
| Lighthouse: performance / accessibility / best practices / SEO | 95 / 100 / 100 / 100 |

- Load the bot check only when the form is close to view.
- Load nothing from Meta before consent, and nothing for a video before the tap.
- Preload only the font and the hero image.

### In-app browsers

Test inside WhatsApp, Instagram and Facebook on one Android phone and one iPhone:

- Use `svh` units for the hero, since the app's own bars change the height.
- Autofill, the number keyboard and the "Next" key work through the whole form.
- The fixed bottom bar never covers a field, an error or the cookie choice.
- WhatsApp, phone, email and map links open the right app.
- Closing and reopening the page still works when saved settings are gone. Wrap every use of `localStorage` in `try`/`catch`.

---

## 13. Accessibility

Target: WCAG 2.2, level AA.

- One H1 per page, headings in order, real `<button>`, `<table>`, `<label>` and `<fieldset>` elements.
- Everything works with a keyboard. Focus shows as a 3 px lamp-coloured ring with a 2 px gap.
- Touch targets of at least 44 × 44 px.
- Errors are linked to their fields with `aria-describedby`, announced, and never shown by colour alone.
- The dial has a text equivalent: "₹650 for 45 minutes". Its segments are hidden from screen readers.
- Videos have captions and normal controls.
- Text can grow to 200% and the page can shrink to 320 px without sideways scrolling.

---

## 14. Analytics, search and sharing

### Meta Pixel

Off by default. It loads only in `waitlist` or `open` mode, with `features.metaPixel` on, after the person presses Allow.

| Event | When | Data sent |
|---|---|---|
| `PageView` | A page opens after consent | None added |
| `Lead` | The server confirms a new entry | An event ID only |
| `Contact` | Tap on WhatsApp, phone or email | Which one |

Never send names, numbers, emails, areas or game choices. Leave automatic advanced matching off. Verify the domain in Meta Business Suite under the LLP's account.

For visitor counts that need no cookies, use Cloudflare Web Analytics.

### Search

| Item | Text |
|---|---|
| Title | Meridian Nine: private poker and mind-sports club, Gurugram |
| Description | A members-only, alcohol-free club for poker and mind sports on Golf Course Extension Road, Gurugram. Opening April–May 2027. Join the waitlist. |

- Canonical links, `sitemap.xml`, `robots.txt`, `lang="en-IN"`.
- Structured data: `Organization` in `waitlist` mode, without an address. Add the address and hours only in `open` mode, and use the same business details in Google Business Profile.
- `/welcome`, `/admin`, previews, `locked` and `paused` are `noindex`.

### Sharing image

Links will travel mainly on WhatsApp, so this picture is the real first impression. 1200 × 630 px, under 300 KB, plum background, the lit dial, the name, "Opening April–May 2027". No prices, cards or chips. Send the link to yourself on WhatsApp to check it.

---

## 15. Security and privacy

- **Headers:** HTTPS only with HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'`, and a Permissions-Policy that switches off camera, microphone, location and payment.
- **Content Security Policy:** allow only our own files, Turnstile, our media subdomain, and Meta's two hosts when the pixel is on. Start in report-only mode, fix what shows up, then enforce it.
- **Database:** prepared statements only. Validate again on the server whatever the browser has checked.
- **Logs:** no request bodies, names, numbers or emails. Log an entry's ID and the outcome.
- **Restore test:** check how long D1 keeps restore points on the plan in use, and restore once into a test database before launch. Export before every migration.
- **Dependencies:** a lockfile, automatic update pull requests, and a failed build on serious known problems.

### How long data is kept (defaults for the lawyer to confirm, [Q19](#19-open-questions))

| Data | Deleted |
|---|---|
| Entries that need review | After 30 days |
| Declined or withdrawn | After 90 days |
| Everyone else who did not become a member | 12 months after last contact |
| Admin record | After 24 months |

A daily scheduled job does the deleting and logs only how many rows went.

---

## 16. Phases, gates and prompts

### Gates

Work stops at a gate until a person has done their part.

| Gate | Before | Who | What |
|---|---|---|---|
| **A** | Phase 2 | Owner | Approves the look, the dial idea and the draft copy. Domain and accounts exist in the LLP's name |
| **B** | Switching to `waitlist` | Lawyer, CA, owner | Approvals recorded. Outcome of the 14 January 2027 hearing checked. Contact email live |
| **C** | Switching to `open` | Owner, lawyer | Registration number, address, map and hours filled in. Privacy duties checked against the 13 May 2027 start |

The tight part of the schedule is people, not code: legal approval, accounts and videos all have to be ready for early February 2027.

### Phase 0: Set up

Repository, `CLAUDE.md`, Astro on Workers, preview addresses behind the sign-in, checks on pull requests, `site.yaml` with its schema, the `locked` screen.

**Done when:** the `locked` screen is on the preview address, and a pull request with a broken `site.yaml` is refused.

```text
Read docs/BRIEF.md in full. Check the two setup pages in section 11.2 for current commands.
Then do Phase 0 only. Start with the parts that need no accounts, and list exactly what you
need me to create in Cloudflare and GitHub. Finish by showing the file tree, the check results and
the preview address, then stop.
```

### Phase 1: Look and pages

Tokens, type, the dial, home page, FAQ, legal, responsible play, privacy and terms drafts, all from content files. No form yet.

**Done when:** the full site is on the preview at 360, 390, 768 and 1280 px, speed budgets pass, and every unanswered marker is listed for the owner.

```text
Do Phase 1 of docs/BRIEF.md. Start with the hero and the seat-fee section only, and show me
phone screenshots before building the rest. Use the copy in section 6 as written and the
design in section 7. List every [[marker]] that is still open. Stop at gate A.
```

### Phase 2: Waitlist and admin

Form, API, database, bot check, hourly email, admin list, export, deletion.

**Done when:** tests T1 to T14 pass, and the owner has added, found, exported and deleted a test entry from a phone.

```text
Do Phase 2 of docs/BRIEF.md: sections 8, 9 and the tested code in section 22. Write the tests
first. Use made-up people only. Show me the form and the admin list on a phone-sized screen,
and the exported CSV, then stop.
```

### Phase 3: Launch readiness

Cookie choice, pixel, search and sharing details, security headers, scheduled deletion, restore test, real-phone checks, runbook.

**Done when:** every test in section 17 passes and gate B is complete. The owner then changes `mode` to `waitlist`.

```text
Do Phase 3 of docs/BRIEF.md: sections 12 to 15 and the runbook in section 18. Run every test
in section 17 and give me a table of results with evidence. List what still blocks gate B.
Do not change the mode and do not fill in any approval.
```

### Phase 4: Videos and M9

Turn on video slots as the files arrive. Build the M9 section only if `approvals.m9` is filled in.

```text
Do Phase 4 of docs/BRIEF.md. The video files are in the media bucket: [names]. Add them, test
playback inside WhatsApp on Android and iPhone, and check the page is still within budget.
Skip M9 unless approvals.m9 is filled in.
```

### Phase 5: Opening

Address, map, hours, registration number, "Apply for membership", structured data with the address.

```text
Do Phase 5 of docs/BRIEF.md. Fill in the venue details I give you, prepare the switch to
"open" in a pull request, and re-check section 3.5 against the rules in force from
13 May 2027. Do not merge it. I will.
```

---

## 17. Acceptance tests

| ID | Test |
|---|---|
| T1 | A correct form saves one row and lands on `/welcome`, with and without JavaScript |
| T2 | Each required field left empty shows its own error, focus moves to the first, and typed text stays |
| T3 | `98765 43210`, `+91-98765-43210` and `09876543210` are all saved as `+919876543210`. `12345` is refused |
| T4 | Without the age box or the contact box ticked, nothing is saved, even by calling the API directly |
| T5 | The same phone number twice gives the same success screen and a linked duplicate row |
| T6 | With the bot check blocked, the entry is saved and marked for review |
| T7 | With the trap field filled in, nothing is saved |
| T8 | The 21st request in 10 minutes from one address is refused with the right message |
| T9 | If the hourly email fails, entries are unaffected and the next run sends it |
| T10 | `/admin` and `/api/admin/*` refuse requests without a valid sign-in token, on every address the site answers to |
| T11 | Search, filters, status and notes work at 360 px wide |
| T12 | The CSV opens in Excel and Google Sheets with ₹, accents and phone numbers intact, and a name such as `=1+1` stays text |
| T13 | Deleting a person removes their duplicates and leaves a log line without personal details |
| T14 | No name, number or email address appears in logs or in the hourly email |
| T15 | Seat-fee and rake tables match the functions in the appendix, and change when `site.yaml` changes |
| T16 | `waitlist` won't build without approvals. `open` won't build without a registration number, address, map and hours |
| T17 | `locked` and `paused` always build, and mention no poker, fees or form. The "Pause the site" workflow works from a phone |
| T18 | The street address appears nowhere in the pages, page source or structured data before `open` |
| T19 | Before consent, the browser makes no request to any Meta address. After "Don't allow", still none |
| T20 | `Lead` fires once per confirmed entry and carries no personal details |
| T21 | Speed budgets in section 12 pass on `/` |
| T22 | An automated accessibility check finds nothing on any page. A keyboard-only run through the form succeeds |
| T23 | The content check finds no open markers and no banned phrases in a public mode |
| T24 | The form works inside WhatsApp and Instagram on a real Android phone and a real iPhone |
| T25 | Videos play with sound and captions on a real iPhone, and load nothing before the tap |
| T26 | A deleted test database is restored from a restore point |

---

## 18. Handover and runbook

### Accounts, all in the LLP's name

| Account | Holds | Check |
|---|---|---|
| Domain registrar | The domain | The LLP is the registrant, auto-renew is on |
| Cloudflare | Site, database, files, admin sign-in | The owner is super administrator |
| GitHub | Code and content | The LLP owns the organisation |
| Meta Business Suite | Pixel, ads, WhatsApp | The domain is verified under the LLP |
| Email provider | Notifications | The sending domain is verified |

Use an email address on the LLP's own domain for all of them, turn on two-step sign-in, and store the recovery codes offline. Builders get their own access, which the owner can remove.

### What `docs/RUNBOOK.md` must explain, each in a few steps with a picture

1. Change the mode, including the emergency switch to `paused` from a phone.
2. Add or replace a video.
3. Add the final address, map link and hours.
4. Change a price or an answer in the FAQ.
5. Export the list.
6. Find, correct or delete one person's details.
7. Give someone access to the admin, and take it away.
8. Undo the last change.
9. Who to contact when something breaks, and what to send them.

---

## 19. Open questions

Write answers in the last column. Until then, use the default.

| # | Question | Default until answered | Answer |
|---|---|---|---|
| Q1 | Which domain name? | None. Work on the preview address | |
| Q2 | Is the "12 to 9 on the clock" idea right for the brand? Is there a logo already? | Use the idea in drafts, set the name in type | |
| Q3 | How many seats per table? | Don't state a number | |
| Q4 | How is a part-used 45-minute block charged, and when does the clock start? | Every started block is charged in full | |
| Q5 | Do prices include GST? | Say nothing on the preview. Must be settled before `waitlist` | |
| Q6 | Which other games and mind sports will be offered? | Only no-limit hold'em. Hide the games question in the form | |
| Q7 | Is ₹10,000 the minimum, the maximum or the only buy-in? | "₹10,000 buy-in" | |
| Q8 | Is there a membership or joining fee? | Leave it out | |
| Q9 | Is the minimum age 18, or higher? | 18 | |
| Q10 | Are beginners welcome? | Leave the question out | |
| Q11 | May members bring guests? | Leave the question out | |
| Q12 | What food and drink is served? | Say only that no alcohol is served | |
| Q13 | What are the two videos about, and who makes them? | "How the seat fee works" and "Your first visit" | |
| Q14 | What are the full rules of the M9 promotion (section 3.4)? | Off | |
| Q15 | Contact email and phone? Who will provide the WhatsApp Business Platform number? | Email only, WhatsApp off | |
| Q16 | LLPIN and registered office? The lawyer should confirm what an LLP must show on its site | Leave them out of the preview | |
| Q17 | Which email service sends notifications? | Choose in Phase 2, after checking its rules on gambling-related businesses | |
| Q18 | May ads reach people in Delhi and other states, where the rules differ? One guide advises against marketing outside Haryana [S4] | Anyone may join the list. Ads target Haryana only | |
| Q19 | Are the retention periods in section 15 right? | Use them | |
| Q20 | Who needs access to the admin besides the owner? | Owner only | |

---

## 20. RFQ checklist

| Asked for | Where |
|---|---|
| Dark, modern, private-club look, phones first | 5, 7, 12 |
| Hero and overview | 6 |
| Format and fees, compared with rake | 6, 22 |
| M9 promotion breakdown | 3.4 (off until approved) |
| Two video slots with room for more | 10 |
| Waitlist form with name, phone, email, area, game preferences | 8 |
| Admin database and CSV or Google Sheet | 9 |
| FAQ, terms, privacy, WhatsApp or concierge link | 3.3, 6 |
| Domain and hosting in the LLP's accounts | 18 |
| SSL, basic SEO, Meta Pixel, fast on phones | 12, 14, 15 |
| Locked or teaser mode until opening | 4 |
| Easy updates for videos and address | 10, 18 |
| No e-commerce, payments or real-money play | 2, 3 |
| Cost, timeline, support terms, examples | Not in this file |

---

## 21. Sources

Read on 24 December 2026. Check S3 to S7 again before gate B.

| | Source |
|---|---|
| S1 | [Haryana Prevention of Public Gambling Act, 2025 (Act 11 of 2025)](https://prsindia.org/files/bills_acts/acts_states/haryana/2025/Act11of2025HRE.pdf) |
| S2 | [Haryana Gazette, notification No. 16/2/2022-3HC, 10 September 2026](https://knowledge.legalitysimplified.com/kapi/attachment/circularamendment/33260.pdf) |
| S3 | [Truzie International, "Rummy and poker are now lawful in Haryana, within limits", 11 December 2026](https://truzie.co.in/haryana-rummy-poker-games-of-skill/) |
| S4 | [PokerHub India, "Is Poker Legal in Haryana?", updated 10 December 2026](https://www.pokerhubindia.com/news/is-poker-legal-in-haryana) |
| S5 | [The Tribune, report on the High Court challenge, 7 December 2026](https://www.tribuneindia.com/news/news-legal/haryana-notification-declaring-poker-rummy-games-of-skill-challenged-in-high-court/) |
| S6 | [Meta, Online Gambling and Games ad policy](https://transparency.meta.com/policies/ad-standards/restricted-goods-services/gambling-games/) |
| S7 | [WhatsApp Business Messaging Policy, updated 1 January 2026](https://whatsappbusiness.com/policy/) |
| S8 | [SaralPrivacy, notice requirements under the DPDP Rules, 2025](https://saralprivacy.com/learn/notice) |
| S9 | [Astro, Cloudflare adapter guide](https://docs.astro.build/en/guides/integrations-guide/cloudflare/) |
| S10 | [Cloudflare, Astro on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/) |

---

## 22. Appendix: tested code

These samples ran without errors on 24 December 2026 with Node 22, TypeScript, Zod 4 and SQLite. In the project, import Zod from `astro/zod`.

### `src/content/site.yaml`

```yaml
mode: locked                # locked | waitlist | open | paused
name: Meridian Nine Mindsports
legalName: Meridian Nine Mindsports LLP
openingText: April–May 2027

venue:
  tables: 6
  sizeText: about 3,000 sq. ft.
  areaText: Golf Course Extension Road, Gurugram
  address: null             # needed for "open"
  mapUrl: null              # needed for "open"
  hours: null               # needed for "open"

contact:
  email: null               # needed for "waitlist"
  phone: null
  whatsapp: null            # digits only, with 91 in front

game:
  name: No-limit hold’em
  blinds: ₹100/₹200
  buyIn: 10000

seatFee:
  amount: 650
  minutes: 45
  taxText: null             # e.g. "GST included", once the CA confirms

features:
  m9: false                 # needs approvals.m9
  rakeExample: true         # needs approvals.rakeExample once public
  videos: true
  whatsapp: false
  metaPixel: false

approvals:                  # e.g. { by: "Name, firm", on: 2027-01-20 }
  legalCopy: null
  privacyNotice: null
  rakeExample: null
  m9: null

legal:
  llpin: null
  registeredOffice: null
  dmRegistration: null      # needed for "open"

analytics:
  metaPixelId: null
```

### `src/lib/site-schema.ts`

```ts
import { z } from 'zod';

const approval = z.object({ by: z.string().min(2), on: z.coerce.date() }).nullable();

export const siteSchema = z
  .object({
    mode: z.enum(['locked', 'waitlist', 'open', 'paused']),
    name: z.string(),
    legalName: z.string(),
    openingText: z.string(),
    venue: z.object({
      tables: z.number().int(),
      sizeText: z.string(),
      areaText: z.string(),
      address: z.string().nullable(),
      mapUrl: z.url().nullable(),
      hours: z.string().nullable(),
    }),
    contact: z.object({
      email: z.email().nullable(),
      phone: z.string().nullable(),
      whatsapp: z.string().regex(/^\d{11,15}$/).nullable(),
    }),
    game: z.object({ name: z.string(), blinds: z.string(), buyIn: z.number() }),
    seatFee: z.object({ amount: z.number(), minutes: z.number(), taxText: z.string().nullable() }),
    features: z.object({
      m9: z.boolean(),
      rakeExample: z.boolean(),
      videos: z.boolean(),
      whatsapp: z.boolean(),
      metaPixel: z.boolean(),
    }),
    approvals: z.object({ legalCopy: approval, privacyNotice: approval, rakeExample: approval, m9: approval }),
    legal: z.object({
      llpin: z.string().nullable(),
      registeredOffice: z.string().nullable(),
      dmRegistration: z.string().nullable(),
    }),
    analytics: z.object({ metaPixelId: z.string().regex(/^\d{10,20}$/).nullable() }),
  })
  .superRefine((s, ctx) => {
    const need = (ok: unknown, path: string[], message: string) => {
      if (!ok) ctx.addIssue({ code: 'custom', path, message });
    };
    // "locked" and "paused" must always build, so nothing below may block them.
    if (s.mode === 'locked' || s.mode === 'paused') return;

    need(s.approvals.legalCopy, ['approvals', 'legalCopy'], 'The lawyer has not approved the public copy.');
    need(s.approvals.privacyNotice, ['approvals', 'privacyNotice'], 'The privacy notice is not approved.');
    need(s.contact.email, ['contact', 'email'], 'People need an address for questions and deletion requests.');
    need(s.seatFee.taxText, ['seatFee', 'taxText'], 'The price does not say how GST is treated.');
    if (s.features.rakeExample) need(s.approvals.rakeExample, ['approvals', 'rakeExample'], 'The rake example is not approved.');
    if (s.features.m9) need(s.approvals.m9, ['approvals', 'm9'], 'The M9 promotion is not approved.');
    if (s.features.whatsapp) need(s.contact.whatsapp, ['contact', 'whatsapp'], 'No WhatsApp number.');
    if (s.features.metaPixel) need(s.analytics.metaPixelId, ['analytics', 'metaPixelId'], 'No Meta Pixel ID.');

    if (s.mode === 'open') {
      need(s.legal.dmRegistration, ['legal', 'dmRegistration'], 'No District Magistrate registration number.');
      need(s.venue.address && s.venue.mapUrl && s.venue.hours, ['venue'], 'Address, map link and hours are required.');
    }
  });
```

### `src/lib/fees.ts`

In the project, pass the amounts in from `site.yaml` rather than keeping them here.

```ts
export const SEAT = { amount: 650, minutes: 45 };
export const RAKE_EXAMPLE = { rate: 0.05, cap: 5000 };
// Assumes every block that has started is charged in full (open question 4).
export const seatFee = (minutes: number) => Math.ceil(minutes / SEAT.minutes) * SEAT.amount;
export const rakeOn = (pot: number) => Math.min(pot * RAKE_EXAMPLE.rate, RAKE_EXAMPLE.cap);
export const inr = (n: number) => '₹' + new Intl.NumberFormat('en-IN').format(n);
```

Checks: `seatFee(45)` 650, `seatFee(46)` 1300, `seatFee(180)` 2600, `seatFee(270)` 3900, `rakeOn(50000)` 2500, `rakeOn(250000)` 5000, `inr(250000)` "₹2,50,000".

### `src/lib/phone.ts`

```ts
/** Returns +<country><number>, or null if the number can't be right. */
export function toE164(input: string): string | null {
  const s = input.replace(/[\s().-]/g, '');
  if (/^[6-9]\d{9}$/.test(s)) return '+91' + s;
  if (/^0[6-9]\d{9}$/.test(s)) return '+91' + s.slice(1);
  if (/^(\+|00)?91[6-9]\d{9}$/.test(s)) return '+91' + s.slice(-10);
  if (/^(\+|00)(?!91)[1-9]\d{7,14}$/.test(s)) return '+' + s.replace(/^(\+|00)/, '');
  return null;
}
/** For the CSV: no leading "+", so spreadsheets keep it as text. */
export const csvPhone = (e164: string) =>
  e164.startsWith('+91') ? `91 ${e164.slice(3, 8)} ${e164.slice(8)}` : e164.slice(1).replace(/^(\d{1,3})/, '$1 ');
```

### `src/lib/csv.ts`

```ts
const cell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // a cell must never run as a formula
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export const toCsv = (rows: unknown[][]) =>
  '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
```

### `src/lib/dial.ts`

```ts
/** Nine 5-minute segments, clockwise from 12 o'clock to 9 o'clock. */
export function dialSegments({ cx = 150, cy = 150, r = 118, gap = 3.2 } = {}) {
  const at = (deg: number) => {
    const t = ((deg - 90) * Math.PI) / 180;
    return `${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}`;
  };
  return Array.from({ length: 9 }, (_, i) =>
    `M${at(i * 30 + gap / 2)}A${r} ${r} 0 0 1 ${at((i + 1) * 30 - gap / 2)}`);
}
```

Draw it in a `0 0 300 300` view box with a 24-unit stroke in `--lamp`. Raise the opacity from 0.42 on the first segment to 1 on the ninth. Finish the circle from 9 back to 12 with a thin dotted `--seam` line, put small "12" and "9" marks outside the ring, and set "₹650" and "for 45 minutes" in the middle.

### `migrations/0001_applications.sql`

```sql
CREATE TABLE applications (
  id                 TEXT PRIMARY KEY,
  created_at         TEXT NOT NULL,                 -- UTC, ISO 8601
  updated_at         TEXT NOT NULL,
  status             TEXT NOT NULL DEFAULT 'new'
                     CHECK (status IN ('new','contacted','approved','declined','withdrawn')),
  full_name          TEXT NOT NULL,
  phone_e164         TEXT NOT NULL,
  email              TEXT NOT NULL,
  area               TEXT NOT NULL,
  games              TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(games)),
  age_confirmed      INTEGER NOT NULL CHECK (age_confirmed = 1),
  contact_consent_at TEXT NOT NULL,
  whatsapp_opt_in    INTEGER NOT NULL DEFAULT 0 CHECK (whatsapp_opt_in IN (0, 1)),
  notice_version     TEXT NOT NULL,                 -- which privacy notice they saw
  source             TEXT,
  medium             TEXT,
  campaign           TEXT,
  needs_review       INTEGER NOT NULL DEFAULT 0 CHECK (needs_review IN (0, 1)),
  duplicate_of       TEXT REFERENCES applications(id) ON DELETE SET NULL,
  notes              TEXT NOT NULL DEFAULT ''
);
CREATE INDEX applications_created ON applications (created_at DESC);
CREATE INDEX applications_status  ON applications (status, created_at DESC);
CREATE INDEX applications_phone   ON applications (phone_e164);

-- Who did what in the admin list. Never store names, numbers or notes here.
CREATE TABLE admin_events (
  id             INTEGER PRIMARY KEY,
  at             TEXT NOT NULL,
  actor          TEXT NOT NULL,                     -- the admin's sign-in email
  action         TEXT NOT NULL
                 CHECK (action IN ('view','status','note','export','erase')),
  application_id TEXT,                              -- kept after erasure as proof
  detail         TEXT                               -- e.g. "new > contacted", "142 rows"
);
CREATE INDEX admin_events_at ON admin_events (at DESC);
```
