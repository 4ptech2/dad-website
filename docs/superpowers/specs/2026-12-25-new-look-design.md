# The new look: design

25 December 2026. The owner approved it on 26 December 2026, and it was built that day. [DECISIONS.md](../../DECISIONS.md#the-new-look-26-december-2026) says what turned out differently.

The owner looked at the finished site and did not approve it, for two reasons: the club has no logo, and the site does not look like the sites he likes. This document says what changes, so that someone can plan and build it without asking him again.

What was drawn for it:

| | |
|---|---|
| [`sketch/index.html`](2026-12-25-new-look/sketch/index.html) | The new home page as the owner sees it. Open it in a browser and select **Open the whole page** |
| [`docs/logo`](../../logo) | The logo and the icons |
| [`docs/pictures`](../../pictures/DRAWING.md) | The scripts that draw the pictures, and how to run them |

The sketch shows the layout, the sizes and the words. Where it differs from this document, this document counts.

## Why

The club should feel like a private members' lounge before anyone has visited it. The owner named five sites that do this ([brief, section 2](../../BRIEF.md#reference-sites)). From them he wants the calm, dark look of a small luxury hotel, pictures of a room with people in it, and a price that a person on a phone understands in ten seconds.

## What the owner decided

| Question | His answer |
|---|---|
| Logo | **The spade.** Nine lines run from its tip to its stem, like the meridians on a globe. The other two were nine upright lines that make an M, and an M inside a watch |
| Look | **Brass and green.** The other two were black and gold, and midnight and silver |
| People | Outlines of people on the site, as on the sites he likes |
| Videos | Places for two promotional videos, before the videos exist |
| Form | Lower down, after the price and the club |
| Founding members | Nothing special for them yet, so the button stays "Join the waitlist" and the site does not mention them |
| Pictures | Concept pictures, until there are photos of the real room |
| M9 promotion | Hidden |

## Goals

1. The first screen looks like a private lounge and carries the club's own logo.
2. Someone on a phone understands the seat fee within ten seconds of reaching it.
3. The site shows people, a full table and two video places, and invents no member.
4. Everything that works today still works: the form, the list, the admin, pausing, privacy, speed and accessibility.

**Not part of this:** opening the site (the mode stays `locked`), making the videos, real photos, founding members, the M9 promotion, other languages.

**It has failed if** someone takes it for an online casino or for one of the five other clubs, if someone takes a drawn figure for a real member, if any of it breaks section 3 of the brief, or if it is slower or harder to use than today's site.

## Limits

- [Section 3 of the brief](../../BRIEF.md#3-legal-limits) does not change, and comes before everything here. The same goes for the rules in `CLAUDE.md`.
- No approval in `site.yaml` is filled in, and no fact is added. Facts and prices come from `site.yaml`, and words from the files in `src/content`. That includes the line about the law, which must never be written into the code.
- The speed budgets in [section 12](../../BRIEF.md#12-speed-and-in-app-browsers) and the accessibility rules in [section 13](../../BRIEF.md#13-accessibility) stay.
- Nothing is copied from the five sites: no words, no pictures, no code.
- The offline copy has to look right in Chrome 109 and Firefox 115. The sketch uses two things that the real site can't: `color-mix()`, which Chrome 109 does not know, and `:has()`, which Firefox 115 does not know.
- No new package or outside script reaches the browser.

## Ways considered

| | For | Against |
|---|---|---|
| **1. A new look on the site that exists.** The home page, colours, fonts and pictures are replaced. The code behind them stays | Everything that has been tested stays: the form, the list, pausing, the checks | Many tests and guides describe the old look and have to follow |
| **2. Only new colours and the logo** | Done quickly | No people, no menu and no picture of a full room, and those are what he missed |
| **3. Start again from a ready-made template** | Something to look at on the first day | Templates for poker clubs tend to look like casinos. The form, the list and the safety checks would have to be built again |

I recommend the first one, and this document describes it. The page on which the owner chose the logo and the look already said that the home page would be rebuilt, that the other pages would get the same look, and that what works would stay. He changed nothing about that. He has not seen the other two as options, so his approval of this document settles this choice too.

## The home page, from top to bottom

Below 1000 px it is one column, with 20 px at the sides and 52 px above and below each part. From 700 to 999 px the sides grow to 7% of the width, and the form and the videos are at most 560 px wide. From 1000 px it has two columns, 88 px above and below each part, at least 48 px at the sides, and content at most 1240 px wide.

1. **Header.** The spade and "Meridian Nine" on the left. On the right are the menu and the main button. The header stays at the top of the screen on every page.
   - The menu has five entries: Seat fee, The club, Membership, Questions and Contact. The first four lead to those parts of the home page, from the other pages too ("Membership" is "How to join"). Contact leads to the footer.
   - On a phone the button says "Join" ("Apply" once the club is open), and the menu opens from a button with three lines. It opens without JavaScript, closes after a choice, and works with a keyboard.
   - Nothing that a link or the keyboard leads to may end up underneath the header.
   - Drafts keep their "Draft for review" line above it.
2. **First screen.** The picture `hero-tall` below 1000 px and `hero-wide` from there, then today's heading, text, button and "Members only. 18 and over." The whole button is on the screen without scrolling, on phones from 320 × 568 up.
3. **Four numbers.** 6 tables, ₹650 for 45 minutes, ₹0 from any pot, 18+ members only.
4. **Seat fee**, on green.
   - Today's heading, then the price very large: "₹650 for 45 minutes in your seat".
   - Four rows, each with a time, one solid block for every 45 minutes, and the price. They come from `sessionRows` in `src/lib/fees.ts`. For a screen reader this stays a table, and the blocks are decoration.
   - Today's sentences about winning, losing and rake. The lines about tax and part-used blocks join them once those questions are answered.
   - **The place for the first video**, "How the seat fee works". It stands on the right on a computer, and after the rows on a phone.
   - "What comes out of a ₹50,000 pot": ₹0 here, and ₹2,500 in a room that takes 5%, capped at ₹5,000. It shows one pot instead of today's three. The public sees it only with `approvals.rakeExample`, as today. As long as it shows, "Is a seat fee always cheaper than a rake?" stays among the questions.
5. **The club.** The picture `club` with a dealer and six players, then today's heading, text and facts. Once the club is open, the address, the map and the hours show here, as today.
6. **Joining.** The form and "How to join". On a phone the form comes first. On a computer the steps are on the left and the form on the right.
   - The form itself does not change: the same boxes with their names above them, ticks, messages, bot check and rules.
7. **Your first visit**, on green.
   - **The place for the second video**, "Your first visit". It stands on the left on a computer, and above the rows on a phone.
   - Three rows, with words that the questions already use: "What to bring" (Aadhaar and PAN, in person only), "What you pay" (the seat fee and the buy-in), and "What you won't find" (alcohol, a rake or online play).
8. **Questions.** Five, closed until someone taps them, and a link to all of them: Where is the club? Is a seat fee always cheaper than a rake? Who can join? Can I play online? What happens to my details? On `/faq` the answers stay open.
9. **The law**, in one calm line with a link to the legal page. It has the same words as the answer to "Is this legal?", kept in one place.
10. **The brass sign**, with "Opening April–May 2027" and the main button. Once the club is open, the area takes the place of the date.
11. **Footer.** The spade, the club's name and area, the rules, and links to every page. "Ask a question" moves here from the header, and still opens WhatsApp when that is on, or an email. The company details, the email address, the phone number and the cookie choices stay.

The header's button replaces the bar at the bottom of a phone screen. WhatsApp, once it is on, goes into the menu and the footer, with the email address beside it.

If the M9 promotion is ever approved, its place is after "Joining".

## The two videos

Both are upright, 4 wide to 5 high, and 45 to 60 seconds long, with captions. Nothing plays by itself. Each has its own switch, `show:` in `videos.yaml`, with three settings instead of today's two:

| `show:` | What people see | What loads |
|---|---|---|
| `nothing` | No place, and no gap where it was | Nothing |
| `place` | A drawn picture, "Concept image", the play mark, the video's name and "Video coming soon" | The picture, once it is near |
| `video` | The video's own still picture, the play mark, its name and its length. A tap plays it where it is, as today | The still, then the video after a tap |

- Both start as `place`.
- A `place` cannot be pressed, and the keyboard passes it by, because nothing would happen. A screen reader reads its name, "Video coming soon" and what the picture shows.
- A `place` needs only its picture. A `video` needs everything that today's checks ask for.
- `features.videos: false` in `site.yaml` still takes them all off at once.
- A third video, if there ever is one, shows before the questions under "Watch how it works", as today.
- **An empty place on a public site.** The owner wants to see the places now. On the day the site opens to the public, an empty one would make a new club look unfinished, so I advise him to hide it. He decides that day. The list "Before the waitlist opens" in [SETUP.md](../../SETUP.md) gets a line that asks him, and `npm run check` names every empty place that the public would see, without failing.
- **Both parts are complete without their video.** On a computer, the seat fee then has its heading and price on the left and the rows on the right, and "Your first visit" has its heading on the left and the rows on the right. I tried both on the sketch at 390, 820 and 1280 px.

## People and pictures

There are five pictures with people, and the sign. All are modelled for the club, and each says "Concept image".

| Picture | Shows |
|---|---|
| `hero-tall`, `hero-wide` | A dealer and two players at a green table, under a lamp of nine tubes |
| `club` | A dealer and six players around the table |
| `video-fee` | The dealer, and a clock that marks 45 minutes |
| `video-visit` | A host who greets a guest with folded hands. The spade is on the wall |
| `sign` | The logo as a lit brass sign |

- The people are shapes in the club's green with a brass outline. They have no faces, so nobody can take them for members.
- Every figure is clearly an adult. Cards lie face down, there are few chips, and there is no glass, no bottle and no brand.
- No text may say how many people sit at a table. That is still [question 3](../../BRIEF.md#19-open-questions).
- They are drawn again at the size the site needs: `hero-tall` 1170 × 1726, `hero-wide` 1800 × 1159, `club` 1800 × 1350, the two video pictures 1080 × 1350, `sign` 1200 × 1200.
- If a block of time is ever not 45 minutes, `video-fee` has to be drawn again.
- Today's four pictures and their scripts go. The new files keep `hero-` in their names, because the speed check counts the first picture by it.
- Photos can replace the outlines later, but only of people who agreed in writing. Then "Concept image" goes too.

## Colours, letters and shapes

| Name | Colour | Used for | On the page | On green | On a panel |
|---|---|---|---:|---:|---:|
| Page | `#14110e` | Background | | | |
| Green | `#0e241a` | Background of "Seat fee" and "Your first visit" | | | |
| Panel | `#1f1a15` | Form | | | |
| Text | `#f4ecdd` | Text | 16.0 | 13.9 | 14.7 |
| Soft | `#c0b49f` | Second text, edges of boxes | 9.2 | 8.0 | 8.4 |
| Brass | `#d6af72` | Buttons, logo, large numbers, focus ring | 9.2 | 8.0 | 8.4 |
| Line | `#4a3e2e` | Lines that only decorate | 1.8 | 1.6 | |
| On brass | `#17110a` | Words on a button | 9.1 on brass | | |
| Good | `#7fb59b` | Success | 8.0 | 7.0 | 7.4 |
| Wrong | `#ff9c86` | Errors | 9.3 | 8.0 | 8.5 |

The numbers are contrast. Text needs at least 4.5.

| | Phone | 700 to 999 px | From 1000 px |
|---|---|---|---|
| Main heading | 39 px | 54 px | 50 to 66 px |
| Headings | 32 px | 42 px | 46 px |
| The price | 76 px | 76 px | 112 px |
| The four numbers | 40 px | 40 px | 52 px |
| Text | 17 px | 17 px | 17 px |
| "Concept image", the smallest text | 13 px | 13 px | 13 px |

- **Headings and large numbers** are in M9 Display, weight 400, line height 1.12. It is the open font Marcellus with one addition: Marcellus has no ₹ sign, so I drew one to match. The licence keeps the name Marcellus for the original.
- **Everything else** is in Anek Latin, as today, without the wide letters that only the old headings used. The two files are 9 KB and 24 KB. Today's one is 65 KB. New file names keep phones from using an old copy.
- Each font needs its licence next to it, on the site and in the offline copy.
- **Shapes:** corners of 3 px on buttons and 5 px on boxes. A double brass line on top of each green part. No shadows. Shading only where words stand on a picture.
- **Movement:** none, except that the page glides when a link leads to a part of it, for people whose phone allows movement. The dial and its animation go.

## The logo

| Where | What |
|---|---|
| Header, footer | `spade.svg` in brass, and the name in the heading font |
| Phone's home screen | `icon-phone.svg`, 180 × 180 |
| Browser tab | `icon-tab.svg`: the same spade filled in, because nine lines are too fine at that size. Use it wherever the spade is smaller than 32 px or 8 mm |
| Shared links | The spade, the name and "Opening April–May 2027" on green, 1200 × 630, under 300 KB. All of it is inside the middle square, because some apps cut off the sides. No prices, other cards or chips |
| `/welcome` | The brass sign, where the dial was |
| Print | `logo-tall.svg` and `logo-wide.svg`. The owner gets them as SVG and as large PNG files in brass, dark green, black and white, and a line in the runbook that says which one to use where. Brass is too pale for white paper |
| Locked and paused screens | **No spade**, and no icon, as today. They must not hint at cards |

Before anything is printed, the lawyer should check that nobody has registered a similar logo. The runbook says so beside the files.

## The other pages

The questions, legal, responsible play, privacy, terms, welcome and "page not found" pages get the header, footer, colours and fonts. Their words and layout stay. The admin gets the colours and fonts and nothing else. The locked and paused screens get the colours and fonts, and no menu, button or spade. The same goes for the pages that stay up beside them.

## What this changes in the brief

The owner asked for these, or they follow from what he chose. They go into [DECISIONS.md](../../DECISIONS.md) with the build.

| Section | The brief says | Now |
|---|---|---|
| 5 | A fixed order, a bar at the bottom of a phone, and "Ask a question" in the header | The order above, a button in the header, and "Ask a question" in the footer |
| 7.1, 7.5 | The 45-minute dial is the one memorable element, and it lights up | The spade and the brass sign. A large price and blocks explain the fee |
| 7.2 | Plum, because black and gold look like a casino. One bright colour, for no more than two things on a screen | Dark brown and green. Brass for the logo, the buttons, the large numbers, the lines and the people |
| 7.3 | One typeface, and a table of sizes | Two typefaces, and the sizes above |
| 7.4 | Lines only inside tables, no boxes, corners of 4 px on buttons and none on pictures, 64 px between parts on phones and 112 px on computers | Lines between and around parts, boxes for the form and the comparison, corners of 3 and 5 px, also on the videos, and the spacing above |
| 7.6 | No "playing-card clip art" and no "people as decoration" | A spade drawn for the club, and people in outline. The rest of 7.6 stays |
| 10 | No people in the first picture. Hide an empty video, and never show "coming soon" | People in outline, and two visible places |
| 14 | The dial on plum beside shared links, and no cards | The spade on green. It is a card sign, but the picture shows no cards, chips or prices |

## New words for the lawyer

These are not in the brief. They join the words that the lawyer has to approve before the public sees them.

- "Video coming soon"
- "tables", "for 45 minutes", "from any pot" and "members only" under the four numbers, and "in your seat"
- "Your first visit", "What to bring", "What you pay", "What you won't find", and "Alcohol, a rake or online play."
- "What comes out of a ₹50,000 pot"
- "Join", "Apply", and the names in the menu
- "Our legal page explains them" as a line of its own
- the description of each picture

The videos' scripts follow section 3 too, because they also run as ads.

## My calls

The owner did not say how he wanted these. He can change any of them.

- **The way to build it:** a new look on the site that exists.
- **Videos:** their names (from the brief), where the two places are, and the advice to hide an empty one on the day the site opens to the public.
- **People:** which pictures have them, that they have no faces, and that they are green with a brass line.
- **Header:** its button replaces the bar at the bottom of a phone.
- **Seat fee:** a large price and blocks instead of the dial, and one pot in the comparison instead of three.
- **"Your first visit":** a part of its own. Texas Card House has one.
- **Questions:** closed until tapped on the home page. "What ID will I need?" and "Is this legal?" have their own places now.
- **Logo:** filled in for browser tabs, shown beside shared links, and left off the locked and paused screens.

## Left to the builder

- How the pages, styles and words are split into files, what the settings are called inside the code, and which old files go.
- The picture formats and quality within the budgets, and how many samples the final drawings need.
- The order of the work and how the tests are organised. Tests about the dial and the bottom bar go. Every rule in this document that a machine can check gets one.
- The names of the parts that links lead to. Links that work today should go on working.

The work starts from phase 5, the newest version of the site. [Its pull request](https://github.com/4ptech2/dad-website/pull/5) is not merged yet.

## It is finished when

- The home page matches the sketch at 360, 390, 820, 1024, 1280 and 1920 px, and at 320 px nothing scrolls sideways.
- Someone can get from the first screen to a sent form on a phone, with a keyboard, and with JavaScript switched off.
- Each video place has been seen as `nothing`, `place` and `video`. The home page has also been seen with the comparison off, and in all four modes.
- Every picture says "Concept image". The M9 promotion and founding members appear nowhere.
- `npm run check`, `npm test`, `npm run build`, the browser tests, the accessibility tests and the speed budgets pass.
- [ASSETS.md](../../ASSETS.md) names the new pictures, the body data and the font. DECISIONS, RUNBOOK with its pictures, SETUP, TESTS and OFFLINE-COPY follow the new look, and the drawing scripts are in `docs/pictures`.
- The owner has offline copy v5 and has seen the site on his own computer.
