# Setting up the accounts

One-time steps for the owner. Until they are done, the checks still run on every pull request, but there are no preview addresses and nothing is published.

Do the Cloudflare steps in this order. Previews are open to anyone until step 3 is done.

Button names and prices were checked on 24 December 2026.

## Cloudflare

Use an account in the LLP's name, with two-step sign-in ([section 18 of the brief](BRIEF.md#18-handover-and-runbook)).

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
5. **Create a token**, which lets GitHub upload this site and touch nothing else in the account.
   1. Select your profile icon, **Settings**, then **Account settings** > **Access management** > **Account API tokens**.
   2. Select **Create token** and name it `GitHub`.
   3. Under **Policies**, select **Start from scratch**, then **Start with an Account policy**.
   4. Limit it to the Worker `meridian-nine`, with the permission **Editor**.
   5. Leave it on **No expiration**. If the token ran out, the site could not be paused in an emergency.
   6. Create it and copy it. It is shown only once. Don't send it to anyone or paste it into a chat.
6. **Copy the account ID.** It is in **Workers & Pages**, under **Account Details**.

## GitHub

1. **Add the token.** In the repository, go to **Settings** > **Secrets and variables** > **Actions**. On the **Secrets** tab, select **New repository secret**. Name it `CLOUDFLARE_API_TOKEN` and paste the token.
2. **Add the account ID.** On the **Variables** tab, select **New repository variable**. Name it `CLOUDFLARE_ACCOUNT_ID` and paste the ID. This switches previews and publishing on, so do it last.
3. **Check that `main` is the default branch**, in **Settings** > **General**.
4. **Stop merges when a check fails.** This needs a paid GitHub plan, because the repository is private. It is worth having: without it, someone can still press Merge on a failed pull request. The public site is safe either way, because publishing waits for the same checks.
   1. Go to **Settings** > **Rules** > **Rulesets** and select **New ruleset** > **New branch ruleset**.
   2. Name it `main`, set **Enforcement status** to **Active**, and add the **default branch** as the target.
   3. Tick **Require a pull request before merging**.
   4. Tick **Require status checks to pass**, then add the check named `Checks`.

## See the first preview

Open a pull request, or press **Re-run all jobs** on one that is already open. A few minutes later, a comment on it shows the preview address. Open it in a private window: you should be asked to sign in before you see anything.

| If you see | Do this |
|---|---|
| "The preview is not private" | Step 3 for Cloudflare is not on yet. The preview has already been taken down. Do the step, then run the failed job again |
| "No authentication token found" | The secret `CLOUDFLARE_API_TOKEN` is missing. Add it (step 1 for GitHub) |
| "Authentication error" | The token is wrong or limited to another Worker, or the Worker is not named exactly `meridian-nine`. Check steps 4 and 5 for Cloudflare. If they are right, give the token **Admin** for this one Worker: Cloudflare doesn't say whether **Editor** covers previews |
| No checks at all | In GitHub, go to **Settings** > **Actions** > **General** and allow actions |

## What it costs

| Service | Price | Covers |
|---|---|---|
| [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/pricing/) | Free, or from US$5 a month | The free plan serves pages without limit, and allows 100,000 requests a day that need the server, such as the waitlist form |
| [Cloudflare Zero Trust](https://www.cloudflare.com/teams-pricing/) | Free for up to 50 people | The sign-in for previews, and later for the admin |
| [GitHub](https://github.com/pricing) | Free, or US$4 a month | Paid: blocking merges in a private repository. Choose Pro for a personal account, or Team (per person) for an organisation the LLP owns, which is what section 18 asks for |
