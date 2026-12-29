# Socially

## Chalane ka tareeka (Node 18+)
    ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='lamba-strong-password' UPI_ID='yourid@bank' npm start
Phir http://localhost:3000 kholiye.

## Render par
- Web Service banayein. Build command: (khali / `npm install`), Start command: `npm start`
- Environment: ADMIN_EMAIL, ADMIN_PASSWORD, UPI_ID, NODE_ENV=production, DATA_DIR=/var/data
- Persistent Disk /var/data par lagayein. Iske bina har deploy/restart par accounts aur wallet data mit sakta hai.
- Apna QR `public/qr.png` naam se rakhein.

## Zaroori
- Payment approve karne se pehle UTR aur amount apne bank/UPI statement se milayein.
- Orders admin khud pura karta hai; koi bot ya SMM provider juda nahi hai.
- Launch se pehle: password reset, database (Postgres), payment gateway, terms aur refund policy.

## VS Code mein
1. Is folder ko File > Open Folder se kholiye.
2. `.env` mein apna email, password (10+ characters) aur UPI ID likhiye.
3. Terminal: `npm start`, phir http://localhost:3000
`.env` ko GitHub par upload na karein.
