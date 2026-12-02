# GymTrack v2

An offline workout log. Everything is stored on the phone. There are no accounts and nothing goes to the cloud, and the app doesn't load any internet libraries.

## Structure
```
index.html            app shell
css/app.css           the whole design system
js/ui.js              element builder, icons, sheets, toasts, SVG charts
js/store.js           data model, saving, v1 import, streaks/PRs/stats
js/timer.js           session/stopwatch/countdown/rest engine + Timer tab + live bar
js/app.js             navigation, Android back button, boot
js/screens/*.js       Today, Log, Snapshot, Activity, Plan, Progress, Body, Settings
fonts/                Inter (bundled, OFL licence) so the app looks the same offline
sw.js                 offline cache
manifest.webmanifest  install info + icons
```

## 1. Bring over your old data
1. Open the **old** app and go to **Settings → Data Management → Export Data**. Save the `.json` file.
2. Open the **new** app and go to **More → Settings → Backup & restore → Import from file**. Pick that file.

Everything comes across: workouts, swaps, omitted days, measurements, goals, saved workouts, timer sessions and settings.

To back up your current data, open **More → Settings → Backup & restore** and choose **Download backup file** to save a `.json`, or **Copy backup to clipboard**. To restore copied text, paste it into the Restore box and choose **Import pasted text**.

## 2. (Optional) Try it on your laptop
The app needs to be served over http; opening the file directly won't run the offline part. In this folder, run:
```
python -m http.server 8080
```
Then open http://localhost:8080.

## 3. Put it on GitHub and install it on your Android phone (free)
No git or terminal needed — just the GitHub website:
1. github.com → **New repository** → name it `gymtrack` → **Public** → Create.
2. On the empty repo page click **uploading an existing file**, then drag in **everything inside this folder**
   (index.html, sw.js, manifest.webmanifest, .nojekyll, and the css, js, icons folders) → **Commit changes**.
3. Repo **Settings → Pages** → Source: **Deploy from a branch** → Branch: **main**, folder **/ (root)** → Save.
   After about a minute your app is live at `https://<your-username>.github.io/gymtrack/`.
4. Open that link in **Chrome on your phone** → **⋮ → Install app**. It gets its own icon, opens full-screen and works with no internet.
5. In the app: More → Settings → Backup & restore → Import your old v1 export.

**Updating later:** upload the changed files to the repo again (same names overwrite). Open the app on your phone twice — the new version loads on the second open. Your data is not touched by updates.

**Keep backups:** the app lives on the phone, so export a backup now and then (Today shows a reminder).

## 4. Build a real APK (optional, for sharing with friends)
You need Node.js and Android Studio installed. In a new folder next to this one, run:
```
npm init -y
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init GymTrack com.yourname.gymtrack --web-dir www
# copy all files of gymtrack-v2 into ./www
npx cap add android
npx cap open android      # Android Studio → Build → Build APK(s)
```
The APK will be in `android/app/build/outputs/apk/debug/`. Send it to your phone and install it; you'll need to allow "install unknown apps" for that one time.

Note: a PWA and an APK have **separate storage**. Export a backup from one and import it into the other.

## v3 changes (1 Dec 2026)
- **D label (drop set)**: every set row in Log has a small **D** button at the end. Tap to label that set as a drop set, tap again to remove it. It is only a label: volume, PRs, charts and set counts use the weight × reps you typed. Snapshot, Activity and history show it as a small D (e.g. `12×40 D`). Copy does not copy the D.
- **Set types removed**: no warm-up (W) or failure (F) labels any more; old warm-up rows are dropped on load.
- **Splits** (Plan → Weekly split): *Original split* is the built-in default week (what a reset gives you). Importing a v2 backup turns its plan into *Updated split 1* (active). **New split** suggests the next "Updated split N" and lets you start from a blank week or copy any split. **Update split** makes a split active from today; Log and Load workout follow it until you change it. Exercises and history are shared across splits.
- **Reordering** uses ▲ ▼ buttons (Plan editor, and Log reorder mode — long-press a card).
- **Omitted days**: logging a workout clears the omit, and the day counts for your streak.
- **Snapshot table**: smaller numbers, half the side padding, D sets shown as a normal cell with a tiny orange corner D, 5+ sets switch to a denser size, and the date column stays fixed if the table scrolls. The D colour can be changed in Settings → Appearance.
- **Progress additions**: weight at your usual rep count (exercise detail, default chart), progressive overload this week, stalled exercises, drop-set usage, bodyweight vs strength, split comparison (Insights), and volume per muscle per week (Training).
- Backups are now v3; v1 and v2 backups still import. The previous code is in `_backup-v2/`.

## v4 changes (2 Dec 2026)
- **Tick-based exercises**: when you create a new exercise (Plan → a day → Add exercise → type a new name → Create), choose its **Logging type** after the muscle group:
  - **Numerical**: sets × reps, logged with reps and weight, as before.
  - **Tick**: the Plan shows only the number of sets (e.g. `Ab Crunches 3 sets ✓`), and Log shows `Set 1`, `Set 2`, `Set 3`, each with a tick box. Tap a box as you finish each set; when every box is ticked the exercise turns green. The big tick on the card ticks all sets at once (tap again to clear, with Undo).
  - Change an existing exercise's type from the ✎ button in the Plan editor, or More → Settings → exercise library. Past sessions stay exactly as logged.
  - Ticked sets count towards sets, completion, streaks and sets per muscle. They are left out of volume, reps, PRs, e1RM and weight charts.
- **Supersets and giant sets**: in the Plan editor tap **Group exercises**, pick 2 or more exercises, then **Make superset** (2) or **Make giant set** (3+). Groups get letters (A1, A2 …). Move a whole group with the ▲ ▼ on its heading; ▲ ▼ on a member only reorders inside the group. Use **Add to group**, **Remove from group** and **Dissolve** to change it. Works in saved workouts too.
  - Log shows a group heading (`A · Superset`, `1/2 done`) with each exercise's normal card underneath. In reorder mode a group moves as one block.
  - Each exercise still has its own sets, history, PRs and progress, and counts on its own for completion.
  - Snapshot and Activity show the group label above its exercises.
- **Plan edits keep partly logged work**: an exercise with anything typed or ticked is no longer rebuilt when you edit the plan.
- Backups are now **v4**; v1, v2 and v3 backups still import. The previous (v3) code is in `_backup-v3/`. **Export a backup before updating.** An older copy of the app cannot restore a v4 backup, and if you go back to the old code it will not count tick-based days.
