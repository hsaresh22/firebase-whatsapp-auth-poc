# LocalSurfari | Registration and hosting choices

**Discussion draft · 14 December 2026 · Malaysia**
**Proposal:** Use Meta Cloud API for registration codes and Firebase email/password for subsequent logins. If we need a new backend solely for registration, start with AWS Lambda. If LocalSurfari already pays for a suitable server, reuse it first.

The local prototype works from simulated code delivery through Firebase sign-out. We have not sent a real WhatsApp code, deployed a cloud backend or approved any spending.

## 1. What will members experience?

A new member enters a mobile number, receives a six-digit WhatsApp code and submits it with their email and password. The backend verifies the code before creating a Firebase account. Returning members sign in directly with Firebase using email and password. Routine logins incur no OTP delivery charge.

```mermaid
flowchart TD
    A["React web app"] -->|1. Request code| B["Node.js registration API<br/>Lambda or existing server"]
    B -->|2. Save expiring challenge| C[("Firestore")]
    B -->|3. Send authentication template| D["Meta Cloud API"]
    D -->|WhatsApp code| E["Member's phone"]
    E -->|4. Member enters code in React| A
    A -->|5. Submit code, email and password| B
    B -->|6. Check and consume challenge atomically| C
    B -->|7. Create account after verification| F["Firebase Authentication"]
    A -->|Returning member signs in directly| F
```

## 2. Which channel fits the budget?

**The busiest day matters.** Google waives the first 10 verification SMS each day. A launch event can cost more than the same signups spread across a month.

| Registration pattern | Firebase SMS | Meta WhatsApp |
| --- | ---: | ---: |
| 100 spread over a month, at most 10 per day | RM0.00 | RM5.64 |
| 100 on one launch day | RM93.60 | RM5.64 |
| 500 over 30 days, at least 10 per day | RM208.00 | RM28.20 |
| 1,000 over 30 days, at least 10 per day | RM728.00 | RM56.40 |

These are messaging costs only. Assume one successful delivery per signup, no retries, standard domestic Malaysian rates, and US$1 ≈ RM4 for planning. [Google's Malaysia rate](https://cloud.google.com/identity-platform/pricing) is US$0.26 per billable SMS **sent**. [Meta's Malaysia calculator](https://whatsappbusiness.com/products/platform-pricing/?country=Malaysia&currency=Malaysian%20Ringgit%20%28MYR%29&category=Authentication) lists RM0.0564 per authentication message **delivered**. At 1,000 registrations, 20% extra WhatsApp deliveries raise the bill to RM67.68.

**When SMS wins:** If signups stay below the daily allowance, Firebase Phone Auth can remove most custom OTP code and storage. It requires billing, web reCAPTCHA and a plan for [linking email/password to the same user](https://firebase.google.com/docs/auth/web/account-linking). Confirm that phone sign-in is acceptable. For WhatsApp, first verify that the community can obtain an approved [authentication template](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/authentication-templates/authentication-templates) and that members can receive it.

## 3. Where should the WhatsApp backend run?

Monthly estimates at 1,000 registrations. Each option includes RM56.40 for WhatsApp.

| Hosting choice | Additional hosting | Combined estimate | When it fits |
| --- | ---: | ---: | --- |
| Existing cloud server | ~RM0 if spare capacity | ~RM56.40 | Someone already maintains it and can run Node securely. |
| New EC2 Linux t4g.micro in Malaysia | ~RM45–48 | ~RM101–104 | Other workloads need an always-on machine or OS control. |
| AWS Lambda plus HTTP API | ~RM0.01 | ~RM56.41 | Registration is occasional and we want to avoid managing a server. |
| Firebase Cloud Functions on Blaze | ~RM0 within allowances | ~RM56.40 | Prefer one cloud, simpler Firebase credentials and Google billing. |

- **EC2** uses [US$0.0095/hour](https://instances.aunomay.com/aws/ec2/regions/ap-southeast-5) for 730 hours, one [US$0.005/hour public IPv4 address](https://aws.amazon.com/vpc/pricing/) and an [8 GB disk](https://aws-pricing.com/ap-southeast-5.html) budgeted at US$0.0864–0.1728/GB-month. Confirm the exact disk SKU before ordering. One instance has no failover.
- **Lambda** assumes two calls per registration at 512 MB and one second each. That is 2,000 requests and 1,000 GB-seconds, inside the [Lambda allowance](https://aws.amazon.com/lambda/pricing/). The [HTTP API](https://aws.amazon.com/api-gateway/pricing/) estimate uses an illustrative US$1 per million calls. Confirm Malaysia pricing. No NAT gateway or always-warm instances assumed.
- **Shared assumptions** include available free quotas for [Firestore](https://firebase.google.com/docs/firestore/quotas), email/password Auth, logs, secrets and small data transfers. [Blaze](https://firebase.google.com/pricing) is usage-based and can incur build and image storage charges. Estimates exclude taxes, number rental, existing frontend costs, support and engineering time. Recheck rates before deployment.

## 4. How much changes with Lambda?

**A focused backend refactor.** The React screens, email/password login, Firebase UID model and OTP rules carry over. The production work below applies even if we choose EC2.

| Area | What changes |
| --- | --- |
| Lambda only | Extract the request and registration logic from Node's HTTP listener. Add a Lambda handler behind API Gateway. Keep the local server for development. Configure routes, browser origin and AWS permissions. |
| Reliable challenge storage | Replace the in-memory Map with server-only Firestore documents. Separate Lambda invocations can run on different machines. A server restart also clears the current Map on EC2. |
| Verification | Keep the five-minute expiry and five-attempt cap. Use a transaction to check expiry, decrement attempts or consume the code once. Store a keyed digest of the code. Handle retries after partial account creation. |
| Delivery | Replace terminal output with an awaited Meta API call. Handle delivery errors, resend limits and spending controls. Keep simulation local. |
| Cloud access | Replace emulator-only settings in a separate deployment configuration. Use a managed secret for Meta and a least-privilege identity for Firebase. AWS hosting requires cross-cloud credentials. |

The [Spark allowance](https://firebase.google.com/docs/firestore/quotas) includes 1 GiB, 50,000 reads and 20,000 writes and deletes each per day. At 1,000 monthly registrations, a small challenge per signup should fit comfortably. Check expiry during verification and clean up abandoned records separately. Automatic TTL deletion requires billing.

## 5. Decisions for our next conversation

- [ ] How many existing members will register at launch? Estimate normal daily signups and the busiest event day.
- [ ] Is a cloud server already paid for? What else must run on it, who patches it and what is the incremental cost?
- [ ] Who owns the Meta business portfolio and sender number? Can the organisation qualify for authentication templates? What happens for members without WhatsApp?
- [ ] Agree on a monthly messaging budget, a resend cap and who can approve billing. Choose the delivery channel and host separately.

## Work after agreement

1. **Validate the channel.** For WhatsApp, try [Meta's test sender](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started) first. A sample message alone does not establish OTP eligibility. Confirm business and template requirements before a paid trial.
2. **Prototype locally.** Move challenges to the Firestore emulator, retain simulated delivery and test expiry, concurrent attempts, resends, restarts and lost responses. Then add the chosen hosting adapter.
3. **Before live use.** Get spending approval, limit abuse, review privacy and recovery, and test delivery on Malaysian numbers. Confirm account linking, duplicate numbers and integration with the existing app.
4. **When adding protected data.** Enforce verification and ownership on the server or in database rules. Allow unverified users to retry on the same UID or sign out. Revisit profile storage separately.
