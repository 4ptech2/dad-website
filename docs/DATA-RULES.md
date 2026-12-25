# What the data protection rules ask

This page is for the lawyer. It compares the website, and [section 3.5 of the brief](BRIEF.md#35-personal-data), with the official text of the rules. Please look at it before you approve the privacy notice, and again before the club opens. It is not legal advice.

**Source:** the [Digital Personal Data Protection Rules, 2025](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) and their [correction of 10 December 2025](https://www.meity.gov.in/static/uploads/2025/12/3c7ebbae0e5456f493f486e6845df86b.pdf), read on 25 December 2026. The rules below start on 13 May 2027, eighteen months after they were published.

## The question that matters most

**Rule 8(3) seems to say that the club must keep everyone's details for at least one year**, even when someone asks to be deleted. Its own example says "even if X deletes her account". The purpose is that the authorities can ask for them (Seventh Schedule).

The brief, the privacy notice and the website do the opposite. Entries that couldn't be checked go after 30 days, declined ones after 90 days, and anyone who asks is deleted at once.

Does this rule cover the waitlist?

- **If not**, nothing changes.
- **If it does**, the first two periods become 365 days. They are `uncheckedDays` and `declinedDays` in `site.yaml`. Deleting on request then needs a change by the builder: the person would leave the list, and their details would stay locked away until the year is over. The privacy notice would have to say so.

## Rule by rule

| Rule | What it asks | What the website does | Still open |
|---|---|---|---|
| 3, notice | In plain words, and on its own: what is collected, why, and how to withdraw, use your rights and complain to the Data Protection Board | The form links to the privacy notice, which covers all of this. Each entry keeps the number of the notice that the person saw, and when they agreed | How someone complains to the Board. Whether an email is as easy as the tick box was. Whether people who joined before 13 May 2027 need a new notice |
| 6, security | Encryption, limits on who gets in, a record of who looked, a way to bring data back, and a contract with whoever handles it. The record is kept for a year | The database is [encrypted](https://developers.cloudflare.com/d1/reference/data-security/). The admin has its own sign-in. A record of who opened or changed what is kept for 24 months. Cloudflare can bring the list back for 7 days, or 30 on the paid plan | Whether [Cloudflare's data processing terms](https://www.cloudflare.com/cloudflare-customer-dpa/) are enough. They are part of its standard contract. They name the laws of Europe and the United States, but not India's |
| 7, leaks | Tell each person affected, and the Board, without delay. Give the Board the details within 72 hours | The [runbook](RUNBOOK.md#9-when-something-breaks) says whom to call the same day | Who writes to the people, and who to the Board |
| 8(3), how long | Keep the details, and the logs, for at least one year | See above. Cloudflare's own logs, which hold no personal details, go within 7 days | See above |
| 9, contact | Publish whom people can ask about their details, and repeat it in every answer | The notice gives an email address and says who answers, once `email:` and `person:` have a value in `site.yaml` | The address, and who answers |
| 10, children | A parent's permission that can be checked | The form is only for adults, who tick a box to say so. ID is checked at the club | Whether the tick box is enough |
| 14, rights | Publish how to make a request, what you need to find the person, and how soon you answer: within 90 days at most | The notice covers all of this, once the number of days is filled in | The number of days. Whether to mention that people can name someone to act for them |
| 15, abroad | Details may leave India, under conditions that the Government can set | The database is in Asia-Pacific. Cloudflare [doesn't offer to keep it in India](https://developers.cloudflare.com/d1/configuration/data-location/) | Whether the notice should say so |
