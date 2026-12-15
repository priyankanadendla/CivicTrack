# CivicTrack

Smart Public Issue & Complaint Management System

## Requirements
- Node.js 18 or newer
- npm (included with Node.js)

## Run locally
1. Extract this ZIP.
2. Open PowerShell in the extracted `CivicTrack` folder.
3. Run:

```powershell
npm install
npm start
```

No third-party npm packages are required. The application stores demo records in `data.json` in this project folder and creates it automatically on first launch.

## Open the application
- Frontend: http://localhost:4200
- Health check: http://localhost:4200/api/health
- Analytics: http://localhost:4200/api/analytics/overview
- CSV export: http://localhost:4200/api/complaints/export.csv
- CSV import: POST http://localhost:4200/api/complaints/import with a JSON body containing a `csv` string (maximum 100 records)
- Data integrity audit: http://localhost:4200/api/data/integrity
- Citizen tracking: http://localhost:4200/api/track/CT-1001?citizen=Demo%20Citizen
- Feedback analytics: http://localhost:4200/api/analytics/feedback
- Operations queue: http://localhost:4200/api/operations/queue
- Department workload: http://localhost:4200/api/departments/workload
- Versioned backup download: http://localhost:4200/api/data/backup
- Audit-chain verification: http://localhost:4200/api/audit/verify
- System readiness: http://localhost:4200/api/operations/readiness
- Anonymized report: http://localhost:4200/api/reports/anonymized
- Complaint search: http://localhost:4200/api/complaints/search?q=street&status=In%20Progress&page=1&pageSize=10

Stop the server with `Ctrl + C`.

## Included features
- Civic dashboard with complaint status counts
- Complaint submission, editing, status updates and deletion
- Department directory and complaint routing field
- Priority and status tracking
- JSON file persistence through a local API
- Complaint search API with validated filters, allowlisted sorting and pagination
- Analytics API with status, priority and department breakdowns
- Downloadable CSV export with spreadsheet-formula neutralization
- Validated CSV bulk import (up to 100 complaints) with all-or-nothing validation
- Live dataset-integrity audit endpoint for duplicate IDs/references and invalid relationships
- Baseline browser security headers and static-path traversal protection
- Citizen-facing complaint tracking with reference/name verification and privacy-limited responses
- Resolution feedback with one submission per complaint and aggregate satisfaction metrics
- SLA-aware operations queue with priority ordering
- Department capacity and workload reporting
- Versioned JSON backup downloads
- Tamper-evident SHA-256 audit chain for complaint create/update/delete and feedback/import events
- Dataset, audit and service readiness checks
- Privacy-limited anonymized complaint reports
- Status transition validation and timestamped complaint history
- Responsive browser interface

## Notes
This is a runnable local demonstration/MVP. Citizen tracking uses a reference plus registered name as a basic lookup check, not strong authentication. It is not production-ready: it has no real user authentication, role-based access control, email/SMS delivery, or production database. Do not use it for real personal or citizen data. Back up `data.json` before resetting or moving the project.

## API query options

The read-only `GET /api/complaints/search` endpoint accepts:
- `q`: case-insensitive search across reference, title, description, citizen, area and department
- `status`: Submitted, In Progress, Resolved or Rejected
- `priority`: Low, Medium or High
- `department`: exact department name
- `page`: positive page number (default 1)
- `pageSize`: 1–100 records (default 10)
- `sortBy`: reference, title, area, department, priority or status
- `sortOrder`: asc or desc

Invalid filters and sort options return HTTP 400. Analytics returns aggregate counts only, without citizen details.

## Tests

Run the built-in Node.js test suite with:

```powershell
npm test
```
