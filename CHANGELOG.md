# Changelog

## Version 1.2

Released 31 December 2026

### What's new

**1. The live website**

- The new website is live at johnnyfootballacademy.com, with www leading to it.
- Added new hosting on Cloudflare, with its own database and picture storage.
- Added a visitor counter to the public pages. It uses no cookies, and it stays out of the admin and the private pages.
- Added a note about the counter to the privacy page.

**2. Admin accounts**

- Added moving admin accounts to the new hosting. Passwords, phone codes and backup codes stay the same.
- Fingerprints and faces need to be set up again on the new address.

**3. Emails**

- Added email sending for forms, replies, invitations and forgotten passwords. It starts once an email account is connected.
- Added what happened to each email to the Forms page: sent, waiting or could not be sent.

**4. Days without a card**

- Added a limit of two days a month for signing in without a card. After that, the person needs their card.
- Added the days each person has left to the "No card" list on the scanning page.
- Added "No card, marked by hand" to the attendance records.

### Improvements

- The training countdown now moves smoothly. Each digit drifts up and fades as the next one rises in.
- Links to the old website's pages now lead to the closest new page.
- Example matches, training and events never show on the live website.
- A day without the card now counts as half in the monthly percentage and the round-up score. The person still shows as present.
- All signing in by name is now on the scanning page. The admin shows who came.
- Attendance now follows each player's team on the day, even after they change team.
- Updated a part of the upload tool that had a known security problem.

### Bug fixes

- Fixed team names and ages hiding behind the photos in the phone menu.
- Fixed menu labels touching the edges on slim screens.
- Fixed scores, fixtures, event cards, team names and the bottom links breaking or running off the side on slim screens.
- Fixed the second result being hidden in the Recent results card when there are only two.
- Fixed the smaller results sitting in the middle of the card instead of beside their badges.
- Fixed article pages opening wider than the phone screen.
- Fixed a player being marked absent for a new team's training days from before they moved to it.
- Fixed days marked by hand disappearing from a player's record after a change of team.
- Fixed invitation links made in the admin being refused on a private preview.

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
