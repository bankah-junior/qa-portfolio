# Device and Network Testing Matrix – Ghana Field Context

**Purpose:** Representative test coverage aligned with actual user profiles and field conditions in Ghana.  
**Status:** Draft — to be validated against production analytics (device models, Android versions, network types) and support ticket data before finalizing.

---

## Device tiers

| Tier | User profile | Representative spec | Why this matters |
|---|---|---|---|
| **Low-end Android** | Growers (majority) | Android 10–11 (Go edition or older flagship)<br/>1–2 GB RAM<br/>8–16 GB storage<br/>Small screen (5–5.5")<br/>Brands: Tecno, Infinix, Itel, Samsung A-series (old) | Most growers work with what they can afford. Limited RAM means aggressive backgrounding. Limited storage means photos and cached data compete with WhatsApp and other essential apps. If the app doesn't run here, the majority can't use it. |
| **Mid-range Android** | Field agents, coordinators | Android 12–13<br/>3–4 GB RAM<br/>32–64 GB storage<br/>Camera (8–13 MP) + GPS<br/>Brands: Samsung A-series (recent), Redmi, Realme | Agents drive data collection: photos of produce, GPS stamps for field visits, offline order capture. Camera quality and GPS accuracy matter. This tier must handle multi-hour offline sessions with photo uploads queued. |
| **Desktop browser** | Buyers, internal staff, admins | Chrome / Edge (latest)<br/>Windows 10/11<br/>Safari on macOS (if buyers use Macs) | Buyers review orders, approve payouts, and generate reports from an office. Desktop flow must support bulk actions, keyboard shortcuts, and printing/export. No offline requirement here — assume stable connection. |
| **iOS (optional)** | Urban buyers, premium users | iPhone 11+ / iOS 15+<br/>Safari mobile | Low share in grower segment; possible in buyer segment. Include only if analytics show >5% iOS traffic or if buyer persona confirms. Otherwise deprioritize. |

**Validation checkpoint:** Pull device models and Android versions from Firebase Analytics / Google Analytics / server logs for the last 90 days. If a specific model appears in >10% of sessions, add it explicitly to the low-end or mid-range row.

---

## Network conditions

| Condition | Where / when | Characteristics | Test journeys that must work here |
|---|---|---|---|
| **2G / EDGE** | Rural farms, remote villages | ~50 kbps down<br/>High latency (500–1000 ms)<br/>Packet loss common | Submit harvest record offline → sync when signal returns.<br/>Open app cold start (must not hang waiting for config). |
| **3G** | Most field areas, switching between operators | ~1 Mbps down<br/>300–500 ms latency<br/>Intermittent drops when moving | Add grower profile with photo → upload queues in background.<br/>Navigate product list (images must degrade or lazy-load). |
| **Unstable 4G** | Urban / peri-urban, switching towers | 2–5 Mbps down but frequent drops to 3G or No Service<br/>Latency spikes when switching | Complete multi-step form (grower → crop → payment) with signal dropping mid-flow — progress must not be lost. |
| **Offline (airplane mode)** | Deep rural, deliberate offline work | No signal for hours | Record 10 harvest transactions; take 5 photos; sync when back online.<br/>All records must arrive in order with no duplicates. |
| **Captive portal / blocked** | Public Wi-Fi, mobile credit exhausted | DNS redirects, partial connectivity | App must detect "connected but no internet" and show appropriate status (not "online"). |
| **Expensive data / metered** | All mobile users | Users minimize background data; disable auto-sync | App must respect metered connection flag (Android).<br/>No silent large downloads (config, images) on mobile data without user consent. |

**Validation checkpoint:** Cross-reference network types from server request headers or client telemetry (if instrumented). Confirm split between 2G/3G/4G by region.

---

## Special conditions

Test these on mid-range and low-end Android only (not desktop).

| Condition | Why | Test case |
|---|---|---|
| **Low battery / battery saver** | Growers work full day in field, no charger nearby | App in battery saver mode must still sync when connection available (not wait for full charge).<br/>No wake-locks that drain battery in background. |
| **Low storage (<500 MB free)** | Competing with WhatsApp media, music, other apps | Submit 20 records with photos.<br/>Outbox must handle graceful storage failure (notify user, don't corrupt queue). |
| **App backgrounded / foregrounded** | Incoming call, switching to WhatsApp to confirm price, returning to app | Fill half a form → switch away → return: form state preserved.<br/>Outbox sync continues in background (foreground service or WorkManager). |
| **Screen rotation** | Rare but must not crash or lose form data | Mid-form, rotate device: data persists. |
| **Interrupted by call** | Very common in field | Mid-sync, incoming call: sync resumes after call ends (not silently dropped). |

---

## Coverage map: which journeys on which tiers

| Journey | Low-end Android | Mid-range Android | Desktop | Network condition |
|---|---|---|---|---|
| **Cold start, first login** | ✓ | ✓ | ✓ | 2G, 3G, 4G |
| **Submit harvest record (offline)** | ✓ | ✓ | — | Offline → sync on 3G |
| **Add grower with photo** | ✓ | ✓ | — | 3G, unstable 4G |
| **Record 10 orders, queue sync** | ✓ | ✓ | — | Offline → 2G edge sync |
| **Multi-step checkout / approval flow** | — | ✓ | ✓ | 4G with drops |
| **Buyer reviews dashboard, exports CSV** | — | — | ✓ | Stable broadband |
| **Agent captures GPS + 5 photos, syncs** | — | ✓ | — | 3G → 4G handoff |
| **Background sync while app backgrounded** | ✓ | ✓ | — | 3G, battery saver on |
| **Handle duplicate sync (idempotency check)** | ✓ | ✓ | — | 2G timeout → retry |

---

## Simulation vs. real device strategy

| Method | What it covers | What it misses | When to use |
|---|---|---|---|
| **Chrome DevTools throttling** | Network speed, latency, offline logic | Real device RAM pressure, touch, battery | Daily dev testing, CI smoke tests |
| **Playwright + setOffline()** | Automated offline scenarios, flaky connection | Device-specific rendering, backgrounding | Regression suite for sync flows |
| **Android Studio emulator** | Controlled network + battery + GPS simulation | Real chipset behaviour, heat, actual network switching | Deep debugging, edge-case testing |
| **Real device (lab)** | Actual hardware, backgrounding, rotation, low storage | Real field conditions (heat, glare, hands dirty) | Pre-release validation, support issue repro |
| **Real device (field)** | Heat, sunlight glare, real network switching, how people hold the phone, context interruptions | Expensive; can't repro reliably | Critical journeys only: onboarding, first sync, photo upload. Plan travel once per release cycle. |

**Three deeply tested devices beat twenty shallowly tested.** For each tier, pick one representative model and test every journey in the coverage map. Only add a second device in a tier if analytics show a model-specific crash cluster or support tickets highlight a device family issue (e.g. Samsung's aggressive battery optimizer breaking background sync).

---

## Validation and refinement checklist

Before locking this matrix:

- [ ] Pull device model distribution from analytics (last 90 days).
- [ ] Confirm Android version split; drop any version <5% unless critical user segment.
- [ ] Pull network type telemetry or approximate from region (urban vs. rural user split).
- [ ] Review support tickets for device-specific or network-specific failure patterns.
- [ ] Confirm buyer persona: desktop-first or mobile? Mac or Windows?
- [ ] Check iOS share: if <5% and not in buyer persona, deprioritize.
- [ ] Cross-check storage/RAM assumptions: if analytics show median device has <2 GB, that's your primary tier, not "low-end".

This matrix is a living document. Update every quarter as device share shifts.
