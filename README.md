# Firebase registration with WhatsApp OTP

An independent proof of concept for a LocalSurfari surf community app. The goal is to verify a phone number during registration and then establish a Firebase Authentication session. OTP is for registration only. The demo uses email and password for login.

## Local architecture

Open the [React app](http://127.0.0.1:5173) to register or sign in. Use the [Emulator dashboard](http://127.0.0.1:4000/auth) to inspect test accounts.

```mermaid
flowchart TD
    Browser["Browser · React client<br/>Firebase Web SDK"]
    Vite["Vite dev server<br/>127.0.0.1:5173"]
    Node["Node.js registration server<br/>127.0.0.1:3000"]
    Terminal["Node.js terminal<br/>Simulated WhatsApp delivery"]
    Auth["Firebase Auth Emulator<br/>127.0.0.1:9099"]
    Dashboard["Emulator dashboard<br/>127.0.0.1:4000"]

    Vite -->|Serves the React app| Browser
    Browser -->|Request code or register| Vite
    Vite -->|Forwards /otp/ requests| Node
    Node -->|Prints the six-digit code| Terminal
    Node -->|Creates account via Admin SDK| Auth
    Browser -->|Email and password sign-in| Auth
    Dashboard -.->|Lists test accounts| Auth
```

**Registration** goes through Vite and Node.js. Copy the code from the Node.js terminal into the form. Node.js checks the code before creating the account.

**Sign-in** goes directly from the browser to the Auth emulator. The Firebase Web SDK manages the session and clears it on sign-out. Returning users skip the OTP step.

## Milestone 1 — local OTP simulator

Use Node.js 24.24.0 from the repository root. Install server dependencies on first use.

```sh
nvm use
npm ci --prefix server
node --test server/server.test.mjs
NODE_ENV=development node server/server.mjs
```

In another terminal, request a code using a fictitious number.

```sh
curl -sS http://127.0.0.1:3000/otp/request -H 'Content-Type: application/json' \
  -d '{"phone":"+60123456789"}'
```

Replace ID with the returned challengeId and CODE with the six digits printed in the server terminal. Keep the quotes to preserve leading zeros.

```sh
curl -sS http://127.0.0.1:3000/otp/verify -H 'Content-Type: application/json' \
  -d '{"phone":"+60123456789","challengeId":"ID","code":"CODE"}'
```

Expect `{"verified":true}` once. The challenge expires after five minutes, five failed attempts, a replacement request for that number or a server restart. Phone validation only checks the basic +601 format with 8 or 9 more digits.

Local development only. Codes and phone numbers appear in the terminal, challenges live in memory and requests are unthrottled. The standalone /otp/verify endpoint consumes the challenge without creating an account.

## Milestone 2 — React registration form

Keep the simulator running in the first terminal. From the repository root in a second terminal run

```sh
nvm use
cd client
npm ci
npm run dev
```

Open the URL printed by Vite (normally http://127.0.0.1:5173). Vite forwards /otp/ requests to the simulator on port 3000. Run `npm run build` in client to check the frontend build.

1. Start the emulator from 3.1. Request a code for 012 345 6789. Check that the server prints +60123456789 and a six-digit code.
2. Fill in disposable test credentials. Enter a wrong code and check the error. Select Resend code.
3. Enter the latest terminal code. Select Create account and check for “Account created”.

React holds the current challenge ID in memory. Refreshing resets the form. Registration now creates a local account as described in 3.3. See 3.4 for login.

## Milestone 3.1 — local Firebase Authentication Emulator

Run from the repository root in a separate terminal. Skip this if the emulator is already running.

```sh
nvm use
npx firebase-tools@15.38.1 emulators:start --only auth --project demo-localsurfari
```

The first run may download the CLI and dashboard. The demo project needs no Firebase login or service account. Only Authentication runs. The emulator can run independently of React and Node.

Open [Authentication](http://127.0.0.1:4000/auth) and check for “No users for this project yet” on a fresh start. The dashboard runs on port 4000. SDKs will connect to 127.0.0.1:9099. Keep the demo project ID consistent when adding SDKs.

Use fictitious accounts only. Stop a terminal session with Ctrl+C. This setup does not save accounts across emulator restarts.

## Milestone 3.2 — create a local user with Firebase Admin

Keep the Auth emulator from 3.1 running. In another terminal at the repository root run

```sh
nvm use
cd server
npm ci
npm run demo:user
```

Use `npm ci` on a fresh checkout or after the lockfile changes. React and the OTP server can stay stopped.

The standalone script targets only 127.0.0.1:9099 and demo-localsurfari. It creates surfer@example.com with a disposable random password, reads the account by email and checks its UID. Refresh the [Authentication dashboard](http://127.0.0.1:4000/auth) to compare the UID. Run the script again to see the same account without modifying it.

This tests account creation only. The password is discarded, and the script sets no phone number or WhatsApp verification claim. OTP verification is still separate.

## Milestone 3.3 — register after a simulated OTP

Start 3.1, the Node server from milestone 1 and Vite from milestone 2 in separate terminals. Restart Node after editing server files. Use fictitious numbers, disposable passwords and unique emails at example.com.

1. Request a code in React. Only the phone number goes to /otp/request.
2. Enter an email, password and the terminal code. Create account posts them with the phone and challenge ID to /otp/register. Do not call /otp/verify first because it uses up the code.
3. Node consumes a valid challenge before calling Firebase Admin. It creates a disabled account, sets the simulated whatsappVerified claim and enables the user. HTTP 201 returns the UID. No sign-in session is created.
4. Refresh the [local user list](http://127.0.0.1:4000/auth) to check the email and phone. Email remains unverified.

After a Firebase error, check the dashboard before requesting another code. A partial write may leave a disabled user. This local flow does not enforce access rules for users created directly through Firebase. Protected resources must check the claim separately in a future milestone.

Run `TEST_AUTH=1 npm --prefix server test` from the root with the emulator running. The integration test removes its own temporary account. Omit TEST_AUTH to skip that test.

## Milestone 3.4 — email and password sessions

Run the Auth emulator and Vite. Run `npm ci` in client after pulling the SDK dependency. Node is only needed to register a new test account.

1. Use a test account from 3.3 whose password you know. Select Sign in after registration or Already registered? Sign in on the first screen.
2. Check that an incorrect password fails. Enter the correct credentials and confirm the email shown. No OTP is requested.
3. Refresh the same tab. The account should remain signed in.
4. Sign out. Refresh again and confirm the signed-in email is gone.

The Firebase Web SDK connects directly to 127.0.0.1:9099. It stores the session for the tab. React listens for auth changes and shows the current email. This screen demonstrates identity only. No protected resources or claim checks are implemented yet.

## Milestone 3.5 — end-to-end authentication check

Start the emulator, backend and Vite as described in 3.3. Use one fresh test identity throughout.

1. Request a code and submit an incorrect one. Check that registration fails and the email is absent from the emulator.
2. Submit the correct code. Check that the account appears once with the expected phone. Registration should leave you signed out.
3. Select Sign in. Try a wrong password, then the correct one. Confirm the displayed email matches the newly registered account and no second OTP is needed.
4. Refresh the same tab, sign out and refresh again. The first refresh should preserve the user and the second should show a signed-out screen.
5. Remove only the disposable test account from the emulator.

## Milestones and checks

| Milestone | How we will check it |
| --- | --- |
| Local OTP backend | Test valid, wrong, expired and reused codes, attempt limits and mismatched numbers. |
| React registration form | Walk through submission, error recovery and successful verification locally. |
| Firebase Auth Emulator | Verify a wrong OTP creates no account, the registered user can sign in and sign-out clears the session. |

## Deferred until after the POC

- [ ] Enforce authorization when protected resources exist. Require the `whatsappVerified` claim for application CRUD alongside ownership and role checks. Enforce this on the backend and in database rules where applicable.
- [ ] Let signed-in users without the claim retry OTP verification on their existing UID or sign out. Refresh their ID token after verification.
- [ ] Revisit Firestore if profile or application data needs storage. Keep the existing custom claim in Firebase Auth.
- [ ] Review failure recovery using the scenarios below.
- [ ] Before a production rollout, review abuse prevention, privacy, hosting, deployment and operating costs.

## TODO after the POC — failure handling and state management

Reproduce each scenario together, compare what React and the backend remember, then decide which cases need better recovery.

- [ ] Refresh the browser during OTP entry and check what happens to the challenge ID.
- [ ] Stop the backend during verification, restart it and retry the pending challenge.
- [ ] Request two codes and try the first one.
- [ ] Submit an expired code and request a replacement.
- [ ] Double-click submit and check how many requests reach the backend.
- [ ] Simulate losing the response after successful verification and retry.

## Other open decisions

See the [registration and hosting decision brief](DESIGN-CHOICES.md) for the cost comparison, proposed architecture and questions for LocalSurfari. No provider or deployment has been approved.

- Decide what identifies an account, how to handle existing numbers and how users sign in again or recover access.
- Compare WhatsApp providers, Malaysian pricing and delivery requirements before any live trial. Paid services require approval.
- Agree on integration with the existing app separately.

Never commit credentials, secrets or service account keys. Keep local configuration out of Git and use placeholders in example files.
