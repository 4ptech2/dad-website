# Runbook

How to change the website, and what to do when something goes wrong.

**Does something have to come off the site right now?** [Pause it from your phone](#pause-the-site-from-your-phone).

1. [Pause the site, or change its mode](#1-pause-the-site-or-change-its-mode)
2. [Add or replace a video](#2-add-or-replace-a-video)
3. [Add the address, map link and hours](#3-add-the-address-map-link-and-hours)
4. [Change a price or an answer](#4-change-a-price-or-an-answer)
5. [Download the list](#5-download-the-list)
6. [Find, correct or delete one person](#6-find-correct-or-delete-one-person)
7. [Give someone access to the admin, or take it away](#7-give-someone-access-to-the-admin-or-take-it-away)
8. [Undo the last change](#8-undo-the-last-change)
9. [When something breaks](#9-when-something-breaks)
10. [Use the logo](#10-use-the-logo)

The numbers in the pictures are the steps next to them. Pictures of GitHub and Cloudflare are sketches, so your screen may look a little different. Pictures of our own pages show made-up people. Names of buttons were checked on 25 December 2026.

## How to change a file

Chapters 1 to 4 use these steps. They are easier on a computer than on a phone.

1. Open the file. GitHub may ask you to sign in.

   | File | What is in it |
   |---|---|
   | [site.yaml](https://github.com/4ptech2/dad-website/edit/main/src/content/site.yaml) | The mode, prices, address, hours, contact details and approvals |
   | [faq.yaml](https://github.com/4ptech2/dad-website/edit/main/src/content/faq.yaml) | The questions and answers |
   | [home.yaml](https://github.com/4ptech2/dad-website/edit/main/src/content/home.yaml) | The words on the home page |
   | [form.yaml](https://github.com/4ptech2/dad-website/edit/main/src/content/form.yaml) | The words of the form |
   | [videos.yaml](https://github.com/4ptech2/dad-website/edit/main/src/content/videos.yaml) | The videos on the home page |

2. Change only the words or numbers you came for. Leave the spaces at the start of each line as they are.
3. Select **Commit changes...**. In the box that opens, choose **Create a new branch for this commit and start a pull request**.

   <img src="pictures/edit.png" width="360" alt="The file open in GitHub, with a ring around the line to change (step 2) and the green Commit changes button at the top right (step 3).">

4. Select **Propose changes**. On the next page, select **Create pull request**.

   <img src="pictures/propose.png" width="360" alt="The box that opens. The second choice, a new branch, is selected (step 3). Below it is the green Propose changes button (step 4).">

5. Wait about ten minutes. A comment appears with the address of a preview. Open it and look at your change.
6. When all checks have passed, select **Merge pull request**, then **Confirm merge**. The change is online about ten minutes later.

   <img src="pictures/merge.png" width="360" alt="The pull request, with the preview address in a comment (step 5) and the green Merge pull request button under All checks have passed (step 6).">

**A check failed?** Nothing goes online. Open the failed check, and its message says what to change. Then select **Close pull request** and start again at step 1.

**Does your change touch prices, the law or privacy?** Send the lawyer or the CA a picture of the preview before you merge it. Their approvals cover the words they have read, and no others. If you change the [privacy notice](https://github.com/4ptech2/dad-website/edit/main/src/content/pages/privacy.md), raise the number after `version:` at its top.

## 1. Pause the site, or change its mode

### Pause the site from your phone

In about two minutes, a short notice replaces the whole site. The admin keeps working, and people on the waitlist can still ask you to delete their details.

1. Open [Pause the site](https://github.com/4ptech2/dad-website/actions/workflows/pause.yml).
2. Tap **Run workflow**.
3. In the box that opens, tap the green **Run workflow**.

   <img src="pictures/pause.png" width="360" alt="The page called Pause the site. Run workflow opens a box (step 2), and the green Run workflow button is inside that box (step 3).">

4. A new line appears at the top of the list. When it gets a green tick, open the site in a private window. You should see this:

   <img src="pictures/paused-site.png" width="260" alt="The paused site: the club's name, Our website is paused for now, an email address for deletion requests, and a link to the privacy notice.">

**No new line after a few seconds?** GitHub's button doesn't always work in a phone's browser. Use the GitHub app instead: open `dad-website`, then **Actions** > **Pause the site** > **Run workflow**.

**Still nothing, or a red cross?** Go back to an earlier version in Cloudflare:

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com). Go to **Workers & Pages** > `meridian-nine` > **Deployments**.
2. Find the newest version whose message is `mode: paused`. If there is none, use one with `mode: locked`.
3. Open the three dots beside it and select **Rollback**.
4. Run [Pause the site](https://github.com/4ptech2/dad-website/actions/workflows/pause.yml) as soon as GitHub works again. Until then, the next change that is merged brings the whole site back.

[Rehearse all of this once](SETUP.md#rehearse-the-emergency-button) before the waitlist opens.

### Put the site back up

While the site is paused, no change goes online, even if you merge it.

1. Ask the lawyer. Once they agree, open [Put the site back up](https://github.com/4ptech2/dad-website/actions/workflows/resume.yml).
2. Select **Run workflow**.
3. Tick **The lawyer agrees that the site can go back up**.
4. Select the green **Run workflow**. Every check runs first, so the site is back in about ten minutes.

   <img src="pictures/resume.png" width="360" alt="The page called Put the site back up. Run workflow opens a box (step 2) with a tick box about the lawyer (step 3) and a green Run workflow button (step 4).">

### Change the mode

The first line of `site.yaml`, after `mode:`, decides what visitors see.

| Mode | What visitors see |
|---|---|
| `locked` | One screen with the club's name and when it opens |
| `waitlist` | The whole site, with a form to join the waitlist |
| `open` | The whole site, with the address, map and hours, and a form to apply |
| `paused` | The short notice. The button above does the same, and is much faster |

[Change the file](#how-to-change-a-file) `site.yaml`. For `waitlist`, it also needs the approvals: who gave each one, and on what date. Fill one in only after that person has given it in writing. Anyone can read their name there, so ask whether they mind.

```yaml
seatFee:
  taxText: "the CA's words about tax"
approvals:
  legalCopy: { by: "Name, firm", on: 2027-01-20 }
  privacyNotice: { by: "Name, firm", on: 2027-01-20 }
  rakeExample: { by: "Name, firm", on: 2027-01-20 }
```

If anything is still missing, the checks fail and list it. They also stop at a question for the lawyer, which looks like `[[lawyer: …]]` in the words. Put the answer there, or take the line out if the answer is that nothing is needed.

## 2. Add or replace a video

A video needs three files, and they go to two places:

| File | What it is | Where it goes |
|---|---|---|
| `seat-fee-v1.mp4` | The video | Cloudflare |
| `seat-fee-v1.jpg` | The still picture people see before they tap | GitHub |
| `seat-fee-v1.vtt` | The captions | GitHub |

### Before a video is ready

Each video has its own place on the home page, even before it exists. Its `show:` line in `videos.yaml` says what people see there:

| `show:` | What people see |
|---|---|
| `nothing` | No trace of it |
| `place` | A drawn picture with the video's name and "Video coming soon" |
| `video` | The video itself. Follow the steps below |

Both videos start as `place`. An empty place looks unfinished to strangers, so think of `nothing` before the site opens to the public.

### What to ask for

Give this list to whoever makes the video. The checks look at most of it, and say what to change.

| | Ask for |
|---|---|
| Length | 45 to 60 seconds |
| Shape | Upright, 4 wide to 5 high. Everything important stays inside the middle square |
| Video | An `.mp4` file, 720 × 900, H.264 with AAC sound, 10 MB or less, saved for the web ("fast start") |
| Still picture | A real moment from the video, 1080 × 1350, as a `.jpg` |
| Captions | A `.vtt` file with every word that is spoken |
| File names | Small letters, digits and dashes, with a number at the end: `seat-fee-v1` |
| What it says | The same limits as the site and the ads. Nothing about winning or earning, no "play now", no casino words, and no claim that the club is licensed |
| The room | Until the real one exists, "Concept image" stands on the screen whenever a drawn one shows |
| Music | Only music the club may use online and in ads |

### Put a video on the site

Show the finished video to the lawyer first. From step 1 on, anyone who has its address can watch it.

1. Open [the storage in Cloudflare](https://dash.cloudflare.com/?to=/:account/r2/overview) and select `meridian-nine-media`. Select **Upload**, and drop in the `.mp4` file. (Nothing there yet? [Set it up](SETUP.md#show-videos) once.)

   <img src="pictures/video-upload.png" width="360" alt="The storage called meridian-nine-media in Cloudflare, with a ring around the Upload button (step 1). The list below it holds seat-fee-v1.mp4.">

2. [Change the file](#how-to-change-a-file) `videos.yaml`, as far as **Create pull request**. Fill in how many `seconds:` the video lasts, and change `show:` to `video`. The names have to be exactly those of your files. The checks fail for now, because the other two files are still missing.

   <img src="pictures/video-show.png" width="360" alt="The lines seconds: 52 and show: video in videos.yaml have a ring around them (step 2). Below is the video on the site: a still picture with a large play button, its name and its length.">

3. Under the title of the pull request, select the name of your branch, such as `4ptech2-patch-1`. Then open the folders `src`, `content` and `videos`.
4. Select **Add file**, then **Upload files**. Drop in the still picture and the captions, and select **Commit changes**.

   <img src="pictures/video-files.png" width="360" alt="The pull request with a ring around the name of the branch (step 3). Below it is the folder videos, with Add file and Upload files (step 4), and the green Commit changes button.">

5. Go back to **Pull requests** and open yours. When the new preview is ready, watch the video there on a phone: the picture, the sound and the captions.
6. Select **Merge pull request**, then **Confirm merge**.

### Replace a video, or take it off

**To replace one**, give the new files the next number, such as `seat-fee-v2`. Follow the steps above, and change all three names in step 2. Never use an old name again: phones go on showing the old file.

**To take one off**, [change the file](#how-to-change-a-file) `videos.yaml` and set `show:` to `nothing`. Anyone who kept its address can still watch it. To stop that too, open `meridian-nine-media` in Cloudflare, tick the file and select **Delete**. Copies can live on for a few hours. If the site can't wait ten minutes, [pause it](#pause-the-site-from-your-phone).

**To add a third one**, copy the lines of the last video in `videos.yaml` to the end of the file. Give the copy its own `id:`, `title:` and file names. No picture is drawn for its place, so its `show:` can only be `nothing` or `video`. It stands before the questions.

## 3. Add the address, map link and hours

### Fill them in

**Wait until the public may know the address.** The site shows none of it until its mode is `open`, but the repository is [public](SETUP.md#github): anyone can read the address there as soon as you propose the change, even before you merge it.

1. Find the club in Google Maps. Select **Share**, then **Copy link**.
2. [Change the file](#how-to-change-a-file) `site.yaml`. Fill in these lines, and keep the quote marks:

   ```yaml
   venue:
     address: "the full address, on one line"
     mapUrl: "the link you copied"
     hours: "Every day, 9 am to 5 pm"
   legal:
     dmRegistration: "the number from the District Magistrate"
   ```

   <img src="pictures/opening.png" width="360" alt="The lines address, mapUrl and hours in site.yaml have a ring around them (step 2). Below is what they become on the site: the address with a link called Open the map, and the opening hours.">

**Do the hours differ from day to day?** Write them like `Monday to Friday, 9 am to 5 pm; Saturday and Sunday, 10 am to 2 pm`. Search engines can read that too. Visitors see any other wording just as you typed it, but search engines don't.

**Do the hours change later?** Change them here, and in the club's Google profile if it has one.

### Open the site

1. Ask the lawyer two things:
   - How does the open club meet the conditions of the law, in one sentence?
   - Is the privacy notice still right? [What the rules ask](DATA-RULES.md) helps them answer. Most of the rules start on 13 May 2027.
2. [Change the file](#how-to-change-a-file) [legal.md](https://github.com/4ptech2/dad-website/edit/main/src/content/pages/legal.md). Put the lawyer's sentence where `[[lawyer: …]]` stands, and keep `{once open}` in front of it. Nobody sees it yet.
3. [Change the file](#how-to-change-a-file) `site.yaml`: its first line becomes `mode: open`. This time, don't merge yet. If something is still missing, the checks fail and name it.
4. Send the lawyer pictures of the preview. They haven't seen the pages of an open club before.
5. Once they agree in writing, open your pull request and select **Files changed**. Open the three dots above `site.yaml` and select **Edit file**. After `legalCopy:`, change the date to the day they agreed. Select **Commit changes...** and keep the branch that is already chosen.
6. When all checks have passed again, select **Merge pull request**, then **Confirm merge**. The site opens about ten minutes later.

## 4. Change a price or an answer

**Prices** are in `site.yaml` and nowhere else. The pages, the tables and the answers all follow.

| To change | Look for | Then this line |
|---|---|---|
| The seat fee | `seatFee:` | `amount:` |
| How long one seat fee lasts | `seatFee:` | `minutes:` |
| What it says about tax | `seatFee:` | `taxText:` |
| The buy-in | `game:` | `buyIn:` |
| The blinds | `game:` | `blinds:` |

1. [Change the file](#how-to-change-a-file) `site.yaml`. Write the seat fee and the buy-in in digits only: 1200, not ₹1,200.

   <img src="pictures/price.png" width="360" alt="The line amount: 650 in site.yaml has a ring around it (step 1). Below is the table of seat fees from the site, where every price follows from that number.">

2. In the preview, check the price on the home page and in the FAQ.

The picture "How the seat fee works" has a clock that marks 45 minutes. If you change `minutes:`, ask the builder to draw it again.

**Answers** are in `faq.yaml`. Find the question, and change the lines under `answer:`. Each of those lines starts with four spaces. Leave anything in {curly brackets} as it is: the site puts a price or a date from `site.yaml` there.

## 5. Download the list

1. Open the site's address with `/admin` at the end. Type your email address, then the code you are sent.
2. For only some of the people, search first, or open **Status, area and dates**.
3. Select **Download for Excel**. The file holds everyone who matches, not only those on the screen.

   <img src="pictures/export.png" width="360" alt="The admin with three made-up people. Status, area and dates is under the search box (step 2), and Download for Excel is above the list (step 3).">

Delete the file as soon as you have finished with it. The site deletes old entries by itself, but it can't reach a copy on your computer.

## 6. Find, correct or delete one person

1. In the admin, type part of their name, number or email address. Select **Search**.
2. Select their name.

   <img src="pictures/find.png" width="360" alt="A search for asha in the admin (step 1) finds one made-up person, whose row opens when you select it (step 2).">

3. To correct something, open **Correct their details**. Change it, then select **Save the details**.
4. To delete them, open **Delete this person**, then select the button with their name. All their entries and notes go at once.

   <img src="pictures/person.png" width="360" alt="An open entry. Correct their details ends with Save the details (step 3). Delete this person ends with a button that has the person's name on it (step 4).">

Before you do either, check that the request came from the number or email address on the list. If it didn't, write to that address and ask. Never ask for an ID.

Afterwards, delete what you have elsewhere: downloaded lists, messages, emails. Then tell the person that it is done.

## 7. Give someone access to the admin, or take it away

Give access only to people who need it for their work with applicants.

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com). Go to **Zero Trust** > **Access controls** > **Policies**. Find the policy for the admin and select **Edit**.
2. Under **Include**, add their email address to **Emails**, or take it out.
3. Select **Save**.

   <img src="pictures/access.png" width="360" alt="The policy in Cloudflare. The email addresses that may sign in are listed under Include (step 2), with the Save button below (step 3).">

They sign in with a code that Cloudflare sends to that address. There is no password.

**After you take someone out,** they stay signed in for up to 24 hours. To end that at once, go to **Zero Trust** > **Team & Resources** > **Users**. Tick their name, then select **Action** > **Revoke**.

**Someone is leaving?** Look in these two places as well:

- GitHub: the repository's **Settings** > **Collaborators**
- Cloudflare: [Members](https://dash.cloudflare.com/?to=/:account/members)

## 8. Undo the last change

This undoes words, prices and settings. It never touches the list of applicants.

1. Open the [changes that were merged](https://github.com/4ptech2/dad-website/pulls?q=is%3Apr+is%3Amerged). The newest is at the top. Open the one to undo.
2. Near the bottom, select **Revert**, then **Create pull request**.

   <img src="pictures/undo.png" width="360" alt="A merged pull request, with the Revert button beside the line that says it was merged (step 2).">

3. Carry on from step 5 of [How to change a file](#how-to-change-a-file).

This takes about twenty minutes. If the mistake can't stay up that long, [pause the site](#pause-the-site-from-your-phone) first.

## 9. When something breaks

Keep the phone numbers of the builder, the lawyer and the CA in your phone and on paper, not in this file.

| What happened | Do this first | Then tell |
|---|---|---|
| Something on the site is wrong or not allowed | [Pause the site](#pause-the-site-from-your-phone) | The lawyer, then the builder |
| A letter or call from the police, a court or an authority | Don't reply yet | The lawyer |
| Someone has seen the list who shouldn't have | [Take away their access](#7-give-someone-access-to-the-admin-or-take-it-away) | The lawyer and the builder, the same day. From 13 May 2027, the club has [72 hours for a full report](DATA-RULES.md#rule-by-rule) |
| People are missing from the list | Don't change anything in the admin | The builder, the same day. The list can be brought back, but only for 7 days |
| The site doesn't open | Look at [Cloudflare's status page](https://www.cloudflarestatus.com) | The builder, if Cloudflare says all is well |
| A change has a red cross | Open it and read the message. The site is as it was before | The builder, if the message doesn't help |
| The hourly email has stopped | Look in the admin. New entries are there, even without the email | The builder |

Send the builder:

1. The address of the page you are looking at. For a red cross, open that change first.
2. A picture of the message.
3. When it happened, and what was changed just before.

   <img src="pictures/failed.png" width="360" alt="A failed change in GitHub. The address at the top of the browser (step 1) and the message in red (step 2) are what the builder needs.">

Never send anyone the list, a picture of the admin with people in it, or a token or key. No honest builder needs those.

## 10. Use the logo

All files are in the folder [docs/logo](logo).

**Before anything is printed or put on a wall**, ask the lawyer to check that nobody has registered a similar logo.

| Where | File |
|---|---|
| On white or light paper | `logo-tall-dark-green.png` or `logo-wide-dark-green.png`. Brass is too pale for white paper |
| On black, dark brown or dark green | `logo-tall-brass.png` or `logo-wide-brass.png` |
| In one colour, such as a stamp or a bill | The ones that end in `black` |
| On a photo or a strong colour | The ones that end in `white` |
| A profile picture on WhatsApp or Instagram | `icon-phone.svg` |
| Smaller than 8 mm, or 32 px | `icon-tab.svg`. The nine lines are too fine at that size |
| For a printer or a sign maker | `logo-tall.svg` or `logo-wide.svg`. They stay sharp at any size |

"Tall" has the name under the spade, and "wide" has it on the right. The backgrounds are see-through.

The spade stays off the locked and paused site, because it hints at cards.

## For the builder: bring back someone who was deleted by accident

Cloudflare can take the database back to any minute of the last 7 days, or 30 on the paid plan. That replaces everything in it: people who joined since would be gone, and people who asked to be deleted would be back. So visit the past only to copy what was lost, then return to the present straight away.

Never delete the database itself: Cloudflare doesn't say that its past survives that. The [Restore test](https://github.com/4ptech2/dad-website/actions/workflows/restore-test.yml) rehearses the way back with made-up people.

1. Sign in, then find the ID of the database named exactly `meridian-nine`:

   ```sh
   npx cf auth login
   npx cf d1 list --name meridian-nine
   ```

2. See who was deleted, when and by whom. Ask the owner which of these were accidents.

   ```sh
   npx cf d1 query <ID> --sql "SELECT at, actor, application_id FROM admin_events WHERE action = 'erase' ORDER BY at DESC"
   ```

3. Go back to just before the accident. The time is in UTC, like `2027-03-01T09:30:00Z`. Keep the `previous_bookmark` that this shows. It is the way back to the present.

   ```sh
   npx cf d1 time-travel restore <ID> --timestamp <MOMENT>
   ```

4. Copy the lost person's entries, and those of anyone who has joined since step 3:

   ```sh
   npx cf d1 query <ID> --sql "SELECT * FROM applications WHERE created_at > '<MOMENT>' OR phone_e164 IN (SELECT phone_e164 FROM applications WHERE id = '<application_id>')"
   ```

5. Return to the present:

   ```sh
   npx cf d1 time-travel restore <ID> --bookmark <previous_bookmark>
   ```

6. Add the copied entries with `INSERT`, check them in the admin, and delete your copy.

**Did a change to the database break it?** Its run on GitHub shows a bookmark from just before the change. Go back to that one and stay there. Before you do, copy everyone who joined since, and note who was deleted since. Afterwards, add the first and delete the second again.
