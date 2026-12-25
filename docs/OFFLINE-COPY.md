# The offline copy

One zip that shows the whole draft website on a Windows PC, without the internet. The owner downloads it, unzips it and double-clicks. It is for looking at the site, not for visitors.

## When the owner asks for "the offline copy"

Make a new one this way every time, with the next version number, and give the link first. That is the owner's standing wish.

1. **Look on GitHub whether the repository is private.** The copy holds words that the lawyer hasn't approved. While the repository is public, don't push the zip: send it as a file, and say why there is no link.
2. **Find the version number.** It is one more than the newest in `downloads/offline-versions.md` on the branch `downloads`. Version 1 was made by an earlier session, and its code never reached GitHub.
3. **Commit everything**, and see `npm run check`, `npm test` and `npm run build` pass.
4. **Make it**, here version 3: `npm run offline-copy -- 3`. This builds the draft, packs the zip, unpacks that same zip into an empty folder, checks it and opens it in a browser. It stops when something is wrong. The last lines say the version, the date in India, the commit and where the zip is.
5. **Put it on the branch `downloads`**, in the folder `downloads/`. Keep only the newest zip, and take the old one away in the same commit. Add a line at the top of `offline-versions.md`: version, date, commit, what changed. The commit is called "Offline copy v3 (05-01-2027)". Push it. Never merge this branch, and never open a pull request for it.
6. **Send this message**, and then the zip as a file too. Say in one line what changed, and what was not tried.

```text
https://github.com/4ptech2/dad-website/raw/downloads/downloads/MeridianNineMindsports-Offline-v3-05-01-2027.zip
This is version 3, built 05-01-2027.

1. Close the black window if it's open.
2. Delete the old MeridianNineMindsports-Offline folder.
3. Right-click the zip, choose Extract All…, then Extract.
4. Double-click Start Meridian Nine Mindsports (Windows).
5. If the browser doesn't open by itself, open Chrome, Edge or Firefox and type localhost:5190.
   Internet Explorer can't show it.

The link needs your GitHub sign-in. Please don't share the zip: the lawyer hasn't approved its words yet.
```

## What is different from the website

| Part | In the copy |
|---|---|
| Pages | The whole site, whatever the mode. Every page says "Draft for review", and open questions show in orange. |
| Form | It checks what people type, then says "This offline copy can’t save entries." It sends nothing and keeps nothing, even with JavaScript switched off. |
| Under the form | Two links that the website doesn't have, to the page after joining and to the page for a wrong address. Nothing else leads to them. |
| Links | `/faq` becomes `/faq.html`, because the small servers only answer to the exact names of files. |
| Left out | The admin, the bot check, visitor counts, the pixel, the videos, and the files for search engines and Cloudflare. |
| Password | None. The owner chose that, so anyone who has the zip can read it. |

## The PC it has to run on

Expect an old Windows with no Node.js, no Python and no default browser. Then PowerShell runs the copy, perhaps as old as version 2, and `serve.ps1` may only use what that version knows. The browser is Chrome or Edge 109, Firefox 115, or newer.

Port 5190 is this copy's own. The owner's other offline copies use 5180 to 5183.

## How it is made

| File | What it does |
|---|---|
| `offline/make.ts` | The command above, from start to finish |
| `offline/app-folder.ts` | Takes the pages and only what they use, changes the links, and names everything that would need the internet |
| `offline/make-offline-copy.sh` | Packs the zip |
| `offline/launcher/` | What the owner double-clicks, and three small servers. The first one that the PC can run is used: Node.js, Python or PowerShell |
| `offline/copy.ts` and `offline/pages.ts` | The checks of the finished zip |
| `offline/check.ts` | Runs those checks on any zip: `node offline/check.ts <zip>` |

The launcher and the packing script come from the owner's own recipe. These things were changed for this website:

- There is no password page.
- All three servers know five more kinds of files: `.avif`, `.webp`, `.mp4`, `.vtt` and `.txt`.
- The Python server answers several connections at once. Browsers open some before they need them, and one of those used to hold up the page for good.

## What has been tried

| What | Where |
|---|---|
| Every page and link, the form, and that nothing asks for the internet | Today's Chromium, each time a copy is made. Chromium 109 and Firefox 115 on 25 December 2026. |
| The Node.js and Python servers | Each time a copy is made, on Linux |
| The PowerShell server | On Linux too, with PowerShell 7 and only the slashes in its folder names changed. GitHub does this for every pull request. |

**Not tried:** the double-click itself, any server on Windows, PowerShell 2, and Edge.

GitHub makes and checks a copy for every pull request, and throws it away again. To look at another browser, such as Chromium 109, start the check with its address: `CHROME=<path> node offline/check.ts <zip>`.
