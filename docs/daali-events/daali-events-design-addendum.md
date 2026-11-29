# Daali Events — Design Addendum, November 22–25, 2026

**For:** Claude Code (build session) and Daaliyah
**Written by:** Claude (design session), November 25, 2026
**Revised:** November 28, 2026. Daaliyah's final clarification on guest upload permissions after the event. Changes are in 5.2, 6.2, 6.5, 9 and 11. That clarification is a product decision, not authorization to begin implementation. Also Nov 28: the guest photo upload sheet was revised and approved as a mockup ("looks great"); see 6.3. Mockup changes only; no engineering implementation is authorized. Also Nov 28: the unreadable flyer flow was decided; see 2.1. Product decisions and mockup refinements only; no implementation is authorized. Also Nov 28: the event-published screen (3.9) and the RSVP confirmation (4.1) were mocked by Claude and approved by Daaliyah ("approved"). **Nov 28, evening:** Daaliyah ruled on Claude Code's review of this document (E-1 to E-9 and related questions). Those rulings are in section 12 and are folded into sections 2.1, 3.8, 3.9, 4.1, 7, 8 and 9. Later that evening she gave the time zone ruling (12.3), renamed the published screen's second button for M1a, and ruled on Claude Code's review of the current mockup (12.5). She then ruled on P-1 to P-5 (12.6) and approved the flyer reading limits (12.7) and upload checks (12.8). **Nov 29:** Daaliyah approved the slice C screenshots and the landing page (12.10). Later on Nov 29 she approved the final M1a plan with corrections (12.11). F-3 Rev 2 was approved, passed CI and was merged (12.13 to 12.15). **Daaliyah then authorized M1a implementation for Slice A only (12.16). Nothing beyond Slice A is authorized.**
**Reads after:** `claude/daali-flyer-flow-v1-build-handoff.md` and `claude/daali-flyer-flow-v1-build-handoff-corrections.md` (Revision 3, Nov 21)
**Companions:** `claude/daali-photo-gallery-recap-design-handoff.md`, `claude/daali-photo-gallery-recap-revised-decisions.md`, `vanity-path-addendum.md` (Rev 4), `fundraiser-tiered-admission-addendum.md`, `fundraiser-signup-addendum.md`, `README-0C.md`

---

## 0. Status and how to use this

This document records what Daaliyah decided in the design session between Nov 22 and Nov 25. Revision 3 of the corrections document predates all of it.

- **It authorizes nothing by itself.** No code, migration, merge or deploy follows from this document, except where a dated ruling in section 12 says so. As of Nov 29 the only such authorization is Slice A (12.16). The process rule is unchanged: mockup, then document, then code, each approved by Daaliyah.
- **The current build milestone is unchanged:** the flyer-upload flow, M1a, in the accepted slice order A, A1, A2, B, C, D, E. F-3 stays a separate yes or no.
- **Where this document and an earlier one disagree, this one is newer.** Section 9 lists the places it overrides.
- **Everything here stays isolated from the live boards.** No change to Board, Game Day, legacy fundraiser or merch files.

Each decision is marked:

- **[DECIDED]** Daaliyah said it.
- **[CLAUDE'S CHOICE]** I picked it to make the mockup work and told her. She has not objected, but she has not confirmed it either. Treat as provisional.
- **[OPEN]** Needs her answer.
- **[CHECK]** Needs Claude Code to verify against the repository.

**What Claude Code should do with this now:** read it, fold the M1a-relevant items (section 1.1, section 2, the first-step rules in 3.1, and section 8) into the M1a plan, and report conflicts with the engine. Everything else is design input for later milestones and needs its own plan and approval.

---

## 1. Direction

### 1.1 The editor must not assume a flyer exists [DECIDED]

There are now several ways into the same editor. The cover image is optional. Flyer-specific wording and links appear only when there is a flyer. Building this into M1a is cheap; retrofitting it is not.

### 1.2 Events is the main engine [DECIDED, Nov 23]

Daaliyah's words: "Events is the main engine. everything else will be extension. Fundraiser can be just raise money or it can be an event which will use the event engine."

- Tickets, ticket types and early bird pricing belong to the events engine and are built once there.
- A fundraiser with admission is an Event with fundraising added on.
- A fundraiser that only raises money has no event behind it.
- The early bird rules approved in `fundraiser-tiered-admission-addendum.md` carry into Events: an early price on the same ticket through a date, price fixed at purchase or reservation, public copy collapses after the date.
- Fundraising work still comes after Events is fully implemented (D-6 unchanged).
- The live fundraiser boards are untouched until Daaliyah decides otherwise.

**[CHECK]** Whether the tiered admission addendum was built or only specified, and whether the events engine can hold more than one price per event.

### 1.3 Daali does not create flyers [DECIDED, Nov 22]

No AI-rendered flyers. A page without a flyer or photo uses the title font and page colors.

### 1.4 Page address [DECIDED, Nov 23]

Stays `daali.app/name` per the vanity path addendum Rev 4. Subdomains (`name.daali.app`) were discussed and set aside to revisit later. No change to slice A1.

### 1.5 Publishing requirement [DECIDED, in the recap handoff §9]

An event needs at least one management capability to publish: RSVP, ticket sales, sections, VIP packages, volunteer coordination, or item sign-ups. Photo galleries do not count. The Tickets step is always present in the mockup, so the rule is always met today. It only bites if a host can remove Tickets.

---

## 2. Ways to start

The landing page ("How do you want to start?") offers:

| Option | Copy on the card | Status |
|---|---|---|
| Upload a flyer | "Daali reads the event details and creates a draft event." · "JPG or PNG · up to 10 MB" | [DECIDED] Front and center. Current milestone |
| Describe your event | "Describe what you need in your own words, and Daali drafts it for you." | [DECIDED] Later milestone |
| Build it yourself | Link: "Build it yourself →" | [DECIDED] Later milestone |
| Copy a past event | "Reuse your setup. Just add the new flyer." | [DECIDED] Later milestone. Signed-in hosts with past events only |

Landing page details [DECIDED]: Daali wordmark top left, "Sign in" top right, no Pricing link in the top bar.

### 2.1 Upload a flyer

Unchanged from the approved flow. File types are JPG or PNG up to 10 MB [DECIDED].

**When the flyer can't be read [DECIDED, Nov 28: final design clarifications]**

One page, shown in place of the draft:

- **Headline, exactly:** "Oops...Something went wrong." with a broken-image icon to its left.
- **Supporting text:** "Your flyer was uploaded, but Daali couldn't read the event details."
- **Buttons:** "Upload a different image" and "Enter details manually".
- The uploaded image is shown above the headline when it can be displayed.

| Scenario | Image preserved? | Recovery |
|---|---|---|
| Valid image, no readable event details | Yes | Manual entry or replacement |
| Valid image, some readable details | Yes | Keep the recognized details; the host completes the missing fields |
| Blurry but displayable image | Organizer's choice | Keep the image or replace it |
| Corrupted or unopenable file | No | Replace the image or continue without one |

Rules:

- A failed flyer scan never prevents manual event creation. The organizer is never required to upload another flyer, and uploads are never forced to repeat.
- **The existing event editor is the recovery destination.** "Enter details manually" opens it with the image attached as the cover. No separate manual-entry wizard.
- Details Daali did read are kept. Fields it did not read are left blank.
- Daali never invents a missing date, time, location, price, ticket quantity or section detail.
- A blurry image is not rejected for being blurry. The organizer decides whether it suits their page.
- A file that is invalid, corrupted or cannot be opened is not kept as the cover. The page says the image could not be opened, and the organizer may upload another or continue with no cover.
- Cover images are optional.
- File validation and security checks still apply.
- "Up to 10 MB" is the limit on the uploaded file. The image is reduced in size before it is sent for reading, so the reading service's own, smaller limit is never the organizer's problem (E-8).

[CLAUDE'S CHOICE] The supporting text for a file that cannot be opened: "Daali couldn't open that file." Daaliyah asked that the page explain it but gave no wording.

### 2.2 Describe your event [DECIDED, Nov 22 and Nov 25]

One screen: notes on the left, guest page preview on the right. On a phone the preview is behind a Preview button.

- **Notes box:** up to 500 characters, with a counter ("86 / 500").
- **Upload area:** a large dashed box, "Add a flyer or photo", "JPG or PNG · up to 10 MB".
- **Preview:** fills in as the host types. In the build, re-read the notes after a pause in typing, never per keystroke. While reading, the notes box shows "Drafting…" and the preview shows "Generating draft preview…".
- **Before a flyer or photo is added,** the preview shows a placeholder: "Preview flyer/photo will appear here".
- **Buttons:** Back, Build my draft. Build my draft opens the normal editor.

**The cover rule [DECIDED]:**

1. Whatever is uploaded becomes the cover. The host is never asked "cover only?".
2. If Daali finds event details on it, one prompt: **"Use these details from your flyer?"** with what was found ("We found December 12, 2–8 PM · Atlanta, GA · Free entry with RSVP.") and Yes / No.
3. No details found, no prompt.

**When notes and flyer both give a detail [DECIDED, Nov 22]:** the notes stay; the flyer fills in only what the notes left out. A question asking the host to choose ("Your notes say 3 PM and your flyer says 2 PM…") was designed, moved, and then removed by Daaliyah: "lets just remove it for now." Do not build a conflict question.

**"Sections available" in the notes** adds the Sections & VIP step with nothing filled in. Daali never guesses price, seats or count.

### 2.3 Build it yourself [DECIDED]

The same editor with blank fields. The first step has "Add a flyer or photo"; the cover rule in 2.2 applies there too.

### 2.4 Copy a past event (Duplicate event) [DECIDED, Nov 23]

1. The host taps Duplicate event (on the event dashboard, on Your events, or "Copy a past event" on the landing page, which lists past events with a Copy button).
2. Daali asks for the new flyer: "Upload the new flyer", with "Skip for now".
3. Daali reads the **date and time** from the new flyer and fills them in. The new flyer becomes the cover.
4. Everything else is already there. The host checks it and publishes.

Rules:

- **The old flyer is never reused** [DECIDED]. Its date is wrong.
- **The new flyer fills only the date and time** [CLAUDE'S CHOICE, stated to her]. Copied details are not overwritten by a flyer reading.
- **Skipped flyer:** date fields are empty and required; no cover until one is added.
- **Carries over:** name, venue, address, time zone, tickets and prices, Sections & VIP, volunteer tasks and items, FAQs and other add-ons, promotion photos, title font and colors, recap gallery settings.
- **Does not carry over:** date and time, guests, RSVPs, sales, recap photos, page address (a new one is chosen), early bird end date, published status (the copy is a draft).
- A true repeating series, where Daali creates the next date itself, is out of scope.

**[CHECK]** The events engine has no duplicate command today as far as the Nov 21 inventory shows.

---

## 3. The editor

### 3.1 Steps and first-step wording [DECIDED]

Steps in order: first step, Tickets, Sections & VIP (when present), any added items, Publish.

| | Started from a flyer | Any other start |
|---|---|---|
| Step name | Verify Details | Event details |
| Heading | "Review your event page." | "Event details" |
| Sub-line | "Double-check what we grabbed from your flyer. You can make adjustments here, or hit 'Scan different flyer' if needed." | none |
| "View original flyer" | shown | shown only if a flyer or photo was added |
| "Scan different flyer" | shown | not shown |
| Date and time | read from the flyer | Date, Starts, Ends fields |

Other first-step rules carried from before Revision 3's cut-off and still unrecorded:

- **Time zone [DECIDED, Nov 28: ruling E-2]. The event location determines the time zone, not the organizer's location.**
  - If Daali identifies the event city from an uploaded flyer, it sets the corresponding time zone automatically.
  - When the host selects or changes the event city, Daali sets or updates the time zone to match that city.
  - If no event city is identified or selected, the default is the organizer's device time zone.
  - The time zone stays visible and editable.
  - No separate confirmation step, and no time zone confirmation gate on publishing.
  - The corresponding IANA time zone is stored when the host saves.
  - The rule applies the same way across all three creation methods: Upload a flyer, Describe it, and Build it yourself.
  - It supersedes corrections D-5 and the engine's existing restriction against using the device time zone as a fallback.
- **"From your flyer" tags are removed.** [DECIDED]
- **Bottom bar:** Back and Save and continue, centered. On a phone, Preview takes Back's place. [DECIDED]
- **Wording rule:** labels only. No explanatory sentences unless Daaliyah supplies them. No grey hint text inside the FAQ boxes; she has not ruled on the hint text elsewhere. [DECIDED for FAQs, OPEN elsewhere]

### 3.2 Tickets [DECIDED]

- A quiet "This is a free event" checkbox.
- **Free:** "RSVP" with "How many?". RSVP works like tickets without a price: a quantity cap, and the guest picks a quantity.
- **Paid:** one or more ticket types. "General admission" as a fixed title is gone.

Each ticket type:

| Field | Rule |
|---|---|
| Name (optional) | Shown to guests. When blank, guests see "Ticket" [CLAUDE'S CHOICE] |
| Price per ticket ($) | Required |
| Early bird pricing (checkbox) | When checked: "Early bird price ($)" and "Ends" (a date), both required |
| How many tickets? | A count |

- "+ Add ticket type" adds another. Extra types have a trash can.
- **Guest display with early bird:** "$10 through Dec 1, then $15". The order charges the early price until the date.
- Early bird is an early price on the same ticket, per 1.2. It is not a separate ticket type.

### 3.3 Sections & VIP [DECIDED, Nov 23]

Renamed from "Tables & Sections" everywhere.

- Sub-line: "Set up group sections or standalone VIP packages with their own pricing."
- "Choose what you need", then two cards:
  - **Sections:** "Reserve booths, cabanas, or group areas with guest capacity and pricing." · "+ Add section"
  - **VIP Packages:** "Offer standalone VIP upgrades, bottle packages, or perks with their own price." · "+ Add VIP package"
- **Nothing is pre-added.** "do not make sections the default choice. let the host choose."

| Section | | VIP package | |
|---|---|---|---|
| Name · not shown to guests | For seating guests at check-in. Optional [CLAUDE'S CHOICE] | Name | Required |
| Number of guests | Required | Description | Optional. Shown to guests |
| Price | Required | Price | Required |
| How many? | Count | How many? | Count |

- One name per section entry, even when "How many?" is more than one. Daaliyah declined per-unit names: "the host can add the additional info in the name."
- **Required or removed:** if the step is present, it needs at least one complete section or VIP package, or the host removes the step with the trash can (which asks for confirmation). Otherwise publishing is blocked.
- Sections are sold by size and quantity. A guest reserves "an 8-person section", not a specific one, and may take more than one.

### 3.4 Add to your page [DECIDED]

A collapsible list in the left column, under Steps. Current items:

**Volunteers · FAQs · Agenda · Parking · Photo gallery · Additional Info**

Removed: VIP package (now in Sections & VIP), Age requirement (the host uses Additional Info), Table. Fundraising will join this list later (D-6).

Agenda, Parking and Additional Info are still plain text boxes in the mockup and have not been designed further.

### 3.5 Volunteers [DECIDED, Nov 22]

- Sub-line: "Need helpers for your event? Choose how you want to collect volunteer help."
- "Choose what you need", then two cards:
  - **Tasks:** "Ask for help with specific jobs or roles (like Door Check-in or Setup). Can be done anytime or broken into shifts." · "+ Add task"
  - **Items:** "Ask guests to bring physical items, supplies, or donations (like Ice, Water, or Decorations)." · "+ Add item"
- **Task:** a name, a **Shifts** toggle, and "How many?". Toggle on: one or more shifts, each with Starts, Ends and "How many?", plus "+ Add shift".
- **Item:** a name and "How many?".
- Step help text: "Create shifts, items, & tasks".
- No RSVP is needed to sign up, as `README-0C.md` already establishes.

**[CHECK]** The engine stores a shift as one slot with one start and end. A task with several shifts is either several slots sharing a name or a new "task" level above slots. Propose one; do not choose silently.

### 3.6 FAQs [DECIDED, Nov 23]

- "Quick-add common questions": Refund policy, Dress code, Re-entry policy, Bag policy.
- Question and Answer cards, each with a trash can. "+ Add another question".
- A quick-add fills in the question and leaves the answer blank [CLAUDE'S CHOICE]: "Are refunds available?", "Is there a dress code?", "Is re-entry allowed?", "What is the bag policy?".

### 3.7 Photo gallery step

See section 6.

### 3.8 Publish step [DECIDED, Nov 22]

- **Headline:** "Almost there!" while anything is unfinished, "Your event is ready" when nothing is. She offered both; using both this way is [CLAUDE'S CHOICE].
- **Checklist:** each unfinished item is a title, a sub-line and a "Finish" link.

| Title | Sub-line |
|---|---|
| Set ticket prices | Add pricing or mark as free RSVP. |
| Configure Sections & VIP | Add capacity and guest pricing. |
| Add event details | Add the event name, date and start time. [CLAUDE'S CHOICE] |
| Save recap settings | none [CLAUDE'S CHOICE] |

The checklist shows a row only for a feature that exists in the build. M1a has no recap gallery, so the recap row does not render there (E-9). The publish guard also enforces the capability rule in 1.5 (E-6).

- **Page address:** "Choose your page address" with `daali.app/` and the field. "Share link" sits at the far right of that label. The explanatory line under the field is removed.
- Sign-in is required to publish. The sign-in card: "Sign in to Daali", "Please sign in or sign up to publish your event.", Continue with Google, or, email or mobile, Continue, a Terms and Privacy line, Not now.

**[OPEN]** "Share link" appears before the event is published. I recommended it only works once the event is live, matching the rule that a link cannot be shared before sign-in. Not confirmed.
**[CHECK]** Whether the existing sign-in supports Google.

### 3.9 After publishing: "Your event is live!" [DECIDED, Nov 28: approved mockup]

Publishing (after sign-in, when needed) lands the host on a confirmation screen, not on the guest page.

- A green check and the heading **"Your event is live!"**
- The event: flyer thumbnail when there is a cover, name, date and place.
- **"Event link"** with the page address (`daali.app/name`) and a **"Copy link"** button that changes to "Copied".
- Two buttons: **"View event page"** and, once the full dashboard exists, **"Go to dashboard"** (5.2).
- **In M1a the full dashboard is out of scope.** The second button reads **"View guest list"** and opens the basic guest list (section 12) [DECIDED, Nov 28].

No Facebook, Instagram or TikTok buttons here. That pop-up was defined for recap photos (6.2), not for event links.

---

## 4. The guest page [DECIDED]

- The whole flyer or photo, never cropped. No cover when none was added.
- Title, date with time zone, venue and address.
- Rows with inline minus and plus quantity. One combined order: "Continue", then "Your details", then a confirmation.
- **RSVP** row (free) or one row per **ticket type** (paid).
- **SECTIONS** heading, then one row per section size: "Reserve 8-person section", price, quantity.
- **VIP PACKAGES** heading, then one row per package: name, price, description, quantity.
- The two headings sit above their groups, not inside each row. Each shows only when it has rows.
- **Volunteer Sign-Up** is collapsible and starts closed. Open, it lists each task, shift or item with its time, how many are open, and "Sign up".
- **FAQs** and **Photo gallery** (promotion photos) sections when the host added them.
- Nothing shows to guests until it is complete.
- The guest page has **no link to event photos.** See 6.4.
- **Owner only:** the signed-in event owner sees a "View guest list" link on their own event page. Nobody else sees it, and access is enforced server-side (12.6, P-1).

### 4.1 RSVP confirmation [DECIDED, Nov 28: approved mockup]

Flow: the guest sets a quantity, taps "Continue", fills in "Your details" (Name, Email), and confirms.

**Email is required in M1a [DECIDED, Nov 28].** Phone-only registration will be supported in a future milestone.

The confirmation screen:

- A green check and the heading **"You're on the list!"** For an order with money involved: **"You're going!"**
- "See you there, [first name]." (or "See you there." with no name).
- The event name, date and place, and what was reserved ("RSVP × 2 · Free"). A Total line shows only when money is involved.
- **"Confirmation sent to [what they entered]"**.
- Buttons: **"Add to calendar"** and **"Back to event"**.
- A link: **"Change or cancel RSVP"**.

Settled on Nov 28:

- **Change or cancel:** in M1a, changing an RSVP means cancelling and RSVPing again. The engine allows one live RSVP per guest (E-5). The screens for it are not designed.
- **Add to calendar:** a calendar file plus a Google Calendar link.

Not designed: the confirmation email itself, and the screens behind "Change or cancel RSVP".

---

## 5. The host's area [DECIDED, Nov 23–25]

### 5.1 Your events

Where sign-in lands. Sections: Upcoming, Drafts, Past. A "Create event" button.

| Section | Pill | Buttons |
|---|---|---|
| Upcoming | Published | Open, View live page |
| Drafts | Draft | Continue, trash can |
| Past | Ended | Open, Duplicate |

This page is my version, made so Gemini could revamp it. Its layout is not final. Duplicate on past events only is [CLAUDE'S CHOICE]. Selecting several events at once was built by mistake and removed; do not build it.

**[CHECK]** Whether the existing sign-in already gives a host a list of their events.

### 5.2 Event dashboard

One page for a live or a past event. "Host should be able view statics, see guest info, and upload photos."

- **Header:** flyer thumbnail, event name, "Published", date and place.
- **Buttons:** "Manage event" and "Duplicate event".
  - Live event: Manage event opens the original setup page to make changes.
  - Past event: Manage event does not exist.
- **No "View live page" button.** The original full recap settings panel is not on this page. One control stays: the "Allow guest uploads" switch on the Recap Gallery tab (6.2).
- **Tabs:** Overview, Guests, and Recap Gallery. The Recap Gallery tab becomes available only after the event ends.

**Overview**

- Event Snapshot ("Your event performance at a glance."): ticket and section revenue, paid tickets sold with a bar, free RSVPs, and recap photos. The recap photos line shows only after the event ends.
- Tickets & Sections ("Availability across your event."): each ticket type, RSVP and section size with "N of M remaining" and a bar.

**Guests**

- "Guest List" with "Export list".
- Counts: registered guests, paid admissions, free RSVPs.
- Search: "Search guest name or email".
- Filters: All guests, Paid tickets, Free RSVP, Sections & tables.
- Columns: Guest (name and email), Registration, Quantity, Status (Confirmed, Cancelled).

**Recap Gallery:** see section 6.

**[OPEN]** What a host may still change on a live event once guests have RSVP'd or bought.

### 5.3 Fonts and the Daali mark [DECIDED, Nov 25]

- Headings on the dashboard use the same sans-serif as the landing page, the editor and Your events.
- The guest photo gallery keeps a serif event name.
- The Daali wordmark sits centered at the bottom of every page. On the dashboard's Overview and Guests tabs, "Last updated just now" shares that line on the left.
- At the top, the wordmark appears only on the landing page, top left. It is removed from Your events and the sign-in card "for now. I will decide where to place at the top later."
- The wordmark's "D" and lettering are my redraw of a mark in Gemini's pictures. There is no logo file. Do not treat the mockup's drawing as a final asset.

---

## 6. Photo gallery and recap gallery

The two companion documents hold the detail. The decisions below came after them and **override them where they differ.**

### 6.1 In the event builder [DECIDED]

The Photo gallery step holds two cards.

- **Promotion Photos:** "Upload photos to showcase the vibe and promote your event page before it starts." Upload area, thumbnails with an X, "+ Add more". These show on the guest page.
- **Recap Photo Gallery:** "Collect, review, and share event memories after your party wraps." A master toggle, **off by default**. On, it opens four settings inline:

| Setting | Sub-line | Control |
|---|---|---|
| Gallery Visibility | Anyone can view vs. restricted access. | Anyone with the event link / Invited guests only |
| Guest Photo Uploads | Allow guests to upload photos to the gallery. | On / Off |
| Auto-email guests on publish | Automatically notify attendees when recap is live. | On / Off |
| Allow guest social sharing | Enable guests to share gallery photos on social media. | On / Off |

Then "Save settings to unlock recap uploads in your Event Dashboard after publishing." and "Save recap settings". No recap photo upload in the builder.

### 6.2 After the event: the Recap Gallery tab [DECIDED, Nov 24]

- **Uploads unlock only after the event ends.** Confirmed twice.
- **Keep this page simple.** The original full settings panel is not shown after the event. Daaliyah removed the settings card, "Edit settings" and "Recap settings" from this page on Nov 24. The settings are made in the builder, before the event.
- **One control stays: Guest Photo Uploads On / Off.** See "Guest uploads after the event" below.
- **Recap Photos card:** "+ Upload photos", "Publish gallery", tabs "Published (n)" and "Pending Review (n)", the upload area, the photos, "Add more", and a photo counter ("30 / 100 photos used"; 100 is an example, not a decided limit).
- **Each photo has a check box.** There is no trash can on the photo.
- **When photos are checked,** a bar at the bottom of the screen shows the count and three buttons: Download, Share, Delete.
- **Share** opens a pop-up with Facebook, Instagram and TikTok.
- **Pending Review:** Approve and Reject on each photo, plus Approve all and Reject all.
- **Publish gallery** is one-way. Once published, the button reads "Published". The host cannot unpublish the gallery or disable the Recap Gallery itself.
- **After publishing, a "Guest link" row appears** with the gallery address and "Copy link". "When I upload photos and slect publish, there should be a link for me to send to guests to view and uploade."

**Guest uploads after the event [DECIDED, Nov 28: final clarification]**

The host must be able to turn guest photo uploads On or Off after the event, including after the Recap Gallery is published. Guest uploads are also subject to Daali's photo storage limit.

| Host setting | Storage | Result |
|---|---|---|
| On | Available | Guests can upload |
| On | Full | Daali automatically blocks uploads |
| Off | Any | Guests cannot upload, regardless of available storage |

- When the host deletes photos and frees up space, uploads resume automatically if the host setting is still On. No separate action is needed.
- The storage limit counts host uploads, approved guest photos and pending submissions.
- Turning guest uploads Off does not delete existing photos or pending submissions.
- This control is independent of publication. It works before and after the gallery is published.

**The control [DECIDED, Nov 28, from Gemini's design]:** a switch labelled "Allow guest uploads", showing ON or OFF, in the header row of the Recap Photos card, to the left of "+ Upload photos" and "Publish gallery". It is the only setting on this page.

### 6.3 What guests see [DECIDED, Nov 24]

**The link in the email or text opens the gallery directly.** "guests should not have to back to the registration page, click on a link to view photos."

The gallery page:

- "DAALI · EVENT MEMORIES" across the top.
- "← Back to event info", the event name, date and place.
- "Recap Photo Gallery" with the photo count, "+ Add yours" and "Share".
- Large photos, each with Share and Download.
- "Want your photo removed? Report a photo".

**The guest upload sheet [DECIDED, Nov 28: approved mockup]**

"+ Add yours" opens a mobile bottom sheet. It replaces the upload screen in the first recap handoff.

- **Heading:** "Add your photos". Description: "Upload photos to the [event name] recap gallery. All photos are pending review before being published."
- **Upload area:** "Tap to upload photos (JPG or PNG, up to 10MB each)".
- **Selected photos** show as thumbnails before submitting. A guest can remove or replace each one.
- **At most 5 photos per submission.** The "+ Add more" tile stays until five are selected, then goes away.
- **The five-photo limit is separate from the gallery's storage allowance.** If only three slots remain in the gallery, the guest can submit at most three.
- **A guest may submit again** while guest uploads are enabled and storage remains.
- **Optional fields:** "Your name (optional)" and "Add a note (optional)". No Daali account and no email address is required.
- **Notice above the button:** "By submitting, you confirm you have permission to upload these photos. Approved photos may appear in the event gallery, and you can request their removal." Final legal wording will be reviewed separately.
- **Separate checkbox, unchecked by default, not required:** "Allow the organizer to use my photos in future event promotions (optional)". It is independent of permission to show the photos in the gallery, and the guest's choice is stored with the submission.
- **Button:** "Submit photos". Footer: "Powered by Daali".
- **After submitting:** heading "Photos submitted!", message "Your photos have been sent to the organizer for approval. Thanks for sharing your memories!", and a way back to the gallery. Nothing implies the photos are already public. Submissions go to Pending Review.

**When uploads are available:** the event has ended, the host has Guest Photo Uploads on, and storage remains.
**When they are not** (host turned uploads off, storage is full, or the event has not ended): the upload action is disabled and the sheet reads "Photo uploads are currently unavailable." Guests are never shown the host's storage allocation or settings. Uploads return automatically when the host frees space, if the setting is still on.

Three points are [CLAUDE'S CHOICE], stated to Daaliyah when she approved the mockup:

- Tapping "Submit photos" is the acknowledgment of the terms, since the notice begins "By submitting". There is no second required checkbox.
- This sheet shows only "Powered by Daali", not the shared Daali mark at the bottom.
- "+ Add yours" on the gallery page is hidden when uploads are unavailable. The "unavailable" message shows on the sheet for a guest who already has it open.

### 6.4 Removed [DECIDED]

- "View event photos" on the event page. "why is view even photos on the page where guest rsvp? that doesn't make sense."
- "View live page" on the dashboard.

### 6.5 Open on the recap gallery

- **[OPEN]** Guest sharing after the event. The Nov 28 clarification keeps the Guest Photo Uploads control and says the full settings panel is not needed. It does not say whether Allow guest social sharing can also be changed after the event. Until Daaliyah says otherwise, treat Gallery Visibility, Auto-email and guest sharing as set in the builder only.
- **[OPEN]** The tab reads "Published (24)" before the gallery is published. The first handoff called those photos "ready".
- **[OPEN]** Sending the link by text. The documents cover email only. Text needs guests' phone numbers and consent.
- **[OPEN]** What "Report a photo" does, and what Daali does when a host ignores a removal request.
- **[OPEN]** What per-photo Share does for a guest.
- **[OPEN]** "Invited guests only": Daali has no invitations. How a guest is recognized without an account.
- **[OPEN]** The gallery's photo allowance, resizing, and how long a gallery stays up. The file-size wording is now 10MB in both places, and the per-submission limit is 5 (6.3).
- **[OPEN]** Screening uploads for explicit content before they reach the host.
- Not designed: tapping a photo to enlarge it; the recap email in the mockup.

---

## 7. Open decisions carried from Revision 3

Still unanswered:

- ~~Whether a simple RSVP guest list is in the first milestone.~~ Decided Nov 28: yes, with CSV export (section 12).
- ~~Whether email is required to RSVP.~~ Decided Nov 28: required in M1a (4.1).
- ~~Changing the page address after publishing: now or later.~~ Decided Nov 29: deferred to a future milestone (12.11).
- ~~Flyer reading limits.~~ Approved Nov 28 (12.7).
- ~~Upload checks.~~ Approved Nov 28 (12.8).
- The daily spending ceiling for readings.
- Daaliyah supplying 20 to 30 real flyers to choose the reading model.
- ~~The wording a published page uses for sections before payments exist.~~ Decided Nov 28: "Online reservations unavailable." (12.5, N6).
- F-3, separately.

---

## 8. What this means for M1a

M1a is one real flow: upload a flyer, review the draft, preview, publish, and take a free RSVP. From this document, fold in:

1. **The editor does not assume a flyer** (1.1). Cover optional; flyer wording and links conditional.
2. **First-step names and wording** (3.1), including the time zone rule.
3. **RSVP as a quantity with a cap** (3.2, free case only). At most 20 per order (E-4). Email required (4.1).
4. **Publish step copy** (3.8) and the sign-in card.
5. **Guest page rules** (section 4) for what M1a renders.
6. **File types:** JPG or PNG, up to 10 MB.
7. **The Daali mark** at the bottom of pages and top left of the landing page (5.3), using a placeholder until a real logo file exists.
8. **The unreadable flyer page and its recovery rules** (2.1). This is part of the flyer flow.
9. **The event-published screen** (3.9) and **the RSVP confirmation screen** (4.1).
10. **A basic guest list with CSV export** (section 12), on its own page, using the Guests tab in 5.2 as its layout.
11. **Sections shown as information only** (D-1), with the line "Online reservations unavailable.", under the step name "Sections & VIP". No VIP packages in M1a (section 12).

Not in M1a: Describe your event, Build it yourself, Copy a past event, paid ticket types, early bird pricing, Sections as bookable items, VIP packages, Volunteers, FAQs, both photo galleries, Your events, and the full event dashboard (only the basic guest list is in). Each needs a plan and Daaliyah's approval.

---

## 9. Where this overrides earlier documents

| Earlier | Now |
|---|---|
| "Tables & Sections" | "Sections & VIP" |
| "General admission" with one price | Ticket types with optional names; early bird pricing per type |
| One empty section pre-added | Nothing pre-added; host chooses Section or VIP package |
| VIP package, Age requirement and Table under Add to your page | Removed from that list |
| Volunteers, FAQs, Photo gallery as text boxes | Structured steps (3.5, 3.6, section 6) |
| Notes-versus-flyer question | Removed; notes stay, flyer fills gaps |
| Recap handoff: settings and management reachable from a settings screen | Settings inline in the builder only |
| Revised recap decisions §4: full settings summary, "Edit settings" and master toggle on the post-event dashboard | No full settings panel after the event. Guest Photo Uploads On / Off stays available, as the revised decisions §3 and §6 already said (6.2) |
| Recap handoff §5, §7: gallery reached from the event URL | The guest link opens the gallery directly; no photos link on the event page |
| Recap handoff §6: guest submission screen with a 15MB note | The bottom sheet in 6.3: up to 5 photos per submission, 10MB each, optional name and note, confirmation state, unavailable state |
| Publishing dropped the host onto the guest page | The "Your event is live!" screen (3.9) |
| Build handoff F9: guest page with a short name, the price beneath, and a button | Section 4: rows with inline quantity and one combined order (E-7) |
| Corrections D-5: time zone suggested from the city, confirmed by the organizer, publish blocked until confirmed | The event's city sets the zone; device zone when no city is known; visible and editable; no confirm step and no publish gate (3.1, 12.3) |
| Engine comment on `DaaliEvent.timezone`: "never derived from the browser" | The device time zone is the allowed fallback when no event city is known. The IANA zone is stored when the host saves (12.3) |
| "Go to dashboard" on the published screen | "View guest list" in M1a (3.9), landing on a standalone guest list page (12.5) with a permanent owner-only URL (12.6) |
| Corrections §6 and section 7: proposed reading limits | The approved limits in 12.7 |
| Corrections Q-2: upload checks undecided | The approved checks in 12.8 |
| Corrections D-1 proposal "Reservations opening soon" | "Online reservations unavailable." (12.5) |
| Corrections §6: 7-day expiry for drafts | Applies to anonymous drafts only, not to signed-in organizers (section 12) |
| Corrections D-8: "Add to your page" is Additional Info only in M1a | Unchanged for M1a. The six-item list in 3.4 is for later milestones |
| "Phone or email" on "Your details" | "Email", required, in M1a (4.1) |
| No design for a flyer Daali can't read | The "Oops...Something went wrong." page and its recovery rules (2.1) |
| Dashboard tabs Overview, Tickets & Sections, Guests, Recap Gallery | Overview, Guests, Recap Gallery |
| Build handoff §5 rules 6 and 7: Daali classifies the flyer's lettering and takes a palette from the flyer as the starting title font and page colors | In M1a Daali does not derive font or colors from a flyer. Every event starts as CLEAN and DAALI_BLUE; the host changes them with the Page Style options (12.18) |
| The slice C flyer screenshots showing a serif title with navy and gold, and a sample flyer with detail lines | Superseded for font, colors and flyer artwork. Layout approval stands. The mockup now opens every event as Clean and Daali blue with the supplied Skyline flyer (12.18) |
| Daali logo in top bars | Bottom of every page; top left on the landing page only |

---

## 10. Flows not yet designed

**For the first build**
- A file of the wrong type or over the size limit: the message on the upload screen itself. (The unreadable flyer page is now decided; see 2.1.)
- The confirmation message a guest receives after an RSVP, and how they change or cancel. (The on-screen confirmation and the event-published screen are now decided; see 4.1 and 3.9.)
- Sign-in from the landing page.

**Before paid tickets**
- Guest payment.
- Host payout setup (D-10: required only when selling).
- What can be edited on a live event after sales.

**Before event day**
- Check-in at the door.
- What a guest fills in after "Sign up" on a volunteer task, and the host's volunteer roster.
- The event page once the event is over, sold out, or closed.

**Smaller**
- Agenda, Parking and Additional Info beyond a text box.
- Your events for a host with no events.
- Explore events (mocked Nov 20, never reviewed).

---

## 11. The mockup

- **Link:** https://claude.ai/artifact/8QqDbgi2gCGAHkME7QqLRZ#play-Main
- **Source file sent to Daaliyah:** `daali-flyer-mockup-source.html`, refreshed Nov 25. It replaces the Nov 21 copy.
- **How the screens are made now:** Gemini designs a screen as a picture; Claude recreates it in the mockup. Where a Gemini picture conflicted with an earlier decision by Daaliyah, the earlier decision was kept and she was told.

Treat the mockup as a picture of behavior, not as code to port:

- It is one generated file with stand-in logic. The notes reader, the flyer "reading", uploads, sharing, downloads, emails and all figures on the dashboard are faked.
- Photos are coloured tiles. The sample flyer is the Skyline All-White Day Party photo flyer Daaliyah supplied, shown as supplied (12.18).
- A few "Mockup only" links exist to reach screens that would otherwise need time to pass.
- The standalone guest list (12.5, C-3) now shows the M1a figures and filters from P-3 (12.6) with four sample free RSVPs. The full dashboard's Guests tab keeps the later-milestone design.
- On the guest page, a "Mockup only" switch shows the page as the signed-in owner, which reveals the "View guest list" link. After publishing, "View event page" opens it in owner view.
- Sections appear as bookable by default, which is the later-milestone design. A "Mockup only" switch on the guest page shows the first-milestone, information-only display.
- The mockup's city list for time zones is a stand-in. The rule is in 12.3 and 12.5.
- Thumbnails still crop the flyer and assume a 4:5 shape. The build must not.
- Claude checked its logic by script after every change. On Nov 28 Claude also walked the guest flow in a browser and captured the slice C screenshots (12.10). Screens outside that flow have not been seen rendered by Claude; Daaliyah's screenshots are the visual check for those.

---

## 12. Rulings on Claude Code's review, November 28

Claude Code reviewed this document against the repository at `121bd5c` and raised conflicts E-1 to E-9 and several questions. Daaliyah's rulings, in her words where quoted: "I approve all your recommended rulings except E-2, which is superseded by my revised time zone decision."

### 12.1 Which files are authoritative [DECIDED]

The latest addendum and the latest mockup source are authoritative, including section 8's items for the unreadable flyer page, the event-published screen and the RSVP confirmation. At the time of the ruling those were the "(1)" addendum and the "(2)" mockup in Daaliyah's Downloads folder. This revision and the mockup source sent with it are newer still and replace them.

**Claude Code reviews the current mockup before implementation** [DECIDED]. Its earlier findings M1 to M9 were made against the Nov 21 mockup, which no longer exists in that form.

### 12.2 Rulings

| # | Issue | Ruling |
|---|---|---|
| E-1 | The engine cannot hold a draft with no title, start or time zone | **Approved.** The draft record (slice A2) holds every incomplete draft, for anonymous and signed-in organizers alike. A `DaaliEvent` is created at the first complete save. The engine's three required columns are not relaxed |
| E-2 | Time zone: this document's 3.1 against corrections D-5 and the engine's "never derived from the browser" comment | **Decided by Daaliyah** (not Claude's recommendation). The event location determines the time zone. Full text in 12.3 and 3.1 |
| E-3 | No price exists on the Events path; early bird is built only for legacy boards | Noted. No ruling needed. Prices and early bird on Events are new work in a later milestone |
| E-4 | `MAX_PARTY = 20` is fixed in `registerForEvent` | **Keep 20** as a fixed per-order ceiling for now |
| E-5 | One live registration per guest | **Accepted for M1a.** Changing an RSVP is cancel, then RSVP again |
| E-6 | The publishing requirement in 1.5 is not enforced | **Add the check** to the publish guard |
| E-7 | Build handoff F9 and section 4 disagree on the guest page | **Section 4 wins.** Now listed in section 9 |
| E-8 | "Up to 10 MB" is not the reading service's limit | **Approved as planned:** keep 10 MB for the upload, reduce the image before reading, keep JPG and PNG only |
| E-9 | The publish checklist has a recap row M1a has no feature for | **Approved:** show only rows for features that exist |
| Shifts | How a task with several shifts is stored | Claude Code's proposal (flat slots with a nullable task-group id and task name) is acceptable. Nothing is built now |

### 12.3 E-2, time zone [DECIDED]

Daaliyah's ruling, as given:

**The event location determines the time zone, not the organizer's location.**

- If Daali identifies the event city from an uploaded flyer, automatically set the corresponding time zone.
- When the host selects or changes the event city, Daali automatically sets or updates the time zone to match that city.
- If no event city is identified or selected, default to the organizer's device time zone.
- The time zone must remain visible and editable.
- No separate confirmation step or time zone confirmation gate is required for publishing.
- Store the corresponding IANA time zone when the host saves.

This rule applies consistently across all three event creation methods: Upload a flyer, Describe it, and Build it yourself.

This ruling supersedes D-5 and the existing engine restriction against using the device time zone as a fallback. The comment on `DaaliEvent.timezone` ("never derived from the browser") no longer describes the rule and should be updated when the work is authorized.

Both follow-up questions were settled on Nov 28; see 12.5 (C-1 and C-2). **No further design discussion is needed for the time zone.** Claude Code handles the technical implementation within the approved requirements.

### 12.4 Scope rulings for M1a [DECIDED]

- **Sections & VIP:** sections only, shown as information and not bookable, per D-1. VIP packages wait for the payments milestone. The step keeps the name "Sections & VIP".
- **Guest list:** a basic guest list is in M1a, **including CSV export.** The full dashboard remains out of scope. The Guests tab in 5.2 is the design reference.
- **The second button on the published screen reads "View guest list" in M1a** and opens that guest list.
- **VIP packages and the full dashboard stay in the overall product mockup.** Both remain outside the M1a implementation scope.
- **Email is required for M1a only.** Phone-only registration will be supported in a future milestone.
- **The seven-day draft expiration applies to anonymous drafts only,** not to signed-in organizers.
- **Add to calendar:** a calendar file plus a Google Calendar link.

### 12.5 Rulings on Claude Code's review of the current mockup, November 28 (late)

Claude Code reviewed the current mockup (findings N1 to N13, replacing M1 to M9) and raised C-1 to C-8. Daaliyah: "Approve all recommended rulings with the following clarifications."

**Time zone (C-1, C-2) [DECIDED]. No further design discussion.**

- **C-1 approved:** resolve a city to an IANA zone from a city-to-IANA dataset, not a hand list or loose text matching.
- **C-2 approved:** track whether the time zone was automatically assigned or manually selected.
- **Preserve the host's manual selection.**
- **No additional suggestion message, confirmation step, mockup screen or publishing gate.** Daaliyah declined the "quiet note offering the new zone".
- Claude Code handles the technical implementation within these requirements and 12.3.

**Sections shown as information (N6) [DECIDED]**

- Wording: **"Online reservations unavailable."**
- Do not imply that reservations will become available soon. "Reservations opening soon" is rejected.
- In the mockup the row reads "8-person section", the price, and that line where the quantity buttons would be. The word "Reserve" is not used.

**Other rulings [DECIDED]**

| # | Ruling |
|---|---|
| C-3 | **Approved.** "View guest list" lands on a standalone guest list page that reuses the Guests tab layout, with no Overview or Recap tabs and no "Manage event" or "Duplicate event" buttons |
| C-4 | **Approved.** Drop the "Save recap settings" row and its publish block in M1a. Keep "Configure Sections & VIP", keyed to sections only |
| C-5 | **Approved as intended.** A Sections step that is present must be completed or removed before publishing, even though sections cannot be booked in M1a |
| C-7 | **Approved.** Signed-in incomplete drafts have no expiry for now. They stay until the host deletes them. A retention rule can come later |
| N5 | **CSV export fields approved:** name, email, registration, quantity, status and date registered. **Cancelled registrations are included** and marked by status. Claude Code specifies the file details (encoding, filename) in its plan |
| N1 | **Remove the obsolete time zone confirmation logic.** Done in the mockup; the build must not carry it |
| N13 | **Corrected.** The gallery-sharing link (the "Guest link" the host copies after publishing the recap gallery, 6.2) **remains an approved future feature.** What was removed is the "View event photos" button on the RSVP page (6.4). Leave the link out of M1a, not out of the product |

C-6 (email required matches the engine) and C-8 (page address rules needed for A1) need no ruling. `vanity-path-addendum.md` Rev 4 was sent to Daaliyah on Nov 28 for her Downloads folder.

The question of how a host gets back to the guest list in M1a was settled as P-1 (12.6).

**Milestone boundaries and outstanding approvals are unchanged.**

### 12.6 Rulings on Claude Code's updated plan, November 28 (P-1 to P-5) [DECIDED]

Daaliyah: "Approve all three recommendations." And: "No additional scope expansion."

| # | Ruling |
|---|---|
| P-1 | **Approved.** The guest list has a permanent, owner-only URL. The event page shows a **"View guest list"** link. **The link must only be visible to the authenticated event owner, and access must be enforced server-side.** Everyone else gets neither the link nor the page |
| P-2 | **Approved.** "Date registered" is in the CSV export only, not a column on screen |
| P-3 | **Approved.** In M1a the guest list shows **Registered guests** and **Free RSVPs**, with filters **All**, **Free RSVP** and **Cancelled**. **Registered guests must reflect the total confirmed guest quantity, excluding cancelled registrations** |
| CSV | **Approved as Claude Code proposed:** filename `guests-<page-address>-<YYYY-MM-DD>.csv`; UTF-8 with BOM; CRLF newlines with RFC 4180 quoting; header `Name,Email,Registration,Quantity,Status,Date registered`; cancelled rows included; date registered in ISO 8601 with the event's UTC offset; ordered by date registered, ascending. **Formula-injection protection approved:** a value starting with `=`, `+`, `-` or `@` gets an apostrophe prefix |
| Drafts | **Signed-in draft deletion approved** for M1a, since those drafts do not expire |
| P-4, P-5 | No further discussion. The mockup's bookable-section default and its export label flip are mockup conveniences and are not ported |

[CLAUDE'S CHOICE] in the mockup, not ruled on: "Free RSVPs" counts confirmed RSVP registrations (the sample shows 7 registered guests from 3 RSVPs), and the "Free RSVP" filter lists confirmed registrations while "Cancelled" lists cancelled ones. Claude Code should state its reading in the plan.

### 12.7 Flyer reading limits [APPROVED, Nov 28]

- 3 scans per anonymous session per day.
- 20 scans per signed-in organizer per day.
- 30 scans per IP address per day.
- One image per scan.
- Internal processing failures do not consume the user's allowance.
- Editing, saving or reopening a draft does not trigger another scan.
- Limits must be configurable.
- Manual event creation remains available when the reading limit is reached.

This replaces the proposed numbers in section 7 and in corrections §6.

### 12.8 Upload checks [APPROVED, Nov 28]

- JPG, JPEG and PNG only.
- Maximum 10 MB before optimization.
- Validate actual file content and perform server-side validation.
- Reject corrupted or invalid images.
- Do not reject an image solely because it is blurry.
- Optimize the image internally before sending it for AI processing.
- Preserve the original image proportions without cropping.
- If Daali cannot extract event details from a valid image, retain it as the cover and allow manual entry or another upload.

This answers Q-2. It is consistent with 2.1.

### 12.9 Still pending

**Slice C screenshots: approved Nov 29.** See 12.10. No longer pending.

**F-3: closed. Rev 2 merged into `integration/daali-event` on Nov 29** (head `5e1255e`). See 12.13 to 12.15. Nothing in this section is pending. Slice A was authorized on Nov 29 (12.16).

**`vanity-path-addendum.md` Rev 4: received.** Claude Code read it for the final plan (findings R-1 to R-5, ruled on in 12.11). Earlier note: it had to reach Claude Code before slice A1 could be planned. It was sent to Daaliyah on Nov 28 and again on Nov 29, and is also in the Daali project. Daaliyah, Nov 29: Claude Code must receive Rev 4 before implementing A1.

**The plan is approved with corrections (12.11). Slice A only is authorized (12.16). Every later slice, every migration and every `npm run db:deploy` needs Daaliyah's separate approval.** No additional scope expansion.

Not blockers for M1a, and still open in section 7: the daily spending ceiling for readings and the set of 20 to 30 real flyers (both matter when a real reader replaces the fixture), and those two only. Changing the page address after publishing was deferred on Nov 29 (12.11).

### 12.10 Slice C screenshots and landing page [APPROVED, Nov 29]

**Slice C screenshots: approved.** The screenshots are in `daali-sliceC-screenshots.zip` (8 mobile, 7 desktop, plus one sheet of each), captured from the live mockup on Nov 28. Daaliyah's approval, in her words:

- Approve the single centered-column guest page across desktop and mobile.
- Approve the event pages with and without flyers.
- Approve the owner-only guest list link.
- Approve the free RSVP flow, information-only sections, guest details and confirmation screens.
- No additional screenshot is required for the desktop no-flyer owner view.
- All mockup-only labels, switches, demo navigation and simulated address bars must be excluded from production.
- Previously approved image display, access control and milestone requirements remain applicable.

What "mockup-only" covers in the screenshots, so none of it is built: the black "Demo · n of 4" bar and "Exit demo", the `daali.app/...` address bar drawn inside the page, the line "This is what your guests see when they open your link.", the two blue "Mockup only" switches (owner or guest view; sections bookable or information only), "Mockup only: finish demo", "Demo only. No payment is taken.", and the pretend "Sign in to Daali" dialog's instant success.

There is no separate desktop layout. The guest page is one centered column at every width.

**Landing page: approved.** "Sign in" stays at the top right and "How do you want to start?" stays above the event creation options. The top of the page was matched to Daaliyah's picture on Nov 28: Daali at the top left, a grey "FROM FLYER TO LIVE LINK", an outlined "Reserve a section" pill in the small page preview, and "JPG or PNG · up to 10 MB" under "See Demo →".

**Sample flyer.** The mockup's sample flyers (free, paid, January) are now a photo flyer made from an image Daaliyah supplied. They are sample content for the mockup only. Nothing about flyer handling changes.

No further design revisions are requested.

### 12.11 Final M1a plan: approved with corrections [DECIDED, Nov 29]

Claude Code returned the final M1a plan (slices A, A1, A2, B, C, D, E, F), the F-3 test results, and findings R-1 to R-5 from reading the vanity path addendum Rev 4. Daaliyah: "The M1a implementation plan is approved with these corrections. Implementation authorization remains pending final F-3 patch review."

**A1, vanity address**

- Claim the vanity address at publish.
- Changing the vanity address after publishing is deferred to a future milestone. `changeVanityPath` is not built in M1a.
- Preserve the approved Rev 4 architecture without implementing out-of-scope functionality.

**A2, anonymous drafts**

- Informational wording, exactly: **"Sign in to keep your draft and access it later."** It replaces the plan's proposed warning about a lost cookie.
- Do not introduce a mandatory sign-in step before event creation.

**Rulings on R-1 to R-5**

| # | Ruling |
|---|---|
| R-1 | **Approved.** Add `merch` to the reserved address list, with the proposed normalization checks (compare normalized path keys, skip private folders) |
| R-2 | **Approved.** `/e/<slug>/guests` is the permanent, owner-only guest list URL |
| R-3 | **Approved.** A vanity address is required at publish. Prefill it from the event title when a valid address can be generated. Otherwise leave it empty and require the organizer to enter a valid address |
| R-4 | **Approved.** The address is chosen on the Publish step |
| R-5 | **Approved.** Standard short time zone labels, with a GMT offset fallback where appropriate. No further design discussion |

**F-3**

- The reported test results are accepted.
- Claude Code provides the complete patch/diff and the original issue explanation for final approval.
- F-3 stays isolated to `scripts/test-db.mjs`. `ci.yml` is not modified.
- The proposed branch and PR delivery (`fix/test-db-tcp-readiness` off `121bd5c`, one commit, PR into `integration/daali-event`) is approved, subject to final patch approval.
- No changes to main, development or production databases.

**Implementation controls**

- Each database migration and each `npm run db:deploy` requires separate explicit approval.
- Real AI flyer reading remains subject to D-4 approval.
- All previously approved milestone boundaries are maintained.
- Settled product and design decisions are not reopened unless a genuine implementation blocker is discovered.

### 12.12 F-3: revision required, not approved [DECIDED, Nov 29]

Claude Code supplied the complete diff and the issue explanation. Claude (design session) reviewed it against `scripts/test-db.mjs` and `ci.yml` at `121bd5c` and found a defect. Daaliyah's ruling:

**The defect.** The readiness probe uses `select'ready'` through a helper configured with `shell: true`. On Linux, the shell strips the single quotes, resulting in invalid SQL. CI's event-database job runs `npm run test:db:up` on `ubuntu-latest`, so the probe could never succeed there. The submitted tests ran on Windows only.

**The revision.** Use a cross-platform statement, such as `select+1`, and validate the returned value of `1`.

**Acceptance criteria**

- Verify the revised probe on Windows and Linux.
- Require three consecutive successful TCP queries.
- Confirm that unsuccessful readiness checks terminate with a nonzero exit code before migration execution.
- Confirm all 32 existing migrations apply successfully to the disposable test database.
- Confirm the existing schema-equality assertion passes.
- Provide the complete revised diff and test results.
- Keep changes isolated to `scripts/test-db.mjs`.
- Do not modify `ci.yml`, database configuration, schema or migrations.

**Following patch approval**

- Create `fix/test-db-tcp-readiness` from the verified integration branch head.
- Submit one commit through a PR targeting `integration/daali-event`.
- Require the event-database CI job to pass before merge.
- Save the revised patch in a durable location outside the repository.

No changes to main, development or production databases. M1a implementation remains unauthorized pending final approval. All previously approved rulings and implementation controls remain unchanged. Settled product and design decisions are not reopened.

### 12.13 F-3 Rev 2: approved for PR [DECIDED, Nov 29]

Claude Code revised the probe to `select+1`, checking for `1`, and reported results against each criterion in 12.12. Claude (design session) read the saved patch from `C:\Users\dtate\daali-backups\f3-test-db-readiness\` and confirmed: it applies cleanly to `scripts/test-db.mjs` at `121bd5c`, the result is identical to the saved revised file, one file changes (65 added, 10 removed), the three checksums match, and the only code change from the rejected version is the query and the value checked. The full script, migrations included, has run on Windows only; the CI job is the Linux check.

Daaliyah approved `scripts-test-db-f3-rev2.patch` (SHA256 `ca224ccf4ba74e6b19f2d02d29c658e2e77e631555f034114b03dbc9c27ede9a`) under these conditions:

- Create `fix/test-db-tcp-readiness` from `121bd5c`.
- Create one commit modifying only `scripts/test-db.mjs`.
- Open a PR targeting `integration/daali-event`.
- Verify that the event-database CI job passes on Linux.
- Report the CI results before merging.
- Do not modify `ci.yml`, schema, migrations or database configuration.
- No changes to main, development or production databases.

**Merge requires Daaliyah's separate approval after successful CI verification.**

**M1a implementation remains unauthorized until Daaliyah explicitly approves it.** All previously approved rulings and implementation controls remain unchanged.

### 12.14 F-3 Rev 2: delivered, CI green, awaiting merge approval [Nov 29]

Claude Code carried out 12.13. Execution record:

| Step | Result |
|---|---|
| Branch | `fix/test-db-tcp-readiness`, created from `121bd5c` in a separate worktree so no existing checkout was disturbed |
| Patch | `scripts-test-db-f3-rev2.patch` applied; the resulting file is sha256 `3dfd1da749f59d97360a775306a9822fcd987f0c2239756675b43a168c97eec4`, identical to the approved saved copy |
| Commit | `e60e7d69fdb684359040bb313edf2c037e76face` — one file, `scripts/test-db.mjs`, 65 added, 10 removed, no line-ending change |
| PR | **#6**, `fix/test-db-tcp-readiness` into `integration/daali-event` |

**CI: all five check runs passed.** `event database and concurrency suites`, `typecheck and tests` (each reported twice, for the push and the pull request) and `Vercel Preview Comments`.

The decisive evidence is in the event-database job log, on the Ubuntu runner — the platform where the rejected `select'ready'` form could never have parsed:

```
waiting for postgres..+++ ready
32 migrations found in prisma/migrations
All migrations have been successfully applied.
migrations applied: 32 of 32
event tables present: 12 of 12
```

Two dots are failed TCP probes, the three plus signs the consecutive successes that release the loop. The four suites reported 5, 6, 5 and 7 tests, 23 passing, **0 failed and 0 skipped**, so the "a skip is a failure here" gate was satisfied rather than bypassed.

`ci.yml`, `prisma/schema.prisma`, `prisma/migrations` and database configuration were not modified. Nothing was run against main, development or production.

**Not merged.** Merge awaits Daaliyah's separate approval, per 12.13. **M1a implementation remains unauthorized.**

### 12.15 F-3 Rev 2: merged [Nov 29]

Daaliyah approved the merge. Claude Code merged PR #6 into `integration/daali-event`.

| Item | Result |
|---|---|
| Merge | PR #6 only, merged with a SHA guard pinned to `e60e7d6` so nothing else could land |
| Integration branch head | **`5e1255e6c08f6663a6bdaa7dba991fd4904783fa`**, parents `121bd5c` and `e60e7d6` |
| Difference from `121bd5c` | `scripts/test-db.mjs` alone, 65 added, 10 removed |
| File on the branch | sha256 `3dfd1da749f59d97360a775306a9822fcd987f0c2239756675b43a168c97eec4` — identical to the approved patched file |
| Approved commit in history | `e60e7d6` confirmed an ancestor of the branch head |
| Working trees | Clean. No tracked file is modified in any worktree |
| Temporary worktree | `daali-f3` removed from git's registry and from disk; the registry lists only the five long-standing worktrees |

The branch `fix/test-db-tcp-readiness` still exists locally and on the remote; it was not deleted, as that was not part of the instruction.

**Deferred, not actioned:** the Node.js 20 deprecation notice in CI, which comes from `actions/checkout@v4` and `actions/setup-node@v4`. It is a separate maintenance task and touches `ci.yml`, which remains out of scope here.

No changes were made to main, or to the development or production databases.

**M1a implementation remains unauthorized** until Daaliyah explicitly approves it. All implementation controls remain in effect, including separate approval for each migration and each `npm run db:deploy`.

### 12.16 M1a implementation: Slice A authorized [DECIDED, Nov 29]

Daaliyah: "F-3 is closed. I approve beginning M1a implementation with Slice A only."

Implementation requirements, in her words:

- Start from the verified integration branch head `5e1255e6c08f6663a6bdaa7dba991fd4904783fa`.
- Follow the current approved addendum, mockup, and final M1a implementation plan.
- Implement only the approved Slice A scope.
- Prepare the schema changes and proposed migration for review.
- Provide the complete schema diff, migration SQL, affected files, test results, and any identified risks.
- Obtain separate explicit approval before applying any migration or executing `npm run db:deploy`.
- Do not modify main or the development or production databases.
- Do not proceed to Slice A1 without my approval.
- Do not reopen settled design decisions unless a genuine implementation blocker is discovered.
- No scope expansion.

Also: the merged branch `fix/test-db-tcp-readiness` may be deleted locally and remotely. The Node.js 20 deprecation cleanup remains deferred.

**Authorized: Slice A only.** Slice A's approved scope is in the final plan as corrected in 12.11: the M1a fields on `DaaliEvent` (optional cover with intrinsic width and height, provenance stored but not displayed, sections with price and seat count, Additional Info as the single "Add to your page" block, and `timezoneSource` alongside the required `timezone`), and the updated comment on `DaaliEvent.timezone`. No ticket, price, reservation or payment tables.

### 12.17 Slice A review: migration approval pending corrections [DECIDED, Nov 29]

Claude Code prepared Slice A on `feat/daali-m1a-slice-a` (uncommitted, unapplied): two enums, six columns on `DaaliEvent`, a new `DaaliEventSection` model, and migration `20261129000000_daali_m1a_slice_a`. Daaliyah: "Review complete. Migration approval pending corrections."

**Page style**

- Title font and Page colors are part of the approved event page experience.
- Claude Code proposes the minimum schema additions necessary to persist both selections within the existing Slice A migration.
- Do not expand the approved customization features. Provide the proposed fields and defaults for review.

**Cover validation**

- Review the `daali_events_cover_complete` CHECK constraint for PostgreSQL NULL semantics. Explicitly require both image dimensions to be non-null when a cover exists.
- Test every incomplete cover-field combination, including missing width and missing height independently.
- Why: a CHECK passes when its expression is NULL. As written, a cover with a URL and a source but only one dimension evaluates to NULL and is accepted. The first tests did not cover that combination.

**Section names**

- Reconcile the section name schema comment with the approved guest page design and final implementation plan. Follow the authoritative design without introducing new requirements.
- For reference, the authoritative design is 3.3 and 12.5: the name is optional and is not shown to guests; the guest row reads the size ("8-person section"), the price, and "Online reservations unavailable."

**Additional rulings**

- R-A1: cover-kind provenance only is approved. No per-field provenance.
- R-A2 through R-A6: the proposed direction is accepted, subject to the cover constraint correction.
- Import the current authoritative addendum, mockup, Rev 4 and corrections into the repository through a **separate documentation-only commit**. Exclude obsolete documents and sensitive information.
- Prepare the migration undo script. Document any potential data loss associated with executing it.
- Provide the revised schema diff, migration SQL and test results for review.
- Include explicit verification of the new sections table in the database tests; do not rely solely on the existing 12-table CI assertion.

**No migration execution or `npm run db:deploy` is authorized.** After approval of the revised changes, the implementation is submitted through a PR and requires successful Linux CI verification. Do not proceed to A1 or reopen settled design decisions.

### 12.18 Page style defaults [DECIDED, Nov 29]

Daaliyah's clarification, in her words:

- We moved away from the original basic sample flyer and replaced it with the Skyline All-White Day Party photo flyer.
- The default event page styling should be CLEAN and DAALI_BLUE, regardless of whether a flyer is uploaded.
- Hosts can customize the title font and page colors using the existing Page Style options.
- Daali should not automatically derive font or color selections from uploaded flyers in M1a.
- The sample flyer's styling is illustrative and does not establish application defaults.
- All other approved Slice A corrections and implementation controls remain unchanged.

What this means for the build:

- Slice A's defaults are `titleFont = CLEAN` and `pageTheme = DAALI_BLUE`, replacing the proposed SERIF and NAVY_GOLD.
- The flyer reading (slice D) does not propose or set a font or colors. Build handoff §5 rules 6 and 7 do not apply in M1a.
- **The mockup was updated the same evening to match.** Every start, flyer included, now opens as Clean and Daali blue, and the two sentences that said Daali took the font and colors from the flyer were removed from the Page Style panel. The sample flyer is now exactly the Skyline All-White Day Party photo flyer Daaliyah supplied: the title and "Daali", with no added detail lines. One flyer image is used everywhere; there are no separate paid or January versions.
- The slice C flyer screenshots in `daali-sliceC-screenshots.zip` were captured before this and show the serif, navy and gold look and the earlier flyer with detail lines. Their layout approval (12.10) stands; their font, colors and flyer artwork are superseded by this section.

### 12.19 Slice A: approved for PR [DECIDED, Nov 29]

Claude Code revised Slice A per 12.17 and 12.18: the cover CHECK now requires both dimensions explicitly, page style is stored as `titleFont`, `pageTheme` and `pageCustomColor` with defaults CLEAN and DAALI_BLUE, an undo script documents its data loss, a new suite `src/db/event-sections.integration.test.ts` verifies the sections table directly, and `ci.yml` gains 13 lines so that suite runs in the event-database job. Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\m1a-slice-a\` and confirmed the five checksums, that both diffs apply cleanly to `5e1255e`, and that no statement touches a legacy table.

Daaliyah approved the revised migration with SHA256 `f805870c8071be188b764b45d7dba5ab51b1b0be684d2e65ecee09476e0dcea7`, and the associated schema diff, undo script, integration test and CI diff as recorded in `SHA256SUMS.txt`.

**Before pushing**

- Re-import `daali-events-design-addendum-CURRENT-nov29.md` and `daali-flyer-mockup-source-CURRENT-nov29.html` from Downloads.
- Confirm 12.18 is current and the mockup uses the approved Skyline photo flyer.
- Confirm CLEAN and DAALI_BLUE are the defaults for all events, regardless of whether a flyer is uploaded.
- Keep the documentation changes in one documentation-only commit.
- Verify no sensitive information or obsolete documents are included.

**PR authorization**

- Commit Slice A separately from the documentation.
- Push both commits.
- Open the PR targeting `integration/daali-event`.
- Report all Linux CI results, explicitly including the new M1a Slice A sections suite.
- Confirm all 33 migrations replay successfully against the disposable test database.
- Confirm no unexpected changes to legacy functionality.

**Do not merge the PR.** No migration deployment, undo execution or `npm run db:deploy` is authorized against development or production. Do not proceed to A1. All previously approved rulings and implementation controls remain in effect. No additional scope expansion or design revisions.

The `ci.yml` change approved here is limited to running that one suite and its `check_suite` line. The Node.js 20 deprecation cleanup stays deferred.
