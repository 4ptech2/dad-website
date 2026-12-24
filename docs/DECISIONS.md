# Decisions

Choices that differ from [the brief](BRIEF.md) or fill a gap in it, with the reason. Newest phase first.

## Phase 0, 24 December 2026

### Settings

**An approval needs a real date.** The brief's schema (section 22) accepted an approval with the date left blank, because an empty date turned into 1 January 1970. An unfinished approval would have counted as a real one. It also accepted 30 February. Dates must now be real and written like `2027-01-20`.

**`waitlist` and `open` don't build yet, even with every approval.** The full site comes in Phase 1. Until then the build stops and says so, rather than publishing the wrong screen.

**Error messages never repeat what was typed.** They end up in logs, and some settings are names, numbers or email addresses.

### Checks

**The content check does nothing in `locked` and `paused`.** Those two must always build, so nothing may hold up an emergency pause. Tests check their words instead.

**The content check is stricter than section 11.6.** It also catches plurals, words in picture descriptions and search results, and the address or map link before `open`.

**Speed is measured on a local copy of the built site, not on the preview.** On the preview, the test would only see the sign-in page. Each figure is the middle of three runs. The search score doesn't count while the site is hidden from search engines.

**Pull requests can't be blocked yet.** GitHub offers that for private repositories only on a paid plan. Publishing waits for the same checks, so a failed one can't reach the public site. [SETUP.md](SETUP.md) has the steps for when the plan changes.

### Previews and publishing

**A preview that strangers can open is deleted.** Cloudflare leaves previews public by default. After each upload the workflow visits the preview without signing in, and only keeps it if a sign-in appears.

**`main` has a preview of its own.** Section 4 wants the full site viewable in every mode, so there is one address that doesn't change with each pull request.

**The repository always wins over the Cloudflare dashboard.** Publishing uses `--force`. Without it, Cloudflare's tool refuses to publish after anyone has changed the Worker in the dashboard, which could block an emergency pause.

**Previews are built separately from the site that gets published.** Cloudflare's tool refuses to upload a normal build as a preview. Both come from the same files.

**Cloudflare keeps no request logs.** They would hold visitors' IP addresses. Phase 2 needs some logging for the form (section 15) and will have to settle this.

### Files

**Colours, font and basic styles came forward from Phase 1**, because the locked screen needs them. The dial and the icon wait for gate A.

**A few files are not in the brief's list** (section 11.3): `docs/SETUP.md`, the scripts that check settings, speed and preview privacy, and small helpers in `src/lib` and `tests/support`.

**TypeScript stays on version 6.** The tools that check types and style don't accept version 7 yet.

### Known and left alone

**`npm audit` lists six problems, two of them serious.** All come from one package that Astro includes for shrinking SVG pictures. This site doesn't switch that on, so the code never runs, and there is no fixed version that Astro accepts. Look again in Phase 3, when the checks start to fail on serious problems.

### Left for later phases

| What | Phase |
|---|---|
| Privacy page, which must stay up in `paused` | 1 |
| Search and sharing details, icon, sharing image | 1 and 3 |
| "Pause the site" workflow | 3, or sooner if the club wants it |
| Security headers, automatic updates, runbook | 3 |
