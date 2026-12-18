# Material Orders

Holden's custom material order board view. It retrieves packages, call-offs, booking orders and material orders using the authenticated monday SDK. Existing structurally verified Planned and Draft orders can be prepared using the allowlisted planning editor. Demo mode uses synthetic data and makes no live writes.

App ID: 13103504. Initial draft version: 21750471. Host board: 5109882295.
The app refuses live loading on any other board. It does not contain project records, credentials, personal contact data, or API tokens.

## Material order register

Orders opens by default. The project-specific summary shows valid planned/draft orders, orders awaiting booking allocation, verified issued orders (including deliveries), and committed value. Search matches order and call-off references, material, package, booking scope/sub-scope and supplier. Filters include booking allocation, missing supplier award, unpriced plans, reconciliation and lifecycle statuses.

Select any row or its order reference using the keyboard to open the existing planning editor for an editable order, or the details drawer for other orders. Package schedule remains available as a separate tab. Demo access is available in the footer.

Planning edits retain the existing fresh-read, write-allowlist and post-save verification safeguards. Live splitting, consolidation, order creation, issuance and receipts are not enabled by this interface change.

## Initial setup

1. Create a Board View feature in the app's draft version and configure client-side hosting, with read access to boards and associated data.
2. Clone the empty Material-Orders repository and extract the contents of the release archive into its root (including the hidden .github directory).
3. Run the tests (Node.js 22+):
   ```powershell
   node --test .github/tests/*.test.cjs
   node .github/tests/validate-static.cjs
   ```
4. Authenticate the monday apps CLI on your computer using the existing approved token configuration. Do not commit the token.
5. Upload the initial draft using the guarded script:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\Deploy-Initial.ps1
   ```
   The script checks app/version identity and draft status and verifies that the board view feature exists before uploading. It does not promote or deploy to a live version.
6. In the Developer Centre, verify the hosted board view and test it on the Material Orders board using actual end-user permissions. Verify package counts, call-off links, supplier awards, all orders, refresh, and read-only behavior.
7. Commit the source and push to main. Validation runs on pushes and pull requests. The production deployment job stays disabled by default.
8. When the draft has been validated, promote it manually. Confirm the application name shown by `mapps app:list` is exactly `Material-Orders`, and confirm a rollback build exists on the live version. Add the repository Actions secret `MONDAY_API_TOKEN` through GitHub settings (or grant access to the existing organization secret). Set the repository Actions variable `MONDAY_PRODUCTION_ENABLED` to `true` only after these checks. Subsequent main pushes use Holden's existing shared workflow, including production identity verification and backup.

Do not enable the production variable while only a draft exists. The shared workflow expects a unique live version and a recoverable previous build.

## Data

`js/live-data.js` contains the exact board/column reference configuration. It paginates all four boards, checks row ownership and reads classic subitems. A call-off is associated with a package only when the verified relation identifies one package in the correct project. Exact-name candidates are explicitly unverified. Orders with incorrect project/supplier/award/line links, missing amounts, or mismatched totals remain visible for review and are excluded from verified commitments. Actual call-off quantities must be present before allocation can be calculated. Package-to-booking-scope mapping and transactional writes are intentionally deferred.

`js/app.js` is the package schedule, order list, details, and synthetic demo workflow. All actual data resides in memory and is cleared on access failure or a board context change. Demo changes are temporary; returning to live view removes them.

The SDK is the same bundled monday SDK as the existing Supplier Selection repository. The app pins API version 2026-07.

## Release tests

Run `node --test .github/tests/*.test.cjs` and `node .github/tests/validate-static.cjs`. Real hosted user acceptance and layout verification are still required.
