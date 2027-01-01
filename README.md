# Real Estate Insider

Real estate prospect discovery and website receptionist workspace.

## Website
[Open Real Estate Insider](https://real-estate-insider-studio.wildcape16.chatgpt.site)

## Features
- Google Places Text Search using a user-provided API key
- Prospect scoring, filtering, contact details and CSV import/export
- Configurable receptionist with typed or browser speech input
- Callback date, time and phone capture with confirmation
- Local appointment list and CSV export
- Website iframe embed

## Functional workflow
```mermaid
flowchart TD
 A[Search area or import CSV] --> B[Rank prospects]
 B --> C[Configure receptionist]
 C --> D[Visitor conversation]
 D --> E[Confirm callback]
 E --> F[Local appointment list]
```

## Technical architecture
```mermaid
flowchart LR
 UI[HTML CSS JavaScript] --> API[Google Places API]
 UI --> LS[Browser localStorage]
 UI --> SR[Browser speech recognition]
 UI --> EMB[Embeddable iframe]
```

## Run locally
Serve the dist directory with `python -m http.server 8000 --directory dist` and open http://localhost:8000.

## Integrations and limitations
Enter a Google Places API key in Settings to search live listings. Enable Places API (New), configure key restrictions appropriately, and check Google Cloud billing. Search results can incur charges. Keys stay in memory for the current session. Sample records are illustrative.

The receptionist is a configurable, rule-based prototype. Browser speech recognition depends on browser support and permission and may use a browser vendor's online service. Appointments and settings are stored in the current browser. Embedded visitors do not share a central booking database. Add a secure backend, consent and retention controls, and calendar integration before production use. Website URLs do not automatically scrape business content.

CSV columns are name, address, website, phone, rating and reviews. Only name is required.
