# Gagur

Offline Android app for identifying lab mice with tiny 3D-printed snap-on ear tags.

* **Projects.** Each project keeps its own animal records. Scanning the same tag in another project shows that project's record (or offers to register it there).
* **Scan.** Live camera with zoom and torch, read from a photo, type an ID, or use a USB/Bluetooth 2D scanner.
* **View and Edit modes.** In View mode a scan shows the animal's card, read only. In Edit mode a scan opens the record to edit, or registers a new tag.
* **Records.** Name, species (free text), strain, sex, coat colour, weight, date of birth, date tagged, tagged ear, cage, study/group, genotype, status (active or ended), description, plus a dated log. A weight in the log updates the current weight. The card shows age and a weight trend.
* **Delete.** "Clear this tag's data" on any record (with Undo). "Delete all tag data in this project" and "Delete project" on the Project tab (type DELETE to confirm).
* **Make tags.** Generates a zip of print-ready mouse ear tags and snap caps (STL), the ID list and print notes, saved to `Downloads/Gagur`. IDs are 6-digit serials that are never reused on the phone.
* **Offline.** No account, no server. Every web request is answered inside the app, so data never leaves the phone. Use Save backup / Restore backup on the Project tab.

## Build the APK

### Option A: GitHub (no Android tools needed)
1. Create a new **private** repository on GitHub and upload this folder's contents (including the `.github` folder).
2. Open the repo's **Actions** tab. The "Build APK" workflow runs on every push (or press **Run workflow**).
3. When it finishes (about 5 minutes), download the **LabTags-apk** artifact and unzip it to get `app-release.apk`.

### Option B: Android Studio
1. Install Android Studio, then choose **File > Open** and select this folder.
2. Let Gradle sync finish. It downloads the Android SDK pieces on the first run.
3. Choose **Build > Build App Bundle(s) / APK(s) > Build APK(s)**. The APK is in `app/build/outputs/apk/`.
   From a terminal: `./gradlew assembleRelease` gives `app/build/outputs/apk/release/app-release.apk`.

## Permanent signing key (do this once, before you store real data)
Android only installs an update over an existing app when both are signed with the same key. Without a permanent key, each GitHub build gets a new key, and updating means backup, uninstall, install, restore.

1. On any computer with Java, run:
   `keytool -genkeypair -keystore release.jks -storetype PKCS12 -alias labtags -keyalg RSA -keysize 3072 -validity 36500 -dname "CN=Lab Tags"`
   Choose a password when asked. Use the same one for the key.
2. Base64-encode it: `base64 -w0 release.jks > ks.txt` (on macOS: `base64 -i release.jks -o ks.txt`).
3. In the repo, go to **Settings > Secrets and variables > Actions > New repository secret**, and add:
   * `LABTAGS_KEYSTORE_B64`: the contents of ks.txt
   * `LABTAGS_KEY_PASSWORD`: the password
4. Keep release.jks and the password somewhere safe. Never commit them.

The next build is signed with this key. Install it once, uninstalling the earlier test build first. Every later update then installs over it.

## Install on the phone
Copy the APK to the phone, open it, and allow **Install unknown apps** for your file manager when Android asks. On first scan, allow camera access.

The release APK is signed with a debug key, so it installs directly. Keep using the same build machine for updates: an update signed with a different key needs an uninstall first, and uninstalling erases the records. Save a backup before you do.

## Printing
The app makes one tag type: the **mouse ear tag**. It's a 3.6 × 3.6 × 0.8 mm code plate with rounded corners and edges, a Ø0.7 mm barbed post, a 0.5 mm ear gap, and a Ø2.8 mm snap cap.
* Print in a tough or flexible biocompatible resin on a resin printer (SLA/MSLA/DLP). Ink the code wells, then wipe the face with IPA.
* Pierce the ear, push the post through from the outside, then press the cap on until it clicks.
* Every batch includes 3 fit-test caps (1/2/3 notches = tight/standard/loose). Test them first.
* `print-files/` holds a ready batch of 20 (IDs 100001–100020) with instructions for the print lab. The app produces byte-identical files for the same IDs.

Anything worn by an animal needs IACUC and veterinary approval.

## Files
* `app/src/main/assets/www/index.html`: the app (screens, storage, scanning, tag files)
* `app/src/main/assets/www/lib/tagcore.js`, `eartag.js`: tag code and ear-tag geometry
* `app/src/main/assets/www/lib/nunito.woff2`: Nunito font (SIL Open Font License)
* `app/src/main/assets/www/lib/`: bwip-js (MIT, barcode encoding), ZXing-js (Apache-2.0, decoding) and manifold-3d (Apache-2.0, solid geometry for the ear tags)
* `app/src/main/java/org/labtags/app/MainActivity.java`: Android shell (WebView, camera permission, file saving)
