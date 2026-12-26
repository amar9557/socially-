# Amar Mayank SMM Panel

## Run in VS Code
1. Open this folder (the one with server.js). `node -v` must be 22.13 or higher.
2. `if (!(Test-Path .env)) { Copy-Item .env.example .env }`
3. Fill .env: ADMIN_EMAIL, ADMIN_PASSWORD (12+ characters), UPI_ID, SUPPORT_CONTACT. SMMFREE_API_KEY and SMMFREE_API_URL are your Capital Mirror values (optional). Leave DATA_DIR and NODE_ENV empty.
4. `npm install` then `npm start`, open http://localhost:3000

## Test checklist
Register a customer (Incognito window), add Rs 100, approve as admin (wallet shows Rs 98.50), order Instagram Views 1000 (Rs 51.50), cancel as admin (refunded), add and remove a service.

## GitHub
Upload everything in this folder except .env, data and node_modules.

## Render
New > Web Service > your repository. Build: `npm install`. Start: `npm start`.
Environment: NODE_ENV=production, ADMIN_EMAIL, ADMIN_PASSWORD, UPI_ID, SUPPORT_CONTACT (and the two SMMFREE values if used).
Free instance: demo only, data is erased on restart.
Real customers: paid instance, add a disk with mount path /var/data and set DATA_DIR=/var/data.

## Manual work
Check each UTR in your bank before approving. Orders and plans are not sent to the provider; deliver them yourself.
