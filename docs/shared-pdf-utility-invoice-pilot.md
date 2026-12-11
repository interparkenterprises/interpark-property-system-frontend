# Shared PDF package and Utility Bill Invoice pilot

The frontend owns the source in `packages/pdf`. `@interpark/pdf` exports the design system and invoice input type, plus an explicit browser entry point for Blob rendering and a Node.js entry point for Buffer rendering. The package bundles the existing Inter and STIX font files and the approved masthead images. Browser bundlers resolve the packaged files as assets. Node resolves them from the installed package directory. The frontend's `/pdf-components` route uses the exported production components.

## Local package release

1. Install the frontend lockfile with `npm ci`.
2. Update the package version for each new artifact. From the frontend root run `npm pack ./packages/pdf --pack-destination vendor`. The prepack script emits ESM and TypeScript declarations.
3. Copy that exact archive to the backend's `vendor` directory. Compare the SHA-256 hashes.
4. Run `npm install --save-exact ./vendor/interpark-pdf-<version>.tgz` in each repository, with the React and renderer peers pinned as specified by the package. Review both lockfile changes. CI should run `npm ci` against each lockfile with the archive available at its recorded path.
5. Build the frontend standalone bundle and verify a Node render and a browser render before approving the release artifact.

The pilot pins React 19.2.0 and React-PDF 4.9.2. The backend's React DOM override aligns Prisma Studio's React peer with that baseline. The backend lockfile retains the existing PDFKit and Puppeteer versions for legacy workflows.

For production, publish one immutable version to an approved private npm registry after review. Pin that exact version in both repositories and regenerate both lockfiles against the registry. Supply registry credentials through CI, install using `npm ci`, and confirm the frontend image and backend deployment are built from the same version. Alternatively, the checked-in archive can be used as the release artifact if both deployment build contexts contain it. The current backend dependency engines require Node 22.12 or later, with Prisma allowing the 22.x line from 22.12 or Node 24 and later. Local testing used Node 25.9.0. Verify the actual deployment Node version and clean backend install before enabling the pilot.

## Data and rollout

My Bills and Bill Invoices use the saved Bill Invoice API response. The WhatsApp service loads the corresponding Prisma record and passes the same fields to the shared template. The contract covers the invoice and billing references and dates, tenant/property/unit, utility type and meter readings, consumption/rate, saved subtotal/VAT/grand total/payment/balance/status, property banking fields, and notes. Currency and missing-field presentation come from the existing frontend layout. Billing month uses UTC and the printed issue, bill and due dates use Africa/Nairobi for consistent display in both runtimes.

The legacy WhatsApp invoice displays the saved bank branch code when present. The shared payment instructions include it as an optional row so switching renderers retains that detail.

The existing Puppeteer Utility Bill Invoice renderer is the default. To enable the pilot, set `WHATSAPP_UTILITY_BILL_PDF_RENDERER=react-pdf` and restart the backend after approval. To roll back, unset the variable and restart. The shared renderer is loaded only when the switch applies to a Utility Bill Invoice. Render errors use the existing retry path and stop before upload if the retries are exhausted.

Pilot sends check the saved property's bill-report permission, and the recipient comes from the saved tenant. Resend retains an existing limitation. Its code reads `WhatsAppLog.documentId`, which the schema and send log do not supply. A resend solution needs a separate backend change if resend is a rollout requirement.
