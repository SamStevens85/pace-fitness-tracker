PACE — PERSONAL FITNESS TRACKER (UPDATED)
=========================================
A private, mobile-first iPhone web app with no paid libraries or subscription.

YOUR TRACKER
- Steps per day (editable minimum target).
- Water in ml per day (editable minimum target).
- Calories consumed in kcal (at or BELOW editable daily maximum).
- Protein in g (at or ABOVE editable daily minimum).
- Gym sessions: count per day, compared with editable weekly target (Mon–Sun).
- Cardio sessions: count per day, no target.
- Daily walk: total minutes, at or ABOVE editable daily minimum (20 minutes by default).
- Weight in kg, with optional weight goal and history.
- Eight optional body measurements in centimetres: left arm, right arm, bust, under bust, stomach, hips, left leg, right leg. Progress shows monthly changes: latest value in each calendar month and difference from previous recorded month. Select any body measurement under Progress > Metric to view its 12-month trend. You can record these on any date; no need to measure every day.
- Notes, weekly and monthly summaries, daily metric charts, gym attendance history, and export/restore.

EXISTING PACE USERS — IMPORTANT
- Back up your current data first: existing app > Goals > Export backup (.json) and save the file somewhere safe.
- Publish the UPDATED files to the SAME GitHub Pages repository/location as the original app, replacing the old files. Keep opening the same Home Screen icon and same address. Pace keeps the original local-storage key so existing entries and targets remain in place; new fields default to unrecorded/zero where appropriate.
- If existing entries do not appear, use Goals > Restore backup and select your backup. Both original v1 and updated v2 Pace .json files can be imported.
- Do not delete the installed Home Screen app or clear Safari website data until you have backed up and checked the updated version.

START USING IT ON YOUR IPHONE (FREE HOSTING)
1. Extract the ZIP on a computer. Keep the files and icons folder together.
2. Create a free GitHub account if needed: https://github.com/
3. Create a PUBLIC repository, e.g. "pace-fitness". NEVER upload personal tracker data, .json backups or .csv exports there.
4. Upload all files in this ZIP to the repository root, including the icons folder; commit the changes. For an existing Pace repository, overwrite the existing files. GitHub's web uploader may not replace files in bulk; GitHub Desktop or uploading edited files individually can be easier.
5. In Settings > Pages, select Deploy from a branch > main > / (root), then Save.
6. After publishing, open the URL shown under Pages (typically https://YOURNAME.github.io/pace-fitness/) in SAFARI on iPhone.
7. Tap Share > Add to Home Screen > Add; choose Open as Web App if iOS offers that option. Launch Pace from the icon.
8. Enter daily totals in Daily log and save. Record gym details separately in Hevy; Pace just counts attendance. Body measurements are optional and measured in cm.

DATA AND PRIVACY
- Personal entries are only stored locally within this app/browser on the iPhone, not in the public GitHub repository.
- No cross-device sync, no automatic Apple Health/MyFitnessPal/Hevy imports, no account or App Store download.
- Export JSON backups regularly (Goals & data), save in Files/iCloud Drive; browser data can be cleared or lost. CSV is for spreadsheets and cannot be imported back into Pace.
- Use the exact same Home Screen icon/address after updating to retain your entries; a different browser or origin can have separate storage.
- Blank numeric fields and measurements mean not recorded, not zero. Gym/cardio counts default to zero on a saved daily entry. Missing walk minutes do not count as failing the daily walk goal.
- Measurements are stored with their original entry dates. Calendar-month summaries use the last recorded value per body area in that month and compare to the last value from any earlier recorded month. A dash means not enough history.
- The Week/Month period controls affect daily summaries; measurement trends always show monthly values over the last 12 months ending at the selected period's month.
- Offline access works after the first successful online visit. Reopen while online after publishing an update to refresh the app's assets.

LOCAL PREVIEW
From the unzipped folder, run: python3 -m http.server 8000
Visit http://localhost:8000 on a computer browser for testing. file:// opening does not offer the full install/offline experience.

COST
The app uses standard HTML/CSS/JavaScript without paid dependencies. GitHub Pages currently offers free static hosting from public repositories subject to its terms. No Glide subscription.
