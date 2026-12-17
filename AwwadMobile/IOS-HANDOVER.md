# AwwadMobile — iOS Build & Distribution Handover (Loadly.io)

Handover document for a developer to build the AwwadMobile iOS app, sign it for a
specific device UDID, and publish it on Loadly.io so the owner can install it on iPhone.

---

## 0. العربية (ملخص سريع)

مشروع تطبيق **AwwadMobile** (React Native) يحتاج بناء نسخة iOS موقّعة (signed IPA)
وتوزيعها عبر **loadly.io** حتى يمكن تثبيتها على جهاز iPhone محدد (UDID).

مهم جدًا: موقع **Loadly لا يقوم بالتوقيع**، هو فقط يستضيف/يوزّع التطبيق.
التطبيق المرفوع حاليًا على الصفحة `https://loadly.io/sB5koDpz` **غير موقّع (unsigned)**،
لذلك لا يمكن تثبيته. يجب توقيع الـ IPA أولًا بملف تعريف (provisioning profile) يحتوي على
الـ UDID الخاص بجهاز المالك، ثم رفعه إلى Loadly.

---

## 1. Project facts (already verified from the source)

| Item | Value |
|---|---|
| App name | AwwadMobile |
| Framework | React Native CLI 0.88.1 (NOT Expo), React 19.3.0, New Architecture enabled |
| Bundle identifier | `com.awwadmobile` |
| Current version | `1.0.24` (build 24) |
| Version source of truth | `src/lib/appVersion.ts` (`APP_VERSION`, `APP_VERSION_CODE`) |
| iOS version fields | `ios/AwwadMobile.xcodeproj/project.pbxproj` → `MARKETING_VERSION`, `CURRENT_PROJECT_VERSION` |
| Default API base URL | `https://awwadevents.com/api/v1` (configurable in-app, `src/lib/storage.ts`) |
| Min iOS | defined by RN (`min_ios_version_supported`) — build with a recent Xcode |
| Loadly page (current) | https://loadly.io/sB5koDpz — hosts an **UNSIGNED** 1.0.24 build (10.3 MB) |
| Repo | https://github.com/rajaiawwad-maker/MS (mobile app lives in `AwwadMobile/`) |

> NOTE: There is **no IPA, no provisioning profile, and no signing team** set in the project yet.
> iOS builds require a **Mac with Xcode** — this cannot be produced on Windows.

---

## 2. CRITICAL: Loadly.io does not sign apps

Loadly.io is a **distribution / hosting** service (like Diawi / TestFlight alternative).
Per Loadly's own documentation:

- "Loadly.io accepts **Development, Ad-Hoc, and In-house signed** apps."
- "For Development or Ad-hoc builds, the device's **UDID must be added to the provisioning profile** used to sign the app. Enterprise builds don't require registering UDIDs."
- The page currently shows: *"This build does not include an iOS signature. Request a signed build…"*

Therefore the workflow is: **build → sign with a profile that includes the UDID → upload the SIGNED ipa to Loadly → share the install link.**

### Signing options (owner currently has NO paid Apple account)

| Option | Cost | UDID needed? | Notes |
|---|---|---|---|
| Apple Developer Program (Ad-Hoc) | $99/yr | Yes | Standard path. Register UDID → ad-hoc profile → sign → upload. Up to 100 devices/yr. |
| Apple Developer Enterprise (In-House) | $299/yr | No | Any device; stricter Apple approval. |
| 3rd-party UDID signing service (e.g. Signulous, UDID Registrations, ESign/Scarlet/GBox) | low yearly | Yes | They sign with their certificate that includes your UDID. Confirm they accept an IPA you supply. |
| Free Apple ID + Xcode (personal) | Free | No (device must be connected) | Expires after **7 days**; only for one device, not suitable for Loadly distribution. |

**Recommended for the owner's case:** either subscribe to a paid Apple Developer account, or use a
3rd-party UDID signing service — then upload the signed IPA to Loadly.

---

## 3. Prerequisites (developer machine)

- **macOS** with **Xcode 16+** and Command Line Tools (`xcode-select --install`)
- **Node.js ≥ 22.11** (see `package.json` → `engines`)
- **CocoaPods** (`sudo gem install cocoapods`) and **Ruby/Bundler**
- An **Apple Developer** account (paid) OR a UDID signing service
- The **target device UDID** (see section 8)
- The app repo: `git clone https://github.com/rajaiawwad-maker/MS.git`

---

## 4. Build the iOS app (on the Mac)

```bash
cd MS/AwwadMobile
npm ci                     # exact dependency install
cd ios
pod install                # installs native pods (run after npm ci)
open AwwadMobile.xcworkspace   # ALWAYS open the .xcworkspace, not .xcodeproj
```

In Xcode:
1. Select the **AwwadMobile** target → **Signing & Capabilities**.
2. Set **Team** = the developer's Apple team (or the signing service's instructions).
3. Keep **Bundle Identifier** = `com.awwadmobile` (register it in the Apple portal if ad-hoc).
4. Choose the **Provisioning Profile** that **includes the target UDID** (Ad-Hoc).
5. Scheme = **Release**, device = **Any iOS Device (arm64)**.
6. **Product → Archive**, then **Distribute App → Ad Hoc → Export** → save `AwwadMobile.ipa`.

### Bumping the version (do this together)
- Edit `src/lib/appVersion.ts` (`APP_VERSION`, `APP_VERSION_CODE`).
- Edit `ios/AwwadMobile.xcodeproj/project.pbxproj`: `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION`.
- Keep `CFBundleShortVersionString`/`CFBundleVersion` fed from those (`Info.plist` already uses `$(MARKETING_VERSION)` / `$(CURRENT_PROJECT_VERSION)`).

---

## 5. Signing with a 3rd-party UDID service (no Apple account)

1. Give the service the **single device UDID** (section 8).
2. Obtain their **provisioning profile / certificate** (or use their online signer).
3. Sign the `AwwadMobile.ipa` produced in section 4
   (their tool, or `codesign`/`iOS App Signer` with the provided profile).
4. Verify the signed IPA contains the profile:
   ```bash
   unzip -o AwwadMobile.ipa -d ipa_check
   # look for Payload/AwwadMobile.app/embedded.mobileprovision
   # optional: security cms -D -i ipa_check/Payload/AwwadMobile.app/embedded.mobileprovision
   ```
   Confirm the UDID appears in the profile's `ProvisionedDevices`.

---

## 6. Upload the SIGNED IPA to Loadly.io

1. Log in to https://loadly.io (owner's account/link: https://loadly.io/sB5koDpz).
2. Open the **AwwadMobile** app (or create it) and **upload the signed** `AwwadMobile.ipa`.
3. Replace the existing **unsigned** 1.0.24 build with the signed one.
4. Loadly generates the **install link** and a `manifest.plist` automatically (see section 7) and
   hosts everything over HTTPS.
5. Share the install link / QR code with the owner.

> Loadly auto-generates the OTA manifest, so a hand-made `manifest.plist` is only needed if you
> self-host the IPA elsewhere. A reference template is included: `OTA-manifest.template.plist`.

---

## 7. How OTA installation works (reference)

iOS over-the-air install uses Apple's `itms-services` scheme with a `manifest.plist`:

    itms-services://?action=download-manifest&url=https://<host>/manifest.plist

The manifest points to the HTTPS URL of the `.ipa`, its icon, and metadata (bundle id + version).
Requirements: HTTPS hosting, `manifest.plist` reachable, IPA URL ending in `.ipa`.
See `OTA-manifest.template.plist` in this folder.

---

## 8. The device UDID (target iPhone)

- Placeholder to fill in: **`PASTE_UDID_HERE`** (a valid UDID is a 40-char hex string, or a
  25-char form on newer devices; it must NOT start with `fffffff…`).
- Ways to get it:
  - On a Mac: connect the iPhone → Finder → click the device → click the serial/model line until the UDID shows → copy.
  - Windows: use iTunes device summary (older iTunes), or a UDID web app (Loadly provides one).
  - On device: several Safari "get my UDID" web pages show it.

---

## 9. Install on the iPhone (after a signed build is on Loadly)

1. Open the Loadly install link **in Safari** on the target iPhone.
2. Tap **Install** → confirm. iOS installs in the background.
3. If prompted "Untrusted Enterprise Developer": **Settings → General → VPN & Device Management** →
   tap the developer profile → **Trust**.
4. Launch **AwwadMobile**.
5. In the app, set/confirm the API base URL if needed: `https://awwadevents.com/api/v1`.

---

## 10. Troubleshooting (from Loadly docs)

- **"Unable to Download App"** → expired profile, **UDID not in the profile**, wrong iOS version
  / device family, or a firewall blocking the IPA.
- **Install popup didn't appear** → the App Store version of the app is already installed; delete it first.
- **"Untrusted Enterprise Developer"** → trust the profile (section 9, step 3).
- **Build crashes on other devices** → Xcode Debug builds only the current arch; always archive in **Release**.
- **NSAppTransportSecurity** is `NSAllowsArbitraryLoads = false` (HTTPS only) — production API is HTTPS,
  so this is fine. Only adjust for local http testing.

---

## 11. What the owner must hand to the developer

1. **Repo access** to https://github.com/rajaiawwad-maker/MS (or a ZIP of `AwwadMobile/`).
2. The **target device UDID** (section 8).
3. A **signing route**: paid Apple Developer account credentials, OR a 3rd-party UDID signing service account.
4. **Loadly.io** account access (link https://loadly.io/sB5koDpz) to publish the signed build.

---

## 12. Checklist

- [ ] Developer has macOS + Xcode 16+ and builds `AwwadMobile.xcworkspace` in Release.
- [ ] Bundle id `com.awwadmobile`, version matched to `appVersion.ts`.
- [ ] IPA signed with a profile whose `ProvisionedDevices` **contains the target UDID**.
- [ ] `embedded.mobileprovision` verified inside the IPA.
- [ ] Signed IPA uploaded to Loadly (replacing the current unsigned 1.0.24).
- [ ] Install link opened in Safari on the iPhone → Trust the profile → app launches.
