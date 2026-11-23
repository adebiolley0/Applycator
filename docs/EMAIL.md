# Applycator: Email integration

## Goal

Applycator should see **only email related to your applications**, and match each email to the right application automatically. It must **not** be able to read the rest of your inbox.

## The constraint

Gmail's read permissions (`gmail.readonly`, `gmail.modify`, …) cover the **whole mailbox**. There is no permission scoped to one label. Filtering inside our code would still mean the app *can* read everything. So the design keeps unrelated mail away from Applycator entirely: **mail is routed to Applycator, never pulled by it.**

## Design: rules per application, set up when you create the company or application

Flow B in PRODUCT.md starts with the company. This is when the routing rules are created:

```
Paste company + careers page
   → company.domains   = [example.com, example-careers.com, …]   (detected; you can edit)
   → company.ats       = greenhouse | lever | ashby | workday | …
   → ats_sender_domains from a built-in table (e.g. greenhouse.io, lever.co, ashbyhq.com,
                         myworkday.com — to be verified per ATS)
Create application
   → application.email_tag = "apc-<company-slug>-<short-id>"
   → suggested address to use on the form: you+apc-example-1a2b@gmail.com
   → routing rule  = from:(company.domains OR ats_sender_domains)
                     OR to:(you+apc-example-1a2b@gmail.com)
```

Rules are **dynamic**: they're created, updated and removed as applications are created, updated or archived. When an application is closed (rejected, withdrawn), its rule is removed after a grace period.

### Delivery: how mail reaches Applycator

Applycator does not receive mail itself. Instead, mail is forwarded to a **dedicated mailbox** (e.g. a new `you.applycator@gmail.com` account) that only ever holds job mail. The app on your phone reads **that mailbox only**, so reading all of it is fine.

> This plan was written before Applycator had a backend. It still stands: the backend keeps your devices in step and deliberately does not receive or read mail (see [DATA_GOVERNANCE.md](DATA_GOVERNANCE.md)). Letting the server receive mail at one address per application would be simpler to set up, and is a possible later option; it would mean those emails pass through the server.

**Option A: Gmail filter that forwards mail to the dedicated mailbox (recommended for v1.5)**

- One-time setup: create the dedicated mailbox, and add it as a verified forwarding address in your main Gmail. Connect Applycator to the **dedicated** account (Gmail API read access on that account only, or IMAP).
- For each application, a filter in your **main** Gmail with the rule above and the action *forward to the dedicated mailbox* (and optionally *apply label "Applycator/<Company>"*).
- The app checks the dedicated mailbox when opened and periodically in the background (Android background work), and stores matched emails locally.
- **How the filter is created:**
  - **A1, assisted (no Google permissions):** the app shows the exact filter query and a "copy + open Gmail filter settings" button. You paste it in. Takes about 20 s per company. Zero access to your mailbox.
  - **A2, automatic:** the app asks only for Gmail *settings* permission (`gmail.settings.basic`, maybe also `gmail.settings.sharing` for the forward action, *to verify*) and creates, updates and deletes filters through `users.settings.filters`. These permissions let the app manage filters, **not read messages**. Caveat: Google classes these as restricted/sensitive scopes. That's fine for personal use (your own Google Cloud project in "testing" mode, you as the test user, re-consent occasionally), but a public release would need Google's verification process.
- Filters only apply to **new** incoming mail. To add older mail, forward it by hand once.

**Option B: your own domain (cleanest, if you have one)**

- Use `example-1a2b@apply.yourdomain.com` on application forms. The domain's email routing sends a copy to the dedicated mailbox **and** to your Gmail. Not planned for v1 (no domain), kept as an option.
- Works without plus addressing (some forms reject `+`), and each application gets its own address. Gmail is never touched.

**Option C: manual forward**

- A recruiter writes to your normal address from an unknown domain: forward it to the dedicated mailbox and Applycator matches it. One tap from the Gmail app.

### Matching an incoming email to an application

In order of priority:

1. `To:` contains the application's `email_tag` → exact match
2. Thread continuity (`In-Reply-To` / `References` matches a known email)
3. Sender is a known **contact** of an application
4. Sender domain ∈ `company.domains` → that company; if it has several active applications, the AI picks based on the subject and body, or asks you
5. ATS sender domain (e.g. a notification from the shared Greenhouse sender) → match on company name and job title in the body
6. Otherwise → **"Unmatched" inbox** in the app, where you assign it with one tap (and optionally add the sender to the company's domains/contacts)

### What happens with a matched email

- Stored in the application's **Emails** tab and timeline
- The AI classifies it: `acknowledgement | interview_invite | assessment | rejection | offer | question | other`
- Status update proposed (e.g. *interview invite → move to Interviewing?*), never applied without you confirming
- New contacts proposed (recruiter name, signature)
- Reply draft offered when relevant

## Sending

- **v1:** draft in Applycator → **"Open in mail app"** (Android intent / `mailto:` with recipient, subject and body; for replies, the subject line keeps the `Re:` prefix). You send it from Gmail. No send permission needed.
- **Later (optional):** `gmail.compose` (create drafts) so the draft appears directly in Gmail's Drafts, in the right thread. Still no read access.

## Privacy summary

| Applycator can… | A1 | A2 | B |
|---|---|---|---|
| Read your main inbox | ✗ | ✗ | ✗ |
| Read the dedicated job mailbox | ✓ | ✓ | ✓ |
| See mail you routed to it | ✓ | ✓ | ✓ |
| Change your Gmail settings | ✗ | filters only | ✗ |
| Send mail as you | ✗ | ✗ | ✗ |

## To verify at implementation

- [ ] Exact scope needed to create a filter with a `forward` action (`settings.basic` vs `settings.sharing`)
- [ ] Gmail filter syntax for matching plus-addresses (`to:you+tag@gmail.com` is the expected form)
- [ ] Real sender domains used by each supported ATS for candidate emails
