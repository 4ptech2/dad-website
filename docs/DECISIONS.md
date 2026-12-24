# Decisions

Choices that differ from [the brief](BRIEF.md) or fill a gap in it, with the reason. Newest phase first.

## Phase 1, 24 December 2026

### Pages and words

**Each build says who it is for.** `SITE_BUILD` is `public`, `preview` or `offline`. The public build follows the mode. The other two always show the whole site, with a "Draft for review" line, open questions in orange and `noindex`. Any other value stops the build.

**Pages the public shouldn't see are not built at all.** In `locked`, the public build holds one screen and the 404 page. Nobody can reach a draft by guessing its address, because it isn't there.

**The privacy notice in `paused` has no links to other pages**, since those are gone. It reads nothing from the other content files, so a slip in one of them can't hold up a pause. Tests cover this.

**The words use two kinds of brackets.** `{seat fee}` is filled in from `site.yaml`, so a price is changed once. `[[Q4: …]]` marks an open question: drafts show it, and the public site leaves out that whole line. Each sentence has its own line in the files, so one open question never takes a finished sentence with it.

**The rake example is a setting.** The brief kept 5% and ₹5,000 in code. They are now under `rakeComparison` in `site.yaml`, so both tables change with that file (test T15).

**Lines for after the opening are written, but not in the brief.** "We contact you", "Applying doesn't guarantee membership", "When are you open?" and two lines in the terms. The lawyer should see them with the rest. One sentence on the legal page is left as an open question.

**The privacy notice and terms are drafts for the lawyer**, as section 6 asks. They carry a marker that says so, and can't go public while it is there.

### Look

**The room section has a picture**, which the brief doesn't ask for: six lamplit tables from above, marked "Concept image". It shows how small the club is better than a number does. It has no chairs, because the seats per table are still open (Q3).

**The icon is left off the locked and paused screens.** It is the dial idea, and Q2 has not been answered. Drafts and the public site use it.

**The dial starts lit and only waits unlit when it is further down the page.** Someone without JavaScript, or who asks for less motion, sees it lit from the start.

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

**Pull requests can't be blocked yet.** GitHub offers that for private repositories only on a paid plan. Publishing waits for the same checks, so a failed one can't reach the public site. [SETUP.md](SETUP.md) has the steps for when the plan changes.

### Previews and publishing

**A preview that strangers can open is deleted.** Cloudflare leaves previews public by default. After each upload the workflow visits the preview without signing in, and only keeps it if a sign-in appears.

**`main` has a preview of its own.** Section 4 wants the full site viewable in every mode, so there is one address that doesn't change with each pull request.

**The repository always wins over the Cloudflare dashboard.** Publishing uses `--force`. Without it, Cloudflare's tool refuses to publish after anyone has changed the Worker in the dashboard, which could block an emergency pause.

**Previews are built separately from the site that gets published.** Cloudflare's tool refuses to upload a normal build as a preview. Both come from the same files.

**Cloudflare keeps no request logs.** They would hold visitors' IP addresses. Phase 2 needs some logging for the form (section 15) and will have to settle this.

### Files

**Colours, font and basic styles came forward from Phase 1**, because the locked screen needs them.

**A few files are not in the brief's list** (section 11.3): `docs/SETUP.md`, the scripts that check settings, speed and preview privacy, and small helpers in `src/lib` and `tests/support`.

**TypeScript stays on version 6.** The tools that check types and style don't accept version 7 yet.

### Known and left alone

**`npm audit` lists six problems, two of them serious.** All come from one package that Astro includes for shrinking SVG pictures. This site doesn't switch that on, so the code never runs, and there is no fixed version that Astro accepts. Look again in Phase 3, when the checks start to fail on serious problems.

### Left for later phases

| What | Phase |
|---|---|
| Search and sharing details, sharing image | 3 |
| "Pause the site" workflow | 3, or sooner if the club wants it |
| Security headers, automatic updates, runbook | 3 |
