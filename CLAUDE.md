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
