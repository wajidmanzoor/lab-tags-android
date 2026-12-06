# Lab Tags (Android)

Offline Android app for identifying lab mice and rats with tiny 3D-printed Data Matrix tags.

* **Projects.** Each project keeps its own animal records. Scanning the same tag in another project shows that project's record (or offers to register it there).
* **Scan.** Live camera with zoom and torch, read from a photo, type an ID, or use a USB/Bluetooth 2D scanner.
* **Records.** Name, species, strain, sex, DOB, cage, study/group, genotype, plus a dated log with weights.
* **Delete.** "Clear this tag's data" on any record (with Undo). "Delete all tag data in this project" and "Delete project" on the Project tab (type DELETE to confirm).
* **Make tags.** Generates a zip of print-ready STLs (raised, recessed ink-fill, or two-colour inlay), the ID list and print notes, saved to `Downloads/LabTags`. IDs are 6-digit serials that are never reused on the phone.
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

## Install on the phone
Copy the APK to the phone, open it, and allow **Install unknown apps** for your file manager when Android asks. On first scan, allow camera access.

The release APK is signed with a debug key, so it installs directly. Keep using the same build machine for updates: an update signed with a different key needs an uninstall first, and uninstalling erases the records. Save a backup before you do.

## Printing
* **Ear tag (default).** A two-part pierce-and-snap tag: a square code plate with a barbed post on the back, plus a snap cap.
  * Mouse: 3.6 mm square, post Ø0.7 mm, 0.5 mm ear gap, cap Ø2.8 mm.
  * Rat: 4.8 mm square, post Ø0.9 mm, 0.9 mm ear gap, cap Ø3.6 mm.
  * Print in a tough or flexible biocompatible resin. Ink the code wells, then wipe the face with IPA.
  * Pierce the ear, push the post through from the outside, then press the cap on until it clicks.
  * Every batch includes 3 fit-test caps (1/2/3 notches = tight/standard/loose). Test them first.
* **Flat tag, FDM.** 7 mm Data Matrix with a raised code. Use a filament change.
* **Cage tag.** A QR code about 25 mm across.

Print a few and test-scan and test-fit them before tagging animals. Anything worn by an animal needs IACUC and veterinary approval.

## Files
* `app/src/main/assets/www/index.html`: the app (UI, storage, scanning, STL and zip generation)
* `app/src/main/assets/www/lib/`: bwip-js (MIT, barcode encoding), ZXing-js (Apache-2.0, decoding) and manifold-3d (Apache-2.0, solid geometry for the ear tags)
* `app/src/main/java/org/labtags/app/MainActivity.java`: Android shell (WebView, camera permission, file saving)
