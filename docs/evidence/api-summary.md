# API evidence

Captured by `code/demo-app-ui/scripts/capture-evidence.mjs`. Cookies and tokens are redacted.

| Request | Status | Expected / defect | Raw evidence |
| --- | --- | --- | --- |
| GET /api/claims without a session | 401 | Expected 401 ProblemDetail. | [01-claims-unauthenticated.json](api/01-claims-unauthenticated.json) |
| POST /api/auth/login (claimant) | 200 | Expected 200 with the user profile; auth cookie is set. | [02-login-success.json](api/02-login-success.json) |
| GET /api/claims (claimant) | 200 | Expected 200 array of claim summaries. | [03-claims-list.json](api/03-claims-list.json) |
| POST /api/claims (claimant) | 201 | Expected 201 ClaimResponse. | [04-claim-create-success.json](api/04-claim-create-success.json) |
| GET /api/claims/3fd1376f… (owner) | 200 | Expected 200 full claim. | [05-claim-get-own.json](api/05-claim-get-own.json) |
| POST /api/claims with claimAmount 0 | 400 | Expected 400 ProblemDetail with title "Validation Error". | [06-claim-create-invalid-amount.json](api/06-claim-create-invalid-amount.json) |
| GET /api/claims/3fd1376f… as admin (not the owner) | 500 | DEF-001: expected 403 ProblemDetail, actual 500 because the downstream 403 is wrapped. | [07-claim-get-other-user.json](api/07-claim-get-other-user.json) |
| GET /api/admin/claims as claimant | 403 | DEF-006: expected 403 ProblemDetail (application/problem+json), actual 403 with an empty body and no Content-Type. | [08-admin-claims-forbidden.json](api/08-admin-claims-forbidden.json) |
| GET /api/admin/claims (admin) | 200 | Expected 200 with every claim (75 returned). | [09-admin-claims.json](api/09-admin-claims.json) |
| PATCH /api/admin/claims/{id}/status SUBMITTED → CLOSED | 500 | DEF-004: expected 400 ProblemDetail, actual 500 on the invalid transition. | [10-status-transition-invalid.json](api/10-status-transition-invalid.json) |
| PATCH /api/admin/claims/{id}/status SUBMITTED → UNDER_REVIEW | 200 | Expected 200 with the updated claim. | [11-status-transition-valid.json](api/11-status-transition-valid.json) |
| Dashboard stats cache (two reads after flush) | 200 | DEF-003: cacheHit first=false, second=false (expected true). The cache never serves a hit and is never invalidated on claim creation. | [12-dashboard-cache-never-hits.json](api/12-dashboard-cache-never-hits.json) |
