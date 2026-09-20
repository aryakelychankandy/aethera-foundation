# Aethera: transparent donation platform

Donate, follow the money, see the impact, follow a child's journey, hold the proof.

Built with React, Vite and React Router. No backend is required to run it: in demo mode the data lives in your
browser and payments and ledger anchoring are simulated.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve the production build
```

Requires Node 18 or newer. `vercel.json` contains the single-page-app rewrite for Vercel; any static host needs the
same "serve index.html for unknown paths" rule.

## Demo accounts (password `demo1234`)

| Role | Email | What it can do |
| --- | --- | --- |
| Donor | `priya@example.com` | Dashboard, donations, certificates, deliveries |
| Foundation maker | `maker@aethera.org` | Logs fund use, milestones, deliveries, beneficiaries, causes |
| Foundation checker | `checker@aethera.org` | Everything a maker can, plus approves or rejects fund use |

Sessions are per browser tab, so you can keep the console open in one tab and a donor in another. Update a delivery
in the console and the donor's tracking page changes live.

Failed-payment demo: in the donation flow choose UPI and enter an ID containing "fail".

## Design

- `src/styles/base.css` is the uploaded landing page's CSS, copied unchanged. Do not edit it.
- `src/styles/components.css` extends the same tokens (white, black, #6F6F6F), the same two typefaces
  (Instrument Serif, Inter), the same pill buttons, flat bordered surfaces and fade-rise motion to every other page.
- The landing hero (`src/pages/Landing.jsx`) is a 1:1 port of the uploaded HTML, including the background video's
  fade in, fade out and manual loop. Only the words changed.
- Small additions to your original: a Menu button below 768px (the original hides the links there) and a quiet
  sign-in/sign-out link in the nav.
- The background video is loaded from the CloudFront URL in your HTML, so it needs internet.

## What is where

| Requirement | Location |
| --- | --- |
| Landing | `pages/Landing.jsx` |
| Causes, beneficiary profiles | `pages/Explore.jsx`, `CauseDetail.jsx`, `BeneficiaryDetail.jsx` |
| Donation flow (details, Zoho Payments) | `pages/Donate.jsx`, `services/paymentGateway.js` |
| Donor dashboard, titles | `pages/Dashboard.jsx`, `store/selectors.js` (`titleForAmount`) |
| Where did my money go | `pages/DonationDetail.jsx`, `store/selectors.js` (`allocate`) |
| Certificates (QR, print to PDF) | `pages/Certificate.jsx` |
| Verification | `pages/Verify.jsx`, `services/ledger.js` |
| Public transparency | `pages/Transparency.jsx` |
| Milestones and timeline | `components/domain.jsx` (`Timeline`), `pages/admin/AdminMilestones.jsx` |
| Delivery tracking | `pages/Track.jsx`, `pages/admin/AdminDeliveries.jsx` |
| Console: collection dashboard | `pages/admin/AdminOverview.jsx` |
| Console: maker-checker | `AdminUtilization.jsx`, `AdminApprovals.jsx`, `store/store.js` |
| Console: ledger | `pages/admin/AdminLedger.jsx` |

Accounting: `collected` (captured donations), `utilized` (approved entries), `reserved` (entries awaiting a checker),
`available = collected - utilized - reserved`. A fund can never be over-spent. "Where did my money go" matches each
donation to approved spend first-in, first-out.

## Privacy invariant

Only fingerprints and pointers go on the ledger. `services/ledger.js` builds a minimal payload per record type (IDs,
amounts, a pseudonymous donor reference, document digests), hashes it with SHA-256, and never includes names, contact
details or files. Public verification shows a donor's name and amount only to that donor and to the foundation.

## What is simulated in demo mode

`DEMO_MODE` in `src/config/app.js` is `true`. Then:

- Data is stored in `localStorage` (about 5 MB, so uploads are downscaled). Sign-in is a stand-in.
- `services/paymentGateway.js` simulates Zoho Payments. No card data is ever collected by this app.
- `services/ledger.js` computes real SHA-256 fingerprints and verifies them genuinely, but the Azure Confidential
  Ledger receipt and the Polygon transaction identifiers are generated, not real.
- Delivery updates sync between tabs of the same browser, not between devices.

## Going live

1. **Backend and database.** Replace the functions in `src/store/store.js` with API calls. Each one is a single backend
   operation (create donation, approve utilization, add delivery event, and so on). Enforce maker-checker, roles,
   fund-availability checks and forward-only delivery status on the server as well.
2. **Payments.** Server creates a Zoho Payments session; the browser opens Zoho's hosted checkout; the server confirms
   through Zoho's webhook or status API before creating the donation. Replace `createPaymentSession` and
   `collectPayment`. Never trust the browser's success callback alone.
3. **Ledger.** Server computes the fingerprint (use the same `payloadFor` definition), writes it to Azure Confidential
   Ledger, and anchors batches on Polygon PoS. Replace `recordOnLedger` and `anchorOnChain`. Keep PII and documents
   in Azure storage, never on chain.
4. **Auth.** Replace `login` and `signup` with your identity provider, and store roles (donor, maker, checker) server-side.
5. **Files.** Store proofs and photos in object storage; keep only URL and SHA-256 digest on the record.
6. Set `DEMO_MODE = false` to hide demo shortcuts and the demo badge, and rename the product in `BRAND`.
