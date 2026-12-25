# Implementation Notes Before Migrations

These are clarifications identified during the final Phase 1 cross-document review. Apply them in the implementation without changing the approved 14-table ERD or the main Repair Order State Machine unless a concrete database constraint requires a documented adjustment.

1. **Car Owner deactivation:** do not deactivate an Owner while any non-terminal Repair Order exists, including `pending_diagnosis`.
2. **Vehicle ownership changes:** recommended API v1 rule: do not change `owner_id` once the Vehicle has Repair Order history, to avoid unintentionally transferring access to historical records.
3. **Invoice integrity:** every Invoice Item must reference a Repair Item belonging to the same Repair Order as the Invoice. Invoice contents must be based on approved Repair Item snapshots.
4. **Service activation:** remove `is_active` from general Service PATCH fields; use the dedicated activate/deactivate action endpoints.
5. **Cancelled Jobs:** cancellation is a terminal parent Repair Order path. A Repair Order that reaches inspection and completion must have all relevant Jobs in `done` state.

These clarifications do not change the canonical endpoint count of 66.
