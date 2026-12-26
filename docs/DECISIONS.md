# Decisions

Choices that differ from [the brief](BRIEF.md) or fill a gap in it, with the reason. Newest phase first.

## The new look, 26 December 2026

The owner didn't approve the finished site, because it had no logo and didn't look like the sites he likes. He then chose the spade, brass and green, outlines of people, and places for two videos. [The design](superpowers/specs/2026-12-25-new-look-design.md) says everything about it. Nothing here opens the site: the mode is still `locked`, and no approval is filled in.

### What it changes in the brief

| Section | The brief says | Now |
|---|---|---|
| 5 | A fixed order, a bar at the bottom of a phone, and "Ask a question" in the header | A new order, a button and a menu in the header, and "Ask a question" in the footer |
| 7.1, 7.5 | The 45-minute dial is the one memorable element, and it lights up | The spade and the brass sign. A large price and blocks explain the fee. Nothing moves |
| 7.2 | Plum, because black and gold look like a casino. One bright colour, for no more than two things on a screen | Dark brown and green. Brass for the logo, the buttons, the large numbers, the lines and the people |
| 7.3 | One typeface, and a table of sizes | Two typefaces, and other sizes |
| 7.4 | Lines only inside tables, no boxes, corners of 4 px on buttons and none on pictures | Lines between parts, boxes for the form and the comparison, corners of 3 and 5 px |
| 7.6 | No "playing-card clip art" and no "people as decoration" | A spade drawn for the club, and people in outline. The rest of 7.6 stays |
| 10 | No people in the first picture. Hide an empty video, and never show "coming soon" | People in outline, and two visible places. Hiding them takes one word |
| 14 | The dial on plum beside shared links, and no cards | The spade on green. It is a card sign, but the picture shows no cards, chips or prices |

### Choices made while building

**Links jump, and nothing glides.** The design wanted the page to glide when a link leads to a part of it. That also slowed down the moves the page makes to keep a visitor's place in the form, so the box in use slipped away for a moment.

**The locked and paused sites have no icon files at all.** Phones ask for them by themselves, even when no page mentions them, and a spade hints at cards.

**The comparison and its question go together.** Without `approvals.rakeExample`, both "What comes out of a ₹50,000 pot" and "Is a seat fee always cheaper than a rake?" are left out.

**An empty place never stops the site from being published.** The checks only name it.

**The old addresses still work:** `#seat-fee`, `#room`, `#join`, `#waitlist`, `#questions` and `#contact`.

### Words that are not in the brief

The lawyer has to approve these with the rest:

- "Video coming soon"
- "tables", "for 45 minutes", "from any pot", "members only" and "in your seat"
- "Your first visit", "What to bring", "What you pay", "What you won't find" and "Alcohol, a rake or online play."
- "What comes out of a ₹50,000 pot"
- "Join", "Apply", and the names in the menu
- "Our legal page explains them" on the home page
- the description of each picture

## GitHub, 25 December 2026

**The repository stays public.** The owner decided this. The brief asks for a private one, because it contains legal notes (section 1). What follows from that:

- **The club's address, map and hours go in only when the public may know them.** [The runbook](RUNBOOK.md#fill-them-in) says so.
- **The checks' logs are public too.** Error messages never repeat what was typed, and GitHub blacks out secrets.
- **Strangers can open pull requests.** GitHub keeps the secrets from those, and the workflows leave out every step that needs one.
- **GitHub can block a failed merge for free**, once the owner switches it on.

## Offline copy, 25 December 2026

[OFFLINE-COPY.md](OFFLINE-COPY.md) says what it is and how to make one.

**It shows the whole draft, whatever the mode.** The locked website is one screen, so a copy of that would show nothing to look at.

**The form has no address to send to.** A script that refuses would not be enough: without JavaScript, the browser would send the form by itself.

**Finished videos are left out.** They are stored in Cloudflare, and the copy has to work without the internet.

**The draft is built in a folder of its own.** Publishing takes whatever was built last, so a draft must never lie there.

**The checks open the finished zip**, not the files that it is made from, because the zip is what the owner gets.

**These words are mine**, and only this copy has them: "Only in this copy: the page after joining and the page for a wrong address."

## Phase 5, 25 December 2026

Nothing here opens the site. The mode is still `locked`, and the address, the map, the hours and the registration number are empty. Only the tests have an open club, with made-up details.

### The open site

**The map is a link, not a map on the page.** Google's map would bring its own scripts and cookies, so it would need the owner's agreement and a question to every visitor.

**The hours are one sentence in `site.yaml`**, because people read them. Search engines get days and times, which the site reads from that sentence. When it can't, visitors still see the sentence, search engines get no hours, and `npm run check` says so. It never guesses.

**Search engines are told that the club is a "LocalBusiness".** Their list of types has "Casino" too, but the brief keeps that word off the site.

**One privacy notice covers the waitlist and applications.** Each entry keeps the number of the notice that the person saw, so the same number has to mean the same words.

### Personal data

Section 3.5 is checked against the published rules in [DATA-RULES.md](DATA-RULES.md), a page for the lawyer. One rule may not fit how the site deletes people. Nothing about deleting has changed until the lawyer answers.

### Words that are not in the brief

The lawyer should see these with the rest:

- on the open site: "Open the map" and "For members only."
- in the privacy notice: who answers questions about people's details, that we need their number or email address to find them, and how many days we take

## Phase 4, 25 December 2026

### Videos

**Only the video itself is stored in Cloudflare.** Its still picture and captions are in `src/content/videos`, because section 3 covers their words too. There, the checks can read the captions before anyone sees them.

**A locked or paused site publishes nothing of a video**, not even captions that nobody links to. They talk about poker.

**The still picture may be a `.jpg`.** Section 10 asks for an AVIF of 60 KB or less, which few video programs can make. The site makes it by itself.

**One large button covers the still picture.** After a tap, the browser's own controls take over. Without it, a tap on the picture does nothing in Chrome until the video has loaded, and people would have to find a small triangle in a corner.

**Captions are on from the first tap.** Many people watch without sound. Anyone who switches them off keeps them off.

**GitHub looks inside every video before it goes online**: H.264 and AAC, 4 to 5, 10 MB or less, the length that `videos.yaml` says, and a file that starts to play at once. iPhones often save videos in a format that many Android phones can't play, and nobody would notice on an iPhone.

**The offline copy has no videos**, because they are on the internet.

**M9 is not built.** Section 3.4 asks for both approvals first, and `approvals.m9` is empty.

### Words that are not in the brief

The lawyer should see these with the rest: "Watch how it works", "The video didn’t load. Check your connection, then tap it again.", and the names of the two videos.

## Phase 3, 25 December 2026

### Pausing

**The button leaves a mark instead of changing `site.yaml`.** GitHub lets no workflow change a protected `main`, so a button that edits the file would fail once the rule in [SETUP.md](SETUP.md#github) is on. The mark is a tag named `paused`. While it is there, no other change goes online. "Put the site back up" removes it.

**The button pauses the newest version that passed every check**, not the newest change. That one might be the reason for the pause, or might not even build.

**Bringing the site back asks for the lawyer's word**, with a tick box, and runs every check first.

**The runbook gives three ways to pause**: GitHub in a browser, GitHub's app, and Cloudflare. People have reported that GitHub's button did nothing on their phone, in 2023 and again in 2025.

### Asking about cookies

**The question waits while the main button or the form is on the screen.** It covers part of a phone, and joining matters more.

**`Lead` also counts someone who joins twice.** The site never says whether a number is already on the list, so it can't tell Meta either.

**Pages made for one person never load the pixel or the visitor counts.** They can hold what someone typed.

**Drafts show the question but never load anything from Meta.**

**Visitor counts are built, but off.** They need a script from Cloudflare on every page, and that is the owner's decision.

### Security

**The policy on what a page may load ran as "report only" first**, as section 15 asks. The tests opened every page in every mode, and one thing showed up: the blank icon on the locked and paused screens. It is now allowed there, and nowhere else. Two scripts could not be tried yet, because they need real accounts: Cloudflare's bot check and Meta's pixel.

**"HTTPS only" covers the site's own address, and not its subdomains.** Another service may use those one day.

**Cloudflare is told to leave email addresses alone.** By default it hides them behind a script, which the policy blocks. People would read "[email protected]" instead of the address.

### Search and sharing

**The picture beside a shared link is drawn while the site is built**, from `site.yaml`. If the opening date changes, the picture changes with it, and so does its address. WhatsApp keeps old pictures for a long time.

### Restoring

**The restore test uses a database of its own.** It adds the 13 made-up people, deletes them, goes back and compares every detail. It doesn't delete the database itself, because Cloudflare doesn't say whether that can be undone.

**What the lawyer should know:** after someone is deleted, Cloudflare can still bring the list back for 7 days, or 30 on the paid plan. The privacy notice has an open question about it.

### Packages

**Two serious known problems are accepted**, with the reason beside each in `scripts/check-dependencies.mjs`. Both are in a package that Astro uses to shrink SVG pictures, which this site doesn't do. Any other serious problem stops a change from going online.

### Words

**A question for the lawyer holds the whole site back.** Section 6 leaves out a line with an open question until someone answers it. That is right for a missing price, but the privacy notice could have gone public without the sentence about where to complain, and nobody would have noticed. So `[[lawyer: …]]` stops `waitlist` and `open`, even with the approvals filled in. It never holds up a pause.

**The helpline's number is checked.** On 25 December 2026 [the health ministry's own page](https://telemanas.mohfw.gov.in/about/tele-manas) said the same as the brief: 14416, free, at any hour. [SETUP.md](SETUP.md#before-the-waitlist-opens) has a step to look again before launch.

**"Your answer so far: Allow." is not in the brief**, so the lawyer should see it. It appears when someone opens "Cookie choices" again.

## Phase 2, 24 December 2026

### The list of applicants

**What the club adds belongs to the person, not to one entry.** Someone who joins twice has two entries with the same number. Status and notes stand on both, so deleting one never loses them, and a new entry starts with what the club already wrote. Joining again doesn't count as the club making contact, so it doesn't postpone the deletion date.

**People to review have no status yet.** The admin shows them under "To review", with a button that moves them to the list. If nobody does, the entry is deleted after 30 days, as section 15 says.

**The admin can correct details.** Section 9 doesn't list this, but the privacy notice promises it.

**The site refuses Aadhaar and PAN numbers, even in the club's own notes.** Section 3.5 bans them everywhere. A note that seems to hold one is not saved, and the admin says why.

**How long things are kept is in `site.yaml`**, under `keep`. The nightly job, the privacy notice and the admin all read it there, so they can't disagree. The brief doesn't say when approved people are deleted, so the job leaves them alone. That is a question for the lawyer.

**Tries are counted without keeping addresses.** The limit of 20 in ten minutes needs to recognise a network. The database holds a scrambled code for it, which is gone within a day.

### Email

**Cloudflare sends the hourly email** (Q17), so there is no `EMAIL_API_KEY`. It is free to an address the owner has verified, needs no other company, and the site can write to that address and no other. Rules on gambling-related businesses, read on 24 December 2026:

| Service | What its rules say |
|---|---|
| Cloudflare | Nothing about gambling, gaming or poker, in the current terms or in those that start on 15 January 2027. Only illegal use is banned |
| Resend | Bans "gambling services or products", without exceptions |
| Brevo | Its terms for India ban promoting online games that aren't permitted there |
| Postmark, Amazon SES | Not read, because Cloudflare fits |

**Applicants get no email.** The brief calls it optional. It would need Cloudflare's US$5 plan.

### Database

**A restore point is noted before every change to the database**, instead of the export that section 15 asks for. An export would be one more copy of everyone's details, on a computer that GitHub lends us. Cloudflare can take the database back to any minute of the last 7 days, or 30 on the paid plan. The run shows the exact point.

**A locked or paused site is published even when the database can't be reached.** Nothing may hold up a pause. A public form without a database would lose people, so in `waitlist` and `open` the publish stops instead.

**All previews share one database**, filled with made-up people. Their phone numbers come from a range that is set aside for films.

### Settings and logs

**Missing settings stop a publish** in `waitlist` and `open`: the bot check, the sign-in and the owner's address. Cloudflare's test keys are refused too, because they let every program in.

**Cloudflare keeps only the lines the site writes itself**: an entry's ID and what happened to it. This settles the open point from Phase 0. The record of each request, with the visitor's address, stays off.

**The M9 switch is refused, even with an approval**, until there is a section to switch on (section 3.4).

### Words that are not in the brief

The lawyer should see these with the rest: "We have your application", "We’ll contact you about membership.", "Sending…", "Apply for membership" on the form's button, and all of the admin.

## Phase 1, 24 December 2026

### Pages and words

**Each build says who it is for.** `SITE_BUILD` is `public`, `preview` or `offline`. The public build follows the mode. The other two always show the whole site, with a "Draft for review" line, open questions in orange and `noindex`. Any other value stops the build.

**Pages the public shouldn't see are not built at all.** In `locked`, the public build holds one screen and the 404 page. Nobody can reach a draft by guessing its address, because it isn't there. That is why the pages are in `src/views` and `src/routes`, and not in `src/pages` as in section 11.3: Astro always builds everything in that folder.

**The privacy notice in `paused` has no links to other pages**, since those are gone. It reads nothing from the other content files, so a slip in one of them can't hold up a pause. Tests cover this.

**The words use two kinds of brackets.** `{seat fee}` is filled in from `site.yaml`, so a price is changed once. `[[Q4: …]]` marks an open question: drafts show it, and the public site leaves out that whole line. Each sentence has its own line in the files, so one open question never takes a finished sentence with it.

**The rake example is a setting.** The brief kept 5% and ₹5,000 in code. They are now under `rakeComparison` in `site.yaml`, so both tables change with that file (test T15).

**Lines for after the opening are written, but not in the brief.** "We contact you", "Applying doesn't guarantee membership", "When are you open?" and two lines in the terms. The lawyer should see them with the rest. One sentence on the legal page is left as an open question.

**The privacy notice and terms are drafts for the lawyer**, as section 6 asks. They carry a marker that says so, and can't go public while it is there: see [Phase 3](#words).

### Look

These notes were about the plum pages with the dial. [The new look](#the-new-look-26-december-2026) replaced them, except this one:

**Very large text has a ceiling in two places**, the page headings and the price tables, and only on small phones. Without it a long word or a third column would push the page sideways at 200%.

### Checks

**The speed test measures the whole site.** While the site is locked or paused, it builds a copy as the waitlist site with made-up approvals and measures that. The locked screen would always pass and prove nothing.

**Drafts are checked for banned phrases too**, so a slip shows up long before launch. Open questions are allowed there.

## Phase 0, 24 December 2026

### Settings

**An approval needs a real date.** The brief's schema (section 22) accepted an approval with the date left blank, because an empty date turned into 1 January 1970. An unfinished approval would have counted as a real one. It also accepted 30 February. Dates must now be real and written like `2027-01-20`.

**Error messages never repeat what was typed.** They end up in logs, and some settings are names, numbers or email addresses.

### Checks

**The content check does nothing in `locked` and `paused`.** Those two must always build, so nothing may hold up an emergency pause. Tests check their words instead.

**The content check is stricter than section 11.6.** It also catches plurals, words in picture descriptions and search results, and the address or map link before `open`.

**Speed is measured on a local copy of the built site, not on the preview.** On the preview, the test would only see the sign-in page. Each figure is the middle of three runs.

**A failed pull request can still be merged**, until the owner switches that off: [SETUP.md](SETUP.md#github) has the steps. Publishing waits for the same checks, so a failed one can't reach the public site.

### Previews and publishing

**A preview that strangers can open is deleted.** Cloudflare leaves previews public by default. After each upload the workflow visits the preview without signing in, and only keeps it if a sign-in appears.

**`main` has a preview of its own.** Section 4 wants the full site viewable in every mode, so there is one address that doesn't change with each pull request.

**The repository always wins over the Cloudflare dashboard.** Publishing uses `--force`. Without it, Cloudflare's tool refuses to publish after anyone has changed the Worker in the dashboard, which could block an emergency pause.

**Previews are built separately from the site that gets published.** Cloudflare's tool refuses to upload a normal build as a preview. Both come from the same files.

**Cloudflare keeps no request logs.** They would hold visitors' IP addresses. Phase 2 says what it keeps instead.

### Files

**Colours, font and basic styles came forward from Phase 1**, because the locked screen needs them.

**A few files are not in the brief's list** (section 11.3): `docs/SETUP.md`, the scripts that check settings, speed and preview privacy, and small helpers in `src/lib` and `tests/support`.

**TypeScript stays on version 6.** The tools that check types and style don't accept version 7 yet.

### Known and left alone

**`npm audit` lists six problems, two of them serious.** All come from one package that Astro includes for shrinking SVG pictures. This site doesn't switch that on, so the code never runs, and there is no fixed version that Astro accepts. Phase 3 says how the checks treat them.
