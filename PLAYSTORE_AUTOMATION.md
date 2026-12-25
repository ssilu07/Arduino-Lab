# 🚀 Google Play Store Automation Guide — ArduinoLab 3D (`com.royals.arduinolab3d`)

Play Store release automation is configured for **both 1-click local deployment** and **GitHub Actions CI/CD**.

- **Package ID:** `com.royals.arduinolab3d`
- **Service Account:** `playstore-deployer@education-quotes-610b5.iam.gserviceaccount.com` (verified live against Play Console API)
- **Release Notes File:** `distribution/whatsnew/whatsnew-en-US`

---

## ⚡ 1. Local 1-Click Play Store Automation

All commands automatically detect Java (Android Studio JBR), Android SDK, and the Play Service Account key:

```bash
# Check live Play Console status (tracks, bundles, listings)
npm run play:status

# Build signed Android App Bundle (.aab) + verify signature locally
npm run android:bundle

# 1-Click Deploy to Internal Testing (auto-bumps versionCode -> builds -> signs -> uploads)
npm run play:deploy:internal

# 1-Click Deploy to Production (auto-bumps versionCode -> builds -> signs -> uploads)
npm run play:deploy:prod

# Sync en-US Play Store title, short & full description from PLAY_STORE_LISTING.md
npm run play:sync-listing
```

### Advanced CLI Options (`scripts/deploy_playstore.py`)
```bash
# Dry-run validation without committing to Play Store
python scripts/deploy_playstore.py deploy --track internal --dry-run

# Staged rollout (10% of production users)
python scripts/deploy_playstore.py deploy --track production --status inProgress --user-fraction 0.1

# Custom version override
python scripts/deploy_playstore.py deploy --track beta --version-code 5 --version-name 1.0.4
```

---

## 🤖 2. GitHub Actions CI/CD Pipeline

Workflow file: `.github/workflows/deploy-playstore.yml`

- **Auto-Deploy on Push:** Pushing code to `main` builds the web app, syncs Capacitor Android, builds & verifies a signed `.aab`, uploads build artifacts, and deploys to the Play Store **internal testing** track. Tests run first; a failing test stops the release. Set the repository variable `PLAY_TRACK` to change the track.
- **Manual Dispatch:** Go to **Actions → Build & Deploy ArduinoLab 3D to Google Play Store → Run workflow** to pick track (`production` / `beta` / `alpha` / `internal`), status (`completed` / `draft` / `inProgress` / `halted`), staged rollout fraction, or custom version.

### Required GitHub Repository Secrets
Add these in **GitHub Repo → Settings → Secrets and variables → Actions**:

| Secret Name | Value |
|---|---|
| `PLAY_STORE_JSON_KEY` | Full JSON contents of `play-service-account.json` |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded contents of `arduinolab3d.jks` |
| `KEYSTORE_PASSWORD` | Keystore password |
| `KEY_ALIAS` | `key0` |
| `KEY_PASSWORD` | Key password |
