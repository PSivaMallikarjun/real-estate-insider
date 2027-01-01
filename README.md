# Real Estate Insider

Private real estate prospect workspaces and an embeddable callback receptionist.

**Website** [Open Real Estate Insider](https://real-estate-insider-studio.wildcape16.chatgpt.site)

## Features
- Email/password registration, login, logout, password change and account deletion
- Per-account prospect directory, scoring, CSV import/export and appointments
- Google Places Text Search using each user's own API key in Settings
- Configurable receptionist, browser speech input and an embeddable callback widget
- Shared server-side appointment inbox for each account

## Functional workflow
```mermaid
flowchart TD
 A[Register or sign in] --> B[Add Places API key]
 B --> C[Search or import prospects]
 C --> D[Review priorities]
 D --> E[Configure receptionist]
 E --> F[Embed widget]
 F --> G[Visitor confirms callback]
 G --> H[Private appointment inbox]
```

## Technical architecture
```mermaid
flowchart LR
 UI[Browser editor] --> API[Cloudflare Worker API]
 API --> DB[(D1 accounts and workspaces)]
 UI --> PL[Google Places API]
 W[Embedded widget] --> API
```

## Setup
Run `node scripts/build.mjs` to build the Worker and copy SQL migrations. Sites provisions the `DB` D1 binding declared in `.openai/hosting.json` and applies the migrations. Local execution requires a Cloudflare Worker runtime with a D1 binding and the SQL in `drizzle/`.

Each user supplies a Google Places API (New) key in Settings. Search requests can incur Google Cloud charges. Restrict the key to the appropriate API and website referrers where supported. The key stays in browser memory and must be re-entered after reload or sign-in. No key is shared with other accounts or stored in D1.

Passwords are hashed with salted PBKDF2-SHA256. Sessions use secure HttpOnly cookies. Registration does not verify email ownership and there is no password recovery flow. Use a unique password. The receptionist uses rule-based responses; speech recognition depends on browser support and permissions and may use an online browser service. Public widgets receive only configured public business information and submit confirmed callbacks to the owner's inbox. Sample prospects are illustrative.
