# TQ Shreds — Data Flow

> Verified against the working tree on 2026-12-01. Diagrams use the Mermaid
> syntax GitHub renders natively.

## 1. One day of logging

```mermaid
flowchart LR
    U["User action on a screen"] --> V["Validate input<br/>src/lib/data/validation.ts"]
    V --> W["Typed data function<br/>src/lib/data/*"]
    W --> X["Parameterised SQL<br/>expo-sqlite"]
    X --> Y[("days / workouts / meals<br/>… schema v3")]
    Y --> Z["Re-read affected rows"]
    Z --> S["Screen state"]
    S --> R["Recomputed totals<br/>src/lib/*.ts"]
```

Every write goes through the same shape: validate, execute inside a transaction
when more than one table is involved, then re-read the affected rows instead of
trusting in-memory copies. Totals are derived on read, never stored.

## 2. SQLite data architecture

```mermaid
erDiagram
    days ||--o{ workouts : "has"
    days ||--o{ meals : "has"
    days ||--o{ water_entries : "has"
    days ||--o{ bodyweight_entries : "has"
    days ||--|| notes : "has"
    workouts ||--o{ workout_exercises : "contains"
    exercises ||--o{ workout_exercises : "used by"
    workout_exercises ||--o{ workout_sets : "contains"
    workout_templates ||--o{ workout_template_exercises : "contains"
    exercises ||--o{ workout_template_exercises : "used by"
    meals ||--o{ meal_items : "contains"
    foods ||--o{ meal_items : "used by"
    days {
        int id PK
        text date UK
    }
    workouts {
        int id PK
        int day_id FK
        text completed_at
    }
    workout_sets {
        int id PK
        int workout_exercise_id FK
        real weight_kg
        int reps
        int completed
    }
    meal_items {
        int id PK
        int meal_id FK
        int food_id FK
        real quantity
    }
```

Fourteen tables in total: `days`, `exercises`, `workouts`, `workout_exercises`,
`workout_sets`, `workout_templates`, `workout_template_exercises`, `foods`,
`meals`, `meal_items`, `water_entries`, `bodyweight_entries`, `notes`,
`app_preferences`. Foreign keys use `ON DELETE CASCADE` down the journal tree and
`ON DELETE RESTRICT` for referenced library rows, so deleting a day cleans up its
meals but never silently deletes a built-in exercise or food.

## 3. Backup flow

Backups are **manual**. The app only stores the timestamp of the last backup and
can tell you one is due after 30 days.

```mermaid
sequenceDiagram
    actor User
    participant S as Settings
    participant B as backup.ts
    participant F as backup-files.ts
    participant DB as SQLite
    User->>S: CREATE BACKUP
    S->>F: writeBackupFile(db, 'manual')
    F->>B: createBackup(db)
    B->>DB: read all journal tables in one transaction
    B-->>F: BackupDocument + FNV-1a checksum
    F->>F: write ".part", verify, rename to final name
    F-->>S: file name + size
    S->>DB: setLastBackupAt(now)
    User->>S: SAVE COPY TO FOLDER
    S->>F: exportBackupToDirectory(db, treeUri)
    F->>B: createBackup(db)
    F->>F: write into the SAF folder chosen by the user
    F-->>S: portable copy written
```

The app-private copy lives in the app's document directory under `backups/` and
is deleted with the app. The SAF copy is written to a folder the user picks, so
it survives uninstall and can live in Downloads or a cloud provider's folder.

## 4. Restore flow

```mermaid
sequenceDiagram
    actor User
    participant S as Settings
    participant F as backup-files.ts
    participant B as backup.ts
    participant DB as SQLite
    User->>S: RESTORE FROM FILE
    S->>F: pickBackupFile()
    F-->>S: uri + file name
    S->>F: loadBackupFromUri(uri)
    F->>B: deserializeBackup(text)
    B->>B: size, JSON, format, schema, checksum, per-table counts
    B-->>S: summary + entry counts
    S->>User: confirm "Replace all journal data?"
    User->>S: confirm
    S->>F: writeBackupFile(db, 'pre_restore')
    F-->>S: safety copy name
    S->>B: restoreBackup(db, document, { mode: 'replace' })
    B->>DB: transaction — clear journal tables, insert, verify
    alt any step fails
        DB-->>B: error
        B->>DB: rollback
        B-->>S: ValidationError
        S->>User: show error, nothing changed
    else success
        B-->>S: restored
        S->>User: restored + safety copy name
    end
```

Key properties, all implemented in `src/lib/backup.ts`:

| Property | Behaviour |
|---|---|
| Format | Versioned JSON (`formatVersion`, `schemaVersion`, `exportedAt`) |
| Integrity | 32-bit **FNV-1a** checksum over the payload — corruption detection only, **not encryption** |
| Validation | Format, schema version, checksum, per-table counts and referential consistency before any write |
| Mode | Replace-only. There is no merge, append or partial restore |
| Safety | A `pre_restore` backup of the current journal is written before data is touched |
| Failure | The restore runs in one transaction and rolls back on error |
| Limits | Serialized files over 20 million characters are rejected before parsing |

Backup documents store exercises by key plus name and category, not by row id,
so a restore still resolves library rows if the local ids differ. Built-in foods
and exercises are never duplicated by a restore.

## 5. Where data can leave the device

Two paths only, and both are user-initiated:

1. **SAVE COPY TO FOLDER** — writes a JSON file to a folder the user selects
   through Android's Storage Access Framework.
2. **The repository link on About** — opens GitHub in a browser.

Nothing else transmits data. There is no analytics, no crash reporting and no
network client in the release build (the `INTERNET` permission is removed by the
release manifest overlay).
