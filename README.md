# PIVC Phase 2 prototype

Demo-only prototype for the Phase 2 walkthrough. One page, one build, no backend.

- Live: https://pivc-phase2-prototype.vercel.app/
- Sample data only. Every customer name, policy number, application number, CRM id and remark is invented. The "call recording" is a generated tone, not a real call.

## What is in it

- RM Dashboard shell: left nav (Welcome Call > Tickets), filter card (Filter On, From/To date, Sub-Product, Company, Region, Assign User, Status Type, Outcome, Filter by, Search value), KPI count strip, and the ticket board.
- Board columns NEW / IN PROGRESS / FOLLOW UP / RESOLVED / ESCALATED / ABANDONED with ticket cards (ticket no, CRM id, policy no, application no, sub product, company, verifier, partner, PIVC status).
- Board and List show the same tickets; both open the same ticket detail.
- Ticket detail: case details, what the customer updated, remark log (who, when, why not verified, partner correction, resend reason), link first sent + resend history, call recording (play and download), documents, allocation.
- Resend link: asks for the reason first; the reason is saved in the remark log against the resend.
- Demo view switcher (top right, not in the product): RM, VRM, Region Admin, Compliance. Region Admin is limited to West - 2. Compliance is read only with download allowed.

## Files

index.html, styles.css, app.js, data.js, recording-sample.wav (generated tone).

Data persists in the browser's localStorage under pivc-phase2-demo-v3. "Reset sample data" at the bottom restores the sample set.
