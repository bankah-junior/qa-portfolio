# Offline-First Sync Flow

Drawn from memory after lessons 1–2. Each diagram marks where a failure mode lives.

---

## 1. The happy path

```mermaid
sequenceDiagram
    actor User
    participant Local as Local Storage<br/>(phone)
    participant Outbox as Outbox Queue<br/>(phone)
    participant Sync as Sync Engine<br/>(phone)
    participant API as Server API
    participant DB as Server DB

    User->>Local: Tap Save
    Note over Local: Written immediately.<br/>Works with no signal.
    Local->>Outbox: Add record +<br/>idempotency key (UUID)
    Note over Outbox: Key created on device,<br/>travels with every retry.

    Note over Sync: Device comes online
    Sync->>API: POST /sync  {key: "7f3c…", data: …}
    API->>DB: INSERT if key not seen before
    DB-->>API: OK (or "already stored")
    API-->>Sync: 200 OK
    Sync->>Outbox: Mark item synced,<br/>remove from queue
    Sync->>Local: Update local record<br/>status = "synced"

    Note over API: Server-side changes
    API->>Sync: Push / pull delta
    Sync->>Local: Apply server updates,<br/>resolve conflicts
```

---

## 2. Where each failure mode lives

```mermaid
flowchart TD
    A([User taps Save]) --> B[Write to Local Storage]

    B -->|"⚠️ F8: Validation skipped\nOffline path may skip\nrules enforced online"| B
    B --> C[Add to Outbox\nwith idempotency key]

    C -->|"⚠️ F5: Order of operations\nCreate → edit → delete must\nreach server in sequence"| C
    C -->|"⚠️ F6: Timestamps\nDevice clock wrong or\ndifferent timezone"| C

    C --> D{Device online?}
    D -- No --> D
    D -- Yes --> E[Sync sends POST to API]

    E -->|"⚠️ F3: Misleading status\nUI says 'Submitted' before\nserver confirms"| E
    E -->|"⚠️ F9: Stale reference data\nPrices / lists cached\nlast week used silently"| E

    E --> F{Request reaches server?}

    F -- "Yes — server saves" --> G[Server responds OK]
    F -- "No — timeout / signal drop" --> H["⚠️ F1: Duplicate on retry\nSync retries; server must\ncheck idempotency key\nor saves record twice"]
    H --> E

    G --> I[Sync marks item synced\nRemoves from outbox]

    F -- "Partial — signal drops mid-flight" --> J["⚠️ F2: Silent data loss\nRecord never confirmed;\noutbox may clear anyway"]
    J --> K([Record lost silently])

    F -- "Photo upload at 60%" --> L["⚠️ F7: Interrupted upload\nResume, retry or restart?\nOrphan record on server?"]
    L --> E

    I --> M[Pull server delta]
    M --> N{Conflict?}
    N -- No --> O([Local record up to date])
    N -- "Yes — same record edited\non two devices offline" --> P["⚠️ F4: Conflict\nWhich version wins?\nIs anything lost silently?"]
    P --> O
```

---

## 3. Failure mode reference

| # | Failure | Where in the flow | How to test |
|---|---|---|---|
| F1 | **Duplicate on retry** | Between Sync → API, when no idempotency check | Lose signal immediately after tapping submit; re-sync; check server record count |
| F2 | **Silent data loss** | Server saves but confirmation lost; or outbox cleared early | Kill app mid-sync; clear cache; check server for the record |
| F3 | **Misleading status** | UI updates before server confirms | Submit offline; read the status label — does it say "saved, will sync" or falsely "submitted"? |
| F4 | **Conflict** | Pull/merge step after both devices sync | Edit same grower record on two devices offline; sync both; inspect which value is on server |
| F5 | **Order of operations** | Outbox queue ordering | Create → edit → delete offline; sync; verify server applied them in sequence |
| F6 | **Timestamps** | Record written to outbox | Set device clock wrong; sync; check whether "recorded at" is device time or server time |
| F7 | **Interrupted upload** | Photo/file upload mid-flight | Start a photo upload; drop signal at ~60%; restore signal; check for orphan or corrupt record |
| F8 | **Validation skipped** | Local write, before outbox | Submit a record offline that would fail online validation (e.g. empty required field); sync; check server |
| F9 | **Stale reference data** | Sync engine reading local cache | Use app offline a week after last sync; submit with old price/crop list; check what value reaches server |

---

## 4. The idempotency key — the single most important concept

```mermaid
sequenceDiagram
    participant Phone
    participant API

    Phone->>API: POST {key: "7f3c…", grower_id: 42, kg: 10}
    Note over API: Stores record. Logs key "7f3c…".
    API-->>Phone: 200 OK

    Note over Phone: Signal drops before OK arrives.
    Phone->>API: POST {key: "7f3c…", grower_id: 42, kg: 10}
    Note over API: Key "7f3c…" already seen.<br/>Returns OK without saving again.
    API-->>Phone: 200 OK (idempotent — no duplicate)
```

**The key is created on the device at the moment the user saves** — not at sync time. If the app creates the key at sync time, a crash between save and sync loses it and the protection breaks.

**Ask in every offline feature review:**
- Where is the idempotency key created?
- Is it stored with the outbox record, not generated fresh on each retry?
- Does the server's deduplication table have an expiry? (Keys kept forever = safe; keys expired after 24 h = duplicates possible on delayed sync.)
