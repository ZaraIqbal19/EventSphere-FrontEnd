# EventSphere Management System

EventSphere is a complete React frontend for organizers, exhibitors and attendees.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Organizer | organizer@eventsphere.com | Organizer@123 |
| Exhibitor | exhibitor@eventsphere.com | Exhibitor@123 |
| Attendee | attendee@eventsphere.com | Attendee@123 |

The organizer dashboard includes event management, attendee search and check-in, floor and booth management, exhibitor approvals, agenda management, analytics, in-app announcements, notifications and feedback. Approved exhibitors can select available live expo booths; the separate, clearly labelled demo booking preview uses browser-only sample data. Announcements are saved to the local demo notification feed; they do not send email or SMS.

Organizer floor management is available at `/organizer/floors` and uses the authenticated `/organizer/create-floor`, `/organizer/get-floors`, `/organizer/get-floor/:id`, `/organizer/update-floor/:id`, and `/organizer/delete-floor/:id` endpoints. Floor creation submits only `floorName` and `description`; new floors start at 30 booths. The fetched floor list displays the API's floor name, description, maximum booth capacity, allocated booth count, the owning organizer's name, and creation/update times. Floors with booths cannot be deleted until those booths are removed.

Organizer booth management uses authenticated `/organizer/create-booth/:floorId`, `/organizer/get-all-booths`, `/organizer/get-booths/:floorId`, `/organizer/get-booth/:floorId/:boothId`, `/organizer/update-booth/:floorId/:boothId`, and `/organizer/delete-booth/:floorId/:boothId` endpoints. Booth requests are limited to the signed-in organizer's floors, creation checks floor capacity, and new booths default to Available. Creation and updates send `boothNumber`, `size`, and optional trimmed `notes`; booth price, organizer status, and exhibitor assignment are omitted because these endpoints do not support them. Single allocation posts a PKR `price` to `/organizer/allocate-booth/:expoId/:boothId`; multi-allocation posts `boothIds` and a matching PKR `prices` array to `/organizer/allocate-multiple-booths/:expoId/`. Bulk booth creation uses sequential create requests and reports any booths created before a failure.

Organizer exhibitor management uses authenticated `/organizer/exhibitor-applications`, `/organizer/approve-exhibitor/:requestId`, `/organizer/reject-exhibitor/:requestId`, `/organizer/exhibitors`, `/organizer/exhibitor-profile/:id`, `/organizer/exhibitor-to-attendee/:userId`, `/organizer/attendee-to-exhibitor/:userId`, `/organizer/delete-exhibitor/:userId`, `/organizer/pending-exhibitor-requests`, `/organizer/approved-exhibitor-requests`, `/organizer/rejected-exhibitor-requests`, `/organizer/suspend-exhibitor/:userId`, `/organizer/suspended-exhibitors`, `/organizer/reactivate-exhibitor/:userId`, and `/organizer/reactivated-exhibitors`. Attendee conversion sends `companyName`; suspension sends a required `reason`. The organizer page includes application review, attendee conversion, account details, suspension/reactivation, and permanent deletion with confirmation.

Organizer attendee account management is available from **Attendees → Attendee accounts**. It uses authenticated `/organizer/pending-attendees`, `/organizer/attendees`, `/organizer/attendee-profile/:id`, `/organizer/update-attendee/:id`, `/organizer/delete-attendee/:id`, `/organizer/suspend-attendee/:id`, `/organizer/suspended-attendees`, `/organizer/suspended-attendee-profile/:id`, `/organizer/reactivate-attendee/:id`, `/organizer/reactivated-attendees`, `/organizer/reactivated-attendee-profile/:id`, `/organizer/activate-attendee-account-list`, `/organizer/deactivate-attendee-account-list`, and `/organizer/attendee-summary`. Profile updates send `name`, `email`, `phone`, `city`, `address`, and `bio` as multipart form data, with an optional `profilePicture` file; suspensions require a reason. Ticket registration and check-in tools remain available in the **Ticket registrations** section.

Organizers can add or deduct funds from attendee and exhibitor accounts in each account's details dialog. The wallet control previews the resulting PKR balance, prevents deductions below zero, and sends the new balance as `{ walletBalance }` to authenticated `PUT /organizer/update-wallet/:userId`; the displayed balance updates after the API succeeds.

Expo application review is available at `/organizer/expo-applications`. It uses authenticated `/organizer/expo-applications`, `/organizer/approved-expo-applications`, `/organizer/rejected-expo-applications`, `/organizer/expo-applications/:expoId`, `/organizer/approve-expo-application/:applicationId`, `/organizer/reject-expo-application/:applicationId`, `/organizer/expo-applications-documents/:applicationId`, and `/organizer/expo-application/:applicationId/:docId`. Approval and rejection send `{ status: "approved" }` and `{ status: "rejected" }`; document preview resolves the JSON response URL.

Organizers can review booth allocations from the **Allocated Booths** sidebar page. It uses authenticated `/organizer/get-all-allocated-booths`, `/organizer/get-allocated-booths/:expoId`, `/organizer/get-allocated-booth/:expoId/:boothId`, `/organizer/update-allocated-booth/:expoId/:boothId`, and `/organizer/delete-allocated-booth/:expoId/:boothId` endpoints. Allocation notes can be edited; assigned allocations cannot be deleted by the backend.

The organizer **Booths → Expo booths & assignments** view uses `/organizer/expos/:expoId/booths-list`, `/organizer/expos/:expoId/update-booths/:boothId`, `/organizer/expos/:expoId/assign-booths/:boothId`, and `/organizer/expos/:expoId/delete-booths/:boothId`. Expo booth prices are shown and edited in PKR; this is separate from floor-inventory booths, whose API does not accept a price. Organizer schedule management uses `/organizer/get-expo-sessions/:expoId`, `/organizer/get-single-expo-session/:expoId/:sessionId`, `/organizer/expo-session/:expoId`, `/organizer/update-expo-session/:expoId/:sessionId`, and `/organizer/delete-expo-session/:expoId/:sessionId`. The **Analytics & reporting** page loads `/organizer/expo-analytics/:expoId`, `/organizer/attendee-analytics`, `/organizer/booth-analytics`, `/organizer/session-analytics`, and `/organizer/reports` alongside the dashboard summary. Organizer **Inbox** and **Support requests** use `/organizer/inbox`, `/organizer/support-requests`, and `PUT /organizer/support-request-status/:supportId`; support status options are Open, In Progress, Resolved, and Closed. Organizer **Feedback** displays entries from `/organizer/feedback`.

Attendees stay on the public event-discovery site after login or registration. Authentication returns them to the page they came from, and the public navigation provides attendee profile, bookings, tickets and logout links. Events have a protected ticket application with attendee details and organizer-configurable General, Standard, VIP and Premium PKR prices/capacities. Paid ticket checkout requires an assigned exhibitor booth; the browser-local wallet ledger records 10% for the organizer and 90% for the selected booth's exhibitor after the backend confirms its demo booking and issues unique ticket IDs and verification tokens. On cancellation, only the exhibitor share is refunded, and only if that balance is still available. Tickets can be viewed, downloaded, printed and privacy-preservingly verified. Demo tickets are not valid for real-world entry and cannot be checked in. This attendee checkout uses the live backend in hosted builds.

Attendees can also open **My Registrations** to search and filter event registrations, sort them by registration date, and open the related event. Ticket booking details and digital passes remain available separately under **My Bookings** and **My Tickets**.

This repository contains the React frontend; most domain services still use the local mock API and demo data, with changes stored in the browser's localStorage. Authentication and ticket booking use the live backend configured by `REACT_APP_API_URL`; the ticket flow does not use localhost. Opening the authenticated organizer workspace calls `GET /organizer/dashboard`; the Overview and Analytics pages call `GET /organizer/dashboard/summary` for event-status counts, active exhibitors, booth totals, pending exhibitor requests, and upcoming sessions. The organizer overview UI is available at `/organizer/overview`; `/organizer/dashboard` and `/organizer/dashboard/summary` also open that overview. Expo management is available at `/organizer/expos` and uses the authenticated organizer create, list, draft, published, detail, publish, update and delete endpoints. These pages require an authenticated organizer account. Account settings load through `/auth/myprofile` and update through `/auth/update-profile`; the profile Sessions section uses authenticated `PUT /auth/deactivate-account` to deactivate the account after confirmation. Users can request a reactivation code with `POST /auth/reactivate-account`, resend it with `POST /auth/resend-reactivation-otp`, and verify it with `POST /auth/verify-reactivation-otp`. Exhibitor profiles use authenticated `GET /exhibitor/company-profile`, `POST /exhibitor/company-details` when the profile is first created, and `PUT /exhibitor/company-profile-update` for edits. Company logos use authenticated `POST /exhibitor/add-company-logo` and `DELETE /exhibitor/delete-company-logo`. Attendee profile pictures update via authenticated multipart `PUT /attendee/update-profile-picture`, remove via `DELETE /attendee/delete-profile-picture`, activity data loads through `GET /attendee/activity-summary`, and **My Registrations** loads through `GET /attendee/my-expo-registrations`. The Change Email dialog is available to organizers, attendees and exhibitors; it prefers authenticated `/auth/change-email`, falls back to the existing email-verification behavior of `/auth/update-profile` only when the deployed server reports that the new route is missing, and saves the address only after `/auth/verify-email-change` succeeds. Email verification posts the address and OTP to `/auth/verify-otp`, and password recovery uses `/auth/forgot-password` and `/auth/reset-password`. Demo flows never call payment gateways or request card data/PINs/OTPs. Demo passes are not valid for real-world entry. Do not deploy the unrelated mock API for real customers.

The attendee dashboard has a dedicated exhibitor flow: `/attendee/directory` lists expos, `/attendee/directory/expo/:expoId` lists participating exhibitors, and `/attendee/directory/expo/:expoId/exhibitor/:exhibitorId` displays a public exhibitor profile with optional booth details. These pages use `GET /attendee/expo-exhibitors/:expoId`, `GET /attendee/exhibitor-profile/:exhibitorId`, and `GET /attendee/booths/:boothId`.

The attendee dashboard schedule loads sessions for the selected expo from authenticated `GET /attendee/expo-sessions/:expoId`.

Attendee schedules use authenticated `POST /attendee/bookmark-sessions/:sessionId`, `GET /attendee/bookmarked-sessions`, and `DELETE /attendee/remove-bookmark-session/:sessionId` to persist session bookmarks. Session registration uses `POST /attendee/register-session/:sessionId`. Organizer schedules use `POST /organizer/expo-session/:expoId`, `GET /organizer/get-expo-sessions/:expoId`, `PUT /organizer/update-expo-session/:expoId/:sessionId`, and `DELETE /organizer/delete-expo-session/:expoId/:sessionId`.

The dashboard notification center uses the authenticated list, unread, mark-read, mark-all-read, and delete endpoints under `/notifications`; `GET /notifications/stream` opens the authenticated server-sent event stream. Attendees can submit feedback for completed expos through `POST /attendee/submit-feedback`; support messages are sent through `POST /attendee/send-message`. Organizer feedback is loaded from `GET /organizer/feedback`.

The AI chatbot sends questions to authenticated `POST /chatbot/send-message`. Its API module also exposes pending-action confirmation/cancellation, conversation history/detail, and conversation or full-history deletion endpoints.

Messaging and appointments use the authenticated communication API: conversations, message history/read status and unread counts, plus appointment requests, listing, responses and cancellations.

Exhibitors can manage products and services through `GET /exhibitor/get-products`, `POST /exhibitor/add-products`, `PUT /exhibitor/update-products/:productId`, and `DELETE /exhibitor/delete-product/:productId`. Booth staff management uses `GET /exhibitor/get-staff`, `POST /exhibitor/add-staff`, `PUT /exhibitor/update-staff/:staffId`, and `DELETE /exhibitor/delete-staff/:staffId`.

These product and staff forms are available from the exhibitor **Company Profile** page. The exhibitor **Messages** page uses `GET /exhibitor/messages?box=inbox|sent&page=1&limit=20` for paginated message history and `POST /exhibitor/send-message` to contact organizers with a subject and body.

The exhibitor **My Expos** page uses authenticated `GET /exhibitor/expos`, `/exhibitor/published-expos`, `/exhibitor/draft-expos`, `/exhibitor/expo-details/:expoId`, `/exhibitor/expo-details/:expoId/available-booths`, `/exhibitor/my-expos`, and `POST /exhibitor/apply-expo` endpoints. Exhibitors can view expo details and booth availability, select an available booth when applying, include an optional message, and review application status. The Company Profile page displays the completion percentage from `GET /exhibitor/profile-completion-record`.

The exhibitor My Expos page also loads approved, rejected, and withdrawn applications from `/exhibitor/my-approved-expos`, `/exhibitor/my-rejected-expos`, and `/exhibitor/my-withdraw-expos`. Pending applications can be withdrawn through `PUT /exhibitor/withdraw-expos/:applicationId` after confirmation, and application details/documents use `/exhibitor/my-expo-details/:applicationId`, `/exhibitor/submit-documents/:applicationId`, and `/exhibitor/get-submitted-documents/:applicationId`. Document uploads use the backend's `file` multipart field and accept PDF, PNG, or JPG files up to 5 MB. Approved passes load from `/exhibitor/mypass` and can be downloaded in PDF, JPG, PNG, QR, or DOCX format from `/exhibitor/download-pass/:applicationId`.

Live exhibitor booth management uses `/exhibitor/expos/available-booths/:expoId` and `/exhibitor/mybooths`; approved exhibitors can select a booth through `POST /exhibitor/select-booth/:boothId`. The booth owner may update only the display title, description, website, and contact email through `PUT /exhibitor/update-booth/:boothId`; booth number, size, price, and assignment remain organizer-controlled.

Attendee event discovery uses `GET /attendee/expos` for the event list, `GET /attendee/upcoming-expos` for the dashboard's upcoming events, and `GET /attendee/expos/:expoId` for event details. Event-detail registration uses authenticated `POST /attendee/register-expo/:expoId`, and cancellation uses authenticated `DELETE /attendee/cancel-expo-registration/:expoId`.

### Account security

The account security panel uses authenticated `GET /auth/auth-status` to check the current session, `PUT /auth/change-password` with `currentPassword` and `newPassword` to change the password, and password-confirmed `DELETE /auth/delete-profile` to delete the account. Changing a password or deleting the account signs out the current session.

## Mock API

Most domain service modules use `src/mock-data` and `src/api/mockApi.js`; mock CRUD changes persist in localStorage. Organizer floor and booth management uses the authenticated backend, while exhibitor booth demo bookings continue to use local sample data. Authentication and account actions are separate and use the backend URL configured by `REACT_APP_API_URL`.

### Exhibitor booth demo payments

<<<<<<< HEAD
The **Demo booking preview** tab preserves the browser-only checkout example and is separate from live booth selection. It stores pending demo payments and temporary reservations in local sample data; simulated success/failure does not contact a payment service or move money. Exhibitors can review these demo records and download clearly labelled receipts from **Payment History**. No card/bank credentials are requested, and these demo records are not database records.
=======
An exhibitor must have an approved exhibitor application to start a booth booking. The checkout checks the exhibitor's browser-local PKR wallet, reserves the booth, and on confirmation transfers the booth price to the expo organizer's browser-local wallet. Exhibitors can review the transaction, cancel a successful booking for a full refund when the organizer's local wallet has sufficient available funds, and download a clearly labelled bill from **Payment History**. These are editable browser-local demo records, not database records or real payments.
>>>>>>> 8f26f625b7f1d3d289ccce9e3c38ee86ff7801c4

### Ticket registration and demo payments

The attendee ticket flow uses authenticated backend routes: `GET /attendee/ticket-availability/:expoId`, `POST /attendee/ticket-bookings`, `GET /attendee/ticket-bookings`, `GET /attendee/ticket-bookings/:bookingId`, `POST /attendee/ticket-bookings/:bookingId/demo-payment`, and `DELETE /attendee/ticket-bookings/:bookingId`. Organizer expo create/update routes persist the four PKR ticket categories. The backend stores bookings in `ticket_bookings` and simulated payments in `demo_payments`; payment confirmation updates sold counts and issues tickets in a MongoDB transaction. MongoDB must support transactions (for example, a replica set/Atlas deployment). Public QR verification uses `GET /tickets/verify/:token` and never returns attendee details.

The **Demo Payment System** uses the attendee's browser-local PKR wallet and requires a selected exhibitor booth for paid tickets. The local ledger deducts the ticket total, credits 10% to the organizer and 90% to the selected exhibitor, and provides a printable bill. Cancelling a confirmed demo registration refunds only the exhibitor's share and retains the organizer's share; refund succeeds only while the exhibitor has sufficient available wallet funds. The client still calls the live backend's demo-payment route to confirm the booking and issue demo tickets; no payment gateway is contacted, no card number/PIN/OTP is collected, and no real money moves. These local wallet entries do not sync across devices or update backend wallet balances. Demo passes are not valid for real-world entry and cannot be checked in. Ensure the backend with these routes is deployed before using the live frontend. Test with an active attendee account, open a future published event, complete the form and wallet demo payment, then review **My Tickets** and its QR/PDF tools. Run the focused ticket and organizer pricing tests with `npm test -- --watchAll=false --runInBand src/api/bookingApi.test.js src/pages/EventBookingPage.test.js src/pages/DashboardPage.test.js src/api/expoApi.test.js`.

### Browser-local wallet demo

Attendees, exhibitors and organizers have a **Wallet** page in their account/dashboard navigation. The first local wallet view uses the account's backend `walletBalance` when supplied; otherwise attendee and exhibitor demo accounts start at PKR 10,000 and organizers at PKR 0. Wallet balances, pending reservations, transfers, refunds and printable bills are stored in `localStorage` on the current browser only. They can be edited or cleared by the browser user, do not synchronize across devices, and do not change the backend wallet balance. This frontend-only ledger is for testing the checkout experience, not a payment system or a source of authoritative balances.

The public Explore Events page includes 20 additional published 2027 demo events across 11 categories. Existing saved event catalogs are migrated once to include the new seeds while preserving organizer edits and custom events.

The floating EventSphere AI assistant uses a local demo knowledge adapter (`src/api/chatbotApi.js`) to answer common event, schedule, booth and exhibitor questions. It is clearly identified as AI and does not impersonate a person. The light/dark theme toggle is available throughout the site and remembers the selected theme.

Attendee exhibitor applications are available from the public navigation and attendee dashboard and are submitted through the authenticated `/auth/apply-exhibitor` endpoint; the attendee remains an attendee until an organizer approves the request. The attendee dashboard and application dialog check the authenticated `/auth/exhibitor-status` endpoint and display the latest request status, preventing duplicate submissions while an application is pending. In local mock mode, the mock adapter checks the session token, attendee role, account ID, and email. Attendee booking reads and writes are scoped to the signed-in attendee; the demo organizer endpoint exposes demo bookings to the organizer role across the mock event catalog. Legacy Admin sessions are migrated to Organizer. The mock authorization is for demo use only and must not be used for real customer accounts.

Public registration offers attendee accounts by default and an optional exhibitor account; organizer accounts cannot be self-registered.

## Folder structure

- `src/pages` - public, authentication and role dashboards
- `src/components` - shared layout and UI components
- `src/context` - authentication state
- `src/api` - local mock API service layer
- `src/mock-data` - demo users and domain data
- `src/routes` - protected role routes

## Run

```bash
npm install
npm start
```

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
