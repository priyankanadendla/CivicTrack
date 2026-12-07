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

Stop the server with `Ctrl + C`.

## Included features
- Civic dashboard with complaint status counts
- Complaint submission, editing, status updates and deletion
- Department directory and complaint routing field
- Priority and status tracking
- JSON file persistence through a local API
- Responsive browser interface

## Notes
This is a runnable local demonstration/MVP. It is not production-ready: it has no real user authentication, role-based access control, email/SMS integration, or production database. Do not use it for real personal or citizen data. Back up `data.json` before resetting or moving the project.
