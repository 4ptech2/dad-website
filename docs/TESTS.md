# Acceptance tests

The 26 tests in [section 17 of the brief](BRIEF.md#17-acceptance-tests), last run on 26 December 2026, after [the new look](DECISIONS.md#the-new-look-26-december-2026).

- **Passed** means that a computer ran the whole test, and everything in it was right.
- **Waiting** means that it needs a real phone, a real account or a person. The last column says what has been tried so far.

| ID | Test | Result | Evidence |
|---|---|---|---|
| T1 | A correct form saves one row and lands on `/welcome`, with and without JavaScript | Passed | In a browser: [form.spec.ts](../tests/e2e/form.spec.ts). What the row holds: [waitlist.test.ts](../tests/worker/waitlist.test.ts) |
| T2 | Each required field left empty shows its own error, focus moves to the first, and typed text stays | Passed | In a browser, with and without JavaScript: [form.spec.ts](../tests/e2e/form.spec.ts). Each field by itself: [entry.test.ts](../tests/unit/entry.test.ts) |
| T3 | `98765 43210`, `+91-98765-43210` and `09876543210` are all saved as `+919876543210`. `12345` is refused | Passed | Saved in the database: [waitlist.test.ts](../tests/worker/waitlist.test.ts). Many more spellings: [phone.test.ts](../tests/unit/phone.test.ts) |
| T4 | Without the age box or the contact box ticked, nothing is saved, even by calling the API directly | Passed | Sent straight to the server: [waitlist.test.ts](../tests/worker/waitlist.test.ts) |
| T5 | The same phone number twice gives the same success screen and a linked duplicate row | Passed | The screen: [form.spec.ts](../tests/e2e/form.spec.ts). The rows: [waitlist.test.ts](../tests/worker/waitlist.test.ts) |
| T6 | With the bot check blocked, the entry is saved and marked for review | Passed | Blocked in the browser: [form.spec.ts](../tests/e2e/form.spec.ts). Also when it fails, is down or never answers: [waitlist.test.ts](../tests/worker/waitlist.test.ts) |
| T7 | With the trap field filled in, nothing is saved | Passed | [waitlist.test.ts](../tests/worker/waitlist.test.ts) |
| T8 | The 21st request in 10 minutes from one address is refused with the right message | Passed | [waitlist.test.ts](../tests/worker/waitlist.test.ts). The message on the screen: [form.spec.ts](../tests/e2e/form.spec.ts) |
| T9 | If the hourly email fails, entries are unaffected and the next run sends it | Passed | [jobs.test.ts](../tests/worker/jobs.test.ts) |
| T10 | `/admin` and `/api/admin/*` refuse requests without a valid sign-in token, on every address the site answers to | Passed | 24 addresses and other ways to write them, on three domains, in `waitlist` and in `paused`: [sign-in.test.ts](../tests/worker/sign-in.test.ts) |
| T11 | Search, filters, status and notes work at 360 px wide | Passed | In a browser at 360 px: [admin.spec.ts](../tests/e2e/admin.spec.ts). Every filter: [admin.test.ts](../tests/worker/admin.test.ts) |
| T12 | The CSV opens in Excel and Google Sheets with ₹, accents and phone numbers intact, and a name such as `=1+1` stays text | Waiting | Someone has to open the file in both. In LibreOffice, a free program like Excel, everything was right on 25 December 2026. What the file holds: [admin.test.ts](../tests/worker/admin.test.ts), [csv.test.ts](../tests/unit/csv.test.ts) |
| T13 | Deleting a person removes their duplicates and leaves a log line without personal details | Passed | [admin.test.ts](../tests/worker/admin.test.ts). From a phone's screen: [admin.spec.ts](../tests/e2e/admin.spec.ts) |
| T14 | No name, number or email address appears in logs or in the hourly email | Passed | The logs: [waitlist.test.ts](../tests/worker/waitlist.test.ts). The email: [jobs.test.ts](../tests/worker/jobs.test.ts) |
| T15 | Seat-fee and rake tables match the functions in the appendix, and change when `site.yaml` changes | Passed | The sums: [fees.test.ts](../tests/unit/fees.test.ts). The finished pages with other prices: [full-site.test.ts](../tests/unit/full-site.test.ts) |
| T16 | `waitlist` won't build without approvals. `open` won't build without a registration number, address, map and hours | Passed | [modes.test.ts](../tests/unit/modes.test.ts) |
| T17 | `locked` and `paused` always build, and mention no poker, fees or form. The "Pause the site" workflow works from a phone | Waiting | Someone has to [press the button on a phone](SETUP.md#rehearse-the-emergency-button). The first half passes: [modes.test.ts](../tests/unit/modes.test.ts). The button works against stand-ins for GitHub and Cloudflare, even when the newest version is broken: [pause.test.ts](../tests/unit/pause.test.ts) |
| T18 | The street address appears nowhere in the pages, page source or structured data before `open` | Passed | With the address already filled in, in every file of the finished site: [full-site.test.ts](../tests/unit/full-site.test.ts), [modes.test.ts](../tests/unit/modes.test.ts). In pages made for one person: [waitlist.test.ts](../tests/worker/waitlist.test.ts). Once the club is open it does appear, with made-up details: [full-site.test.ts](../tests/unit/full-site.test.ts) |
| T19 | Before consent, the browser makes no request to any Meta address. After "Don't allow", still none | Passed | [cookies.spec.ts](../tests/e2e/cookies.spec.ts) |
| T20 | `Lead` fires once per confirmed entry and carries no personal details | Passed | [cookies.spec.ts](../tests/e2e/cookies.spec.ts) |
| T21 | Speed budgets in section 12 pass on `/` | Passed | See [the measurements](#speed): [check-speed.mjs](../scripts/check-speed.mjs) |
| T22 | An automated accessibility check finds nothing on any page. A keyboard-only run through the form succeeds | Passed | Every page in every mode, at five widths: [every-page.spec.ts](../tests/e2e/every-page.spec.ts). The form: [form.spec.ts](../tests/e2e/form.spec.ts). The admin too: [admin.spec.ts](../tests/e2e/admin.spec.ts) |
| T23 | The content check finds no open markers and no banned phrases in a public mode | Passed | Today's real words, built as a public site: [full-site.test.ts](../tests/unit/full-site.test.ts). A page with either stops the build: [check-content.test.ts](../tests/unit/check-content.test.ts). So does [a question for the lawyer](DECISIONS.md#words) |
| T24 | The form works inside WhatsApp and Instagram on a real Android phone and a real iPhone | Waiting | Needs both phones, and a preview address |
| T25 | Videos play with sound and captions on a real iPhone, and load nothing before the tap | Waiting | Needs an iPhone and the video files. In a browser on a computer, a made-up video does all of it: [videos.spec.ts](../tests/e2e/videos.spec.ts) |
| T26 | A deleted test database is restored from a restore point | Waiting | Needs the Cloudflare account: it is [step 8 in SETUP.md](SETUP.md#before-the-waitlist-opens). Against a stand-in for Cloudflare, 13 made-up people were deleted, brought back and compared: [restore-test.test.ts](../tests/unit/restore-test.test.ts) |

## Speed

The home page as a waitlist site, on a simulated mid-range phone. The middle of three runs, on 26 December 2026.

| Measure | Limit | As it is | With the cookie question | With two made-up videos |
|---|---:|---:|---:|---:|
| Largest Contentful Paint | 2.0 s | 1.68 s | 1.75 s | 1.68 s |
| Cumulative Layout Shift | 0.05 | 0 | 0 | 0 |
| Total Blocking Time | 150 ms | 0 ms | 0 ms | 0 ms |
| Our own JavaScript | 30 KB | 8.1 KB | 11.6 KB | 8.2 KB |
| Everything on first load | 400 KB | 187.8 KB | 193.5 KB | 227.8 KB |
| The first picture | 90 KB | 23.4 KB | 23.5 KB | 23.5 KB |
| Lighthouse: performance / accessibility / best practices / SEO | 95 / 100 / 100 / 100 | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |

## What only the real accounts can show

The tests run on a copy of the site inside Cloudflare's own software, on one computer. Stand-ins play the other side. These things run for real for the first time when the accounts exist, so watch each of them once:

- a preview, and the sign-in in front of it
- publishing, pausing and putting the site back up
- the sign-in to the admin, the hourly email, and the bot check with the club's own keys
- Meta's own script, if the pixel is switched on
- the first video, from Cloudflare's storage

Cloudflare's real bot check has already been tried once, on 25 December 2026, with the test keys that Cloudflare publishes and a made-up person. The site's security rules let it load. An entry it passed was saved as usual, an entry it blocked was marked for review, and ticking its box worked at 360 px wide.

GitHub's checks have run for real too. On 25 December 2026 they refused [a pull request](https://github.com/4ptech2/dad-website/pull/6) with a slip in `site.yaml`, and named the line. That is the proof that section 16 of the brief asks for in phase 0.

## Run them again

GitHub runs all of them, except the ones that are waiting, on every pull request. On a computer with the project:

```
npm run check && npm test && npm run build
npm run test:e2e
npm run test:speed
```
