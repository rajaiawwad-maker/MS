# DJ & RAK Mobile Android APK — Implementation Plan

## Repository Research

**Current state on disk:**
- Backend API v1: 100% complete, 72 routes, delivered & 20/20 AC reviewed. Entry: `api/v1/index.php` front controller at `http://localhost/project/MS/api/v1/`
- Base URL default for phone (LAN): `http://<YOUR-PC-LAN-IP>/project/MS/api/v1`
- Existing helpers: all auth/audit/permissions/i18n work identically from Bearer token; no changes needed.
- Working tree clean, 265 GB free on C:, 219 GB free on D:. Git 2.55 installed.

**Environment check (just run):**
```
Node.js  : ❌ NOT INSTALLED (needed for Expo / React Native)
npm/npx  : ❌ NOT INSTALLED (ships with Node)
Java JDK : ❌ NOT INSTALLED (needed for Android build tools)
ANDROID_HOME : ❌ NOT SET (Android SDK)
Expo CLI : ❌ N/A (npx needs Node)
EAS CLI  : ❌ N/A
Git 2.55 : ✅ OK
```

**Conclusion — we need two things before writing React Native code:**
1. Install toolchain (Node 20 LTS + JDK 17 + Android SDK 34 or **alternatively use Expo EAS cloud build** which ONLY requires Node + Expo account — no Java/SDK needed on this machine).
2. Since EAS build completely eliminates the local JDK/SDK setup requirement, EAS preview build is the **faster path** and is selected as primary; local Gradle assembleDebug is the fallback if EAS is unavailable.

**API coverage already implemented on backend (already verified complete):**
All chosen screens map 1:1 to existing API routes, so no backend changes required. The API surface we'll use:
| Screen group | Routes used |
|---|---|
| Login / Logout / Me | POST /auth/login, GET /auth/me, POST /auth/logout |
| Dashboard | GET /dashboard/stats, GET /dashboard/recent_activity |
| Bookings | GET /bookings, GET /bookings/:id, POST /bookings, PUT /bookings/:id, POST /bookings/:id/cancel, POST /bookings/:id/status, POST /bookings/:id/regenerate_token, GET /bookings/:id/invoice |
| Clients | GET /clients, GET /clients/:id, POST /clients, PUT /clients/:id, DELETE /clients/:id, GET /clients/:id/statement |
| Inventory | GET/PUT/POST/DELETE /categories, /item-types, /inventory, GET /item-types/:id/availability, POST /availability/item-types |
| Calendar | GET /calendar?start=&end=, GET /calendar/download/:id |
| Payments | GET /payments, POST /payments, DELETE /payments/:id |
| Expenses | GET/PUT/POST/DELETE /expense-types, GET/POST/PUT/DELETE /expenses |
| Settings screen | Local storage — Base URL editor + i18n language switcher via GET /i18n/:lang, POST /i18n/set, user logout |

## Files and Modules (to be created — zero changes to existing web/PHP)

All new files live in **isolated subdirectory** `mobile-app/` + 1 new plan file (this one) under `.trae/documents/`. No existing web UI files touched.

**Directory tree that will be created:**
```
mobile-app/
├── package.json                           # Expo SDK 52 / RN 0.76 / expo-router 4 / axios / @react-navigation
├── package-lock.json
├── app.json                               # name=DJ RAK Manager, android.package=com.djrak.manager, android.adaptiveIcon, splash, version=1.0.0
├── eas.json                               # preview profile=android.buildType=apk (debug), production=aab
├── .gitignore                             # node_modules/, .expo/, android/, ios/, *.apk, *.aab
├── babel.config.js                        # expo preset
├── tsconfig.json                          # TypeScript strict
├── app/                                   # file-based routing via expo-router
│   ├── _layout.tsx                        # Stack layout, auth guard, theme wrapper
│   ├── index.tsx                          # Redirect (if logged in → /dashboard else /login)
│   ├── login.tsx                          # Username + password + device_name (optional) → save token AsyncStorage
│   ├── (tabs)/                            # Bottom tab navigation (5 tabs: Home/Bookings/Clients/Inventory/More)
│   │   ├── _layout.tsx                    # Tab.Navigator + FontAwesome icons
│   │   ├── dashboard.tsx                  # 6 KPI cards (bookings/quoted/collected/pending/dj_rak + collection%), recent 8 bookings, top clients, pending payments (pull-to-refresh)
│   │   ├── bookings.tsx                   # Search + filters (date, status), list with status color badges + FAB → /bookings/create
│   │   ├── clients.tsx                    # Search + active filter, client cards, FAB → /clients/create
│   │   ├── inventory.tsx                  # 3 tabs inside (Categories / Item Types / Items), availability badge
│   │   └── more.tsx                       # Settings/Logout/About menu (Calendar, Payments, Expenses shortcuts)
│   ├── bookings/
│   │   ├── [id].tsx                       # Booking detail (items, totals, payments, actions: edit/cancel/status/regenerate token)
│   │   ├── create.tsx                     # New booking (client picker, date from/to, items multi-select with qty, quoted totals, submit POST)
│   │   └── edit.tsx                       # Edit booking (pre-filled)
│   ├── clients/
│   │   ├── [id].tsx                       # Client detail + statement view (summary, recent 10 bookings + payments)
│   │   └── create.tsx                     # Create / edit client
│   ├── inventory/
│   │   ├── categories.tsx
│   │   ├── item-types.tsx
│   │   ├── items.tsx                      # Inventory items list + availability
│   │   └── availability.tsx               # Bulk item-type availability checker
│   ├── calendar.tsx                       # Calendar month view → list bookings by color status, download ICS
│   ├── payments.tsx                       # List + FAB → /payments/create
│   ├── payments/create.tsx                # Create payment (booking picker, amount, method, notes, POST)
│   ├── expenses.tsx                       # List + FAB → /expenses/create
│   ├── expenses/create.tsx                # Create expense (type picker, amount, method, date)
│   └── settings.tsx                       # Base URL editor (text input + "Detect local LAN IP" button), language toggle (AR/EN), About, Logout
├── src/
│   ├── lib/
│   │   ├── api.ts                         # Axios instance + interceptors (Authorization: Bearer, base URL from useLocalStore, 401 → logout)
│   │   ├── storage.ts                     # MMKV/AsyncStorage wrapper (token, user, baseUrl, lang)
│   │   ├── store.ts                       # Zustand store: auth state, baseUrl, user obj, permissions[]
│   │   ├── formatters.ts                  # formatMoney SAR, formatDate YYYY-MM-DD, formatDateTime, bookingStatusColor
│   │   ├── permissions.ts                 # hasPerm(p: string) → boolean from store.permissions
│   │   └── i18n.ts                        # fetch GET /i18n/en, /i18n/ar once per session, t(key) helper
│   ├── types/
│   │   └── index.ts                       # TypeScript interfaces: ApiEnvelope, ApiError, User, Role, Booking, Client, InventoryItem etc (mirror API responses)
│   └── components/
│       ├── KpiCard.tsx                    # 24px bold value + 12px uppercase label, gradient bg (matches web kpi-card)
│       ├── BookingCard.tsx                # Booking list row (status badge, client, date range, quoted)
│       ├── ClientCard.tsx
│       ├── InventoryItemCard.tsx
│       ├── PaymentCard.tsx
│       ├── ExpenseCard.tsx
│       ├── EmptyState.tsx                 # Centered FontAwesome icon + text + refresh button
│       ├── LoadingSpinner.tsx
│       └── Form/                          # Reusable Form inputs with Label + Error message + required
│           ├── TextInput.tsx
│           ├── NumberInput.tsx
│           ├── DateTimePicker.tsx
│           ├── Picker.tsx
│           └── Button.tsx
├── assets/                                # Adaptive icon + splash (Expo default placeholder, customizable later)
│   ├── icon.png
│   └── splash.png
└── MOBILE_INSTALL_GUIDE.md                # How to install APK on phone + set Base URL + first login steps
```

## Implementation Steps (dependency-ordered)

**Step 0 — Prerequisites install (this machine):**
1. Install **Node.js 20 LTS x64** via official installer → add `node` + `npm` to PATH (reboot terminal so it's visible)
2. `npm install -g expo-cli eas-cli` — install Expo and EAS globally
3. **Either (A) EAS cloud build:** run `eas login` (needs free Expo account at expo.dev — create account first if you don't have one; no payment required for free tier EAS preview builds)
   - **OR (B) Local build (slower install):** Install JDK 17 (`winget install Microsoft.OpenJDK.17`), set `JAVA_HOME` env, install Android Studio / SDK Platform 34 + build-tools 34.0.0, set `ANDROID_HOME` → prebuild + `gradlew assembleDebug`
   - Default plan: **(A) EAS cloud build** because it's 30-min install vs 3-hr install

**Step 1 — Initialize Expo project:**
1. `cd c:/xampp/htdocs/project/MS` then `mkdir mobile-app`, cd into it
2. `npx create-expo-app@latest . --template expo-template-blank-typescript@52`
3. Install dependencies: `npx expo install expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar axios zustand @react-native-async-storage/async-storage @react-native-community/datetimepicker @react-native-picker/picker expo-file-system expo-sharing expo-localization`
4. Create `app.json` with android package `com.djrak.manager`, `name="DJ RAK Manager"`, `slug="dj-rak-manager"`, `scheme="djrak"`, version `1.0.0`; set `jsEngine="hermes"`
5. Create `eas.json` with `preview.android.buildType = "apk"`, `preview.distribution = "internal"`; `production.android.buildType = "app-bundle"`; `cli.version = ">= 12.0.0"`
6. Set up file-based routing in `app/` per Files and Modules tree above

**Step 2 — API service + auth/store layer:**
1. Write `src/lib/api.ts`: Axios instance. Read `baseURL` from Zustand store. Request interceptor injects `Authorization: Bearer ${token}`. Response interceptor on `401` → clears token, routes to `/login`. On `422` → populate `errors` map. All responses unwrapped from `{success, message, data, pagination, errors, error_code}` envelope.
2. Write `src/lib/storage.ts`: AsyncStorage persistence wrapper. Keys: `token`, `user`, `baseUrl`, `lang`. Default `baseUrl = "http://192.168.1.100/project/MS/api/v1"` (placeholder until user edits in Settings).
3. Write `src/lib/store.ts`: Zustand store with `auth: {isLoggedIn, token, user, permissions}`, `app: {baseUrl, lang, theme, loading}`, actions `login()`/`logout()`/`setBaseUrl()`/`setLang()`. On app load, hydrate from AsyncStorage; call `GET /auth/me` on mount to validate token; if 401 → logout clean.
4. Write `src/types/index.ts`: all API interfaces (mirror response schema exactly).
5. Write `src/lib/formatters.ts` (matches web helpers).
6. Write `src/lib/i18n.ts` — on first app boot, fetch GET /i18n/:lang, cache dict in memory, `t(key)` helper with fallback to English key. Update UI via store.lang subscriber to reload all translated strings.
7. Write `src/lib/permissions.ts`: `hasPerm(p: string)` → checks if Administrator OR permissions array includes `p`.

**Step 3 — Screens (bottom-up, grouped by route):**
1. **Scaffold layouts:** `app/_layout.tsx` (Stack, auth-guard middleware), `app/(tabs)/_layout.tsx` (5 bottom tabs with FA icons), `app/index.tsx` redirect.
2. **Login Screen (app/login.tsx):** Username + Password TextInput, optional Device Name input (for api_tokens.device_name), Submit button calls POST /auth/login; spinner loading state; error banner for 401/422/429; on success → save token + user + permissions in store, navigate → /dashboard.
3. **Settings Screen (app/settings.tsx):** Section 1 — Base URL: TextInput (current value from store) + "Detect local LAN IP" button (tries common 192.168.x.x via `expo-network` getIpAddressAsync, builds URL prefix `http://<ip>/project/MS/api/v1` and offers to save). Section 2 — Language: toggle EN/AR → POST /i18n/set + refetch dict + apply RTL. Section 3 — About: App name, version 1.0.0, API v1 backend. Section 4 — Danger zone: Logout (POST /auth/logout → clear storage → /login).
4. **Dashboard Screen (app/(tabs)/dashboard.tsx):** 6 KPI cards (2 columns on mobile ≥ 360 dp, 1 col on 320 dp per user responsive preference). Uses GET /dashboard/stats exactly. Then 3 horizontal lists below: Upcoming 8 Bookings, Top 5 Clients, Pending Payments. Pull-to-refresh via RefreshControl.
5. **Bookings List (app/(tabs)/bookings.tsx):** FlatList + SearchBar + Filter chips (All Status, filters date_from/to). FAB blue → `/bookings/create`. Each card: Booking #, client, date_from/date_to, status badge (color-coded per enum), quoted amount. Pull-to-refresh. Pagination via onEndReached (fetch next page).
6. **Booking Detail (app/bookings/[id].tsx):** Header booking # + status badge. Client section (name, phone, email tap-to-call/tap-to-email). Dates, totals (quoted/collected/pending). Tab layout (Items / Payments). Items list (type, qty, rate, line total). Payments list (date, method, amount, who collected). Action buttons (horizontal): Edit, Cancel (alert confirm, requires cancel_bookings perm), Status Picker (6 valid status via modal), Regenerate Confirm Token (returns URL to send customer WhatsApp copyable text). Invoice button → GET invoice → render HTML or share URL.
7. **Booking Create (app/bookings/create.tsx) + Edit (app/bookings/edit.tsx):** Form steps: (1) Client picker (searchable dropdown from GET /clients). (2) Date From + Date To (DateTimePicker). (3) Items picker: fetch GET /inventory with status=Available (or availability bulk check), multi-select with Quantity per item → auto-calc line totals + grand quoted. (4) Notes + Status (default Draft/Quotation). (5) Submit POST → 201 → show Booking # + navigate to /bookings/[new_id]. Edit form pre-fills all fields.
8. **Clients List (app/(tabs)/clients.tsx):** Same FlatList pattern — search bar, Active/All filter chip, FAB → /clients/create. Card: name + phone tap-to-call + bookings_count badge.
9. **Client Detail + Statement (app/clients/[id].tsx):** Header (name, phone, email, address). Three sections: Summary KPI (3 cols: Total Booked / Collected / Pending). Recent 10 Bookings table + Recent 10 Payments table (pull-to-refresh). FAB → Edit Client.
10. **Client Create/Edit (app/clients/create.tsx):** Fields: name*, email, phone*, company, address, notes, active toggle. Validation: required name/phone, email format valid. Save POST/PUT → back.
11. **Inventory Tabs (app/(tabs)/inventory.tsx — 3 inner tabs):**
    - Tab Categories: CRUD list (GET /categories + POST/PUT/DELETE modals)
    - Tab Item Types: CRUD list, each row has "Check Availability" action → /inventory/availability
    - Tab Items: List inventory items (JOIN category + type), status color badge, FAB create
12. **Inventory Availability (app/inventory/availability.tsx):** Date from/to picker, run POST /availability/item-types, show grid with columns Item Type Name / Total Available / Booked Qty / Remaining (colored red if 0).
13. **Calendar Screen (app/calendar.tsx):** Month calendar + list of bookings below, status colored dots per day. Download button per booking row → GET /calendar/download/:id → receives {ical_data} base64 → decode → write temp .ics file → `expo-sharing` share/open-with calendar app.
14. **Payments List (app/payments.tsx):** List (date, booking#, client, method, amount, collected_by). FAB → create.
15. **Payment Create (app/payments/create.tsx):** Booking picker (searchable). Amount, Payment Method picker (enum: Cash/Bank Transfer/Credit Card/Cheque/Other), Notes. Validate booking exists + amount>0. Submit POST → 201 → go list. Delete on long press (swipe or alert confirm).
16. **Expenses List (app/expenses.tsx):** Filter chips date/type. List rows (Type, date, amount, method, ref#). FAB → create.
17. **Expense Create (app/expenses/create.tsx):** Type picker (from GET /expense-types), Amount, Payment Method enum, Date, booking_id (optional), Notes. Validate type exists + amount>0. Submit POST → 201.

**Step 4 — Components shared library (KpiCard, BookingCard, … Button):**
- Build 12 reusable components in `src/components/` matching web visual styles (Bootstrap primary=#007bff, success=#28a745, danger=#dc3545, warning=#ffc107, info=#17a2b8) so branding is identical.
- KpiCard exactly matches reports_bookings.php UI upgrade: 24px bold values, 12px uppercase labels, gradient bg, responsive col.

**Step 5 — Android Build Config:**
1. `eas login` → enter Expo dev credentials
2. `eas build --platform android --profile preview --non-interactive` → builds debug APK on Expo servers (queue time ~5-20 min depending on Expo free tier load)
3. After build completes → EAS returns a download URL for the APK, which we save locally as `mobile-app/builds/dj-rak-manager-v1.0.0-debug.apk` and also copy to project root for convenience.

## Dependencies and Considerations

**Key dependencies (npm package list — Step 1 install step):**
- `expo` ^52, `react-native` 0.76, `expo-router` ^4 — base
- `axios` ^1.7 — HTTP API client
- `zustand` ^5 — minimal state store (lighter than Redux)
- `@react-native-async-storage/async-storage` — persist token/baseUrl
- `expo-network` — detect LAN IP of phone (for "show me my IP so user can set Base URL" helper)
- `@react-native-community/datetimepicker` — Android native date/time pickers
- `@react-native-picker/picker` — native select/picker
- `expo-file-system` + `expo-sharing` — save/open ICS calendar from base64 blob
- `expo-localization` + RTL support for Arabic (auto flip layout when lang=ar)
- `@expo/vector-icons` (ships with Expo) — FontAwesome 5 icons (we already use FA 5.15.4 on web — same icon names)

**Constraints:**
- Base URL **must be editable by user in Settings screen** (cannot hard-code one IP — user's laptop LAN IP changes on different Wi-Fis, user might test from different network).
- First-run: if token empty → user lands on `/login`; if baseUrl empty → Settings screen warning banner with "⚠️ Please set Base URL first (e.g. http://192.168.1.5/project/MS/api/v1) — you can tap Detect LAN IP to auto-fill."
- API CORS is already configured in `api/.htaccess` + `api/v1/index.php` (ACAO: *, ACAH: Authorization,Content-Type,X-Requested-With). Good for mobile.
- **RTL Arabic support:** user profile says bilingual (EN/AR). When store.lang='ar', force `I18nManager.forceRTL(true)` via expo-localization. All list rows mirror correctly.
- **Minimum target SDK:** Expo SDK 52 → Android minSdk 24 (Android 7.0+), targetSdk 34. Supports 99% of active Android devices.
- **APK size:** debug ~35-55 MB (normal for Expo RN apps). Installs on any Android 7+.

## Validation

**Post-code validation (run before submitting APK to user):**
1. `cd mobile-app && npx tsc --noEmit` → TypeScript strict compile clean, 0 errors.
2. `npx expo lint` or `npx eslint app/ src/` → 0 ESLint errors; fix any.
3. `npx expo-doctor` → Expo dependency doctor: all packages compatible, no warnings.
4. **Manual smoke test via Expo Go app on phone (optional, highly recommended):**
   - Install Expo Go on Android device (Play Store). On same Wi-Fi as PC.
   - `npx expo start` → scan QR code → app launches on phone.
   - Walk through all 5 flows: (a) Set Base URL, (b) Login admin/admin123, (c) Dashboard loads KPIs, (d) Bookings list/detail/create/edit/cancel, (e) Clients CRUD, (f) Inventory/Availability, (g) Calendar, (h) Payments, (i) Expenses, (j) Logout.
   - Fix any runtime crashes during these 10 steps.
5. **EAS build success:** `eas build:list --platform android` — latest build status = finished, download URL exists, APK checksum SHA-256 recorded.
6. **First-install test on phone:** Copy APK to phone via USB. Enable Unknown Sources (Android Settings → Apps & Notifications → Special App Access → Install Unknown Apps). Tap APK → Install. Open app → Set Base URL (use `http://<your-WiFi-IPv4>/project/MS/api/v1`) → login admin/admin123 → confirm dashboard loads in < 5 seconds.

## Risks

| Risk | Severity | Handling / Fallback |
|---|---|---|
| EAS free tier build queue long (20+ min wait) | MEDIUM | (a) Wait patiently, or (b) Switch to local build path: prebuild + `gradlew assembleDebug` (install JDK 17 + Android SDK once per machine — documented). |
| User doesn't have Expo account (required for EAS) | LOW | Register at https://expo.dev/signup (free, 30 sec, no card). Document step-by-step. |
| Phone can't reach PC Apache (XAMPP) on LAN | MEDIUM | Diagnostics: (1) Both on same Wi-Fi. (2) Windows Firewall allow port 80 (Apache HTTP). (3) In Settings → Base URL → user must enter `http://<PC-LOCAL-IP>/project/MS/api/v1`, NOT localhost/127.0.0.1 (those are phone loopback!). Provide step-by-step "How to find your PC LAN IP on Windows" in MOBILE_INSTALL_GUIDE.md. |
| Arabic RTL layout breaks specific screens | LOW | Catch all screens in smoke test; wrap with `flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row'` where needed. |
| Android APK blocked by Play Protect on install | LOW | Install via "Install anyway (unsafe)" since debug APK is unsigned by Google. Expected for side-loaded debug builds. |
| First API call returns Network Error (ERR_CLEARTEXT_NOT_PERMITTED for http:// on Android 9+) | MEDIUM | Add `android:usesCleartextTraffic="true"` inside `app.json → expo → android` manifest placeholder. **Already included in plan Step 1 #4.** Critical because user's LAN API is HTTP, not HTTPS. |
| Admin password `admin123` — user might have changed it in DB | LOW | Login screen error banner shows "Incorrect username/password (error_code: invalid_credentials)" so user knows exactly what's wrong, not vague. |
