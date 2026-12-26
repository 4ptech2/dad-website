# Setting up the accounts

One-time steps for the owner. Until they are done, the checks still run on every pull request, but there are no preview addresses and nothing is published.

Do the Cloudflare steps in this order. Previews are open to anyone until step 3 is done.

Button names and prices were checked on 24 and 25 December 2026.

## Whose accounts these are

Every account belongs to the LLP, not to a person or a builder ([section 18 of the brief](BRIEF.md#18-handover-and-runbook)). Use an email address on the LLP's own domain for all of them. Turn on two-step sign-in, and keep the recovery codes on paper. Builders get access of their own, which the owner can take away.

| Account | What it holds | Check this before the waitlist opens |
|---|---|---|
| Where the domain was bought | The domain | It is registered to the LLP, and it renews by itself |
| Cloudflare | The site, the list, the sign-in, the videos and the hourly email | The owner is a **Super Administrator**, under [Members](https://dash.cloudflare.com/?to=/:account/members) |
| GitHub | The code and the words | The repository is in an organisation that the LLP owns |
| Meta Business Suite | The ads, the pixel and WhatsApp | The [domain is verified](https://www.facebook.com/business/help/321167023127050) for the LLP |

**To move the repository to the LLP's organisation**, create the organisation on GitHub first. Then open the repository's **Settings** > **General**. At the bottom, select **Transfer**, choose the organisation and confirm. Its secrets go with it, and old links lead to the new place. Apps that work in it, such as Claude, may have to be connected again.

## Cloudflare

1. **Create the account** at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up). The free plan is enough for now.
2. **Turn on Zero Trust**, which provides the sign-in. Select **Zero Trust**, choose a team name, then the **Free** plan. It asks for payment details, but the free plan costs nothing.
3. **Put previews behind the sign-in.**
   1. Go to **Workers & Pages** and find the **Protect all Workers** card.
   2. Select **Enable Access**, then **Previews only**.
   3. Under **Authentication policy**, choose **Cloudflare account**. This lets in members of this Cloudflare account and nobody else.
   4. Select **Enable Access**, then **Apply Access**.
4. **Create the Worker**, the place where the site will live.
   1. In **Workers & Pages**, select **Create application**.
   2. Under **Start with Hello World!**, select **Get started**.
   3. Name it exactly `meridian-nine`, then select **Deploy**.

   Its test page is public until the first publish, which replaces the page and closes that address.
5. **Create a token**, which lets GitHub upload this site and use its database, and touch nothing else in the account.
   1. Select your profile icon, **Settings**, then **Account settings** > **Access management** > **Account API tokens**.
   2. Select **Create token** and name it `GitHub`.
   3. Under **Policies**, select **Start from scratch**, then **Start with an Account policy**.
   4. Limit it to the Worker `meridian-nine`, with the permission **Editor**.
   5. Add a second account policy for **D1**, Cloudflare's database, with the permission **Edit**. If the list offers **Editor** and **Admin** instead, choose **Admin**: only that one may create the database.
   6. Leave it on **No expiration**. If the token ran out, the site could not be paused in an emergency.
   7. Create it and copy it. It is shown only once. Don't send it to anyone or paste it into a chat.
6. **Copy the account ID.** It is in **Workers & Pages**, under **Account Details**.

## GitHub

1. **Know what a public repository shows.** The owner decided on 25 December 2026 to leave this one public. Anyone can read the brief with its legal notes, every draft, and every change from the moment it is proposed.
   - Never write anything in it that the public may not know yet, such as [the club's address](RUNBOOK.md#3-add-the-address-map-link-and-hours).
   - Strangers can propose changes too. Close a pull request from someone you don't know.
   - To make it private after all, go to **Settings** > **General**. At the bottom, under **Danger Zone**, select **Change visibility**, choose private, and go on until **Make this repository private**.
2. **Add the token.** In the repository, go to **Settings** > **Secrets and variables** > **Actions**. On the **Secrets** tab, select **New repository secret**. Name it `CLOUDFLARE_API_TOKEN` and paste the token.
3. **Add the account ID.** On the **Variables** tab, select **New repository variable**. Name it `CLOUDFLARE_ACCOUNT_ID` and paste the ID. This switches previews and publishing on, so do it last.
4. **Make `main` the default branch.** Until then GitHub doesn't show the buttons for [pausing the site](RUNBOOK.md#pause-the-site-from-your-phone).
   1. Go to **Settings** > **General**. Under **Default branch**, select the icon with two arrows beside the name of the branch.
   2. Choose `main`, then select **Update**.
   3. Select **I understand, update the default branch**.
5. **Stop merges when a check fails.** This is free while the repository is public, and needs a paid plan for a private one. It is worth having: without it, someone can still press Merge on a failed pull request. The public site is safe either way, because publishing waits for the same checks.
   1. Go to **Settings** > **Rules** > **Rulesets** and select **New ruleset** > **New branch ruleset**.
   2. Name it `main`, set **Enforcement status** to **Active**, and add the **default branch** as the target.
   3. Tick **Require a pull request before merging**.
   4. Tick **Require status checks to pass**, then add the check named `Checks`.
6. **Switch on security updates.** Go to **Settings** > **Advanced Security**. Beside **Dependabot security updates**, select **Enable**. When a package that the site is made with has a security problem, GitHub then opens a pull request with the fix.

## Before the waitlist opens

None of this is needed while the site is `locked`. It is needed before `mode` changes to `waitlist`.

### What people have to settle

Open the newest preview. Everything in orange is still a question, and the public site leaves that line out. The lawyer's own questions have to be answered first: until then, the checks refuse to publish.

| Who | What |
|---|---|
| The lawyer | What came of the High Court hearing on 14 January 2027. A petition asks the court to strike down Haryana's notification on poker and rummy |
| The lawyer | The official text of the guidelines for clubs of 15 September 2026. The site relies on [two summaries of them](BRIEF.md#31-where-things-stand-on-24-december-2026) |
| The lawyer | In writing: the words on the site, the example with rake, the privacy notice and how long details are kept. [What the data protection rules ask](DATA-RULES.md) is a page for them |
| The CA | In writing: what the site says about tax |
| The owner | An email address that someone reads every day, and every other question in orange |
| The owner | Whether the two empty places for videos may show. They look unfinished to strangers, so I advise to [hide them](RUNBOOK.md#before-a-video-is-ready) until each video is ready |
| The owner and the lawyer | That nobody has registered a logo like [the spade](RUNBOOK.md#10-use-the-logo) |
| Anyone | That [the health ministry's page](https://telemanas.mohfw.gov.in/about/tele-manas) still gives 14416 for its helpline, because the responsible-play page names it |

Then fill in the approvals and [change the mode](RUNBOOK.md#change-the-mode).

### What to set up

Until every value from step 6 is in GitHub, the checks refuse to publish.

1. **Put the domain on Cloudflare.** Buy it there, or [move an existing one](https://developers.cloudflare.com/fundamentals/manage-domains/add-site/).
2. **Point it at the site.** This makes the site public at that address. While the mode is `locked`, people see only the locked screen.
   1. In **Workers & Pages**, select `meridian-nine`, then **Settings** > **Domains & Routes** > **Add** > **Custom Domain**.
   2. Enter the domain without `www`, then select **Add Custom Domain**.
   3. [Send `www` to it](https://developers.cloudflare.com/rules/url-forwarding/examples/redirect-www-to-root/), so that both spellings work.
   4. Open the domain in Cloudflare. Go to **SSL/TLS** > **Edge Certificates** and turn on **Always Use HTTPS**.
   5. Write the address in `src/content/site.yaml`, after `website:`.
3. **Put the admin behind a sign-in.** Cloudflare emails a code to the addresses you allow, so there is no password to lose.
   1. Go to **Zero Trust** > **Integrations** > **Identity providers**. Select **Add new identity provider**, then **One-time PIN**.
   2. Go to **Zero Trust** > **Access controls** > **Applications**. Select **Create new application**, then **Self-hosted and private**.
   3. Select **Add public hostname**. Choose your domain and enter the path `admin`.
   4. Add a second public hostname: the same domain, with the path `api/admin`.
   5. Under **Access policies**, create a policy with the action **Allow**. Under **Include**, choose **Emails** and list only the people who may see the applicants ([Q20](BRIEF.md#19-open-questions)).
   6. Set **Session Duration** to **24 hours**, then select **Create**.
   7. Select **Edit** for the new application. From **Additional settings**, copy the **Application Audience (AUD) Tag**.
4. **Create the bot check.** Go to **Turnstile** and select **Add widget**. Name it `Waitlist form`, add your domain, choose the region **Rest of World** and the mode **Managed**, then select **Create**. Copy the sitekey and the secret key.
5. **Switch on the hourly email.** It says how many people have joined, with no names in it.
   1. Go to **Compute** > **Email Service** > **Email Sending**. Select **Onboard Domain**, choose your domain, then **Done**.

      If the club already sends email from this domain, ask whoever set that up first. Cloudflare may add a rule (DMARC) that makes other services' mail bounce if they aren't set up for it.
   2. Go to **Email Routing** > **Destination Addresses** and add the address where you want the email. Open the message Cloudflare sends there and select **Verify email address**.
6. **Add the values to GitHub**, in **Settings** > **Secrets and variables** > **Actions**.

   | Name | Tab | Value |
   |---|---|---|
   | `TURNSTILE_SITE_KEY` | Variables | The sitekey from step 4 |
   | `TURNSTILE_SECRET_KEY` | Secrets | The secret key from step 4 |
   | `ACCESS_TEAM_DOMAIN` | Secrets | Your team name, then `.cloudflareaccess.com`. The team name is in **Zero Trust** > **Settings** |
   | `ACCESS_AUD` | Secrets | The AUD tag from step 3 |
   | `OWNER_NOTIFY_EMAIL` | Secrets | The address you verified in step 5 |
   | `PREVIEW_ACCESS_AUD` | Secrets | Optional, for trying the admin on a preview with made-up people. The AUD tag of the application that protects previews: it is in the same list as the one from step 3 |

7. **Publish again**, because a new value only counts from the next publish. Open [Checks](https://github.com/4ptech2/dad-website/actions/workflows/checks.yml) and select **Run workflow**, then the green **Run workflow**.
8. **Rehearse.** [Pause the site and bring it back](#rehearse-the-emergency-button). Then open [Restore test](https://github.com/4ptech2/dad-website/actions/workflows/restore-test.yml) and run it the same way. A green tick means that a deleted list can be brought back. It has a database of its own, with made-up people.
9. **Try it** once the waitlist is open: fill in the form with your own details, wait for the hourly email, then open your address with `/admin` at the end. Find your entry, export the list and delete the entry.

To sign out of the admin, open your address with `/cdn-cgi/access/logout` at the end.

## Rehearse the emergency button

Do this once while the site is still `locked`, on the phone you would use in an emergency.

1. Tell the lawyer about the rehearsal, because bringing the site back asks for their word.
2. Install the GitHub app and sign in.
3. [Pause the site](RUNBOOK.md#pause-the-site-from-your-phone) in the phone's browser. If the button does nothing there, use the app.
4. Write down how long it took. Then save the page with the button to the home screen.
5. [Put the site back up](RUNBOOK.md#put-the-site-back-up).

This also leaves a paused version in Cloudflare's list, for the day that GitHub is down.

## Extras

The site works without any of these.

### Advertise on Instagram and Facebook

Ads for online gambling can't run in India. An ad for a club that people visit can, as long as neither the ad nor the website promotes playing online ([section 3.3 of the brief](BRIEF.md#33-meta-ads-and-whatsapp)).

1. Show ads to people aged 18 or over. Until the lawyer says otherwise, show them in Haryana only ([Q18](BRIEF.md#19-open-questions)).
2. Use only words that the lawyer has approved. One "play now" could stop the whole campaign.
3. If Meta asks about an ad or refuses it, send them this:

   > Physical members' club in Gurugram. No online play, payments or app.

### See which ads bring people

Meta's pixel tells you which ads on Instagram and Facebook bring people to the form. The site asks each visitor first, and never sends names, numbers or email addresses.

1. In Meta's [Events Manager](https://business.facebook.com/events_manager2/list), create a dataset for the website. If there is a ticked box for **Automatic events**, untick it.
2. Copy the dataset's ID. It is the same number as the pixel ID.
3. Open the dataset's **Settings** and make sure that two things are off:
   - **Automatic advanced matching**, which reads names, numbers and email addresses in the form.
   - **Automatic events**, under **Event setup**, which records more than the site asks people about. If Meta writes that it will switch this on, select **Opt out**.
4. [Show Meta that the domain is yours](https://www.facebook.com/business/help/321167023127050). Choose the way with a **DNS TXT record**. Add it in Cloudflare, under your domain, in **DNS** > **Records**.
5. [Change these lines](RUNBOOK.md#how-to-change-a-file) in `site.yaml`:

   ```yaml
   features:
     metaPixel: true
   analytics:
     metaPixelId: "the ID"
   ```

### Count visitors

Cloudflare can count visits. It uses no cookies and can't recognise anyone, so visitors aren't asked. It does add a script from Cloudflare to every page.

1. In Cloudflare, open [Web Analytics](https://dash.cloudflare.com/?to=/:account/web-analytics) and select **Add a site**. Choose your domain, then **Done**.
2. Select **Manage site**, then **Enable with JS Snippet installation**, then **Update**. Don't let Cloudflare add the script by itself: the site does that, with the token below.
3. Find the token in the text it shows. It has 32 letters and digits.
4. [Change this line](RUNBOOK.md#how-to-change-a-file) in `site.yaml`:

   ```yaml
   analytics:
     cloudflareToken: "the token"
   ```

### Show videos

The videos are stored in Cloudflare, at an address of their own. This needs your domain in the same Cloudflare account.

1. In Cloudflare, open [**Storage & databases** > **R2** > **Overview**](https://dash.cloudflare.com/?to=/:account/r2/overview) and follow the steps to switch it on. The first 10 GB are free, but Cloudflare asks how you would pay for more.
2. Select **Create bucket**. Name it `meridian-nine-media`, and leave **Location** on **Automatic**.
3. In that bucket, open **Settings**. Under **Custom Domains**, select **Add**. Type `media.` and then your domain, such as `media.example.com`. Select **Continue**, then **Connect Domain**. After a few minutes it says **Active**.
4. Put that address in `site.yaml`, with `https://` in front:

   ```yaml
   media: https://media.example.com
   ```

From then on, [the runbook](RUNBOOK.md#2-add-or-replace-a-video) says how to add each video.

## See the first preview

Open a pull request, or press **Re-run all jobs** on one that is already open. A few minutes later, a comment on it shows the preview address. Open it in a private window: you should be asked to sign in before you see anything.

| If you see | Do this |
|---|---|
| "The preview is not private" | Step 3 for Cloudflare is not on yet. The preview has already been taken down. Do the step, then run the failed job again |
| "No authentication token found" | The secret `CLOUDFLARE_API_TOKEN` is missing. Add it (step 2 for GitHub) |
| "Authentication error" | The token is wrong or limited to another Worker, or the Worker is not named exactly `meridian-nine`. Check steps 4 and 5 for Cloudflare. If they are right, give the token **Admin** for this one Worker: Cloudflare doesn't say whether **Editor** covers previews |
| "The database is not ready" | The message says why. Most likely the token may not use D1: step 5 for Cloudflare |
| "A setting is not right" | The message names a value that is missing or can't be right. See [Before the waitlist opens](#before-the-waitlist-opens) |
| No checks at all | In GitHub, go to **Settings** > **Actions** > **General** and allow actions |

## What it costs

| Service | Price | Covers |
|---|---|---|
| [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/pricing/) | Free, or from US$5 a month | The free plan serves pages without limit, and allows 100,000 requests a day that need the server, such as the waitlist form |
| [Cloudflare D1](https://developers.cloudflare.com/d1/platform/pricing/) | Free, or part of the US$5 above | The list of applicants. Both plans hold far more than a waitlist needs. The free plan can go back to any minute of the last 7 days, the paid plan 30 |
| [Cloudflare Zero Trust](https://www.cloudflare.com/teams-pricing/) | Free for up to 50 people | The sign-in for previews and for the admin |
| [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/plans/) | Free | The bot check on the form |
| [Cloudflare Email Service](https://developers.cloudflare.com/email-service/platform/pricing/) | Free for email to addresses you have verified | The hourly email to the owner. Writing to applicants needs the US$5 plan |
| [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/) | Free up to 10 GB, one million uploads and 10 million downloads a month | The videos. A phone downloads a video in several pieces, and each piece counts |
| [GitHub](https://github.com/pricing) | Free, or US$4 a month | Free: everything here, while the repository is public. Paid: blocking merges in a private one. Choose Pro for a personal account, or Team (per person) for an organisation the LLP owns, which is what section 18 asks for |
