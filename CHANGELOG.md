# Changelog

## Next version

### What's new

- Added Cloudflare's visitor counter to the public pages. It uses no cookies, and it stays out of the admin and the private pages.
- The new website is live at johnnyfootballacademy.com.
- Added email sending for forms, replies, invitations and forgotten passwords. It starts once an email account is connected.
- Added what happened to each email to the Forms page: sent, waiting or could not be sent.
- Added a version of the website that runs on Cloudflare, with its own database and picture storage.
- Added a one-time copy of the website's content to its new home. It leaves out cards, attendance and forms.
- Added a setting that shows the example matches, training and events on a test address. They can never show on the real address.
- Added moving admin accounts to the new home. Passwords, phone codes and backup codes stay the same. Fingerprints and faces are set up again.

### Improvements

- Changed the training countdown so its digits drift up and fade as the next one rises in.
- Added the last nine addresses of the old website, so old links lead to the closest new page.
- Updated a part of the upload tool that had a known security problem.
- Added a limit of two days a month for signing in without a card. After that, the person needs their card.
- Added the days each person has left to the "No card" list on the scanning page.
- Added "No card, marked by hand" to the attendance records of anyone signed in without a card.
- Changed a day without the card to count as half in the monthly percentage and the round-up score. The person still shows as present.
- Moved all signing in by name to the scanning page. The admin shows who came, and no longer marks anyone by hand.

### Bug fixes

- Fixed team names and ages hiding behind the photos in the phone menu.
- Fixed the second result being hidden in the Recent results card when there are only two.
- Fixed scores, fixtures, event cards, team names and the bottom links breaking or running off the side on very slim screens.
- Fixed invitation links made in the admin being refused on a private preview.
- Fixed a player being marked absent for a new team's training days from before they moved to it.

## Version 1.1

Released 29 December 2026

### What's new

**1. Elections**

- Added nominations and elections on a private page.
- Added secret voting with JOFA QR cards, one vote for each person.
- Added a results picture to download, with turnout, votes and percentages.

**2. Register**

- Added a separate register page with its own sign-in.
- Added opening hours: two hours before the first training until 8 pm.
- Added an option for owners and admins to open it at any time.
- Added a check before signing anyone out in the first 90 minutes.
- Added automatic sign-out at 8 pm.

**3. Attendance**

- Added a monthly percentage, with days present and absent.
- Added colours: green from 70%, orange from 50%, red below 50%, blue for 100%.
- Added three results: Excellent, Moderate and Needs work.
- Added a message that changes each month.
- Added Players' attendance, where owners and admins open any player's page.
- Added a Best attendance list by month, quarter and year.
- Added four sample players.

**4. Player round-up**

- Added a match-night show of each player's year, with a score out of 100.
- Added sound effects, music that follows the score, and a mute button.
- Added Save my card and Save my video.

**5. Page texts**

- Added editing for headings, lines, buttons, menu, footer text and links.
- Added a live preview before publishing.
- Added undo, and a way back to the original words.

### Improvements

- Biometrics now come first when signing in, with the authenticator code as the fallback.
- Sign-ins now last at least 24 hours without use.
- Passwords can be shown or hidden while typing.
- The attendance page now carries the person's name.
- Attendance starts again each month and keeps the total underneath.
- The register link can be copied from the dashboard.
- Register and Scan cards are now under Administration.
- Times now show as GMT+1.
- Private pages now have long addresses that are hard to guess.
- The preview website now has permanent addresses.

### Bug fixes

- Fixed biometrics not working on the preview links.
- Fixed headings squeezing on short phones.
- Fixed the PIN boxes hiding behind the keypad on sideways phones.
