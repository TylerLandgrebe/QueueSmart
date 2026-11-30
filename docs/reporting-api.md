# QueueSmart reporting API

Reporting routes are available to authenticated administrators only. Requests use the same session cookie as the other QueueSmart APIs.

## Report data

`GET /api/reports?from=2026-11-01&to=2026-11-30&serviceId=advising`

All filters are optional. Dates use `YYYY-MM-DD`, are interpreted in UTC, and include both endpoints. `serviceId` must identify an existing service.

The response is `{ "report": { ... } }` with:

- `summary`: distinct customers, participation count, users served, currently waiting, and average wait in minutes.
- `services`: service catalog details for the selected service(s).
- `serviceActivity`: per-service participation and outcome counts, current waiting count, and average served wait.
- `participation`: customer name/email, service, priority, status, joined/ended timestamps, and wait duration.
- `generatedAt` and normalized `filters`.

Wait time is measured from joining until service completion, and averages include served entries only. Canceled entries are reported as `left`. Date filters apply to the entry's `joinedAt` timestamp. Currently waiting counts reflect the matching entries still waiting when the report is generated.

## CSV export

`GET /api/reports/export.csv?from=2026-11-01&to=2026-11-30&serviceId=advising`

Downloads a CSV containing an `overall_summary` row, one `service_summary` row per selected service, and a `participation` row per matching queue entry. Text values are quoted and spreadsheet-formula prefixes are neutralized.

## Errors

- `401`: no valid login session.
- `403`: signed-in account is not an administrator.
- `400`: malformed date, reversed date range, unknown service, or invalid filter type; details are returned under `fields`.

## Demo flow

Sign in with the seeded administrator (`admin@email.com` / `adminPass`), open the report view in the admin UI, choose an optional service/date range, show the customer history and service metrics, then download the CSV and open it in a spreadsheet. A useful demo should include at least one served queue entry so the average wait metric has data.
