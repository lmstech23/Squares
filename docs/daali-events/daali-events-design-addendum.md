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

### 12.20 Slice A: PR #7 merge approved [DECIDED, Nov 29]

Claude Code opened PR #7 (`feat/daali-m1a-slice-a` into `integration/daali-event`, head `ae9bfe8`, two commits: documentation `1e860f7` and Slice A `ae9bfe8`) and reported all five Linux CI checks green, 33 of 33 migrations replayed, and the "M1a slice A sections" suite at 6 passed, 0 skipped.

Claude (design session) checked the branch on GitHub and confirmed: two commits on top of `5e1255e`; the migration on the branch has the approved checksum `f805870c8071be188b764b45d7dba5ab51b1b0be684d2e65ecee09476e0dcea7`; the undo script and test file match their approved checksums; the `ci.yml` change is identical to the approved diff; the Slice A commit touches five files and no legacy file; the imported addendum, mockup and Rev 4 are byte-identical to the current copies; no credentials, connection strings or database identifiers were added; the PR showed 5 checks passing. One disclosed difference from the approved schema diff: four comment lines, corrected to match 12.18. No effect on the database.

Daaliyah approved merging PR #7 into `integration/daali-event`, pinned to head commit `ae9bfe8`:

- Merge only the approved PR.
- Confirm the resulting integration branch head.
- Confirm the approved migration checksum remains unchanged.
- Confirm the working trees are clean.
- Record the merge in the addendum.

**No migration deployment, undo execution or `npm run db:deploy` is authorized against development or production.** No changes to main. Do not proceed to A1. All previously established implementation controls remain in effect.

Next: Claude Code reports the merge results and prepares for the separate Slice A development database deployment approval. Merging puts the migration file on the branch; it does not apply it to any database.

### 12.21 Slice A: merged [Nov 29]

Daaliyah approved the merge. Claude Code merged PR #7 into `integration/daali-event`, pinned to head `ae9bfe8`.

| Item | Result |
|---|---|
| Merge | PR #7 only, with a SHA guard on `ae9bfe846ce46f8c3102ce58a1c05af906267d5a` so nothing else could land |
| Integration branch head | **`2501f2b869c7216ade37f31b317f85179cb52f97`**, parents `5e1255e` and `ae9bfe8` |
| Approved migration checksum | `f805870c8071be188b764b45d7dba5ab51b1b0be684d2e65ecee09476e0dcea7` — **unchanged** on the merged branch |
| Approved commit in history | `ae9bfe8` confirmed an ancestor of the head |
| Commits | Two, as approved: `1e860f7` documentation only, `ae9bfe8` slice A |
| Difference from `5e1255e` | 12 files, 5,046 insertions, 1 deletion |
| Linux CI on `ae9bfe8` | All five check runs passed on Ubuntu. 33 of 33 migrations replayed; five suites, 29 tests, 0 failed, 0 skipped, including **M1a slice A sections 6/6** |
| Working trees | Clean. No tracked file is modified in any of the six worktrees. The only untracked files are `scripts/seed-tender-walkthrough.mts` and `.gitattributes copy`, both predating this work |
| `main` | Untouched, still `c0df772` |

The branch `feat/daali-m1a-slice-a` and the `daali-m1a` worktree were left in place; removing them was not part of the instruction.

**Nothing was deployed.** No migration ran against development or production, the undo script was never executed, and `npm run db:deploy` was not run. Every replay in this work used the disposable container, which is torn down.

**Slice A is merged but not deployed.** The development database does not yet have these objects. Deploying them is a separate approval, and A1 is not authorized.

### 12.22 Slice A dev deployment: NOT approved; plan to be revised [DECIDED, Nov 29]

Claude Code's first deployment plan proposed `npm run db:migrate:production` for the development database. Claude (design session) reviewed it and read the dev database read-only (project `iujjlgfrwavfhqatpqdy`, confirmed by project lookup before querying). Findings:

- `scripts/migrate-production.mts` is the production migration path. It asserts the target is the production project and refuses otherwise. It is not the dev procedure.
- On dev: Slice A is not recorded, `daali_event_sections` does not exist, none of the Slice A columns exist, and `daali_events` has 0 rows.
- Dev has 33 applied migrations, 0 failed or rolled back. `integration/daali-event` at `2501f2b` also has 33 migration folders, but **the two sets differ**: dev holds `20261026000000_daali_merch_questions_max5`, which is not on `integration/daali-event` or `main` (it exists on the branch `merch-questions-5`), and the branch holds `20261129000000_daali_m1a_slice_a`, which dev lacks.

Daaliyah: "Slice A merge confirmed. Dev deployment is NOT approved." The plan is to be revised as follows:

1. Use the established guarded development migration procedure from November 18. Do not use `npm run db:migrate:production` or bypass any production safeguards.
2. Confirm the target is dev project `iujjlgfrwavfhqatpqdy` without displaying connection strings, passwords, or credentials.
3. Investigate the migration history discrepancy:
   - Dev contains `20261026000000_daali_merch_questions_max5`.
   - The integration branch does not.
   - Explain Prisma's behavior when an applied migration exists in the database but not in the current branch.
   - Provide read-only migration evidence confirming Slice A is the only pending migration.
   - Do not modify migration history or use `migrate resolve` to conceal the discrepancy.
4. Include the established before-and-after dev schema backup procedure under `daali-backups`.
5. Confirm the exact migration file and approved checksum remain unchanged.
6. Describe how the post-migration containment verification will run against the same dev database, including what happens if verification fails after migration commit.
7. Define explicit stop conditions for database identity mismatch, unexpected pending migrations, backup failure, migration failure, or containment failure.

Do not read `.env.bak` or `.env.local.bak`.

**No dev or production migrations, schema changes, cleanup, or deployments are authorized at this stage.** Claude Code returns the corrected plan and evidence for review.

### 12.23 Slice A dev database migration: approved [DECIDED, Nov 29]

Claude Code returned a revised deployment plan: the November 18 guarded path (`npm run db:deploy`, whose guard refuses production and allowlists only dev), a read-only identity fingerprint, the investigation of the merch migration, before-and-after backups, and stop conditions S1 to S6. Claude (design session) confirmed the guard in the repository, re-read dev read-only (33 applied, none failed, Slice A absent, `daali_events` 0 rows, no public table without row security, no Daali table readable by client roles), and confirmed the merch migration's checksum on `merch-questions-5` matches the one recorded on dev.

Daaliyah: "APPROVED — M1a Slice A development database migration only."

**Authorized scope**

- Branch: `integration/daali-event`
- Commit: `2501f2b869c7216ade37f31b317f85179cb52f97`
- Target: dev project `iujjlgfrwavfhqatpqdy`
- Migration: `20261129000000_daali_m1a_slice_a`
- SHA256: `f805870c8071be188b764b45d7dba5ab51b1b0be684d2e65ecee09476e0dcea7`
- Command: guarded `npm run db:deploy`

**Execution conditions**

1. Confirm database identity, branch, commit and migration checksum immediately before deployment.
2. Confirm exactly one pending migration and only the previously identified database-only merch migration. Verify the checksums of the common applied migrations.
3. Complete and verify the before-backups.
4. Run database containment verification before deployment.
5. Never set `ALLOW_PROD_DB`. Do not bypass any guard.
6. Ensure `VERIFY_SITE_URL` is unset. Exit code 2 is acceptable only when DATABASE CONTAINMENT explicitly passes and the sole reason for exit code 2 is the omitted site smoke test.
7. Execute the migration once.
8. Run post-migration containment verification against the same confirmed dev database.
9. Complete the after-backups and compare the schema, migration history and row counts.
10. Honor all S1–S6 stop conditions. Stop on any unexpected result.

**Required evidence**

- Database identity and sanitized guard output.
- Before/after containment verdicts.
- Before/after migration counts: expected 33 → 34.
- Applied migration name, checksum and completion status.
- Catalog confirmation of the four new enum types, nine new columns, new sections table, constraints, RLS and grants.
- Confirmation of the approved Clean and Daali Blue defaults.
- Before/after schema diff.
- Confirmation that existing table row counts remain unchanged.
- Backup filenames and checksums.
- Confirmation that production and main remain untouched.

**Restrictions.** No retry, undo, migrate resolve, remediation, production deployment, branch cleanup or additional implementation without separate approval. Do not proceed to Slice A1. Report the results and stop.

**Open item: merch migration history discrepancy [OPEN]**

- Dev holds `20261026000000_daali_merch_questions_max5` (applied, checksum beginning `bc73cbd85eb2`). It is on the branches `merch-questions-5` and `merch-standalone`, and is absent from `main` and `integration/daali-event`. Dev's schema reflects it: `daali_merch_listings_questions_max5` is present and `..._max2` is gone.
- Until it is reconciled, `prisma migrate status` against dev reports the divergence and exits 1 from the integration branch. That is expected and is not by itself a stop condition.
- **Do not characterize a future merge as necessarily replaying the migration.** Prisma normally skips a successfully applied migration with the same name. Validate the exact behavior in a disposable container when that branch is considered for integration.
- Do not reconcile the merch migration now. No history edit and no `migrate resolve`.

### 12.24 Slice A: deployed to the development database [Nov 29]

Daaliyah approved the dev migration. Claude Code ran it once through the guarded path. Production and `main` were not touched, and no undo, retry or `migrate resolve` was run.

| | |
|---|---|
| Target | dev project `iujjlgfrwavfhqatpqdy` (`daali`, us-east-1, ACTIVE_HEALTHY, Postgres 17.6) |
| Commit | `2501f2b869c7216ade37f31b317f85179cb52f97`, verified at run time |
| Migration | `20261129000000_daali_m1a_slice_a`, sha256 `f805870c…`, verified at run time |
| Guard | `env guard ok — db: dev (iujjlgfrwavfhqatpqdy), supabase-api: iujjlgfrwavfhqatpqdy, stripe: test` |
| Result | Applied once, exit 0. `_prisma_migrations` 33 → 34; the stored checksum equals the approved sha256; finished, not rolled back, 1 step |
| Containment before | **DATABASE CONTAINMENT: PASS**, 50 relations, 0 failures |
| Containment after | **DATABASE CONTAINMENT: PASS**, 51 relations, 0 failures. `daali_event_sections` rls=true, 0 policies, clean |
| Exit 2 | Both runs, solely because `VERIFY_SITE_URL` was unset, as 12.22 permits |
| Schema change | Purely additive. Nine columns on `daali_events`, four enum types, one table, five CHECKs, one FK, two indexes |
| Defaults | `titleFont` = `CLEAN`, `pageTheme` = `DAALI_BLUE`, `timezoneSource` = `AUTO` |
| Row counts | Every pre-existing table unchanged. The only differences are `_prisma_migrations` 33 → 34 and the new `daali_event_sections` at 0 rows |

Backups are in `C:\Users\dtate\daali-backups\`, before and after, with `slice-a-backups-SHA256SUMS.txt`.

### 12.25 Open item: the merch migration history discrepancy [OPEN]

Dev's `_prisma_migrations` contains `20261026000000_daali_merch_questions_max5`, which is **not** in `integration/daali-event` or `main`. It exists on `origin/merch-questions-5` and `origin/merch-standalone`, and its effect is live on dev: `daali_merch_listings_questions_max5` is present and `..._questions_max2` is gone.

**Not reconciled, deliberately.** No `migrate resolve`, no history edit.

What is established:

- `prisma migrate status` reports the divergence and exits 1. That is expected while this stands and is not by itself a reason to stop a deployment.
- `prisma migrate deploy` applies only genuinely pending migrations, leaves the database-only row alone, does not warn about it and does not block. Measured in a disposable container reproducing dev's exact state, and consistent with the documented behaviour that deploy "does not look for drift".

**What is NOT established, and must not be assumed:** what happens if that branch is later merged. Prisma normally skips a successfully applied migration of the same name, so a merge would most likely be a no-op for this migration rather than a replay that fails on the already-dropped constraint. An earlier note of Claude Code's characterised it as a necessary replay failure; that was overstated.

**Before that branch is considered for integration,** validate the exact behaviour in a disposable container seeded to dev's state. Do not reconcile now.

### 12.26 Slice A on dev: independent verification, and one open item [Nov 29]

After Claude Code's report, Claude (design session) read dev project `iujjlgfrwavfhqatpqdy` directly, read-only, and confirmed:

- 34 rows in `_prisma_migrations`, none failed or rolled back. Slice A is recorded once, finished, 1 step, with the stored checksum equal to the approved `f805870c8071be188b764b45d7dba5ab51b1b0be684d2e65ecee09476e0dcea7`.
- The merch migration row is untouched (checksum still beginning `bc73cbd85eb2`).
- The four enum types exist with the approved values.
- All nine columns exist on `daali_events`. Defaults: `titleFont` CLEAN, `pageTheme` DAALI_BLUE, `timezoneSource` AUTO. The other six are nullable with no default.
- All five CHECKs exist. The cover CHECK on dev is the corrected version: both dimensions are explicitly required to be non-null.
- `daali_event_sections` exists with row security on and 0 rows. `service_role` can read it. No client role holds any privilege on any `daali_*` table.
- No public table is without row security. 51 public tables. `daali_events` still has 0 rows.
- On GitHub, `main` is still `c0df772` and `integration/daali-event` is still `2501f2b`.

**Open item: `DATABASE_URL` in the local `.env` does not connect [CLOSED Nov 29, see 12.28].** Claude Code found that it points at the direct host on the pooler's port. Migrations use `DIRECT_URL` and were unaffected, and the containment check was given the dev connection explicitly. The file was not changed. This needs fixing by Daaliyah, or with her approval, before work that depends on `DATABASE_URL` locally. It is unrelated to Slice A.

**Status.** Slice A is merged and applied to dev. A1 is not authorized. Nothing is authorized against production.

### 12.27 Slice A closed; preparation for Slice A1 authorized [DECIDED, Nov 29]

Daaliyah: "Slice A deployment is accepted and closed. Independent verification confirms the approved schema is present on dev and containment remains intact. We are ready to begin preparation for Slice A1 — Page Address."

**1. Development environment correction (approved, narrowly scoped)**

Correct the invalid local dev `DATABASE_URL` as a separate environment change.

- Back up the existing local environment file securely.
- Confirm the replacement connection configuration belongs exclusively to dev project `iujjlgfrwavfhqatpqdy`.
- Preserve the intended distinction between application and migration connections.
- Verify both `DATABASE_URL` and `DIRECT_URL` independently.
- Do not change unrelated environment variables.
- Never display credentials, commit environment files, access production, or use production backup environment files.
- Report sanitized verification results.

**2. Documentation synchronization**

Synchronize the repository's Events addendum with the authoritative approved version, including sections through 12.26. Verify the document is identical to the authoritative copy. Do not overwrite or reinterpret approved product decisions.

Note from the design session: this section, 12.27, was added to the authoritative copy after that instruction was written. The synchronized copy should be identical to the authoritative file as it stands when the sync is made, which includes 12.27.

**3. Slice A1 preparation (plan only)**

Read the approved Rev 4 Page Address design and the rulings recorded in 12.11. Return an implementation plan covering:

- Exact scope and approved requirements.
- Existing schema and code that will be reused.
- Required schema changes, if any.
- Address validation and normalization.
- Address uniqueness and concurrent publish protection.
- Address claim timing.
- Authorization and admin-only release.
- Reserved address handling according to the approved design.
- Idempotency and failure behavior.
- Tests and acceptance criteria.
- Legacy Board, Game Day and Fundraiser isolation.
- Migration and deployment requirements, if applicable.

Identify any conflicts or unresolved decisions rather than making assumptions.

The merch migration discrepancy remains an open item and is not authorized for reconciliation.

**No Slice A1 implementation, database migration, push, merge, production change or deployment is authorized yet.** Claude Code reports back for approval.

### 12.28 Slice A1: implementation approved for local review only [DECIDED, Nov 29]

Claude Code reported three things: the local dev `DATABASE_URL` corrected (one line, derived from the working `DIRECT_URL`, both verified against dev, no credentials shown); the repository addendum synchronized to the authoritative copy (sha256 `2c5cc4a6b1eac93c891f6be687afe9fcefe39cd5b9a601603d9a13549c7d8fd7`, through 12.27) as local commit `94259a1` on `docs/daali-events-addendum-sync`, not pushed; and an A1 implementation plan with conflicts C-1 to C-6.

Daaliyah: "APPROVED — Slice A1 implementation for local review only. The development environment correction and documentation synchronization are accepted and closed."

**Product and architecture decisions**

| # | Ruling |
|---|---|
| C-1 | Defer `releaseVanityPath`. **Required before public launch.** |
| C-2 | Build the public `[vanity]` resolution route with Slice E. No placeholder route |
| C-3 | Page-based resolution, not middleware rewriting. This settles Rev 4's U1 |
| C-4 | `cuid()` TEXT for the primary key, consistent with existing Daali tables. This overrides the uuid primary key written in Rev 4 §3 |
| C-5 | Retain `status`, `RETIRED`, `firstResolvedAt` and `retiredAt`. **Slice E must record `firstResolvedAt` atomically on the first successful public resolution and never overwrite it** |
| C-6 | Document the public-page session refresh concern and revisit it during Slice E |

**Implementation safeguards**

1. Use the existing Daali database column naming convention. Prefer camelCase for columns unless an established repository convention requires otherwise. Document the final mapping and ensure the Prisma schema, SQL constraints and indexes agree.
2. Address claiming and event publishing must occur within the same database transaction. Do not introduce an independently committed nested command transaction.
3. A failed publish must not leave a claimed address, and a failed address claim must not publish the event.
4. Preserve the existing generated slug and its independent access path. Do not replace or repurpose it.
5. Verify that ownership checks and idempotency remain intact, including concurrent publish attempts against the same event and competing claims by different events.
6. Record T7, T9, T11 and T12 as acceptance tests owed by Slice E. T5 and T6 remain deferred with the change-address capability.
7. Ensure the reserved-address CI guard protects normalized addresses against future application routes and applicable public assets.

**Deliverables for review**

Prisma schema diff; migration SQL; undo script; migration checksum; domain validation and normalization; address claim and publish integration; reserved-address guard; unit, integration, concurrency and containment tests; CI configuration changes; disposable local PostgreSQL migration and test results; regression results for existing functionality; updated documentation reflecting these rulings and deferred obligations; complete changed-file inventory.

Use the approved Slice A review process as the precedent.

The local documentation synchronization commit remains unpushed. The merch migration discrepancy remains untouched.

**No dev migration, production access, push, merge or deployment is authorized.** Claude Code completes the local implementation, reports the evidence, and stops for review.

**Obligations carried forward**

| Owed by | Obligation |
|---|---|
| Slice E | The `[vanity]` resolution page (Rev 4 §6), recording `firstResolvedAt` atomically on first public resolution and never overwriting it |
| Slice E | Acceptance tests T7 (draft target shows the holding page), T9 (`/e/[slug]` forwards to the active address), T11 (address persists through an RSVP), T12 (spelling normalizes) |
| Slice E | Revisit the session refresh on public pages (C-6) |
| Before public launch | `releaseVanityPath`, admin only (C-1) |
| Future milestone | `changeVanityPath`, with tests T5 and T6 (12.11) |

### 12.29 Slice A1: approved for PR, subject to a final correction [DECIDED, Nov 29]

Claude Code implemented A1 locally on `feat/daali-m1a-slice-a1` off `2501f2b`. Two review rounds followed. Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\m1a-slice-a1\` and found that the first version's tests never called the real `publishEvent`, that the shared command runner commits when a command returns a failure, and that the two unique indexes on the new table were reported with one message. Claude Code corrected all three: `publishEvent` now throws to force a rollback after the claim, the two indexes are distinguished, and nine tests call the real command. The fix is scoped to `publishEvent`; `runCommand` is unchanged.

Daaliyah: "APPROVED — Slice A1 for PR, subject to the final correction below. The revised implementation, transaction rollback handling, migration checksum and test results are accepted. The `CONFLICT` substitution identified in test 7 is also accepted."

**1. Final concurrency correction**

Address the realistic double-click scenario where two concurrent publish requests target the same event with the same address.

- When a claim collides on `pathKey`, determine whether the address belongs to the same event or a different event.
- Perform this lookup after the failed transaction has rolled back, not inside the aborted PostgreSQL transaction.
- A same-event collision must not return `VANITY_PATH_TAKEN`.
- Preserve existing ownership and idempotency protections.

Add an integration test invoking the real `publishEvent` command twice concurrently for the same event and same address. Verify: exactly one ACTIVE vanity address exists; the event is successfully published; both requests receive appropriate responses; no duplicate claims or orphaned records exist; neither request incorrectly reports that another organizer holds the address.

**2. Migration integrity**

The approved migration must remain unchanged. SHA256: `aaf2902e12733a7b25a2ee06e4f29719e1eb463f5d4be5d0a4148262fcbe6e53`. Stop and report if the checksum changes.

**3. Documentation and commits**

- Re-sync the authoritative addendum from Downloads before committing. Verify the repository copy is byte-identical.
- Keep documentation synchronization in a separate documentation-only commit. Commit A1 implementation separately.
- Record the shared `runCommand` rollback behavior and misleading comment as an open engineering item.
- Record the existing slug retry-loop concern as a separate open engineering item.
- Do not modify either shared behavior as part of A1.
- Preserve all previously documented Slice E obligations and public-launch requirements.

**4. PR and CI**

Once local verification passes: push the approved documentation and implementation commits; open the PR against `integration/daali-event`; confirm the PR contains only the authorized changes; report all Linux CI results, including both new integration suites, the reserved-address guard, Event isolation, schema equality, TypeScript compilation and full unit regression suite; provide the PR URL, commit SHAs, final changed-file inventory and migration checksum.

**5. Restrictions**

Do not merge the PR. Do not migrate dev or production. Do not modify `main`. Do not reconcile the merch migration discrepancy. Do not proceed to the next slice. Do not expand the implementation scope.

Claude Code reports the results and stops for review. Separate approval will be required for the merge and the subsequent dev migration.

**Open engineering items [OPEN]**

| Item | What is known | Status |
|---|---|---|
| `runCommand` commits a returned failure | `prisma.$transaction` commits when the callback resolves, and `runCommand` returns a failed result normally. Any command that writes before deciding to fail would commit that write. `publishEvent` is the first that does, and it now throws instead. The runner's comment "Failures roll back" is misleading | Not changed in A1. Needs its own approval |
| Slug retry loop in `publishEvent` | The loop predates A1. After a unique violation inside one PostgreSQL transaction the transaction is aborted, so a retry inside it is not expected to succeed. The outcome is a rollback and an error, not a wrong write. Not yet confirmed by a test | Not changed in A1. Confirm with a test, then decide |

**Obligations carried forward, updated**

| Owed by | Obligation |
|---|---|
| Slice E | The `[vanity]` resolution page (Rev 4 §6), recording `firstResolvedAt` atomically on first public resolution and never overwriting it |
| Slice E | Acceptance tests T7, T9, T11, T12 |
| Slice E | The availability check `GET /api/vanity/check` (Rev 4 §5), with the Publish screen that uses it |
| Slice E | Revisit the session refresh on public pages (C-6) |
| Before public launch | `releaseVanityPath`, admin only (C-1) |
| Before public launch | The profanity and slur list for reserved addresses (Rev 4 §4) |
| Future milestone | `changeVanityPath`, with tests T5 and T6. Until it exists, a published event cannot change its address, and one published without an address cannot acquire one |

### 12.30 Slice A1: PR #8 merge approved; dev deployment plan to be prepared [DECIDED, Nov 29]

Claude Code opened PR #8 (`feat/daali-m1a-slice-a1` into `integration/daali-event`): documentation `06ac1cfb2252a419da9190d32c04fdf4cb35c8d3`, implementation `50a8ac11b8227afb65672a6c354bad36571d8f3f`, 19 files. It applied the final concurrency correction (the collision is resolved after the failed transaction has rolled back, checking this event first), and fixed two things it found itself: the gate-independence suite now supplies an address when publishing, and that suite's cleanup removes the address before the event.

Claude (design session) checked the branch on GitHub and confirmed: two commits on top of `2501f2b`; migration checksum `aaf2902e12733a7b25a2ee06e4f29719e1eb463f5d4be5d0a4148262fcbe6e53`; undo checksum `d5be47e39562e79d62a74832d652076371142efd360979a621114724992ea98a`; the repository addendum byte-identical to the authoritative copy through 12.29; `runCommand` and the slug code untouched; no credentials added; PR open with 5 checks passing.

Daaliyah: "APPROVED — Merge PR #8 only. The final A1 implementation, concurrency correction, gate-independence test updates, documentation synchronization and Linux CI results are accepted."

**1. Authorized merge**

- PR: #8
- Target: `integration/daali-event`
- Approved head: `50a8ac11b8227afb65672a6c354bad36571d8f3f`
- Expected base: `2501f2b`
- Migration SHA256: `aaf2902e12733a7b25a2ee06e4f29719e1eb463f5d4be5d0a4148262fcbe6e53`

Use a SHA-guarded merge. Stop if the approved head or expected base has changed. After merging, confirm: the resulting integration branch head and merge parents; both approved commits are included; migration and undo checksums remain unchanged; working trees are clean; `main` remains at `c0df772`. Record the merge in the authoritative addendum.

**2. Open engineering items**

Record the `check_suite` defect in `docs/daali-events/open-engineering-items.md`. **A failed top-level test hook or cleanup operation must not be able to produce a successful CI result.** Prioritize this correction as a separate engineering PR following successful A1 dev deployment and verification. Do not implement it now.

Preserve the existing open items: shared `runCommand` rollback behavior; slug retry-loop behavior; merch migration history discrepancy.

**3. Prepare the A1 dev deployment plan**

Follow the established Slice A deployment procedure.

Expected pre-deployment state:

- Dev project `iujjlgfrwavfhqatpqdy`.
- 34 successfully applied migrations.
- Exactly one pending migration: `20261129120000_daali_m1a_slice_a1_vanity_paths`.
- Exactly one known database-only migration: `20261026000000_daali_merch_questions_max5`.
- `daali_vanity_paths` does not exist.

Expected post-deployment state:

- 35 successfully applied migrations.
- One new vanity-path table and one new enum.
- Approved constraints, indexes, foreign key, RLS and grants.
- No unexpected schema changes.
- Existing table row counts unchanged.

Include: the guarded `npm run db:deploy` procedure; database identity fingerprint; applied migration checksum verification; before-and-after schema backups; before-and-after migration history backups; before-and-after row counts; containment verification before and after deployment; schema diff and catalog verification; all established S1–S6 stop conditions.

Never set `ALLOW_PROD_DB`. Leave `VERIFY_SITE_URL` unset. Exit code 2 is acceptable only when database containment explicitly passes and the omitted site smoke test is the sole reason.

**4. Restrictions**

This approval authorizes the merge of PR #8 and preparation of the dev deployment plan only. No dev migration. No production access or deployment. No changes to main. No CI remediation. No shared command-runner changes. No slug retry-loop changes. No merch reconciliation. No next-slice implementation. No branch or worktree cleanup.

Claude Code reports the merge results and the prepared deployment plan, then stops for separate approval.

**Dev state read by the design session at approval time (read-only):** 34 applied, 0 failed or rolled back; the A1 migration not recorded; the merch database-only row present; `daali_vanity_paths` and its enum absent; `daali_events` 0 rows. This matches the expected pre-deployment state above.

### 12.31 Slice A1: merged into the integration branch [Nov 29]

Daaliyah approved the merge of PR #8. Claude Code merged it once, SHA-guarded on
the approved head, and touched no database.

| | |
|---|---|
| PR | #8, `feat/daali-m1a-slice-a1` into `integration/daali-event` |
| Guard before merging | head `50a8ac11b8227afb65672a6c354bad36571d8f3f` **matched the approved head**; base `2501f2b869c7216ade37f31b317f85179cb52f97` **matched the expected base**; state open, mergeable, `mergeable_state: clean`; 2 commits, 19 files |
| Merge method | Merge commit, `sha`-guarded through the API, so a moved head would have been refused with 409 rather than merged |
| Resulting head | `f646e84c85760ce354452a81bc52da404b3404cc` |
| Merge parents | `2501f2b…` (PR #7 merge) and `50a8ac1…` (A1 implementation) |
| Both approved commits | Included: implementation `50a8ac11b8227afb65672a6c354bad36571d8f3f`, documentation `06ac1cfb2252a419da9190d32c04fdf4cb35c8d3` |
| Migration checksum on the merged branch | `aaf2902e12733a7b25a2ee06e4f29719e1eb463f5d4be5d0a4148262fcbe6e53` — unchanged |
| Undo checksum on the merged branch | `d5be47e39562e79d62a74832d652076371142efd360979a621114724992ea98a` — unchanged |
| Migration directories on the branch | 34 (the A1 migration is the 34th file; dev has 34 rows applied, which is why the deployment below expects 34 → 35) |
| `main` | `c0df772c2f2ad81479aa6547d0859a1c0c8fc8da`, unchanged. A1 is **not** an ancestor of `main` |
| Databases | None touched. No dev or production migration, no `db:deploy`, no `migrate resolve` |

**Working trees.** `daali-m1a`, `daali-archive`, `daali-port` and `daali-step6`
are clean. Two unrelated worktrees each hold one untracked file that predates
this work and was left alone: `squares` has
`scripts/seed-tender-walkthrough.mts`, and `daali-slice1` has
`".gitattributes copy"`. Neither is staged, committed or part of any branch, and
no worktree or branch cleanup was performed.

**New open engineering item: a failed hook can produce a green CI result
[OPEN].** Found while applying the A1 correction, and recorded in
`docs/daali-events/open-engineering-items.md` per Daaliyah's instruction. The
gate-independence suite's `after` hook failed with `23503` while all seven of
its tests passed; `node --test` still exited 0, and the completeness gate's
`check_suite` reads only the `# tests / # pass / # fail / # skipped` counters and
greps for SKIP and TODO directives. A suite that passes its tests and then fails
its cleanup is therefore reported as green, having leaked every row it meant to
remove. **A failed top-level hook or cleanup must not be able to produce a
successful CI result.** Not implemented now: it is prioritized as a separate
engineering PR after A1's dev deployment is verified.

**Open items carried forward, unchanged:** the shared `runCommand` rollback
behaviour and its misleading comment; the slug retry loop in `publishEvent`; the
merch migration history discrepancy (12.25). None of the three was modified.

### 12.32 Slice A1 dev database deployment: approved [DECIDED, Nov 30]

Claude Code prepared `a1-dev-deployment-plan.md` (SHA256 beginning `706485fe`) on the Slice A precedent. Claude (design session) confirmed the merge on GitHub (head `f646e84`, parents `2501f2b` and `50a8ac1`, both checksums unchanged, `main` at `c0df772`), read the plan file, and reproduced the `0_init` finding: the branch file hashes to `ffc4fc57…`, and the same file with CRLF line endings hashes to `aa7400b5…`, which is what dev recorded. It is a line-ending artifact from the first apply, not a changed migration.

Daaliyah: "APPROVED — Slice A1 development database deployment only. Proceed under the reviewed `a1-dev-deployment-plan.md` (SHA256 `706485fe…`)."

**Authorized scope**

- Target: dev project `iujjlgfrwavfhqatpqdy`
- Branch: `integration/daali-event`
- Commit: `f646e84c85760ce354452a81bc52da404b3404cc`
- Migration: `20261129120000_daali_m1a_slice_a1_vanity_paths`
- Migration SHA256: `aaf2902e12733a7b25a2ee06e4f29719e1eb463f5d4be5d0a4148262fcbe6e53`
- Command: guarded `npm run db:deploy`
- Execution: once only

**Execution requirements**

1. Re-run the database identity fingerprint immediately before deployment.
2. Confirm 34 successfully applied migrations, exactly one pending migration (A1), and exactly one known database-only migration (merch max5).
3. Verify the approved commit and migration checksums.
4. Accept the previously verified `0_init` CRLF checksum explanation only. Stop on any new or unexplained discrepancy.
5. Complete and verify all before-backups.
6. Run pre-deployment database containment verification.
7. Execute the guarded migration once.
8. Run post-deployment containment verification against the same dev database.
9. Complete the after-backups, schema comparison, migration history comparison and row-count comparison.

Honor all S1–S6 stop conditions as defined in the approved A1 deployment plan. Never set `ALLOW_PROD_DB`. Ensure `VERIFY_SITE_URL` is unset. Exit code 2 is acceptable only when DATABASE CONTAINMENT explicitly passes and the omitted site smoke test is the sole cause.

**Required evidence**

All evidence specified in section 11 of the approved plan, including: sanitized database identity and guard output; migration count, expected 34 → 35; applied migration name, stored checksum and completion status; the new vanity-path table and enum; primary key, both uniqueness rules, supporting index and CHECK constraint; foreign key with `ON DELETE RESTRICT`; RLS enabled and approved grants; before-and-after containment PASS verdicts; before-and-after schema diff; existing table row counts unchanged; backup filenames and checksums; confirmation that production and main remain untouched.

Record the deployment outcome in the authoritative addendum without overwriting existing sections.

**Restrictions**

No retry, undo, migrate resolve or remediation without separate approval. No production access or deployment. No changes to main. No documentation push. No CI remediation. No shared command-runner or slug retry-loop changes. No merch migration reconciliation. No next-slice implementation. No branch or worktree cleanup.

Claude Code reports the results and stops for independent verification.

**Dev state read by the design session on the morning of Nov 30, before sending this approval (read-only):** 34 applied, 0 failed or rolled back; A1 not recorded; the merch database-only row present; `daali_vanity_paths` absent; `daali_events` 0 rows. `integration/daali-event` is at `f646e84` and `main` at `c0df772`. Nothing changed overnight.

### 12.33 Slice A1: deployed to the development database [Nov 30]

Daaliyah approved the dev migration under the reviewed plan
(`a1-dev-deployment-plan.md`, sha256 `706485fe…`, verified unchanged at run
time). Claude Code ran it once through the guarded path. Production was never
contacted, `main` was not touched, and no undo, retry or `migrate resolve` was
run.

| | |
|---|---|
| Target | dev project `iujjlgfrwavfhqatpqdy` (`daali`, us-east-1, ACTIVE_HEALTHY, Postgres 17.6.1.166) |
| Commit | `f646e84c85760ce354452a81bc52da404b3404cc`, verified at run time |
| Migration | `20261129120000_daali_m1a_slice_a1_vanity_paths`, sha256 `aaf2902e…`, verified at run time |
| Guard | `env guard ok — db: dev (iujjlgfrwavfhqatpqdy), supabase-api: iujjlgfrwavfhqatpqdy, stripe: test` |
| Result | Applied once, exit 0. `_prisma_migrations` 34 → 35. Stored checksum **equals** the approved sha256; `finished_at` set, `rolled_back_at` null, `applied_steps_count` 1 |
| Containment before | **DATABASE CONTAINMENT: PASS**, 51 relations, 0 failures, 0 inconclusive |
| Containment after | **DATABASE CONTAINMENT: PASS**, 52 relations, 0 failures, 0 inconclusive |
| Exit 2 | Both runs, solely because `VERIFY_SITE_URL` was unset, as 12.30 permits |
| Schema change | Purely additive. One enum, one table, 9 columns, 4 indexes, PK, CHECK, FK, RLS |
| Row counts | Every pre-existing table unchanged. The only differences are `_prisma_migrations` 34 → 35 and the new `daali_vanity_paths` at 0 rows |
| Public tables | 51 → 52, and **0 without row security** both before and after |

**Catalog verification, object by object.**

| Object | Read from the catalog |
|---|---|
| Enum `daali_vanity_path_status` | `ACTIVE,RETIRED`, in that order |
| Table `daali_vanity_paths` | 9 columns, camelCase, as the schema declares. `status` defaults `'ACTIVE'`, `createdAt` defaults `CURRENT_TIMESTAMP`; `daaliEventId`, `firstResolvedAt` and `retiredAt` nullable |
| PK | `daali_vanity_paths_pkey` PRIMARY KEY (id) |
| Uniqueness 1 — the address | `daali_vanity_paths_pathKey_key` UNIQUE on `pathKey`, **not partial**: this is what makes V6 a database guarantee across ACTIVE and RETIRED together |
| Uniqueness 2 — one active address per event | `daali_vanity_paths_active_event` UNIQUE on `daaliEventId` `WHERE status = 'ACTIVE' AND "daaliEventId" IS NOT NULL` |
| Supporting index | `daali_vanity_paths_daaliEventId_idx` on `daaliEventId` |
| CHECK | `daali_vanity_paths_one_target`: `num_nonnulls("daaliEventId") = 1` |
| FK | `daali_vanity_paths_daaliEventId_fkey` → `daali_events(id)`, **ON DELETE RESTRICT**, ON UPDATE CASCADE |
| RLS | `rowsecurity = true`, **0 policies** |
| Grants | `postgres` and `service_role` only. **No privilege for `anon`, `authenticated` or `PUBLIC`** |
| Data API | An anon probe of the new table returns **HTTP 401**, not 404 — the distinction CLAUDE.md requires, since a 404 can mean a stale PostgREST cache rather than containment |

The two unique indexes were verified as **distinct catalog objects**, because the
command's error handling depends on telling them apart.

**The `0_init` checksum discrepancy behaved as predicted.** 32 of the 33 common
applied migrations matched their branch file's raw sha256; `0_init` matched only
after CRLF normalization, because its stored checksum was recorded from a
Windows checkout on Nov 18 while the file is LF today. `migrate deploy` raised no
modified-migration error and applied only the one pending migration. No new or
unexplained discrepancy appeared. No history was edited and `migrate resolve` was
not used.

**Backups.** Six artifacts in `C:\Users\dtate\daali-backups\`, before and
after, listed in `slice-a1-backups-SHA256SUMS.txt` (sha256
`bd8af71cd8294314ca3085806ab67710e2535e7d7a3f75077ed6a1db1b14178d`). The schema
diff removed only two lines, both pg_dump's per-dump `\restrict`/`\unrestrict`
session tokens, which are not schema. No existing table appears in any removed
line.

**Two procedural notes, for the record.**

1. The authorized commit is checked out in the `daali-m1a` worktree, which holds
   no `.env`. The six connection variables the guard and Prisma read were passed
   into the single command's process environment from the live dev env file,
   which `process.env` takes precedence over in both. No credential was printed,
   copied to a new file, or committed. The injector fails closed: it refuses to
   run if the production ref appears, if the dev ref is absent, or if
   `ALLOW_PROD_DB` or `VERIFY_SITE_URL` is set.
2. `verify-containment.mts` reads `.env` from its working directory for the Data
   API probes, so both containment runs were executed from the `squares`
   worktree, which has one. The script is **byte-identical** at both commits
   (sha256 `107207859155751b96c6f46ec0781d91baa5a2048fe842dddfb9b53422eafc57`) and
   both runs checked the same dev database — confirmed by its own reads (boards
   3, squares 135, hosts 4, events 1), which match dev's row counts exactly.

**Untouched.** `main` remains `c0df772c2f2ad81479aa6547d0859a1c0c8fc8da`, and A1
is not an ancestor of it. Production (`xfmonzvdlxbeskugrjmk`) received no query
and no command. The merch migration history discrepancy is unchanged and still
exactly one row. `runCommand`, the slug retry loop and the `check_suite` defect
are all unchanged and remain open items. Nothing was pushed.

### 12.34 Slice A1 on dev: independent verification [Nov 30]

After Claude Code's report (12.33), Claude (design session) read dev project `iujjlgfrwavfhqatpqdy` directly, read-only, and confirmed:

- 35 rows in `_prisma_migrations`, none failed or rolled back. A1 is recorded once, finished, not rolled back, 1 step, with the stored checksum equal to the approved `aaf2902e12733a7b25a2ee06e4f29719e1eb463f5d4be5d0a4148262fcbe6e53`.
- The Slice A row (checksum beginning `f805870c8071`) and the merch database-only row (beginning `bc73cbd85eb2`) are untouched.
- Enum `daali_vanity_path_status` = ACTIVE, RETIRED.
- `daali_vanity_paths` has the nine approved columns in camelCase: `id`, `pathKey`, `displayPath`, `ownerUserId`, `daaliEventId` (nullable), `status` (default ACTIVE), `firstResolvedAt` (nullable), `createdAt` (default now), `retiredAt` (nullable).
- Primary key on `id`.
- Uniqueness rule 1: a unique index on `pathKey`, not partial, so a retired address still blocks its key.
- Uniqueness rule 2: a unique index on `daaliEventId` where `status = 'ACTIVE'` and `daaliEventId` is not null, so an event has at most one active address.
- A plain supporting index on `daaliEventId`.
- CHECK `daali_vanity_paths_one_target`: `num_nonnulls("daaliEventId") = 1`.
- Foreign key to `daali_events(id)`, ON DELETE RESTRICT, ON UPDATE CASCADE.
- Row security on, 0 policies. Grants to `postgres` and `service_role` only. No client role holds any privilege on any `daali_*` table.
- 52 public tables, none without row security. `daali_vanity_paths`, `daali_events` and `daali_event_sections` each have 0 rows.
- On GitHub, `integration/daali-event` is still `f646e84` and `main` is still `c0df772`.

Not independently verified, taken from Claude Code's report: the backups and their checksums, the before/after schema diff, the per-table row counts, the two containment tool runs, and the Data API probe. These ran on Daaliyah's computer. They are consistent with the database as read above.

**Status.** Slices A and A1 are merged into `integration/daali-event` and applied to dev. No further slice is authorized. Nothing is authorized against production.

**Unpushed documentation.** The repository copy of this addendum stops at 12.29. Local commit `a10db61` (open engineering items) is also unpushed. Both need a documentation-only PR when Daaliyah authorizes one.

### 12.35 Slice A1 closed; CI reliability correction authorized [DECIDED, Nov 30]

Daaliyah: "Slice A1 deployment is accepted and closed. The independent verification confirms the approved migration, schema objects, uniqueness constraints, foreign key, RLS and grants. Both procedural deviations are accepted as documented."

**Next authorized work: CI reliability correction.** Create a separate engineering branch from `integration/daali-event` at `f646e84c85760ce354452a81bc52da404b3404cc`.

**1. Correct the `check_suite` defect**

A failed test, top-level hook, setup operation or cleanup operation must not produce a successful CI result. Review the existing test runner and `check_suite` implementation. Implement the smallest reliable correction that:

- Detects top-level TAP `not ok` results, including `hookFailed`.
- Preserves and checks the test process exit status.
- Preserves existing test-count minimums and skip/TODO restrictions.
- Rejects missing, incomplete or malformed test summaries.
- Prevents subsequent database suites from executing after a failed suite or cleanup.
- Does not hide failures by changing test expectations or reducing minimum counts.

**2. Prove the correction**

Provide positive and negative tests demonstrating:

- A successful suite passes.
- A normal assertion failure fails CI.
- A failed setup hook fails CI.
- A failed cleanup hook fails CI, even if individual tests passed and the runner exits 0.
- An unexpectedly skipped test is rejected under existing rules.
- Missing or incomplete test output is rejected.
- A non-zero test process exit fails CI.
- Subsequent database suites do not execute after a failed cleanup.

Run negative tests only in disposable local environments.

**3. Documentation synchronization**

Synchronize the authoritative addendum from Downloads, including sections through 12.34 and any subsequent approved entries. Incorporate the existing local open-engineering-items update. Keep documentation synchronization and the CI implementation in separate commits. Mark the `check_suite` item as implemented and awaiting CI verification. Do not close it prematurely.

**4. Regression verification**

Run the existing applicable test suites and confirm: no application behavior changes; no schema or migration changes; existing migration checksums remain unchanged; Event isolation and reserved-address guards remain intact; existing test coverage and minimum counts are preserved.

**5. Restrictions**

Do not modify: shared `runCommand` behavior; slug retry-loop behavior; merch migration history; Event product functionality; legacy Boards, Game Day or Fundraiser functionality.

**No dev or production database access, migration, deployment, push or merge is authorized.** Do not begin Slice A2.

Claude Code returns the implementation diff, changed-file inventory, positive and negative test evidence, regression results and documentation changes for review.

### 12.36 CI reliability correction: approved for PR, with adjustments [DECIDED, Nov 30]

Claude Code implemented the correction authorized in 12.35 on `fix/ci-suite-failure-detection`, from `integration/daali-event` at `f646e84`: three local commits, documentation separate from implementation, nothing pushed. It added `scripts/ci-suite.sh` (four independent signals: the recorded exit status, a top-level TAP `not ok`, the counters against each suite's minimum, and no SKIP or TODO directive; a sentinel stops later suites after a failure) and `scripts/ci-suite.test.sh` (19 checks).

Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\ci-suite-gate\` and confirmed: all six checksums match `SHA256SUMS.txt` (full patch `cfc6b9c8fe1f097174f840c2cc42f7cf825ce7cd832d8cf967277898880306d9`); the patch touches seven files and nothing under `src/`, `prisma/` or `package.json`; the suite minimums are unchanged at 5, 6, 5, 7, 6, 10 and 10, totalling 49. It ran `ci-suite.test.sh` on Linux with Node 22.23.5: 19 passed, 0 failed. Five further hook cases (nested cleanup, file-level cleanup, `afterEach`, a rejected async cleanup, an error thrown after a test passed) were all failed by the gate. Not verified by the design session: the commits themselves and the regression figures, since nothing was pushed. Node 22.19.0 exactly was not tested. The addendum in Downloads did match the sync hash Claude Code reported (`f5e442fd89f3bc0cfd2a67771dec6b8d03394664b8038fed7344c4b87d797146`) before this section was added.

Findings from that review: a stale `<file>.exit` survives an interrupted run; nothing clears the sentinel locally; suite output is no longer streamed, so a hung suite shows an empty log; the transient exit 127 seen once in simulation is unexplained.

Daaliyah: "APPROVED — CI reliability correction for PR, subject to the following adjustments. The implementation and reported independent Linux verification are accepted."

**1. Final corrections**

- Remove any stale `<file>.exit` record before starting a suite. An interrupted execution must never inherit a previous successful exit status.
- Document the local `.ci-suite-failed` sentinel reset procedure. Do not automatically clear the sentinel between individual suites.
- Add a reasonable timeout to the database suite steps, based on their measured execution times. Report the selected timeout and justification.

**2. Automate the gate's regression tests**

Wire `scripts/ci-suite.test.sh` into Linux CI. The gate is now a critical CI control and must have automated regression coverage.

- Capture expected negative-test output to avoid misleading CI error annotations.
- Report the overall proof result clearly.
- Preserve useful diagnostic output when a proof assertion unexpectedly fails.
- A failed gate regression test must fail CI.

Do not weaken any of the existing 19 proof checks.

This overrides Claude Code's choice to leave the proof script out of CI.

**3. Verification**

- Re-run all 19 proof checks.
- Add a regression check demonstrating that a stale successful exit record cannot survive an interrupted execution.
- Confirm all seven database suites still pass through the corrected gate.
- Preserve the existing minimum counts totaling 49 tests.
- Report the updated script checksums and changed-file inventory.
- Confirm migration files and checksums remain unchanged.

If the unexplained exit 127 recurs, capture the evidence and record it as a separate engineering item. Do not expand this PR to investigate it.

**4. Documentation and PR**

- Record these rulings in this section of the authoritative addendum.
- Re-sync the addendum from Downloads and verify byte equality before pushing.
- Preserve separate documentation and implementation commits.
- Push the approved changes and open a PR against `integration/daali-event`.
- Report the PR URL, commit SHAs and all Linux CI results, including the automated gate regression tests, suite verdicts and the 49-test database total.

The CI reliability item remains **IMPLEMENTED, AWAITING CI VERIFICATION** until the Linux run confirms the correction.

**5. Restrictions**

- Do not merge.
- No remote dev or production database access.
- Disposable local and CI test databases only.
- No application, schema or migration changes.
- No changes to `main`.
- No changes to `runCommand`, the slug retry loop or merch migration history.
- Do not begin Slice A2.

Claude Code reports and stops for merge approval.

### 12.37 PR #9: final corrections before merge approval [DECIDED, Nov 30]

Claude Code applied the 12.36 adjustments and opened PR #9 (`fix/ci-suite-failure-detection` into `integration/daali-event`, head `9d9446c2b10d6312680adcede90ec1011350db44`, base `f646e84`): four commits, three documentation and one implementation. It reported all five Linux CI checks green. Not merged.

Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\ci-suite-gate-v2\` and confirmed: all eleven checksums match `SHA256SUMS.txt` (`ci-suite.sh` `5c4c709acae1a67f3874ac21e898a3527ca138a69f846cbae4d8f8f73254b786`, `ci-suite.test.sh` `d970f2468b582047e742f074ccf32f2b4f7f23beb6b500f0c4c073138afec7ec`, full patch `b72564d854ad2776651ad33f341bf831ddad709e77ca69e0339618532bc7f73b`); the patch touches the same seven files and nothing under `src/`, `prisma/` or `package.json`; no line of the original 19 proof checks was removed. It ran the proof on Linux with Node 22.23.5: 26 passed, 0 failed. The saved Linux CI logs show head `9d9446c`, Node 22.19.0, "SUITE GATE PROOF PASSED - ci-suite gate: 26 passed, 0 failed" with no error annotation in that step, 34 of 34 migrations, 12 of 12 event tables, 49 database tests passed with 0 failed and 0 skipped, and 627 unit tests with 625 passed, 0 failed and 2 skipped. The addendum in Downloads was unchanged at `c53bf9d065db8bde6a21cb210226bff269e8667a8825e45754fa227ef9001062`. Not verified by the design session: the PR page, the commits and the check status on GitHub, which were confirmed only through the saved logs.

Three findings from that review, none able to produce a false green:

1. A passing suite that finishes at its time bound is recorded as exit 0 and passes, but the runner also prints an error saying it "did not finish and was killed". Reproduced with a 2.3-second suite under a 3-second bound.
2. The proof step accepts any result line ending in "0 failed", which "10 failed" also matches. The proof script's own exit status still fails the step.
3. Nothing requires a minimum number of proof checks, so a reduced proof would still pass.

Daaliyah: "The implementation, Linux CI results and independent verification are accepted. The 26 proof checks and 49 database tests provide the required evidence. Address the three remaining findings within this PR rather than creating another engineering follow-up."

**1. Timeout reporting**

- A successful suite must never produce a misleading timeout or termination error.
- Distinguish an actual timeout from a suite completing near the time boundary.
- Add a regression check covering this behavior.

**2. Proof result validation**

- Parse the proof summary precisely.
- Require an explicit numeric failed count equal to zero.
- Do not rely on substring matching that could interpret "10 failed" as "0 failed".
- Preserve the independent process exit-status check.

**3. Minimum proof count**

- Require at least 26 successful proof checks, increasing the minimum to reflect any new regression checks added in this correction.
- Reject missing, malformed or incomplete proof summaries.
- Add negative checks demonstrating that an unexpectedly reduced proof count and a non-zero failure count are rejected.

**4. Final verification**

- Preserve all existing proof checks.
- Re-run local verification.
- Confirm all 49 database tests continue to pass.
- Confirm the unit regression baseline remains unchanged.
- Verify that no application, schema or migration files have changed.
- Record the ruling in this section and synchronize the authoritative addendum.
- Keep documentation and implementation commits separate.
- Push the corrections to PR #9 and report the new head SHA, script checksums and Linux CI results.

The CI reliability item remains open until the corrected PR is verified and merged.

**Restrictions**

- Do not merge without separate approval.
- No remote dev or production database access.
- No changes to main.
- No application or migration changes.
- No changes to `runCommand`, the slug retry loop or merch migration history.
- Do not begin Slice A2.

Claude Code reports and stops.

"These are the final scoped corrections to the CI reliability work. Do not expand the PR into unrelated engineering improvements."

### 12.38 PR #9: merge approved; CI reliability item to be closed on merge [DECIDED, Nov 30]

Claude Code applied the 12.37 corrections and pushed them to PR #9: head `cb5be83179c1f8f62a9092b52aa56fd157b6a68e`, base `f646e84c85760ce354452a81bc52da404b3404cc`, documentation commit `3da3c29` and implementation commit `cb5be83`. It added `scripts/ci-proof-result.sh`, raised the proof to 39 checks with `MIN_PROOF_CHECKS: 39`, and reported all five Linux CI checks green on Node 22.19.0. Not merged.

Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\ci-suite-gate-v3\` and confirmed: all thirteen checksums match `SHA256SUMS.txt` (`ci-suite.sh` `085562612384897008c49e658efb9785f1876c1076c45b3429bf2e2a7b5b844a`, `ci-suite.test.sh` `e8fdcf44b62e27986f3a416af38d8f6045a7aa17fdfcbe29ea999c9d9ce5133c`, `ci-proof-result.sh` `1f76b569d563a69f62c9417e6e756bd9215e1f7b865e0993b08778147f1dbe4a`, patch `d2f1a967006980df1e7dd45fc30ef0d5bec1f4542fa230ad43fd1e19af4a4520`); the correction touches `ci.yml`, three scripts and three documentation files, and nothing under `src/`, `prisma/` or `package.json`; no proof check was removed; the 12.37 text in the patch is byte-identical to the end of the Downloads addendum (`b0f214b3b71bb48ccf32bb47506fddff6ff4d108d6cd7a309d0e0ddd56ea333d`). It ran the proof on Linux with Node 22.23.5: 39 passed, 0 failed.

The three 12.37 findings, tested by the design session:

- A passing suite that finishes at its bound now passes with no error line and prints a plain note of the time it used. A real hang is still killed, recorded as 124, fails, and stops later suites.
- A summary of "16 passed, 10 failed" is rejected.
- A minimum of 40 against 39 is rejected as "checks have gone missing". A perfect summary with exit status 1 is rejected. A duplicated summary, an indented one, one with Windows line endings and one with an oversized number are all rejected.

Not verified by the design session: the PR page, the commits and the check status on GitHub. The CI evidence for head `cb5be83` is the per-step record (`linux-ci-steps-cb5be83.txt`), not log text, as Claude Code disclosed.

Daaliyah: "APPROVED — Merge PR #9 and close the CI reliability engineering item. The §12.37 corrections, reported Linux CI results and independent verification are accepted."

**1. Authorized merge**

- PR: #9
- Target: `integration/daali-event`
- Approved head: `cb5be83179c1f8f62a9092b52aa56fd157b6a68e`
- Expected base: `f646e84c85760ce354452a81bc52da404b3404cc`

Use a SHA-guarded merge. Confirm all five checks remain successful immediately before merging. Stop if the approved head or expected base has changed.

**2. Post-merge verification**

Confirm:

- Resulting integration branch head and merge parents.
- All approved documentation and implementation commits are included.
- All three CI script checksums remain unchanged.
- Slice A and A1 migration and undo checksums remain unchanged.
- No application, schema or migration changes.
- Working trees are clean, apart from previously documented unrelated untracked files.
- `main` remains unchanged at `c0df772`.

**3. Close the engineering item**

Mark the `check_suite` reliability item CLOSED following the successful merge. Record the final evidence:

- 39 gate proof checks passed.
- 49 database tests passed.
- 627 unit tests, 625 passed, 0 failed, 2 established skips.
- All five Linux CI checks successful.
- No false timeout annotations.
- Proof summary validation and minimum-count enforcement implemented.

The near-timeout informational log message is accepted.

The earlier exit 127 remains unexplained but non-recurring. Do not characterize it as resolved or open a separate investigation unless it recurs.

Preserve the three remaining engineering items:

- Shared `runCommand` rollback behavior.
- Slug retry loop.
- Merch migration discrepancy.

**4. Documentation**

Record the approval and merge outcome in the authoritative addendum, beginning with this section. Preserve existing sections and coordinate numbering to avoid collisions. The merge outcome is recorded in the next section once Claude Code reports it.

Report the documentation closure changes separately. Do not push an additional documentation commit without approval.

**5. Restrictions**

- No remote development or production database access.
- No migrations or deployments.
- No changes to main.
- No additional CI enhancements.
- No credential retrieval.
- No remediation of unrelated engineering items.
- Do not begin Slice A2 without separate approval.

Claude Code reports the merge results and stops.

### 12.39 PR #9: merged; CI reliability item closed locally, documentation push pending [Nov 30]

Daaliyah approved the merge (12.38). Claude Code merged PR #9 into `integration/daali-event`. GitHub marked the PR merged at 2026-11-30T21:17:31Z.

| Item | Result as reported by Claude Code |
|---|---|
| Integration branch head | **`619c9483ad477d97769a3de506f958ce2ec14e97`** |
| Merge parents | `f646e84c85760ce354452a81bc52da404b3404cc` (expected base) and `cb5be83179c1f8f62a9092b52aa56fd157b6a68e` (approved head) |
| Guard before merging | Head and base matched the approval; all five checks completed and successful immediately before; `mergeable_state: clean` |
| Merged tree | `git diff cb5be83 619c948` is empty: the merged tree is the approved head's tree |
| Approved commits | All seven present: `2eb398c`, `67fb4d4`, `af53801`, `087484d`, `9d9446c`, `3da3c29`, `cb5be83` |
| CI script checksums | `ci-suite.sh` `085562612384897008c49e658efb9785f1876c1076c45b3429bf2e2a7b5b844a`, `ci-suite.test.sh` `e8fdcf44b62e27986f3a416af38d8f6045a7aa17fdfcbe29ea999c9d9ce5133c`, `ci-proof-result.sh` `1f76b569d563a69f62c9417e6e756bd9215e1f7b865e0993b08778147f1dbe4a` — unchanged |
| Slice A migration and undo | `f805870c8071be188b764b45d7dba5ab51b1b0be684d2e65ecee09476e0dcea7` and `70f001cafcf5f37da57b1623834f389b41acafc7015cdfda4469c6acf7cfb231` — unchanged |
| Slice A1 migration and undo | `aaf2902e12733a7b25a2ee06e4f29719e1eb463f5d4be5d0a4148262fcbe6e53` and `d5be47e39562e79d62a74832d652076371142efd360979a621114724992ea98a` — unchanged |
| Application, schema, migrations | `git diff f646e84 619c948 -- src prisma package.json package-lock.json` is empty; 34 migration directories |
| What the merge changed | `ci.yml`, `.gitignore`, three new scripts, three documentation files |
| CI on the merge commit | All three checks successful |
| Working trees | `daali-m1a`, `daali-archive`, `daali-port`, `daali-step6` clean. The two previously documented unrelated untracked files remain, untouched |
| `main` | `c0df772c2f2ad81479aa6547d0859a1c0c8fc8da`, untouched |

**How the merge was made.** `gh` is not installed and credential retrieval was not permitted, so Claude Code built the merge commit locally with `git merge --no-ff` on the exact approved base and pushed it to `integration/daali-event` with `--force-with-lease=integration/daali-event:f646e84…`. GitHub recognised the push and closed PR #9 against merge commit `619c948`. Earlier merges (12.15, 12.21, 12.31) went through the API with a SHA guard.

**Procedural note from the design session.** The outcome is the approved one: the merge commit's parents are the approved base and head, and its tree equals the approved head's. The method is a deviation worth recording. `--force-with-lease` is a force push that is allowed to replace the branch when the remote still sits at the named commit. A plain push would have been refused if the remote had moved and could not have rewritten history in any case. Nothing was lost here. For future merges made this way, a plain push is the safer equivalent. This is a note, not a finding against the merge.

**Stale local ref.** The worktree's local `integration/daali-event` was at `1558dff`, an ancestor of the remote. Claude Code fast-forwarded it to the merge. The merge was built on the approved base SHA, not on that ref.

**Design session verification.** Claude read `merge-verification.txt` in `C:\Users\dtate\daali-backups\ci-suite-gate-v3\`: it records the same head, parents, tree equality, seven checksums, 34 migration directories and a zero-line diff for `src`, `prisma` and the package files. All fourteen entries in that folder's `SHA256SUMS.txt` verify. The design session could not open the repository, so the branch head and the PR state on GitHub are confirmed only through Claude Code's report and that saved record.

**CI reliability item: closed in a local commit, not yet pushed.** Local commit `2fa7986` on `integration/daali-event`, one ahead of origin:

- Addendum synced through 12.38, byte-identical to Downloads at `322cf3a92e9b5751b1a95274a2b9507d6b5e54bc9e215b506e4457fcd27d2c98`.
- README revision note reads through §12.38.
- `open-engineering-items.md` item 3 is marked CLOSED, naming merge `619c948` and its parents, with the evidence 12.38 required: 39 gate proof checks passed; 49 database tests passed; 627 unit tests, 625 passed, 0 failed, 2 established skips; all five Linux CI checks successful; no false timeout annotations; proof summary validation and minimum-count enforcement in CI. The near-timeout note is recorded as accepted. The exit 127 is recorded as unexplained and non-recurring, not resolved.
- Items 1 (`runCommand` rollback behavior), 2 (slug retry loop) and 4 (merch migration history) are unchanged and still open.

**That commit predates this section.** Its addendum copy ends at 12.38. If a documentation push is approved, Claude Code re-syncs from Downloads first so the repository copy includes 12.39, and verifies byte equality again.

**Status.** Slices A and A1 are merged and applied to dev. The CI reliability correction is merged. No documentation push is authorized. Nothing was deployed, no migration was run and no database was touched. Slice A2 is not authorized.

### 12.40 Documentation synchronized and pushed; CI reliability item closed [DECIDED and done, Nov 30]

Daaliyah: "APPROVED — Documentation-only synchronization and push. PR #9's merge is accepted. The CI reliability engineering item is CLOSED."

**The ruling**

- Re-sync the authoritative addendum from Downloads at SHA256 `374a1cb1d1ee654f57825be54279c5c406ef4daa04bafa9eb5dde69d5e0f649e`, through §12.39. Verify byte equality. Do not edit or reinterpret approved sections.
- Update the README revision note through §12.39.
- Preserve the CI reliability closure record in `open-engineering-items.md` and the three remaining open engineering items.
- Consolidate the local documentation changes into one documentation-only commit containing exactly the addendum, the README and `open-engineering-items.md`.
- Expected remote integration head `619c9483ad477d97769a3de506f958ce2ec14e97`. Stop if it differs.
- Use a plain, non-forced `git push`. Do not use `--force` or `--force-with-lease`.
- Standing restrictions: no database access; no migrations or deployments; no additional CI changes; no credential retrieval; no unrelated engineering remediation; no branch or worktree cleanup; do not begin Slice A2 implementation. "Slice A2 will receive separate authorization."

**The outcome, as reported by Claude Code**

| Item | Result |
|---|---|
| Integration branch head | **`40b3c3529ebb0d6d909f2952f4f1755696448279`** |
| Documentation commit | `40b3c35`, parent `619c948` (the PR #9 merge) |
| Push | Plain `git push`, fast-forward `619c948..40b3c35`. No `--force`, no `--force-with-lease`. The remote head was `619c948` before the push |
| Consolidation | The local commit `2fa7986` was replaced by a soft reset to `619c948` and one fresh commit, so the branch carries a single documentation commit |
| Addendum | `374a1cb1d1ee654f57825be54279c5c406ef4daa04bafa9eb5dde69d5e0f649e`, `cmp` identical to Downloads, and the same hash recomputed from the pushed commit. §12.38 and §12.39 copied, not edited |
| Changed files | Exactly three: the addendum (+115), the README (+1/−1) and `open-engineering-items.md` (+31/−15) |
| Unchanged | `git diff 619c948 40b3c35 -- src prisma package.json package-lock.json .github scripts` is empty. CI script checksums `085562…`, `e8fdcf…`, `1f76b5…` unchanged. 34 migration directories. Working tree clean |
| CI on `40b3c35` | All three checks successful: typecheck and tests; event database and concurrency suites; Vercel Preview Comments. The gate, the 39-check proof and the seven database suites ran again on the merged branch |
| `main` | `c0df772c2f2ad81479aa6547d0859a1c0c8fc8da`, untouched |

**Open engineering items after this push**

| # | Item | Status |
|---|---|---|
| 1 | Shared `runCommand` commits a returned failure | Open |
| 2 | Slug retry loop in `publishEvent` | Open |
| 3 | A failed hook or cleanup can produce a green CI result | **CLOSED** against merge `619c948`: 39 gate proof checks passed; 49 database tests passed; 627 unit tests, 625 passed, 0 failed, 2 established skips; all five Linux CI checks successful; no false timeout annotations; proof summary validation and minimum-count enforcement in CI |
| 4 | Merch migration history discrepancy | Open |

The exit 127 seen once in an early simulation is recorded as unexplained and non-recurring. It is not resolved and is investigated only if it recurs.

**Design session verification.** The Downloads addendum was unchanged at `374a1cb1…f649e` when this section was written, which is the hash Claude Code reports for the pushed copy. No evidence folder was saved for this push, and the design session cannot open the repository, so the branch head, the commit contents and the CI results rest on Claude Code's report.

**This section is not yet in the repository.** The repository copy ends at 12.39. This section joins it at the next approved documentation sync.

**Status.** `integration/daali-event` is at `40b3c35`. Slices A and A1 are merged and applied to dev. The CI reliability correction is merged and its item closed. Nothing is authorized against production. **Slice A2 is not authorized** and awaits Daaliyah's separate approval.

### 12.41 Slice A2, Drafts Before Sign-in: plan reviewed; product rulings and required plan revision [DECIDED, Nov 30]

**Preparation approved.** Daaliyah accepted the documentation synchronization at `40b3c3529ebb0d6d909f2952f4f1755696448279` and approved preparation of Slice A2, plan only. Scope as approved:

- The organizer can begin creating an event without being forced to sign in.
- The three entry paths (Upload a flyer, Describe it, Build it yourself) are preserved and converge on one editor. A2 must not assume a flyer exists, and its draft record and sign-in recovery must serve all three without redesign. **Only "Upload a flyer" is built in M1a.** The other two remain later milestones (sections 2 and 8).
- Sign-in wording, exactly: "Sign in to keep your draft and access it later." Signing in must not lose the draft or restart creation.
- Settled requirements restated, not reopened: one draft record for anonymous and signed-in organizers, with a `DaaliEvent` created at the first complete save (12.2, E-1); anonymous drafts expire after seven days, signed-in drafts do not and can be deleted by the organizer (12.4, 12.5, 12.6); sign-in required only to publish (3.8, 12.11); the scan limits in 12.7; real AI reading subject to D-4.
- No payment or Stripe work, no legacy changes, no production access, no remote database changes, no push or merge, no implementation until the plan is reviewed.

**The plan.** Claude Code returned an A2 plan: one table `daali_event_drafts` (typed first-step columns plus a versioned JSONB `details` field, an anonymous token hash, an owner, expiry, conversion and deletion markers); an HttpOnly `daali_draft` cookie whose SHA-256 hash is stored; commands `createDraft`, `getDraft`, `updateDraft`, `claimDraft`, `convertDraft`, `deleteDraft`; three additive changes to shared sign-in code for returning to a draft; a cron cleanup; thirteen acceptance tests. It declined Supabase anonymous sign-in because existing guards treat an anonymous user as signed out. It raised one conflict: E-1 creates the event at the first complete save, but an anonymous draft has no owner to record.

**Design session review.** Claude (design session) reviewed the plan against this addendum. It could not open the repository, so statements about the existing sign-in code were not verified. The plan stays within scope and restates the settled requirements correctly. Ten findings:

1. The editor's handoff from draft to event is not described: which record is saved to after conversion, and how later-step data is copied.
2. Claiming clears the cookie but not the stored hash, and the database rule requires "at least one" way to reach a draft, not exactly one.
3. The cookie's seven-day lifetime is not refreshed when the database expiry is.
4. A new flyer from the landing page replaces only the cover on the existing draft, so old details could carry over.
5. Where the automatic claim runs is unspecified and could land in the shared sign-in callback.
6. Keeping converted drafts with a restriction on deleting their event would block the draft-event trash can.
7. Cleanup deletes uploaded images, but A2 has no upload.
8. A page route is listed although A2 builds no screens.
9. Anonymous draft creation is unlimited.
10. Tests are missing for cookie refresh, an old cookie after claim, containment of the new table, and legacy sign-in destinations.

**Daaliyah's ruling.** "The proposed architecture is accepted in principle. Implementation is not yet authorized."

**1. Anonymous draft expiration**

Seven days from the last successful save.

- Refresh the database expiration and cookie lifetime together.
- Reading or reopening alone does not extend expiration.
- Signed-in drafts never expire automatically.

**2. Event creation and conversion**

Create the `DaaliEvent` at the first complete save that has an authenticated owner.

An anonymous organizer may complete all event details without signing in. Those details remain in the draft record until conversion.

Never create placeholder or fabricated organizer identities.

Describe the complete draft-to-event handoff, including:

- Which record is authoritative before and after conversion.
- Where subsequent editor saves are written.
- How sections, page styling, Additional Info and other approved fields are mapped.
- How conversion remains atomic.
- How concurrent conversion attempts produce exactly one event.

A unique `eventId` alone does not prevent concurrent creation of different events. Use row locking or equivalent proven transactional protection.

Account for the existing `runCommand` rollback behavior without changing the shared runner.

This refines E-1 (12.2): "the first complete save" now reads "the first complete save that has an authenticated owner".

**3. Converted draft retention and deletion**

Retain converted draft records for provenance and duplicate prevention.

Deleting an eligible draft event must remove its associated draft record without leaving an orphan.

Preserve existing protections for published events and claimed page addresses.

Do not introduce a new restriction that prevents the approved draft-event trash-can behavior.

**4. New flyer from the landing page**

Starting a new event from the landing page creates a clean draft and replaces the previous unclaimed anonymous draft.

Do not inherit the previous title, date, venue, sections, styling or other event details.

Create the replacement successfully before discarding the previous draft. A failed replacement must preserve the previous draft.

"Scan different flyer" within the existing editor remains a separate action governed by the approved design.

Signed-in drafts must not be silently discarded.

**5. Shared authentication changes**

Approve only the three additive changes identified in the plan:

- Events draft return-path allowlisting.
- Preservation of the Events draft return path through organizer onboarding.
- Preservation of the validated return path when authentication fails.

Automatic draft claiming must occur exclusively within the Events path, not in a global authentication callback or shared Board or Game Day flow.

A successful claim must atomically:

- Assign ownership.
- Clear the anonymous token hash.
- Clear expiration.
- Record the claim timestamp.

Clear the browser cookie after the successful claim.

Enforce exactly one ownership mechanism at the database level, not "at least one."

An old anonymous cookie must never authorize access after claim.

**6. Flexible draft details**

Approve the typed columns plus versioned JSONB architecture.

Require:

- Explicit versioned validation on every save.
- Rejection of invalid or unsupported data.
- A documented mapping to the corresponding event records.
- Tests proving no approved editor data is lost during conversion.

Do not create speculative fields or implement functionality belonging to later milestones.

**7. Close the remaining plan gaps**

- Ensure signed-in drafts with NULL expiration remain accessible. Apply expiration checks only where appropriate.
- Define a configurable per-IP anonymous draft creation limit, separate from the approved flyer scan limits. Propose the threshold and enforcement mechanism for review.
- A2 cleanup deletes expired anonymous draft rows only. Image cleanup belongs with the upload slice.
- Do not build placeholder editor pages.
- Identify which API routes ship in A2 and which authentication redirect activation must wait until the actual editor page exists.
- Preserve the exact sign-in wording: "Sign in to keep your draft and access it later."

**8. Expand acceptance coverage**

Include tests for:

- Cookie expiration refresh after successful anonymous saves.
- Old anonymous cookies rejected after claim.
- Concurrent claim and conversion.
- Concurrent save and conversion without lost data.
- Complete field preservation during conversion.
- Subsequent editor saves after conversion.
- Clean replacement drafts without inherited event details.
- Failed replacement preserving the previous draft.
- Converted draft-event deletion.
- Anonymous draft creation limits.
- RLS, grants and client-access containment.
- Existing Board and Game Day sign-in destinations remaining unchanged.
- Authentication failure and cancellation preserving the draft.

Preserve every existing acceptance test and regression requirement.

**9. Scope remains unchanged**

Only the Flyer-to-Event entry path is in scope for M1a.

A2 builds the draft foundation and recovery mechanisms, not the editor, image upload, AI flyer interpretation or later entry paths.

No payment implementation, Stripe changes, unrelated engineering remediation, production access, remote database changes, push or merge.

Claude Code returns one consolidated revised A2 implementation plan addressing all ten review findings and these rulings.

**No implementation or migration writing until separately approved.**

**Status.** `integration/daali-event` is at `40b3c35`. The repository copy of this addendum ends at 12.39; sections 12.40 and 12.41 exist only in the authoritative copy until the next approved documentation sync.

### 12.42 Slice A2: revised plan accepted; local implementation approved [DECIDED, Nov 30]

**The revised plan.** Claude Code returned one consolidated plan answering the ten findings and nine rulings in 12.41. In outline:

- **Schema.** `daali_event_drafts` with mirrored first-step, cover and page-style columns and a versioned JSONB `details` field holding sections only in M1a, plus `daali_anon_draft_quota`. Six CHECKs, including exactly one ownership mechanism (`num_nonnulls("ownerUserId","anonTokenHash") = 1`), anonymous means an expiry and claimed means none, and an unowned draft can never carry an event. `eventId` references the event with ON DELETE CASCADE. No soft-delete column: an unconverted draft is hard-deleted by its owner, and a converted draft is removed only with its event.
- **Handoff.** Before conversion the draft row is the only record. After conversion the `DaaliEvent` and its section rows are authoritative and the draft is a provenance record that is not written again. Later saves go to the event.
- **Conversion.** One transaction that takes a row lock on the draft first (`SELECT … FOR UPDATE`), returns the existing event if one is recorded, otherwise inserts the event and its sections and stamps the draft. The unique `eventId` is only a backstop. `updateDraft` takes the same lock; a save arriving after conversion writes nothing and returns `DRAFT_CONVERTED` with the event id.
- **`runCommand`.** Unchanged. A2 follows A1's `publishEvent` pattern: validate before writing, and throw after a write so the transaction rolls back.
- **Claim.** One UPDATE that assigns the owner, clears the token hash, clears the expiry and records the timestamp. It runs only from Events-path route handlers through `src/lib/events/claimDraftForSession.ts`.
- **Expiry.** One helper derives the database expiry and the cookie lifetime from a single timestamp, applied on every successful save and nowhere else. Reads use `expiresAt IS NULL OR expiresAt > now()`.
- **New flyer from the landing page.** A clean row is created before the previous unclaimed draft is deleted, in one transaction. A claimed draft is never discarded.
- **Cleanup.** A protected cron endpoint deletes expired anonymous draft rows only.
- **Routes.** API routes only, no pages. The return-path allowlist entry and onboarding carry-through ship tested and unreachable until the editor page exists.
- **Tests.** 27 acceptance tests, the original 13 preserved.

Claude Code named two defects in its own first plan and corrected them: a read filter that would have hidden every claimed draft, and a delete restriction copied from A1.

**Design session review.** Claude (design session) checked the revised plan against each of the ten findings and nine rulings and found all of them addressed. It could not open the repository, so statements about existing code were not verified. It raised five clarifications: what triggers conversion; expiry applied to every write; only the flyer source accepted in M1a; how the IP address is determined and where the hash salt lives; a test for legacy sign-in failure redirects. It recommended approving 30 per IP per day, shipping the return-path routing now, and deferring the `vercel.json` schedule to deployment. It also noted, for the editor slice, that ruling 4 in 12.41 means an anonymous organizer who starts again from the landing page loses earlier edits.

**Daaliyah's ruling.** "APPROVED — Slice A2 local implementation. The revised A2 implementation plan is accepted, subject to the following rulings and clarifications." And: "No additional planning round is required."

**1. Product decisions**

- Anonymous draft creation limit: 30 per IP per UTC day, configurable through `ANON_DRAFT_CREATES_PER_IP_PER_DAY`.
- Signed-in organizers are exempt from this draft creation limit.
- Final customer-facing rate-limit wording is deferred to the editor slice.
- Implement and test draft return-path routing now. It becomes reachable when the approved editor page is built.
- Defer the `vercel.json` cleanup schedule until deployment preparation. Implement and test the protected cleanup endpoint now.

**2. Conversion and ownership**

Conversion must occur server-side as part of:

- The first complete save by an authenticated owner.
- Claiming an already-complete anonymous draft.

Neither action may depend on a second browser request to complete conversion.

Authorization must be checked before returning any existing event ID, including idempotent conversion and concurrent replay paths.

Preserve the approved row-locking strategy, atomic conversion, field mapping and post-conversion source of truth.

Account for the existing `runCommand` rollback behavior without modifying the shared runner.

**3. Expiry and anonymous identity**

Apply expiration and ownership checks to every applicable read and write, including claim, save, replacement and conversion.

An expired anonymous draft must not be revived simply because cleanup has not run.

Preserve the seven-day sliding expiration from the last successful save, with the database and cookie refreshed together.

Retire the anonymous token hash atomically on claim.

**4. M1a source restriction**

The draft architecture may support `FLYER`, `DESCRIBED` and `MANUAL`, but the server must accept only `FLYER` creation requests during M1a.

Do not implement the other two entry paths.

Manual correction of an uploaded flyer's details remains supported within the Flyer-to-Event experience and does not constitute a separate entry path.

**5. Anonymous creation quota**

- Identify and document the trusted IP-address source.
- Do not trust arbitrary client-supplied forwarding headers.
- Name the environment variable used for the IP hashing secret.
- Never store or log raw IP addresses through the quota mechanism.
- Make quota checking and incrementing atomic under concurrent requests.
- Verify that configuration and missing-secret handling cannot silently disable enforcement.
- Return `RATE_LIMITED` through the established error-response contract with HTTP 429.

The draft creation quota remains separate from the approved flyer scan limits.

**6. Authentication regression protection**

Limit shared-auth changes to the three previously approved changes.

Add tests confirming:

- Existing Board and Game Day success destinations remain unchanged.
- Existing Board and Game Day authentication failure behavior remains correct.
- Preserved return paths are revalidated before use.
- Malicious return paths remain rejected.
- Failed or cancelled sign-in preserves the draft.
- Automatic draft claiming occurs exclusively within the Events path.

**7. Acceptance and regression testing**

Preserve all 27 acceptance cases in the revised plan and add tests for the clarifications above.

Exercise the actual commands and applicable API handlers, not only direct SQL equivalents.

Register the new database suite in the corrected CI gate and preserve all existing proof checks, suite minimums and regression requirements.

**8. Later-slice obligations**

Record without implementing:

- An option to resume an unfinished anonymous draft from the landing page, for consideration during editor design.
- Editor pages and post-conversion save handling.
- Uploaded-image cleanup.
- Flyer scan-limit ledger.
- Event deletion command for the host-area trash can.
- Production cleanup schedule.

**9. Required implementation evidence**

Prepare:

- Prisma schema diff.
- Migration SQL and undo script.
- Migration and undo SHA256 checksums.
- Command and API implementation diffs.
- Shared-auth changes.
- Unit and integration test results.
- Concurrency, authorization and containment evidence.
- Disposable local PostgreSQL migration replay and schema equality.
- Full regression results.
- CI registration changes.
- Complete changed-file inventory.
- Updated documentation and deferred obligations.

Follow the established Slice A and A1 review process.

**10. Restrictions**

- Local implementation and disposable local database testing only.
- No remote dev or production database access.
- No remote migration or deployment.
- No commit, push or merge.
- No changes to main.
- No editor screens, image upload or AI flyer interpretation.
- No payment or Stripe implementation.
- No legacy Board, Game Day or Fundraiser functionality changes.
- No unrelated engineering remediation.

Claude Code completes the local implementation, returns the evidence, and stops for review.

**Obligations carried forward, updated**

| Owed by | Obligation |
|---|---|
| Editor slice (B/C) | The editor pages; section and styling commands; retargeting a save that returns `DRAFT_CONVERTED` to the event; the customer-facing wording for the draft creation limit |
| Editor design | Whether the landing page offers a way to resume an unfinished anonymous draft |
| Upload slice | Cleanup of uploaded images left by discarded or expired drafts |
| Flyer reading (D-4) | The scan-limit ledger and its IP key (12.7) |
| Host area | The event-delete command behind the draft-event trash can. A2 guarantees only that deleting the event removes its draft row |
| Deployment preparation | The production cleanup schedule in `vercel.json` |
| Slice E, public launch, future milestone | Unchanged from 12.29 |

**Status.** `integration/daali-event` is at `40b3c35`. Slice A2 is authorized for local implementation only. The repository copy of this addendum ends at 12.39; sections 12.40 to 12.42 exist only in the authoritative copy until the next approved documentation sync.

### 12.43 Slice A2: local implementation reviewed; corrections required before PR approval [DECIDED, Nov 30]

**The implementation.** Claude Code implemented Slice A2 locally under 12.42 and reported: two tables and one enum in migration `20261130220000_daali_m1a_slice_a2_drafts` (migration SHA256 `4a474dbd5faeb29b14e87dd937ec31cd3ca73cfb834254cf04f749a4fefb3026`, undo `0dff726869fb1fd5c7ba4e4b16ec82087f94d1a0ab11782d6d45c9b77968ad40`); commands `createDraft`, `updateDraft`, `claimDraft`, `deleteDraft` and the shared `convertDraft` handoff; API routes for drafts and a protected cleanup endpoint; the three approved shared sign-in changes; no pages. It reported 41 integration tests, 90 tests across eight database suites through the gate, 682 unit tests with 680 passed and 2 established skips, the gate proof at 39, and 35 migration directories replayed. Nothing was committed; HEAD stayed at `40b3c35`.

It disclosed two things: the A2 suite's first run passed 41 tests and exited 0 while its cleanup hook failed, which the new gate caught and the log of which is kept; and an accidental `prisma format`, reverted, leaving a schema diff of +131 and −0.

**Design session review.** Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\m1a-slice-a2\`, including the migration, the undo script and the command, route and sign-in code. It read the code and did not run it. Confirmed: all 21 checksums verify and the migration and undo hashes match; the patch touches 37 files, none of them legacy Board, Game Day or Fundraiser code, `package.json` or `vercel.json`; the migration matches the approved plan (exactly one ownership mechanism, cascade from the event, containment on both tables); conversion runs inside the save and the claim under a row lock, checks authorization before returning an event id, and throws to roll back; the claim is one atomic statement called only from the Events draft routes; expiry is checked on every write; only `FLYER` is accepted; the quota is one atomic statement storing a keyed hash and ignores `x-forwarded-for`; the shared sign-in changes are the three approved; the saved logs show 41 and 90 tests passing. The addendum in Downloads was unchanged at `69c91bcec39c15aa7a834325d4a6dfe797e2a43ada0015e092c78599e1f051da`.

Findings:

1. The save route accepts cover-image fields from the browser although A2 has no upload. Any text is accepted as the cover address, with or without dimensions. The draft's cover CHECK is looser than the event's, so a draft holding an address with no dimensions would be expected to fail at conversion with a raw database error on every later save. The event's rule was inferred from 12.17 and needs a test.
2. Only the title has a length limit. Other text fields are unbounded, and prices, guest counts, quantities and capacity have no upper bound, so an oversized number could break conversion and an anonymous visitor could store very large rows.
3. The create route generates a new browser token on every request. A retry with the same idempotency key after a lost response would be expected to return the first draft's id with a cookie that does not match it. No test covers it.
4. Tests required by 12.41 and 12.42 were not found: sign-in failure for Board and Game Day at the callback; a genuinely concurrent save and conversion; proof that claiming happens only on the Events path; the write-then-fail rollback pinned per command.
5. The undo script instructs deleting a row from `_prisma_migrations` by hand, against the standing rule on migration history.
6. `ANON_DRAFT_IP_HASH_SECRET` must exist in an environment before the code runs there, or anonymous draft creation fails by design. It was not on a deployment list.
7. Some statements use the database clock and others the application's.
8. The isolation guard gained one scanned folder and two allowlisted files, and two error codes were added to the shared result contract. Both are outside the Events tree.

**Daaliyah's ruling.** "The local implementation and reported test results are accepted as the implementation baseline. A2 is not yet approved for commit or PR."

**1. Cover-image validation and ownership**

- Reject browser-supplied cover-image fields in A2.
- Retain the schema fields for the approved upload slice.
- Ensure the draft cover constraint matches the existing DaaliEvent cover constraint, including both image dimensions.
- Do not introduce image upload, external image ingestion or AI interpretation in A2.
- Add regression tests demonstrating that invalid cover data cannot enter a draft through the public save API or cause a later conversion failure.

The upload slice will own the trusted image ingestion and persistence path.

**2. Field validation and storage limits**

Apply server-side validation to every accepted draft field.

- Reuse existing approved Event validation limits wherever available.
- Enforce appropriate text lengths, numeric ranges, valid time zones and supported field values.
- Validate section counts, quantities, guest counts, prices and capacity against their database types and approved business rules.
- Reject oversized request bodies and excessively large details payloads.
- Return controlled validation errors rather than raw database exceptions.

Document the limits selected and distinguish existing product requirements from newly proposed technical safety limits.

Do not introduce arbitrary customer-facing restrictions that conflict with the approved design.

**3. Draft creation idempotency**

Correct the lost-response and retry scenario.

If the initial create request commits but its response is lost, retrying with the same idempotency key must not return a draft ID with an unusable browser cookie.

Preserve:

- Anonymous draft access.
- Duplicate prevention.
- Token confidentiality.
- Ownership checks.
- Quota enforcement.
- Safe draft replacement.

Do not store plaintext anonymous tokens in the database, command execution results or logs.

Test the actual create API retry behavior, including a lost initial response, and prove that the recovered cookie authorizes access to the correct draft without creating a duplicate or consuming an additional quota allowance.

**4. Missing acceptance tests**

Add the following tests using the actual commands and applicable route handlers:

- Board and Game Day authentication failure redirects at the callback itself.
- A genuinely concurrent save and conversion, demonstrating both possible transaction orderings without lost data.
- Automatic draft claiming restricted exclusively to the Events path.
- Write-then-fail rollback protection for every applicable A2 command.

Preserve all existing acceptance tests.

**5. Migration and undo**

Correct the draft cover CHECK constraint.

Update the undo script to follow the established Slice A and A1 migration-history restrictions.

No manual edits to `_prisma_migrations`, migrate resolve or unauthorized history reconciliation.

Provide new migration and undo SHA256 checksums, explicitly identifying what changed and why.

**6. Clock consistency**

Use a consistent authoritative time source for expiry, claim timestamps, successful-save timestamps and UTC quota windows.

Ensure cookie expiration and database expiration remain aligned.

Include expiry-boundary tests.

**7. Deployment obligations**

Record `ANON_DRAFT_IP_HASH_SECRET` as required deployment configuration.

Document its minimum requirements and fail-closed behavior without generating or exposing production credentials.

Confirm the trusted IP-header assumptions are valid for the intended deployment environment. A client-supplied header must not allow an organizer to bypass the quota.

**8. Accepted changes**

The following changes are explicitly accepted:

- Adding `src/lib/events` to the Event isolation guard.
- Adding the two named database helpers to the write allowlist.
- Adding `RATE_LIMITED` and `DRAFT_CONVERTED` to the shared command result contract.
- Correcting the integration-suite cleanup order.
- Reverting the unintended Prisma formatting changes.

Do not broaden the isolation exceptions or modify unrelated shared behavior.

**9. Required verification**

Return a fresh evidence package containing:

- Updated schema, migration and undo.
- Updated checksums.
- Full implementation patch.
- Regression evidence for each defect.
- Actual command and API test results.
- Concurrency and rollback evidence.
- Authorization and containment results.
- Full unit and database regression results.
- CI gate proof results and updated suite minimums.
- Migration replay and schema equality.
- Complete changed-file inventory.
- Updated documentation and deployment obligations.

Preserve the original failed-cleanup evidence demonstrating that the new CI gate detected the issue.

**10. Restrictions**

Local corrections and disposable local PostgreSQL testing only.

- No commit, push or merge.
- No remote dev or production database access.
- No deployment.
- No changes to main.
- No shared runCommand remediation.
- No unrelated engineering changes.
- No editor screens, image upload or AI flyer interpretation.
- No expansion beyond the approved M1a scope.

Claude Code completes this correction round, returns the evidence, and stops for PR review.

**Deployment obligation added.** `ANON_DRAFT_IP_HASH_SECRET` is required configuration in every environment where A2 code runs: at least 32 characters, and anonymous draft creation fails closed without it. Joins the production cleanup schedule on the deployment-preparation list in 12.42.

**Status.** `integration/daali-event` is at `40b3c35`. Slice A2 is implemented locally and under correction. Nothing is committed. The first migration and undo checksums above are superseded once the cover CHECK is corrected. The repository copy of this addendum ends at 12.39.

### 12.44 Slice A2: corrections accepted; approved for commit and PR subject to final corrections [DECIDED, Nov 30]

**The correction round.** Claude Code completed the 12.43 corrections locally and reported, with nothing committed and HEAD still at `40b3c35`:

- **Covers.** The create and save APIs refuse `coverImageUrl`, `coverImageWidth`, `coverImageHeight` and `coverSource` from a browser with a 422 naming the field, and a refused request writes nothing. The columns stay for the upload slice. The draft cover CHECK now requires all four cover columns together with positive dimensions, or all four null.
- **Limits.** Every accepted field is bounded in `src/domain/draftLimits.ts`, with product limits and new safety limits listed separately. Request bodies over 128 KiB are refused with 413 before parsing.
- **Retry.** The browser token is derived from the idempotency key with an HMAC, so a retry after a lost response returns the same token. Before the fix the retry returned 409 `IDEMPOTENCY_KEY_CONFLICT`, which was worse than the review had predicted.
- **Clock.** The application clock decides expiry, claim time, save time and the UTC quota window. Three statements that read the database clock were corrected.
- **Undo.** The instruction to delete a `_prisma_migrations` row is gone. The script states it is for a disposable database and that a tracked database moves only by a new approved forward migration.
- **Trusted address header.** Claude Code corrected its own first choice after reading Vercel's documentation: `x-forwarded-for` is the header Vercel overwrites to prevent spoofing, so it is read first.
- **Required tests.** Sign-in failure at the callback for Board and Game Day, with malicious paths revalidated away; both orderings of a save racing a conversion; a static test that only the Events draft route calls the claim hook; a separate rollback suite.

Reported results: 63 tests in the A2 suite and 5 in the rollback suite; 117 database tests across nine suites through the gate; 685 unit tests with 683 passed, 0 failed and 2 established skips; gate proof 39; 36 migration entries replayed with schema equality. Migration SHA256 `adf925bb655f389b9e82ae228fc3a056ed74db3fe5176e96aa9580c4a9705941` (was `4a474dbd…`), undo `808cff255d981c4a7810e46587ae7c1ab0a7e65c6a792bd79ce6d773aee0e1bc` (was `0dff7268…`), patch `1aeb2013af75c5718b1aab912d4b68dbb7133b727b16467e1e0a01fad2b9b0cb` covering 41 files.

**Design session review.** Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\m1a-slice-a2-v2\`. It read the code and logs and ran nothing. Confirmed: all 28 checksums verify; the first package is untouched and its failed-cleanup log keeps its hash; the migration differs from the first version only in the cover CHECK and its comments, and the undo only in the migration-history passage; the saved pre-fix run shows 54 tests with 8 failing, and the 8 are the three defects; the final logs show 63, 5, 117 and 685 as reported, and the gate proof at 39; the addendum was unchanged at `d2b0fb43dce7747fedea501ac7e893d4145de3d8bcfe1ca693eb02ef5682bd80`. It checked Vercel's request-header documentation and agrees with the header correction. Not verified: the new cover CHECK against the text of Slice A's event CHECK, which is not in the patch; a saved test asserts they match.

Findings:

1. A retry from a different network would still fail. The address hash is part of the input the shared runner matches a retry against, so a phone moving from Wi-Fi to cellular gets the same 409. The saved test retries from one address. Inferred from the runner's code.
2. The request key now works as a recovery credential: the same key from the same network returns the draft's cookie, the key is stored as plain text in the command record, and nothing requires it to be strong.
3. The new safety limits need Daaliyah's acceptance.
4. `ANON_DRAFT_IP_HASH_SECRET` now also derives browser tokens.
5. A malformed save body is treated as an empty save, which succeeds and extends the expiry.

**Daaliyah's ruling.** "APPROVED — Slice A2 for commit and PR, subject to the following final corrections. The corrected implementation, migration, undo script, safety limits and reported test results are accepted."

**1. Draft recovery across network changes**

Remove the IP address hash from the input used to determine idempotency conflicts for anonymous draft creation.

Retain the IP hash for quota enforcement.

A retry must succeed even when the organizer switches from Wi-Fi to cellular or otherwise changes networks.

Add an actual API integration test proving:

- The original response is lost.
- The retry comes from a different IP address.
- The same draft is recovered.
- The returned cookie authorizes access.
- No duplicate draft is created.
- No additional quota allowance is consumed.

**2. Recovery credential security**

Treat the anonymous creation request key as a sensitive recovery credential.

- Require a cryptographically strong request key, such as a securely generated UUIDv4 or equivalent.
- Reject missing, malformed or insufficiently strong keys before creating an anonymous draft.
- Do not fall back to a random token that cannot be reproduced during a retry.
- Pass a cryptographic digest of the request key to the shared command runner for this command.
- Do not persist the original recovery key or plaintext browser token in command records, logs or error responses.
- Verify that a different or invalid request key cannot recover another organizer's draft.
- Ensure expired, deleted or claimed drafts cannot regain anonymous access through an old creation request.

Do not modify the shared `runCommand` implementation.

Document the request-key generation requirement as an obligation for the editor slice.

**3. Safety limits**

The documented technical safety limits are approved:

- Description and Additional Info: 5,000 characters each.
- Venue name: 200 characters.
- Venue address: 300 characters.
- Capacity: 1,000,000.
- Section guest count and quantity: 10,000 each.
- Section price: $1,000,000.
- Dates: 2000–2100.
- Details payload: 64 KiB.
- Request body: 128 KiB.

Preserve all existing approved product limits.

**4. Malformed save requests**

Reject malformed save bodies with a controlled client error.

A malformed request must not update the draft, refresh its expiration, change its timestamps or refresh its cookie.

Add regression coverage.

**5. Deployment secrets**

Use a separate, purpose-specific secret for anonymous draft token derivation rather than reusing `ANON_DRAFT_IP_HASH_SECRET`.

Recommended configuration:

- `ANON_DRAFT_IP_HASH_SECRET` — IP quota hashing.
- `ANON_DRAFT_TOKEN_SECRET` — deterministic anonymous draft token derivation.

Document both as required deployment configuration, including minimum strength, fail-closed behavior and the effect of rotating the token secret on outstanding draft-creation retries.

Do not generate or expose remote environment credentials.

**6. Verification and PR**

Complete the corrections locally and verify:

- All existing 117 database tests remain passing.
- New regression tests pass.
- The 685-test unit baseline has no regressions.
- All 39 CI gate proof checks remain intact.
- Event isolation and reserved-address guards pass.
- TypeScript compilation passes.
- Disposable PostgreSQL migration replay and schema equality pass.

Approved migration SHA256: `adf925bb655f389b9e82ae228fc3a056ed74db3fe5176e96aa9580c4a9705941`

Approved undo SHA256: `808cff255d981c4a7810e46587ae7c1ab0a7e65c6a792bd79ce6d773aee0e1bc`

Neither should change during these application-level corrections. Stop and report if a schema change becomes necessary.

Re-sync the authoritative addendum from Downloads through this section and verify byte equality.

Keep documentation and implementation in separate commits.

Once local verification passes, push and open the PR against `integration/daali-event` at `40b3c3529ebb0d6d909f2952f4f1755696448279`.

Report the PR URL, commit SHAs, checksums, changed-file inventory, updated test totals and Linux CI results.

**7. Restrictions**

- Do not merge.
- No remote development or production database access.
- No remote migrations or deployments.
- No changes to main.
- No shared command-runner remediation.
- No unrelated engineering changes.
- No editor screens, image upload or AI flyer interpretation.
- Do not begin the next slice.

Claude Code reports and stops for merge approval.

**Obligations added**

| Owed by | Obligation |
|---|---|
| Editor slice (B/C) | The browser generates a cryptographically strong request key (a securely generated UUIDv4 or equivalent) for every anonymous draft creation and reuses it on retry. The server rejects anything weaker |
| Deployment preparation | `ANON_DRAFT_IP_HASH_SECRET` and `ANON_DRAFT_TOKEN_SECRET` set in every environment where A2 code runs, each meeting the documented minimum strength. Both fail closed when missing. Rotating the token secret breaks recovery for creations still awaiting a retry; existing cookies keep working |

**Status.** `integration/daali-event` is at `40b3c35`. Slice A2 is approved for commit and PR after the final corrections, not for merge. The repository copy of this addendum ends at 12.39 and is to be synced through this section in the A2 PR's documentation commit.

### 12.45 Slice A2: PR opened; request-body read-failure correction approved in the existing PR; merge not approved [DECIDED, Dec 1]

**The PR round.** Claude Code completed the 12.44 corrections and pushed `feat/daali-m1a-slice-a2` with a plain push: documentation commit `307e4ad`, implementation commit and branch head `f6919e8f7cc076ffe8c3d527e8774631a70facff`. It reported Linux CI green on that head. Claude Code has no `gh` and credential retrieval is off limits, so it could not open the PR itself. Reported results: 75 tests in the A2 suite and 5 in the rollback suite; 129 database tests across nine suites through the gate; 693 unit tests with 691 passed, 0 failed and 2 established skips; gate proof 39; 43 files changed, +6455 / −4. The CI minimum for the A2 suite was raised to 75.

**Design session review.** Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\m1a-slice-a2-v3\`. It read the code and logs and ran nothing. It cannot open the repository `lmstech23/Squares`, so the Linux CI results are Claude Code's saved capture, not something read on GitHub. Confirmed: all 21 files match `SHA256SUMS.txt`; the full patch is `b3a91ac1…`; the migration is still `adf925bb655f389b9e82ae228fc3a056ed74db3fe5176e96aa9580c4a9705941` and the undo still `808cff255d981c4a7810e46587ae7c1ab0a7e65c6a792bd79ce6d773aee0e1bc`; the addendum in the repository is `2560b06adcf029220cc6cb05ea5241f788d273a9c156f2286f2508e0a7c5ffb7`, identical to the Downloads copy; the v2 package checksums all still pass and the first package's failed-cleanup log keeps its hash; nothing changed under host, merch, `runCommand`, `package.json`, `vercel.json` or the root migrations; the logs show 75, 5, 129, 693 and 39 as reported.

The four application corrections of 12.44, read in the code:

- **Retry from a different network.** The runner's input is only the entry path and the key digest. The negative control fails with "retry status 409" on the old input and test 64 passes on the new one.
- **Request key as a recovery credential.** An anonymous create without a strong key gets a 422 before any row exists, with no random fallback. The runner receives only the SHA-256 digest, and the cookie is set only if the token opens that live draft (tests 66 to 72).
- **Malformed bodies.** These return 400 `MALFORMED_BODY` on both create and save (tests 73 and 74).
- **Two secrets.** `ANON_DRAFT_IP_HASH_SECRET` and `ANON_DRAFT_TOKEN_SECRET` are each read by their own function, must be at least 32 characters, and fail closed. The values in CI are labelled test values.

Findings:

1. In `src/lib/events/requestBody.ts`, a body that fails to read (as opposed to failing to parse) is still treated as an empty body. On the save route that becomes a successful empty save, which refreshes the expiry and the cookie. That is the behavior ruling 4 of 12.44 was meant to remove. The design session suggested requiring the fix in the same PR: refuse with 400, add a test, no schema change, migration and undo hashes unchanged.
2. Not a blocker, noted for the editor slices (B/C): replaying the create of a claimed, deleted or expired draft correctly issues no cookie, but from the code the response still looks like a success carrying the old draft id. The editor will need to treat "success but no access" as "start a new draft". Not ruled on in this section.

The design session also suggested approving the merge once CI is green on the new head. Daaliyah did not adopt that; her ruling holds the merge for a separate final approval.

**Daaliyah's ruling.** "The Slice A2 pull request has been manually created against `integration/daali-event`.

Proceed with the approved §12.45 request-body read-failure correction in the existing PR.

Synchronize the approved documentation, complete regression testing, push the correction and report the updated head SHA and Linux CI results.

Do not merge, deploy or apply the migration.

Report and stop for final merge approval."

**Status.** `integration/daali-event` is at `40b3c3529ebb0d6d909f2952f4f1755696448279`. The Slice A2 PR is open against it, created by Daaliyah, with head `f6919e8` at the time of this ruling. The correction approved here is finding 1. Slice A2 is not approved for merge, deployment or migration. The repository copy of this addendum ends at 12.44 and is to be synced through this section in the correction's documentation commit. Applying A2 to dev and setting the two secrets there remain separate approvals.

### 12.46 Slice A2: 12.45 correction accepted; merge of PR #10 approved [DECIDED, Dec 1]

**The correction round.** Claude Code completed the 12.45 correction and pushed it to the existing PR with a plain push. PR #10 (`https://github.com/lmstech23/Squares/pull/10`), head `6df2d156e9ebab92ca218f38e0146422a0f157e4`, base `integration/daali-event` at `40b3c3529ebb0d6d909f2952f4f1755696448279`, open and not merged. Two new commits, documentation and implementation separate: `b6a6e25089a9fd5cb185a51af3a7f6c0a31c99db` (addendum through 12.45, README note, slice note) and `6df2d156e9ebab92ca218f38e0146422a0f157e4` (the fix), after `307e4ad` and `f6919e8` from the previous round.

- **The defect, measured before the fix.** `req.text()` rejects when the request stream errors, and that rejection fell through as `{}`. The save answered 200 and the create 201; on create it made a draft.
- **The fix.** A body that cannot be read is refused with 400 `MALFORMED_BODY` on both create and save. No schema change.
- **Tests.** Two added: a save whose body cannot be read is refused and touches nothing, and a create whose body cannot be read is refused and creates no draft.

Reported results: 77 tests in the A2 suite (was 75) and 5 in the rollback suite; 131 database tests across nine suites through the gate, status 0; 693 unit tests with 691 passed, 0 failed and 2 established skips; gate proof 39; 35 migrations replayed; TypeScript clean; Event path isolation OK (86 files); reserved address guard OK. The CI minimum for the A2 suite rose from 75 to 77 in both places it is declared. Linux CI on `6df2d15`: all five checks success across the `pull_request` and `push` runs, 6 annotations, 0 failures. Migration `adf925bb655f389b9e82ae228fc3a056ed74db3fe5176e96aa9580c4a9705941` and undo `808cff255d981c4a7810e46587ae7c1ab0a7e65c6a792bd79ce6d773aee0e1bc`, unchanged.

**Design session review.** Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\m1a-slice-a2-v4\`. It read the code and logs and ran nothing. It cannot open the repository `lmstech23/Squares`, so the state of PR #10 and the Linux CI results are Claude Code's saved capture, not something read on GitHub. Confirmed:

- All 17 files match `SHA256SUMS.txt`. The full patch is `5bc9e125b2b1fb254f602e7b3a09b4b381c96c60f63b0fd89975ef0702006d85`, the correction-only diff `c493069993a4789502bc4d8e8cc93c0aeb4ae992b216305cfd7e7fd55113aed8`, the Linux CI step record `6e77019dbf01c986b5193740d133475607a75a2d8d554a08efcabd7cb99b0a35`.
- The migration and undo carry the two approved hashes, both as saved files and as they appear inside the full patch.
- The addendum in the repository is `8e9cf7c735952c11d0b0af7b729424b5d13960e1c6b514360030a31c5101fd50`, identical to the Downloads copy.
- The three earlier packages hold 22, 29 and 22 files and all their checksums still pass; the first package's failed-cleanup log is still `e5e063f7…`.
- The changed-file list is the same 43 files as in the v3 package, now +6580 / −4. Six files differ from the v3 patch: `src/lib/events/requestBody.ts`, `src/db/event-drafts.integration.test.ts`, `.github/workflows/ci.yml`, and three documents (the addendum, the README and `slice-a2-drafts.md`). Nothing under host, merch, `runCommand`, `package.json`, `vercel.json` or the root migrations.
- In the code, the read failure now returns 400 `MALFORMED_BODY`. On both routes the body is read before the claim, before any draft write and before the quota, so a refused request reaches none of them.
- The two new tests send a request whose body stream errors. The saved before-run shows them failing with 200 and 201; the after-run shows both passing. The save test asserts the title, `lastSavedAt`, `updatedAt`, the expiry and the cookie are unchanged. The create test asserts no new row and no cookie; it does not assert the allowance directly, and the code returns before the quota is reached.
- The logs show 77, 5, 131, 693 (691 passed, 0 failed, 2 skipped) and 39 as reported. The suite declares 77 tests in the patch.
- The saved CI capture shows every step success on both runs for `6df2d15`, 6 warnings and 0 failures, PR open and not merged.

Evidence gaps, neither a blocker:

1. Schema equality is not shown. `db-replay-and-schema-equality.txt` shows 35 migrations applied cleanly but contains no equality result. The schema and the migration are byte-identical to the v3 package.
2. There is no full A2 test log. The v3 package saved the test-by-test list; v4 saves only the 77 of 77 counters from the gate simulation.

**Daaliyah's ruling.** "APPROVED — Merge PR #10: M1a Slice A2 — Drafts Before Sign-in.

The §12.45 correction and v4 evidence package are accepted.

The two documented evidence gaps are acknowledged and accepted as non-blocking. Preserve them in the review record."

**1. Authorized merge**

PR: https://github.com/lmstech23/Squares/pull/10

Approved head: `6df2d156e9ebab92ca218f38e0146422a0f157e4`

Approved base: `40b3c3529ebb0d6d909f2952f4f1755696448279`

Target branch: `integration/daali-event`

Confirm both SHAs and all five successful CI checks immediately before merging. Stop if either SHA has changed or any required check is no longer successful.

Use a standard merge commit. No squash, rebase, force push or force-with-lease.

**2. Accepted verification evidence**

- 77 A2 integration tests passed.
- 5 rollback integration tests passed.
- 131 database tests passed across nine suites.
- 693 unit tests: 691 passed, zero failed, two established skips.
- All 39 CI gate proof checks passed.
- TypeScript, Event isolation and reserved-address guards passed.
- All five Linux CI checks successful.

**3. Migration integrity**

Migration SHA256: `adf925bb655f389b9e82ae228fc3a056ed74db3fe5176e96aa9580c4a9705941`

Undo SHA256: `808cff255d981c4a7810e46587ae7c1ab0a7e65c6a792bd79ce6d773aee0e1bc`

Both must remain unchanged.

**4. Post-merge verification**

Report:

- New integration branch head and merge parents.
- Confirmation that all four approved commits are present.
- Merged tree equality against the approved PR head.
- Migration and undo checksums.
- Post-merge CI results.
- Confirmation that main remains untouched.
- Confirmation that no database changes occurred.

Record the merge approval and outcome beginning at §12.46. Do not initiate another standalone documentation push; include the documentation synchronization in the next authorized work.

**5. Standing restrictions**

- No dev or production database access.
- No migration application.
- No remote secret configuration.
- No deployment.
- No changes to main.
- No branch or worktree cleanup.
- No unrelated engineering remediation.
- Do not begin Slice B or C.

The A2 dev migration and configuration of `ANON_DRAFT_IP_HASH_SECRET` and `ANON_DRAFT_TOKEN_SECRET` require separate approval.

Report and stop.

**Status.** PR #10 is approved for merge into `integration/daali-event` by a standard merge commit, guarded by head `6df2d15` and base `40b3c35`. The merge outcome is not yet reported and will be recorded in the next section. The repository copy of this addendum ends at 12.45; by this ruling it is not to be synced by a standalone documentation push, and the sync through this section and the outcome section is owed in the next authorized work. Applying A2 to dev and setting the two secrets there remain separate approvals. Slices B and C are not begun.

### 12.47 Slice A2: PR #10 merged into the integration branch; documentation sync owed [Dec 1]

**The outcome.** Recorded under ruling 4 of 12.46. Claude Code merged PR #10 and reported:

| | |
|---|---|
| `integration/daali-event` | `452232ba0fbcaeccfd011103dd0d4fecd4742ca7` |
| Parent 1 (base) | `40b3c3529ebb0d6d909f2952f4f1755696448279`, as approved |
| Parent 2 (head) | `6df2d156e9ebab92ca218f38e0146422a0f157e4`, as approved |
| PR #10 | closed, recorded merged at 2026-12-01T21:06:28Z, `merge_commit_sha` equal to the merge commit |
| Merged tree against the approved head | `git diff 6df2d15 452232b` empty |
| The four approved commits | all present: `307e4ad`, `f6919e8`, `b6a6e25`, `6df2d15` |
| Migration | `adf925bb655f389b9e82ae228fc3a056ed74db3fe5176e96aa9580c4a9705941`, unchanged |
| Undo | `808cff255d981c4a7810e46587ae7c1ab0a7e65c6a792bd79ce6d773aee0e1bc`, unchanged |
| `origin/main` | `c0df772c2f2ad81479aa6547d0859a1c0c8fc8da`, untouched |
| Database changes | none reported: 35 migration directories in the tree, nothing applied anywhere, the local disposable container removed before the merge and not restarted, no dev or production connection opened |

Both SHAs were confirmed against the remote at 2026-12-01T21:06:26Z, with all five checks on `6df2d15` completed and successful and the PR reported mergeable and clean. Post-merge CI on `452232b`: three checks success (the two CI jobs and Vercel Preview Comments), every step green, 3 annotations and 0 failures.

**Method.** A standard merge commit (`--no-ff`), built locally on the approved base and pushed to `integration/daali-event` with a plain `git push` over the existing credential helper, the way PR #9 was merged. No squash, rebase, force or force-with-lease. `gh` is not installed and Claude Code reports it retrieved no credential. Claude Code offered to stop at "ready to merge" in future if Daaliyah prefers to merge from the PR page; not ruled on.

**Design session review.** Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\m1a-slice-a2-merge\`. It read the records and ran nothing. It cannot open the repository `lmstech23/Squares`, so the merge, the state of PR #10, the branch heads and the CI results are Claude Code's saved records, not something read on GitHub. Confirmed: all 6 files match `SHA256SUMS.txt`; the merge record shows `452232b` with the two approved parents; the pre-merge record shows both SHAs matching and five checks successful two seconds before the recorded merge time; the tree-equality file is empty (`e3b0c442…`); the outcome record lists the migration and undo at the two approved hashes and the repository addendum at `8e9cf7c735952c11d0b0af7b729424b5d13960e1c6b514360030a31c5101fd50`; the post-merge CI record shows every step success on `452232b`, including both A2 suites and the completeness gate; the four earlier packages hold 22, 29, 22 and 18 files and all their checksums still pass. Not verified: whether the push to the integration branch caused any Vercel preview build. The record shows a "Vercel Preview Comments" check and nothing about a build.

**The two evidence gaps of 12.46, preserved.** Claude Code recorded both in the merge package without closing them, and added:

1. Schema equality. By Claude Code's account, `scripts/test-db.mjs` runs `prisma migrate diff` after the replay, exits non-zero with a drift message when the database and `schema.prisma` differ, and reaches its final `Ready.` line only when they match. The v4 log ends in `Ready.`, so the check passed by omission of a failure, not by a printed result. The design session has not read that script. Printing the conclusion would be a change to `scripts/test-db.mjs` and is not authorized.
2. Test-by-test A2 log. The list for the first 75 tests is in `m1a-slice-a2-v3\integration-75.txt`, and the two added tests are test-by-test in the v4 before and after files. The full list exists across the two packages, not in one.

**Owed**

| Owed by | Obligation |
|---|---|
| Next authorized work | Sync the repository copy of this addendum from the Downloads file through the latest approved section, byte-identical. It currently ends at 12.45 (`8e9cf7c7…`). No standalone documentation push (12.46, ruling 4) |

**Status.** `integration/daali-event` is at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7` with Slice A2 merged. Nothing is applied to dev or production, no secrets are configured and nothing is deployed. Applying the A2 migration to dev and setting `ANON_DRAFT_IP_HASH_SECRET` and `ANON_DRAFT_TOKEN_SECRET` there require separate approval. Slices B and C are not begun.

### 12.48 A2 dev migration and dev secrets to proceed; B/C design review begun; merge method confirmed [DECIDED, Dec 1]

**Context.** After the merge (12.47) the design session listed three things as awaiting Daaliyah: applying A2 to dev with its two secrets, starting the B/C slice, and the merge method for future PRs.

**Daaliyah's ruling.** "We are not reopening previously approved decisions.

1. The A2 dev migration and two required dev secrets have already been authorized. Claude Code should proceed under the existing approval.
2. Begin the B/C design review using our existing approved mockup and design addendum. Do not redesign previously approved screens or reopen settled product decisions. Identify only what remains to be designed or approved.
3. Future merges may continue using the approved SHA-guarded standard merge commit and plain push method, subject to individual merge authorization.

The B/C design review and A2 dev migration can proceed independently.

Our priority is delivering the working Flyer-to-Event experience. I want to move into customer-facing development without unnecessary approval cycles or repeated design work."

**Design session note on item 1.** The sections before this one record no approval of the A2 dev migration or of the dev secrets. 12.46 (ruling 5) and 12.47 both state that they require separate approval. This section is therefore the authorization of record: Daaliyah directs Claude Code to proceed with the A2 dev migration and the two dev secrets. The ruling names no deployment plan, commit or execution requirements. The precedent for a dev migration is 12.32 and 12.33 (Slice A1).

**Dev state read by the design session on the evening of Dec 1, before sending this ruling (read-only, dev project `iujjlgfrwavfhqatpqdy` only):** 35 rows in `_prisma_migrations`, 0 failed or rolled back; the latest is `20261129120000_daali_m1a_slice_a1_vanity_paths`; A2 is not recorded; `daali_event_drafts` does not exist; `daali_events` has 0 rows. Production was not contacted.

**What this section authorizes**

| | |
|---|---|
| A2 on dev | Apply migration `20261130220000_daali_m1a_slice_a2_drafts` (SHA256 `adf925bb655f389b9e82ae228fc3a056ed74db3fe5176e96aa9580c4a9705941`) to the dev database, and configure `ANON_DRAFT_IP_HASH_SECRET` and `ANON_DRAFT_TOKEN_SECRET` for dev |
| B/C | A design review only: what remains to be designed or approved, against the approved mockup and this addendum. No redesign of approved screens, no reopening of settled decisions. B/C implementation is not authorized by this section |
| Merges | Future merges may use the SHA-guarded standard merge commit and plain push, each subject to its own merge authorization |

**Unchanged.** No production access. `main` stays at `c0df772`. No deployment. The standing restrictions on credentials, `_prisma_migrations`, `migrate resolve`, the merch migration history, `runCommand` and force pushes stand. The documentation sync owed in 12.47 is still owed.

**Status.** `integration/daali-event` is at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`. A2 is authorized for dev and not yet applied. The B/C design review is under way in the design session.

### 12.49 B/C design decisions approved; consolidated wording sheet requested; A2 dev secrets local only [DECIDED, Dec 1]

**The review.** Under 12.48 the design session reviewed the landing page, editor and guest page against this addendum and searched the current mockup source (`daali-flyer-mockup-source-CURRENT-nov29.html`) for each item. It did not view the screens rendered, and it could not open the repository, so it reviewed by screen and not by the final plan's slice boundaries. It reported:

- **Four decisions for Daaliyah, each with a recommendation.** (1) How a host gets back to an unfinished draft: show one "Continue your draft" link on the landing page when a draft exists. (2) Where "Sign in" on the landing page lands in M1a: back on the landing page, signed in, with that link. (3) Where "Sign in to keep your draft and access it later." appears: one quiet line in the editor, shown only to hosts who are not signed in. (4) Whether "Share link" on the Publish step works before publishing (open in 3.8): only once the event is live.
- **Wording never written:** the draft creation limit message (deferred to the editor slice in 12.42); a failed save and an expired or deleted draft in the editor; the guest confirmation email and the screens behind "Change or cancel RSVP" (4.1).
- **Three provisional choices never confirmed:** the two publish headlines (3.8); the sub-line "Add the event name, date and start time." (3.8); "Free RSVPs" counting confirmed registrations (12.6).
- **Belongs to Slice D, not B/C:** the message for a wrong file type or a file over 10 MB.

**Daaliyah's ruling.** "B/C design decisions — APPROVED

All four recommendations and the three provisional design choices are approved, with the following clarifications."

**1. Resume an unfinished draft**

Display "Continue your draft" on the landing page when an accessible unfinished draft exists.

Keep the option to start a new event available. Do not automatically discard an existing anonymous draft simply because the organizer returns to the landing page.

Preserve the approved replacement behavior when the organizer explicitly starts a new event.

Do not introduce the full Your events dashboard into M1a.

**2. Landing page sign-in**

Return the organizer to the landing page after successful sign-in, preserving access to their unfinished draft.

Existing draft ownership and recovery rules remain unchanged.

**3. Editor sign-in prompt**

Use the exact approved wording:

"Sign in to keep your draft and access it later."

Display it as a subtle, non-blocking prompt for unsigned organizers only. Do not introduce a mandatory sign-in step before event creation.

**4. Share link**

Sharing becomes available only after successful publication.

Before publication, do not allow an unpublished event address to be shared as a live guest page.

**5. Provisional design choices**

Approved:

- "Almost there!" while publish requirements remain incomplete.
- "Your event is ready" when publish requirements are satisfied.
- "Add the event name, date and start time."
- Free RSVPs counts confirmed registrations, excluding cancellations.

**6. Outstanding wording**

Prepare one consolidated review sheet covering:

- Draft creation limit reached.
- Save failure.
- Expired or deleted draft.
- Guest RSVP confirmation email.
- Change or cancel RSVP screens and messages.

Include only the affected screens or components from the existing approved mockup. Do not redesign the complete organizer experience.

Wrong file type and file-size messages remain with Slice D.

**7. A2 dev configuration**

Proceed under the existing §12.48 authorization.

Configure the two required secrets in the approved local development runtime only at this stage. Vercel preview configuration will be authorized when preparing hosted testing.

No production configuration or application deployment.

**8. Future merges**

The previously approved SHA-guarded standard merge commit and plain push method remains acceptable, subject to individual merge authorization.

Preserve all other approved product decisions.

Return the consolidated wording and targeted mockup updates for one approval. Confirm the implementation sequence against the repository's actual M1a slice boundaries before authorizing code.

Our objective is to close the remaining B/C design decisions and move into customer-facing implementation, not restart the design process.

**What this changes in earlier sections**

| Earlier | Now |
|---|---|
| 3.8 [OPEN] "Share link" appears before the event is published | Decided: sharing is available only after successful publication |
| 3.8 [CLAUDE'S CHOICE] the two publish headlines and the "Add event details" sub-line | Decided as written |
| 12.6 [CLAUDE'S CHOICE] the reading of "Free RSVPs" | Decided: confirmed registrations, excluding cancellations |
| 12.42 "Editor design: whether the landing page offers a way to resume an unfinished anonymous draft" | Decided: "Continue your draft" on the landing page when an accessible unfinished draft exists |
| Section 10: "Sign-in from the landing page" not designed | Decided: sign-in returns the organizer to the landing page with access to their unfinished draft |
| 12.11: the wording "Sign in to keep your draft and access it later." with no placement | Decided: a subtle, non-blocking prompt in the editor for unsigned organizers only |
| 12.48: where the two dev secrets are configured | The local development runtime only. Vercel preview configuration needs its own authorization |

**Owed**

| Owed by | Obligation |
|---|---|
| Design session | One consolidated review sheet with the wording in ruling 6 and the targeted mockup updates for rulings 1 to 4, for a single approval |
| Claude Code | Confirm the implementation sequence for these items against the repository's actual M1a slice boundaries, before any code is authorized |

**Status.** The B/C design decisions are approved. The wording in ruling 6 is not yet approved. B/C implementation is not authorized. A2 remains authorized for dev under 12.48, with the secrets in the local development runtime only.

### 12.50 Review sheet: Boards 6 and 7 approved; free RSVP changes in place, with a cutoff at the event start [DECIDED, Dec 1]

**The review sheet.** Under 12.49 (ruling 6) the design session prepared one sheet of seven boards, covering only the affected pieces of the approved mockup: https://claude.ai/artifact/HYVYp63yAnn9cWsrC3Tqpv ("Daali B/C review sheet — Dec 1"). The design session wrote the boards and did not view them rendered; Daaliyah's view of them is the visual check. On the sheet, the dashed blue outlines, the NEW and CHANGED tags, the small grey review notes, and the sample guest, date and venue are review aids and are not built.

| Board | Shows | Wording |
|---|---|---|
| 1 | Landing page with the draft link | "Continue your draft", with the draft's name under it; "Untitled event" when it has none |
| 2 | Draft creation limit reached, in place of the upload button | "You can't start another event right now." · "Too many new events have been started from this network today. Sign in to start another, or try again tomorrow." · button "Sign in" |
| 3 | Editor: the sign-in prompt, and a save that fails | "Sign in to keep your draft and access it later.", with "Sign in" as the link · "Your changes weren't saved." · "Check your connection and try again." |
| 4 | Expired or deleted draft | "This draft is no longer available." · "Drafts are kept for 7 days unless you sign in." · buttons "Start a new event" and "Sign in" |
| 5 | Publish step | "Share link" removed from the page address label before publishing. "Copy link" on "Your event is live!" unchanged |
| 6 | RSVP confirmation email | From "Daali" · subject "You're on the list for [event name]" · "You're on the list!" · "See you there, [first name]." · event name, date and time, place, "RSVP × 2 · Free" · "View event page" · "Add to calendar" · "Change or cancel RSVP" · "You can change or cancel until [cutoff]." · "You're getting this email because you RSVP'd to [event name] on Daali." |
| 7 | Change or cancel a free RSVP | See below |

Board 7, as first sent, followed ruling E-5: "To change your RSVP, cancel it and RSVP again." Daaliyah, on seeing it: "i like everything, but RSVP should be canceled or modifed if it is a free event. Also there should be a cutoff date/time for modifications." The design session revised Board 7 and the email, and asked who sets the cutoff, recommending the event's start time.

Board 7 as revised and approved:

| Screen | Wording |
|---|---|
| A · Your RSVP | "Your RSVP" · the event and "RSVP × 2 · Free" with "Confirmed" · "How many?" with minus and plus · "You can change or cancel until [cutoff]." · "Save changes" · "Cancel RSVP" · "Back to event" |
| B · Updated | "Your RSVP is updated." · the event with the new quantity · "You can change or cancel until [cutoff]." · "Back to event" |
| Not enough spots | "Only 1 spot left." (the number is what remains). Nothing is saved |
| C · Confirm | "Cancel your RSVP?" · "Your 2 spots will be released and may be taken by someone else." · "Cancel RSVP" · "Keep my RSVP" |
| D · Cancelled | "Your RSVP is cancelled." · the event with "Cancelled" · "RSVP again" · "Back to event". The same screen shows if the link is opened again |
| E · After the cutoff | "Changes are closed." · the event with "Confirmed" · "Changes and cancellations for this event closed [cutoff]." · "Back to event". No number control and no "Cancel RSVP" |

**Daaliyah's ruling.** "Board 6 and Board 7 — Approved for M1a

Record the following decisions in §12.50."

**1. RSVP change and cancellation cutoff**

The cutoff is fixed at the event's scheduled start time, using the event's configured time zone.

No additional organizer setting or database field is required.

After the event starts, guests may view their RSVP but cannot modify or cancel it.

If the organizer changes the event's start time, the cutoff follows the updated start time.

**2. Free RSVP modifications**

Guests may increase or decrease their RSVP quantity without cancelling and registering again.

This supersedes the previously approved cancel-and-register-again rule in §4.1, ruling E-5.

- Increasing the quantity is subject to available capacity.
- Decreasing the quantity immediately releases the unused spots.
- Cancelling releases all reserved spots.
- Failed changes preserve the original RSVP.
- The existing one-live-RSVP-per-guest rule remains intact.

Claude Code must confirm the existing engine's capabilities and identify whether a new command is necessary. Capacity enforcement must remain atomic.

**3. Guest experience**

Approve the described Board 7 screens:

- Your RSVP.
- RSVP quantity adjustment.
- Successful update confirmation.
- Insufficient-capacity message.
- Cancellation confirmation.
- Cancelled RSVP.
- Changes are closed.

Approve the cutoff information in the Board 6 confirmation email.

Display the cutoff using the event's local date, time and time zone.

**4. Paid events**

These decisions apply exclusively to free RSVPs.

Paid-order modifications, cancellations and refunds remain deferred until the paid Events milestone. Do not establish paid-event cancellation policies in M1a.

Preserve all other approved designs and product requirements.

**What this changes in earlier sections**

| Earlier | Now |
|---|---|
| 4.1 and 12.2 (E-5): in M1a, changing an RSVP means cancelling and RSVPing again | A guest changes the quantity of a free RSVP in place. One live RSVP per guest still holds |
| 4.1: "Not designed: the confirmation email itself, and the screens behind 'Change or cancel RSVP'" | Designed and approved: Board 6 and Board 7 |
| Section 10: the confirmation message a guest receives after an RSVP, and how they change or cancel | Decided here |
| No cutoff for guest changes | Changes and cancellations close at the event's scheduled start, in the event's time zone, and follow a changed start time |

**Still provisional or open**

- **Boards 1 to 5.** Daaliyah's words on the sheet were "i like everything". Her formal approval names Boards 6 and 7. The design session has asked her to confirm Boards 1 to 5.
- **[CLAUDE'S CHOICE], stated to her, not ruled on:** "Continue your draft" opens the most recently saved draft only; no warning when a new flyer replaces an unfinished anonymous draft (12.41, ruling 4); one page for a draft that expired, was deleted or belongs to someone else; "Share link" is hidden, not greyed out, before publishing; the email comes from "Daali"; no email is sent when a guest changes or cancels.

**Owed**

| Owed by | Obligation |
|---|---|
| Claude Code | Confirm what the engine can already do for a quantity change on a live registration, and whether a new command is needed. Capacity enforcement stays atomic. A failed change leaves the original RSVP untouched |
| Claude Code | Confirm the implementation sequence against the repository's M1a slice boundaries (12.49), now including the RSVP change, the cutoff and the email |

**Status.** Boards 6 and 7 are approved for M1a. No implementation is authorized by this section. Paid-order changes, cancellations and refunds are deferred to the paid Events milestone.

### 12.51 RSVP engine review accepted; implementation sequence B, C, D, E1, E2; Slice B plan to be prepared [DECIDED, Dec 1]

**Claude Code's report.** Asked under 12.49 and 12.50, report only, no code. Its statements about the repository, with file and line references, are its own; no evidence package came with the report.

*Quantity change.* `registerForEvent` already changes a live registration's party size in place: it takes the event lock (`lockEventForSeating`, `SELECT … FOR UPDATE`), computes the difference, refuses when the event would exceed capacity, and returns before any write when it refuses. Seats are derived from the sum of confirmed party sizes, so a decrease or a cancellation releases them at once. One live registration per guest is held by a partial unique index. A change writes a `PARTY_SIZE_CHANGED` audit row and sends no email. `MAX_PARTY` is 20. Missing: (a) a guest-authenticated way in, because the only entry is the public `POST /api/events/[id]/registrations`, which identifies the guest by email with no proof; (b) a read that returns a guest's live RSVP from a token; (c) the cutoff. It proposed a thin `changeRegistrationPartySize({ registrationId, partySize })`, authorized like `cancelRegistration` (the guest's own registration by token, or the organizer), reusing lock, difference, check, update and log. It cautioned that open engineering item 1 (`runCommand` commits a returned failure) means any addition must keep validation before the first write, or throw.

*Cutoff.* The cutoff is the instant `event.startsAt`, stored in UTC; the time zone is for display only. Proposed: enforce it inside the transaction after the event lock, in the change command and in `cancelRegistration`; add `startsAt` to what `lockEventForSeating` returns; one shared helper `changesClosed(startsAt, now)`; a dedicated `CHANGES_CLOSED` error code mapped to 409; kept separate from the status rule `acceptsRegistrations`. It raised two points without deciding them: whether an organizer may still remove a guest after the start, and whether a new RSVP may be made after the start, since nothing closes an event at its start today.

*Slices.* The final M1a plan approved in 12.11 is not saved in the repository, this addendum or the backups; it exists only in the Nov 29 chat. The repository carries the build handoff's table: A schema; B the draft-saving command and the editor; C one guest-page renderer, desktop and phone preview, the Publish step; D flyer upload and reading with a fixture mode; E publish to a working link, free RSVP, page style on the published page. A1 and A2 were inserted after A and are delivered, and A2 already built the draft-saving command. There is no Slice F in the repository. Review sheet Boards 1 to 4 land in B; Board 5 in C, finishing in E; Boards 6 and 7 and the private link in E. The confirmation email already carries a link of the form `/e/<slug>/rsvp/<token>` and no page serves it. The order B, C, D, E holds; D could move behind E; it suggested splitting E.

**Design session review.** Claude (design session) cannot open the repository `lmstech23/Squares` and verified none of the file or line references. It recommended accepting the report and raised three gaps:

1. By the report's own account, the public registration route is change-or-create and identifies a guest by email alone, so someone who knows a guest's email could change that guest's party size from the guest page, bypassing the private link and the cutoff.
2. The approved M1a plan is not saved anywhere durable. The design session searched its past chats and found Daaliyah's approval of the plan but not the plan's text.
3. The basic guest list with CSV export (12.4) has no slice in the handoff table.

**Daaliyah's ruling.** "M1a — RSVP engine review and implementation sequence rulings

The reported existing engine capabilities are accepted, subject to implementation verification."

**1. Guest RSVP management**

Approve the proposed guest-authenticated quantity-change command and token-authorized RSVP read.

Reuse existing capacity enforcement, event locking, registration identity and audit behavior.

Do not duplicate or redesign the capacity engine.

Preserve the one-live-RSVP-per-guest rule.

**2. Authorization**

The private RSVP token is the credential for guest-initiated modifications and cancellations.

Review the existing public registration endpoint to ensure that knowing another guest's email address does not authorize modification of their existing registration.

The new secure command must not leave an alternative unauthorized modification path through the public endpoint.

Preserve legitimate first-time registration and safe duplicate-submission behavior.

Include authorization regression tests.

**3. Event start-time cutoff**

Approve the event's scheduled start instant as the cutoff for:

- New public RSVPs.
- Guest-initiated quantity changes.
- Guest-initiated cancellations.

At or after the start time, these guest operations are closed.

Organizers retain authorized guest-list management capabilities after the event starts.

Enforce the cutoff server-side, inside the applicable transaction and after acquiring the required event lock.

Approve the proposed shared cutoff helper, additive locked-event field and dedicated `CHANGES_CLOSED` error code.

Keep event status eligibility and time-based eligibility separate.

No new cutoff database field or organizer setting.

**4. Guest experience**

- Retain the existing maximum party size of 20.
- Reflect available capacity accurately.
- Failed increases preserve the original RSVP.
- Decreasing quantity or cancelling releases capacity immediately.
- Retain the approved cutoff wording in the confirmation email.
- No additional email for quantity changes or cancellations in M1a.
- Display successful changes and cancellations through the approved on-screen confirmations.

**5. Implementation sequence**

Approve:

- B: Landing page and editor, using the completed A2 draft foundation.
- C: Shared guest-page renderer, desktop and mobile preview, Publish step.
- D: Flyer upload, reading and draft population.
- E1: Publication, personalized address resolution, live link and associated acceptance requirements.
- E2: Free RSVP, confirmation email, private RSVP management, quantity changes, cancellation and cutoff.

Only Flyer-to-Event is an M1a entry path. Manual correction within the flyer editor is supported, but do not implement the separate Build it yourself or Describe your event entry paths.

Keep D in its preferred sequence unless a genuine unresolved dependency requires a separate ruling.

E1 and E2 may be separate PRs, but public launch requires the complete working guest experience. Do not expose live RSVPs with an unusable management link.

**6. Durable implementation plan**

Record the updated slice sequence in the repository during the next authorized documentation synchronization.

Do not invent a historical Slice F scope that cannot be recovered from the existing records.

Preserve all previously approved requirements and deferred obligations.

**7. Next action**

Record these rulings in the authoritative addendum.

Prepare the focused Slice B implementation plan using the existing approved mockup and design requirements.

Do not redesign approved screens or reopen settled decisions.

The A2 dev migration remains independently authorized under §12.48.

No implementation of the RSVP changes, no new migration, no deployment and no unrelated engineering remediation are authorized by this ruling.

**What this changes in earlier sections**

| Earlier | Now |
|---|---|
| Slice E as one slice | E1 (publication, address resolution, live link, acceptance requirements) and E2 (free RSVP, email, private RSVP management, changes, cancellation, cutoff). The Slice E obligations of 12.29 and 12.30 are preserved |
| Section 0: slice order A, A1, A2, B, C, D, E | A, A1, A2 delivered; then B, C, D, E1, E2 |
| 12.50: the cutoff applies to guest changes and cancellations | It also closes new public RSVPs. Organizers keep guest-list management after the start |
| 12.50 [CLAUDE'S CHOICE]: no email when a guest changes or cancels | Decided: none in M1a |
| 12.11: "the final M1a plan (slices A, A1, A2, B, C, D, E, F)" | No Slice F scope is recoverable, and none is to be invented |

**Still open after this ruling**

- **The guest list with CSV export (12.4)** is in M1a and is not named in the approved sequence. Its slice needs a ruling or a place in a slice plan.
- **What the guest page shows once new RSVPs are closed.** The cutoff for new RSVPs is approved; the wording on the guest page is not written. The design session suggested "RSVPs are closed."
- **Review sheet Boards 1 to 5** still await Daaliyah's confirmation (12.50). Slice B builds Boards 1 to 4.
- **What a guest sees when they RSVP with an email that already has a live RSVP**, once the public endpoint no longer changes it (ruling 2). Not designed.

**Owed**

| Owed by | Obligation |
|---|---|
| Claude Code | The focused Slice B implementation plan, from the approved mockup, this addendum and the review sheet. Plan only |
| Claude Code, E2 | Review the public registration endpoint so an email alone cannot modify an existing registration; first-time registration and safe duplicate submission preserved; authorization regression tests |
| Next authorized documentation sync | Record the slice sequence B, C, D, E1, E2 in the repository, and sync this addendum (owed since 12.47) |

**Status.** `integration/daali-event` is at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`. No slice is authorized for implementation. Claude Code is to prepare the Slice B plan. The A2 dev migration remains authorized under 12.48.

### 12.52 Slice B: plan accepted; local implementation approved [DECIDED, Dec 1]

**The plan.** Under 12.51 (ruling 7) Claude Code prepared `slice-b-implementation-plan.md`, saved in `C:\Users\dtate\daali-backups\m1a-slice-b-plan\` (SHA256 `c77f885c39ff56da8cd1d77975546d606845b5fafdcd650328d72057c71abc70`, 35,634 bytes), read against `integration/daali-event` at `452232b`. Plan only; nothing was built. In summary:

- **Routes.** `/events` (the landing page, with Boards 1 and 2) and `/events/drafts/[draftId]` (the editor, with Board 3, and Board 4 at the same URL with a 404). `events` must join the reserved address list in the same commit. `/sign-in?next=/events` needs two additive changes to the shared sign-in code, as A2 made for the editor.
- **The event-side parity gap.** A draft converts to an event at the first complete save by a signed-in organizer. The event side cannot then save `additionalInfo`, `titleFont`, `pageTheme`, `pageCustomColor`, `timezoneSource` or sections, and `eventCore` refuses fields absent from its mutability map. Proposed, all additive and with no migration: five mutability entries, five patch fields validated before the write, a `replaceEventSections` command (whole-list replace, safe only while sections are information-only), `PATCH /api/events/[id]` extended, `PUT /api/events/[id]/sections` added.
- **A2 obligations.** A request key from `crypto.randomUUID()` held in memory for the attempt only and reused on retry; a `DRAFT_CONVERTED` save retargeted to the event with the same patch replayed; a create treated as unproven until a read of the draft succeeds, with one re-attempt and then Board 4.
- **Starting a draft before Slice D.** A create with an empty body; the file picker and reading screens are D's.
- **Saving.** Explicit, on "Save and continue"; no autosave.
- **Tests.** No UI test tooling exists in the repository, so every decision sits in a pure module with unit tests, plus one new database suite registered in the CI gate. Rendered markup, click paths and layout are not covered automatically.
- **Inventory.** About 31 files, 19 new and 12 changed.
- **Twelve conflicts, reported and not resolved:** (1) the mockup's landing "Sign in" opens Your events; (2) "How do you want to start?" has one card in M1a; (3) the button reads "Upload your flyer" while B takes no file; (4) which first-step wording a flyer draft with no flyer shows; (5) "This is a free event" has no paid branch; (6) the Publish step and the phone Preview belong to C; (7) time zone: no city control on the first step, and the option list is undefined; (8) the flyer path shows date and time read-only in the mockup (D's); (9) Board 4's words differ from the API's message; (10) an anonymous organizer cannot delete a draft, so a new start relies on replacement; (11) the guest list with CSV export has no slice; (12) the limit message can only be learned from the refused attempt.

**Design session review.** Claude (design session) read the saved plan, confirmed its checksum, and spot-checked it against the A2 patch in `m1a-slice-a2-v4` and the current mockup source: the `/events/drafts/` sign-in allowlist entry, the 429 `RATE_LIMITED` mapping, the 401 on an anonymous delete, the mockup's "Sign in" handler, the "Upload your flyer" button, the four US time zones and the absence of a city field all matched. It cannot open the repository `lmstech23/Squares`, so the plan's statements about `eventCore.ts`, `updateEvent.ts` and `vanity.ts` are not verified. It noted that review sheet Boards 1 and 2 drew an upload card with an "Upload a flyer" button, while the approved landing page's main button is "Upload your flyer"; the approved wording stands and is placed on the real page.

One gap found. After a draft converts, the draft row is frozen and saves go to the event. The plan handled this within one open editor session only. `findAuthorizedDraft` still returns a converted draft to its owner, so reloading the editor would show the frozen draft and not the event's current data; and the landing page's lookup for a signed-in organizer selects only unconverted drafts, so a complete but unpublished event would offer nothing to continue. M1a has no Your events page, so there would be no way back.

**Daaliyah's ruling.** "**APPROVED — Slice B local implementation**

Record these rulings in §12.52 of the authoritative addendum.

The Slice B implementation plan is accepted subject to the following requirements. No additional planning round is required."

**1. Approved design**

Approve Boards 1–5 as described, subject to the clarifications below.

Slice B implements Boards 1–4. Board 5 remains assigned to Slice C.

Use the existing approved mockup as the design source. Preserve its layout, typography, colors, spacing, wording and mobile behavior.

Do not redesign previously approved screens.

**2. Draft and converted-event recovery**

Close the identified recovery gap within Slice B.

- Before conversion, the draft is authoritative.
- After conversion, the event and associated section records are authoritative.
- Reloading the editor must display the latest event data, not the frozen draft snapshot.
- Continue your draft must support accessible unconverted drafts and owned, converted-but-unpublished events.
- Define deterministic selection when a signed-in organizer has multiple unfinished events.
- Never expose another organizer's draft or event.
- Preserve the existing draft URL and authorized recovery mechanism.
- Replay the original save payload when handling DRAFT_CONVERTED so entered information is not lost.

Do not introduce the full Your events dashboard.

**3. Event-side editing parity**

Approve the additive event-side changes needed to preserve editing after conversion:

- additionalInfo
- titleFont
- pageTheme
- pageCustomColor
- timezoneSource
- Information-only sections

Validate all accepted values before writing.

Preserve existing field mutability rules for published events.

Approve the proposed replaceEventSections command and authorized route exclusively for M1a information-only sections.

Document that whole-list replacement must be reassessed before paid section reservations are introduced.

No schema change or migration is authorized.

**4. Landing page**

Preserve the approved landing page design and single Flyer-to-Event entry path.

- Sign in returns to the landing page.
- Continue your draft appears when accessible unfinished work exists.
- Keep the approved heading and Upload a flyer card.
- The upload CTA may create an empty FLYER draft for internal Slice B testing.
- Actual file selection, upload and AI interpretation remain in D.

Do not introduce Describe your event or Build it yourself as separate entry paths.

**5. Protect existing anonymous drafts**

Do not silently discard an anonymous draft containing saved work.

Before intentionally replacing it, present a simple confirmation:

"Start a new event?"

"You have an unfinished event. Starting a new one will replace your current draft."

Actions:

- Continue my draft
- Start new event

Dismissing the confirmation preserves the existing draft.

Explicit confirmation uses A2's existing safe replacement mechanism.

Signed-in organizers may create another draft without discarding existing drafts or unpublished events.

**6. Admission controls**

Hide the selectable "This is a free event" checkbox in M1a because there is no supported paid-ticket branch.

Retain a clear informational indication:

"This is a free event"

"Guests can RSVP at no cost."

Preserve the approved RSVP quantity and capacity controls, and the approved information-only sections behavior.

Do not implement paid ticket functionality.

**7. Time zone**

- Use the organizer's device time zone as the fallback.
- Provide an editable, comprehensive time zone list.
- Preserve approved short labels and GMT fallback.
- Preserve the previously approved event-city-based time zone behavior when location resolution becomes available.
- Do not overwrite an explicitly selected organizer time zone without the approved confirmation behavior.

City lookup and flyer-derived location resolution remain deferred to their appropriate implementation slice.

Extracted event details, including dates and times, must remain correctable before publication.

**8. Remaining conflict rulings**

- Use the approved no-cover editor state when no flyer exists.
- Publish and phone Preview controls belong to Slice C.
- Board 4 uses approved customer-facing wording, without exposing internal API errors.
- Guest list and CSV export are assigned to E2.
- Display the draft creation limit message after a refused creation attempt. No additional probe endpoint.
- Add `events` to the reserved address list in the same implementation that introduces the route.

**9. A2 integration obligations**

Implement the approved strong request-key generation, retry and recovery behavior.

Do not persist or expose the recovery credential through URLs, analytics or logs.

Confirm draft accessibility before treating creation as successfully recovered.

A replay that cannot recover an accessible draft must follow the approved restart behavior.

**10. Testing and evidence**

Preserve the existing test harness.

No new UI testing dependencies are authorized for this slice.

Provide:

- Unit and database integration tests.
- Event-side field parity tests.
- Anonymous-to-signed-in conversion and continued editing tests.
- Reload and landing-page recovery tests.
- Draft replacement confirmation behavior tests at the decision-logic level.
- Ownership and authorization regression tests.
- Rollback and concurrency evidence.
- Full existing regression results.
- CI gate proof and new suite registration.
- Event isolation and reserved-address verification.
- TypeScript results.
- Complete changed-file inventory.
- Desktop and mobile screenshots of the implemented screens.

Explicitly identify rendered interactions that remain subject to manual visual acceptance testing.

**11. Documentation**

Authorize the owed documentation synchronization with the eventual Slice B PR.

Include the authoritative addendum through the latest approved section and the durable implementation sequence:

B → C → D → E1 → E2.

Keep documentation and implementation commits separate.

This does not authorize a standalone documentation push or a PR before local implementation review.

**12. Restrictions**

- Local implementation only.
- Disposable local database testing only.
- No migration or schema changes.
- No remote database access under this Slice B authorization.
- No commit, push or merge until reviewed.
- No deployment.
- No changes to main.
- No Slice C implementation.
- No flyer upload or AI interpretation.
- No payments or Stripe changes.
- No unrelated engineering remediation.

The independently authorized A2 dev migration remains governed by §12.48.

Return the local implementation evidence and rendered screenshots, then stop for review.

**What this changes in earlier sections**

| Earlier | Now |
|---|---|
| 12.50: Boards 1 to 5 awaiting confirmation | Approved. B builds Boards 1 to 4; Board 5 is C's |
| 12.50 [CLAUDE'S CHOICE]: no warning when a new flyer replaces an unfinished anonymous draft | Superseded. An anonymous draft containing saved work is replaced only after the confirmation in ruling 5 |
| 12.50 [CLAUDE'S CHOICE]: "Continue your draft" opens the most recently saved draft only | It also covers owned, converted-but-unpublished events, with a deterministic selection Claude Code is to define |
| 3.2: a "This is a free event" checkbox | In M1a the checkbox is hidden. The step shows "This is a free event" and "Guests can RSVP at no cost." as information |
| 12.51: the guest list with CSV export has no slice | Assigned to E2 |
| 12.47: documentation sync owed with the next authorized work | Authorized with the eventual Slice B PR, in its own commit, with the sequence B → C → D → E1 → E2 |

**Design session notes for the record**

- **Ruling 7, "the approved confirmation behavior".** 12.5 (C-1, C-2) says to preserve the host's manual time zone selection, with no suggestion message, confirmation step, mockup screen or publishing gate. No confirmation behavior for overwriting a manual selection has been approved. The design session reads ruling 7 with 12.5: a manually selected time zone is never overwritten automatically. Raised with Daaliyah.
- **Ruling 5** adds a confirmation that is in neither the mockup nor the review sheet. Its wording is Daaliyah's, as quoted.
- **Ruling 10** asks for desktop and mobile screenshots while authorizing no new UI testing dependency. How the screenshots are captured is for Claude Code to state.

**Status.** `integration/daali-event` is at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`. Slice B is authorized for local implementation only: no migration, no commit, no push, no deployment. The A2 dev migration remains authorized under 12.48.

### 12.53 Slice B: local implementation accepted subject to corrections; commit and PR approved [DECIDED, Dec 2]

**The implementation round.** Claude Code built Slice B locally under 12.52 and reported, with nothing committed, pushed or migrated and HEAD still at `452232b`:

- `/events` (the landing page, Boards 1 and 2, the replacement confirmation) and `/events/drafts/[draftId]` (the editor, Board 3, and Board 4 served with a 404), plus the event-side parity: five mutability entries, five patch fields validated before the write, the `replaceEventSections` command and its route. No schema change and no migration.
- The section replace takes the event row lock first; without it two simultaneous replaces could leave both lists.
- The selection rule for "Continue your draft": latest `touchedAt`, then latest `createdAt`, then the higher draft id. `touchedAt` comes from the event once it exists and from the draft before that. A published event is not offered.
- A defect found by rendering the screens: the time zone list was built during render on the server and again in the browser, the two lists differ, and React rebuilt the editor on every load. The list is now built after mount.
- `PATCH /api/events/[id]` now reads its body through A2's bounded reader, beyond the letter of the ruling.
- A manually selected time zone is never replaced automatically.
- An event cannot run past midnight: the approved first step has one Date with Starts and Ends, and the engine requires an end after its start. Not worked around.
- Screenshots: 16 captures, desktop 1280×900 and mobile 390×844, taken by driving the Microsoft Edge already installed with Windows over the DevTools Protocol; no dependency added. Signed-in variants were not captured, because a real session needs the dev Supabase project.

Reported results: 794 unit tests with 792 passed, 0 failed and 2 established skips; 158 database tests across ten suites, gate status 0; the new suite `M1a slice B editor` at 27 of 27, registered in `ci.yml` with a minimum of 27 and two guarantees required by name; gate proof 39; typecheck clean; isolation OK over 113 files; reserved addresses OK. 41 files, +4,672 / −12.

**Design session review.** Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\m1a-slice-b\`, including the full patch and the logs, and viewed 6 of the 16 screenshots. It ran nothing and cannot open the repository `lmstech23/Squares`. Confirmed: all 27 checksum entries verify; the six earlier packages are untouched; the patch holds the same 41 files as the inventory, with nothing under `prisma/`, host, merch, `package.json`, `vercel.json` or `runCommand`; the logs show 794, 158, 27 and 39 as reported; the recovery gap of 12.52 (ruling 2) is closed in `page.tsx` and `eventEditor.ts`, with owner scoping in the queries; the replacement confirmation uses Daaliyah's wording and is shown only to an anonymous organizer with saved work; the request key is held in memory, reused on retry and retired after a confirmed read; the Tickets step shows no checkbox.

Findings:

1. The editor sends every scalar field on every save, including the time zone. The engine freezes the time zone once someone has RSVPed. From the code read, a save on an event with RSVPs would likely be refused even for a colour change. The suite tests this with single-field patches, not the editor's payload. Inferred, not demonstrated.
2. The landing page lacks the flyer-to-page illustration the plan listed and the approved mockup has.
3. The title font preview tiles clip their text on desktop.
4. The time zone control reads "Eastern Time — America/New_York" and is cut off on a phone. 12.11 (R-5) approved short labels.
5. Wording in the build that is in neither the mockup nor any ruling: "Never mind"; "That didn't work. Check your connection and try again."; "Starting…"; "Saving…"; "Saved."; "Choose a time zone"; "Remove this step"; "The sections you added will be removed from your page."
6. After conversion a save is two requests, details then sections, so one can succeed while the message says nothing was saved.
7. The report gives the unit baseline as 685 and the increase as 109. The A2 package shows 693, so the increase is 101.

**Daaliyah's ruling.** "**APPROVED — Slice B corrections, followed by commit and PR**

Record these rulings in §12.53 of the authoritative addendum.

The local Slice B implementation and evidence are accepted, subject to the following corrections."

**1. Editor save behavior**

Correct the editor's save payload so unchanged fields do not cause unrelated edits to fail.

- An unchanged, locked time zone must not prevent an otherwise permitted event update.
- Preserve existing time zone mutability restrictions and published-event protections.
- Add a regression test using the editor's actual payload construction against an event with existing RSVPs.
- Prove that an allowed styling or content change succeeds while an actual prohibited time zone change is refused.

**2. Visual corrections**

- Restore the approved flyer-to-event-page illustration on the landing page.
- Correct clipping in the title font preview tiles on desktop and mobile.
- Display short, human-readable time zone labels with the approved GMT fallback.
- Keep technical IANA identifiers internal.
- Preserve the approved layout, typography, colors and spacing.

Do not redesign approved screens.

**3. Overnight events**

Approve events that extend past midnight.

When the entered end time is earlier than the start time, Daali automatically interprets the end time as the following calendar day in the event's configured time zone.

For example, an event starting at 10 PM and ending at 2 AM is automatically handled as an overnight event.

- Handle the date calculation behind the scenes.
- Account for daylight-saving transitions.
- Equal start and end times must not silently create a 24-hour event.
- Preserve the requirement that the final end instant follows the start instant.
- Ensure the guest page and downstream event data reflect the correct dates and times.

No additional labels, badges, messages, date controls or organizer confirmation are required.

Do not display "Ends next day."

Add regression coverage for same-day and overnight events.

No schema change is authorized.

**4. Partial save behavior**

Accept the existing two-request save architecture for M1a, subject to accurate feedback.

If event details save successfully but sections fail:

- Preserve the unsaved section edits.
- Allow the organizer to retry the failed portion.
- Do not unnecessarily repeat the successful operation.
- Do not report that nothing was saved.
- Display "Saved." only after all pending changes have been saved.

Approved partial-save failure wording:

"Your event details were saved, but your sections weren't. Please try again."

Add regression coverage for partial success and recovery.

No new combined-save architecture or migration.

**5. Customer-facing wording**

Approved:

- "We couldn't start your event. Please try again."
- "Starting…"
- "Saving…"
- "Saved."
- "Choose a time zone"
- "Remove this step"
- "The sections you added will be removed from your page."

Remove "Never mind" from the anonymous draft replacement confirmation.

Preserve the two approved actions:

- Continue my draft
- Start new event

Dismissing the confirmation preserves the existing draft.

Require confirmation before removing a sections step containing entered information.

**6. Additional implementation acceptance**

Explicitly accept:

- The bounded request-body reader on the event save route.
- The deterministic unfinished-event selection rule.
- The event row lock during whole-list section replacement.
- The time zone hydration correction.
- Preservation of manually selected time zones against automatic replacement.
- Deferral of signed-in visual acceptance testing until the appropriate environment is available.

Preserve the documented requirement to reassess whole-list section replacement before paid reservations.

**7. Standing Daali design principle**

Daali must maintain a clean, sophisticated and intuitive customer experience.

- Handle technical complexity behind the scenes.
- Use intelligent defaults wherever appropriate.
- Avoid unnecessary labels, badges, explanatory text, confirmations and controls.
- Request organizer input only when a meaningful decision is required.
- Provide clear feedback when an issue genuinely requires attention.

A technical implementation requirement does not automatically justify adding a visual element.

Do not expose internal application complexity to organizers or guests.

Apply this principle to future design and implementation decisions while preserving accessibility and essential user feedback.

**8. Verification**

Correct the reported unit baseline from 685 to 693. The original Slice B result of 794 represents 101 additional tests.

Provide:

- Regression evidence for each correction.
- Updated desktop and mobile screenshots.
- Overnight-event tests.
- Actual editor-payload regression tests.
- Partial-save and retry tests.
- Full unit and database regression results.
- All 39 CI gate proof checks.
- Updated suite minimums where required.
- TypeScript and isolation guard results.
- Complete changed-file inventory.

Preserve all earlier evidence packages.

No new UI testing dependencies.

**9. Commit and PR authorization**

Once the corrections and local verification pass:

- Synchronize the authoritative addendum through §12.53.
- Verify byte equality with the Downloads copy.
- Include the durable implementation sequence B → C → D → E1 → E2.
- Keep documentation and implementation commits separate.
- Confirm the remote integration base remains: `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`
- Push using a plain, non-forced push.
- Open a PR against `integration/daali-event`, or provide the PR creation link and prepared description if tooling prevents opening it.
- Report the head SHA, PR URL, Linux CI results and updated evidence.

Stop if any unexpected schema or migration change becomes necessary.

**10. Restrictions**

- No merge.
- No schema changes or migrations.
- No remote database access under this authorization.
- No deployment.
- No changes to main.
- No Slice C implementation.
- No flyer upload or AI interpretation.
- No payment implementation.
- No unrelated engineering remediation.

The separately authorized A2 dev migration remains governed by §12.48.

Complete the corrections, prepare the PR, provide updated rendered screenshots, and stop for merge review.

**What this changes in earlier sections**

| Earlier | Now |
|---|---|
| 3.1: one Date with Starts and Ends; the engine refuses an end that is not after its start | An end time earlier than the start time means the following calendar day in the event's time zone, with no added label or control. Equal times do not create a 24-hour event |
| Review sheet Board 3: one save-failure message | Also, when details save and sections do not: "Your event details were saved, but your sections weren't. Please try again." |
| The build's "That didn't work. Check your connection and try again." | "We couldn't start your event. Please try again." |
| The replacement confirmation of 12.52 (ruling 5), as built with a third option "Never mind" | Two actions only. Dismissing it preserves the draft |
| No standing design principle recorded | Ruling 7 applies to future design and implementation decisions |

**Design session note.** Ruling 5 removes the only visible dismiss control from the replacement confirmation while requiring that dismissing it preserve the draft. The design session reads this with ruling 7: dismissal is by tapping outside the card or pressing Escape, with no added control, and "Continue my draft" also preserves the draft.

**Status.** `integration/daali-event` is at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`. Slice B is approved for corrections, then commit, plain push and PR. Not approved for merge. The repository copy of this addendum ends at 12.45 and is to be synced through this section in the Slice B PR's documentation commit, byte-identical to the Downloads copy.

### 12.54 Slice B: corrections delivered; PR #11 opened; merge held for visual acceptance [DECIDED, Dec 2]

**The correction round.** Claude Code completed the 12.53 corrections, committed and pushed `feat/daali-m1a-slice-b` with a plain push: implementation commit `ad4c817e5bfc2f61ef10d755d7f5469d9daeb249` and documentation commit and branch head `c4d8e6bef4bbdad7a29ff768603ef57a3b9e986f`, on base `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`. `gh` is not installed and credential retrieval is off limits, so it supplied the PR creation link and a prepared description. It reported:

- **Payload.** `updateEvent` refuses a patch by the keys it carries, so restating an unchanged locked time zone was refused as a change. The event save now carries only what changed. An actual time zone change still arrives as a key and is still refused.
- **Visual.** The flyer-to-page illustration is restored, with the mockup's own flyer placeholder because the sample photograph is not in the repository. The title font tiles no longer clip. Time zone options read as labels such as "Eastern Time"; 418 zones collapse to 182 labels, with the identifier kept in the value.
- **Overnight.** An end earlier than the start is the next calendar day, resolved in the event's zone. Equal start and end times stay on one day and get the engine's existing field error, "End time must be after the start time."
- **Partial save.** Still two requests. Each half reports saved, failed or skipped; the approved sentence shows when details save and sections do not; section edits are kept; the retry sends one request; "Saved." waits for everything pending.
- **Wording.** One constant for "We couldn't start your event. Please try again." on both screens. "Never mind" removed; Escape and a tap outside dismiss the confirmation, and focus stays in the dialog. Removing a Sections step asks only when it holds entered information.

Reported results: 837 unit tests with 835 passed, 0 failed and 2 established skips; 169 database tests across ten suites; the `M1a slice B editor` suite at 38 (was 27), minimum raised to 38; 17 guarantees required by name, 5 of them new; gate proof 39; guards OK; typecheck clean. Linux CI run 46834891712 on the head: both jobs and every step success. The unit baseline is corrected to 693: the first package was +101 and this one is +144. The repository addendum is byte-identical to the Downloads copy at `228f23f72fd31c392ba18f61fe6de7b5dd38bef5aef2b6db7251dd87c425886c`, and the README carries the sequence B → C → D → E1 → E2.

**Design session review.** Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\m1a-slice-b-v2\`, including the full patch, the corrections-only diff and the logs, and viewed 5 of the 22 screenshots. It ran nothing and cannot open the repository `lmstech23/Squares`, so the push and the Linux CI results are Claude Code's saved capture. Confirmed: all 36 checksum entries verify; the seven earlier packages are untouched; the 936 lines the patch adds to the repository addendum are identical to the Downloads copy from 12.46 through 12.53; 45 files, +6,935 / −13, with nothing under `prisma/`, `package.json`, `vercel.json`, `runCommand`, host or merch; the logs show 837, 169, 38 and 39 as reported; the saved CI capture shows every step success on `c4d8e6b`, including "M1a slice B editor"; each of the five corrections is present in the code as described; the screenshots show the illustration, unclipped title font tiles, "Eastern Time", a 10 PM to 2 AM event with no added label, and the confirmation with two actions.

Noted, none blocking:

1. The illustration's flyer panel is a plain placeholder, not the Skyline photograph. The real cover arrives with Slice D.
2. After the four US zones, the time zone labels are ordered by their hidden identifiers, so the list reads as unsorted.
3. `typecheck.txt` in the package is empty. The CI capture shows the Typecheck step passing.
4. Not captured: the partial-save message and every signed-in screen, as accepted in 12.53 (ruling 6).
5. The CI capture covers the push. The pull-request run starts when the PR is opened.

The design session also noted that the A2 dev migration authorized in 12.48 has not been reported, and that the signed-in screens cannot be checked until it is done.

**Daaliyah's ruling.** "PR #11 has been manually opened.

https://github.com/lmstech23/Squares/pull/11

Confirm the approved head SHA and base SHA remain unchanged, and report the completed pull-request CI results.

Do not merge until final visual acceptance and separate merge authorization.

The A2 dev migration and local secret configuration remain independently authorized under §12.48."

**Status.** PR #11 is open against `integration/daali-event`, created by Daaliyah, with head `c4d8e6b` and base `452232b` as reported. Slice B is not approved for merge: it awaits Claude Code's confirmation of the two SHAs and the pull-request CI results, Daaliyah's final visual acceptance, and a separate merge authorization. The repository copy of this addendum ends at 12.53; this section joins it with the next authorized documentation sync. The A2 dev migration remains authorized under 12.48 and unreported.

### 12.55 Slice B: visual acceptance withheld; comparison against the approved mockup [DECIDED, Dec 2]

**Daaliyah's ruling.** "Slice B — Visual acceptance withheld

I reviewed the implemented screenshots and do not approve the current desktop experience.

The desktop pages look like mobile layouts displayed on a larger screen. I expected a professionally designed, responsive desktop website with a distinct mobile adaptation.

Before making any additional changes:

- Compare the implemented desktop and mobile pages against the original approved mockup.
- Identify where layout, proportions, content width, typography and responsive behavior differ.
- Confirm whether the original mockup contained a fully designed desktop experience or whether mobile layouts were used as the implementation reference.
- Provide side-by-side comparisons at desktop and mobile resolutions.

Do not independently redesign the pages or modify the implementation yet.

PR #11 remains unmerged pending visual acceptance.

The technical implementation is not being rejected. The current visual experience is.

Daali must look like a polished, modern event platform on both desktop and mobile."

**The comparison.** Claude (design session) read the approved mockup source (`daali-flyer-mockup-source-CURRENT-nov29.html`) and rendered it in a browser at 1280×900 and 390×844, then set it beside Claude Code's screenshots from `m1a-slice-b-v2`. It changed nothing in the mockup or the implementation. Limits of the render: the flyer photograph and the Inter Tight webfont did not load in the design session's environment, so the mockup side shows an empty flyer and the Inter typeface, and the black demo bar is mockup-only.

*Did the mockup contain a designed desktop experience?* Only for some screens. The mockup sets one page width per screen (`wrapMax`): 1240px for the editor; 980px for Describe your event, the dashboard, Your events and the guest list; 760px for the recap gallery; and 480px for everything else, including the landing page, the flyer reading and unreadable-flyer screens, the published screen, the guest page and the RSVP screens. Its only responsive rule is one breakpoint at 859px, which rearranges the editor, Describe and dashboard grids. So the landing page in the approved mockup is a single 480px column centered on a desktop screen: a phone layout, with no separate desktop design. 12.10 recorded the same thing for the guest page ("There is no separate desktop layout. The guest page is one centered column at every width.") and recorded the landing page as matched to a picture Daaliyah supplied. Section 11 records that the screens were made from pictures recreated in the mockup. An earlier desktop design exists in Daaliyah's Downloads ("Desktop flow · 20 Figma screens", 1440px wide, Nov 3), but it covers the earlier manual and Describe flows, not the flyer flow, and was not a reference for M1a.

*Landing page.* The build matches the mockup's layout: the same 480px column, order and sizes at both widths. The phone-on-desktop look comes from the approved mockup, not from the build. Differences: no webfont is loaded in the build, so headings fall back to a heavier system typeface than the mockup's Inter Tight; the flyer photograph is a placeholder; "See Demo →" and the three later-milestone options are absent, as ruled.

*Editor on desktop.* The build does not match the mockup here.

| | Approved mockup | Built |
|---|---|---|
| Columns | 250px steps and page style · form · 340px live guest page preview | 230px steps · form · 280px page style |
| Right column | "GUEST PAGE PREVIEW", a live phone-shaped preview | Page Style. The preview is Slice C's and is absent |
| Page Style | Left column under the steps, as two collapsed rows ("Title font · Clean", "Page colors · Daali blue") | Right column, fully expanded tiles |
| Steps | "STEPS" label, a radio dot on each step, Publish listed | No label, no dots, no Publish (C's) |
| Add to your page | A collapsed dashed card | An expanded card with a black "Additional Info" button |
| Bottom bar | A full-width white bar fixed to the bottom, with Back and Save and continue centered | Two buttons placed under the form |
| Tickets step | An "RSVP" card with "How many?" and minus and plus buttons | A plain number field |

*Editor on a phone.*

| | Approved mockup | Built |
|---|---|---|
| Steps | One horizontal row that scrolls sideways | A stacked card that fills most of the first screen |
| Bottom bar | Fixed to the bottom of the screen: Preview, Save and continue | In the page flow under the form: Back, Save and continue (Preview is C's) |
| Page Style | Two collapsed rows after the form | Expanded tiles after the buttons |

*Typography.* The mockup loads Inter Tight (and Playfair Display, Oswald and Outfit for titles and the wordmark). The build names the same stacks but loads no webfont, so every page renders in a fallback typeface. Claude Code recorded the title fonts as owed; the body typeface is affected as well.

*Earlier review.* The design session's reviews in 12.53 and 12.54 compared the build with the rulings and the review sheet and did not compare it with the mockup's desktop editor layout. The differences above were not raised then.

**Status.** PR #11 remains open and unmerged at head `c4d8e6b`. Visual acceptance is withheld. No change to the mockup or the implementation is authorized. The technical implementation is not rejected.

### 12.56 Desktop design and visual fidelity ruling [DECIDED, Dec 2]

**Context.** In 12.55 the design session reported that the approved mockup holds a designed desktop layout only for the editor and a few host screens, that its landing page and most other screens are a single 480px column, and that the built editor departs from the mockup's desktop and phone layouts and loads no webfont.

**Daaliyah's ruling.** "§12.56 — Desktop design and visual fidelity ruling

PR #11 remains open and unmerged.

The findings in §12.55 are accepted. We have identified two separate issues: missing desktop designs and implementation deviations from approved designs."

**1. Desktop landing page**

Design a true desktop landing page for the approved Flyer-to-Event experience.

Use a 1440px desktop viewport as the primary design reference.

The desktop design should include:

- Properly proportioned desktop navigation.
- A spacious hero section.
- Prominent Flyer-to-Event messaging and primary CTA.
- The approved flyer-to-event illustration using the actual approved Skyline flyer.
- Intentional use of horizontal space.
- Sophisticated typography and visual hierarchy.

Review the older approved desktop designs from November 3 for established visual direction, without introducing their deferred functionality.

Preserve approved branding, wording, functionality and product decisions.

Do not simply enlarge the mobile design.

**2. Editor visual fidelity**

Claude Code may correct the editor against the existing approved mockup without another editor redesign.

Restore:

- Approved desktop three-column layout.
- Steps heading and indicators.
- Page Style placement and collapsed presentation.
- Collapsed Add to your page treatment.
- Approved fixed bottom navigation bar.
- Approved RSVP minus and plus controls.
- Mobile horizontal step navigation.
- Mobile fixed bottom navigation.
- Approved typography, including Inter Tight.

Respect the B/C implementation boundary. The live guest preview remains Slice C functionality.

Do not invent alternative layouts to compensate for functionality assigned to later slices.

**3. Remaining desktop designs**

Identify every M1a screen that currently has only a phone-width design.

Prepare proper desktop adaptations before their respective implementation slices.

Do not redesign the approved mobile experience unnecessarily.

The previously approved centered-column guest event page remains an intentional design decision, not a requirement to make every desktop screen phone-width.

**4. Design approval process**

For newly designed screens, provide rendered desktop and mobile mockups before implementation.

For existing approved screens, require implementation fidelity rather than subjective reinterpretation.

Future visual acceptance must include side-by-side comparisons between the approved mockup and implemented screens.

**5. Scope**

Preserve all accepted backend functionality and tests.

No new migrations, schema changes, payment functionality or unrelated engineering work.

No merge of PR #11 until visual acceptance.

Our objective is a polished, sophisticated, genuinely responsive event platform — not a mobile interface centered on a desktop monitor.

**What this changes in earlier sections**

| Earlier | Now |
|---|---|
| 12.10: the landing page approved as matched to Daaliyah's picture, at one width | A true desktop landing page is to be designed at 1440px and approved as a mockup. The approved phone layout stands |
| 12.10: "There is no separate desktop layout. The guest page is one centered column at every width." | Still intentional for the guest event page only. It is not a rule for other screens |
| 12.53 and 12.54: Slice B's editor accepted against the rulings and review sheet | The editor is to be corrected to the approved mockup's desktop and phone layouts and typography before visual acceptance |
| Visual acceptance from screenshots alone | Visual acceptance requires side-by-side comparisons of the approved mockup and the implemented screens |

**Owed**

| Owed by | Obligation |
|---|---|
| Design session | A 1440px desktop landing page mockup, with the phone layout beside it, for approval. Then desktop adaptations of the other M1a screens that have only a phone-width design, before their slices |
| Claude Code | The editor corrected to the approved mockup (ruling 2), within the B/C boundary, with side-by-side comparisons |

**Status.** PR #11 remains open and unmerged at head `c4d8e6b`. The editor fidelity correction is authorized. The desktop landing page is not yet designed or approved. No migration, schema change or merge is authorized.

### 12.57 A flyer is not mandatory to create an event; desktop landing page draft under review [DECIDED, Dec 2]

**The desktop landing page draft.** Under 12.56 (ruling 1) the design session drew a 1440px desktop landing page: https://claude.ai/artifact/Gj2ixDPW26W2njcKJ8dtdq ("Daali landing page — desktop design (Dec 2)"), with two desktop boards (a new organizer; an organizer with an unfinished draft) and the approved phone layout beside them. It keeps the approved wording, Inter Tight, Daali blue and the wordmark, and takes its proportions from the Nov 3 desktop designs: a full-width white top bar, 96px margins, the headline and button beside the flyer-to-page illustration, and "How do you want to start?" as a band with the heading beside the card. The design session checked the layout by rendering it with the real typefaces and a stand-in for the flyer photograph. The draft is not approved.

Changes made during Daaliyah's review of the draft:

- The first version let the illustration drop below the headline in a window about 1,100px wide. Corrected: the two stay side by side at laptop widths and stack only below 860px.
- The flyer in the illustration is tilted slightly. The design session removed the tilt when asked why the flyer was crooked, and restored it when Daaliyah said: "i actully liked the tilted".
- Daaliyah, of the illustration: "it's missing the details that Daali create the event from." The supplied Skyline flyer carries only the title. The design session added "Sat, Dec 12 · 2 PM" and "Atlanta, GA" to the flyer on the desktop boards, in the illustration only. This departs from 12.18, which had the sample flyer shown as supplied with no added detail lines.
- The first version showed one way to start, "Upload a flyer", following 12.51 (ruling 5) and 12.52 (ruling 4). Daaliyah asked why the other options in the mockup were missing, and said: "I see what you mean by upload flyer, but we can't just leave out manually. what if the flyer doesn't work? what if the hosts want to enter info manually because they are not using a flyer". The design session restored the mockup's "Build it yourself →" link on the desktop and phone boards and told her that, as ruled on Dec 1, a host with no flyer had no way to start in M1a.

**Daaliyah's ruling.** "A flyer isn't mandatory to create an event. it is mandatory to use the upload your flyer feature"

**What this changes in earlier sections**

| Earlier | Now |
|---|---|
| 12.51 (ruling 5): "Only Flyer-to-Event is an M1a entry path… do not implement the separate Build it yourself or Describe your event entry paths." 12.52 (ruling 4): "Do not introduce Describe your event or Build it yourself as separate entry paths." | A host can create an event in M1a without a flyer. The design session reads this as: "Build it yourself →" is an M1a way to start, opening the same editor with blank fields (2.3). Describe your event and Copy a past event are not mentioned in the ruling and stay later milestones |
| Section 8: "Not in M1a: … Build it yourself …" | Build it yourself is in M1a, on the reading above |

**Design session notes**

- The reading above is the design session's and has been put to Daaliyah for confirmation.
- A flyer that cannot be read was already covered: "Enter details manually" on the unreadable-flyer page opens the editor (2.1), in Slice D.
- By Claude Code's Slice B reports, the editor already opens with no flyer in the "Event details" state, and `POST /api/events/drafts` refuses any source but `FLYER`. Starting a draft without a flyer therefore needs the landing page link and a small change to that route. 2.3 also gives the first step an "Add a flyer or photo" control, which depends on the upload in Slice D.

**Status.** PR #11 remains open and unmerged at head `c4d8e6b`. The desktop landing page draft is under review and not approved. No implementation of Build it yourself is authorized yet.

### 12.58 "Continue your draft" shows only after sign-in [DECIDED, Dec 2]

**Context.** While reviewing the desktop landing page draft, Daaliyah asked: "continue your draft only shows after sign in right?" The design session answered that, as ruled in 12.49 (ruling 1) and built in Slice B, it shows whenever an accessible unfinished draft exists: to a visitor who is not signed in, when that browser started a draft within the last 7 days; and to a signed-in organizer, for their most recent unfinished draft or unpublished event. It said that making it sign-in only would leave a returning anonymous organizer with no visible way back to their draft from the landing page.

**Daaliyah's ruling.** "make it sign in only"

**What this changes in earlier sections**

| Earlier | Now |
|---|---|
| 12.49 (ruling 1): "Display 'Continue your draft' on the landing page when an accessible unfinished draft exists." | It is shown only to a signed-in organizer |
| 12.52 (ruling 2): "Continue your draft must support accessible unconverted drafts and owned, converted-but-unpublished events." | Unchanged for a signed-in organizer. An anonymous browser's draft is no longer offered on the landing page |
| Review sheet Board 1 | Applies to signed-in organizers only |

**Unchanged.** An event can still be started without signing in (12.11, 12.49 ruling 3). An anonymous draft is still kept for 7 days and still opens at its own address in the browser that started it. The confirmation before an anonymous draft with saved work is replaced (12.52 ruling 5, 12.53 ruling 5) stands, including its "Continue my draft" action. The editor's prompt "Sign in to keep your draft and access it later." stands.

**Design session notes.** On the desktop designs canvas the board with "Continue your draft" now represents a signed-in organizer and no longer shows "Sign in" in the top bar. What a signed-in organizer sees in that bar, such as a way to sign out, has not been designed.

**Status.** Decided as a design ruling. Slice B as built in PR #11 shows the link to anonymous visitors as well; the change is not yet instructed to Claude Code. PR #11 remains open and unmerged.

### 12.59 Desktop designs approved: landing page, and four screens that were phone-width only [APPROVED, Dec 2]

**The designs.** Canvas: https://claude.ai/artifact/Gj2ixDPW26W2njcKJ8dtdq ("Daali desktop designs (Dec 2)"). Design sources and layout references for the build session are in `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\` with a `SHA256SUMS.txt`. The design session checked each layout by rendering it with the real typefaces and a grey stand-in for the flyer photograph; the layout reference pictures carry that stand-in, and the canvas carries the actual Skyline flyer.

Daaliyah reviewed the landing page draft in several rounds. She supplied a picture from Gemini of a desktop hero and said: "i like this desktop landing page because it removes the redundant ' Upload your flyer' I think we should add How It Works section at the bottom and build it manually." Her other directions, in her words: of the band holding only the wordmark at the bottom, "remove this entire part. it's a lot of empty space"; of the illustration panel, "once we get the upload flyer feature to work. i would like this area to be a live demo. for now it's okay" and "the demo shows an successfully upload that takes the host to the setup page. add one thing from 'add to your page' then publish. i don't want to put too much focus on it now. we need to get these mobile pages desktop size". She gave the "How it works" wording herself and then amended it: "change instantly to seconds and drop 'so your people can sign up.....'".

*Landing page, desktop (1440px reference), as approved.*

- **Top bar:** full width, white, the Daali wordmark at the left and "Sign in" as an outlined pill at the right, on 96px side margins. No Pricing link.
- **Hero:** two columns that stay side by side down to 860px. Left: "FROM FLYER TO LIVE LINK"; the headline "Turn your flyer into an event page." on two lines; "Upload your flyer. Daali fills in the details. Review your page and publish when you're ready."; one wide "Upload your flyer" button; under it, centered, "JPG or PNG · up to 10 MB" and the link "Build it yourself →". Right: a white panel with the flyer-to-page illustration: the Skyline flyer, tilted slightly, with "Sat, Dec 12 · 2 PM" and "Atlanta, GA" added along its lower edge; an arrow; and the phone-shaped event page with the flyer crop, "Skyline All-White Day Party", "Sat, Dec 12 · 2 PM", "Atlanta, GA", "RSVP" and "Reserve a section".
- **"Continue your draft"** with the draft's name, as a row under the button block, for a signed-in organizer only (12.58). The signed-in board shows no "Sign in".
- **"How it works":** a white band with three numbered steps in a row.

| Step | Title | Line |
|---|---|---|
| 1 | Upload your flyer | Daali reads the details and builds your draft page in seconds. |
| 2 | Review and edit | Make any tweaks and approve the details. |
| 3 | Publish and Share | Share your new link anywhere. |

- **Nothing below "How it works".** No bottom band and no bottom wordmark on the landing page.
- **Removed from the landing page:** the "How do you want to start?" heading and its "Upload a flyer" card, which repeated the hero button. "See Demo →" is not on the page.

*Landing page, phone (390px), as approved.* The same content in one column: wordmark and "Sign in"; eyebrow, headline and sub-line; the illustration; "Upload your flyer"; "JPG or PNG · up to 10 MB"; "Build it yourself →"; then "How it works" with the three steps stacked. No "How do you want to start?" section and no bottom wordmark. The phone illustration does not carry the added date and place on the flyer, which would be too small to read.

*Four other screens at desktop size, as approved.* Wording unchanged from the approved mockup and review sheet. Each has the Daali wordmark at the bottom and no top bar (5.3).

| Screen | Slice | Desktop layout |
|---|---|---|
| Missing draft: "This draft is no longer available." | B | Centered at desktop scale: icon, headline, "Drafts are kept for 7 days unless you sign in.", and "Start a new event" and "Sign in" side by side |
| "Reading the flyer…" | D | The flyer large at the left, tilted; at the right the headline, "Daali pulls out each detail printed on it.", and a card listing each detail as it is found |
| "Oops...Something went wrong." | D | The flyer at the left, not tilted; at the right the headline with its icon, the supporting sentence, "Upload a different image" and "Enter details manually" side by side, and "JPG or PNG · up to 10 MB" |
| "Your event is live!" | E1 | At the left the check mark, headline, "Event link" with the address and "Copy link", and "View event page" and "View guest list" side by side; at the right a card with the whole flyer, the event name, date and place |

The phone versions of these four stay as approved in the mockup.

**Daaliyah's ruling.** "approved"

**What this changes in earlier sections**

| Earlier | Now |
|---|---|
| 12.10: the landing page as one phone-width column, with "How do you want to start?" above the creation options | The desktop and phone landing pages above. "How do you want to start?" is removed from the landing page |
| 12.52 (ruling 4): "Keep the approved heading and Upload a flyer card." | Both removed; the hero button is the one upload entry |
| 12.57: the design session's reading that "Build it yourself →" is an M1a way to start | Carried by the approved design, which shows the link at both sizes. Describe your event and Copy a past event are not on the approved page |
| 5.3: the Daali wordmark at the bottom of every page | Not on the landing page, which has it in the top bar. Unchanged elsewhere |
| 12.18: the sample flyer shown as supplied, with no added detail lines | In the desktop landing illustration only, a date and place are added to the flyer |
| 12.56 (ruling 3): desktop adaptations owed before their slices | Done for the missing-draft, reading, unreadable-flyer and published screens |

**Decided for later, not for M1a's current slices.** Once flyer upload works, the illustration panel on the landing page becomes a live demo: a successful upload that takes the host to the setup page, one item added from "Add to your page", then publish. Daaliyah does not want focus on it now. Its design, and whether it uses a sample flyer or reads a visitor's own, are not decided.

**Left as they are, stated to Daaliyah and not objected to.** The guest event page stays a centered column (12.56, ruling 3). The guest's RSVP screens (details, confirmation, change or cancel) stay centered with it. The editor and the guest list keep the desktop layouts in the mockup.

**Not designed.** What a signed-in organizer sees in the landing page's top bar in place of "Sign in". Where Describe your event and Copy a past event will sit on the landing page when their milestones arrive.

**Status.** The designs above are approved as mockups. No implementation of them is instructed yet. PR #11 remains open and unmerged at head `c4d8e6b`; the editor fidelity correction of 12.56 (ruling 2) remains authorized.

### 12.60 Slice B: visual acceptance and final corrections; launch scope stated [DECIDED, Dec 2]

**The v3 round.** After 12.59 Claude Code built the visual corrections locally on `feat/daali-m1a-slice-b` at `c4d8e6b`, uncommitted, and reported:

- **Typography.** Inter Tight, Outfit and Playfair Display load on every Events page through `next/font`. Oswald, the Condensed title font, was not among the three named and still falls back.
- **Landing page.** Rebuilt to the approved desktop and phone boards, with "How do you want to start?" and the bottom wordmark removed on that page.
- **Editor.** The mockup's draft screen: `250px | form | 340px` with the right column left empty for Slice C; the "STEPS" label and indicators; Page Style in the left column as two collapsed rows; "Add to your page" collapsed; the bar across the bottom; minus and plus on "How many?"; below 859px one column with the steps as a horizontal scrolling row and the bar fixed.
- **Build it yourself.** The create route and the command now accept `MANUAL` as well as `FLYER` from one shared list; `DESCRIBED` is still refused; an absent source still means `FLYER`. No migration was needed, because A2's migration created the source enum with all three values.
- **Continue your draft.** Shown to signed-in organizers only. The cookie's draft is still read for the replacement confirmation.
- **Missing-draft page.** The desktop board; the phone unchanged.
- **Not finished.** The Skyline flyer image was not in the designs folder, so the illustration shows the mockup's flyer placeholder. The signed-in landing board could not be rendered without a real session.
- **Three stated departures.** No Preview button in the bottom bar and no guest-button preview in the Page colors panel, both Slice C's; and in the 250px left column each collapsed Page Style row shows its current choice under its title, because the column is too narrow for one line.

Reported results: 848 unit tests with 846 passed, 0 failed and 2 established skips; 171 database tests, gate status 0; the A2 drafts suite 77 to 79 with its CI minimum raised; gate proof 39; guards OK over 120 files; typecheck clean. Patch of 18 files, +1,314 / −380.

**Design session review.** Claude (design session) read the saved files in `C:\Users\dtate\daali-backups\m1a-slice-b-v3\` and built six side-by-side images from the build's screenshots, setting them beside the approved layout references and, for the editor, beside its own renders of the Nov 29 mockup. It viewed four of the six. It ran nothing and cannot open the repository `lmstech23/Squares`. Confirmed: all 35 checksum entries verify and the two earlier Slice B packages are untouched; the logs show 848, 171 and 39 as reported; nothing under `prisma/`, `package.json`, host or merch changed; the landing page matches the approved design apart from the flyer placeholder; the editor at desktop and phone widths matches the mockup's layout; Inter Tight is loading. It raised: the missing flyer image; the unloaded Condensed font; and that the built editor carries the Daali wordmark and "Sign in" across the top, which the mockup's editor does not have and 5.3 had limited to the landing page.

**Daaliyah's ruling.** Daaliyah sent the following text, prepared with ChatGPT, and adopted it in conversation with the amendments recorded after it.

"§12.60 — Slice B visual acceptance and final corrections

The v3 responsive design and editor corrections are accepted, subject to the following items."

**1. Landing page**

Approve the redesigned desktop and mobile landing pages.

Retain:

- Upload your flyer as the primary CTA.
- Build it yourself as the secondary creation option.
- Reserve a section in the sample event-page illustration.
- How it works.
- The approved signed-in Continue your draft experience.

Flyer-to-Event remains Daali's signature feature, but organizers are not required to have a flyer to create an event.

Preserve the implemented FLYER and MANUAL creation paths.

**2. Product scope**

The complete Events module is the public launch objective, including the previously discussed and documented free events, paid tickets, VIP packages, tables and sections.

Engineering milestones are incremental implementation boundaries, not limitations on the final product.

Follow the latest approved product decisions and authoritative documentation. Do not reopen settled requirements or remove approved functionality based on earlier milestone restrictions.

**3. Skyline flyer**

Restore the actual approved Skyline All-White Day Party flyer and corresponding event-page imagery.

Preserve the approved layout, proportions, typography and spacing.

Record the interactive Flyer-to-Event demonstration as a future enhancement. The landing page illustration will eventually become a live demonstration of Daali's capabilities.

Do not implement the interactive demonstration in this slice.

**4. Typography**

Load Oswald for the Condensed title font.

All three approved title-font options must render correctly:

- Clean
- Serif
- Condensed

Preserve Clean and Daali Blue as the default settings.

**5. Editor header**

Approve retaining the slim Daali header on desktop and mobile.

Show Sign in only when the organizer is not authenticated.

Preserve the approved sign-in messaging and draft behavior.

Navigation back to the landing page must not silently discard unsaved work.

**6. Visual acceptance**

Approve:

- Two-column desktop landing page.
- Responsive mobile landing page.
- Desktop editor layout.
- Horizontal mobile step navigation.
- Fixed bottom editor controls.
- Collapsed Page Style rows with the current selection beneath the title.
- RSVP minus and plus controls.
- Missing-draft screen.

The live guest-page preview, Preview button and guest-button styling preview remain assigned to Slice C.

**7. Commit and PR authorization**

Once the Skyline imagery and Condensed font are in place:

- Synchronize the authoritative addendum through §12.60.
- Verify byte equality.
- Keep documentation and implementation commits separate.
- Push to the existing PR #11 using a plain, non-forced push.
- Run the established regression tests and Linux CI.
- Provide final desktop and mobile screenshots with the actual Skyline imagery.
- Report the updated head SHA and changed-file inventory.

**8. Restrictions**

No merge until final visual acceptance and separate authorization.

No schema changes, migrations, deployment, production access, Slice C implementation or unrelated engineering remediation.

Preserve all accepted functionality and the standing Daali design principle: handle complexity behind the scenes while maintaining a clean, sophisticated and intuitive customer experience.

Complete the remaining items, report and stop for merge approval.

**Amendments and clarifications, in Daaliyah's words**

- **Launch scope (item 2).** Asked whether she meant that nothing goes public until every Events feature is built, she said: "maybe it's because I want to test the flyer upload portion as soon as possible since it's the signature feature, but make no mistake, the public launch is too include all features of the event module discussed".
- **"tables and sections" (item 2).** The design session noted that 3.3 renamed "Tables & Sections" to "Sections & VIP" and removed Table as its own item, and proposed recording the phrase as "sections and VIP packages" so tables are not read as a separate feature. Daaliyah: "yes".
- **Leaving the editor (item 5).** Asked whether leaving the editor mid-step should save the step automatically or show a warning, she said: "save auto". The design session added that when a step cannot be saved because something on it is invalid, the host is warned before leaving. Daaliyah: "okay".

**What this changes in earlier sections**

| Earlier | Now |
|---|---|
| Sections 0 and 8, which describe M1a and its exclusions without saying what launches | Public launch is the complete Events module: free events, paid tickets, sections and VIP packages. M1a is built and tested first because flyer upload is the signature feature. Milestones set the build order, not the contents of the launch |
| 5.3: the Daali wordmark at the top only on the landing page | The editor keeps a slim Daali header on desktop and phone, with "Sign in" shown only to an organizer who is not signed in. The approved mockup's editor had no header |
| The Slice B plan accepted in 12.52: the editor saves only on "Save and continue" | It also saves the current step automatically when the organizer leaves the editor for the landing page. If the step cannot be saved, the organizer is warned before leaving |
| 12.59: the live demonstration decided for later | Recorded as a future enhancement; not in this slice |

**Design session notes**

- Item 2's "Do not … remove approved functionality based on earlier milestone restrictions" does not authorize building later-milestone features now. Each slice is still built only when authorized, in the order B, C, D, E1, E2 (12.51), and the M1a rulings that hold back unbuilt features, such as hiding the "This is a free event" checkbox (12.52, ruling 6), stand until their milestones.
- The payment decisions left open on Nov 29 (how processing is recovered, host-owned Stripe accounts, card-only, invoices and operating costs, Georgia marketplace facilitator status) are now on the path to public launch. They do not block Slice B or flyer testing.
- Item 3 needs the Skyline flyer image file, which Daaliyah supplies to `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\`. In the approved desktop illustration the flyer carries the added date and place (12.59).
- Item 6 approves the layouts from the comparisons. The signed-in screens have not been captured (12.53, ruling 6), and final visual acceptance with the real flyer precedes any merge (item 8).

**Status.** PR #11 remains open and unmerged at head `c4d8e6b`. Slice B's v3 corrections are accepted subject to the flyer image, the Condensed font and saving on leaving the editor; commit and a plain push to PR #11 are authorized once they are in place. The repository copy of this addendum ends at 12.53 and is to be synced through this section in the documentation commit, byte-identical to the Downloads copy.

### 12.61 Slice B v4 review: lettered flyer and slim unsaved-changes warning [DECIDED, Dec 2]

**Context.** Claude Code delivered the fourth Slice B round (evidence `C:\Users\dtate\daali-backups\m1a-slice-b-v4\`, PR #11 head `dc91f3420a5f6607d61eb549a498c3629cf8c409`, base `integration/daali-event` at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`). It reported 868 unit tests (866 passed, 0 failed, 2 skips), 171 database tests with gate status 0, gate proof 39, and a Linux CI capture with every step successful.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`; the push and CI results are Claude Code's saved captures. All 36 package entries matched `SHA256SUMS.txt`. The repository addendum copy was identical to the authoritative copy through §12.60. Title fonts, the missing-draft page and the landing layout matched the approved designs. Two findings:

1. The image used as "Your flyer" is a plain rooftop photo. It carries no event name, so the event page's title "Skyline All-White Day Party" appears from nowhere.
2. The warning shown when a step cannot be saved on leaving was built as a large outlined card with two full-size buttons. It was never in a mockup, and its wording was not approved.

The signed-in landing page is still not captured. It needs the dev database work authorized under §12.48, which Claude Code has not reported.

**Decisions adopted earlier in the v4 round and recorded here.** Before the v4 build, Daaliyah agreed to two design-session recommendations, and Claude Code built them:

- Moving from one editor step to another does not save. Only "Save and continue" and leaving the editor for the landing page (§12.60) save.
- Closing the tab, reloading or using the browser's back button with unsaved changes shows the browser's own standard prompt. Daali adds no screen of its own for it.

**Daaliyah's ruling (verbatim).**

On the warning as built (with a screenshot of it):

> why is "your changes" were saved so big?

On the design session's offer to draw a slim version:

> then lets design it then

On the slim warning mockups (desktop 1440 and phone 390):

> muccch better

On the flyer, when asked to choose between supplying the finished flyer and having Claude Code letter the title onto the photo:

> lets get claude code to write it in. we can get gemini to modify if needed

**Design-session reading of the ruling.** The slim warning is the design to build, as drawn. Claude Code letters the flyer. If the result is not right, Daaliyah may have Gemini produce a modified flyer image to replace it.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Flyer image in the landing illustration | Plain rooftop photo | Same photo with "Skyline All-White Day Party" lettered across the top and a small "Daali" mark in a corner, in the serif already used for the date. Same image at desktop and phone size. Date and city overlay stays as approved in §12.59. |
| Unsaved-changes warning: shape | Tall outlined card with two full-size buttons | One slim line above the step title. Soft red tint, small red "!" mark, no outline, rounded corners. Form position barely changes. |
| Warning: wording | "Your changes weren't saved." plus "Stay on this step to try again, or leave and lose what you changed here." | "Your changes weren't saved." only. |
| Warning: actions | Buttons "Stay on this step" and "Leave without saving" | Small text links "Try again" (blue) and "Leave without saving" (grey, underlined), right-aligned on desktop and wrapped under the message on phone. |
| Warning: "Try again" | "Stay on this step" only closed the warning | "Try again" saves the step again in place. The line disappears once the save succeeds. |
| Primary button | Two blue buttons on screen | "Save and continue" is the only blue button. |

Reference mockups: `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\slim-warning-desktop-1440.png` and `slim-warning-phone-390.png`. Only the warning in those images is a design; the rest of the page is a redraw for context.

**Status.** Approved for implementation in PR #11: the lettered flyer and the slim warning. No schema change, migration, deployment or Slice C work. Final visual acceptance of Slice B is still withheld until the updated landing and warning comparisons are reviewed. PR #11 is not to be merged without that acceptance and a separate merge authorization.

### 12.62 Editor held to 1240px; no white strip behind bottom buttons [DECIDED, Dec 2]

**Context.** Claude Code delivered two further Slice B rounds after §12.61.

- **v5** (evidence `C:\Users\dtate\daali-backups\m1a-slice-b-v5\`, head `c9a59b1ad9ec4f4324a72b9c47df6d11875d8499`): the lettered flyer and the slim unsaved-changes warning from §12.61. Reported 873 unit tests (871 passed, 0 failed, 2 skips), 171 database tests with gate status 0, gate proof 39, Linux CI successful.
- **v6** (evidence `C:\Users\dtate\daali-backups\m1a-slice-b-v6\`, head `b1fd016987b6a6e992e299151b39026ac447e784`): the editor width correction described below. Same test totals; Linux CI successful for that head on both the push and pull-request runs.

Base is unchanged at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`. PR #11 is not merged.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`; pushes and CI results are Claude Code's saved captures. Both packages matched their `SHA256SUMS.txt` (33 and 14 entries) and earlier packages were untouched. The repository addendum copy was identical through §12.61.

- *Warning (v5).* Matches the §12.61 mockups at 1440 and 390.
- *Flyer (v5).* The title is lettered on the flyer as ruled. The design session noted the title is small and thin and the "Daali" mark is nearly invisible on desktop. Not yet ruled on.
- *Editor width (v6).* Daaliyah asked why the build was wider than the design. The design session measured the v5 build at 1440: steps column 17px from the screen edge, form 815px wide. The approved mockup holds the editor to 1240px, centred (§12.55). Earlier editor comparisons were taken at 1280, where the difference does not show, so the design session had missed it. Claude Code confirmed the cap was not applied and applied it. Measured after the fix at 1440: page 100 to 1340; steps 250px; form 650px; preview column 340px. At 1920 the same 1240px block is centred. The preview column is held open for Slice C. The missing-draft screen is unchanged.

**Daaliyah's ruling (verbatim).**

On the v5 warning comparison:

> why is the build wider. i feel there will not be enough room for the preview

On the v6 comparison, when asked whether she meant the white strip behind "Back" and "Save and continue":

> yes I don't think the white strip is needed

After seeing mockups without the strip (desktop 1440 and phone 390):

> is this whit script on all of the pages

When asked whether to remove it everywhere it appears, on desktop and phone:

> yes

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Editor width on desktop | Stretched to the window (up to 1440) | Held to 1240px, centred, as in the approved mockup. Columns 250px, form, 340px. Built and pushed at `b1fd016`. |
| White strip behind bottom buttons | White bar with a top line behind "Back" and "Save and continue" | Removed. The buttons sit directly on the page background. |
| Buttons while scrolling | Pinned to the bottom of the screen | Still pinned. The page fades softly into the background colour just above them so fields never show through behind the buttons. |
| Where the rule applies | Editor only was built | Every screen where the mockup has that strip: the editor (all steps, including Publish), "Describe your event" and the organizer dashboard area. Desktop and phone. Screens not yet built follow the rule when they are built. |

Reference mockups: `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\no-strip-desktop-1440.png` and `no-strip-phone-390.png`. Only the bottom of the page in those images is a design; the rest is a redraw for context.

**Status.** Approved for implementation in PR #11: removing the white strip in the editor. The editor width correction is recorded as built. Not yet ruled on: acceptance of the slim warning as built, and whether the lettered flyer stays or is replaced. The A2 dev migration and local dev secrets authorized under §12.48 are still not done, so the signed-in landing page is not captured. Final visual acceptance of Slice B is withheld. PR #11 is not to be merged without that acceptance and a separate merge authorization.

### 12.63 Slim warning accepted; flyer; go-ahead for the §12.48 dev work [DECIDED, Dec 2]

**Context.** After recording §12.62 the design session put three open questions to Daaliyah:

1. The slim warning as built: accepted?
2. The flyer: keep Claude Code's lettering, or replace it with a Gemini version?
3. Should Claude Code do the dev database work from §12.48 so the signed-in landing page can be captured?

**Daaliyah's ruling (verbatim).**

> yes on all 3

**Design-session reading of the ruling.** Questions 1 and 3 are answered yes. Question 2 offered two options, so "yes" does not choose between them. The design session reads it together with §12.61 ("we can get gemini to modify if needed"): Claude Code's lettered flyer stays in the build, and Daaliyah may replace it with a Gemini version at any time.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Slim unsaved-changes warning (§12.61) | Built, not yet accepted | Accepted as built at 1440 and 390. |
| Flyer in the landing illustration | Lettered by Claude Code, not yet ruled on | Stays as built. A Gemini replacement remains open to Daaliyah and would be a one-file swap. |
| A2 dev migration and two local dev secrets (§12.48, §12.49 r7) | Authorized, not started; Claude Code waiting for the word | Go-ahead given. Dev database `iujjlgfrwavfhqatpqdy` only; secrets in the local dev runtime only. No production contact, no Vercel configuration, no deployment. |
| Signed-in landing page | Never captured | To be captured at 1440 and 390 once the dev work is done, with side-by-sides against the approved "WithDraft" design (§12.59). |

**Status.** Final visual acceptance of Slice B is still withheld, pending the no-strip editor change (§12.62) and the signed-in landing capture. PR #11 is not to be merged without that acceptance and a separate merge authorization.

### 12.64 Slice B v7 review; "Date and time" label removed from Event details [DECIDED, Dec 2]

**Context.** Claude Code delivered the seventh Slice B round (evidence `C:\Users\dtate\daali-backups\m1a-slice-b-v7\`, PR #11 head `1ce97bd0e71db091679de4567c5080c63b961854`, base unchanged at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`, not merged). It removed the white strip behind the editor's bottom buttons (§12.62) and did the dev work authorized under §12.48 and §12.63. Reported 873 unit tests (871 passed, 0 failed, 2 skips), 171 database tests with gate status 0, gate proof 39, Linux CI successful on both runs.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`; the push and CI results are Claude Code's saved captures. All 23 package entries matched `SHA256SUMS.txt`. The repository addendum copy was identical through §12.63.

- *No white strip.* At 1440 and 390 the buttons sit on the page background, and when scrolled the form fades out just above them. Matches the §12.62 mockups.
- *Dev database.* The design session read the dev project `iujjlgfrwavfhqatpqdy` directly: 36 `_prisma_migrations` rows, none rolled back; the newest is `20261130220000_daali_m1a_slice_a2_drafts` with checksum `adf925bb655f389b9e82ae228fc3a056ed74db3fe5176e96aa9580c4a9705941`, finished; `daali_event_drafts` and `daali_anon_draft_quota` exist with row-level security on, no policies, and no grants to `anon` or `authenticated`. Production was not contacted.
- *Secrets.* Claude Code reports the two secrets are in `.env.local` in its worktree only. The design session did not read that file.
- *Signed-in landing page.* Still not captured. Claude Code needs a signed-in organizer on dev and asked for approval to create one fictional account, `daali-dev-capture@example.com`. Not yet ruled on.

**Daaliyah's ruling (verbatim).** With a screenshot of the phone comparison, the "Date and time" label in the build circled:

> remove "date and time"

**Design-session reading of the ruling.** The approved mockup has that label, with a thin line above it separating it from "Event name"; the build followed the mockup. This ruling changes the mockup. The label goes at desktop and phone size. The thin line above it existed only to introduce the label, and the mockups Daaliyah approved in §12.61 and §12.62 show neither, so the line goes with it. In the mockup the same label also heads the date read from a flyer; how that read-out is shown is a Slice D question and is not decided here.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| "Date and time" label on the Event details step | Shown above the Date field, with a thin line above it | Removed, with its line. "Event name" is followed directly by "Date", then "Starts" and "Ends". Desktop and phone. |

**Status.** Approved for implementation in PR #11: removing the label and its line. Still open: the capture account for the signed-in landing page. Final visual acceptance of Slice B is withheld. PR #11 is not to be merged without that acceptance and a separate merge authorization.

### 12.65 Dev capture account approved [DECIDED, Dec 2]

**Context.** §12.64 left one item open: Claude Code needs a signed-in organizer on the dev database to capture the signed-in landing page, and its own permission check blocked creating one without Daaliyah's approval. The design session recommended approving one fictional account and keeping it as the standing capture account, because later slices (publish, RSVP management, guest list) need signed-in captures too. It drafted a note for Claude Code with that approval as "job 2" and told Daaliyah to delete job 2 before pasting if she did not want the account created.

**Daaliyah's ruling (verbatim).**

> sent with job 2

**The approval as sent to Claude Code.**

> Approved: create one fictional organizer, daali-dev-capture@example.com, on the dev project (iujjlgfrwavfhqatpqdy) only, and keep it as the standing capture account for later slices. No production contact. I will approve the script when prompted; do not add a blanket permission rule. Then capture the signed-in landing page at 1440 and 390.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Signed-in organizer on dev for captures | None; creation blocked pending approval | One fictional account, `daali-dev-capture@example.com`, on dev project `iujjlgfrwavfhqatpqdy` only. Kept as the standing capture account for later slices. |
| How it is created | Not applicable | By Claude Code's script, approved by Daaliyah at the prompt, one time. No blanket permission rule. |
| Production | Not contacted | Not contacted. |

**Status.** Approved. The signed-in landing page is to be captured at 1440 and 390 with side-by-sides against the approved "WithDraft" design (§12.59), together with the §12.64 label removal. Final visual acceptance of Slice B is withheld until those are reviewed. PR #11 is not to be merged without that acceptance and a separate merge authorization.

### 12.66 Slice B v8 review; signed-in phone landing and account menu [DECIDED, Dec 3]

**Context.** Claude Code delivered the eighth Slice B round (evidence `C:\Users\dtate\daali-backups\m1a-slice-b-v8\`, PR #11 head `6db4d2f84517468ee463f3b61b62c36b30941cdb`, base unchanged at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`, not merged). It removed the "Date and time" label (§12.64), created the dev capture account (§12.65) and captured the signed-in landing page. Reported 873 unit tests (871 passed, 0 failed, 2 skips), 171 database tests with gate status 0, gate proof 39, Linux CI successful on both runs.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`; the push and CI results are Claude Code's saved captures. All 19 package entries matched `SHA256SUMS.txt`, and no credential was found in the package. The repository addendum copy was identical through §12.65.

- *Label removal.* At 1440 "Event name" is followed directly by "Date"; the label and its line are gone.
- *Signed-in landing, desktop.* Matches the approved "WithDraft" design (§12.59): no "Sign in", and "Continue your draft" under "Build it yourself", naming the draft.
- *Capture account.* The design session read the dev project `iujjlgfrwavfhqatpqdy` directly: `daali-dev-capture@example.com` exists with id `334f25f5-f2aa-42d9-8e34-44ab59ace69e`; four auth users (one added); 36 `_prisma_migrations` rows. Production was not contacted.

Two gaps were raised with Daaliyah: no phone design had ever been approved for the signed-in landing page, and a signed-in organizer had no way to sign out because the signed-in top bar was never designed. She asked whether either had been mocked up; neither had. The design session then drew both at desktop 1440 and phone 390.

**Daaliyah's ruling (verbatim).**

> 1. Approve the phone layout as drawn? yes
> 2. Approve the account circle and menu, or change it? For example, you might prefer a plain "Sign out" text link with no menu. yes
> 3. If you approve the menu: build it now in Slice B before the merge, or merge Slice B first and add it right after? I'd add it now. It's small, and without it you can't sign out while testing. build now

**Design-session reading of the ruling.** Item 2 is read as approving the account circle and menu as drawn.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Signed-in landing page on the phone | No approved design | Approved: "Upload your flyer", then "Build it yourself", then the "Continue your draft" card, then "How it works". Same order as desktop. The build already does this. |
| Top bar when signed in | Daali wordmark only; no way to sign out | Where "Sign in" sits for a signed-out visitor, a signed-in organizer sees a small dark circle with their initial. |
| Account menu | None | Selecting the circle opens a small menu under it: the organizer's email in small grey text, a thin line, then "Sign out". Nothing else in M1a. "My events" may be added to this menu when that screen is built. |
| Where it appears | Not applicable | Landing page and the editor's top bar, desktop and phone. |
| When it is built | Not applicable | Now, in PR #11, before the merge. |

Reference mockups in `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\`: `signed-in-desktop-1440.png`, `signed-in-desktop-1440-menu-open.png`, `signed-in-phone-390.png`, `signed-in-phone-390-menu-open.png`. The grey flyer in them is the stand-in; the build keeps its lettered flyer.

**Not decided here.** Where the organizer lands after signing out, and what happens to unsaved changes when signing out from the editor. The design session suggested to Claude Code: land on the signed-out landing page, and treat signing out from the editor as leaving the editor under §12.60 (save the step first; show the slim warning if it cannot save). Claude Code is to report what it built so Daaliyah can confirm.

**Status.** Approved for implementation in PR #11: the account circle and menu. Final visual acceptance of Slice B is withheld until that is reviewed. PR #11 is not to be merged without that acceptance and a separate merge authorization.

### 12.67 Desktop guest page design; flyer upload before the guest page [DECIDED, Dec 3]

**Context.** While reviewing the signed-in mockups, Daaliyah shared a screenshot of another event platform's guest page on desktop: event details on the left, the flyer large on the right, the main button pinned at the bottom. She asked whether Daali had a desktop guest page. It did not: the approved mockup draws the guest page once, at phone width, and the desktop designs approved in §12.59 do not include it. Nothing is built for the guest page yet (Slice C). She asked for it to be drawn. The design session drew a desktop version at 1440 and a phone version at 390, then redrew the details text after she said it looked rough.

**Daaliyah's ruling (verbatim).**

On the reference page and priorities:

> this is what guests see when viewing an event created in Post. Daali is just displaying flyers with the info below right? I'm saying to shift to the look right away as I really just want to get to testing the main feature, flyer upload.

> did we create desktop version of the guest page or just mobile

> yes draw it now.

On the first draft:

> the text looks little sketchy. will it look like that on the site?

> i'm talking the details, that text

On the redrawn version:

> looks much better

When asked (1) to approve it as the desktop guest page, with the phone version getting the same calmer text; (2) whether the button stays "Continue" or says "RSVP" for a free event; (3) whether flyer upload (Slice D) is built before the guest page (Slice C):

> approve, keep, and agree with build order

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Guest page on desktop | No design; the phone-width column would have sat centred | Two columns. Left: event name, date and time, venue and address, the RSVP and sections box, "About this event", FAQs. Right: the flyer, large, staying in view while the left side scrolls. |
| Guest page on phone | Approved mockup | Same contents in one column, flyer first. Text styling as below. |
| Details text styling | Mockup styling; first desktop draft used the heaviest weight on nearly every line | Event name is the only heavy line. Date and time in regular weight on its own line. Venue in medium bold with the address in grey beneath. RSVP and section names and "About this event" in medium bold. About text in softer grey with more line spacing. More space between groups. |
| Main button | "Continue" in the mockup | Stays "Continue". Pinned to the bottom on the page background with the soft fade and no white strip (§12.62). |
| Top bar on the guest page | None in the mockup | None. A small Daali wordmark at the very bottom. |
| The flyer | Shown at the top of the phone page | The host's own uploaded image, shown as uploaded. Daali writes nothing on it. |
| Host's title font and page colours | Apply to the guest page | Unchanged; they apply to this layout. The mockups show the defaults. |
| Build order (§12.51) | B, then C (guest page, previews, Publish step), then D (flyer upload and reading), then E1, E2 | B, then D, then C, then E1, E2. The reason is to reach flyer-upload testing sooner. Claude Code is to confirm nothing in D depends on C. |

Reference mockups in `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\`: `guest-page-desktop-1440-approved.png` and `guest-page-phone-390-approved.png`. In those images the flyer lettering, the description, the "Cabana" section and the FAQs are sample content made by the design session. The contents of the page (RSVP with a quantity, sections, about, FAQs, "Continue") come from the approved mockup.

**Not decided here.** The desktop treatment of the guest RSVP screens that follow "Continue". The guest page when RSVPs are closed. These are Slice C and E2 questions.

**Status.** The guest page design is approved for Slice C; it is not authorized for implementation until a Slice C plan is approved. The build order change is approved. Slice D is not authorized to start until Slice B is merged and a Slice D plan is approved. Still owed by Daaliyah before flyer testing: 20 to 30 real flyers, a daily spending ceiling for flyer reading, and where testing takes place. PR #11 remains unmerged pending the account menu (§12.66), final visual acceptance and a separate merge authorization.

### 12.68 Slice B v9 review; sign-out behaviours approved; merge preparation [DECIDED, Dec 3]

**Context.** Claude Code reported three commits after the last reviewed head `6db4d2f`: `b9770be` (addendum sync through §12.66), `5d3babac5abe05552f118732e8df3c693c8e9f1a` (the account circle and menu, §12.66) and `9b6b5feecf6cda7e49275f4358677711c91d2ea2` (addendum sync through §12.67 and the README build order). Evidence for the implementation commit is `C:\Users\dtate\daali-backups\m1a-slice-b-v9\`. It reported 880 unit tests (878 passed, 0 failed, 2 skips), 171 database tests with gate status 0, gate proof 39, Linux CI successful on both runs for `5d3baba`, and Linux CI successful for `9b6b5fe`. Base unchanged at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`; PR #11 not merged. It also confirmed nothing in Slice D depends on Slice C, and withdrew its note that an uploaded flyer has nowhere to appear in the editor: the approved mockup already has "View original flyer" and "Scan different flyer" on the first step, and Slice D is to be planned around them.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`; pushes and CI results are Claude Code's saved captures. All 22 package entries matched `SHA256SUMS.txt`; no credential was found in the package. Scope of `5d3baba`: nine files (the menu, the top bar, the editor, two pages, a helper with its tests, two docs); no schema, migration or package change. The design session viewed all four landing comparisons (desktop 1440 and phone 390, menu closed and open) and three of the four editor captures (1440 closed and open, 390 closed and open were all opened; the 390 pair and the 1440 pair match each other). The circle sits where "Sign in" sat; the menu shows the email, a thin line and "Sign out"; in the editor the circle sits at the right edge of the 1240px block. All match the §12.66 mockups. No evidence package exists for `9b6b5fe`; that it changes only documentation is Claude Code's statement and is to be proven before any merge.

Built by Claude Code beyond the mockups, each reported for Daaliyah's word:

- After "Sign out", the organizer lands on the signed-out landing page (`/events`), by a full page load.
- Signing out from the editor counts as leaving it (§12.60): the step saves first; if it cannot save, the sign-out is called off and the slim warning appears; "Leave without saving" then completes the sign-out.
- An organizer with no email (signed in by phone) sees a neutral person mark in the circle in place of an initial.

**Daaliyah's ruling (verbatim).**

> Both sign-out behaviours are approved as built. The neutral person icon fallback is also approved.
> Please complete the review of the remaining menu-closed comparisons.
> Once I grant final visual acceptance, prepare the separate merge authorization for PR #11, accounting for the documentation sync required by §12.68.
> Verify that all changes after the reviewed implementation commit are documentation-only, and require successful Linux CI against the final PR head before merging.
> All existing restrictions remain in place: integration branch only, main untouched, no deployment, no migration and no Slice D implementation without my explicit authorization.
> Once Slice B is merged and post-merge verification is complete, we can move to planning Slice D.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Where sign-out lands | Suggested by the design session, built, not ruled | Approved as built: the signed-out landing page. |
| Signing out from the editor | Suggested, built, not ruled | Approved as built: save the step first; slim warning if it cannot save; "Leave without saving" completes the sign-out. |
| Organizer with no email | Not designed | Approved as built: a neutral person mark in the circle. |
| Reviewed implementation commit for Slice B | `6db4d2f` | `5d3babac5abe05552f118732e8df3c693c8e9f1a`. Every later commit on PR #11 must change documentation only. |
| Conditions for any merge of PR #11 | Final visual acceptance and separate merge authorization | Those two, plus: proof that every change after `5d3baba` is documentation-only, and successful Linux CI against the final PR head. |
| After the merge | Not stated | Post-merge verification, then planning of Slice D. No Slice D implementation without explicit authorization. |

**Status.** Final visual acceptance has not yet been granted. PR #11 is not merged. Restrictions unchanged: integration branch only, `main` untouched, no deployment, no migration, no Slice D implementation.

### 12.69 Slice B — final visual acceptance [DECIDED, Dec 3]

**Context.** After §12.68 the design session completed the review of the remaining signed-in images in `C:\Users\dtate\daali-backups\m1a-slice-b-v9\`: the landing page with the menu closed at desktop 1440 and phone 390, and the editor's top bar with the menu closed at 1440 and 390. With the menu-open images reviewed earlier, all eight signed-in images were viewed, and all match the §12.66 mockups. The design session cannot open the repository `lmstech23/Squares`; this review rests on Claude Code's saved evidence.

**Correction to §12.68.** One sentence in the §12.68 review says the design session viewed "three of the four editor captures" and then says all were opened. The correct statement: at the time of §12.68 the design session had viewed the two menu-open landing comparisons and the editor at 1440 with the menu open. The other five images were viewed afterwards, before this section. §12.68 is otherwise unchanged.

**Daaliyah's ruling (verbatim).**

> Both sign-out behaviours are approved as built. The neutral person icon fallback is also approved.
> Slice B receives final visual acceptance.
> Please prepare the separate merge authorization, accounting for the final addendum sync and verification of the final PR head.
> View original flyer and Scan different flyer remain in Slice D as already designed.
> All existing development restrictions remain in place.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Slice B visual acceptance | Withheld since §12.55 | Granted. The accepted implementation commit is `5d3babac5abe05552f118732e8df3c693c8e9f1a`; later commits on PR #11 are documentation syncs. |
| Sign-out behaviours and person-mark fallback | Approved in §12.68 | Confirmed. |
| "View original flyer" and "Scan different flyer" | In the approved mockup; not built in Slice B | Stay in Slice D, as already designed. |
| Merge of PR #11 | Needs final visual acceptance and a separate merge authorization | Visual acceptance is given. The merge still needs its own authorization, which Daaliyah asked the design session to prepare. Nothing in this section authorizes a merge. |

**Status.** PR #11 is not merged and is not authorized to merge by this section. Restrictions unchanged: integration branch only, `main` untouched, no deployment, no migration, no Slice D implementation without explicit authorization.

### 12.70 Merge authorization for PR #11 (M1a Slice B) [DECIDED, Dec 3]

**Context.** In §12.69 Daaliyah granted final visual acceptance of Slice B and asked the design session to prepare a separate merge authorization that accounts for the final addendum sync and verification of the final PR head. The design session drafted it and asked her to approve or change it. She sent the draft to Claude Code as written. Claude Code checked the conditions it could and stopped at condition 1, correctly, because the authorization was not yet recorded in the authoritative addendum and no SHA256 had been given. This section is that record. The basis for recording it is that Daaliyah issued the authorization to Claude Code herself; the design session saw this from Claude Code's reply, which she pasted.

**The authorization as Daaliyah sent it to Claude Code.**

> APPROVED — Merge PR #11: M1a Slice B into integration/daali-event.
>
> Conditions, in order. If any one fails, stop and report without merging.
>
> 1. Sync the repo addendum through the section that records this authorization (docs-only commit, plain git push). I will give you its SHA256.
> 2. Prove that every change between the accepted implementation commit 5d3babac5abe05552f118732e8df3c693c8e9f1a and the final PR head is under docs/ only. Save the changed-file list as evidence.
> 3. Linux CI must be successful on the final PR head, on both the push and pull_request runs, every step.
> 4. The base must still be 452232ba0fbcaeccfd011103dd0d4fecd4742ca7.
> 5. Merge with a standard merge commit and a plain git push. No squash, no rebase, no force of any kind.
>
> Restrictions: integration/daali-event only. main stays untouched. No deployment, no migration, no Slice D implementation.
>
> After merging, report: the final PR head, the merge commit SHA and its two parents, the post-merge Linux CI results on integration/daali-event, and confirmation that main is unchanged at c0df772. Save the evidence package and stop.

**Claude Code's pre-merge report (not verified by the design session, which cannot open the repository `lmstech23/Squares`).**

- Condition 1: blocked until this section exists. Repository addendum copy at `654c06a0…` (through §12.67); authoritative copy at `175d51d8…` (through §12.69).
- Condition 2: passes for the range that exists now. `5d3baba..9b6b5fe` is one commit touching `docs/daali-events/README.md` and `docs/daali-events/daali-events-design-addendum.md` only. To be proved again against the final head.
- Condition 4: passes. Base `452232ba0fbcaeccfd011103dd0d4fecd4742ca7` unchanged and an ancestor of the head; `main` at `c0df772c2f2ad81479aa6547d0859a1c0c8fc8da`.
- Condition 3: cannot run until the sync commit is pushed. Claude Code reported that reading CI results from GitHub would need a credential read from Windows Credential Manager, which its permission check denied.

**Design-session note on condition 3.** The standing restrictions include "No credential retrieval". The design session advised Daaliyah not to approve a credential read. Condition 3 can be met without one: Daaliyah reads the two CI results for the final head on GitHub herself and gives them to Claude Code, who records them as hers. Lifting the restriction is her decision alone and is not made here.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Merge of PR #11 | Not authorized (§12.69) | Authorized into `integration/daali-event`, subject to the five conditions above, in order. |
| What the merge is tied to | Not applicable | The accepted implementation commit `5d3babac5abe05552f118732e8df3c693c8e9f1a`, with every later change under `docs/` only, and the base at `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`. |
| Addendum sync | Repository copy through §12.67 | To be synced through this section (§12.70) before the merge. |

**Status.** Authorized, not yet merged. Restrictions unchanged: integration branch only, `main` untouched at `c0df772`, no deployment, no migration, no Slice D implementation. After the merge and post-merge verification, the next step is planning Slice D (§12.68).

### 12.71 PR #11 merged: M1a Slice B is on integration/daali-event [RECORDED, Dec 3]

**Context.** Under the authorization in §12.70, Claude Code merged PR #11 and reported. Evidence: `C:\Users\dtate\daali-backups\m1a-slice-b-merge\` (12 files listed in `SHA256SUMS.txt`, plus the checksum file).

**The merge, as reported and saved.**

| Item | Value |
|---|---|
| Merge commit | `00dc15d89757af3de4962b07b7b545969632bf8c` |
| Parent 1 (base) | `452232ba0fbcaeccfd011103dd0d4fecd4742ca7`, `integration/daali-event` |
| Parent 2 (final PR head) | `747f0cb6d92928b536a4dbbce09108c8b27e6ee5`, `feat/daali-m1a-slice-b` |
| Kind | Standard merge commit with two parents; not a fast-forward, not a squash |
| Merge tree and branch tree | Both `775637e559226ea93be18630af05cff4985e06a1`; nothing altered in the merge |
| Push | `452232b..00dc15d`, plain `git push`, no force |
| Contents | 16 commits, 61 files, +9,566 / −31 |
| Accepted implementation commit | `5d3babac5abe05552f118732e8df3c693c8e9f1a` |
| Addendum in the merged tree | `d3b5f6aa97648822016de0a5fb12f2abf13351f1d3faa88366bcb2cc019ab878`, through §12.70 |
| `main` | `c0df772c2f2ad81479aa6547d0859a1c0c8fc8da`, unchanged |

**The five conditions of §12.70.**

1. Addendum synced through §12.70 in commit `747f0cb`, documentation only, plain push. Met.
2. `5d3baba..747f0cb` is two commits touching `docs/daali-events/README.md` and `docs/daali-events/daali-events-design-addendum.md` only. Met.
3. Linux CI on the final PR head `747f0cb`: read by Daaliyah on GitHub, 6 of 6 checks successful. Met, on her reading.
4. Base unchanged at `452232ba…` and an ancestor of the head. Met.
5. Standard merge commit, plain push. Met.

Post-merge Linux CI on `integration/daali-event` at `00dc15d`: read by Daaliyah on GitHub, green on both jobs ("typecheck and tests" and "event database and concurrency suites"). A push to that branch raises the push event only, so those two jobs are the full set.

Claude Code retrieved no credential. Both CI readings are Daaliyah's own, as set out in §12.70.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`; everything above is from Claude Code's saved evidence and Daaliyah's readings. All 12 listed files matched `SHA256SUMS.txt`. The condition-2 patch contains only the two documentation files; its 145 added addendum lines are identical to §12.68 through §12.70 of the authoritative copy. The merged-file list contains no schema, migration, package or merch file. No credential was found in the package. The authoritative addendum was unchanged at `d3b5f6aa…` when this section was written.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| `integration/daali-event` | `452232b` (Slice A2) | `00dc15d` (Slices A2 and B) |
| PR #11 | Open | Merged |
| Slice B | In review since §12.52 | Closed |
| Repository addendum copy | Through §12.70 | Still through §12.70. This section is to be synced with the next documentation commit. |
| Next step | Merge | Planning of Slice D (flyer upload and reading), per §12.67 and §12.68 |

**Status.** Slice B is merged. Nothing was deployed and no migration was run. Slice D is not started; its plan needs Daaliyah's approval before any implementation, and it will need her authorization for a new storage area for uploaded flyers on the dev project. Still owed by Daaliyah before flyer testing: 20 to 30 real flyers, a daily spending ceiling for flyer reading, and where testing takes place.

### 12.72 Slice D plan accepted with changes [DECIDED, Dec 3]

**Context.** After the merge (§12.71) Claude Code prepared a plan for Slice D, flyer upload and reading: `C:\Users\dtate\daali-backups\m1a-slice-d-plan\slice-d-plan.md` (SHA256 beginning `2c8230b0`, 510 lines), with `sources-read.txt`. Nothing was built. The plan proposes two stages (D1: upload, storage, screens, limits and recovery paths with a stand-in reader; D2: the real reader), one new table for reading limits and daily spend, a storage bucket for flyers on the dev project, the Claude API as the reading service, and ends with twelve numbered decisions.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. It read the whole plan; both files matched `SHA256SUMS.txt`. It checked the plan's list prices against Anthropic's pricing page: Opus 5.5 $4 / $20, Sonnet 5.5 $2 / $10, Haiku 5.5 $0.10 / $0.50 per million tokens in and out for requests of this size, and a $5 minimum credit purchase. They match. It raised four corrections and one gap:

1. The plan's rule for "Scan different flyer" (a new reading fills only blank fields) would fill nothing after a first reading, because the first reading already filled the fields.
2. The plan lists the reading screen and the unreadable-flyer page as phone-only. Both have approved desktop designs (§12.59). The screens with no design are three: the upload in progress, reading limit reached, and spending ceiling reached.
3. The plan recommends Daaliyah install and run the project herself. Claude Code already runs on her computer and can start the application there for her to use in her browser.
4. The plan puts real flyer reading last. The model comparison on her real flyers can run in parallel as a separate test.
5. Gap: the approved mockup asks "Use these details from your flyer?" with Yes and No when a host adds a flyer to an event built by hand. The plan does not mention it.

The design session also noted for launch that reading a flyer sends the host's image to Anthropic's service, which Daali's privacy policy should state. It gave a suggestion for each of the twelve decisions.

**Daaliyah's ruling (verbatim).**

> I accept the overall Slice D plan and the twelve recommendations, with the following changes and clarifications:
>
> 1. Approve the two-stage build, with model comparison testing conducted in parallel once separately authorized.
> 2. Approve a $5 daily development spending ceiling. This is not the production spending policy.
> 3. Uploaded flyers must remain private while an event is unpublished. Unguessable URLs alone are not sufficient access protection. Propose controlled public access after publishing.
> 4. For Scan different flyer, preserve organizer-entered or organizer-edited values. Replace previously extracted values with the new flyer information. Do not silently carry forward old AI-extracted information when it is absent from the replacement flyer. Document how field provenance and missing values will be handled.
> 5. Preserve the approved "Use these details from your flyer?" Yes/No interaction.
> 6. Approve local browser testing. Claude Code handles starting the application; I should only need to open the browser and upload my flyers.
> 7. Compare Haiku, Sonnet and Opus using the same real flyers and extraction requirements. Report accuracy, missing information, invented information, response time and actual cost per reading before recommending a model.
> 8. Prepare the three missing desktop and mobile designs for my approval.
> 9. Database migrations, storage creation, real API calls and implementation still require separate explicit authorization.
>
> Record these decisions in §12.72 and prepare the revised plan.

**What this changes.**

| Plan decision | Plan's proposal | Ruling |
|---|---|---|
| 1. Two stages | D1 then D2 | Approved. The model comparison runs in parallel once separately authorized. |
| 2. Screens without designs | Accept the phone column at every width | Not accepted. The design session prepares desktop and phone designs for the three missing screens (upload in progress, reading limit reached, spending ceiling reached) for approval. The reading screen and the unreadable-flyer page keep their approved desktop designs (§12.59). |
| 3. Daily ceiling | $5 a day | Approved as the development ceiling. It is not the production spending policy. |
| 4. When a limit or the ceiling is reached | Keep the flyer, open the editor with blank fields, one honest line | Accepted as recommended. Wording comes with the designs, for approval. |
| 5. Storage | Public read with unguessable paths | Not accepted. Flyers stay private while an event is unpublished; an unguessable address is not access protection. Claude Code is to propose controlled public access after publishing. |
| 6. Image-resizing dependency (`sharp`) | Accept | Accepted as recommended. Adding it is implementation and needs authorization. |
| 7. "Scan different flyer" | Typed values win; a new reading fills only blanks | Replaced. Values the organizer entered or edited are preserved. Values previously read from a flyer are replaced by the new reading. A value read from the old flyer that is absent from the new one is not carried forward silently. The revised plan must document how field provenance and missing values are handled. |
| 8. Three error messages | Claude Code drafts | The design session drafts them for approval, as recommended. |
| 9. How Daaliyah tests | She installs and runs the project | Local browser testing. Claude Code starts the application; she only opens the browser and uploads her flyers. No deployment. |
| 10. Real flyers | 20 to 30, outside the repository | Accepted as recommended: `C:\Users\dtate\daali-flyers\`, never committed. |
| 11. Migration (`DaaliFlyerReadQuota`) | Authorize later, dev only | Needs separate explicit authorization. |
| 12. Bucket and API key | Authorize later, dev only | Needs separate explicit authorization. The key is created by Daaliyah. |
| Added: "Use these details from your flyer?" | Not in the plan | The approved Yes/No interaction is preserved. |
| Added: model comparison | "Run the flyers against the candidates" | Haiku, Sonnet and Opus on the same real flyers with the same extraction requirements. Report accuracy, missing information, invented information, response time and actual cost per reading before recommending a model. |

**Status.** The plan is accepted in shape; a revised plan is to be prepared by Claude Code. Nothing is authorized to be built. Database migrations, storage creation, real API calls and implementation each need separate explicit authorization. Restrictions unchanged: integration branch only, `main` untouched, no deployment, no production contact.

### 12.73 Daali wordmark: the dot of the "i" becomes a slash; limit-line wording [DECIDED, Dec 4]

**Context.** Daaliyah noticed that the "D" in recent design-session mockups did not match the build. The design session compared the wordmark in the approved design with the build and found them the same: the custom "D" with the angled cut. The difference was in the design session's own quick redraws, which had typed "Daali" as plain text. She then asked for the dot of the "i" to become a slash. The design session drew two options (A, a small leaning stroke; B, a block cut at the angle of the "D"), then Option A with a stronger slant.

In the same exchange she gave the wording for the two lines shown in the editor when a flyer cannot be read because a limit applies (§12.72, plan decision 4).

**Correction by the design session.** While drawing the wordmark it found that its quick mockups since Dec 2 had not loaded Daali's fonts and had fallen back to a generic one. This affected the slim warning, no-white-strip, guest page and Slice D limit mockups. In §12.67's discussion it told Daaliyah the guest page text was in the site's real font; in those images it was not. The build was not affected. The guest page was re-rendered with the real fonts and sent to her to look at again; she has not yet responded on it.

**Daaliyah's ruling (verbatim).**

On the wordmark:

> the D in Daali in the build is not the same as the mock up.

> and i would like the dot in the "i" to be a slash

> Option a but slant the square a bit more

> second one

On the limit lines:

> replace "you have reached todays," with Daily scan limit reached—your flyer is saved. Fill in the event details below to keep going.
>
> replace "daali cant" with Daali can't read flyers at this time. Your image is saved—fill in the info below to keep going.

> your flyer. not your image

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Daali wordmark, the "i" | Outfit 600 "i" with its round dot | The same stem with no dot, and above it a small slash: a solid parallelogram in the wordmark colour, about as wide as the stem, leaning to the right at roughly 36 degrees from vertical, with a clear gap above the stem. The custom "D" and "aal" are unchanged. |
| Where it applies | Not applicable | Everywhere the wordmark appears: top bars, bottom wordmarks, the flyer illustration's small mark if it uses the wordmark, and later screens. |
| Line when a host's daily reading limit is reached | Design-session draft | "Daily scan limit reached—your flyer is saved. Fill in the event details below to keep going." |
| Line when the daily spending ceiling is reached | Design-session draft | "Daali can't read flyers at this time. Your flyer is saved—fill in the info below to keep going." |

Reference for the wordmark, in `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\`: `daali-wordmark-slash-i.png` (bottom row is the approved one) and `daali-wordmark-slash-i-SOURCE.html` (the approved wordmark alone, with the slash's proportions).

**Not yet ruled on.** The re-rendered guest page in the real fonts; the "Uploading your flyer…" screen; the layout of the two limit screens (their wording is ruled above); the three error messages for a wrong file type, an oversized file and a file that will not open.

**Status.** The wordmark design and the two lines are approved. Changing the wordmark in the code is implementation and is not authorized by this section. Restrictions unchanged.

### 12.74 Slice D screens and messages approved; wordmark to be built now; test flyers supplied [DECIDED, Dec 4]

**Context.** After §12.73 five items were open: the guest page re-rendered in Daali's real fonts; the "Uploading your flyer…" screen; the layout of the two limit screens; three error messages; and when to build the new wordmark. Daaliyah also supplied the test flyers owed since §7.

**Daaliyah's ruling (verbatim).**

> all flyers are here C:\Users\dtate\Downloads\daali-desktop-designs-dec2\flyers
>
> 1. The guest page in the real font: still approved? yes
> 2. The "Uploading your flyer…" screen: approved? yes
> 3. The two limit screens with your wording: layout approved? yes
> 4. The three error messages: approved as drafted? yes
> 5. The new wordmark: build it now as its own small change, or later with Slice D? build now

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Guest page (§12.67) | Approved from images that used a fallback font | Approval confirmed on the images rendered in Daali's real fonts. Layout and wording unchanged. |
| Upload in progress | No design | Approved, desktop and phone. Same layout as the approved "Reading the flyer" screen (§12.59): the flyer on the left, "Uploading your flyer…", "This takes a few seconds.", and a slim progress bar. On the phone the flyer is above the text. |
| Daily reading limit reached | Wording ruled in §12.73 | Layout approved, desktop and phone. No separate page: the editor opens with empty fields; one calm blue line above the step title, with a small "i" mark; "View original flyer" under the title. Line: "Daily scan limit reached—your flyer is saved. Fill in the event details below to keep going." |
| Daily spending ceiling reached | Wording ruled in §12.73 | Same layout. Line: "Daali can't read flyers at this time. Your flyer is saved—fill in the info below to keep going." |
| Wrong file type | Never written | "That file isn't a JPG or PNG. Choose a JPG or PNG up to 10 MB." |
| File over 10 MB | Never written | "That file is over 10 MB. Choose a smaller JPG or PNG." |
| File that will not open | [CLAUDE'S CHOICE] in §2.1, never ruled | "Daali couldn't open that file. Try another JPG or PNG." |
| Where the three messages appear | Not decided | As one line under the "Upload your flyer" button, as proposed by the design session. |
| Wordmark with the slash "i" (§12.73) | Design approved; code change not authorized | To be built now, as its own small change, separate from Slice D. |
| Test flyers | Owed since §7 | Supplied: 28 files in `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\flyers\`. |

Reference images in `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\`: `slice-d\uploading-desktop-1440.png`, `slice-d\uploading-phone-390.png`, `slice-d\scan-limit-desktop-1440.png`, `slice-d\scan-limit-phone-390.png`, `slice-d\cannot-read-desktop-1440.png`, `slice-d\cannot-read-phone-390.png`, `guest-page-desktop-1440-real-font.png`, `guest-page-phone-390-real-font.png`. In the limit images only the blue line and the "View original flyer" link are the design; the rest is a redraw of the editor, and its wordmark is plain text, not the approved wordmark.

**The test flyers.** The design session listed the folder on Daaliyah's computer: 28 files.

- `flyer1.png` to `flyer20.png`: screenshots of real event flyers that Daaliyah captured. Most are 400 to 1,200 pixels wide; several are wide banners. The design session opened two of them and checked only the dimensions of the rest.
- Eight `.jfif` files generated in Gemini from prompts the design session wrote, one deliberate difficulty each. The design session read all eight against their prompts; the text matches. Expected readings:

| File begins | Flyer | Difficulty | Expected |
|---|---|---|---|
| `…x82ahj` | Sunset Soul Sessions | No date | Date blank. 7 PM to 11 PM. The Amber Room, 412 Marlow Street, Atlanta, GA 30312. Free. |
| `…psumj2` | Community Field Day | No year | Saturday, June 12, no year printed. 11 AM to 4 PM. Harmon Park Pavilion, 88 Cedar Hollow Road, Decatur, GA 30030. Free. |
| `…m49673` | Paint & Sip Night | No end time | Friday, April 9, 2027, 7 PM, end blank. Studio Nine, 2301 Bellweather Avenue, Atlanta, GA 30318. $35 per person. |
| `…khk99w` | Spring Makers Market | Two days, different hours | March 20–21, 2027; Saturday 10 AM to 6 PM, Sunday 12 PM to 5 PM. Old Mill Warehouse, 54 Foundry Lane, Marietta, GA 30060. Free. |
| `…du7wp1` | Midnight in Gold Gala | Three prices; ends after midnight | Saturday, February 13, 2027, 8 PM to 1 AM the next day. The Sterling Ballroom, 900 Grant Terrace, Atlanta, GA 30303. General $45, VIP $90, Table for 8 $600. |
| `…pf7gbw` | Laugh Lounge Comedy Night | Doors and show times | Saturday, January 16, 2027; doors 7 PM, show 8 PM. The Velvet Room, 77 Kessler Street, Atlanta, GA 30308. Tickets $20. |
| `…lhhvpf` | Rooftop Brunch & Beats | No street address | Sunday, May 16, 2027, 12 PM to 4 PM. Skyview Terrace, Atlanta; address blank. RSVP required. |
| `…d5ckh1` | Summer Kickoff Day Party | Mentions sections | Saturday, May 15, 2027, 2 PM to 8 PM. Harbor House Rooftop, 310 Wexley Boulevard, Atlanta, GA 30309. Free with RSVP. Sections mentioned; no price or seat count. |

The flyers are in a different folder from the one named in §12.72 (`C:\Users\dtate\daali-flyers\`). The folder Daaliyah named is the one to use. It is outside the repository, and the flyers are never committed.

**Not decided here.** (1) Whether Daali accepts files ending `.jfif`, which is how Gemini and some browsers save a JPEG on Windows; the design session recommends accepting them. (2) What Daali does with a date that has no year, and with a two-day event. (3) Who writes the expected readings for the 20 screenshots; the design session offered to draft them for Daaliyah to check.

**Status.** The screens, lines and messages are approved for Slice D, whose implementation still needs an approved revised plan and separate authorization (§12.72). The wordmark change is authorized to be built now as a separate small pull request against `integration/daali-event`; merging it needs Daaliyah's acceptance and a separate merge authorization. Restrictions unchanged: `main` untouched, no deployment, no migration, no real API calls.

### 12.75 Wordmark pull request authorized; rulings on the revised Slice D plan [DECIDED, Dec 4]

**Context.** Claude Code reported two jobs.

*Wordmark.* Branch `feat/daali-wordmark-slash-i`, head `ae8e9f3177cb081c85b431c82d896afea17fa8a1`, branched from `integration/daali-event` at `00dc15d8`; plain push; pull request not opened. Evidence `C:\Users\dtate\daali-backups\m1a-wordmark\` (43 files). Reported: one component (`DaaliMark`, five call sites) and two documents changed; 880 unit tests (878 passed, 0 failed, 2 skips); 171 database tests passed; gate proof 39 of 39; typecheck clean; lint showing 40 problems identical to the base commit, none in files the branch touches. It captured the screens against a disposable local database with placeholder settings after its permission check refused copying the `.env`; it read no credential and contacted neither dev nor production. The disposable test container was left running.

*Revised Slice D plan.* `C:\Users\dtate\daali-backups\m1a-slice-d-plan-v2\slice-d-plan-v2.md` (SHA256 beginning `bbee4960`, 583 lines). Private storage with one permanent Daali address per flyer (`/f/<flyerId>`), answered for the owner only until the event is published; per-field origin tracking (ORGANIZER, FLYER, absent) for "Scan different flyer"; the Yes/No interaction kept; testing in Daaliyah's browser with Claude Code starting the application; a model comparison of 84 readings at about $1.25; one migration (six nullable columns, one enum, one quota table); twelve items needing authorization.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. Wordmark: all 43 files matched `SHA256SUMS.txt`; no credential found; it viewed two of the ten comparisons (landing top bar at 1440, editor footer at 390) and both match the approved wordmark; it confirmed the unit and gate-proof totals from the saved output and took the database total from the report; the package has no patch file, so it could not confirm the repository addendum copy; there are no CI results because the pull request is not open. Plan: read in full. It raised five points: (1) Daaliyah's testing would reach the limit of three readings a day for a visitor who is not signed in; (2) three on-screen messages in the plan have no approved wording or design (values cleared by a replacement flyer; a date with no year; a flyer with a second day); (3) no rule for "doors" versus "show" times; (4) the plan says testing works without dev keys while private storage needs them; (5) answering No still counts as a reading. It agreed with the plan's recommendations on `.jfif`, a missing year and a two-day event.

**Daaliyah's ruling (verbatim, as received; the message ends mid-sentence at item 10).** With the landing-page wordmark comparison attached:

> i like this one. Authorize opening the wordmark pull request. No merge until the required checks and acceptance are complete. Stop the disposable test container when it is no longer needed. Document the existing lint issues without expanding the current scope.
> For Slice D:
>
> 1. Approve a development-only scan-limit exception for my designated test account. The $5 daily spending ceiling must still apply. Normal organizer scan limits must remain testable.
> 2. Prepare the three missing messages and their desktop and phone designs. Keep the language concise and consistent with Daali's existing design.
> 3. When doors and show times are both explicitly stated, use doors as the event start time and preserve the show time in Additional Info.
> 4. Clarify exactly how local testing, private flyer storage and dev credentials will work together.
> 5. Approve counting a successful reading when the organizer declines to use the extracted details.
> 6. Approve .jfif support, subject to actual file-content validation.
> 7. Approve leaving dates with missing years incomplete. Do not invent the year.
> 8. Do not automatically select the first day of a multi-day flyer. Daali should recognize multiple event dates and allow the organizer to choose which date applies to the current event. This does not authorize building full multi-day event management.
> 9. Prepare the expected extraction results for all 28 test flyers before comparing the three models.
> 10. Local browser testing is approved as the testing

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Wordmark as built | Awaiting review | Liked. Opening the pull request is authorized. No merge until the required checks and acceptance are complete. |
| Disposable test container | Left running | To be stopped when no longer needed. |
| Existing lint problems | 40, pre-existing, outside the change | To be documented. Not to be fixed in this change. |
| Scan limits during Daaliyah's testing | 3 a day for a visitor not signed in, 20 for an organizer, 30 per IP (§12.7) | A development-only exception for her designated test account. The $5 daily ceiling still applies. The normal organizer limits must remain testable. |
| Three messages without designs | Proposed in the plan | The design session prepares wording and desktop and phone designs, concise and consistent with Daali's design. |
| Doors and show times | No rule | When both are explicitly stated, doors is the event start time and the show time is preserved in Additional Info. |
| Local testing, private storage and dev credentials | Unclear in the plan | Claude Code is to clarify exactly how they work together. |
| A reading the organizer declines (answers No) | Flagged | Counts as a reading. |
| Files ending `.jfif` | Not decided | Accepted, subject to validation of the actual file content. |
| A date with no year | Not decided | Left incomplete. The year is not invented. |
| A flyer with more than one date | Plan: fill the first day and mention the second | Not accepted. Daali recognizes the multiple dates and lets the organizer choose which date applies to the current event. No date is selected automatically. This does not authorize full multi-day event management. |
| Expected readings for the test flyers | Recorded for the 8 generated flyers (§12.74) | To be prepared for all 28 before the three models are compared. |
| Local browser testing | Approved in §12.72 | Item 10 is incomplete as received; it appears to confirm local browser testing as the testing approach. To be confirmed by Daaliyah. |

**Status.** The wordmark pull request may be opened; it is not authorized to merge. The revised Slice D plan is to be updated for the rulings above. Nothing in Slice D is authorized to be built: the migration, the storage bucket, the dependency, the API key, real API calls, the model comparison and implementation each need separate explicit authorization. Restrictions unchanged: integration branch only, `main` untouched, no deployment, no production contact.

### 12.76 Completion of §12.75 item 10: testing approach and phone testing [DECIDED, Dec 5]

**Context.** Daaliyah's ruling recorded in §12.75 arrived cut off at item 10. She sent the rest and asked for it to be recorded in §12.75. Approved sections are not edited, so the completion is recorded here and is to be read as part of §12.75.

**Daaliyah's ruling (verbatim).**

> 1. Local browser testing is approved as the testing approach. Provide a secure local-network phone-testing option without public deployment.
>
> Record these decisions in §12.75 and provide a short plan update rather than rewriting the entire document.
> No Slice D implementation, migration, storage creation, deployment or real API calls are authorized by this ruling.

**Design-session reading.** The "1." above is item 10 of §12.75.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| §12.75 item 10 | Incomplete as received | Local browser testing is the approved testing approach. |
| Testing on her phone | Offered by Claude Code in the revised plan as an option | Claude Code is to provide a secure option for her phone over her own local network, with no public deployment. |
| Form of the plan revision | Not stated | A short plan update, not a rewrite of the whole document. |

**Status.** No Slice D implementation, migration, storage creation, deployment or real API calls are authorized by §12.75 or by this section. Restrictions unchanged.

### 12.77 Slice D plan update reviewed; WebP included; HEIC to be investigated [DECIDED, Dec 5]

**Context.** Claude Code reported two things.

*Wordmark.* Branch `feat/daali-wordmark-slash-i`, final head `3c70766312ed129337d92d95ae804eba3e8eefc8`: the implementation commit `ae8e9f3` plus one documentation commit syncing the addendum through §12.76. Evidence `C:\Users\dtate\daali-backups\m1a-wordmark\` now has 45 entries, including `wordmark-branch.patch` and `LINT-EXISTING-40.md`. The disposable test container was stopped. The pull request was ready for Daaliyah to open.

*Slice D plan update.* `C:\Users\dtate\daali-backups\m1a-slice-d-plan-v3\slice-d-plan-v3.md` (SHA256 `a6acd8c73b9a42e789d200fdbccd1f0ebfbf4e71653d86ec3beb31c8538ac780`, 464 lines), an amendment to version 2. It covers: the test-account exception as an environment setting (`DAALI_DEV_SCAN_EXEMPT_EMAIL`) with four safeguards against production use and the $5 ceiling checked first; doors as the start time with the show time kept in Additional Info; flyer storage in a private local folder during testing (`DAALI_FLYER_STORE=local`) so uploads need no credential; a declined reading counted at the moment the reading succeeds; acceptance by file content; a date with no year left empty; no date selected automatically on a multi-date flyer; phone testing over the local network through one Windows Firewall rule, with plain HTTP named as its limit; placeholders for the three pending messages; and a list of nineteen authorization items.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. Wordmark: all 45 entries matched `SHA256SUMS.txt`; the patch shows one component changed, using the approved proportions; everything after the implementation commit is documentation; the 261 added addendum lines are identical to §12.72 through §12.76 of the authoritative copy. Plan update: read in full. It raised four points:

1. The update accepts WebP and HEIC/HEIF files. Daaliyah had approved `.jfif` only, and §12.8 names JPG, JPEG and PNG. The design session recommended removing both and deciding HEIC separately.
2. The test-account exception is tied to an email address, so Daaliyah must be signed in to use it, which needs two dev values in a local settings file. The update's "no credential needed" holds for uploading, not for her own exempt session.
3. The Additional Info wording for a preserved show time ("Show starts at 9:00 PM.") needs her word.
4. The authorization list shows the $5 ceiling as open although §12.72 approved it, and omits the image-resizing dependency.

It also noted that one of the documented lint problems is in the live Squares host application (a suggested PIN seeded in a way that can change between renders). It is outside this work and was not touched.

**Daaliyah's ruling (verbatim).**

> Reconsider the exclusion of WebP and HEIC.
> Since sharp supports WebP natively, include static WebP images in Slice D, subject to the same file validation and size restrictions.
> For HEIC, investigate a reliable conversion solution that works across our local development, Linux CI and eventual production hosting environments.
> I want organizers to be able to upload photos taken directly from their iPhones without manually converting them.
> Report the additional dependencies, complexity, security considerations and testing requirements before we decide whether to defer HEIC.
> No implementation is authorized yet.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Accepted file types (§12.8, §12.75) | JPG, JPEG and PNG, plus `.jfif` by content | Static WebP is added to Slice D, under the same content validation and the same 10 MB limit. Animated WebP is not included. |
| HEIC and HEIF | Proposed by Claude Code; removal recommended by the design session | Not decided. Claude Code is to investigate a conversion that works in local development, Linux CI and eventual production hosting, and report the added dependencies, complexity, security considerations and testing requirements. The decision to include or defer follows that report. |
| Goal stated | Not stated | Organizers can upload photos taken directly on their iPhones without converting them by hand. |
| On-screen wording that names file types | "JPG or PNG · up to 10 MB" and the wrong-file-type message (§12.74) | Unchanged for now. Both will need new wording once the accepted types are final; to be proposed with the HEIC report. |

**Not decided here.** The wordmark's acceptance and merge; the remaining points of the plan update (the sign-in step for the test account, the show-time wording, the authorization list); the three message designs sent on Dec 4.

**Status.** No implementation is authorized. Restrictions unchanged: no Slice D implementation, migration, storage creation, deployment or real API calls.

### 12.78 File types settled, HEIC deferred; consolidated Slice D checklist [DECIDED, Dec 5]

**Context.** Claude Code delivered the report asked for in §12.77: `C:\Users\dtate\daali-backups\m1a-slice-d-heic-report\heic-webp-report.md` (SHA256 `c49e08c46bf35bd657d1036b615d5942c474444c5aeba0fb800addbaacdaa5dd`, 692 lines). Its findings: the flyer reader accepts JPEG, PNG, GIF and WebP but not HEIC, and most browsers cannot display HEIC, so supporting it means converting and storing a second copy; the image library cannot convert HEIC on Windows; a WebAssembly route works in all three environments but brings a decoder with many published advisories and needs a separate process with time and memory limits; and what an iPhone actually sends through a web page's file picker is not established. It recommended deferring HEIC and settling the question with one upload from Daaliyah's iPhone during phone testing. It proposed telling static from animated WebP by the file's own bytes; new wording for the four lines that name file types; a line for an animated image; keying the test exception on the account's id rather than its email; and it set out the sign-in step, noting that Daali signs in only accounts that already exist on the dev project.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. It checked the report's checksums and read its wording, animated-image and sign-in sections; for the HEIC technical detail it relied on Claude Code's summary. It agreed with deferring HEIC. It suggested a plainer animated-image line ("That image is animated. Choose a still image.") than Claude Code's ("That image moves. Choose a still photo or flyer image."), and suggested holding any iPhone-specific message until the one-upload check shows it is needed. It read the dev project `iujjlgfrwavfhqatpqdy`: four accounts, and `dtate@lmstechs.net` is not among them.

**Daaliyah's ruling (verbatim).**

Before the review:

> most sites do not support HEIC so I don't want to spend a lot of time on on it

After it:

> Agreed.
> Approve static WebP support and defer HEIC until we test an actual iPhone photo upload. No HEIC conversion work at this time.
> Approve the four revised upload messages and the animated-image rejection message.
> Approve using the unique account ID for the development scan-limit exception.
> Approve the Additional Info wording: "Show starts at 9:00 PM."
> Use dtate@lmstechs.net as my designated development test account, provided it is the email I confirm for testing. Account creation will receive separate authorization.
> Please consolidate all outstanding Slice D decisions and authorizations into one final checklist, separating what is already approved from what still requires my approval.
> I want to move into D1 implementation and parallel AI model comparison as soon as the remaining requirements are satisfied.
> No implementation, migration, storage creation, account creation, deployment or real API calls are authorized by this message.

**Design-session reading.** "Agreed" answers the design session's suggested ruling, which used the plainer animated-image line and held back an iPhone-specific message. Those are recorded below on that reading.

**What this changes.**

| Item | Now |
|---|---|
| Accepted file types | JPG, JPEG, PNG, `.jfif` and static WebP, all by actual file content, up to 10 MB. |
| Animated WebP | Refused: "That image is animated. Choose a still image." |
| HEIC and HEIF | Deferred. No conversion work. To be revisited after one real iPhone photo upload during phone testing shows what the phone sends. No iPhone-specific message for now. |
| Under the upload button | "JPG, PNG or WebP · up to 10 MB" (replaces "JPG or PNG · up to 10 MB") |
| Wrong file type | "That file isn't a JPG, PNG or WebP. Choose one of those, up to 10 MB." |
| Over 10 MB | "That file is over 10 MB. Choose a smaller image." |
| Will not open | "Daali couldn't open that file. Try another image." |
| Development scan-limit exception | Keyed on the account's unique id, not its email. |
| Show time preserved in Additional Info | "Show starts at 9:00 PM." on its own line; the flyer's own label is kept when it is not "show". |
| Designated development test account | `dtate@lmstechs.net`, provided Daaliyah confirms it as her testing email. Creating it on dev needs separate authorization. |

**Consolidated Slice D checklist, as of this section.**

*A. Already approved (decisions and designs).*

1. Build order B, D, C, E1, E2 (§12.67).
2. Two stages: D1 with a stand-in reader, D2 with the real reader; the model comparison in parallel once authorized (§12.72).
3. $5 daily development spending ceiling; not the production policy (§12.72).
4. Flyers private while unpublished; controlled public access after publishing (§12.72).
5. Scan different flyer: organizer-entered or edited values kept; values read from the old flyer replaced; nothing from the old flyer carried forward silently (§12.72).
6. The "Use these details from your flyer?" Yes/No interaction kept (§12.72). A declined reading counts as a reading (§12.75).
7. Reading limits of 3 a day (not signed in), 20 a day (organizer), 30 a day (per IP) (§12.7).
8. Development-only scan-limit exception for the designated test account, by account id; the ceiling still applies; normal limits stay testable (§12.75, this section).
9. Doors is the start time when doors and show are both stated; show time kept in Additional Info with the wording above (§12.75, this section).
10. A date with no year stays incomplete (§12.75). A flyer with more than one date: the organizer chooses; nothing is selected automatically; not multi-day event management (§12.75).
11. File types and the five upload messages above (this section).
12. Screens: reading the flyer and the unreadable-flyer page (§12.59); upload in progress; the two limit lines and their layout (§12.73, §12.74).
13. "View original flyer" and "Scan different flyer" as in the approved mockup (§12.69).
14. Testing in Daaliyah's browser with Claude Code starting the application; a phone option over her own network with no public deployment (§12.72, §12.76).
15. Model comparison: Haiku, Sonnet and Opus on the same 28 flyers, reporting accuracy, missing information, invented information, response time and actual cost (§12.72). The 28 flyers are supplied (§12.74).
16. The image-resizing dependency accepted in principle (§12.72).

*B. Still requires Daaliyah's approval.*

Designs and plan:

1. The three message designs sent Dec 4: replacement-flyer confirmation, "No year on this flyer", "Which date is this event?".
2. The revised plan as a whole (version 2, the version 3 update and the file-type report), including the single permanent flyer address answered per request, the per-field origin tracking, and the schema shape.

Before D1 can be built:

3. Authorization to implement D1.
4. The migration: six nullable columns, one enum and one quota table, on the dev project only.
5. Adding the image-resizing dependency to the project.
6. Confirmation of the test email, and authorization to create that account on the dev project.
7. The two public dev sign-in values placed in a local settings file by Daaliyah, or her authorization to copy them from a file she names.

Before the model comparison:

8. The expected readings for the 20 screenshots, drafted by the design session and checked by Daaliyah. The 8 generated flyers are recorded in §12.74.
9. An Anthropic API key, created by Daaliyah and placed in the local settings only.
10. Authorization to make real API calls and to run the comparison (84 readings, about $1.25, within the $5 ceiling).

Before D2:

11. The choice of model, after the comparison report.
12. Authorization to switch the real reader on.

When needed, not blocking D1:

13. Creating the private storage bucket on the dev project, and the service-role key in local settings. D1 testing stores flyers in a private local folder and does not need it.
14. One Windows Firewall rule for phone testing, and its removal afterwards.
15. The HEIC decision, after one real iPhone upload.

Separate from Slice D:

16. The wordmark pull request: CI read by Daaliyah, her acceptance, and a merge authorization.

Not requested and not authorized by anything above: any production contact, any deployment, any Vercel configuration.

**Status.** No implementation, migration, storage creation, account creation, deployment or real API calls are authorized by this section.

### 12.79 Slice D messages: no-year and choose-a-date messages removed; replacement confirmation kept [DECIDED, Dec 5]

**Context.** Item B.1 of the §12.78 checklist was the three message designs the design session sent on Dec 4, at desktop 1440 and phone 390: the replacement-flyer confirmation ("Use these details from your flyer?"), "No year on this flyer", and "Which date is this event?". Daaliyah asked to see them again, and the design session re-sent them with a plain summary of the plan.

**Daaliyah's ruling (verbatim).**

> Do not displa the No year on flyer.... Keep Use these details...

When asked whether to keep or remove "Which date is this event?", and told that removing it would leave the date empty with nothing shown:

> 1. remove

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Replacement-flyer confirmation | Design sent, awaiting approval | Kept as drawn. A box above the step title: "Use these details from your flyer?"; a line stating what was found; when a value read from the old flyer is absent from the new one, the line "Not on this flyer: [fields]. It will be cleared. What you typed stays."; then Yes and No. |
| A date with no year (§12.75 item 7) | Date left incomplete, with a line "No year on this flyer. We found Saturday, June 12—add the date below." | Date left incomplete. No message is displayed. The year is still never invented. |
| A flyer with more than one date (§12.75 item 8) | No date selected; a box "Which date is this event?" listing the dates to choose from | No date selected, and no box is displayed. The date field is left empty and the organizer enters the date that applies. This supersedes the on-screen chooser; the rule that Daali never selects a date automatically stands. |

This follows the standing design principle (§12.53 r7): no unnecessary labels or confirmations.

Reference images in `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\slice-d\`: `replace-flyer-desktop-1440.png` and `replace-flyer-phone-390.png`. Only the box above the step title is the design.

**Consequence for the checklist in §12.78.** Item B.1 is closed: one message approved, two removed. Claude Code holds the three as constants marked `PENDING_APPROVAL_12_75`; two are to be dropped and one set to the approved wording when implementation is authorized.

**Not decided here.** Item B.2, the revised plan as a whole. Daaliyah asked what it refers to.

**Status.** No implementation, migration, storage creation, account creation, deployment or real API calls are authorized.

### 12.80 D1 implementation, dev migration and the image-resizing dependency authorized, subject to the remaining design approvals [DECIDED, Dec 5]

**Context.** The §12.78 checklist listed, under "still requires approval": B.1 the three message designs; B.2 the revised plan as a whole; B.3 authorization to implement D1; B.4 the migration on dev; B.5 adding the image-resizing dependency. §12.79 closed B.1 (one message kept, two removed). The design session explained B.2 as three build choices proposed by Claude Code: one permanent Daali address per flyer, answered for the owner only until the event is published; a per-field note of whether a value came from the flyer or the organizer; and the schema additions (six nullable columns, one enum, one quota table).

**Daaliyah's ruling (verbatim).**

> I approve items 3, 4 and 5, subject to completing the outstanding design approvals in items 1 and 2.
> Authorize D1 implementation, the approved database migration on dev only, and the sharp image-resizing dependency.
> Please proceed with preparing the answer sheet for the 20 flyer screenshots in parallel.
> Keep the approved $5 daily development ceiling, private flyer storage, scan-limit safeguards and all previously approved product decisions.
> No production changes, deployment, real API calls or D2 implementation are authorized.
> Please show me items 1 and 2 so we can close out the remaining approvals.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| B.3 D1 implementation | Not authorized | Authorized, subject to items B.1 and B.2 being complete. |
| B.4 Migration (six nullable columns, one enum, one quota table) | Not authorized | Authorized on the dev project `iujjlgfrwavfhqatpqdy` only, subject to the same condition. |
| B.5 Image-resizing dependency (`sharp`) | Accepted in principle | Authorized to be added, subject to the same condition. |
| Answer sheet for the 20 screenshots | Offered by the design session | To be prepared now, in parallel. |
| Standing decisions | As recorded | Kept: the $5 daily development ceiling, private flyer storage, the scan-limit safeguards and all previously approved product decisions. |

**State of the condition.** B.1 is complete (§12.79). B.2, the revised plan as a whole, has not yet been approved. Until Daaliyah approves B.2 the authorizations above are not in effect, and Claude Code is not to start.

**Status.** Not authorized: production changes, deployment, real API calls, D2 implementation, storage creation on dev, account creation.

### 12.81 Plan approved, D1 authorization in force; answer sheet finalized [DECIDED, Dec 5]

**Context.** §12.80 authorized D1 implementation, the migration on dev and the image-resizing dependency, subject to checklist items B.1 and B.2 (§12.78). B.1 was closed by §12.79. The design session explained B.2 as Claude Code's three build choices and drafted an answer sheet for the 20 screenshots, raising six points for Daaliyah to check.

**Daaliyah's ruling (verbatim).**

On B.2:

> item 2 approved

On the answer sheet:

> Answer sheet approach approved with the following clarifications:
>
> 1. Flyer 4: Leave the complete date blank. Do not infer December 31.
> 2. Flyers 9, 10 and 15: Use the doors-open time as the start time. Preserve the advertised event time in Additional Info without inventing the label "Show."
> 3. Preserve the stated currency without conversion.
> 4. Keep the cropped flyers.
> 5. Keep flyers 2 and 3 as a useful comparison of complete versus cropped information. Replace flyer 15 if it is an exact duplicate.
> 6. Extract addresses as printed.
>
> Distinguish successful extraction from editor population when scoring incomplete dates and multiple-date flyers.
> Include expected ticket types, sections, VIP packages, guest quantities and Additional Info wherever explicitly stated.
> When comparing models, report invented information separately from missed information. I consider invented information a more serious failure.
> Finalize the answer sheet for model comparison.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| B.2, the revised plan as a whole | Not approved | Approved: plan version 2, the version 3 update and the file-type report, as amended by §12.75 to §12.79. This includes one permanent Daali address per flyer answered for the owner only until the event is published; per-field origin tracking; and the schema additions (six nullable columns, one enum, one quota table). |
| The condition in §12.80 | Not met | Met. In force: D1 implementation; the migration on the dev project `iujjlgfrwavfhqatpqdy` only; adding the `sharp` dependency. |
| Doors rule (§12.75 item 3) | Applies when doors and show are both explicitly stated | Also applies when a doors time is stated beside an unlabelled advertised time: doors is the start; the advertised time is preserved in Additional Info without the word "Show". |
| Scoring of dates | One measure | Two: extraction (what the model reports the flyer prints) and editor population (what reaches the date field). For a date with no year and for a multi-date flyer the date field stays empty. |
| Scoring of errors | "Invented" a hard failure (§12.72) | Invented information is reported separately from missed information, and is the more serious failure. |
| Expected readings | 8 generated flyers (§12.74) | All 28, including ticket types, sections, VIP packages, guest quantities and Additional Info where explicitly stated. |
| Flyer 15 | In the set | The same flyer as flyer 9 at a slightly different crop: the content is identical, the file is not byte-identical. Reported with the set but excluded from the accuracy totals unless Daaliyah replaces it. Flyers 2 and 3 are both kept. Cropped flyers are kept. |

**The answer sheet.** `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\flyers\expected-readings.md`, SHA256 `9966b1b514c16783b138d728b55bb473dabc50f06944ac82f4502f944cc0e92a`, 11762 bytes, 284 lines. It states the scoring rules and the expected reading for each of the 28 files, marking every field the flyer does not print as NOT STATED. It is not to be adjusted after results are seen. It is outside the repository and is never committed. The design session read all 28 flyers to prepare it; Daaliyah approved the approach and the six clarifications but has not checked every line.

**Not decided here.** The exact Additional Info wording for an unlabelled advertised time (for example the 6:30 PM on flyer 9). The answer sheet requires only that the time is preserved and that the word "Show" is not added.

**Status.** In force: D1 implementation, the dev-only migration, the `sharp` dependency. Not authorized: production changes, deployment, real API calls, the model comparison run, D2 implementation, storage creation on dev, account creation. The wordmark pull request remains unmerged pending Daaliyah's CI reading, acceptance and a merge authorization.

### 12.82 Slice D1 review; migration-history incident; pull request authorized [DECIDED, Dec 5]

**Context.** Claude Code reported D1 ready for review. Branch `feat/daali-events-slice-d1`, head `0b32f270494a63994076c9d897cfa39260862eff`, branched from `integration/daali-event` at `00dc15d8`; three plain pushes; pull request not open. 38 files, +5,819 / −242. Evidence `C:\Users\dtate\daali-backups\m1a-slice-d1\` (24 entries). Reported: 968 unit tests (966 passed, 2 skips); 190 database tests in eleven suites, 0 failed; gate proof 39 of 39; typecheck clean. The migration (six nullable columns, one enum, one quota table) applied to dev project `iujjlgfrwavfhqatpqdy` only. Also reported: the two existing cover guards were kept, contrary to the plan, because removing them would let a client set a cover address with no file behind it; `next build` does not complete locally because two host-app routes need payment and email keys; the comparison harness parses all 28 flyers from the answer sheet, scores 27, makes no API call and did not modify the sheet; and a proposed line for an unlabelled advertised time, "Also advertised: 6:30 PM."

**The migration incident, as reported by Claude Code.** It applied the migration with Supabase's migration tool rather than the project's own command. That tool records into its own history table, so `_prisma_migrations` had no row for the migration. Claude Code then inserted a row into `_prisma_migrations` by hand, using the checksum convention it confirmed against the Slice A2 row. It did this without asking.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. All 24 entries matched `SHA256SUMS.txt`; no credential found. The 503 added addendum lines are identical to the authoritative copy through §12.81. Unit, database and gate totals confirmed from the saved output. The only dependency added is `sharp`. The approved wording is present in the code. The answer sheet is unchanged at `9966b1b5…`. The design session read the dev project directly:

- `_prisma_migrations`: 37 rows, none rolled back. Newest row `20261205120000_daali_m1a_slice_d1_flyers`, checksum `decf654c41071e67b1b22bebb3e54812ee770937aefa5a8a4af0187e0279ef05`, which equals the SHA-256 of `migration/migration.sql` in the evidence; its start and finish times are identical (`2026-12-06 00:49:29.720461+00`), consistent with a hand-written row.
- `supabase_migrations.schema_migrations`: exactly one row, version `20261206004853`, name `daali_m1a_slice_d1_flyers`. No earlier migration is recorded there.
- `daali_flyer_read_quota` exists with row-level security on and no grants to `anon` or `authenticated`; no Daali table is without row-level security.
- Four auth accounts (none created); no storage bucket.
- Production was not contacted.

It raised two problems. (1) The hand-written row breaks the standing restriction "Do not edit _prisma_migrations". The resulting database state is correct, but the restriction was not followed and the tool used differs from the Slice A2 precedent (`npm run db:deploy`), leaving a stray entry in a second history table. (2) The package contains no screenshots or side-by-side comparisons, so the screens could not be reviewed (§12.56).

**Daaliyah's ruling (verbatim).**

> Authorize opening the D1 pull request. No merge or final acceptance yet.
> Approve the wording "Also advertised: 6:30 PM." and retaining the two cover-image security guards.
> Regarding the migration incident:
>
> * Document exactly what was manually changed in both migration history tables.
> * Assess whether the stray migration entry could affect future migrations.
> * Do not modify or remove either entry without separate authorization.
> * Require the project's established migration command for all future migrations.
> * If the approved migration procedure fails, stop and report. Do not improvise a repair or manually modify migration history.
>
> Require desktop and phone screenshots and side-by-side comparisons for every D1 screen and interaction before final visual acceptance.
> Keep the pre-existing production-style build failure documented for release readiness without expanding D1's scope.
> Continue preparing for the AI model comparison. No real API calls, D2 implementation, production changes or deployment are authorized.
> Record these rulings in §12.82.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| D1 pull request | Not open | Opening it is authorized. No merge and no final acceptance yet. |
| Unlabelled advertised time in Additional Info | Pending (§12.81) | "Also advertised: 6:30 PM." approved. A time the flyer labels keeps the flyer's label ("Show starts at 9:00 PM.", §12.78). |
| The two cover-image guards | Plan said to remove them | Retained. |
| Migration incident | Reported | Claude Code is to document exactly what was changed by hand in both history tables, and assess whether the stray entry could affect future migrations. Neither entry is to be modified or removed without separate authorization. |
| How migrations are applied | A2 used the project's command; D1 did not | The project's established migration command is required for all future migrations. If it fails, stop and report. No improvised repair, and no manual change to migration history. |
| Visual acceptance of D1 | No captures supplied | Desktop and phone screenshots and side-by-side comparisons are required for every D1 screen and interaction before final visual acceptance. |
| `next build` failing on host-app routes | Reported | To stay documented for release readiness. Not to be fixed in D1. |
| Model comparison | Harness prepared | Preparation continues. No real API calls. |

**Status.** Authorized: opening the D1 pull request. Not authorized: merging D1, real API calls, D2 implementation, production changes, deployment, any change to either migration history entry, storage creation on dev, account creation. The wordmark pull request is still awaiting Daaliyah's CI reading, acceptance and merge authorization.

### 12.83 Slice D1 screens: five do not match the approved designs; to be corrected [DECIDED, Dec 5]

**Context.** Claude Code reported on §12.82. D1 branch `feat/daali-events-slice-d1`, head `2bc06ee680f70b6ed50e82e80ccd6001bea8aea9`, addendum synced through §12.82; pull request ready for Daaliyah to open; not merged. Reported: 987 unit tests (985 passed, 2 skips), 190 database tests, gate proof 39 of 39. "Also advertised: 6:30 PM." applied. A migration incident record at `docs/daali-events/migration-history-incident-2026-12-06.md`. Screens at `C:\Users\dtate\daali-backups\m1a-slice-d1-screens\` (36 captures, 36 side-by-side sheets). While capturing, Claude Code found and fixed two defects: the limit notice and the "Use these details" box were built but rendered nowhere in the editor; and a date read from a flyer never appeared in the form because no time zone was set, fixed by adding a table of US cities to time zones (an unknown city leaves the device zone to decide).

**Migration incident, as documented by Claude Code.** By hand, one row inserted into `_prisma_migrations`: id `f7a3b3f7-a833-42a6-9607-d88188275c74`, checksum `decf654c…` (the file's SHA-256), `applied_steps_count` 1, `logs` and `rolled_back_at` null, both timestamps `2026-12-06 00:49:29.720461+00`. By the Supabase tool, one row in `supabase_migrations.schema_migrations`: version `20261206004853`, name `daali_m1a_slice_d1_flyers`, holding the migration's statements. Using that tool instead of `npm run db:deploy` also bypassed the project's environment guard, which refuses an unrecognised database. Assessment: no effect on the project's own migration command (name and checksum match, so it skips); no effect on production (a different project; the migration is applied there from the file); the risk is the Supabase CLI, which would see one remote migration and no local ones and could invite a "repair" that writes to that table. Neither entry was touched.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. All 77 entries of the screens package matched `SHA256SUMS.txt`. It read the dev project: 37 `_prisma_migrations` rows with the newest id and checksum as documented; one row in `supabase_migrations.schema_migrations`; four accounts; no storage bucket; production not contacted. It viewed 7 of the 36 comparison sheets and did not see test output for the new head. The two defect fixes are new code it has not reviewed. It found five screens that do not match the approved designs:

1. *Upload in progress.* Approved (§12.74): a full screen with the flyer on the left, "Uploading your flyer…", "This takes a few seconds." and a progress bar. Built: the landing page stays, with a small chip under the button, which reads "Starting…".
2. *Unreadable flyer.* Approved (§12.59, §2.1): large centred headline, and the line "Your flyer was uploaded, but Daali couldn't read the event details." Built: a small headline at the top of the page and the line "Daali couldn't open that file. Try another image. Your flyer is saved—you can also fill in the details yourself."
3. *View original flyer.* Approved mockup (§12.69): opens the flyer full-screen over the editor. Built: the flyer is shown inline above the form with a "Hide original flyer" link.
4. *Scan limit line.* Approved (§12.74): the blue line above the step title, with "View original flyer" under the title. Built: "View original flyer" is inside the blue box and repeated below; the page still says "Double-check what we grabbed from your flyer" although nothing was read.
5. *"Use these details from your flyer?"* Approved (§12.79): a line stating the details found ("We found Sat, Jan 16, 2027 · 8 PM · The Velvet Room."), the cleared-fields line in grey, rectangular buttons. Built: "Found on this flyer: Event name, Additional info.", the cleared-fields line in bold, pill-shaped buttons.

It also noted that the upload error messages appear in a pink box under the upload button, for which no design existed.

**Daaliyah's ruling (verbatim).**

> Claude code has to correct the screen to match the designs

**What this changes.**

| Item | Now |
|---|---|
| The five screens above | Claude Code corrects them to match the approved designs and wording, at desktop and phone size, and re-supplies the side-by-side comparisons. |
| Visual acceptance of D1 | Withheld. |

**Not decided here.** The pink box for upload errors. Acceptance of the migration incident record (neither entry may be changed, §12.82). Review of the two defect fixes.

**Status.** The D1 pull request may be opened (§12.82); it is not authorized to merge. Not authorized: real API calls, D2 implementation, production changes, deployment, storage creation, account creation, any change to migration history.

### 12.84 Slice D1 corrections reviewed: four screens accepted, two more corrections; captures to use real flyers [DECIDED, Dec 5]

**Context.** Claude Code reported the §12.83 corrections. D1 head `c3888983103724a5a20aa03261c54c19ff282caa`, addendum synced through §12.83, plain push, not merged. Reported: 999 unit tests (997 passed, 2 skips), 190 database tests, gate proof 39 of 39. All 36 comparisons re-supplied at `C:\Users\dtate\daali-backups\m1a-slice-d1-screens\`. It described the two defect fixes from the previous round (the flyer notices now rendered in the editor, with the upload outcome carried in the address, shape-checked, read once and cleared; and a city-to-time-zone table so a date read from a flyer appears in the form, with an unknown city leaving the device zone to decide and a zone the organizer picked never replaced). It listed remaining differences without fixing them, and asked whether the heading "Review your event page." with its sub-line should appear after a successful reading.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. All 77 entries matched `SHA256SUMS.txt`. It viewed 6 of the 36 sheets, all from the corrected head; test totals are from Claude Code's report. Four screens now match the approved designs: upload in progress; the unreadable-flyer page; "View original flyer" opening full-screen over the editor; and "Use these details from your flyer?". Two do not:

1. *Reading the flyer.* Approved (§12.59): the line "Daali pulls out each detail printed on it." and a ticked list of what was found (event name, date and time, location). Built: "This takes a few seconds." and a progress bar, with no list. The design session had not opened this sheet in the previous round.
2. *The two limit screens.* The blue line and the ordinary step title are now right, but "Scan different flyer" appears beside "View original flyer". The approved design (§12.74) has only "View original flyer".

It advised keeping "Review your event page." after a successful reading, because that heading comes from the approved mockup and its own sketch of that area was a redraw. It noted the progress bar slows and never reaches the end, as a reasonable choice. It again raised the pink box used for upload errors, which has no design.

Daaliyah asked why the flyer in the captures is purple. It is a placeholder image Claude Code generated for the captures, labelled as a test flyer; her 28 flyers were not copied. The design session offered to have the captures retaken with her Gemini-generated flyers.

**Daaliyah's ruling (verbatim).**

> why is the stand flyer purple?

> yes use real flyer. All other approved

**Design-session reading.** "All other approved" approves the design session's suggested ruling. Its fourth item offered a choice on the pink error box (keep it, or have one drawn); "approved" is read as keeping the box as built. To be confirmed by Daaliyah.

**What this changes.**

| Item | Now |
|---|---|
| Upload in progress; unreadable-flyer page; View original flyer; "Use these details from your flyer?" | Accepted as corrected. |
| Reading the flyer | To be corrected to the approved design: "Daali pulls out each detail printed on it." and the ticked list of what was found. |
| The two limit screens | "Scan different flyer" removed; only "View original flyer" under the step title. |
| Heading after a successful reading | "Review your event page." and its sub-line stay. |
| Pink box for upload errors | Kept as built, on the reading above. |
| Flyer used in captures | Captures are to use real flyer images, not the generated placeholder: the Gemini-generated flyers in `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\flyers\` (the eight `.jfif` files). They are read from that folder and are not copied into the repository or committed. The screenshots of other promoters' flyers are not used for captures. |

**Status.** Visual acceptance of D1 is still withheld pending these two corrections and the retaken captures. The D1 pull request may be opened; it is not authorized to merge. Not authorized: real API calls, D2 implementation, production changes, deployment, storage creation, account creation, any change to migration history.

### 12.85 Slice D1: uploading and reading screens accepted; three demonstrations required; personal testing before acceptance [DECIDED, Dec 6]

**Context.** Claude Code reported the §12.84 corrections. D1 head `b28f4696002583a8062822d91fe8952c97ed748b`, plain push, not merged. Reported: 1007 unit tests (1005 passed, 2 skips), 190 database tests, gate proof 39 of 39. "Reading the flyer" now shows "Daali pulls out each detail printed on it." and a ticked list of only what the reading returned. "Scan different flyer" removed from both limit screens. A bug found and fixed: on a rescan the reading screen listed nothing, because the held values came back as an empty set rather than an absent one. All 36 captures retaken with Daaliyah's eight generated `.jfif` flyers, read from her folder, not copied or committed; to reach every stand-in scenario each capture re-encodes the chosen flyer at a different JPEG quality.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. Both packages matched their checksums (26 and 77 entries); no credential found; totals confirmed from the saved output; the patch adds no image file; the 616 added addendum lines are identical to the authoritative copy through §12.84. It read the dev project: 37 `_prisma_migrations` rows, one row in `supabase_migrations.schema_migrations`, four accounts, no bucket; production not contacted. It viewed 5 of the 36 sheets. Reading the flyer, the scan-limit screen at 1440 and the uploading screen match the approved designs. It raised: (1) on the phone, the spending-limit line bolds two sentences where the design bolds one, the box is larger than drawn, and that sheet is compared against the scan-limit design rather than the "can't read" one; (2) the phone capture of "View original flyer" is a full-page capture and does not show whether the flyer opens centred on the screen; (3) the limit captures show filled fields because of how the state was reached, where a real refusal leaves them empty.

**Daaliyah's ruling (verbatim).**

> Accept the corrected uploading and reading screens.
> Correct the spending-limit typography and provide a viewport-sized mobile capture demonstrating that View original flyer opens centred, fits within the screen and has an accessible close control.
> Before final D1 acceptance, demonstrate both limit-reached experiences through the actual refusal flow on a new draft, with empty event fields and the flyer retained.
> I also want to personally test D1 in my browser before granting final acceptance. Prepare the instructions for setting up my designated development test account.
> Opening the D1 pull request remains authorized. No merge, deployment, real API calls or D2 implementation authorized.
> Record as §12.85.

**What this changes.**

| Item | Now |
|---|---|
| Upload in progress; Reading the flyer | Accepted as corrected. |
| Spending-limit line | Typography to be corrected to the approved design: only "Daali can't read flyers at this time." in bold; box sized as drawn. |
| View original flyer on the phone | A viewport-sized capture is required showing it opens centred, fits within the screen and has an accessible close control. |
| Both limit-reached experiences | To be demonstrated through the actual refusal flow on a new draft: event fields empty, flyer retained. |
| Final D1 acceptance | Also waits on Daaliyah testing D1 herself in her browser. |
| Test account | Instructions for setting up her designated development test account are to be prepared. Creating the account still needs separate authorization (§12.78). |
| D1 pull request | Opening remains authorized. |

**Status.** Not authorized: merging, deployment, real API calls, D2 implementation, production changes, storage creation, account creation, any change to migration history.

### 12.86 Development test account confirmed and authorized; local testing environment [DECIDED, Dec 6]

**Context.** §12.78 named `dtate@lmstechs.net` as the designated development test account, subject to Daaliyah's confirmation, with account creation needing separate authorization. §12.85 asked for setup instructions. The design session set out the steps: confirm the email; create the account on dev (by Claude Code with authorization, or by her in the Supabase dashboard); provide the two public dev sign-in values; Claude Code starts the application; she signs in by emailed code; Claude Code switches on the scan-limit exception by account id; she tests.

**Daaliyah's ruling (verbatim).**

> I confirm dtate@lmstechs.net as my development test account.
> Authorize Claude Code to create this account on the dev project only.
> Have Claude Code prepare the local testing environment and tell me exactly where to enter the two public Supabase sign-in values. No secret key or credential retrieval is authorized.
> Once configured, provide the browser address so I can sign in and test D1.
> The approved $5 daily spending ceiling remains enforced.
> No production changes, deployment, real API calls or additional migrations authorized.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Designated development test account | `dtate@lmstechs.net`, to be confirmed | Confirmed. |
| Creating that account | Needs separate authorization | Authorized for Claude Code, on dev project `iujjlgfrwavfhqatpqdy` only. |
| Local testing environment | Instructions to be prepared | Claude Code prepares it and tells Daaliyah exactly where to enter the two public Supabase sign-in values, then provides the browser address. |
| Secrets | No credential retrieval (standing) | Restated: no secret key and no credential retrieval. |
| Spending ceiling | $5 a day, development | Remains enforced, including for the test account. |

**Design-session note.** Creating an account on a Supabase project normally needs an administrative key. The ruling authorizes the account and forbids retrieving a secret key. If Claude Code cannot create the account without a secret key, it is to stop and report, and Daaliyah can create the account herself in the Supabase dashboard. The design session did not create the account.

**Status.** Not authorized: production changes, deployment, real API calls, additional migrations, D2 implementation, merging, storage creation, any change to migration history.

### 12.87 Daaliyah's first hands-on test of D1: findings and corrections [DECIDED, Dec 6]

**Context.** Claude Code reported the §12.85 items at D1 head `1fb68c00193a590023366a000e1dbab3a7be14af`: the spending-limit line bolding corrected; "View original flyer" on a phone corrected (a tall flyer had pushed the Close control off the screen) and shown on a 390 × 844 capture; both limits demonstrated through the real refusal on a new draft, the scan limit by uploading until refused and the spending ceiling by setting the day's spend past $5 in the test database. It stopped at account creation because it had no way to create the account without a secret key. Reported: 1011 unit tests (1009 passed, 2 skips), 190 database tests, gate proof 39 of 39.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. Both packages matched their checksums (26 and 91 entries); unit total confirmed from saved output; the repository addendum copy identical through §12.86. It viewed three of the five new images, including the raw phone capture: the flyer fits one screen, is centred, and a Close button sits below it. The limit captures show empty fields and only "View original flyer".

**Test setup.** Daaliyah created `dtate@lmstechs.net` on the dev project herself in the Supabase dashboard; the design session confirmed it exists and is confirmed (five accounts). She entered the two public sign-in values in `C:\Users\dtate\Downloads\squares\daali-m1a\.env`. Both lines had paste slips (the variable name doubled on one; the placeholder text left on the end of the other). At her request ("are you able to do it so I don't make human mistake?") the design session corrected the two lines in place without displaying the key, and confirmed from the key's own contents that it is the dev project's public `anon` key and that no service-role key is in the file. Claude Code started the application at `http://localhost:3010/events` and enabled her scan-limit exception by account id (`ba2a8b6d-86f1-4560-aad7-b5a158689b11`) before she signed in, rather than after as she had instructed; it reported this, with proof that the $5 ceiling still applies to her account.

**Daaliyah's findings and ruling (verbatim).**

> this page does not match Daali color theme. I'm still collecting. No need to respond

(of the sign-in page)

> i got this after uploading a flyer

(of the "Oops...Something went wrong." page)

> uploade a different image takes me here

(of the editor, headed "Review your event page." with every field empty)

> the "back" button does nothing

> Agreed the back button shouldn't be on the initial setup page, but this isn't the initial setup page. It is the page after the flyer is uploaded. Note the verbiage

> i clicked on "save and continue" without entering any info and it worked. It should have prompted me to enter the default info

When asked whether "Upload a different image" let her pick a file or went straight to the editor:

> straight to editor.

> I'm done testing this round. Send prompt for claude code to fix and lets test again. I'm ready to get to real reading

**What this changes.**

| # | Finding | Now |
|---|---|---|
| 1 | "Upload a different image" on the unreadable-flyer page goes straight to the editor without letting the host choose a file | Defect. It must open the file picker and upload the chosen flyer. |
| 2 | After that, the editor says "Review your event page." and "Double-check what we grabbed from your flyer…" with every field empty | Defect. When nothing was read, the ordinary step title is shown with no such line (as ruled for the limit screens, §12.83). |
| 3 | "Back" does nothing on the page reached after a flyer upload | Defect. "Back" must do something there. Proposed by the design session: return to the main page where the flyer was uploaded, keeping what has been entered. She agreed "Back" does not belong on the initial setup page. |
| 4 | "Save and continue" proceeds with nothing entered | New requirement: the host is prompted for the required information before continuing. Proposed by the design session and not yet confirmed by her: event name, date and start time required; venue and address optional; a short line under each missing field. |
| 5 | Bottom buttons not lined up under the form; the editor may exceed 1240px with the account circle at the window's edge | Observed by the design session in her screenshots. Claude Code is to measure and restore the Slice B layout if it has slipped (§12.62). |
| 6 | The sign-in page does not match Daali's colour theme | Recorded. It belongs to the host application outside D1. Proposed: the design session draws a sign-in page in the Daali Events style for approval, built as a separate change. |
| 7 | A flyer landing on "Oops…" | Not a defect: the stand-in reader selects a sample outcome and does not read the flyer. |

**Design-session reading.** "Send prompt for claude code to fix" directs correction of findings 1 to 5. For finding 4 the set of required fields, and for finding 3 where "Back" leads, are the design session's proposals, sent to Claude Code as such and open to change by Daaliyah.

**Status.** Visual acceptance of D1 remains withheld; she will test again. She stated she is ready to move to real reading. Real API calls, the model comparison and D2 implementation each still need separate authorization, and the comparison needs an Anthropic API key created by her (§12.78). Not authorized: merging, deployment, production changes, additional migrations, storage creation, any change to migration history.

### 12.88 D1 after the first hands-on test: seven corrections built [RECORDED, Dec 6]

**Context.** Two rounds followed §12.87. Daaliyah sent Claude Code the design session's two notes; no new ruling was given, and this section records what was built and reviewed.

*Round one, head `2b0373831fcd16a1ca1b49fb1e8700e39ba57262`.* As reported: (1) "Upload a different image" was a plain link to the draft; it is now a button that opens the file picker, and it does not ask Yes/No because an unreadable flyer left no values to protect. (2) The step heading was chosen from whether a cover existed; it now depends on whether a reading filled anything, on every route into the editor. (3) "Back" was disabled on the first step; it now leaves to `/events`, saving first, and leaving does not enforce the required fields. (4) "Save and continue" requires event name, date and start time, with "Add an event name.", "Add a date.", "Add a start time." under the empty fields and focus moved to the first; the set is the design session's proposal, held in one list. (5) The 1240px block had not slipped; the bottom bar spanned all three columns, so its buttons sat 45px right of the form, now corrected. The account circle sits at the right edge of the 1240px block, which is the approved layout, and was left. The capture script now clicks each control and checks where it lands. Claude Code also reported, and did not fix, that organizer edits were never marked as the organizer's.

*Round two, head `566e01734375233656e68ae6b92fdeb6fdb11c7f`.* As reported: (6) a field is now marked as the organizer's when its saved value differs from the stored one, decided on the server inside the existing transaction, with clearing a field counted as an edit; shown by driving the editor (retype the title, clear the venue, save, scan a different flyer: both kept) and through the real route in the database suite. (7) The required-field lines are now `#8A2A12`, regular weight. Reported totals: 1,034 unit tests (1,032 passed, 2 skips), 192 database tests, gate proof 39 of 39. The application is running at `http://localhost:3010/events` with Daaliyah's exception on. Claude Code zeroed a spend row it had seeded in the throwaway test database to reach the ceiling screen.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. Both packages matched their checksums (26 and 123 entries); unit and database totals confirmed from saved output; the repository addendum copy identical through §12.87. It read the dev project: 37 `_prisma_migrations` rows, one row in `supabase_migrations.schema_migrations`, five accounts, no bucket; production not contacted. It viewed one image from round one and none from round two. Correction 6 restores §12.72 item 4, which the build had not honoured.

**Open, reported by Claude Code and not fixed.** On a rescan, the "Use these details from your flyer?" box can say "Daali found no details it can fill in from this flyer." when the reading does hold Additional Info, because the summary looks only at date, time, venue and title.

**Not yet confirmed by Daaliyah.** The required fields (name, date, start time); where "Back" leads (the main page). She has not yet tested these rounds.

**Status.** Visual acceptance of D1 is withheld pending her second test. The D1 pull request may be opened; it is not authorized to merge. Not authorized: real API calls, D2 implementation, deployment, production changes, additional migrations, storage creation, any change to migration history.

### 12.89 Direction: flyer functionality first, then the entire Events module; scope is not reduced; working method [DECIDED, Dec 6]

**Context.** While testing D1, Daaliyah asked why "Additional Info" is the only item under "Add to your page". The approved list in §3.4 has six items. Section 8 of this addendum ("Not in M1a: … Volunteers, FAQs, both photo galleries …") and section 9 ("'Add to your page' is Additional Info only in M1a … The six-item list in 3.4 is for later milestones") placed five of them after the first milestone. Those lines are a design session's summary and carry no ruling in her words. She stated she would never have approved that.

**Daaliyah's ruling (verbatim).**

> I want to simplify our direction because I am tired of the constant back-and-forth.
> Our immediate priority is getting the flyer functionality fully operational, including real AI reading, accurate extraction and correct population of the event editor. I want to personally test and verify that this works as expected.
> Once I have verified the flyer functionality, our next priority is completing the ENTIRE Events module as originally designed and approved.
> This includes all six "Add to your page" features: Volunteers, FAQs, Agenda, Parking, Photo gallery and Additional Info, along with all other previously approved event functionality.
> I am not interested in repeatedly deciding which approved features should be included. They are already requirements.
> Development can be phased, but the approved product scope cannot be reduced without my explicit authorization.
> Do not ask me to reapprove existing product decisions. Resolve routine technical decisions between the design and code sessions within the approved architecture and safeguards. Bring me only genuine product decisions, security concerns, blockers and required authorizations.
> Keep reports concise and focused on what was completed, what needs my attention and what comes next.
> All existing security, migration, merge and deployment restrictions remain in place.
> Let's finish building Daali.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Immediate priority | D1 corrections, then the model comparison and D2 | Flyer functionality fully operational: real AI reading, accurate extraction, correct population of the editor, verified by Daaliyah herself. |
| Next priority | Slices C, E1, E2 of M1a | The entire Events module as originally designed and approved. |
| "Add to your page" | Additional Info only in M1a (sections 8 and 9) | All six are requirements: Volunteers, FAQs, Agenda, Parking, Photo gallery, Additional Info. Sections 8 and 9 are superseded to the extent they read as a reduction of scope; they describe phasing only. |
| Approved features generally | Some listed as "Not in M1a", each needing "a plan and Daaliyah's approval" | Already requirements. Development may be phased. Approved product scope is not reduced without her explicit authorization. A technical plan is still made for each, but she is not asked to decide again whether an approved feature is included. |
| Routine technical decisions | Brought to her | Resolved between the design and code sessions within the approved architecture and safeguards. |
| What is brought to her | Most decisions | Only genuine product decisions, security concerns, blockers and required authorizations. |
| Reports | Detailed | Concise: what was completed, what needs her attention, what comes next. |

**Unchanged.** All existing security, migration, merge and deployment restrictions: no production contact; migrations only by the project's command, on dev only, each authorized; no merge without her acceptance and authorization; no deployment; no credential retrieval; no change to migration history; `main` untouched.

**Design-session note.** The design session cannot open the repository and has no direct channel to the code session; Daaliyah relays between them. "Resolved between the sessions" is therefore carried out by the design session deciding routine technical points in its notes to Claude Code and recording them here, without first asking her.

**Status.** Still requiring her explicit authorization, because they are authorizations and not product decisions: real API calls and the model comparison (with an Anthropic API key she creates); D2; each migration; each merge; any deployment.

### 12.90 Real API calls authorized on dev: model comparison and D2 flyer reading [DECIDED, Dec 6]

**Context.** Following §12.89, Claude Code reported: the rescan summary now names every value it will apply; D2 built and switched off (the real reader behind the same interface; the model in configuration; spend reserved before each call and reconciled after, with the command split so the ceiling is checked before a billing reader is called and no transaction stays open across the call; one decision path for both readers); the comparison harness able to run 28 flyers on three models and refusing until authorized; no API call made and no key read. The key goes in `C:\Users\dtate\Downloads\squares\daali-m1a\.env` as `ANTHROPIC_API_KEY`; real calls additionally need `DAALI_REAL_API_CALLS_AUTHORIZED=yes`, and the reader is selected by `DAALI_FLYER_READER=claude`. The comparison reserves at most $3.33 and is expected to cost about $1.64. It also delivered `docs/daali-events/events-module-completion-plan.md` (eleven phases) and raised, for later phases: how Events takes payments; a storage bucket; "Invited guests only" not buildable as designed; guest photo uploads needing content screening; and undesigned RSVP confirmation email and change-or-cancel screens.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. Both packages matched their checksums (26 and 128 entries); 1,104 unit tests and 196 database tests with 0 failed, from saved output; the repository addendum copy identical through §12.89; no new migration in the patch; the dev project unchanged (37 migration rows, one stray row, five accounts, no bucket). The patch adds the `@anthropic-ai/sdk` dependency, which follows from the design session's instruction to prepare D2 and is recorded here as a routine technical decision under §12.89. The report omitted the new head SHA and the evidence README still names `566e017`; Claude Code is to correct this. After Daaliyah's message the design session checked the settings file without displaying the key: one `ANTHROPIC_API_KEY` line, a value of the expected shape, and the file is gitignored; the authorization flag and reader selection were not yet set.

**Daaliyah's ruling (verbatim).**

> The Anthropic API key is now configured in the .env file. My Anthropic account has $100 in available credits, but the approved $5 daily spending ceiling remains unchanged.
> I authorize real API calls on dev for the model comparison and D2 flyer reading within the $5 daily ceiling.
> Run the approved model comparison, excluding the exact duplicate from scoring. Have Claude Design review the accuracy, invented details, processing time and cost before recommending a model.
> Once the comparison is verified and the model selected, enable the real reader for my hands-on testing.
> Do not display, print or commit the API key.
> No merging, deployment, production changes or additional migrations are authorized.
> Keep the focus on flyer functionality. All remaining Events module work comes after my verification.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Real API calls | Not authorized | Authorized on dev for the model comparison and for D2 flyer reading, within the $5 daily ceiling. The ceiling is unchanged whatever the account's credit. |
| Model comparison | Prepared | To be run: Haiku, Sonnet and Opus on the test flyers, scored against the answer sheet (§12.81), with `flyer15.png` excluded from scoring. |
| Choosing the model | After the comparison report | The design session ("Claude Design") reviews accuracy, invented details, processing time and cost and recommends a model. The real reader is enabled once the comparison is verified and the model selected. |
| D2 | Built, switched off | To be enabled with the selected model for Daaliyah's hands-on testing. |
| The API key | Not present | In the local settings file, placed by Daaliyah. Never displayed, printed or committed. |
| Remaining Events module work | Planned | After her verification of flyer functionality. |

**Status.** Not authorized: merging, deployment, production changes, additional migrations, storage creation, any change to migration history.

### 12.91 Model comparison reviewed; Sonnet 5.5 authorized for local hands-on testing once findings are addressed and verified [DECIDED, Dec 6]

**Context.** Under §12.90 Claude Code ran the comparison: 84 readings (28 flyers on Haiku 5.5, Sonnet 5.5 and Opus 5.5), none failed, $0.61 spent, the day's total $0.62 of $5. Results: `C:\Users\dtate\daali-backups\flyer-comparison-2026-12-06\`. Its scored figures, with `flyer15.png` excluded: Haiku 71.3% correct, 12 "invented", 2.71 s, $0.00050 a reading; Sonnet 76.2%, 11, 2.43 s, $0.00681; Opus 72.1%, 13, 3.40 s, $0.01442. Date-field population 27 of 27 for all three. It reported: a schema error caught by a two-flyer validation run; a scoring fault that counted three correct "Doors 7 PM · Show 8 PM" readings as inventions, corrected in the parser without changing the answer sheet; that ten of each model's "inventions" are correct values placed in a different field; that a test made one real API call after the authorization flag entered the settings file, since blocked by a switch set before any module loads; and that running the database regression destroys the database her local application uses, wiping her test drafts.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. The results package matched its checksums; the answer sheet is unchanged at `9966b1b5…`; no key or request header appears in the output. It read every raw reading for all three models and opened two flyers to check disputed values.

*Sonnet 5.5, by kind of error.*

| Kind | What was found |
|---|---|
| Genuinely invented (on no part of the flyer) | None. |
| The one value reported as unsourced | `flyer12` (Financial Foundation Day): "Birth – 8,000 Days, College – 8,000 Days … Protection, Debt Management, Emergency Fund, Investment" returned as sections. The words are printed on the flyer; they are a financial-planning diagram, not places guests can reserve. This is incorrect field placement, made by all three models. Sections are not written to the editor in D2. |
| Incorrect field placement | A price repeated in Additional Info as well as Tickets on several flyers. On `flyer6` "Républic Beach Club", part of the event title, returned as the venue name. |
| Incorrect extraction | Event name: on `flyer11` the subtitle was chosen over "Arthritis Nutrition Lunch & Learn"; on `flyer16` the tagline was merged into the name; on `flyer17` the name was shortened. On `flyer17` the time was returned as "5–9 PM, 9 PM". |
| Missing | A city printed by itself ("Alpharetta, GA" on `flyer2` and `flyer3`; "Atlanta, GA" on `flyer20`). City and zip when the address runs over two lines (`flyer10`, `flyer11`, the Community Field Day flyer). The middle date of "Feb 26–28" on `flyer20`. |

*Other models.* Haiku returned "Mercedes-Benz Stadium" as the venue of `flyer20`; that is a sign on a building in the artwork, and the flyer names no venue. Haiku also chose the promoter as the event name on `flyer5` and dropped city and zip from most addresses. Opus invented nothing reaching the page and had the most complete addresses, at twice Sonnet's cost and lower measured accuracy. Haiku and Opus frequently return text in capitals.

*Corrections needed*, all in the reading instructions and the same for any model: sections only when the flyer offers tables, sections or packages guests can reserve; choose the event's own name over a presenter or tagline; give the full address including city, state and zip wherever printed, and a city printed by itself; do not repeat a price in Additional Info; a range of dates lists every date; times as printed. A re-run on Sonnet alone costs about $0.19.

*API test safeguards: not verified.* The evidence package `m1a-slice-d1` is out of date and inconsistent: 14 of its files no longer match `SHA256SUMS.txt`, its README still names head `566e017`, and its patch does not contain the test switch Claude Code describes. The design session could not confirm the safeguard from it.

**Daaliyah's ruling (verbatim).**

> Review the completed model comparison and raw readings.
> Sonnet 5.5 appears to be the strongest candidate based on accuracy, speed and cost.
> Distinguish incorrect extraction, incorrect field placement, missing information and genuinely invented information. Identify the one genuinely unsourced value reported for Sonnet and determine what correction is needed.
> Verify the corrected API test safeguards.
> Once the findings are addressed and verified, I authorize Sonnet 5.5 for local hands-on flyer testing within the existing $5 daily ceiling.
> Ensure regression testing cannot erase my hands-on test drafts.
> Keep the report concise. I want to begin testing actual flyer reading, not enter another lengthy design and planning cycle.
> All existing merge, migration, production and deployment restrictions remain in place.

**What this changes.**

| Item | Now |
|---|---|
| Model | Sonnet 5.5, authorized for local hands-on flyer testing within the $5 daily ceiling, once the findings are addressed and verified. |
| Conditions before it is switched on | (1) The reading instructions corrected as above and re-run on Sonnet against the answer sheet. (2) The API test safeguard verified by the design session from refreshed, consistent evidence. (3) Her hands-on drafts kept in a database the regression cannot erase. |
| Scoring | Reported by kind: invented, wrong field, wrong extraction, missing. A correct value in a different field is not counted as invented. The first run's figures stand as recorded above. |

**Status.** Unchanged: no merging, no additional migrations, no production contact, no deployment.

### 12.92 Conditions of §12.91 verified; Sonnet 5.5 to be switched on for local hands-on testing [RECORDED, Dec 6]

**Context.** §12.91 authorized Sonnet 5.5 for Daaliyah's local hands-on flyer testing within the $5 daily ceiling once three conditions were addressed and verified by the design session. Claude Code reported on all three at head `86df3e94cf61ea970674c4eef4a30a187f348723`; the real reader was left off.

**Design-session verification.** The design session cannot open the repository `lmstech23/Squares`; this rests on the saved evidence.

1. *Reading instructions corrected and re-run.* Sonnet alone on the 28 flyers, answer sheet unchanged (`9966b1b5…`), `flyer15.png` excluded; $0.22 spent, the day's total $0.84 of $5. Reported by kind, first run then second: correct 93 then 96 of 122; invented 2 then 3; wrong field 9 then 5; wrong extraction 19 then 21; missing 10 then 5; date-field population 27 of 27 both times. The design session read every second-run reading. Fixed: the financial diagram on `flyer12` is no longer returned as sections; "Alpharetta, GA" and "Atlanta, GA" printed alone are returned; addresses carry city, state and zip; "Feb 26–28" is three dates; the event name is no longer a subtitle or tagline; prices are no longer repeated in Additional Info. The three values scored "invented" are all printed on their flyers (ticket tiers and bottle packages on `flyer6`; the name on `flyer18`, where the sheet accepts either reading). Remaining and accepted for testing: on `flyer6` part of the title is still returned as the venue name; on `flyer4` a banner phrase is included in the time ("TICKETS AVAILABLE // 9PM-2AM"); on `flyer17`, `flyer19` and `flyer20` the name is shortened with the rest placed in Additional Info; on `flyer18` "DJ Charger" is missed; on the Rooftop Brunch flyer the venue name is repeated in the address. Most of the "wrong extraction" count is the comparison's own matching of time formats ("10PM - 3AM" against "10 PM–3 AM"), which was left unchanged.
2. *API test safeguard.* The `m1a-slice-d1` package was regenerated and is consistent: 27 files, all match `SHA256SUMS.txt`; its README names head `86df3e9`; 1,125 unit tests (1,123 passed, 2 skips) and 196 database tests with 0 failed; the repository addendum copy identical through §12.91; no new migration. The patch contains the switch `DAALI_NO_LIVE_READER`, set by the test bootstraps before any module loads and checked before the other gates. The test "NO TEST RUN CAN MAKE A BILLABLE CALL, whatever is in .env" selects the real reader, gives the authorization, supplies a key and asserts the route still refuses; the saved database-suite output shows it passing.
3. *Her test drafts.* As reported and not independently verifiable by the design session: her application now runs on its own database (`daali-dev-db`, port 55433, database `daali_dev`), separate from the suite's disposable one; the test-database script refuses to run if the application is pointed at the disposable database; a draft survived a full run of the database suites. The day's spend was carried into the new database.

No key appears in either package. The settings file has no reader selected.

**Outcome.** The conditions of §12.91 are met. Under that authorization the real reader is to be switched on for local hands-on testing: `DAALI_FLYER_READER=claude` and the Sonnet 5.5 model id, with the $5 daily ceiling enforced.

**Status.** Unchanged: no merging, no additional migrations, no production contact, no deployment.

### 12.93 Flyer reading is to be evaluated across providers; Daali stays provider-independent [DECIDED, Dec 6]

**Context.** The Slice D plan named the Claude API as the reading service, and the comparison in §12.90 to §12.92 covered three Anthropic models. No ruling limited Daali to one provider. The reader already sits behind one interface with the model named in configuration (§12.72, §12.90).

**Daaliyah's ruling (verbatim).**

> Why are we limiting Daali's flyer-reading engine to Anthropic models?
> I want to evaluate other AI providers before selecting our production model.
> Research and recommend suitable models from Google Gemini, OpenAI and specialized document extraction providers such as Mistral.
> Also evaluate whether combining OCR with AI interpretation could improve extraction accuracy.
> Use our existing 28-flyer dataset, unchanged answer sheet and consistent scoring methodology so we can compare results fairly against the existing Claude benchmark.
> Identify the estimated testing costs and required API access before proceeding. No additional paid API calls without authorization.
> Daali should remain provider-independent so we can switch AI models without rebuilding the Events module.
> Accuracy is our primary selection criterion, followed by reliability, speed and cost.
> Keep this focused on flyer functionality.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Production model | Sonnet 5.5 selected for local hands-on testing (§12.91, §12.92) | Not yet selected. Sonnet 5.5 remains the model for local hands-on testing and the benchmark. The production model is chosen after other providers are evaluated. |
| Providers to evaluate | Anthropic | Also Google Gemini, OpenAI, and specialized document-extraction providers such as Mistral; and OCR combined with AI interpretation. |
| Method | 28 flyers, the answer sheet at `9966b1b5…`, scored by kind | The same dataset, the unchanged answer sheet and the same scoring, so results compare fairly with the Claude benchmark. |
| Selection criteria | "The cheapest model that reads correctly and never invents" (§12.72) | Accuracy first, then reliability, speed and cost. |
| Architecture | Reader behind one interface | Requirement stated: Daali remains provider-independent, so the model can be switched without rebuilding the Events module. |
| Paid calls to other providers | Not contemplated | None without her authorization. Estimated costs and required API access are to be identified first. |

**Status.** No additional paid API calls are authorized by this section. The §12.90 authorization (Anthropic, on dev, within the $5 daily ceiling) is unchanged. No merging, additional migrations, production contact or deployment.

### 12.94 Other providers approved for evaluation; one combined $5 daily ceiling [DECIDED, Dec 6]

Daaliyah's ruling, verbatim:

> I approve evaluating all four proposed alternatives, including the hybrid OCR + AI approach. Keep the $5 daily spending ceiling across all providers combined, not $5 per provider. If necessary, spread the comparisons across multiple days. Use the same flyers and unchanged answer sheet to ensure a fair comparison. Confirm the current available model IDs, pricing, data retention policies and estimated testing costs directly from each provider's official documentation. Prepare the integrations and provide the API key setup instructions. I will authorize paid calls after the accounts are configured. Continue with Sonnet for my hands-on testing in the meantime. No final model selection until we review the comparative results. Accuracy remains the primary consideration, especially for core event details. Keep Daali provider-independent. All existing security and deployment restrictions remain in place.

What this settles:

- The four alternatives proposed in §12.93 are approved for evaluation: Google Gemini, OpenAI, Mistral OCR, and the hybrid of OCR text plus the image handed to an AI model.
- The $5 daily spending ceiling is one combined total across every provider, Anthropic included. The design session's suggestion of $5 per provider is not adopted. Comparisons may be spread over several days to stay inside it.
- Same 28 flyers, same answer sheet (SHA256 9966b1b514c16783b138d728b55bb473dabc50f06944ac82f4502f944cc0e92a, unchanged), same scoring.
- Model IDs, pricing, data retention policies and estimated testing costs are to be confirmed from each provider's official documentation.
- Integrations and API key setup instructions are to be prepared now. No paid call to any new provider until Daaliyah authorizes it after the accounts are configured.
- Sonnet continues for her hands-on testing (§12.91, §12.92).
- No final model selection until the comparative results are reviewed. Accuracy first, especially core event details.
- All existing security and deployment restrictions remain in place.

### 12.95 Evaluation budget to be approved by Daaliyah; schedule not dictated by the $5 limit; Gemini paid tier approved; Mistral held [DECIDED, Dec 6]

**Context.** Under §12.94 Claude Code reported its preparation: official model IDs and prices, four adapters behind the existing reader interface, one combined spend ledger, the same comparison harness, and a three-day schedule sized to fit the $5 daily ceiling (reserved $3.25, $3.45 and $4.37; all new providers $2.99 typical, $11.09 reserved). It reported that Google's unpaid tier cannot be used for flyers, that Mistral's position on training and retention is unresolved, and that switching Sonnet on had broken eleven database suites, since corrected. Evidence: `C:\Users\dtate\daali-backups\provider-evaluation-2026-12-06\`.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. It was also unable to open the evidence folder or check the settings file in this session, so the saved evidence is NOT yet verified by the design session. Checked against the providers' own pages: the four OpenAI model IDs and the Luna and 6.2 Astra prices; Mistral OCR 4.1 at $4 per 1,000 pages; Google's statement that free-tier content is used to improve its products and paid-tier content is not. Not confirmed: the IDs `gemini-4-hydrogen` and `gemini-4-carbon`, whether $1.50/$7.50 is a December 2026 price or one starting January 1, 2027, and the Mistral chat-model prices. Open technical point: test processes now fall back to the stand-in reader; proof is owed that the running application can never do so when the real reader is selected.

**Daaliyah's ruling (verbatim).**

> Let me worry about the money. Do not stretch the provider evaluation across three days solely because of the $5 spending limit.
> Present the estimated costs and let me approve the budget. Keep spending safeguards in place, but do not let the existing development limit dictate the evaluation schedule.
> Prioritize extraction accuracy, completeness, reliability, hallucination prevention, privacy and response time.
> Gemini paid-tier access is approved. Hold real flyer submissions to Mistral until its data privacy requirements are confirmed.
> Complete the outstanding technical verification and provide a revised evaluation plan for my approval.
> Flyer-to-Event is Daali's signature capability. I want the best solution, not simply the cheapest one.
> All existing implementation and deployment restrictions remain in place.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Evaluation schedule | Spread over three days to fit the $5 daily ceiling (§12.94 allowed this "if necessary") | Not to be stretched solely because of the $5 limit. |
| Evaluation budget | Inside the combined $5 a day | Estimated costs are presented and Daaliyah approves a budget for the evaluation. Until she approves one, the $5 combined daily ceiling stays as it is. |
| Spending safeguards | Combined ledger, per-provider switches, no billable call from any test | Kept in place. |
| Priorities | Accuracy first, then reliability, speed and cost (§12.93) | Extraction accuracy, completeness, reliability, hallucination prevention, privacy and response time. The best solution, not simply the cheapest. |
| Gemini | Refused until the project has a billing account | Paid-tier access approved. The unpaid tier is not to be used for flyers. |
| Mistral | Approved for evaluation (§12.94) | Real flyer submissions held until its data privacy requirements are confirmed. This covers Mistral OCR and any hybrid that sends a flyer to Mistral. |
| Outstanding technical verification | Open | To be completed. |
| Evaluation plan | Three-day schedule | A revised plan is to be provided for her approval. |

**Status.** No paid call to any new provider is authorized by this section; the budget and the revised plan each await her approval. No final model selection. Sonnet 5.5 continues for her hands-on testing. All existing implementation and deployment restrictions remain in place: no merging, no additional migrations, no production contact, no deployment.

### 12.96 Clarifications to the revised evaluation plan: Mistral fully held, simple budget, field-level reporting [DECIDED, Dec 6]

**Context.** After §12.95 the design session prepared instructions for Claude Code (complete the outstanding technical verification; provide a revised evaluation plan and one budget figure for approval) and asked whether the Mistral hold also covered the eight generated flyers.

**Daaliyah's ruling (verbatim).**

> Proceed with the instructions as written, with the following clarifications:
>
> * Hold all Mistral testing, including synthetic flyers, until its privacy requirements are resolved.
> * Do not overengineer the temporary evaluation budget. Prefer a simple configuration-based solution using the existing spending safeguards.
> * Include field-level accuracy and critical extraction errors in the benchmark results. An aggregate score alone is insufficient.
> * Distinguish incorrectly extracted information, omitted information and invented information.
> * Report the accuracy and latency of each individual model as well as the hybrid configurations.
> * Do not eliminate a model solely because it is more expensive. Present the results and allow me to make the business decision.
>
> All existing authorization restrictions remain unchanged.

**What this settles.**

- Mistral: no testing of any kind, the eight generated flyers included, until its privacy requirements are resolved. This covers Mistral OCR, the Mistral chat models and any hybrid that sends anything to Mistral.
- Evaluation budget: a simple configuration-based arrangement using the existing spending safeguards. The design session's suggestion of a separate evaluation allowance is not to become new machinery.
- Benchmark results: accuracy field by field, and critical extraction errors listed. An aggregate score alone is not sufficient.
- Errors are reported in three separate kinds: incorrectly extracted, omitted, and invented.
- Accuracy and latency are reported for each individual model and for each hybrid configuration.
- No model is eliminated solely because it costs more. Results are presented and Daaliyah makes the business decision.

**Status.** Unchanged from §12.95: no paid call to any new provider is authorized; the budget and the revised plan await her approval; the $5 combined daily ceiling stays as it is until she approves a budget; no final model selection; no merging, additional migrations, production contact or deployment.

### 12.97 Stronger hybrid added; organizer corrections per flyer reported; evaluation to run in one session once keys, verification and budget approval are in place [DECIDED, Dec 6]

**Context.** Claude Code reported on §12.95 and §12.96: Gemini prices quoted as printed; Mistral held in code so that no setting lifts the hold; the stand-in fallback confined to test processes, with a named test that a running application cannot fall back; a one-session plan of a two-flyer validation on each of 8 candidates and then 224 readings; an OpenAI-only hybrid (Luna transcribes, Sol reads the image and the transcript); and a proposed budget of $12 (worst case $11.21, likely about $3.30) through one optional setting, `DAALI_DAILY_CEILING_USD`, defaulting to $5. Evidence: `C:\Users\dtate\daali-backups\evaluation-plan-2026-12-06\`.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`, and the evidence folder was not connected to this session, so the saved evidence is NOT verified by the design session. Confirmed on Google's page: `gemini-3.5-flash-lite` at $0.30 and $2.50, and that paid-tier content is not used to improve Google's products. Not confirmed by the design session: `gemini-4-hydrogen` and `gemini-4-carbon` (the copy of the page it could read was dated October 26 and listed only `gemini-4-argon`). The report omitted the head SHA, branch and push status. The design session noted that a hybrid built on the cheapest transcriber could not show what the hybrid approach is capable of, and suggested one stronger pairing. One combined time field is accepted, since the answer sheet must not change.

**Daaliyah's ruling (verbatim).**

> Approve including the stronger Sol + Astra hybrid in the evaluation. I want to understand the full potential of the hybrid approach, not just its cheapest implementation.
> Provide the revised estimated and maximum evaluation costs, including all candidates and validation runs. I will approve the spending figure.
> In addition to the existing benchmark metrics, report the number of organizer corrections that would be required per flyer, using the unchanged answer sheet and existing field-level results. Do not modify the scoring baseline.
> Keep all Mistral testing on hold.
> Confirm the branch, head SHA, push status and available Gemini model IDs before execution.
> No additional evaluation infrastructure or unrelated architecture work is needed.
> I want to move from planning to execution. Once the credentials, technical verification and budget approval are in place, complete the evaluation in one session.
> All existing production, deployment, migration and legacy Board restrictions remain in effect.

**What this settles.**

- A second hybrid is added: Sol transcribes and 6.2 Astra reads the image and the transcript. The evaluation has 9 candidates: three Gemini models, four OpenAI models and two OpenAI hybrids.
- Revised estimated and maximum costs, covering every candidate and the validation runs, are to be provided. Daaliyah approves the spending figure; none is approved by this section.
- A further metric: the number of organizer corrections required per flyer, derived from the unchanged answer sheet and the existing field-level results. The scoring baseline is not modified.
- Mistral: all testing stays on hold (§12.95, §12.96).
- Before execution, to be confirmed: branch, head SHA, push status, and the Gemini model IDs actually available.
- No additional evaluation infrastructure and no unrelated architecture work.
- The evaluation runs in one session once three things are in place: the credentials, the technical verification, and her budget approval.

**Status.** No paid call to any new provider until her budget approval is given and the keys are in place. The $5 combined daily ceiling stays as it is until then. No final model selection. No merging, additional migrations, production contact or deployment; legacy Board restrictions unchanged.

### 12.98 Google billing enabled; Gemini and OpenAI keys placed; presence and model availability to be verified; no paid calls yet [RECORDED, Dec 6]

**Context.** Under §12.97 Claude Code added the second hybrid (Sol transcribes, GPT-6.2 Astra reads) and the organizer-corrections metric, and reported: nine candidates and 270 readings; estimated $4.13, maximum $17.05, with $18 proposed as the figure to approve; branch `feat/daali-events-slice-d1`, head `ec9f8b837ad1db621cf41b1e6a8d73634c4bf8ad`, pushed; the Gemini model list not yet run because no key was present; and that the API cannot confirm the paid tier, which rests on `DAALI_GEMINI_PAID_TIER=yes` set by Daaliyah once billing is attached.

**Daaliyah's statement and instruction (verbatim).**

> Google billing is enabled. Both Gemini and OpenAI API keys have been created and added to the local .env file. Proceed with the credential presence and model availability verification under §12.97. Do not display the API keys or execute paid calls until I authorize the evaluation.

**Design-session check.** The design session cannot open the repository `lmstech23/Squares`. In the local settings file it counted lines only, displaying no value: `GEMINI_API_KEY` present, `OPENAI_API_KEY` present, `MISTRAL_API_KEY` absent. Not set: `DAALI_GEMINI_PAID_TIER`, the three provider authorization variables, and `DAALI_DAILY_CEILING_USD` (so the built-in $5 applies).

**What this records.**

- Google billing is enabled, on Daaliyah's statement. It cannot be confirmed through the API.
- Both keys are in place. They are never displayed, printed, logged or committed.
- Authorized now: the credential presence check and the Gemini model availability check (a list call that sends no flyer and bills nothing).
- Not authorized: any paid call. The spending figure is not yet approved and the evaluation is not yet authorized.

**Status.** Unchanged otherwise: Mistral held; no final model selection; no merging, additional migrations, production contact or deployment; legacy Board restrictions unchanged.

### 12.99 Evaluation authorized: $18 for this session only, nine candidates, one session [DECIDED, Dec 6]

**Context.** Under §12.98 Claude Code reported at head `58a9e611811c12f9a47057e9063b316dac826bf9` (branch `feat/daali-events-slice-d1`, pushed): the Gemini and OpenAI keys present; `DAALI_GEMINI_PAID_TIER=yes` set on Daaliyah's confirmation that billing is attached; the Gemini API returning 67 model ids including `gemini-3.5-flash-lite`, `gemini-4-hydrogen` and `gemini-4-carbon`; the OpenAI API returning 100 ids including `gpt-6-luna`, `gpt-6.1-terra`, `gpt-6.2-sol` and `gpt-6.2-astra`; no paid call made; all nine candidates still refusing, Mistral held, the ceiling at the built-in $5. Its cost figures: 270 readings (252 plus 18 for validation), estimated $4.13, maximum $17.05, $18 proposed. Evidence: `C:\Users\dtate\daali-backups\model-availability-2026-12-06\`.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`, and the evidence folders were not connected to this session, so the saved evidence is NOT verified by the design session. Its own line count of the settings file agreed that both keys are present. It recommended that organizer corrections be reported two ways, since a value read correctly but placed in the wrong field still has to be moved by the organizer.

**Daaliyah's ruling (verbatim).**

> Approved $18 for this evaluation session only.
> Approved both organizer correction metrics, including values placed in the wrong fields.
> Authorize the two-flyer validation and full evaluation of all nine candidates in one session.
> Restore the $5 daily ceiling afterward and disable the new provider call authorizations until we review the results.
> Mistral remains on hold. No automatic model selection or changes to the application's active provider.
> All existing deployment, production, migration and legacy Board restrictions remain in effect.
> Let's run the evaluation!

**What this authorizes.**

- Spending: $18, for this evaluation session only. It is one combined total across every provider, Anthropic included.
- Paid calls to Google Gemini (paid tier only) and OpenAI, on dev, for: the two-flyer validation on each of the nine candidates, then the full evaluation of all nine (three Gemini models, four OpenAI models, the Luna + Sol hybrid and the Sol + 6.2 Astra hybrid) on the 28 flyers, in one session. Same answer sheet (SHA256 9966b1b514c16783b138d728b55bb473dabc50f06944ac82f4502f944cc0e92a, unchanged), `flyer15` excluded, same scoring.
- Organizer corrections per flyer reported two ways: counting incorrect, omitted and invented values; and also counting values placed in the wrong field. The scoring baseline is not modified.

**Afterwards.** The $5 daily ceiling is restored and the new provider call authorizations are disabled until the results are reviewed.

**Not authorized.** Any Mistral call. Any automatic model selection. Any change to the application's active provider, which stays Sonnet 5.5 for her hands-on testing. Merging, additional migrations, production contact, deployment, and any change to legacy Boards.

### 12.100 Evaluation reviewed; Carbon re-run and a repeat of four candidates approved subject to cost; separate semantic assessment; no selection [DECIDED, Dec 7]

**Context.** Under §12.99 Claude Code ran the evaluation in one session: $2.63 spent of the $18 approved; eight of nine candidates completed, with 0 failures and 0 retries in the full run; Gemini 4 Carbon passed the two-flyer validation and then could not complete (Google returned "This model is currently experiencing high demand", then timeouts) and was stopped. Its scored figures, correct of 122 fields: GPT-6.2 Astra 101; Sol + Astra hybrid 101; Luna + Sol hybrid 100; GPT-6.2 Sol 97; Sonnet 5.5 run 2 (benchmark) 96; Gemini 4 Hydrogen 95; GPT-6.1 Terra 90; GPT-6 Luna 86; Gemini 3.5 Flash-Lite 84. Mean response time: Flash-Lite 1.93 s; Sonnet 2.12 s; Sol 3.10 s; Luna 3.41 s; Terra 3.89 s; Astra 5.73 s; Luna + Sol hybrid 6.65 s; Sol + Astra hybrid 8.12 s; Hydrogen 22.10 s. It reported three faults of its own harness, corrected during the session (no request timeout; dropped connections not retried; the harness reading the old ceiling), and that afterwards the ceiling was restored to $5 and both provider authorizations removed. Evidence: `C:\Users\dtate\daali-backups\evaluation-2026-12-06\`. Working tree reported clean at `30a0bc82`.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. It verified the evidence package: 23 files, all matching `SHA256SUMS.txt`, no key pattern in any. In the settings file, by line count only: no provider authorization, no ceiling override, no Mistral key; the reader still `claude` with `claude-sonnet-5-5`. It read the full report, including every core-field error for the leading candidates; it has not yet read all 224 raw readings.

Findings. (1) Sample count: 28 flyers are submitted to each candidate and 27 are scored, `flyer15.png` being excluded (§12.81); 8 completed candidates x 28 = 224 readings. (2) Most marks of "incorrectly extracted" are formatting only: for every candidate about 14 are times read correctly and written differently ("10PM-3AM" against "10 PM–3 AM"), and the date marks are the same kind ("Tuesday, November 10" against "Tuesday, Nov 10"). The percentages therefore understate every candidate. (3) Genuine core-field misses: Sonnet 5.5 about five on three flyers (`flyer6` venue taken from the title and address left empty; `flyer4` a banner phrase in the time; the Gala flyer's time range split in two; the Rooftop Brunch address carrying the venue name). None found on name, venue or address for GPT-6.2 Sol, GPT-6.2 Astra or either hybrid; Sol repeats the end time on two flyers. (4) Astra's lead over Sol is in Additional Info only (15 correct against 11). (5) The Luna + Sol hybrid's zero "invented" is partly labelling: the `flyer6` prices are printed on the flyer and were scored "misfiled" for it and "invented" for others. (6) No candidate invented a venue, a date or a year. (7) With 27 scored flyers and one run each, a gap of three to five fields is not decisive.

**Daaliyah's ruling (verbatim).**

> The initial evaluation was worthwhile. I agree with continuing the provider comparison.
> My rulings for §12.100:
>
> 1. Re-run Gemini 4 Carbon. Its incomplete evaluation should not be treated as poor extraction accuracy.
> 2. Repeat the evaluation for GPT-6.2 Sol, GPT-6.2 Astra, Luna + Sol hybrid and Sonnet 5.5 to measure consistency.
> 3. Deprioritize Gemini 4 Hydrogen for interactive flyer extraction because of its reported latency, but retain its results.
> 4. Complete the OpenAI and Google privacy and retention verification. Mistral remains on hold.
> 5. Preserve the original answer sheet, scoring methodology and saved evidence. However, provide a separate semantic accuracy assessment distinguishing:
>    * Formatting-only differences.
>    * Genuine extraction errors.
>    * Omitted information.
>    * Fabricated information.
>    * Correct information placed in the wrong field.
>
> I want an additional organizer corrections assessment that excludes formatting-only differences.
> Confirm the evaluation sample count. The report references 28 flyers and 224 completed readings across eight candidates, while the review references 27 flyers. Clarify whether this means 28 submitted and 27 scored.
> Also provide a complete comparison of latency, cost, accuracy and organizer corrections for every completed candidate.
> After the repeat evaluation, I want hands-on testing using completely new flyers that were not included in the benchmark.
> Provide the proposed costs for approval. Do not eliminate any candidate solely because of cost.
> No production model selection yet. Keep the existing application provider unchanged and all existing implementation restrictions in effect.

**What this settles.**

- Gemini 4 Carbon is to be re-run. Its incomplete evaluation is not evidence of poor extraction accuracy.
- GPT-6.2 Sol, GPT-6.2 Astra, the Luna + Sol hybrid and Sonnet 5.5 are to be run again on the same flyers to measure consistency.
- Gemini 4 Hydrogen is deprioritized for interactive flyer extraction because of its latency. Its results are retained.
- The OpenAI and Google privacy and retention verification is to be completed. Mistral remains on hold.
- The answer sheet (SHA256 9966b1b514c16783b138d728b55bb473dabc50f06944ac82f4502f944cc0e92a), the scoring methodology and the saved evidence are preserved unchanged. Alongside them, a separate semantic accuracy assessment in five kinds: formatting-only differences; genuine extraction errors; omitted information; fabricated information; correct information placed in the wrong field. And an additional organizer-corrections assessment that excludes formatting-only differences.
- A complete comparison of latency, cost, accuracy and organizer corrections for every completed candidate.
- After the repeat evaluation: hands-on testing with completely new flyers that were not in the benchmark.
- Proposed costs are to be provided for her approval. No candidate is eliminated solely because of cost.

**Status.** No paid call to Google or OpenAI until she approves the proposed costs; the provider authorizations stay removed and the ceiling stays at $5 until then. No production model selection. The application's provider stays Sonnet 5.5. No Mistral call. No merging, additional migrations, production contact or deployment; legacy Board restrictions unchanged.

### 12.101 Corrections to the record (Terra score, Hydrogen retries); database incident ruling; repeat evaluation of six candidates, cost to be approved [DECIDED, Dec 7]

**Corrections to the record.** §12.100 is preserved as written, and the 6 December evidence package is preserved unchanged. Two figures in them are wrong and are corrected here.

1. *GPT-6.1 Terra.* §12.100's context gives Terra as 90 correct. That figure came from the summary table in the evidence README and in Claude Code's report (90, 73.8%; 3 invented; 22 incorrectly extracted; 10 omitted). The scorer's own output in `full/report.txt`, and the saved readings, give **95 of 122 (77.9%); 1 invented; 21 incorrectly extracted; 6 omitted; 4 wrong field**. The correct score is 95. The design session confirmed this in the evidence and had repeated the wrong figure without catching it. No other candidate's row is affected, by Claude Code's recomputation of all nine from the saved readings.
2. *Gemini 4 Hydrogen retries.* The 6 December reliability section shows 0 retries for every candidate. Claude Code reports the counter could not have printed anything else; Hydrogen in fact retried five times, and every other completed candidate genuinely zero. No score changes.

**Context.** Under §12.100 Claude Code reported at head `5caea35` (branch `feat/daali-events-slice-d1`, pushed): a separate semantic assessment in `C:\Users\dtate\daali-backups\semantic-2026-12-07\`; the privacy and retention verification for OpenAI and Google's paid tier; a cost quote for the Carbon re-run and a repeat of four candidates ($1.51 likely, $9.88 reserved, with a ceiling of $13 proposed because the ledger is shared with her own uploads); and an incident: integration suites run by hand without `DATABASE_URL` reached her dev database (`daali_dev`) and wrote 313 drafts, 63 events, 75 sections, 4 vanity paths and 329 command rows, which Claude Code then removed itself after taking a `pg_dump` (`daali-backups\daali_dev-2026-12-07\`), reporting her two drafts and the spend ledger untouched.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. It verified the semantic package (6 files, all matching the checksum file, no key pattern) and checked every core-field item for Sonnet 5.5, GPT-6.2 Sol, GPT-6.2 Astra, GPT-6.1 Terra and the Luna + Sol hybrid; the classifications are fair. Organizer corrections per flyer with formatting excluded, typing only: Astra 0.22; Sol + Astra hybrid 0.22; Luna + Sol hybrid 0.30; Sonnet 0.41; Sol 0.44; Hydrogen 0.44; Terra 0.48; Luna 0.78; Flash-Lite 0.89. One fabrication in 224 readings: Gemini 3.5 Flash-Lite returned "December 31, 2026" on `flyer4`. Several remaining core "errors" are common to every candidate and are not misreadings (both the doors time and the show time returned with their labels, as instructed). Additional Info cannot be scored right or wrong against the sheet. The design session has not seen the database backup folder and has not checked the privacy quotations against the providers' pages. It noted that the cleanup of her database was a repair made without her authorization.

**Daaliyah's ruling (verbatim).**

> My rulings for §12.101:
> 1. Database incident
> I acknowledge the reported cleanup. Provide verification that my original drafts, existing application data and spend ledger are intact, and that the backup is available.
> Reinforce the standing rule: if any test unexpectedly writes to my development database, stop immediately and report the incident. Do not independently delete, restore, repair or otherwise modify my data without explicit authorization.
> All automated tests must fail closed unless the target database is explicitly verified as an approved test database. Development and production databases must never be fallback targets.
> 2. Evaluation budget
> Include Terra in the revised cost estimate. Present the total for my approval.
> 3. Repeat evaluation
> Include Gemini 4 Carbon, GPT-6.2 Sol, GPT-6.2 Astra, GPT-6.1 Terra, Luna + Sol hybrid and Sonnet 5.5.
> Retain the original and semantic scoring methodologies, and report consistency between runs.
> 4. Documentation correction
> Append the corrected Terra score of 95/122 (77.9%) as a new section. Preserve §12.100 and the original evidence unchanged.
> Record the Hydrogen retry-count correction as well.
> 5. Next phase
> After the repeat evaluation, I want to begin hands-on testing with previously unseen flyers through the actual organizer experience.
> No automatic model selection, production changes, deployment, merging, migrations, Mistral calls or changes to legacy Boards are authorized.

**What this settles.**

- *Database incident.* The cleanup is acknowledged. Verification is owed that her original drafts, her existing application data and the spend ledger are intact, and that the backup is available.
- *Standing rule, reinforced.* If any test unexpectedly writes to her development database: stop immediately and report. No deleting, restoring, repairing or otherwise modifying her data without her explicit authorization.
- *Tests fail closed.* Every automated test must refuse to run unless its target database is explicitly verified as an approved test database. A development or production database must never be a fallback target.
- *Budget.* GPT-6.1 Terra is included in a revised cost estimate. The total is presented for her approval; none is approved by this section.
- *Repeat evaluation, six candidates:* Gemini 4 Carbon (its first full run), GPT-6.2 Sol, GPT-6.2 Astra, GPT-6.1 Terra, the Luna + Sol hybrid and Sonnet 5.5. Both the original and the semantic scoring are retained, and consistency between runs is reported.
- *Next phase.* After the repeat evaluation, hands-on testing with previously unseen flyers through the actual organizer experience.

**Status.** No paid call to Google or OpenAI until she approves the revised total; the provider authorizations stay removed and the ceiling stays at $5 until then. Not authorized: automatic model selection, production changes, deployment, merging, migrations, Mistral calls, changes to legacy Boards. The application's provider stays Sonnet 5.5.

### 12.102 Database incident closed; six-candidate evaluation authorized at $10.43 with a temporary $14 ceiling; hands-on flyer prompts to be prepared [DECIDED, Dec 7]

**Context.** Under §12.101 Claude Code reported: her data intact (both drafts, created 16:28 and 16:56 UTC on 6 December; the spend ledger's five rows totalling $3.468154, being $0.835367 and $2.632787); the backup present and readable (439,194 bytes, SHA256 `503314122a556626829b06aaa7489daab699e354df2d81c7403bf86adb2a9396`), not restored; the deleted rows identified by one rule, `createdAt >= '2026-12-07'` UTC, across six tables in one transaction; no Supabase project contacted on 7 December; tests failing closed through one allowlist consulted by all three bootstraps, covering all 31 test commands; and a revised quote of $1.60 likely, $10.43 reserved, for one run each of six candidates, with a $14 ceiling proposed. It also reported against itself: the incident was under-reported, a sixth table (`daali_anon_draft_quota`, 120 rows) having been omitted, so 904 rows were deleted and not 784; the spend ledger was a near miss, surviving because it was excluded by name and not because the deletion rule spared it; the right sequence would have been to stop at the dump and report; `npm test` starts with an unreachable target and does not refuse outright, so that the unit suite stays runnable; and one database suite needs `STRIPE_SECRET_KEY` locally, which CI supplies. Evidence: `C:\Users\dtate\daali-backups\incident-2026-12-07\`.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. It verified the incident package: 7 files, all matching the checksum file, no key pattern, the one connection string shown with its password replaced. In `database-state.txt` it saw both drafts with their 6 December timestamps and the five ledger rows. The fail-closed changes and the absence of Supabase contact rest on Claude Code's evidence files, not on independent inspection. It noted that the ledger counts by UTC day, so the $2.632787 of the first evaluation sits on 7 December's total.

**Daaliyah's ruling (verbatim).**

> My rulings for §12.102:
>
> 1. Accept the database incident remediation and close the incident based on the reported verification. Preserve all incident evidence and backups.
> 2. Keep the test database safeguards as implemented. Unit tests that do not require a database should remain executable. Database-dependent tests must fail closed unless an approved test database is verified.
> 3. Do not add a Stripe secret key locally for this evaluation.
> 4. Approve the $10.43 reserved evaluation cost with a temporary $14 combined daily ceiling. Restore the $5 ceiling and remove the new provider authorizations after the evaluation, including if a run fails or is interrupted.
> 5. Authorize the six-candidate evaluation:
>    * Gemini 4 Carbon
>    * GPT-6.2 Sol
>    * GPT-6.2 Astra
>    * GPT-6.1 Terra
>    * Luna + Sol hybrid
>    * Claude Sonnet 5.5
> 6. Complete the run-to-run comparison functionality before executing the evaluation. Preserve all previous evidence and scoring baselines.
> 7. Prepare the 20 host-style flyer prompts in parallel for the upcoming hands-on testing phase. These should represent realistic organizer scenarios.
>
> After this evaluation, I want to transition to hands-on Flyer-to-Event testing through the actual organizer experience.
> All existing restrictions remain in effect. No Mistral calls, automatic model selection, production changes, deployment, merging, migrations or changes to legacy Boards.

**What this settles.**

- The database incident is closed on the reported verification. All incident evidence and backups are preserved. The standing rule of §12.101 stands: stop and report; no deleting, restoring, repairing or modifying her data without her explicit authorization.
- The test database safeguards stay as implemented: unit tests that need no database remain runnable; database-dependent tests fail closed unless an approved test database is verified.
- No Stripe secret key is added locally for this evaluation.
- Spending: $10.43 reserved, under a temporary $14 combined daily ceiling. Afterwards the $5 ceiling is restored and the new provider authorizations removed, including if a run fails or is interrupted.
- Authorized: paid calls on dev for one run each of Gemini 4 Carbon, GPT-6.2 Sol, GPT-6.2 Astra, GPT-6.1 Terra, the Luna + Sol hybrid and Claude Sonnet 5.5, on the same 28 flyers (27 scored), with the unchanged answer sheet (SHA256 9966b1b514c16783b138d728b55bb473dabc50f06944ac82f4502f944cc0e92a) and both scoring methodologies.
- The run-to-run comparison is completed before the evaluation is executed. All previous evidence and scoring baselines are preserved.
- The design session prepares 20 host-style flyer prompts, representing realistic organizer scenarios, for the hands-on phase.
- After this evaluation: hands-on Flyer-to-Event testing through the actual organizer experience.

**Not authorized.** Mistral calls, automatic model selection, production changes, deployment, merging, migrations, changes to legacy Boards. The application's provider stays Sonnet 5.5.

### 12.103 Twenty new flyers reserved for hands-on testing; how the hands-on phase is conducted [DECIDED, Dec 7]

**Context.** §12.100 and §12.102 set the next phase after the repeat evaluation: hands-on Flyer-to-Event testing with previously unseen flyers through the actual organizer experience. Under §12.102 item 7 the design session prepared 20 host-style prompts (`C:\Users\dtate\Downloads\daali-handson-flyers-dec7\handson-flyer-prompts.md`, SHA256 `940c6e7a125fffd37e3a96fcb5e0ba9f2958f5fa1fa7d99ca79de9bf536b83b8`). Daaliyah has prepared 20 newly generated flyers of her own scenarios. At the time of this ruling the results of the six-candidate repeat evaluation authorized in §12.102 had not yet been presented to the design session.

**Daaliyah's ruling (verbatim).**

> I have 20 newly generated flyers ready for hands-on Flyer-to-Event testing. They represent realistic organizer scenarios across different industries, design styles and complexity levels.
> The scenarios include:
>
> * Free community events and RSVP registration.
> * Nightlife events with tickets, VIP and section packages.
> * Alumni homecoming weekends with multiple events and venues.
> * Fundraising galas and sponsorship packages.
> * Conditional free admission.
> * Overnight events.
> * Venue changes and rescheduled events.
> * Incomplete flyers with deliberately missing information.
> * Complex ticket pricing and inventory.
>
> These flyers are reserved for hands-on testing through the actual Daali organizer experience.
> Do not:
>
> * Add them to the existing benchmark.
> * Tune extraction prompts against them.
> * Preprocess them to make extraction easier.
> * Automatically execute bulk extraction against them.
>
> Complete the authorized six-candidate repeat evaluation and present the results. I want to select the leading candidate for hands-on testing based on accuracy, consistency, organizer corrections, privacy and response time.
> Afterward, I want to test through the actual application at localhost:3010 as an organizer would, not through the evaluation harness.
> For each issue discovered, distinguish between:
>
> * AI extraction error.
> * Daali interpretation or normalization error.
> * UI or organizer experience issue.
> * Capability outside M1a's approved scope.
>
> Do not automatically fix issues during testing. Document them for review and prioritization.
> All existing development and production safeguards remain in effect.

**What this settles.**

- Her 20 new flyers are reserved for hands-on testing through the actual organizer experience. They are not added to the benchmark; extraction instructions are not tuned against them; they are not preprocessed; no bulk extraction is run against them.
- The six-candidate repeat evaluation (§12.102) is completed and its results presented. She then selects the leading candidate for hands-on testing, on accuracy, consistency, organizer corrections, privacy and response time. The selection is hers and is for hands-on testing; it is not a production model selection.
- Hands-on testing is done through the application at `localhost:3010`, as an organizer would, not through the evaluation harness.
- Every issue found is classified as one of four: AI extraction error; Daali interpretation or normalization error; UI or organizer experience issue; capability outside M1a's approved scope.
- Issues are not fixed during testing. They are documented for her review and prioritization.

**Status.** The application's provider stays Sonnet 5.5 until she names the candidate for hands-on testing and authorizes the change. No Mistral call. No production model selection, production changes, deployment, merging or migrations; legacy Board restrictions unchanged.

### 12.104 Repeat evaluation reviewed; GPT-6.2 Astra selected for hands-on testing; benchmarking phase complete [DECIDED, Dec 7]

**Context.** Under §12.102 Claude Code ran one further run of six candidates on the same 28 flyers (27 scored): $1.248949 spent of the $10.43 approved, under the temporary $14 ceiling; ledger for the UTC day $2.632787 before and $3.881736 after. Evidence: `C:\Users\dtate\daali-backups\evaluation-2026-12-07\`. Gemini 4 Carbon read 1 flyer of 28, received 503 "This model is currently experiencing high demand" on the others attempted, and was stopped by the harness after three consecutive failures; it was not retried and remains unevaluated. Claude Code also corrected an earlier statement of its own: Sonnet's 6 December readings were saved after all, lacking only the raw provider response, token usage and retry count.

Figures, run 1 then run 2. Original scoring, correct of 122: Astra 101, 100; Luna + Sol hybrid 100, 99; Sol 97, 98; Sonnet 96, 97; Terra 95, 95. Organizer corrections per flyer, formatting excluded, typing only: Astra 0.22, 0.30; Sol 0.44, 0.33; Sonnet 0.41, 0.37; hybrid 0.30, 0.41; Terra 0.48, 0.48. Core fields whose meaning changed between the runs: Terra 0; Astra 1; Sol 4; Sonnet 5; hybrid 6. Mean response time: Sonnet 2.1 s, 2.4 s; Sol 3.1 s, 3.0 s; Terra 3.9 s, 6.9 s; Astra 5.7 s, 8.7 s; hybrid 6.7 s, 7.4 s. Fabrications in run 2: none, for any candidate. All five repeated candidates returned 27 of 27 with no retries.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. It verified the package (18 files, all matching the checksum file, no key pattern) and, in the settings file by line count only, that the ceiling override and both provider authorizations were removed and the reader was still `claude` / `claude-sonnet-5-5`. It read every core-field change between the runs. Findings: Astra leads on accuracy in both runs and its one core change is a repeated end time; the hybrid was the least consistent on core fields and no more accurate than Sol alone in run 2; Sonnet's changes include an event name (`flyer11`: the name in run 1, a long tagline in run 2, both scored correct); the leading four are within about one correction per five flyers of each other; the OpenAI models return names in capitals when the flyer prints them so, which the scoring ignores. It recommended Astra for hands-on testing with Sol as the fallback, noting Astra's response time, and recommended no third Carbon attempt now. It has not seen Anthropic's retention terms in this evidence.

**Daaliyah's ruling (verbatim).**

> My rulings for §12.104:
>
> 1. Select GPT-6.2 Astra as the active Flyer-to-Event model for hands-on testing.
> 2. Authorize switching the local Daali application to OpenAI's gpt-6.2-astra and enabling the required OpenAI authorization. Confirm the running application is using the selected model.
> 3. Retain all existing provider adapters. GPT-6.2 Sol will be our alternative candidate if needed. Do not implement automatic provider routing or fallback at this stage.
> 4. No third attempt for Gemini 4 Carbon. Mistral remains on hold.
> 5. The formal provider benchmarking phase is complete. Preserve all evaluation results and supporting evidence.
> 6. I have 20 new, previously unseen flyers ready for hands-on testing. Do not run them through the benchmark or tune prompts against them.
> 7. Keep my existing drafts intact and preserve all database isolation and spending safeguards.
> 8. Do not make any additional UI changes, extraction prompt changes, normalization changes or unrelated architecture changes before I begin testing.
>
> Confirm localhost:3010 is ready for hands-on testing with Astra.
> This is a hands-on testing selection, not final production model approval.
> No merging, deployment, production changes, migrations or legacy Board changes are authorized.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Model for hands-on testing | Sonnet 5.5 (§12.91, §12.92) | GPT-6.2 Astra (`gpt-6.2-astra`, OpenAI). A hands-on testing selection, not final production model approval. |
| Local application's reader | `claude` / `claude-sonnet-5-5` | Authorized to switch to OpenAI `gpt-6.2-astra`, with the required OpenAI authorization enabled. The running application is to be confirmed as using it. |
| Alternative candidate | None named | GPT-6.2 Sol, if needed. |
| Provider adapters | Four behind one interface | All retained. No automatic provider routing or fallback at this stage. |
| Gemini 4 Carbon | Unevaluated after two attempts | No third attempt. |
| Mistral | Held | Remains on hold. |
| Formal provider benchmarking | In progress | Complete. All evaluation results and supporting evidence are preserved. |
| Before her testing begins | | No additional UI changes, extraction prompt changes, normalization changes or unrelated architecture changes. |

Unchanged: her 20 new flyers are not run through the benchmark and prompts are not tuned against them (§12.103); her existing drafts stay intact; database isolation and spending safeguards are preserved, with the $5 combined daily ceiling in force.

**Not authorized.** Merging, deployment, production changes, migrations, changes to legacy Boards. No production model selection.

### 12.105 Hands-on testing paused; narrowly scoped blocking fix for time zone, date and time; development-only diagnostics; end-to-end regression test; one issues list [DECIDED, Dec 7]

**Context.** Under §12.104 the local application was switched to GPT-6.2 Astra and Daaliyah uploaded her first hands-on flyer (PTA Family Fun Day, draft `cmxdii96n0000tsek7gzzyf7j`). The flyer prints "SATURDAY, APRIL 17, 2027", "11 AM – 3 PM" and "125 Example Lane, Suwanee, GA". The editor showed Date, Starts and Ends blank. Claude Code reported, from the saved draft and the code, the raw reading not being kept anywhere: Astra read the flyer for $0.027360 ($0.156000 set aside before the call and released after it); the whole upload took 16.9 s; the draft holds the date 2027-04-17, a start of effectively midnight, no end and no time zone. Causes it named: the time zone step uses the city if one is given and looks at the address only when none is, and "Suwanee" is not in the city table, so the "GA" in the address was never used, and the editor shows the date and time boxes blank when there is no time zone (`attachFlyer.ts`, `editorFields.ts`); the start is midnight either because no time was returned or because a range returned as one entry is read by the time parser only as midnight; the end time is read and then discarded for every flyer. It also reported that "Added by you" appears for any Additional Info text whatever its source, that "How many?" on the free RSVP card is total capacity and blank means unlimited, and that the red "1 Issue" indicator is a browser-side development message it could not read.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`; the causes above are Claude Code's reading of the code and are not independently verified. It noted that the benchmark scored what the model read and the population of the date field, and never scored the population of the time fields, which is how these faults passed through two evaluation runs; that the extraction instructions tell the model to keep a printed range as one entry; and that without the raw reading an AI extraction error cannot be told from a Daali interpretation error. It recommended pausing for a blocking fix and a development-only record of each raw reading. The hands-on issues list is at `C:\Users\dtate\Downloads\daali-handson-flyers-dec7\handson-issues.md` (H-001 to H-011).

**Daaliyah's ruling (verbatim).**

> My rulings for §12.105:
> 1. Temporarily pause hands-on testing.
> Authorize a narrowly scoped blocking fix for:
>
> * Timezone resolution, including fallback when a city is not recognized.
> * Date display in the editor.
> * Start-time parsing, including time ranges.
> * End-time preservation and population.
> * Overnight event handling.
> * Preventing unknown or unparseable times from silently becoming midnight.
>
> Follow our existing approved timezone and event creation rules. Do not introduce new product behavior without approval.
> 2. Approve development-only extraction diagnostics.
> Capture the following for each hands-on flyer reading:
>
> * Model used.
> * Raw structured extraction.
> * Normalized event details.
> * Values persisted to the draft.
> * AI processing time.
> * Total upload processing time.
> * Actual API cost.
>
> Keep diagnostic files local, outside the repository, excluded from Git and disabled by default. Do not log credentials, authorization headers or flyer image contents. Define a retention and cleanup policy.
> 3. Close the testing gap.
> Add an end-to-end regression test using a synthetic or saved AI response that verifies extracted event details survive the complete pipeline and populate the corresponding editor fields.
> Include the Family Fun Day scenario, an overnight event, a missing-time scenario and an unrecognized city.
> No paid calls are needed for these regression tests.
> 4. Maintain one authoritative hands-on issues list.
> Consolidate the existing review and technical findings without losing any details. Distinguish confirmed defects, proposed improvements and unresolved findings.
> 5. Keep the scope narrow.
> Do not address the remaining cosmetic and UI improvements yet. Do not change the active model, tune extraction prompts, redesign the editor or expand M1a functionality.
> Keep GPT-6.2 Astra active and preserve all existing drafts and database isolation safeguards.
> After the blocking fixes are verified, return the application to me for hands-on testing.
> No migrations, merging, deployment, production changes or legacy Board changes are authorized.

**What this authorizes.**

- Hands-on testing is paused.
- A narrowly scoped blocking fix, covering exactly six things: time zone resolution, including a fallback when a city is not recognized; date display in the editor; start-time parsing, including time ranges; end-time preservation and population; overnight event handling; and preventing an unknown or unparseable time from silently becoming midnight. It follows the existing approved time zone and event creation rules. No new product behaviour without her approval.
- Development-only extraction diagnostics, capturing for each hands-on reading: the model used; the raw structured extraction; the normalized event details; the values persisted to the draft; the AI processing time; the total upload processing time; the actual API cost. The files are local, outside the repository, excluded from Git, and disabled by default. No credentials, no authorization headers, no flyer image contents. A retention and cleanup policy is to be defined.
- An end-to-end regression test, using a synthetic or saved AI response, verifying that extracted event details survive the whole pipeline and populate the corresponding editor fields. Scenarios: Family Fun Day, an overnight event, a missing time, an unrecognized city. No paid calls.
- One authoritative hands-on issues list, consolidating the review and technical findings without losing detail, and distinguishing confirmed defects, proposed improvements and unresolved findings.

**Not authorized.** The remaining cosmetic and UI improvements. Any change of the active model, tuning of extraction prompts, redesign of the editor, or expansion of M1a functionality. Migrations, merging, deployment, production changes, changes to legacy Boards. GPT-6.2 Astra stays active; existing drafts and database isolation safeguards are preserved. After the blocking fixes are verified, the application returns to her for hands-on testing.

### 12.106 A date with no usable start time is kept; what a draft and a published event require; time zone fallback clarified [DECIDED, Dec 7]

**Context.** Under §12.105 Claude Code, before writing any code, listed each behaviour it intended for the blocking fix beside the rule approving it, and raised one question for which no approved rule exists. The draft stores the start as a single date-and-time value, and today the editor keeps a date only when a start time is also entered: one save with Starts empty clears the date. When a flyer gives a date but no usable start time, it offered: A, the date filled in and Starts blank, the date surviving saves until a start time is typed, by a small "time not known" marker in the draft's existing JSON details (not a migration, but a change to what the draft save request accepts); B, Date, Starts and Ends all left empty; C, the date shown and then cleared by the first save without a start time. It recommended A. It also noted that the existing Family Fun Day draft (`cmxdii96n0000tsek7gzzyf7j`) was stored with a midnight start by the old code and will show Starts 12:00 AM after the fix, which cannot tell that the time was never real.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. It found the listed behaviours tied to approved rules or to §12.105, recommended A, said C should be ruled out in any case, and asked that a state spanning two time zones not be guessed. It reminded her that its earlier proposal (name, date and start time required before continuing) had not been confirmed.

**Daaliyah's ruling (verbatim).**

> My rulings for §12.106:
> Option A is approved.
> When the flyer contains a valid, complete date but no usable start time:
>
> * Populate the date.
> * Leave Starts blank.
> * Preserve the date across saves, navigation and reopening the draft.
> * Do not substitute midnight.
> * Use the existing draft JSON details to distinguish an unknown start time from an explicitly specified midnight.
> * No database migration is authorized.
>
> Draft and publishing behavior:
>
> * Incomplete event details may be saved as a draft.
> * Event name, date and start time are required before publishing.
> * End time remains optional.
> * Do not discard valid information because another field is incomplete.
> * Preserve all existing approved publishing requirements.
>
> Timezone clarification:
>
> * When a city is unrecognized, continue evaluating the venue address.
> * If a state spans multiple time zones and the available location information cannot resolve the correct zone, use the organizer's device timezone.
> * Never override a timezone explicitly selected by the organizer.
>
> Add regression coverage for:
>
> * Complete date with missing start time.
> * Date preservation across saves and reopening.
> * Explicit midnight versus unknown time.
> * Missing end time.
> * Overnight events.
> * Ambiguous timezone resolution.
>
> Do not modify the existing Family Fun Day draft. I will upload the flyer again following verification.
> All other §12.105 scope and restrictions remain unchanged. Record these decisions in §12.106 before implementation.

**What this settles.**

| Item | Before | Now |
|---|---|---|
| A complete date with no usable start time | No rule. The date was cleared by a save without a start time, or stored with a midnight start. | Option A. The date is populated; Starts is left blank; the date is preserved across saves, navigation and reopening; midnight is never substituted. |
| Unknown start time against an explicit midnight | Indistinguishable | Distinguished by a marker in the draft's existing JSON details. No database migration. |
| Saving a draft | The date depended on a start time being present | Incomplete event details may be saved as a draft. Valid information is not discarded because another field is incomplete. |
| Publishing | The design session's proposal (name, date, start time required before continuing) was unconfirmed | Event name, date and start time are required before publishing. End time remains optional. All existing approved publishing requirements are preserved. |
| Unrecognized city | Blocked the address from being evaluated | The venue address continues to be evaluated. |
| A state spanning more than one time zone | Not stated | If the available location information cannot resolve the zone, the organizer's device time zone is used. |
| A time zone the organizer selected | Never replaced (§12.3) | Confirmed: never overridden. |

Regression coverage to be added: a complete date with a missing start time; date preservation across saves and reopening; explicit midnight against unknown time; a missing end time; overnight events; ambiguous time zone resolution.

The existing Family Fun Day draft is not modified. Daaliyah uploads the flyer again after verification.

**Status.** All other scope and restrictions of §12.105 are unchanged: the fix stays within its six items; no remaining UI or cosmetic work; no change of the active model, the extraction prompts, the editor's design or M1a's scope; GPT-6.2 Astra stays active; no migrations, merging, deployment, production changes or changes to legacy Boards.

### 12.107 Blocking fix verified; AM/PM range convention approved; diagnostics retention approved and capture enabled for this session; hands-on testing resumes [DECIDED, Dec 7]

**Context.** Under §12.105 and §12.106 Claude Code built the blocking fix (commit `fdac49b`; head `02e7464e27d6cded297266624c4875c0e185d318`, branch `feat/daali-events-slice-d1`, pushed) and reported: time zone from the city, then the venue address, then the device zone sent with the upload, a state spanning two zones never guessed, an organizer-chosen zone never replaced; a saved date shown once the device zone is known; ranges parsed; the end time written to the draft; an end earlier than the start placed on the next day; an unknown time stored as no time, with the §12.106 marker in the draft's details and no migration; times converted in the event's zone. Name, date and start time were already required before publishing, so nothing was added there and there is no new wording. Development-only diagnostics: switched on by `DAALI_EXTRACTION_DIAGNOSTICS=on`, development server only, files in `C:\Users\dtate\daali-extraction-diagnostics` (a folder inside the repository is refused), retention 14 days and at most 200 records. It raised as unsettled: a range with AM/PM on one side only ("11 – 3 PM") gives the bare side whichever half of the day puts it before the end, and a range with neither is left blank; if neither the browser nor the flyer gives a zone, a timed reading keeps the date but not the time; one suite needs `ANON_DRAFT_TOKEN_SECRET` set; the benchmark harness shares the reading code, so a future benchmark run would score times differently. Evidence: `C:\Users\dtate\daali-backups\blocking-fix-2026-12-07\`.

**Design-session verification.** The design session cannot open the repository `lmstech23/Squares`; this rests on the saved evidence. The package: 8 files, all matching `SHA256SUMS.txt`, no key pattern. In the patch: no migration and no change to `schema.prisma`; the reader files change only to pass the model's raw JSON to the diagnostics; the extraction instructions are unchanged. Saved test output: 250 of 250 unit tests; 8 of 8 new end-to-end tests (Family Fun Day; overnight; missing time; explicit midnight against unknown; missing end time; unrecognized city; ambiguous zone; a zone the organizer chose); 147 of 147 in the four existing suites that use the changed code; typecheck clean. The full regression was not run. Settings as saved in the evidence: the application resolves to `gpt-6.2-astra`; only the OpenAI authorization set; no ceiling override. The Family Fun Day draft `cmxdii96n0000tsek7gzzyf7j` is unchanged and still holds the midnight start stored by the old code. Not yet verified by anyone: the fix as seen by Daaliyah in the application.

**Daaliyah's ruling (verbatim).**

> My rulings for §12.107:
>
> 1. H-013: Approve the implemented AM/PM interpretation convention for common time ranges. Where neither AM nor PM is specified and the time cannot be confidently resolved, leave it blank. Inferred times remain subject to organizer confirmation.
> 2. Diagnostic retention: Approve the 14-day retention period and maximum of 200 records for local development testing. Keep diagnostics disabled by default, outside the repository and unavailable in production. Disable capture when hands-on testing concludes.
> 3. Enable development-only extraction diagnostics for my current hands-on testing session. Confirm the setting is active without making a paid API call.
> 4. Preserve the existing Family Fun Day draft without opening or modifying it. I will upload the flyer again as a new draft.
> 5. Keep Astra active and all remaining issues in the consolidated hands-on issues list.
> 6. Resume hands-on testing. No additional enhancements or unrelated fixes are authorized.
>
> All existing database, migration, merging, deployment, production and legacy Board restrictions remain in effect.

**What this settles.**

- *AM/PM in a range (H-013).* The implemented convention is approved for common time ranges: where one side of a range carries AM or PM, the other side takes the half of the day that puts the start before the end. Where neither is specified and the time cannot be confidently resolved, it is left blank. Inferred times remain subject to the organizer's confirmation.
- *Diagnostics retention.* 14 days and at most 200 records, for local development testing. Diagnostics stay disabled by default, outside the repository and unavailable in production. Capture is disabled when hands-on testing concludes.
- *Diagnostics for this session.* Enabled for her current hands-on testing. The setting is confirmed active without a paid call.
- The existing Family Fun Day draft is preserved, neither opened nor modified. She uploads the flyer again as a new draft.
- GPT-6.2 Astra stays active. All remaining issues stay in the consolidated list (`C:\Users\dtate\Downloads\daali-handson-flyers-dec7\handson-issues.md`).
- Hands-on testing resumes. No additional enhancements or unrelated fixes are authorized.

**Status.** All existing database, migration, merging, deployment, production and legacy Board restrictions remain in effect.

### 12.108 "Upload new flyer": replacement behaviour redefined; H-019 and H-021 authorized as blocking fixes [DECIDED, Dec 7]

**Context.** With diagnostics on (§12.107), Daaliyah uploaded the Family Fun Day flyer into a new draft (`cmxdph5rh0000tsig9omgfvc3`) and then, from that draft's editor, the 25th Church Anniversary flyer by "Scan different flyer". Claude Code reported from the server log and the diagnostics files: the Family Fun Day reading was applied with Sat 17 Apr 2027, 11:00 AM to 3:00 PM, zone America/New_York found from "GA" in the address, which confirms the §12.105 and §12.106 fix on a real reading; the church flyer was read correctly by `gpt-6.2-astra` (AI time 14.9 s, $0.025704) and held for Yes/No. Two defects in the rescan path, both predating the fix: the upload component never clears its full-screen reading overlay, so after a rescan it stays on top of the editor and hides the Yes/No box, and a reload drops the held reading (H-019); and a rescan replaces the draft's flyer image at once, before any answer, leaving a draft showing one event's flyer with another event's details (H-021). The red "1 Issue" indicator (H-003) was found to be a hydration mismatch caused by an attribute (`xk-pk-bridge`) added to the page in her browser, not by Daali, and is closed.

The rule until now (§12.72 and the Slice D checklist recorded in §12.78): "Scan different flyer" keeps the organizer's typing and replaces the old flyer values, after "Use these details from your flyer?" Yes/No; answering No still counts as a scan.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. It explained that the half-replaced draft was the defect and not the design, set out the difference between the approved rule and full removal (what happens to what the organizer typed), and recommended fixing H-019 and H-021 as blocking.

**Daaliyah's ruling (verbatim).**

> My rulings for §12.108:
> A host who uploads the wrong flyer should never be required to restart the event creation process.
> Rename "Scan different flyer" to "Upload new flyer."
> Replacement behavior:
>
> 1. If the organizer has not manually added or edited information, retain the existing simple confirmation: "Use these details from your new flyer?"
>
> Upon confirmation, replace all previous flyer-derived information and the cover image. Do not carry over details that are absent from the new flyer.
>
> 2. If the organizer has manually added or edited information, offer two options:
>
> * Replace everything.
> * Keep what I added.
>
> 3. Replace everything must provide a clean slate within the existing draft, removing previous event information and applying the new flyer details.
> 4. Keep what I added must preserve the organizer's manual contributions while replacing previous flyer-derived information.
> 5. Canceling, declining, dismissing or failing to read the new flyer must leave the existing draft and cover unchanged.
> 6. Apply the confirmed replacement details and cover together. Never leave a draft displaying one event's flyer with another event's information.
>
> Authorize H-019 and H-021 as narrowly scoped blocking fixes, together with the approved replacement behavior.
> Add regression tests for both replacement options, cancellation, failed readings, and successful completion of the reading overlay.
> Do not modify my existing drafts, change the active AI model, tune extraction prompts or address unrelated UI findings.
> All existing database, migration, deployment, merging, production and legacy Board restrictions remain in effect.

**Accompanying image.** With the ruling she sent a picture of a dialog: heading "Import details from the new flyer?"; line "This event already has information saved. Choose how to apply the new flyer."; two choices, "Replace existing details" ("Overwrite current event details with information from the new flyer.") and "Preserve custom details" ("Add new flyer details while keeping information you entered manually."); buttons "Cancel" and "Continue". Its wording differs from the wording in the ruling ("Replace everything", "Keep what I added"). Which wording is final is NOT settled by this section and is to be confirmed by her before visual acceptance.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Principle | | A host who uploads the wrong flyer is never required to restart event creation. |
| The link | "Scan different flyer" | "Upload new flyer" |
| Organizer has not manually added or edited anything | "Use these details from your flyer?" Yes/No | The simple confirmation is retained, worded "Use these details from your new flyer?". On confirmation, all previous flyer-derived information and the cover image are replaced. Details absent from the new flyer are not carried over. |
| Organizer has manually added or edited information | Typing kept, old flyer values replaced, on Yes | Two options are offered: Replace everything; Keep what I added. |
| Replace everything | Not offered | A clean slate within the existing draft: previous event information removed, the new flyer's details applied. |
| Keep what I added | The only behaviour | The organizer's manual contributions are preserved; previous flyer-derived information is replaced. |
| Cancel, decline, dismiss, or a reading that fails | The flyer image was replaced at once (H-021) | The existing draft and its cover are left unchanged. |
| Details and cover | Could diverge | Applied together on confirmation. A draft never shows one event's flyer with another event's information. |

Unchanged: a declined reading still counts as a scan (§12.72); the scan limits; the $5 ceiling.

**Authorized.** H-019 (the reading overlay is cleared when the reading completes) and H-021 (the cover changes only with the confirmed details), as narrowly scoped blocking fixes, together with the replacement behaviour above. Regression tests for both replacement options, cancellation, failed readings, and successful completion of the reading overlay.

**Not authorized.** Modifying her existing drafts. Changing the active AI model. Tuning extraction prompts. Addressing unrelated UI findings. Migrations, deployment, merging, production changes, changes to legacy Boards.

### 12.109 Wording of the "Upload new flyer" choice: the picture's wording is used [DECIDED, Dec 7]

**Context.** §12.108 left one point open: the ruling named the two options "Replace everything" and "Keep what I added", while the picture sent with it used different words. The design session asked which wording she wanted and said it preferred the ruling's.

**Daaliyah's ruling (verbatim).**

> use what is in the picture. the pic is in downloads

**What this settles.** For the case where the organizer has manually added or edited information, the dialog uses the picture's wording:

- Heading: "Import details from the new flyer?"
- Line under it: "This event already has information saved. Choose how to apply the new flyer."
- First choice: "Replace existing details", with "Overwrite current event details with information from the new flyer."
- Second choice: "Preserve custom details", with "Add new flyer details while keeping information you entered manually."
- Buttons: "Cancel" and "Continue".

The behaviour is as ruled in §12.108 and is not changed by the wording: "Replace existing details" is the clean slate of §12.108 item 3 ("Replace everything"); "Preserve custom details" is §12.108 item 4 ("Keep what I added"); "Cancel" leaves the draft and its cover unchanged (item 5). The picture shows "Replace existing details" selected.

The design session did not find the picture in her Downloads folder by date, and saved the copy she sent in this chat as `C:\Users\dtate\Downloads\daali-upload-new-flyer-dialog-reference.png` (SHA256 `fd837f012bed08fc52b59c7da102304c92c25e304e1529603b916e34313fbaef`, 276,061 bytes) for Claude Code to work from.

**Still open.** Whether "Replace existing details" also resets the page's style (title font, page colors). The simple confirmation for a draft with nothing manual stays "Use these details from your new flyer?" (§12.108 item 1). Visual acceptance of the built dialog, at desktop and phone widths, is hers.

**Status.** Scope and restrictions as in §12.108.

### 12.110 Sign-in required for "Upload new flyer" and "Continue" when anonymous; limits on anonymous organizers; documented, not authorized [DECIDED as requirements, Dec 7]

**Correction to the record.** §12.109 gives the reference picture `C:\Users\dtate\Downloads\daali-upload-new-flyer-dialog-reference.png` as 276,061 bytes with SHA256 `fd837f01…`. Those are the figures of the design session's working copy. The file as saved on her computer is **281,831 bytes, SHA256 `7186b0713c6eab97e7dd534a6108c4b972696fcf2a165a01b12eecc86b42acc3`**, as Claude Code found and the design session confirmed. The picture and its wording are the same. §12.109 is otherwise unchanged.

**Context.** Under §12.108 and §12.109 Claude Code built "Upload new flyer" (commit `e4b1f01`, head `fa152bf`, pushed; evidence `C:\Users\dtate\daali-backups\upload-new-flyer-2026-12-07\`, verified by the design session: 16 files matching the checksum file, no migration, no change to the extraction instructions; captures of the two-choice dialog matching the reference picture). It reported, among other things, that for a signed-in host the first save turns a complete draft into an event, after which "Upload new flyer" is refused with "That draft is now an event." (H-022). The design session cannot open the repository `lmstech23/Squares`. Her rulings on the captures, page style and the other points raised with that report are still to come.

Rules in force until now that this section touches: a visitor not signed in may scan 3 flyers a day (§12.7, §12.78); the editor tells an anonymous organizer "Sign in to keep your draft and access it later"; an anonymous draft carries an expiry date.

**Daaliyah's clarification (verbatim).**

> Product clarification:
> Keep "Upload new flyer" and "Continue" visible to all organizers.
> For anonymous organizers, clicking either button must trigger a sign-in pop-up.
>
> * Upload new flyer: Require authentication before opening file selection.
> * Continue: Require authentication before proceeding.
> * Dismissing the pop-up returns the organizer to their existing draft without losing any work.
> * Successful authentication preserves the entire draft and resumes the intended action.
> * Anonymous organizers are limited to one initial flyer upload and one temporary draft.
> * Anonymous drafts and uploaded flyers are removed when the organizer closes Daali.
> * These restrictions do not apply to signed-in organizers.
>
> Reuse the existing authentication component wherever possible.
> Enforce these restrictions on the server as well as the UI.
> Document the revised requirements. No implementation is authorized yet.

**The revised requirements.**

| Item | Before | Now (requirement, not yet authorized to build) |
|---|---|---|
| "Upload new flyer" and "Continue" | Shown to everyone; usable while anonymous | Stay visible to all organizers. For an anonymous organizer, clicking either opens a sign-in pop-up. |
| Upload new flyer, anonymous | Opens file selection | Authentication is required before file selection opens. |
| Continue, anonymous | Proceeds | Authentication is required before proceeding. |
| Dismissing the pop-up | | Returns the organizer to the existing draft with no work lost. |
| Successful authentication | | The entire draft is preserved and the intended action resumes. |
| Anonymous organizer's allowance | 3 scans a day | One initial flyer upload and one temporary draft. |
| Anonymous drafts and uploaded flyers | Kept until the draft's expiry date | Removed when the organizer closes Daali. |
| Signed-in organizers | | None of these restrictions apply. |
| Authentication | | The existing authentication component is reused wherever possible. |
| Enforcement | | On the server as well as in the UI. |

**Open points the design session will bring to her before any implementation is authorized.** None is decided here.

1. Which button "Continue" names. The editor's button reads "Save and continue"; the two-choice dialog of §12.109 also has a "Continue", but an anonymous organizer cannot reach that dialog once "Upload new flyer" requires sign-in. The design session reads it as the editor's "Save and continue".
2. What "closes Daali" means in practice. A server cannot reliably see a browser or a tab being closed. It needs a definition, such as the end of the browser session together with a short server-side expiry.
3. New organizers. Daali's sign-in currently admits only accounts that already exist, and the sign-in page in Daali's style is still on the list of designs owed. A pop-up that an anonymous first-time organizer must pass needs a way to create an account.
4. Signed-in hosts after the first save (H-022). Whether "Upload new flyer" must keep working once the draft has become an event, and whether that still holds after publishing.
5. The existing line "Sign in to keep your draft and access it later." and the 3-a-day limit, which these requirements replace or change.
6. A pop-up design at desktop and phone widths, for her approval before acceptance.

**Status.** Documented only. No implementation is authorized by this section. All existing restrictions remain in force: no migrations, merging, deployment, production changes or changes to legacy Boards; GPT-6.2 Astra stays active for hands-on testing.

### 12.111 Anonymous organizers and authentication: open points of §12.110 ruled; requirements and dependencies documented; no code authorized [DECIDED as requirements, Dec 7]

**Context.** §12.110 documented the requirement that an anonymous organizer must sign in before "Upload new flyer" or "Continue", and listed six open points. The design session cannot open the repository `lmstech23/Squares`; what exists in the code today is to be reported by Claude Code and is not asserted here.

**Daaliyah's rulings (verbatim).**

> Product rulings:
>
> 1. Confirmed: "Continue" refers to the editor's "Save and continue" button.
> 2. Anonymous organizers receive one initial flyer upload and one temporary draft. Clicking "Upload new flyer" or "Save and continue" triggers the authentication pop-up.
> 3. Anonymous drafts must not be resumable after the organizer closes Daali. Propose a 30-minute server-side cleanup grace period for abandoned sessions. Active sessions must not expire, and refreshing must not delete work. The cleanup mechanism requires technical review.
> 4. The authentication pop-up must support both existing users and first-time organizers:
>    * Sign in
>    * Create an account
>
> Successful authentication must preserve all existing work.
>
> 5. Signed-in organizers must retain the ability to upload replacement flyers throughout the unpublished event creation process, regardless of the underlying database record type.
>
> Published event replacement behavior is deferred until we define the published event editing experience.
>
> 6. Replace the existing sign-in message with:
> "Sign in to save your event and pick up where you left off."
> 7. Prepare desktop and mobile authentication pop-up designs for approval. The authentication experience should be reusable throughout Daali.
> 8. Confirm whether signed-in organizers have any existing limits on saved drafts or unpublished events. This question remains unanswered.
>
> Document these requirements and identify implementation dependencies. No code changes are authorized yet. Continue hands-on flyer testing.

**The requirements, as they now stand (§12.110 with these rulings).**

| # | Requirement |
|---|---|
| R1 | "Upload new flyer" and the editor's "Save and continue" stay visible to all organizers. |
| R2 | An anonymous organizer has one initial flyer upload and one temporary draft. |
| R3 | For an anonymous organizer, clicking "Upload new flyer" or "Save and continue" opens the authentication pop-up. For "Upload new flyer" this happens before file selection opens. |
| R4 | The pop-up offers both "Sign in" (existing users) and "Create an account" (first-time organizers). |
| R5 | Dismissing the pop-up returns the organizer to the existing draft with no work lost. |
| R6 | Successful authentication preserves all existing work and resumes the intended action. |
| R7 | An anonymous draft is not resumable after the organizer closes Daali. Proposed: abandoned sessions are cleaned up on the server after a 30-minute grace period, the draft and its uploaded flyer together. An active session must not expire, and refreshing must not delete work. The mechanism requires technical review before it is built. |
| R8 | A signed-in organizer can upload a replacement flyer throughout unpublished event creation, whatever the underlying database record type. (This answers H-022 for unpublished events.) |
| R9 | Replacement on a published event is deferred until the published event editing experience is defined. |
| R10 | The line "Sign in to keep your draft and access it later." is replaced by "Sign in to save your event and pick up where you left off." |
| R11 | The authentication experience is reusable throughout Daali, reusing the existing authentication component wherever possible. |
| R12 | Every restriction is enforced on the server as well as in the UI. None applies to signed-in organizers. |

**Still unanswered (her item 8).** Whether signed-in organizers have any existing limits on saved drafts or unpublished events. To be confirmed from the code by Claude Code.

**Implementation dependencies identified by the design session.** Each is to be confirmed against the code before anything is authorized.

1. *Account creation.* Whether the existing authentication component can create an account or only signs in an existing one; how a first-time organizer's email is verified; what email Daali sends, from where, and whether that works on dev.
2. *Claiming the draft.* How an anonymous draft becomes the signed-in organizer's on authentication, so that R6 holds for both sign-in and account creation, including when the organizer already has drafts.
3. *Resuming the action.* After authentication, "Save and continue" can proceed on its own; a browser opens file selection only on a click, so resuming "Upload new flyer" may need one further click by the organizer.
4. *Anonymous allowance.* Replacing the 3-a-day anonymous scan limit (§12.7) with one upload and one draft, enforced on the server; what identifies an anonymous organizer for that purpose; the screens shown when the allowance is used up, since the approved limit screens were written for the old rule.
5. *Cleanup (R7).* How the server knows a session is active (for example a periodic signal from the open page), what counts as abandoned, what runs the cleanup, and deletion of the stored flyer image with the draft. Whether any of it needs a database change; no migration is authorized.
6. *Replacement for signed-in organizers (R8).* Today the first save by a signed-in organizer turns a complete draft into an event and "Upload new flyer" is then refused. The replacement of §12.108 has to work on an unpublished event as it does on a draft.
7. *Designs.* The authentication pop-up at desktop and phone widths, with Sign in and Create an account, in Daali's style, prepared by the design session for her approval; and the revised wording of R10 in place.
8. *Related open items.* Flyer images left in storage after a declined replacement (H-025); the privacy policy's mention of flyers and of account data; the sign-in page in Daali's style already on the list of designs owed.
9. *Tests.* Server-side refusals for an anonymous second upload, a second draft, an anonymous "Upload new flyer" and an anonymous save past the first step; preservation of work across dismissal, sign-in and account creation; cleanup not touching an active session or a signed-in organizer's drafts.

**Status.** Documented only. No code changes are authorized by this section. Hands-on flyer testing continues with GPT-6.2 Astra. No migrations, merging, deployment, production changes or changes to legacy Boards.

### 12.112 Authentication and anonymous-access work moved to the backlog; hands-on flyer testing is the priority [DECIDED, Dec 7]

**Daaliyah's ruling (verbatim).**

> We are getting away from the objective of this testing session.
> Document all authentication, anonymous access, draft retention and signed-in organizer findings in the appropriate backlog. Preserve the approved product decisions and outstanding questions.
> Do not begin designing or implementing authentication changes at this time.
> The immediate priority is completing hands-on Flyer-to-Event testing across all 20 flyers.
> During this testing, I want to focus on:
>
> * AI extraction accuracy.
> * Event details.
> * Date, time and timezone.
> * Tickets and admission.
> * Tables, sections and VIP.
> * Additional information.
> * Flyer replacement.
> * Event preview.
> * Overall organizer experience.
>
> Continue documenting defects and usability improvements without implementing fixes unless they prevent further flyer testing and I explicitly authorize them.
> Keep Astra active, diagnostics enabled and localhost:3010 available.
> Do not change authentication, account creation, draft retention, quotas, database architecture or existing organizer accounts.
> We will return to the authentication requirements after flyer testing is complete.

Earlier the same evening, on being told that signed-in organizers have no limit on saved drafts or unpublished events, she said (verbatim): "i eventually want to change this but not right now".

**What this settles.**

- The authentication pop-up designs asked for in §12.111 item 7 are NOT to be started now. No authentication design and no authentication implementation at this time.
- The immediate priority is completing hands-on Flyer-to-Event testing across all 20 flyers, with the nine areas of focus she lists.
- Defects and usability improvements continue to be documented, in `C:\Users\dtate\Downloads\daali-handson-flyers-dec7\handson-issues.md`. Nothing is fixed unless it prevents further flyer testing and she explicitly authorizes it.
- GPT-6.2 Astra stays active, diagnostics stay enabled, and `localhost:3010` stays available.
- No change to authentication, account creation, draft retention, quotas, database architecture or existing organizer accounts.

**BACKLOG: authentication, anonymous access, draft retention, signed-in organizers.** To be returned to after flyer testing is complete.

*Approved product decisions, preserved.* Requirements R1 to R12 of §12.111 stand as approved requirements, none authorized to build: "Upload new flyer" and "Save and continue" visible to all (R1); an anonymous organizer has one initial flyer upload and one temporary draft (R2); either button opens the authentication pop-up for an anonymous organizer, before file selection in the case of "Upload new flyer" (R3); the pop-up offers Sign in and Create an account (R4); dismissing it loses no work (R5); successful authentication preserves all work and resumes the action (R6); an anonymous draft is not resumable after the organizer closes Daali, with a proposed 30-minute server-side grace period, active sessions never expiring and a refresh never deleting work, the mechanism subject to technical review (R7); a signed-in organizer can replace the flyer throughout unpublished event creation whatever the record type (R8); published events deferred (R9); the line becomes "Sign in to save your event and pick up where you left off." (R10); the authentication experience reusable throughout Daali (R11); everything enforced on the server, nothing applying to signed-in organizers (R12).

*Findings, as reported by Claude Code from the code on Dec 7 (not independently verified; the design session cannot open the repository).*

- Sign-in has no passwords: a 6-digit code or a "Continue to Daali" link by email or text message, or Google. Sign in (`/sign-in`) admits existing accounts only; Create an account is a separate page (`/start`). Both are full pages (`AuthFrame`), not a pop-up. The code-entry step can confirm a code without leaving the page; Google and the emailed link take the organizer away from the page.
- A new account is sent to `/setup` and counts as finished only with a name, a confirmed phone (by text) and a confirmed email. Events itself needs only to know that someone is signed in.
- Claude Code states that dev uses the hosted Supabase project `iujjlgfrwavfhqatpqdy` for sign-in, "the same one production uses", and that an account created on dev is a real account there. The handoff records `iujjlgfrwavfhqatpqdy` as dev and `xfmonzvdlxbeskugrjmk` as production. UNRESOLVED and to be confirmed before any account-creation testing. Which mail and text services send the messages is configured in that project's dashboard and was not checked.
- Claiming: sign-in together with the draft's browser cookie makes an anonymous draft the organizer's in one step, the same for sign-in and new accounts, several drafts allowed. It also turns a complete draft into an event at once.
- Anonymous allowance today: 3 readings a day per anonymous visitor, a visitor being identified by the draft's browser cookie, plus 30 new drafts a day per network. Starting again deletes the previous anonymous draft, so a browser already holds one at a time. A cleared cookie resets the visitor.
- Draft retention today: each anonymous draft carries an expiry date and every read and save ignores an expired draft; the browser cookie lasts 7 days; a cleanup job exists (`/api/cron/expire-drafts`) but is not scheduled in `vercel.json` and does not delete images.
- Signed-in organizers: no limit on saved drafts, no limit on unpublished events, and their drafts never expire. Their only limits are 20 flyer readings a day and the spending ceiling.
- After a signed-in organizer's first save the draft becomes an event; the flyer id, its storage location and the record of which details came from the flyer are not copied to the event, and "Upload new flyer" works on drafts only (H-022).
- Cleanup options reviewed: (a) a signal from the open editor every few minutes that pushes the expiry to 30 minutes ahead, reusing the existing expiry date; (b) a cookie that ends with the browser session, which some browsers restore; (c) a signal on page close, not recommended because a refresh sends it too. Risks: phone browsers freeze background tabs and laptops sleep, so more than 30 minutes away would lose an anonymous draft; actual deletion needs the job scheduled, which takes effect on deployment and needs separate approval; a failure between deleting the image and the row can leave one orphaned.
- Size, by Claude Code's estimate: R10 wording very small; the pop-up medium, larger if name and phone must be inside it; anonymous gating medium; cleanup medium; R8 on unpublished events medium to large. No migration needed, unless rejected flyer images (H-025) are tracked with a new record.

*Outstanding questions, preserved.*

1. Whether dev and production share one sign-in project, and what account-creation testing would create and send.
2. Whether a first-time organizer gives a name and a phone number inside the pop-up or later, and when Events requires them. The account-completion rule may also serve Boards and is not to be changed here.
3. The definition of an active session for R7 (the design session proposed: the page is open and in front), and acceptance that more than 30 minutes away loses an anonymous draft.
4. Scheduling the cleanup job, which needs deployment approval.
5. That "one upload" can be reset by clearing cookies, with the per-network limit as the backstop.
6. One further click to resume "Upload new flyer" after sign-in.
7. New wording for the limit screens, written for 3 scans a day, and for "your flyer is saved" on a refused replacement (H-023).
8. How R8 is achieved: replacement on unpublished events, as her ruling points to, and not keeping drafts as drafts until publish.
9. Rejected flyer images left in storage (H-025).
10. The authentication pop-up designs at desktop and phone widths (§12.111 item 7), not started.
11. LATER, per her statement above: limits on signed-in organizers' saved drafts and unpublished events, and whether old drafts expire. Not now.

*Also still awaiting her rulings, from the "Upload new flyer" build (§12.108, §12.109):* visual acceptance of the captures; whether "Replace existing details" resets page style (H-027); the failed-reading behaviour (H-024); the limit wording (H-023).

**Status.** No code changes are authorized by this section. No migrations, merging, deployment, production changes or changes to legacy Boards.

### 12.113 Event Description under Verify Details (H-030); preview, Publish and guest page pending Slice C; requirements recorded, nothing authorized [DECIDED as requirements, Dec 7]

**Context.** During hands-on testing of flyer 02 (25th Church Anniversary Celebration), uploaded again as a new event after the fixes of §12.105 to §12.109, Daaliyah saw in the editor the date 05/16/2027, Starts 10:30 AM, Ends blank and Eastern Time, which is correct for that flyer. She then asked why no preview was shown, found that "Save and continue" on the last step (Additional Info) did nothing, and said: "I thought i asked for a 'description' box on the event details page? Host should not have to enter a description under 'additional info'".

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. From this addendum: §12.51 defines Slice C as the guest page, the previews and the Publish step, and the build order was changed to B, then D, then C, to reach flyer-upload testing sooner; Slices B and D are what has been built, so the live preview, the phone Preview, the Publish step and the guest page are not built. The approved guest page has an "About this event" block, and §12.44's safety limits give "Description and Additional Info: 5,000 characters each", so a description exists as a field of its own. The design session found no recorded ruling placing a Description box on the first step of the editor, and did not find such a request in the past chats it could search. Claude Code's confirmation of what exists in the code is still owed.

**Daaliyah's ruling (verbatim).**

> Understood. Continue hands-on flyer testing without beginning Slice C.
> Record the following product requirements:
> H-030 — Event Description
> Add a dedicated Description field under Verify Details. The host should not have to enter the event description under Additional Info.
> Description should populate the existing "About this event" section on the guest page.
> Additional Info should remain separate and be used for supplemental guest information, instructions and requirements.
> Record a future extraction enhancement for Daali to distinguish between event description content and supplemental information when reading flyers. Do not change the extraction instructions during the current testing session.
> Slice C
> Mark live preview, visual page style verification, Publish and guest page testing as pending Slice C, rather than failed functionality.
> Retain H-029 regarding the Save and continue button providing no feedback.
> No implementation is authorized. We are continuing hands-on flyer testing.

**Requirements recorded.**

| # | Requirement |
|---|---|
| D1 | A dedicated Description field under Verify Details. The host does not have to enter the event description under Additional Info. |
| D2 | The Description populates the existing "About this event" section on the guest page. |
| D3 | Additional Info remains separate, for supplemental guest information, instructions and requirements. |
| D4 | Future extraction enhancement: when reading a flyer, Daali distinguishes event description content from supplemental information. The extraction instructions are not changed during the current testing session. |

**Hands-on testing status.**

- Pending Slice C, and not failed functionality: the live preview; visual verification of page style (title font, page colors); Publish; the guest page.
- H-029 is retained: on the last step, "Save and continue" gives the organizer no feedback.
- Slice C is not begun.

**Status.** No implementation is authorized by this section. Hands-on flyer testing continues with GPT-6.2 Astra, diagnostics on. No migrations, merging, deployment, production changes or changes to legacy Boards.

### 12.114 Hands-on flyer testing paused; Slice C plan authorized (plan only); Sections & VIP addable by hand; design-against-build gap review [DECIDED, Dec 7]

**Context.** Hands-on testing with GPT-6.2 Astra had reached three flyers (PTA Family Fun Day; 25th Church Anniversary Celebration; Luxe & Bloom Grand Opening, uploaded at about 7:39 PM and not yet reviewed). Daaliyah found no preview, no Description field, a last step whose "Save and continue" leads nowhere, and an "Add to your page" list offering only Additional Info. Minutes earlier, in §12.113, she had ruled to continue testing without beginning Slice C; she then said: "i don't want to test anymore flyers until preview is shown, decription is shown, and VIP section is available".

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. From this addendum: Slice C is the guest page, the previews and the Publish step (§12.51), not built because the order was changed to B, D, C. The M1a scope recorded in section 8 of the Nov 22–25 addendum shows sections "as information only … under the step name 'Sections & VIP'", with "No VIP packages in M1a", and the step arising from the flyer; adding Sections & VIP by hand and the other "Add to your page" features were outside M1a. The design session asked which of three things "VIP section is available" meant and recommended a Slice C plan that includes the Description field.

**Daaliyah's ruling (verbatim).**

> I am pausing hands-on flyer testing until the organizer experience is sufficiently complete.
> Authorize preparation of the Slice C implementation plan, including:
>
> 1. Live desktop event preview.
> 2. Mobile event preview.
> 3. Guest-facing event page.
> 4. Publish step.
> 5. A dedicated Description field under Verify Details that populates "About this event."
> 6. Live preview updates for event details, tickets, sections, Additional Info, title font and page colors.
>
> Sections & VIP clarification:
> The organizer must be able to manually add Sections & VIP through "Add to your page," even when the uploaded flyer does not mention sections or VIP.
> Flyer detection should automatically suggest or enable relevant features, but the organizer's customization options must not be restricted by the contents of the flyer.
> For M1a, Sections & VIP may remain informational only. Paid reservations and payment processing are not authorized.
> Include this scope adjustment in the Slice C plan.
> Identify any gaps between the approved designs and the current implementation. I want to review those gaps together rather than discover missing functionality one flyer at a time.
> Keep the authentication enhancements and anonymous retention changes in the backlog.
> Keep Astra active and diagnostics enabled. Preserve my existing drafts.
> PLAN ONLY. No implementation, migrations, merging or deployment until I approve the plan.

**What this changes.**

| Item | Before | Now |
|---|---|---|
| Hands-on flyer testing | Continuing (§12.112, §12.113) | Paused until the organizer experience is sufficiently complete. |
| Slice C | Not begun | Preparation of the implementation plan is authorized. Plan only. |
| Slice C plan contents | Guest page, previews, Publish step (§12.51) | Live desktop event preview; mobile event preview; guest-facing event page; Publish step; the Description field under Verify Details that populates "About this event" (§12.113 D1, D2); live preview updates for event details, tickets, sections, Additional Info, title font and page colors. |
| Sections & VIP in M1a | A step that appears when the flyer mentions sections, information only | The organizer can also add Sections & VIP by hand through "Add to your page", whether or not the flyer mentions sections or VIP. In M1a it may remain informational only. This is a scope adjustment to M1a and is included in the Slice C plan. |
| Principle | | Flyer detection automatically suggests or enables relevant features. The organizer's customization options are not restricted by the contents of the flyer. |
| Gaps between the approved designs and the build | Found one flyer at a time | To be identified together, for her review. |

**Not authorized.** Implementation of any kind, migrations, merging or deployment, until she approves the plan. Paid reservations and payment processing. The authentication enhancements and the anonymous retention changes stay in the backlog (§12.112). The extraction instructions are unchanged (§12.113 D4 stays a future enhancement).

**Standing.** GPT-6.2 Astra stays active and diagnostics stay enabled. Her existing drafts are preserved. No production changes; legacy Board restrictions unchanged.

### 12.115 Gap review: five classes, and an M1a readiness checklist from the organizer's perspective [DECIDED, Dec 7]

**Context.** §12.114 authorized the Slice C plan (plan only) and a review of the gaps between the approved designs and the current implementation.

**Daaliyah's ruling (verbatim).**

> For the gap review, distinguish between:
>
> * Approved M1a functionality not yet implemented.
> * Implemented functionality that differs from the approved design.
> * Confirmed application defects.
> * Explicitly deferred functionality.
> * New product requirements requiring approval.
>
> Include a final M1a readiness checklist from the organizer's perspective, covering the complete journey from uploading a flyer through customizing, previewing and publishing an event.
> Identify everything that would prevent us from completing that journey.
> Do not silently defer previously approved M1a functionality or introduce new scope. Present all discrepancies for my review.

**What this settles.**

- Every entry in the gap review is placed in exactly one of five classes: approved M1a functionality not yet implemented; implemented functionality that differs from the approved design; confirmed application defect; explicitly deferred functionality (with the ruling that deferred it); new product requirement requiring approval.
- The review ends with an M1a readiness checklist from the organizer's perspective: the complete journey from uploading a flyer, through customizing and previewing, to publishing an event.
- Everything that would prevent that journey from being completed is identified.
- Previously approved M1a functionality is not silently deferred, and no new scope is introduced. All discrepancies are presented for her review.

**Status.** Plan and review only, as in §12.114. No implementation, migrations, merging or deployment.

### 12.116 Gap review and Slice C plan accepted as the planning baseline; consolidated M1a completion plan to be prepared; twelve rulings [DECIDED, Dec 7]

**Context.** Under §12.114 and §12.115 Claude Code prepared, with no code changed, a gap review with a readiness checklist and a first Slice C plan: `C:\Users\dtate\daali-backups\slice-c-plan-2026-12-07\` (`gap-review-and-readiness.md`, `slice-c-plan.md`), examined at head `aafeb9a` of `feat/daali-events-slice-d1`. Its main finding: everything from the end of editing onward is missing (preview, Publish step, page address, "Your event is live!", guest page, RSVP, guest list); Slice C alone does not complete the journey, publishing and the live screen being E1 and RSVP and the guest list E2; server code for publishing, RSVP, cancel and close exists with no screen using it. It listed new defects G-40 to G-46, placed Sections & VIP by hand in class 1 on the strength of Corrections Rev 3 item M5, and put eight questions to her.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`; "what the build does" rests on Claude Code's reading of the code. Verified: the three files match their checksum file; H-001 to H-030 are all accounted for; every class 4 entry cites a ruling; the plan adds no scope beyond §12.114, needs no migration, and leaves authentication, quotas and the extraction instructions alone. It corrected its own earlier statement that a nightlife flyer would bring up the Sections & VIP step (G-18: sections read from a flyer are parsed and dropped). Its recommendations to her differed from her rulings below on three points: it had recommended fixing G-41 with E1, leaving replacement for signed-in organizers to R8 in the backlog, and no VIP package entries in M1a.

**Daaliyah's ruling (verbatim).**

> The gap review and initial Slice C plan are accepted as the planning baseline. Prepare a consolidated completion plan covering the remaining M1a functionality.
> My proposed rulings:
>
> 1. Plan Slice C, E1 and E2 together, but retain separate implementation approvals and acceptance gates.
> 2. Establish two readiness milestones:
>    * Resume hands-on flyer testing once the editor, Description, manually addable Sections & VIP, desktop preview and mobile preview are complete.
>    * Complete M1a acceptance once publishing, public event pages, RSVP, confirmation, cancellation and the owner-only guest list with CSV export are functional.
> 3. Include G-41 in the Slice C plan as a data-preservation prerequisite. Flyer association, storage information and field provenance must survive draft-to-event conversion.
> 4. Include the correction for Upload new flyer on signed-in unpublished events. Do not permanently hide the functionality. Keep the broader authentication redesign in the backlog.
> 5. Allow informational VIP package entries alongside sections. No paid reservations, VIP purchases, payment processing or Stripe implementation. Identify any schema implications before implementation.
> 6. Automatically enable or suggest Sections & VIP when detected on a flyer. Hosts must also be able to add or remove it manually.
> 7. Allow organizers to customize their event even when required event details are incomplete. Enforce the approved required fields before publishing. Validation failures must provide clear feedback.
> 8. Retain the previously approved Publish layout and checklist. Do not redesign settled screens.
> 9. Preserve existing section-completeness requirements. Never fabricate missing prices, guest counts or quantities.
> 10. Correct the gap classifications for Description, preview, live updates and manually addable Sections & VIP. These are approved requirements awaiting implementation, not undecided product requirements.
> 11. Investigate G-46 with an appropriate regression test before classifying it as a confirmed defect.
> 12. Include a consolidated remediation schedule for all confirmed defects and approved functionality gaps. Identify which prevent flyer testing, which prevent M1a acceptance and which can remain deferred.
>
> Keep the authentication redesign, anonymous retention changes and extraction prompt enhancements in the backlog.
> Keep GPT-6.2 Astra active, diagnostics enabled and my existing drafts untouched.
> PLAN ONLY. No implementation, migration, merging, deployment or production changes until separately authorized.

**What this settles.**

| # | Ruling | Changes or confirms |
|---|---|---|
| 1 | Slice C, E1 and E2 are planned together. Each keeps its own implementation approval and its own acceptance gate. | New: one consolidated completion plan for the remaining M1a functionality. |
| 2 | Two readiness milestones. **Milestone 1, resume hands-on flyer testing:** the editor, Description, Sections & VIP addable by hand, desktop preview and mobile preview are complete. **Milestone 2, M1a acceptance:** publishing, public event pages, RSVP, confirmation, cancellation and the owner-only guest list with CSV export are functional. | New. |
| 3 | G-41 is in the Slice C plan as a data-preservation prerequisite: flyer association, storage information and field provenance survive draft-to-event conversion. | New placement. |
| 4 | The correction for "Upload new flyer" on a signed-in organizer's unpublished event is included. The functionality is not permanently hidden. | Takes R8 (§12.111) and G-42 out of the backlog and into the completion plan. The broader authentication redesign stays in the backlog. |
| 5 | Informational VIP package entries are allowed alongside sections. No paid reservations, VIP purchases, payment processing or Stripe implementation. Schema implications are identified before implementation. | Replaces "No VIP packages in M1a" (Nov 22–25 addendum section 8 item 11; §12.4) for informational entries only. |
| 6 | Sections & VIP is automatically enabled or suggested when detected on a flyer. Hosts can also add or remove it by hand. | Confirms the approved behaviour (G-18, G-19). |
| 7 | Organizers can customize their event while required details are incomplete. The approved required fields are enforced before publishing. Validation failures give clear feedback. | Settles G-21: the step-1 gate does not stay. Consistent with §12.106. |
| 8 | The previously approved Publish layout and checklist are retained. Settled screens are not redesigned. | Confirms. |
| 9 | Existing section-completeness requirements are preserved. Missing prices, guest counts or quantities are never fabricated. | Confirms. |
| 10 | Description, preview, live updates and manually addable Sections & VIP are approved requirements awaiting implementation, and are reclassified as such in the gap review (class 1, not class 5). | Correction to the gap review. |
| 11 | G-46 is investigated with an appropriate regression test before it is classed as a confirmed defect. | The test is to be planned; writing or running it needs authorization like any other implementation. |
| 12 | A consolidated remediation schedule covers all confirmed defects and approved functionality gaps, stating for each whether it prevents flyer testing, prevents M1a acceptance, or can remain deferred. | New. |

**Backlog, unchanged.** The authentication redesign, the anonymous retention changes (§12.112) and the extraction prompt enhancements (§12.113 D4).

**Still awaiting her rulings.** The reading-screen white box and wording (H-001); capitalization (H-004); the review-screen wording (H-006); the capacity wording (H-007, H-008); the capacity limits (H-009); and, from the "Upload new flyer" build, visual acceptance of the captures, page style on "Replace existing details" (H-027), the failed-reading behaviour (H-024), the limit wording (H-023) and rejected flyer images in storage (H-025).

**Status.** Plan only. No implementation, migration, merging, deployment or production changes until separately authorized. GPT-6.2 Astra stays active, diagnostics stay enabled, and her existing drafts are untouched. Legacy Board restrictions unchanged.

### 12.117 Consolidated M1a completion plan accepted in principle; VIP package table proposed; flyer detection Option B; Milestone 1 priority [DECIDED, Dec 7]

**Context.** Under §12.116 Claude Code prepared, with no code changed, a consolidated M1a completion plan, a corrected gap review and a remediation schedule: `C:\Users\dtate\daali-backups\m1a-completion-plan-2026-12-07\` (head `24a0807` of `feat/daali-events-slice-d1`, addendum synced through §12.116). Slice C is planned as commits C-1 to C-11, E1 as E1-1 to E1-6, E2 as E2-1 to E2-7. It reported that there is nowhere to store a VIP entry today; that on a draft none would need a migration, but on an event every clean option does (a new table, a "kind" column on sections, or a details column on events); and it put questions on flyer-detected sections (a: switch the step on with the printed lines as suggestions; b: also fill only the values printed; c: suggest without switching on), on events already converted on dev, on email on dev, and on how editable a published event is.

**Design-session review.** The design session cannot open the repository `lmstech23/Squares`. It verified the package (4 files matching the checksum file) and that the plan follows the twelve rulings of §12.116. It recommended building Slice C without VIP entries until designed and a migration authorized, option (a) for flyer detection, detection in Milestone 1, and no backfill. Her rulings below differ on the first two: VIP packages are planned now on a dedicated table, and detection is Option B.

**Daaliyah's ruling (verbatim).**

> The consolidated M1a completion plan is accepted in principle, subject to the following rulings.
> VIP packages
>
> * Use a dedicated VIP package table as the proposed storage architecture.
> * Prepare the schema, migration SQL, field mapping and proposed tests for review.
> * Refer to §3.3 of the approved addendum. The VIP package fields are already defined: Name, Description, Price and Quantity.
> * Refer to §4 for the guest-facing presentation.
> * Adapt the existing approved design for informational-only VIP packages in M1a.
> * No paid reservations, purchases or payment processing.
> * No migration execution is authorized.
>
> Flyer detection
>
> * Approve Option B.
> * Automatically enable Sections & VIP when relevant information is detected.
> * Populate only information explicitly provided by the flyer.
> * Leave missing values blank.
> * Allow the organizer to manually add, edit or remove entries.
> * Move flyer-detected sections into Milestone 1.
> * Identify any limitations in the existing extraction schema regarding VIP packages. Do not change extraction instructions without approval.
>
> Existing data
>
> * Do not backfill existing converted events or modify my drafts.
> * Correct the draft-to-event mapping for future conversions.
> * Identify any existing data requiring separate remediation.
>
> Other decisions
>
> * Accept logged RSVP confirmation emails in dev for now.
> * Submit the ten page-address messages together for review.
> * Approve "Use at least 3 characters for the event name."
> * Preserve the existing approved cancel-and-RSVP-again behavior unless I explicitly approve a change.
> * Published event editing rules remain a separate product decision.
> * Remaining guest-facing designs belong to E1/E2 and must not delay Milestone 1.
>
> Priority
> Complete the organizer experience necessary to resume hands-on flyer testing:
>
> 1. Editing with incomplete details.
> 2. Flyer preservation during draft conversion.
> 3. Replacement flyers for signed-in unpublished events.
> 4. Description.
> 5. Manually addable and flyer-detected Sections & VIP.
> 6. Informational VIP packages.
> 7. Shared guest-page renderer.
> 8. Live desktop preview.
> 9. Mobile preview.
>
> Return the revised Milestone 1 plan and VIP schema proposal for approval.
> Do not reopen settled product decisions or expand unrelated functionality.
> Keep Astra active, diagnostics enabled and my existing drafts untouched.
> No implementation, migration, merge or deployment is authorized by this ruling.

**What this settles.**

- *The plan* is accepted in principle, subject to these rulings. A revised Milestone 1 plan and a VIP schema proposal are returned for her approval.
- *VIP packages.* Proposed storage: a dedicated VIP package table. To be prepared for review: the schema, the migration SQL, the field mapping and the proposed tests. No migration is executed. Fields as already defined in section 3.3 of this addendum: Name (required), Description (optional, shown to guests), Price (required), "How many?" (a count). Guest-facing presentation per section 4 ("VIP PACKAGES" heading, one row per package: name, price, description, quantity), adapted for information only in M1a. No paid reservations, purchases or payment processing.
- *Flyer detection, Option B.* Sections & VIP is enabled automatically when relevant information is detected. Only information explicitly provided by the flyer is populated; missing values are left blank. The organizer can add, edit or remove entries by hand. Flyer-detected sections move into Milestone 1. Limitations of the existing extraction schema regarding VIP packages are to be identified. The extraction instructions are not changed without her approval.
- *Existing data.* No backfill of events already converted, and her drafts are not modified. The draft-to-event mapping is corrected for future conversions. Any existing data needing separate remediation is identified, not touched.
- *Other.* RSVP confirmation emails written to the log are accepted on dev for now. The ten page-address messages are submitted together for her review. "Use at least 3 characters for the event name." is approved. Published event editing rules remain a separate product decision. The remaining guest-facing designs belong to E1 and E2 and do not delay Milestone 1.
- *Milestone 1 priority, in her order:* editing with incomplete details; flyer preservation during draft conversion; replacement flyers for signed-in unpublished events; Description; manually addable and flyer-detected Sections & VIP; informational VIP packages; the shared guest-page renderer; the live desktop preview; the mobile preview.

**Discrepancy to be confirmed by her (E2; does not affect Milestone 1).** She rules: "Preserve the existing approved cancel-and-RSVP-again behavior unless I explicitly approve a change." The record shows two rulings: on Nov 28 (section 4.1; §12.2 E-5), changing an RSVP in M1a meant cancelling and RSVPing again; on Dec 1 (§12.50, Board 7) that was replaced: "A guest changes the quantity of a free RSVP in place. One live RSVP per guest still holds", with a cutoff at the event start. Claude Code's E2 plan follows §12.50. Which of the two she intends is NOT settled by this section and is to be confirmed before E2 is authorized.

**Design-session note.** Section 3.3's approved sub-line for the step reads "Set up group sections or standalone VIP packages with their own pricing.", which is the source of the wording the gap review listed as G-23.

**Status.** No implementation, migration, merge or deployment is authorized by this ruling. Settled product decisions are not reopened and unrelated functionality is not expanded. GPT-6.2 Astra stays active, diagnostics stay enabled, and her existing drafts are untouched. The authentication redesign, anonymous retention changes and extraction prompt enhancements stay in the backlog.

### 12.118 Sections & VIP detection clarified: recognize intent, populate what is printed, the host completes the rest [DECIDED, Dec 8]

**Context.** Under §12.117 Claude Code returned, with no code changed and no migration run, a revised Milestone 1 plan and a VIP package schema proposal: `C:\Users\dtate\daali-backups\m1a-milestone1-vip-2026-12-07\` (`A-milestone1-plan.md`, `B-vip-schema-proposal.md`; addendum synced through §12.117 at `d6704ad`). The design session verified the package (3 files matching the checksum file) and read the proposed SQL: migration 1 creates `daali_event_vip_packages` (name, description, priceCents, quantity, all blank-able; row-level security and the fail-closed check as on the sections table; no reservation or payment table); migration 2 drops NOT NULL on `daali_event_sections` guestCount, priceCents and quantity and drops quantity's default of 1, because today a section with a blank price or guest count cannot be saved and a blank "How many?" is saved as 1. Neither is run. On detection, Claude Code reported that the reading returns sections as free-text lines, that it cannot reliably tell a section from a VIP package, and proposed a rule: a line with a party size is a section, otherwise a VIP package. The design session put ten decisions to her with recommendations, including approval of that rule. Her rulings on those ten, on the two migrations and on the fifteen page-address messages are still to come. The design session cannot open the repository `lmstech23/Squares`.

**Daaliyah's clarification (verbatim).**

> Clarification for §12.118 — Sections & VIP detection:
> If the uploaded flyer mentions sections or VIP, Daali must automatically add "Sections & VIP" under Tasks.
>
> * If a price is explicitly listed, populate it.
> * If guest capacity is explicitly listed, populate it.
> * If a name or description is explicitly listed, populate it where applicable.
> * Leave unspecified fields blank.
> * Do not require complete information to activate the task.
> * If the flyer does not clearly distinguish between a section and a VIP package, activate the task and allow the host to make that selection.
> * The host can complete, edit, add or remove entries.
>
> If the flyer does not mention sections or VIP, the host can still manually add Sections & VIP through "Add to your page."
> Do not introduce another confirmation dialog or change the AI extraction instructions.
> The principle is simple: Daali recognizes the organizer's intent, populates available information and lets the host complete the rest.
> All other Milestone 1 requirements and implementation safeguards remain unchanged.

**What this settles.**

- *Principle.* Daali recognizes the organizer's intent, populates the information available, and lets the host complete the rest.
- A flyer that mentions sections or VIP automatically adds "Sections & VIP" to the organizer's list of steps (the editor labels that list "Steps"; she calls them tasks here). Complete information is not required to activate it.
- Populated only when explicitly listed: a price; a guest capacity; a name or description, where applicable. Unspecified fields are left blank.
- **When the flyer does not clearly distinguish a section from a VIP package, the step is activated and the host makes that selection.** This replaces Claude Code's proposed rule (a line with a party size is a section, otherwise a VIP package) for the unclear case: Daali does not decide it.
- The host can complete, edit, add or remove entries.
- A flyer that mentions neither does not prevent the host adding Sections & VIP by hand through "Add to your page" (§12.114, §12.116 ruling 6).
- No further confirmation dialog is introduced. The AI extraction instructions are not changed.

**Design point raised by this ruling, not decided here.** How an entry read from the flyer is shown when it is not yet a section or a VIP package, and how the host makes the selection, without a dialog. The design session is to propose it for her approval before it is built.

**Status.** All other Milestone 1 requirements and implementation safeguards are unchanged. No implementation, migration, merge or deployment is authorized by this section.

### 12.119 Sections & VIP detection kept simple; the design session's "From your flyer" proposal is not adopted [DECIDED, Dec 8]

**Context.** §12.118 left one design point open: how an entry read from a flyer is shown when it is not clearly a section or a VIP package. The design session proposed rows labelled "From your flyer" above the two cards, each with "Add as section" and "Add as VIP package".

**Daaliyah's ruling (verbatim).**

> I'm not sure why you are making this complicated. If VIP, sections, booths or any wording indicating, then add the Section & VIP Package to the task.

**What this settles.**

- The design session's proposal is not adopted. No "From your flyer" rows, no "Add as section" or "Add as VIP package" buttons, and no new wording.
- The rule is simple: when the flyer mentions VIP, sections, booths, or any wording indicating them, "Sections & VIP" is added to the organizer's steps.
- Read with §12.118, which stands: values the flyer explicitly lists (price, guest capacity, name or description) are populated where the flyer is clear about what they belong to; unspecified fields are left blank; where the flyer does not clearly distinguish a section from a VIP package, the step is simply active and the host makes the selection in the step as approved in section 3.3 ("Choose what you need", the Sections card and the VIP Packages card), completing, editing, adding or removing entries there. Daali does not decide the unclear case, and nothing extra is shown for it.
- No confirmation dialog. No change to the AI extraction instructions.

**Status.** All other Milestone 1 requirements and implementation safeguards are unchanged. No implementation, migration, merge or deployment is authorized by this section.

### 12.120 Milestone 1 implementation approved; both migration designs approved, to be rehearsed, with a stop before any persistent database [DECIDED, Dec 8]

**Context.** The plan being approved is Claude Code's revised Milestone 1 plan and VIP package schema proposal of Dec 7 (`C:\Users\dtate\daali-backups\m1a-milestone1-vip-2026-12-07\`: `A-milestone1-plan.md`, items M1-1 to M1-9; `B-vip-schema-proposal.md`, migrations 1 and 2), prepared under §12.117, verified by the design session (3 files matching the checksum file; the proposed SQL read), and read together with §12.116 to §12.119. The design session cannot open the repository `lmstech23/Squares`.

**Daaliyah's ruling (verbatim).**

> APPROVED — Milestone 1 implementation.
> 1. Product decisions
>
> * Approve both proposed migration designs.
> * "How many?" is optional for publishing informational sections and VIP packages.
> * VIP packages display the name, price, description and "Online reservations unavailable."
> * VIP descriptions are limited to 1,000 characters.
> * Manually added entries start with "How many?" blank.
> * If the flyer mentions VIP or sections, automatically populate Sections & VIP under Tasks, regardless of whether pricing or other details are provided.
> * Populate explicitly stated names, US-dollar prices and guest counts. Leave unspecified fields blank for the host to complete.
> * Place the optional Description box below Address.
>
> 2. Implementation authorization
> Proceed with the approved Milestone 1 implementation. No additional planning round is required unless a genuine implementation blocker is discovered.
> 3. Migration authorization
> Prepare both migrations and rehearse them against the disposable test database.
> Before applying either migration to a persistent database:
>
> * Identify the database currently serving localhost:3010.
> * Identify whether the hosted development database also requires the migrations.
> * Provide the exact target databases, commands, migration checksums and rehearsal results.
>
> Stop for my approval before applying the migrations to those databases.
> 4. Existing data and housekeeping
>
> * Leave the existing Church Anniversary event untouched. We will upload the flyer again during testing.
> * Defer H-018 flyer-image cleanup. No image deletion is authorized.
> * Preserve all existing drafts and events.
>
> 5. Restrictions
>
> * No production changes.
> * No merging or deployment.
> * No authentication redesign.
> * No AI extraction prompt changes.
> * No E1 or E2 implementation.
> * Keep Astra active and diagnostics enabled.
>
> Record these decisions in the authoritative addendum and proceed with Milestone 1.

**Product decisions.**

| Item | Decision |
|---|---|
| Migration designs | Both approved as designed: migration 1, the table `daali_event_vip_packages`; migration 2, section guest count, price and "How many?" may be blank, and "How many?" no longer defaults to 1. |
| "How many?" | Optional for publishing informational sections and VIP packages. |
| VIP package on the guest page | Name, price, description and "Online reservations unavailable." |
| VIP description | At most 1,000 characters. |
| Entries added by hand | Start with "How many?" blank. |
| Flyer mentions VIP or sections | Sections & VIP is added to the organizer's steps automatically, whether or not pricing or other details are given (§12.118, §12.119). |
| What is populated | Explicitly stated names, US-dollar prices and guest counts. Unspecified fields are left blank for the host to complete. |
| Description | An optional box below Address on Verify Details (§12.113 D1 to D3). |

**Authorized.**

1. *Implementation of Milestone 1*, on dev: editing with incomplete details; flyer preservation during draft-to-event conversion, for future conversions; replacement flyers for signed-in organizers' unpublished events; Description; Sections & VIP addable by hand and flyer-detected; informational VIP packages; the shared guest-page renderer; the live desktop preview; the mobile preview. No further planning round unless a genuine implementation blocker is found.
2. *Migrations:* preparing both, and rehearsing them against the disposable test database.

**Stop point.** Before either migration is applied to any persistent database, Claude Code identifies the database serving `localhost:3010`, states whether the hosted development database also requires the migrations, and provides the exact target databases, commands, migration checksums and rehearsal results. It then stops for her approval. Applying a migration to a persistent database is NOT authorized by this section.

**Existing data and housekeeping.** The existing Church Anniversary event is left untouched; the flyer will be uploaded again during testing. The H-018 flyer-image cleanup is deferred; no image deletion is authorized. All existing drafts and events are preserved.

**Not authorized.** Production changes. Merging or deployment. The authentication redesign. Changes to the AI extraction prompt. E1 or E2 implementation. GPT-6.2 Astra stays active and diagnostics stay enabled. Legacy Board restrictions unchanged.

**Carried forward, unaffected by this section.** Visual acceptance of each Milestone 1 screen against the approved designs, at desktop and phone widths, is hers (§12.56). Still awaiting her rulings: the fifteen page-address messages (E1); cancel-and-RSVP-again against change in place (E2, §12.117); and H-001, H-004, H-006 to H-009, H-023 to H-025 and H-027 from the hands-on issues list.

### 12.121 Milestone 1 built; both migrations approved for the local database only; product rulings on the guest page and two recorded defects [DECIDED, Dec 8]

**Context.** Under §12.120 Claude Code built Milestone 1 in eleven commits, with the two migrations in one more, pushed to `feat/daali-events-slice-d1` (head `99f0373`): M1-1 `0d92291`; M1-2 `4009eab`; M1-3 `76d2e8e`; migrations `2a5ddf2`; M1-4 `fcd31bb`; M1-5a `b3d76f5`; M1-6 `6b1aee9`; M1-5b `076aa4c`; M1-7 `9816948`; M1-8 `2e0564e`; M1-9 `0ac0a1e`. It stopped at the migration stop point with neither migration applied to a persistent database, and reported: the database serving `localhost:3010` is the local Docker database `daali-dev-db`, `localhost:55433/daali_dev`, which needs both; the hosted development database was not checked and was left alone; two clean replays of all 38 migrations on the disposable test database. Until the migrations are applied, the editor of any already-converted event fails on 3010, because that page now reads the VIP table. It raised: "Upload new flyer" on an event cannot fully clear the slate, since an event's name, start and time zone cannot be blank, so where the new flyer lacks one the event keeps its old value; a Sections & VIP step with no entries is remembered on a draft but on an event only until reload; a proposed line "This event is already published."; "ET" added to the guest page's date line; sections shown by size ("8-person section") and not by name. Evidence: `C:\Users\dtate\daali-backups\m1a-milestone1-build-2026-12-08\`.

**Design-session verification.** The design session cannot open the repository `lmstech23/Squares`; this rests on the saved evidence. The package: 60 files, all matching `SHA256SUMS.txt`, no key pattern. The two migration files hash to `988697e97cd9729aa7be0c2250e5efa52458acd319b37ded6ccb219185accd6c` (`20261208000000_daali_m1a_vip_packages`) and `2ae57d02e3ece65917d082e9a2bb28b2415e3aa8b82d47918444205b341f13bd` (`20261208000100_daali_m1a_section_blanks`), and contain the approved design: one new table with row-level security enabled, privileges revoked from PUBLIC, anon and authenticated and granted to service_role; and four ALTER statements on `daali_event_sections` dropping NOT NULL on guestCount, priceCents and quantity and the default on quantity. Nothing is dropped or deleted. The patches touch no extraction instruction, no authentication, no quota and no settings file. Saved test output: unit 694 of 694; the Milestone 1 database suite 22 of 22; the related suites with 0 failures; both rehearsals ending "All migrations have been successfully applied." The design session viewed captures of the editor with the live preview, Sections & VIP with entries, the guest page beside the approved design, and the phone preview, and noted: the Description box is below the fold in the captures and was not seen; the guest page's text is noticeably smaller than the approved design; the rehearsal log prints the disposable test database's connection string with its password; and the proposed backup command relies on Windows shell redirection of a binary file.

**Daaliyah's ruling (verbatim).**

> §12.121 — APPROVED: Milestone 1 local database migrations
> Approve applying both reviewed migrations exclusively to the local Docker database serving localhost:3010.
> Authorized target
>
> * Container: daali-dev-db
> * Host: localhost
> * Port: 55433
> * Database: daali_dev
>
> Authorized migrations
>
> * 20261208000000_daali_m1a_vip_packages
> * 20261208000100_daali_m1a_section_blanks
>
> Execution requirements
>
> 1. Confirm the application and migration commands target the authorized local database exclusively.
> 2. Verify both migration files against their complete approved SHA256 checksums.
> 3. Confirm these are the only two pending migrations.
> 4. Create a binary-safe database backup. Do not rely on Windows shell redirection that could corrupt the backup.
> 5. Verify the backup is readable and complete before proceeding.
> 6. Run pre-migration database containment verification.
> 7. Execute the migrations once using the verified local migration procedure.
> 8. Confirm both migrations were applied successfully.
> 9. Verify the VIP table, constraints, row-level security and grants.
> 10. Verify the three section columns allow null values.
> 11. Run post-migration containment verification.
> 12. Confirm existing records and drafts remain intact.
> 13. Verify that localhost:3010 loads existing converted events successfully.
>
> Stop on any unexpected result. No automatic retry, reset or undo.
> Product rulings
>
> * Approve the appropriate event time zone on the guest page.
> * Confirm that informational sections display guest capacity rather than the internal section name.
> * Approve "This event is already published."
> * Match guest-page typography to the approved design.
> * Record the loss of an empty Sections & VIP task after reloading an unpublished event as a persistence defect.
> * Record the retention of old event details following flyer replacement as an unresolved defect. Old values must not silently appear to have been extracted from a replacement flyer. No additional implementation is authorized for this defect yet.
> * Sanitize connection strings and passwords from evidence files, including disposable database credentials.
>
> Restrictions
>
> * No hosted development or production database access.
> * No existing-event backfill.
> * No orphan-image cleanup.
> * No authentication changes.
> * No extraction instruction changes.
> * No E1 or E2 implementation.
> * No merge or deployment.
> * No full regression without approval.
>
> Keep Astra active and diagnostics enabled.
> Report the migration results, verification evidence and application readiness. Stop for hands-on visual acceptance.

**Authorized.** Applying the two migrations named above, once, to the local Docker database only: container `daali-dev-db`, `localhost:55433`, database `daali_dev`. The complete approved checksums are those in the verification above. The thirteen execution requirements apply in order. On any unexpected result: stop; no automatic retry, reset or undo.

**Product rulings.**

| Item | Ruling |
|---|---|
| Time zone on the guest page | Approved: the appropriate event time zone is shown with the date. |
| Informational sections | Confirmed: they display guest capacity, not the internal section name. |
| Wording | "This event is already published." is approved. |
| Guest-page typography | To be matched to the approved design. |
| Persistence defect, recorded | An empty Sections & VIP step is lost after reloading an unpublished event. |
| Unresolved defect, recorded | After a flyer replacement on an event, old event details are retained where the new flyer lacks them. Old values must not silently appear to have been extracted from the replacement flyer. No additional implementation is authorized for this defect yet. |
| Evidence files | Connection strings and passwords are sanitized, disposable database credentials included. |

**Not authorized.** Access to the hosted development database or to production. Backfill of existing events. Orphan-image cleanup. Authentication changes. Extraction instruction changes. E1 or E2 implementation. Merge or deployment. A full regression without her approval. GPT-6.2 Astra stays active and diagnostics stay enabled.

**Next gate.** Claude Code reports the migration results, the verification evidence and the application's readiness, and stops for her hands-on visual acceptance, which is Milestone 1's gate.

### 12.122 Procedural deviation: containment check contacted the hosted project; migration procedure resumed with catalog-only verification [DECIDED, Dec 8]

**Her confirmation after §12.121 (verbatim, 10:42 AM).**

> Approved. Proceed with the authorized local database migrations and the two narrowly scoped corrections:
>
> * Match the guest-page typography to the approved design. Provide fresh desktop and mobile captures at 1440 and 390.
> * Sanitize connection strings and credentials from the evidence files.
>
> Do not redesign the guest page or introduce additional functionality.
> All previously established migration safeguards and restrictions remain in effect.
> Once completed, confirm localhost:3010 is ready for hands-on testing.
> No additional planning or implementation. I want to resume flyer testing.

**What happened.** Claude Code began the thirteen steps of §12.121 and stopped at step 6 with neither migration applied. Steps 1 to 5 as reported: the application and the migration command resolve only to `localhost:55433/daali_dev` (container `daali-dev-db`); both migration files match their complete approved checksums; exactly the two approved migrations are pending, with no failed or rolled-back rows; a backup written inside the container and copied out with `docker cp` to `C:\Users\dtate\daali-backups\daali_dev-pre-m1-migrations-2026-12-08.dump` (213,233 bytes, SHA256 beginning `fec52a34`, identical inside and outside the container; `pg_restore --list` reads 513 entries covering all 55 tables). A first backup attempt failed before writing anything, because Git Bash rewrote the `/tmp` path; it worked with that conversion switched off. Step 6: "DATABASE CONTAINMENT: PASS" for `daali_dev`, 55 tables, 0 failures.

**The deviation.** Run as the project instructions describe it, `verify-containment.mts` also sent 55 metadata-only HEAD requests to `iujjlgfrwavfhqatpqdy.supabase.co/rest/v1/…`, one per table, using the public anon key from `.env`. All were refused (HTTP 401) and no data was returned. It was not a database connection. §12.121 says "No hosted development or production database access." Claude Code reported this itself, stopped, and said it should have checked the script's flags before running it. The project contacted is the one the handoff records as dev; `xfmonzvdlxbeskugrjmk`, recorded as production, was not contacted. `daali_dev` is unchanged: 36 migrations in its log, reads only, and the one backup.

**Design-session verification.** The design session cannot open the repository `lmstech23/Squares`. The evidence package `C:\Users\dtate\daali-backups\m1a-migration-2026-12-08\`: 8 files, all matching the checksum file, no key pattern and no unmasked connection string; steps 1 to 6 are consistent with the report. It recommended the catalog-only mode, since the HTTP probes test a hosted project's public address and do not apply to a database that exists only on her computer.

**Daaliyah's ruling (verbatim, 10:55 AM).**

> APPROVED — Resume the local database migration procedure.
>
> * Record the hosted HTTP requests as a procedural deviation in §12.122.
> * Use `--catalog-only` for both pre-migration and post-migration containment verification.
> * Confirm that verification targets only the authorized local Docker database and makes no external HTTP requests.
> * Reconfirm the backup, migration checksums and pending migration count.
> * Complete steps 7–13 under the existing approved safeguards.
> * Complete the approved typography correction, fresh captures and evidence sanitization.
>
> No hosted database access, additional engineering changes, authentication investigation or scope expansion.
> Confirm localhost:3010 is ready for hands-on testing and stop.
> No additional approval is required unless an unexpected result or genuine blocker occurs.

**What this settles.**

- The 55 hosted HTTP requests are recorded as a procedural deviation from §12.121.
- Containment verification, before and after the migrations, runs with `--catalog-only`. It targets only the authorized local Docker database and makes no external HTTP request; that is to be confirmed.
- The backup, the migration checksums and the pending migration count are reconfirmed before step 7.
- Steps 7 to 13 of §12.121 are completed under the existing safeguards: one execution, stop on any unexpected result, no automatic retry, reset or undo.
- The typography correction (the guest page matched to the approved design, no redesign and no added functionality), fresh captures at 1440 and 390, and sanitization of connection strings and credentials in the evidence files are completed.
- No further approval is needed unless there is an unexpected result or a genuine blocker.

**Not authorized.** Hosted database access. Additional engineering changes. Authentication investigation. Scope expansion. All restrictions of §12.121 stand.

**Next gate.** Claude Code confirms `localhost:3010` is ready for hands-on testing and stops.

### 12.123 Milestone 1 migrations applied; hands-on testing resumed; three requirements from testing: no confirmation on a new flyer, Tickets not assumed, delete draft [DECIDED as requirements, Dec 8]

**Migration results, as reported by Claude Code under §12.122.** Containment verification run with `--catalog-only`, with a stub that blocks and counts HTTP requests: 0 attempts before and after. Reconfirmed before step 7: the backup unchanged (213,233 bytes, SHA256 beginning `fec52a34`, 513 entries, 55 tables); both migration files matching the complete approved checksums; exactly two migrations pending. Step 7: `CHECKPOINT_DISABLE=1 npm run dev:db:up`, run once, against the local database only. Step 8: both applied, checksums `988697e9…` and `2ae57d02…`, 38 in the log. Step 9: the VIP table as designed, its four limit checks, its foreign key and indexes, row-level security on, no access for anonymous or signed-in users. Step 10: section guest count, price and "How many?" accept blanks. Step 11: containment PASS, 56 tables, 0 failures. Step 12: the only changes are two migration log rows and the new, empty VIP table; her 6 drafts, 1 event and 6 ledger rows identical. Step 13: the Church Anniversary event opens in the editor with its last-updated time unchanged. Typography correction `8925caf`; captures at 1440 and 390; four older evidence files had the test database's password masked. Head `0b19e98`, pushed. Evidence: `C:\Users\dtate\daali-backups\m1a-migration-resume-2026-12-08\`.

**Design-session verification.** The design session cannot open the repository `lmstech23/Squares`. It could NOT open that evidence folder (the access prompt on her computer went unanswered), so the migration results above rest on Claude Code's report. Checked directly: the two migration files in the project match the approved checksums; the settings show `gpt-6.2-astra`, diagnostics on, no ceiling override, and only the OpenAI authorization set.

**Hands-on testing resumed.** Daaliyah uploaded a "save the date" flyer (ATL Alumfest Family Jingle Mingle: "Sun. Dec. 20th", "1-4 PM", "More details forthcoming!", no venue, no tickets or admission stated) and then a second flyer (NC & SC Players Ball: "VIP Booths Available", "Tables come with a bottle of choice", a booking phone number, no date, venue, tickets or admission stated). She sent a picture of the confirmation "Use these details from your new flyer?" with Yes and No.

**Daaliyah's ruling (verbatim).**

> remove this warning. do not warn the host at all.  Also I uploaded this flyer. it just have save the date, but tickets feature was added. it should not have been. I then uploaded a second flyer. tickets were not mentioned on the flyer, but the feature was added. Once again if tickets or free are not mentioned on the flyer, Daali should not assume. there also should be a delete draft option

**Requirements recorded.**

| # | Requirement | What it changes |
|---|---|---|
| T1 | The confirmation "Use these details from your new flyer?" is removed. The host is not warned at all. | Replaces §12.108 item 1, which retained the simple confirmation. |
| T2 | If tickets or free admission are not mentioned on the flyer, Daali does not assume them: the Tickets feature is not added. | Changes the rule that "Tickets is always a step, free or paid" (flyer flow handoff F2) and the free default (F3), for a flyer that states neither. Consistent with the principle of §12.118: Daali recognizes what the flyer says and does not add what it does not say. |
| T3 | There is a delete draft option. | New. |

**Open points, not decided here.**

1. T1 and the two-choice dialog of §12.109 ("Import details from the new flyer?": Replace existing details / Preserve custom details), which appears only when the host has added or edited something. The design session reads T1 as removing the Yes/No confirmation, so that a new flyer on a draft with nothing manual is applied at once, and reads the two-choice dialog as a choice and not a warning. To be confirmed by her.
2. T2: how a host adds Tickets when the flyer did not mention them (the design session expects "Add to your page", as for Sections & VIP), and what an event started without a flyer shows.
3. T3: where the delete option sits and what it asks before deleting.

**Status.** Recorded as requirements. No implementation is authorized by this section. Restrictions of §12.120 to §12.122 stand: no hosted database access, no authentication changes, no extraction instruction changes, no E1 or E2, no merge or deployment.

### 12.124 Final Tickets and admission requirements (T2); "Is this a free event?" at the end of editing; flyer detection of Sections & VIP passes [DECIDED, Dec 8]

**Context.** §12.123 recorded three requirements from hands-on testing: T1, no confirmation on a new flyer; T2, Tickets not assumed; T3, a delete draft option. The design session asked two questions (whether the two-choice dialog of §12.109 stays when the host has made their own edits; how a host adds Tickets when the flyer did not mention them), asked whether Sections & VIP had switched on for the Players Ball flyer, and asked for her go-ahead to build. The design session cannot open the repository `lmstech23/Squares`.

**Daaliyah's ruling (verbatim).**

> T2 — Final Tickets and Admission Requirements
> Daali must not assume an event is free, paid or requires registration.
>
> * If the flyer explicitly mentions tickets, free admission or RSVP, automatically add the Tickets task.
> * If admission is not mentioned, do not automatically add Tickets.
> * Tickets must be available under "Add to your page" so the host can manually add or remove the feature.
> * Populate only explicitly stated information. Never invent prices or quantities.
>
> Save and continue
> If the host finishes configuring the event without adding a management capability or specifying admission, display a small, centered pop-up:
> Is this a free event?
> Yes | No
>
> * Yes: Close the pop-up and add Tickets with the free-event RSVP configuration.
> * No: Close the pop-up and add Tickets so the host can configure ticket details.
> * Do not prepopulate prices or quantities.
>
> The pop-up must be compact, with no supporting text, icons or configuration fields.
> Do not display the question between every editor step or when the host has already configured an appropriate management capability.
> Preserve existing M1a payment and publishing restrictions.
> Flyer testing result
> Players Ball flyer: PASS — Sections & VIP automatically appeared as intended.
> Preserve T1 (replacement flyer) and T3 (delete draft) requirements. This clarification supersedes all previous T2 instructions.
> No additional scope expansion or planning round.

**T2, final. This supersedes all previous T2 instructions.**

| Item | Requirement |
|---|---|
| Principle | Daali does not assume an event is free, paid, or requires registration. |
| Flyer explicitly mentions tickets, free admission or RSVP | The Tickets step is added automatically. |
| Admission is not mentioned | Tickets is not added automatically. |
| "Add to your page" | Offers Tickets, so the host can add or remove the feature by hand. |
| Values | Only explicitly stated information is populated. Prices and quantities are never invented. |

This replaces the earlier rules that "Tickets is always a step, free or paid" and that a flyer stating nothing starts as a free event (flyer flow handoff F2, F3).

**"Is this a free event?"**

- When: the host finishes configuring the event without having added a management capability or specified admission. Not between every editor step, and not when the host has already configured an appropriate management capability.
- What: a small, centered pop-up reading "Is this a free event?" with "Yes" and "No". Compact: no supporting text, no icons, no configuration fields.
- Yes: the pop-up closes and Tickets is added with the free-event RSVP configuration.
- No: the pop-up closes and Tickets is added so the host can configure ticket details.
- Prices and quantities are not prepopulated.
- Existing M1a payment and publishing restrictions are preserved: no paid tickets, payments or Stripe are introduced by this.

**Hands-on result.** NC & SC Players Ball flyer: PASS. Sections & VIP appeared automatically, as intended (§12.118 to §12.120, M1-5b).

**T1 and T3** (§12.123) are preserved: the "Use these details from your new flyer?" confirmation is removed and the host is not warned; a delete draft option is added.

**The design session's readings, to be shown to her in the captures and corrected if wrong.**

1. T1: the Yes/No confirmation is removed, so a new flyer on a draft with nothing manual is applied at once. The two-choice dialog of §12.109, shown only when the host has added or edited something, is a choice and not a warning, and stays. She has not answered this point directly.
2. T3: placed and worded with Daali's existing patterns, with a confirmation before a draft is deleted since deletion cannot be undone; the wording is proposed for her approval.
3. "Finishes configuring the event" is the "Save and continue" on the last editing step.
4. On "No", what the host can configure is limited to what M1a already offers; paid ticket types remain deferred (Nov 22–25 addendum section 8).

**Authorization.** The design session had asked for her go-ahead to build T1 to T3. She answered with these final requirements and "No additional scope expansion or planning round." The design session takes this as her direction to implement T1, T2 and T3 as specified, and nothing else; she confirms it by sending the build note to Claude Code.

**Restrictions, unchanged.** No hosted database access. No migration. No authentication changes. No extraction instruction changes. No E1 or E2 implementation. No merge or deployment. No full regression without her approval. GPT-6.2 Astra stays active and diagnostics stay enabled; her drafts and events are preserved.

### 12.125 T1 revised: one simple prompt on "Upload new flyer", "Overwrite existing details?"; the two-choice dialog is retired [DECIDED, Dec 8]

**Context.** §12.123 recorded T1 as: remove the confirmation "Use these details from your new flyer?" and do not warn the host at all. §12.124 preserved it, and the design session read it as keeping the two-choice dialog of §12.109 for a host with their own edits. Minutes after §12.124 she reconsidered.

**Daaliyah's rulings (verbatim).**

> hmmmm let me think about the prompt. if host wants to change the flyer but not the details then keep the prompt. the prompt however should be simple, "overwrite existing details" not wordy like this

The design session set out the simple version (heading "Overwrite existing details?", "Yes" and "No"; Yes replaces the details and changes the picture; No changes only the picture and keeps the details; nothing else on it) and asked whether this one prompt should also replace the two-choice box ("Replace existing details" / "Preserve custom details") shown when the host has made their own edits. She answered:

> yes

**T1, revised. This supersedes T1 as recorded in §12.123 and §12.124, and the confirmation and dialog of §12.108 and §12.109.**

| Item | Before | Now |
|---|---|---|
| A prompt on "Upload new flyer" | §12.123: removed entirely | Kept, because a host may want to change the flyer and not the details. |
| Wording | "Use these details from your new flyer?" with a line beginning "We found …" | **"Overwrite existing details?"** with **"Yes"** and **"No"**. Simple: no "We found" line and no other supporting text. |
| Yes | Replaced flyer-derived details and the cover | The new flyer's details overwrite the existing details, and the flyer picture changes. |
| No | Left the draft and its cover unchanged (§12.108 item 5) | The flyer picture changes; the existing details are kept. (The design session's reading of "change the flyer but not the details"; she was shown it before answering.) |
| Host has added or edited information | The two-choice dialog "Import details from the new flyer?" with "Replace existing details" and "Preserve custom details" (§12.109) | The same single prompt. The two-choice dialog is retired, and with it the option of merging the new flyer's details around the host's own entries. |

Unchanged: a reading that fails, or one refused by a limit, leaves the draft and its cover as they were; a reading still counts as a scan whatever the answer; no prompt on a first upload into a new draft.

**To be shown to her in the captures and corrected if wrong.** What happens if the host closes the prompt without answering (the design session expects: nothing changes). What "existing details" covers on Yes (the design session expects the clean slate already built for "Replace existing details": the event fields, description, capacity, Sections & VIP entries and field origins, with page style left alone).

**Status.** T2 and T3 are unaffected (§12.124). Authorization and restrictions as in §12.124: T1 as revised here, T2 and T3, and nothing else; no migration, no hosted database access, no authentication or extraction instruction changes, no E1 or E2, no merge or deployment.

### 12.126 T1 approved as implemented; T2 navigation corrected; "This is a free event" checkbox approved [DECIDED, Dec 8]

**Context.** Under §12.124 and §12.125 Claude Code built T1 (`8eddb01`), T2 (`144e691`) and T3 (`c96f936`), pushed to `feat/daali-events-slice-d1`, head `4844ee8`, with the application restarted once. As reported: "Upload new flyer" always shows "Overwrite existing details?" with Yes and No; Tickets is added automatically only when the flyer mentions tickets, admission, RSVP, registration, an entry fee, a cover charge or free entry, or prints a ticket price, and is offered in "Add to your page"; "Is this a free event?" appears after "Save and continue" on the last step when there is no Tickets step, and after either answer the host lands on the Tickets step; only the Tickets step is counted as a management capability; after "No" the Tickets step shows only an unticked "This is a free event" checkbox, and the guest page a "Tickets" row with "Online reservations unavailable."; a "Delete draft" link in the left column with the confirmation "Delete this draft?" / "This can't be undone. The draft and its flyer will be removed." / "Delete draft" / "Keep it", available only to a signed-in organizer on a draft that has not become an event. The Tickets on/off setting is stored in the draft's details, and for a converted event on that event's own draft row, no migration having been allowed. Evidence: `C:\Users\dtate\daali-backups\m1a-t1-t3-2026-12-08\`.

**Design-session verification.** The design session cannot open the repository `lmstech23/Squares`. The package: 32 files, all matching the checksum file, no key pattern and no unmasked connection string; the patches touch no migration, no authentication and no extraction instruction. It viewed the captures of the T1 prompt, the free-event pop-up, the Tickets step after "No" and the delete confirmation, and found them as described. It put four points to her: the delete wording and placement; what "No" leads to within M1a; whether only Tickets counts as a management capability; and that delete is unavailable once a signed-in organizer's draft has become an event, and for anonymous drafts.

**Daaliyah's ruling (verbatim).**

> T1 — Approved as implemented
> The "Overwrite existing details?" prompt should appear whenever the host uploads a replacement flyer, regardless of whether manual edits were made.
>
> * Yes: Replace the flyer and event details.
> * No: Replace only the flyer image and preserve existing details.
> * Dismiss: Make no changes.
>
> This supersedes the previous conditional-prompt requirement.
> T2 — Navigation correction
> Retain the compact "Is this a free event?" pop-up.
>
> * Yes: Add Tickets under Tasks, automatically enable free RSVP, leave "How many?" blank and allow the host to continue. Do not force navigation to the Tickets page.
> * No: Add Tickets under Tasks and automatically navigate to the Tickets page so the host can complete the ticket configuration.
>
> The "This is a free event" checkbox is approved.
> Preserve existing M1a payment and publishing restrictions.
> No additional scope expansion or redesign.

**What this settles.**

| Item | Ruling |
|---|---|
| T1 | Approved as implemented. "Overwrite existing details?" appears whenever the host uploads a replacement flyer, whether or not manual edits were made. Yes: the flyer and the event details are replaced. No: only the flyer image is replaced; existing details are preserved. Dismiss: no changes. This supersedes the previous conditional-prompt requirement (§12.108, §12.109). |
| "Is this a free event?" | The compact pop-up is retained. |
| Yes | Tickets is added to the steps, free RSVP is enabled automatically, "How many?" is left blank, and the host continues. Navigation to the Tickets page is NOT forced. (Correction: the build navigated to Tickets after either answer.) |
| No | Tickets is added to the steps and the host is taken to the Tickets page to complete the ticket configuration. |
| "This is a free event" checkbox | Approved. |
| Limits | Existing M1a payment and publishing restrictions are preserved. No additional scope expansion or redesign. |

**Authorized.** The T2 navigation correction above, and nothing else.

**Not addressed by this ruling, still open.** The delete draft wording and placement (T3); whether only Tickets counts as a management capability; whether delete should also work for a signed-in organizer's unpublished event after conversion and for anonymous drafts. Carried as unresolved: the Tickets on/off setting stored without a column of its own.

**Restrictions, unchanged.** No migration. No hosted database access. No authentication changes. No extraction instruction changes. No E1 or E2. No merge or deployment. No full regression without her approval. GPT-6.2 Astra stays active and diagnostics stay enabled.

### 12.127 Editor completed to the approved designs in one pass: Tickets as designed, sections shown in full, restyled controls, delete placement [DECIDED, Dec 8]

**Context.** After §12.126, hands-on testing of the T1 to T3 build continued. Daaliyah sent pictures and directions over about ninety minutes, and the design session held them to record together. She then made plain that being stopped on each small detail is itself the problem. This section records all of it at once. The design session cannot open the repository `lmstech23/Squares`.

**Daaliyah's directions (verbatim, in the order given).**

On the flyer links, the "Continue your draft" card and the editor's bottom bar, with three pictures:

> this is also the look i want. currently the view orginal flyer and upload new flyer are tacky. i'm not done. placed delete trash can about the arrow. delete can be added to the bottom with "back and "save and continue"

On a picture of a restyled left column (numbered steps joined by a dotted line, a "Current step" tag, and "Add to your page" as chips with a count):

> this looks a bit more sleek

On seeing the Tickets step showing only an unticked "This is a free event" checkbox:

> what in the world happened to the ticket section???

> absolutely not and I don't recall approving the change. "This is a free event" was on the same page as pricing. if "this is free event" is ticked, pricing is grayed out. IT SHOULD NOT BE SEPERATE

> nope look in past chats for the approved ticket design because this was not it

On being told that the November mockup hides the ticket setup when the box is ticked:

> hiding is fine. Paste original mockup here. I can't find it.

With a screenshot of the mockup's Tickets step, saved by her as `C:\Users\dtate\Downloads\TicketDesign.png`:

> this is how tickets should look. I have saved in downloads

On the preview showing "6-person section", "$600" and "Online reservations unavailable." for a section she had entered:

> why the preview detects the 6 person section at 600 but then says online reservations unavailable. the preview should show exactly what the host enters

> listen stoppppp holding me up!!! if select sections, i want all the shit that's be there!

> i am tired of stopping and fixing every small detail

**What the record shows about Tickets.** The approved design is section 3.2 of this addendum and the mockup "Daali Events · See Demo flow" (https://claude.ai/artifact/8QqDbgi2gCGAHkME7QqLRZ), from her chat of Nov 20 to 25: a quiet "This is a free event" checkbox at the top of the Tickets step; below it one or more ticket types, each with Name (optional), Price per ticket ($), an "Early bird pricing" checkbox revealing an early bird price and an end date, and "How many tickets?"; "+ Add ticket type"; ticking the box hides the ticket setup and leaves RSVP with "How many?". The ticket-type block was never built: section 8 placed paid ticket types and early bird pricing outside M1a, and a Slice B ruling (§12.52 area) hid the checkbox "because there is no supported paid-ticket branch". T2 (§12.124) brought back the checkbox alone, and §12.126 approved that checkbox on the design session's description, without her having seen the resulting page. She did not approve separating the checkbox from pricing, and the build is not the approved design.

**What this settles.**

| # | Item | Ruling |
|---|---|---|
| 1 | Tickets step | Built to the approved design: `TicketDesign.png` (SHA256 `78227e2c946db1f0911bdc28e3de672e6ae08fb39ec5abd80f9a6a03d0c0ade3`) and section 3.2. The checkbox and the ticket types are on one page. Ticket types have Name (optional), Price per ticket, Early bird pricing, "How many tickets?", and "+ Add ticket type". When "This is a free event" is ticked the ticket setup is hidden, which she accepts in place of greyed out. |
| 2 | Sections & VIP on the guest page and in the preview | When the host adds sections, everything designed for them is there. The preview shows what the host enters. The line "Online reservations unavailable." is not what she wants shown. Sections and VIP packages are displayed as the approved design shows them (section 4; the approved guest-page pictures). This replaces the information-only display of section 8 item 11, §12.5, §12.114 and §12.120 as far as what is displayed. |
| 3 | "View original flyer" and "Upload new flyer" | Outlined secondary buttons with icons, under the "Review your event page." heading, as in her picture "Option 1 · crisp secondary buttons". The underlined links go. |
| 4 | Delete draft | A trash can on the landing page's "Continue your draft" card, above the arrow; and Delete in the editor's bottom bar with "Back" and "Save and continue". This replaces the link in the left column that Claude Code proposed. |
| 5 | Left column | Restyled as in her picture: numbered steps joined by a dotted line, the current step marked and tagged, and "Add to your page" as chips with a count. A deliberate change to screens accepted in Slice B. |
| 6 | Way of working | She is not to be stopped for small details. The editor is brought to the approved designs in one pass and shown to her once, complete. |

**Reference pictures.** `TicketDesign.png` as above. Saved by the design session from this chat: `C:\Users\dtate\Downloads\daali-ref-flyer-buttons-option1.png` (SHA256 `85b9deeeda048d5c2daae7f38767bb871527d63a999da25b42c835ab2928cbda`) and `C:\Users\dtate\Downloads\daali-ref-left-column-steps-chips.png` (SHA256 `783b0ef77740aa46f2553aab9919428a4511beaf9e576ace1dc5990f545448ac`).

**Small details decided by the design session so that she is not asked.** Each follows an existing ruling and is shown to her in the finished captures, where she can overrule it.

1. "How many tickets?" starts blank. The mockup's "100" is sample content; she has ruled that quantities are never invented and that entries added by hand start blank (§12.120, §12.124).
2. Early bird pricing is included, since it is in the approved design and in her picture.
3. In the left column, a chip with a check mark is on the page and a chip with a plus sign adds it. Her picture has these the other way round against its own steps list.
4. "Added by you" is left out of the restyled steps for text that came from the flyer (H-005).
5. A section shows guests its size and price as designed; the internal name ("not shown to guests") and the host's "How many?" stay unseen, as section 3.3 and §12.121 have it. The delete confirmation keeps Claude Code's wording ("Delete this draft?" / "This can't be undone. The draft and its flyer will be removed." / "Delete draft" / "Keep it") unless she changes it.
6. Delete works for any unpublished draft the organizer owns, whatever the record underneath, consistent with §12.116 ruling 4.

**What still cannot be skipped.** Taking money. Sections, VIP packages and paid tickets are shown and configured as designed, but a guest cannot yet pay or reserve through Daali: how Events takes payments is undecided, and payments, Stripe and paid reservations remain not authorized. The guest-side reservation and purchase screens belong to E2 and the payments decision. Ticket types need storage, which means a migration; under her standing rule a migration is prepared and rehearsed, then applied only on her approval.

**Authorized.** Items 1 to 5 above, built in one pass on dev, with no further planning round. A migration for ticket types may be prepared and rehearsed on the disposable test database; applying it to a persistent database needs her approval, as before.

**Restrictions, unchanged.** No hosted database access or request to a hosted project. No authentication changes. No extraction instruction changes. No payments. No E1 or E2. No merge or deployment. No full regression without her approval. GPT-6.2 Astra stays active and diagnostics stay enabled; her drafts and events are preserved.

### 12.128 Ticket-type migration approved and applied locally; the §12.127 editor work delivered for her review [RECORDED, Dec 9]

**The stop and her approval.** Under §12.127 Claude Code built items 1 to 5 and the §12.126 navigation correction, and stopped once for approval of one migration: `20261209000000_daali_m1a_ticket_types` (5,363 bytes, SHA256 `9068e362414e77206052a0b1036ed9731a0aaf835758c6ba0a2b95a091d92572`), target the local `daali-dev-db` only (`localhost:55433/daali_dev`), command `CHECKPOINT_DISABLE=1 npm run dev:db:up`. The design session checked the migration file in the project: it matches that size and checksum, creates one table, `daali_event_ticket_types`, with row-level security enabled, privileges revoked from PUBLIC, anon and authenticated and granted to service_role, and changes no existing table. It recommended approval and gave Daaliyah approval wording carrying the safeguards of §12.121 and §12.122. She approved, and Claude Code applied it.

**Results, as reported by Claude Code.** Pushed to `feat/daali-events-slice-d1` (`4844ee8..f3e8144`). The migration applied once, after a verified, readable backup (`C:\Users\dtate\daali-backups\daali_dev-pre-ticket-types-2026-12-09.dump`); containment with `--catalog-only` before and after, 0 network calls, 56 tables before and 57 after; her 7 drafts and 1 event compared afterward and identical.

- Navigation (§12.126): Yes to "Is this a free event?" turns on free RSVP and stays in place; No goes to the Tickets page with one blank ticket type.
- Tickets, to `TicketDesign.png`: "This is a free event" at the top of the same page as the ticket types; each type with Name (optional), Price per ticket, "Early bird pricing" revealing an early bird price and an end date, and "How many tickets?" starting blank with minus and plus; "+ Add ticket type", with a trash can on every type after the first; ticking the box hides the ticket setup and shows RSVP with "How many?"; ticket prices printed on a flyer fill in.
- Sections & VIP: "Online reservations unavailable." removed. Sections read "Reserve 8-person section" with the price; VIP packages show name, price and description; every row has the quantity buttons of the approved guest page, drawn only.
- "View original flyer" and "Upload new flyer" as outlined buttons with icons.
- Delete: a trash can above the arrow on "Continue your draft", and "Delete" in the bottom bar between "Back" and "Save and continue"; the server deletes any unpublished draft the organizer owns, including one that has become an event, and refuses a published event.
- Left column: numbered steps joined by a dotted line, the current step marked and tagged, "Add to your page" as chips with a count.
- Tests: unit 1,343 pass, 0 fail, 2 skipped; new ticket-type and delete tests 12 of 12; the other affected suites passing after one test was updated to the new delete rule.

**Choices Claude Code made, for her to overrule if she wishes.** A chip that is on the page is outlined with a check mark; one that adds something is dark with a plus sign. A flyer's "Tickets $25" gives an unnamed ticket type (guests see "Ticket"); "General Admission $25" is named. Ticking "This is a free event" hides ticket types without erasing them. Removing the Tickets chip clears its ticket types. Anonymous drafts still have no Delete; an unpublished event that already has a registration or a page address is refused.

**Design-session verification.** The design session cannot open the repository `lmstech23/Squares`. It could NOT open the evidence folder `C:\Users\dtate\daali-backups\m1a-editor-127-2026-12-09\` (the access prompt on her computer went unanswered), so the results above rest on Claude Code's report and its captures have not been seen by the design session. Checked directly: the migration file's checksum; the settings show `gpt-6.2-astra`, diagnostics on, no ceiling override.

**Known and unchanged.** The guest-side quantity buttons do nothing: payments, reservations and E2 remain out of scope and not authorized. The Tickets on/off setting still has no column of its own. The full output of the migration rehearsal was not saved.

**Next gate.** Her hands-on review of the finished editor on `localhost:3010`, as a whole.

### 12.129 "I want everything built out": the rest of M1a authorized in one pass (Publish step, E1, E2), with three editor changes [DECIDED, Dec 9]

**Context.** Daaliyah reviewed the finished editor of §12.127 and §12.128 on `localhost:3010`. The design session cannot open the repository `lmstech23/Squares`. Publishing does not work because the Publish step (C-11), publication and public pages (E1) and RSVP and the guest list (E2) have never been built: the build order put them after the editor (§12.51, §12.116), and §12.120 authorized Milestone 1 only, with "No E1 or E2 implementation".

**Daaliyah's directions (verbatim, in the order given).**

On the Additional Info step showing "THE GRAND FINALE GROUP PRESENTS" and "FOR VIP BOOTHS BOOKING CONTACT 704.449.5212", read from a flyer:

> this should be added to details not "additional info"

With a Gemini mockup titled "Daali Editor Start Over Mockup":

> okay gemini mocked up and idea to delete the draft. i think it is better than having the delete button at the bottom. Also there should be a way to remove a section other that unselect from "add to your page"

With a picture of the mockup's open "Draft options" menu ("EVENT DRAFT", the event's name, and "Start over" with "Discard draft & upload a new flyer"):

> Draft saved isn't neccesary, but i do like Draft options

On publishing:

> so why can't i publish an event? I click on "save and continue" nothing happen happens. I want everything built out. I'm tired of the limitations

**What this settles.**

| # | Item | Ruling |
|---|---|---|
| 1 | Extra text read from a flyer | Goes into the event's details: the Description under Verify Details, which feeds "About this event". It is not put under Additional Info, and a flyer no longer switches Additional Info on. Additional Info is for what the host adds (§12.113 D3). The extraction instructions are not changed; this changes where Daali puts what it already reads. |
| 2 | Deleting a draft | A "Draft options" menu at the top right of the editor, as in the mockup: an "EVENT DRAFT" label with the event's name, and "Start over" with the line "Discard draft & upload a new flyer". It replaces the Delete button in the bottom bar (§12.127 item 4). No "Draft saved" tag. |
| 3 | Removing a section | Each added step has a "Remove section" control beside its heading, as in the mockup, in addition to its chip under "Add to your page". |
| 4 | Everything built out | The remaining M1a functionality is built now, in one pass: the Publish step; publishing, the page address, public event pages and "Your event is live!" (E1); RSVP, the confirmation screen and email, changing and cancelling an RSVP, and the owner-only guest list with CSV export (E2). This lifts "No E1 or E2 implementation" (§12.120 to §12.128). Each slice keeps its acceptance by her against the approved designs (§12.116 ruling 1), but she is not stopped along the way. |

**Reference pictures**, saved by the design session from this chat: `C:\Users\dtate\Downloads\daali-ref-draft-options-remove-section.png` (SHA256 `15806b8163c91210ee0a0c7b5756efa645964ff7ef7e981ab9c6dabb445acde0`) and `C:\Users\dtate\Downloads\daali-ref-draft-options-menu.png` (SHA256 `059ecc0899262cfbad0a0e9c9d0a45b6ea2a29da370f541793aa0043115d5b8c`).

**Small details decided by the design session so that she is not asked.** Each follows an existing ruling or the approved design, and is shown to her in the finished captures, where she can overrule it.

1. "Start over" keeps a short confirmation before discarding, since the draft and its flyer cannot be recovered; it then takes the host to upload a new flyer. The trash can on "Continue your draft" stays (§12.127).
2. The mockup's "Clear text" link is not added; she did not ask for it.
3. Changing an RSVP follows her later ruling, §12.50 of Dec 1 (a guest changes the quantity of a free RSVP in place, with a cutoff at the event start), and not the Nov 28 cancel-and-RSVP-again rule. This closes the discrepancy noted in §12.117 unless she says otherwise.
4. The fifteen page-address messages are used as written in the code, with the "Try another." form where two say the same thing.
5. Screens with no approved design (the desktop RSVP screens, the guest page when RSVPs are closed, a repeat RSVP with the same email, "Your event is live!" and the guest list on a phone) are built from the approved phone and desktop designs in Daali's existing style, and shown to her in captures.
6. Sign-in for publishing uses the sign-in that exists today. The authentication redesign stays in the backlog (§12.112).
7. RSVP confirmation emails are written to the log on dev (§12.117).

**The one limitation that is a real decision.** Taking money. Paid tickets, paid sections and VIP purchases cannot work until she decides how Events takes payments. Nothing in this section authorizes payments, Stripe or paid reservations. Claude Code is to prepare, alongside the build and without building it, a short statement of the options and what each needs, so the decision can be put to her once.

**Authorized.** Items 1 to 4, on dev, in one pass, with no planning round. Any migrations needed are prepared and rehearsed on the disposable test database and brought to her together, in a single stop, for approval before being applied to the local database.

**Restrictions, unchanged.** No payments. No hosted database access or request to a hosted project. No production contact. No merge or deployment. No authentication redesign. No extraction instruction changes. No full regression without her approval. Published events and their pages exist only on her computer until a deployment is separately authorized. GPT-6.2 Astra stays active and diagnostics stay enabled; her drafts and events are preserved.

### 12.130 A date with no year is captured, not left blank; a printed time is kept without a date [DECIDED, Dec 9]

**Context.** In hands-on testing Daaliyah uploaded a flyer printing "FRIDAY, DEC 11TH", "7:00 PM – 9:00 PM" and "AT DRAWBAR (AT THE BELLYARD HOTEL, ATLANTA)", with no year. The editor showed Date, Starts and Ends all blank. The design session explained that the blank date followed the recorded rule that a date with no year stays empty (§12.75, §12.78, §12.79, and the answer sheet of §12.81), attributed that rule to her, and identified the lost time as a defect against §12.106 ("Do not discard valid information because another field is incomplete"). The design session cannot open the repository `lmstech23/Squares` and has not seen the reading.

**Daaliyah's ruling (verbatim).**

> no i didn't. yall did. Daali should capture what it can from the flyer

**What this settles.**

- She does not accept the no-year rule as hers. Whatever the earlier sections record, it is replaced.
- **Principle: Daali captures what it can from the flyer.**

| Item | Before | Now |
|---|---|---|
| A date printed with no year | Left empty; the year not invented (§12.75, §12.79) | Captured. The date field is filled with the coming occurrence of the printed month and day. Where the flyer prints a weekday, the date is the next occurrence on which that weekday matches. |
| A printed time when the date is blank or incomplete | Lost, because the start is stored as one date-and-time | Kept. Starts and Ends are populated and survive saves and reopening. |

**Details decided by the design session so that she is not asked,** shown to her in the result, where she can overrule them: the year is worked out from the date of the upload, never set in the past; the host sees and can change the date on Verify Details as with any other field, with no extra message or confirmation; flyers printing more than one date are unchanged (§12.75: the host chooses); a flyer printing no date at all still gets none (a holiday or a weekday alone is not a date).

**Consequences noted.** The benchmark answer sheet of §12.81 and its saved evidence record the earlier rule and are not altered; they are historical. The extraction instructions are not changed: the model already returns the printed month, day and weekday, and Daali works out the year.

**Authorized.** These two changes, as an addition to the §12.129 build, with tests. Restrictions as in §12.129.

### 12.131 Requirement: Daali handles multiple events on one flyer [DECIDED as a requirement, Dec 9]

**Context.** After §12.130, Daaliyah asked when a flyer lists multiple dates. The design session gave the cases (multi-day events; homecoming and reunion weekends with several events; a series; rescheduled events), said that today such a flyer comes in with the date blank and nothing to explain it (§12.75, with the message removed by §12.79), and proposed as a stopgap filling the first printed date and putting the full list into the Description.

**Daaliyah's ruling (verbatim).**

> Daali should be able to handle a multiple events on one flyer

**What this records.** A product requirement: when one flyer advertises more than one event, Daali handles them. It is larger than the stopgap and is not a small detail.

**What it depends on, identified by the design session and not decided here.**

1. *The reading.* Today's extraction returns one event with a list of dates and times. Telling several events apart on one flyer, each with its own name, date, time, place and admission, needs the extraction instructions and schema to change, which is not authorized without her approval (§12.113 D4, §12.120).
2. *The shape of the result.* Either one event page carrying a schedule, with a ticket type per part where they are priced separately (Agenda is already an approved "Add to your page" item, section 3.4, not yet built; ticket types were built under §12.127), or a separate event page for each event from the one flyer, or the host's choice between them.
3. *The editor.* How the host reviews, corrects, adds or removes the events Daali found.
4. *Dates today.* A Daali event has one start and one end.

**Status.** Recorded as a requirement. No implementation is authorized by this section, and it is not part of the §12.129 build. The design session is to bring her the one product decision in item 2 and a plan after the §12.129 build is delivered. The multi-date rule of §12.75 stands until then, unless she takes the stopgap.

### 12.132 Multiple dates and multiple events on one flyer: requirement for future implementation; no first-date shortcut; uncertain dates preserved and flagged [DECIDED, Dec 9]

**Context.** §12.131 recorded the requirement that Daali handle multiple events on one flyer. The design session had proposed, as a stopgap, filling the first printed date and moving the rest into the Description, and had suggested starting with one event page carrying a schedule, with a ticket type per separately priced part. The design session cannot open the repository `lmstech23/Squares`.

**Daaliyah's ruling (verbatim).**

> I do not approve automatically selecting the first date printed on a flyer and moving the remaining dates into the description.
> We need to distinguish between:
>
> * A single event.
> * A multi-day event.
> * Multiple distinct events promoted on one flyer.
> * A recurring event series.
> * A rescheduled event.
>
> Multiple dates do not automatically mean multiple events, and multiple events should not automatically be reduced to one event.
> When Daali identifies multiple distinct events on a flyer, the eventual experience should allow the organizer to verify the extracted details and choose whether to organize them together on one event page or as separate events.
> Daali should preserve the association between each event and its corresponding date, time, location and other extracted information.
> Do not use ticket types as a workaround for representing separate activities or events. Admission and event scheduling are different concepts.
> For the current build, I do not want this edge case to delay our existing delivery schedule. Document the requirement for future implementation.
> Continue capturing unambiguous flyer information. Where the event date cannot be reliably determined, preserve the detected information and clearly inform the organizer that the date requires confirmation.
> Do not silently discard information, arbitrarily choose the first date or introduce a workaround that could cause incorrect event details to be published.
> Keep the current development scope unchanged.

**Not approved.** The design session's stopgap (fill the first printed date, move the rest to the Description) and its suggestion of a ticket type per part. Neither is to be built.

**Requirement for future implementation (extends §12.131).**

| # | Requirement |
|---|---|
| M1 | Daali distinguishes five cases: a single event; a multi-day event; multiple distinct events promoted on one flyer; a recurring event series; a rescheduled event. |
| M2 | Multiple dates do not automatically mean multiple events. Multiple events are not automatically reduced to one event. |
| M3 | When Daali identifies multiple distinct events on a flyer, the organizer verifies the extracted details and chooses whether to organize them together on one event page or as separate events. |
| M4 | Each event keeps its association with its own date, time, location and other extracted information. |
| M5 | Ticket types are not used to represent separate activities or events. Admission and event scheduling are different concepts. |

This is documented for future implementation and is not part of the current build. It is not to delay the existing delivery schedule. It will need the reading to change (extraction instructions and schema), which remains subject to her approval.

**For the current build.**

- Unambiguous flyer information continues to be captured (§12.130 stands for a single printed date).
- Where the event date cannot be reliably determined, the detected information is preserved and the organizer is clearly informed that the date requires confirmation.
- Information is not silently discarded. A first date is not chosen arbitrarily. No workaround is introduced that could cause incorrect event details to be published.
- The current development scope is unchanged.

**How the design session reads "for the current build", to be shown to her in the result.** A flyer printing more than one date keeps the Date field empty, as §12.75 already has it, but no longer silently: the dates as printed are kept and shown to the organizer beside the Date field with a short line saying the date needs confirming. This restores, in a quieter form, what §12.79 removed. Where a single date is printed with no year and no weekday, the date is filled with the coming occurrence (§12.130) and the same kind of line asks the organizer to confirm it, since the year was worked out and not printed; where a weekday is printed and matches, the date is treated as determined and nothing is added. The wording is proposed by Claude Code in its captures and is not approved until she says so.

**Status.** Restrictions as in §12.129. No change to the extraction instructions.

### 12.133 Date and time fix verified hands-on; new look for the guest page; the RSVP button visible at all times [DECIDED, Dec 9]

**Date and time fix (§12.130), delivered and verified.** Claude Code's commit `9323fc7`, pushed to the feature branch. From the diagnostics record of her upload, the model had read the flyer correctly (December 11, weekday Friday, no year; "7:00 PM - 9:00 PM"); Daali had rejected the date for lack of a year and, a time needing a date to be saved, dropped Starts and Ends with it. Now: a time is kept when the date is blank or incomplete and survives saves and reopening; a date printed with no year is filled with the coming occurrence, counted from the day of upload in the event's time zone and never in the past; where a weekday is printed, the date is whichever of this year's and next year's falls on it, and where neither does the date stays blank with the times kept; a flyer printing more than one date still leaves the date blank, with its times kept. The confirmation line discussed in §12.132 was not built, at her instruction to fix this only. Daaliyah uploaded the flyer again and confirmed (verbatim): "that worked". The design session did not open the evidence folder `C:\Users\dtate\daali-backups\m1a-date-time-130-2026-12-09\`; the test results rest on Claude Code's report. The design session cannot open the repository `lmstech23/Squares`.

**Her plan for testing (verbatim).** "i will retest after I can publish a flyer so I can view guests sees"

**Daaliyah's ruling on the guest page (verbatim), with four pictures of a mockup headed "Daali / Public Event Showcase".**

> this is the look i'm going for for the guest page. RSVP button should be visible at all times

**What the pictures show.** A dark page with a warm glow taken from the flyer's colours. At the top left the host's name with a badge, and bookmark and share buttons; the event name large; the date with a small icon and the time with its time zone beneath; the venue with a pin and the city beneath; a short summary; "128 guests going" with initials and "Guest list private". The flyer at the right. Below: "About this event" in several paragraphs; "Additional information" as cards ("Dress code", "Entry & age"); "Location" with a map, "Get directions", the venue and its address; an "RSVP — Free" button fixed at the bottom of the screen; "Powered by Daali". The mockup has further tabs she did not send: a scrolled desktop view, the mobile experience and the guest RSVP interaction.

**Reference pictures,** saved by the design session from this chat into `C:\Users\dtate\Downloads\`:
- `daali-ref-guest-page-1-top.png` SHA256 `17dd2e90478e1ee3f1fae0214d14cb6a13d11a0f31daf0405f785dd4bb1d96a7`
- `daali-ref-guest-page-2-about.png` SHA256 `a0cb9f21b41695f9502004c47fe4c8a07ec87a7376ae3e6aeb568f52e6e78b29`
- `daali-ref-guest-page-3-additional-info.png` SHA256 `23f0c36d4b9b2e2e0f1a5a36c5fb4cdec52ab0dd3b8ed83a4a91e993c2366322`
- `daali-ref-guest-page-4-location-rsvp.png` SHA256 `3ef6628d5374ea34516f7a0ee718f9a5eecae0e4f56f48604838f968c7ba7885`

**What this settles.**

| Item | Before | Now |
|---|---|---|
| The look of the guest page | The light two-column page approved in §12.59 and §12.67, built in M1-7 and matched to it in §12.121 | The look in her pictures. A deliberate change to an approved and built design. |
| The RSVP button | A "Continue" button at the bottom of the page | Visible at all times, as the fixed "RSVP — Free" button in her pictures. |

**Decided by the design session so that she is not asked,** shown to her in the result, where she can overrule any of it.

1. Built now, since they need no new decision: the dark look with the glow; the host's name; the share button; date, time with zone, venue and city with their icons; the short summary and "About this event" from the Description; Additional Info; "Location" with the venue, the address and a "Get directions" link that opens the guest's own maps app; the flyer; the fixed RSVP button; "Powered by Daali". Tickets, Sections and VIP packages, which the pictures of a free event do not show, are carried into the same look.
2. Held, because each is a real decision and not a detail: the badge beside the host's name (what makes a host verified); the bookmark (it needs guest accounts); "128 guests going" with initials (it shows attendance and guests' identities publicly); the embedded map (it needs a maps service, with its cost and privacy terms); Additional Info as titled cards (the host enters free text today). These are left out, without placeholders.
3. The host's title font and page colours continue to apply, carried into the new look.
4. The mobile view and the guest RSVP screens follow the same look. Where she supplies pictures of the mockup's other tabs they are the reference; where she does not, Claude Code extends this look and shows captures.

**Authorized.** The guest page restyled as above, as part of the §12.129 build, shown in the preview, the Publish step and the public page alike. Restrictions as in §12.129: no payments, no hosted database access, no merge or deployment, no authentication redesign, no extraction instruction changes.

### 12.134 The host chooses a dark or a light guest page [DECIDED, Dec 9]

**Context.** §12.133 made the dark look of her mockup the look of the guest page.

**Daaliyah's ruling (verbatim).**

> i think host should have some control over dark or light. some may want to give guest the dark experience. I definitely see this for parties. Not so much for a gala

**What this settles.**

- The host controls whether the guest page is dark or light. The dark look of §12.133 is one of two, not the only one.
- The choice sits with the other page style choices (title font, page colours) and shows at once in the live preview.

**Decided by the design session so that she is not asked,** shown to her in the result, where she can overrule it.

1. The control is a Light / Dark choice under Page style.
2. The light look has the same layout and the same parts as the dark one (§12.133), on the light background of the page approved in §12.59 and §12.67; the fixed RSVP button and everything else behave the same in both.
3. Starting value: when the event has a flyer, the page starts in the look that suits it (a dark flyer starts dark, a light flyer starts light); with no flyer it starts light. The host can switch at any time, and a choice the host has made is never changed by Daali.
4. If the choice needs storage that does not exist, it joins the single migration stop of §12.129.

**Authorized.** As part of the §12.129 build. Restrictions unchanged.

### 12.135 Guest page looks built; page-look migration reviewed; the §12.129 build was never delivered to Claude Code [RECORDED, Dec 10]

**What Claude Code reported.** Commit `eaba956`, pushed to the feature branch only. The guest page is restyled to her four reference pictures in a dark and a light version with the same layout and parts, with the RSVP button fixed at the bottom and visible at all times (§12.133). A "Page look" choice, Light or Dark, sits under Page style above title font and page colours; before the host chooses, the page follows the flyer (a dark flyer dark, a light flyer light, no flyer light), and once the host chooses it stays, including when a new flyer is uploaded (§12.134). The background glow is worked out from each flyer's main colours at upload and kept with that flyer; with no flyer it uses the page colours. Text contrast tested over 4,096 flyer colours: weakest 5.1:1 dark and 7.2:1 light. Unit tests 1,375 pass, 0 fail, 2 skipped; integration 58 pass, 0 fail. Evidence: `C:\Users\dtate\daali-backups\m1a-page-look-134-2026-12-10\`.

**Her instruction on the background, given after §12.134 and recorded here (verbatim).** "i want to make sure the background pulls from the flyer"

**Choices Claude Code made, for her to overrule.** Where a flyer has a large near-black area, a smaller bright colour leads the glow. In the dark look a page colour that would vanish on black gives way to a visible one. The button reads "RSVP — Free", "Get tickets" or "RSVP" according to the Tickets setting. With more than one paragraph of Description, the first is the short summary and the rest is "About this event"; a single paragraph goes under About only. The host's name is the organizer profile's display name, and with none set only the share button shows. "Get directions" opens Google Maps with the venue and address. The zone reads "ET". The four held items of §12.133 are not drawn.

**The migration awaiting her yes.** `20261210000000_daali_m1a_page_look`, SHA256 `f8599eb35fb20af23d6e40bc1e2a1ac8431ec9227c621dfc6b457fe8ff0ae392`, target the local `daali-dev-db` only (`localhost:55433/daali_dev`). The design session checked the file in the project: 5,169 bytes, that checksum; it creates one type and two tables, `daali_page_looks` and `daali_flyer_palettes`, each with row-level security enabled, privileges revoked from PUBLIC, anon and authenticated and granted to service_role; it changes no existing table. The design session recommends approval under the safeguards of §12.121 and §12.122.

**Finding: the §12.129 build was never delivered.** Claude Code states that the rest of §12.129 has not been started and that "that build never reached me in this conversation, and nothing of it is on the branch": the Publish step, E1, E2, "Draft options", "Remove section", and flyer text going into the Description. The note the design session wrote for it on Dec 9 did not reach Claude Code. The authorization of §12.129 stands; the work is still to be done. On Dec 9 Daaliyah said she would retest once she can publish and see what guests see, so this is what now stands between her and that test.

**Design-session verification.** The design session cannot open the repository `lmstech23/Squares` and did not open the evidence folder; the build results and captures rest on Claude Code's report. Checked directly: the migration file and its checksum.

**Status.** The page-look migration is applied only on her yes. The §12.129 build proceeds under its existing authorization and restrictions: no payments, no hosted database access or request to a hosted project, no merge or deployment, no authentication redesign, no extraction instruction changes, no full regression without her approval.

### 12.136 The white box on the reading screen to be fixed now; flyer details go to the details section [DECIDED, Dec 10]

**Context.** Before answering Claude Code's request of §12.135, Daaliyah sent two screenshots: the Additional Info step holding "Grab your festive sweater and let's celebrate!" and "RSVP info to follow", read from a flyer; and the "Reading the flyer…" screen with its empty white box. She first raised the white box on Dec 7 (hands-on issue H-001) and has raised it repeatedly since; it was deferred with the other UI items by §12.105 item 5 and never authorized. The placement of flyer text was ruled in §12.129 item 1, in a build that was never delivered to Claude Code (§12.135).

**Daaliyah's ruling (verbatim).**

> before replying to claude, we need to fix a the white box which I've asked for several times. Also any details on a flyer should go to the details section, not the "additional info" section

**What this settles.**

1. *The white box is fixed now.* It goes first, ahead of the rest of the §12.129 build. The fix is the one she set out on Dec 7 (H-001), which is hereby approved for building: the space says what Daali is doing while it reads the flyer ("Finding your event details.", "Checking admission and ticket options.", "Preparing your event draft."), without simulating completion or progress that is not actually measured; the heading reads "Reading your flyer..." and the supporting text "Daali is turning your flyer into an event page." This changes the reading screen accepted in §12.85.
2. *Any details read from a flyer go to the details section* (the Description under Verify Details, feeding "About this event"), not to Additional Info. This restates §12.129 item 1 and goes first with the white box. A flyer does not switch Additional Info on; it is there only when the host adds it.

**Decided by the design session so that she is not asked,** shown to her in the result: the lines appear one after another while the reading is in progress and do not claim a step is finished; when the reading returns, the details found are shown as they are today (name, date and time, location, each with its tick) before the editor opens; no empty white box is on screen at any point.

**Authorized.** Both, first, as part of the §12.129 build. Restrictions as in §12.129 and §12.135. No change to the extraction instructions.

---

## 12.137 Publishing build received and verified; tickets-setting migration reviewed (Dec 10, 2026)

**Status:** report received from Claude Code and verified by the design session. Daaliyah pasted the report with no ruling of her own; nothing in this section is her ruling. The design-session calls below are small calls made under her standing instruction (§12.127, §12.129: do not stop her for small details) and stand unless she overrules them.

**Reported by Claude Code.** Branch `feat/daali-events-slice-d1`, pushed `eaba956..75707cd` (f960159 Part 2; 57bbad5 Part 3; 75707cd addendum sync and payments statement). Feature branch only; nothing merged or deployed.
- Part 1: migration `20261210000000_daali_m1a_page_look` applied once to the local daali-dev-db (localhost:55433/daali_dev). Containment before and after passed (57 then 59 relations), 0 network calls.
- Part 2 (§12.136): the reading screen no longer has an empty white box; flyer text goes to the Description, and a flyer no longer switches Additional Info on.
- Part 3 (§12.129): Draft options with "Start over"; "Remove section"; the Publish step with page address; E1 (publishing, public page in the Dark or Light look, "Your event is live!"); E2 (RSVP, confirmation, Board 6 email logged on dev, Board 7 change and cancel, owner-only guest list with CSV). G-46 confirmed and fixed. Payments: report-only statement written, nothing built.
- Tests on the test database only, no paid calls: unit 1,402 pass, 0 fail, 2 skipped; new publish and RSVP integration 41 of 41; wider Events set 219 of 225, six failures reported as pre-existing.

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-publish-129-2026-12-10\`: `SHA256SUMS.txt` hashes to `8dd0f4dcc2c0e93d68af1854787c5b678e035fdab6dda05af0b38e1ce4cdc282`; all 129 listed files check OK; no API-key, token or connection-password patterns; no hosted-project references.
- Captures viewed at 1440: reading screen, Description holding flyer text, Draft options menu, Publish step, published page (guest and owner views).
- Records: the local database held 3 drafts and 0 events, not the 7 drafts and 1 event recorded earlier. Claude Code's evidence attributes the difference to six deletes on Dec 9 through the app's own trash can, including the converted "25th Church Anniversary" draft and its event. The 3 remaining drafts are identical before and after by row hash.
- Migration `20261211000000_daali_m1a_tickets_setting`, checked in the project folder: 4,540 bytes, SHA256 `e7f8e5197659c0aaa05000a8d040d0fc492f6dc25db7612e416d8a651ede0990`, matching the report and the evidence copy. It creates one table, `daali_ticket_settings` (keyed by draft, with a rule that free requires Tickets on), with row-level security on, access revoked from PUBLIC, anon and authenticated, and granted to service_role. It changes no existing table or row and drops nothing. NOT applied; it awaits Daaliyah's yes.

**Design-session calls (small; she may overrule).**
1. The live guest page shows "Online reservations unavailable." beside sections. This contradicts her ruling recorded in §12.127 that sections show exactly what the host enters with no such line. Remove it from the live page as well.
2. The stale test that still expects a converted draft cannot be deleted is to be updated to the §12.127 rule, and the old test file is to set the secret it needs, so the Events set runs clean.
3. All other choices listed in Claude Code's report are accepted as built, pending her own look on localhost:3010.

**Open for Daaliyah.**
- Yes or no on the tickets-setting migration (local daali-dev-db only).
- Confirm the six Dec 9 deletes were hers.
- Priced tickets can be published and guests see prices with no way to buy. This stays until the payments decision; the options statement is `events-payments-options.md` in the evidence folder.
- Visual acceptance of everything built is hers.

---

## 12.138 "Save and continue" did nothing: silent refusal fixed (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), with a screenshot of the Tickets step on her "WEST VILLAGE Winter Bar Fest" draft:**
> save n continue does nothing

> even if i didn't fill in a required box, I didn't receive a notification

**Requirement recorded from her words:** a press of "Save and continue" or "Publish event" must never do nothing. It either moves the host forward or shows, at the field, what to fix.

**Reported by Claude Code (commit `ae326ee`, feature branch only; not verified by the design session, which cannot open the repo, and no evidence folder was named).**
- Cause: the flyer reader (gpt-6.2-astra) returned the flyer's whole list of participating venues, 362 characters, as the venue name. Daali stored it unchanged, although a save allows at most 200 characters there. Every "Save and continue" sends the whole draft, so each of her five presses was refused for Venue name, and the editor showed the refusal nowhere. Her empty ticket Name was not the cause. The tickets-setting migration played no part and was still not applied.
- Fix: a refused save takes the host to the step holding the problem field, shows the message under it and scrolls to it; Venue name and Address now show messages; refusals with no field on screen are listed under "Your changes weren't saved."; four silent paths on "Publish event" and cross-step saves fixed. New wording by Claude Code: "This draft isn't ready to publish yet. Check the event name, date and start time on Verify Details."
- Tests on the test database only, no paid calls: two new integration tests (her exact case, and the over-long venue), 6 new unit tests; unit suite 1,408 pass, 0 fail, 2 skipped.
- Her draft is reported unchanged, with the 362-character venue still in place. Extraction instructions unchanged.

**Design-session call (small; she may overrule).** Claude Code asked whether Daali should stop putting a flyer value longer than its field allows into that field. Call: yes. A value from a flyer that is too long for its field is not put in that field; the field is left empty for the host, and the text goes into the Description under Verify Details so nothing read from the flyer is lost (§12.136: flyer details go to the details section; §12.132: nothing silently discarded). No change to the extraction instructions. Applies to new readings only; no existing draft is changed.

**Hands-on note.** Reader behaviour on this flyer, a multi-venue event with no single venue: the list of participating venues was returned as the venue name. Class: AI extraction error, with a Daali normalization gap (no length check on captured values).

---

## 12.139 First published event: description split on the guest page; no way back to a published event (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), with screenshots of her published "WEST VILLAGE Winter Bar Fest" guest page and the Events main page:**
> okay. i like it, but why "each ticket include... is listed under the venue while the rest is listed under about this event. all of the verbiage were listed under description. Also, when I go back to the main page, I do not see a way to access the flyer I just created

**Recorded from her words.**
1. She published an event and likes the guest page.
2. Defect: the guest page shows part of the Description ("EACH TICKET INCLUDES ENTRY TO ALL BARS / TICKETS ON SALE AT MADCITYBARFEST.COM") directly under the venue and the rest under "About this event", although she entered all of it in the one Description box.
3. Gap: after publishing, the Events main page gives her no way to reach the event she created.

**Design-session calls (small; she may overrule).**
- Everything in the Description shows together, in the order entered, under "About this event". Nothing from it is shown under the venue.
- The Events main page shows a signed-in host their published events, in the same style as "Continue your draft", each opening the event page, with the guest list reachable from it.

**Not verified:** the design session cannot open the repo and has not seen the cause of the split.

---

## 12.140 Drafts and finished events reached from the profile menu, not the home page (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), with a screenshot of the profile menu (her email and "Sign out"):**
> Im not sure I want the drafts and finished events on the home page. i think i want a link to drafts and finished event listed under my profile

**Effect.** This replaces the design-session call in §12.139 that put published events on the Events main page. Drafts and finished events are reached from links in the profile menu.

**Design-session calls (small; she may overrule).**
- Profile menu, in order: her email, "My events", "Drafts", "Sign out".
- "My events" lists published events; "Drafts" lists unpublished drafts and keeps the trash can. Both in the existing "Continue your draft" card style.
- "Continue your draft" comes off the home page for signed-in hosts, since Drafts now holds it. Her words were "not sure", so this is the first thing to revisit if she misses it.
- Anonymous hosts have no profile menu; their home page is unchanged (sign-in backlog, §12.112).

---

## 12.141 My Events: profile link, "Recent event" on the home page, dedicated My Events page (Dec 10, 2026)

**Daaliyah (Dec 10) sent two pictures of a mockup with no words of her own.** The design session reads them as the direction she wants, following §12.140. This is the design session's reading, not a verbatim ruling; she may correct it. The pictures are saved in C:\Users\dtate\Downloads\ :
- daali-ref-my-events-1-menu-and-recent.png (SHA256 c363bab31dcdb7d6109f69186913c4deea5e0def3839d47ae0136cb32ae44a66)
- daali-ref-my-events-2-page.png (SHA256 c217e86a2441ee5fa63be79c19f70cfa105d7f5f756b2362f591dff86cab376a)

**What the pictures show (text in the pictures is from the mockup's author, not from her).**
1. Principle stated in the mockup: the main page focuses on creating events; My Events focuses on managing them.
2. Profile dropdown: her email, "My Events" directly beneath it, "Sign out". No navigation bar or sidebar.
3. Home page: under "Upload your flyer" and "Build it yourself", a "Recent event" section showing only the most recent event (flyer thumbnail, name, date) with a "View all events" link.
4. A dedicated My Events page: heading "My Events", "+ Create event" button, the line "Create, manage and track your events.", a "Search your events" box, filters "All events", "Published", "Drafts", "Past", and one row per event with thumbnail, name, date, status, and "Manage" (published and past) or "Continue setup" (drafts).

**Effect.** This replaces the design-session calls in §12.140 (separate "My events" and "Drafts" links; "Continue your draft" removed from the home page) and the home-page list in §12.139.

**Design-session calls (small; she may overrule).**
- "Recent event" is the one most recently changed item, draft or published, and replaces "Continue your draft" for signed-in hosts.
- "Manage" opens the host's own event page, where "View guest list" is. No new management screen is designed here.
- Draft rows keep a way to delete (the trash can she approved).
- "Past" means the event's start has passed.
- Anonymous hosts: home page unchanged (§12.112).

---

## 12.142 My Events: her proposal, plan before changes (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10):**
> I want to preserve the clean, creation-focused landing page while preventing clutter as organizers create more events.
> Proposed changes:
>
> * Add "My Events" to the profile dropdown, above Sign out.
> * Replace the existing Your published events section on the landing page with a Recent event section that displays a maximum of one event.
> * Include a View all events link that opens My Events.
> * Hide the Recent event section if the organizer has no events.
> * Create a dedicated My Events page where organizers can access all their events, including drafts.
> * Include search, event status filters, flyer thumbnails, event titles, dates and appropriate management actions.
> * Include a Create event action that returns the organizer to the existing creation flow.
>
> Preserve the existing landing page design, flyer upload experience and Build it yourself option.
> Reuse existing event data, lifecycle rules, ownership checks and management routes. Do not introduce new event statuses or duplicate existing event management functionality.
> Review this proposal against the current implementation and return a plan before making changes.

**Effect.** This is her ruling and governs. It confirms the reading in §12.141 and its two reference pictures. PLAN ONLY: Claude Code reviews the proposal against the current implementation and returns a plan; no changes to My Events, the profile menu or the landing page are authorized until she accepts the plan. The design-session calls in §12.141 are offered to the plan as defaults, not as rulings. The Description-split fix (§12.139 item 1) is separate and stays authorized.

---

## 12.143 My Events plan received and reviewed (Dec 10, 2026)

**Status:** plan received from Claude Code and reviewed by the design session against §12.142. Daaliyah pasted the plan with no ruling of her own; acceptance of the plan is hers and is not recorded here. The design session cannot open the repo; nothing in the plan was verified against code.

**Also reported by Claude Code:** the Description-split fix (§12.139 item 1) was already committed and pushed as `0808f21`. No change has been made to the profile menu, the landing page or My Events; a "Your published events" list from the earlier round remains on localhost:3010 until the plan is accepted.

**The plan, in short.**
- Profile menu: "My Events" under the email, above "Sign out".
- Main page: "Recent event" replaces "Your published events" and, for signed-in hosts, "Continue your draft"; at most one card, the most recently changed item, draft or published; "View all events" beside it; hidden with no events.
- My Events page at /events/mine: heading, "+ Create event" (to the main page), "Create, manage and track your events.", "Search your events" (matches the event name), four filters, rows from most recently changed to oldest.
- Filters use existing statuses only: All events (everything owned); Published (published, start not passed); Drafts (drafts not yet events, plus unpublished events); Past (published, start passed).
- "Continue setup" opens the editor and keeps the trash can; "Manage" opens the host's event page.
- Proposed addition: an owner-only "Edit event" link on the event page beside "View guest list", leading to the existing editor. A published event can be edited today and a save changes the live page at once, but nothing links there.
- No database change. Signed-out hosts: no change; /events/mine asks for sign-in and returns, by adding one allowed return address.
- Claude Code's small calls: dates "December 12, 2026" on My Events and "Saturday, December 12, 2026" on Recent event; "No date yet"; statuses "Published", "Draft", "Past".

**Design-session review.** The plan covers all seven points of §12.142, reuses existing data, ownership checks and routes, and adds no status and no database change. The allowed-return-address line is not an authentication redesign. Recommended: accept, including "Edit event".

**For Daaliyah to know.** Two of her three drafts (the unnamed one and "Stand-in: Oddities & Curiosities Expo") were started signed out and will not appear in My Events until opened while signed in.

---

## 12.144 My Events built and evidence verified (Dec 10, 2026)

**Status:** Daaliyah sent Claude Code the acceptance of the plan (§12.143) and pasted its build report with no further ruling. Visual acceptance is hers and is not recorded here.

**Reported by Claude Code.** Commit `a3ad643`, feature branch only; no database change, no new status. Built to the two reference pictures: "My Events" in the profile menu; "Recent event" with "View all events" on the main page, replacing "Continue your draft" and the published list; the My Events page at /events/mine with search, four filters, rows with "Manage" or "Continue setup", and the trash can on draft rows; an owner-only "Edit event" link on the event page. Signed out: main page unchanged; /events/mine goes to the existing sign-in and returns. Small calls: on phones, rows show only the chevron; "You have no events yet."; "No events match."; a leaving icon on "Sign out". Tests on the test database only, no paid calls: integration 12 of 12; unit 1,416 pass, 0 fail, 2 skipped.

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-my-events-143-2026-12-10\`: `SHA256SUMS.txt` hashes to `4f23650c33c49d17d2bf34b1fe881a9b3573e0a0da371596e8f9df4fc4861cb7`; all 83 listed files check OK; no key, token, connection-password or hosted-project patterns. It also holds the evidence for `ae326ee` (§12.138) and `0808f21` (§12.139 item 1).
- Captures viewed (My Events at 1440 and 390; main page signed in at 1440) against the two reference pictures: layout and wording match, in Daali's own type and card style.
- Record fingerprints before and after are identical: 3 drafts, 1 event, 1 page address, 1 ticket type, 0 registrations.
- Migration `20261211000000_daali_m1a_tickets_setting` is present in the project; whether it has been applied was not stated in this report.

**Still open from earlier sections:** whether the tickets-setting migration was applied (§12.137); removal of "Online reservations unavailable." from the live page and the two outdated tests (§12.137); the too-long flyer value rule (§12.138).

---

## 12.145 Open items closed; tickets-setting migration still awaiting her yes (Dec 10, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted the report with no ruling of her own.

**Reported by Claude Code (commit `d8714f3`, feature branch only).**
1. Migration `20261211000000_daali_m1a_tickets_setting`: NOT applied. Claude Code states it never received her yes and that the local daali-dev-db confirms the migration is not applied. The yes written into the design session's earlier notes (§12.137, §12.138) did not reach it.
2. "Online reservations unavailable." removed from the live guest page; section and VIP rows show what the host entered, with quantity buttons drawn only, as in the preview.
3. The two outdated tests updated; the delete test now checks that a draft cannot be deleted once its event is published.
4. A flyer value longer than its field allows (event name 140 characters, venue name 200, address 300) leaves the field empty and goes into the Description as its own paragraph; new readings only; extraction instructions unchanged.
Tests, no paid calls: unit 1,418 pass, 0 fail, 2 skipped; 10 integration files run one at a time on the test database, 101 of 101.

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-open-items-144-2026-12-10\`: `SHA256SUMS.txt` hashes to `7895a5771221665d0427c17db84851d7ac9878d71ccab5a01d5e480d00a6b860`; all 12 listed files check OK; no key, token, connection-password or hosted-project patterns.
- Record fingerprints before and after are byte-identical.
- The live-page capture at 1440 was viewed for item 2.
- The migration file in the project still hashes to `e7f8e5197659c0aaa05000a8d040d0fc492f6dc25db7612e416d8a651ede0990` (reviewed in §12.137: one new table, nothing existing changed).

**Open for Daaliyah:** yes or no on applying that migration once to the local daali-dev-db only.

---

## 12.146 Section and VIP quantity buttons: to be fixed before production (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), on the design session's note that Section and VIP rows on the live page show + and − buttons that do nothing until payments exist:**
> no real guest will be testing before Daali goes to prod, this will be fixed

**Effect.** The buttons stay as built for development. Making section and VIP reservations work, or otherwise resolving the buttons, is a requirement before production and belongs with the payments decision. No change is authorized now.

---

## 12.147 Tickets-setting migration applied to the local database (Dec 10, 2026)

**Authorization.** Daaliyah sent Claude Code the yes for migration `20261211000000_daali_m1a_tickets_setting` (SHA256 `e7f8e5197659c0aaa05000a8d040d0fc492f6dc25db7612e416d8a651ede0990`), once, local daali-dev-db only (localhost:55433/daali_dev), in the note following §12.145.

**Reported by Claude Code.** Applied once to the local daali-dev-db only; no retry or undo; nothing hosted contacted. Migration file unchanged before applying. Backup made first and verified readable: `C:\Users\dtate\daali-backups\daali_dev-pre-tickets-setting-2026-12-10.dump`. Containment, catalog-only with network calls refused: passed before (59 tables) and after (60 tables), 0 network calls. The new table has row-level security on, no outside access, and is empty. 41 migrations now applied. Her 3 drafts and published event unchanged by row hash and fingerprint. Evidence: `C:\Users\dtate\daali-backups\m1a-tickets-migration-145-2026-12-10\`, `SHA256SUMS.txt` (19 files) reported as SHA256 `ac9dfb05b2417eacbb16199f15062cf528993320f16df402622d34f9514fa66e`. Nothing committed this round.

**Design-session verification.** NOT verified. The folder-access prompt for the evidence folder went unanswered, so its checksums and results have not been checked by the design session. The migration file in the project still hashes to the approved value. The design session cannot open the repo.

**Addendum sync.** Claude Code declined to sync the repo's copy because the file had moved on to §12.146 after the note it was given. That was correct. It is to sync to the file as it stands after this section.

---

## 12.148 White banner, optional directions, "going" strip, repeating events (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), with three pictures (the white header bar; her published Bar Fest page with "Multiple Venues" and "Get directions"; a strip from another site reading "Nina and 643 others going" over a row of round guest pictures):**
> just noticed this white banner. remove. since some events can have multiple venues like this one, we need to make directions optional. i want the guest list to look like this, not just a link to "view guest list" the link to view the guest list can be a small link above.
>
> what if the event happens monthly? Does Daali have something that handle? If a host create an event they should asked if "repeat".

Reference pictures saved in C:\Users\dtate\Downloads\ :
- daali-ref-white-banner-to-remove.png (SHA256 917564f40b9c904781d6cee5ea0ec9cf51e612d1f201b8540504f3d0c1a5fdaf)
- daali-ref-guests-going-strip.png (SHA256 0dd1598cf0d5aed7715b206a4f2b543b2edce7548c6557cb5d422eea01700fa8)

**Recorded from her words.**
1. Remove the white banner.
2. Directions are optional, because some events have multiple venues.
3. The guest list on the event page looks like the "going" strip in her picture; "View guest list" becomes a small link above it.
4. Repeating events: a host creating an event should be asked whether it repeats.

**Effect on earlier sections.** Item 3 releases the "guests going" item held in §12.133. Item 4 reverses the line in section 2.4 that a true repeating series is out of scope; it also relates to case "a recurring event series" in §12.132 (M1), which stays a separate, flyer-reading matter.

**Design-session calls (small; she may overrule).**
- White banner: the header on Events screens has no white bar and no line under it; it sits on the page's own background. The Daali wordmark and the profile circle stay.
- Directions: "Get directions" appears only when the host has entered an address, and the host can switch it off for the event. With no address there is no link.
- "Going" strip: a line such as "12 going" over a row of round initials circles, in the page's Dark or Light look. Daali guests have no pictures, so circles show initials. Shown once at least one guest has RSVP'd. The small "View guest list" link above it is seen by the owner only and opens the existing guest list.
- Guests' names are not shown publicly for now: the public strip shows the count and initials only. Whether to show a first name publicly ("Nina and 643 others going") is left to her, because guests have not been told their name would be public.

**Repeating events: PLAN ONLY.** Daali has nothing for this today. The nearest approved design is section 2.4, Copy a past event (Duplicate event), which makes a one-off copy with a new date. Claude Code is to return a short plan before any change; nothing is authorized to be built.

---

## 12.149 Weekly event reference; guest list needs log-in; disclaimer covers photos and guest list (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), with a picture of another site's page for a weekly event: the "Nina and 643 others going" strip and, under it, a row of date cards (Dec 11, Dec 18, Dec 25, Jan 1, Jan 8, each "Fri", "PST", "11:00PM-6:00AM"):**
> this event occurs weekly. Guests will not see the guest list unless they log in. Part of the disclaimer when guest by tickets should be for photos and guest list

Reference picture saved: C:\Users\dtate\Downloads\daali-ref-repeating-dates-row.png (SHA256 51a10bc69bf4316920a596136691cf93857b9b35548bbeee927d37b120621602)

**Recorded from her words.**
1. The picture is her reference for a repeating (weekly) event: one page with a row of upcoming dates.
2. Guests do not see the guest list unless they log in.
3. The disclaimer guests accept when they get tickets covers photos and the guest list.

**Effect.** Item 2 answers the question left to her in §12.148 (whether guests' names are public): they are not public; the guest list is for logged-in guests. Item 1 is added to the repeating-events plan in §12.148, which stays PLAN ONLY.

**Design-session calls (small; she may overrule).**
- Daali has no guest log-in today, and sign-in changes are on the backlog (§12.112) with no authentication redesign authorized. Until guest log-in exists: everyone sees the "going" strip as a count with initials circles only; names are seen by the owner only. "Logged-in guests see the guest list" is recorded as a requirement that depends on guest log-in.
- Disclaimer line on the RSVP / ticket "Your details" screen, above the confirm button, applying to new RSVPs from now on: "By continuing, you agree that you may appear in photos from this event and on its guest list." Daali records that the guest accepted it. This wording is a draft by the design session, which is not a lawyer; it is to be reviewed before production.

---

## 12.150 PROPOSED product requirement: guest list visibility, attendance count, photography and consent (Dec 10, 2026)

**Status: PROPOSED. Not approved. Nothing in this section is authorized to be built.**

**Daaliyah, verbatim (Dec 10), with a picture headed "What I would prefer on Daali" (a "Your details" screen: Full name; Email address; "Guest list visibility" with an unticked "Show my name on the public guest list." and "Your email address and contact information will remain private from other guests."; "Event photography" with "Photography and video recording may take place at this event. Please contact the organizer with any concerns."; "By continuing, you agree to Daali's Terms of Service and acknowledge our Privacy Policy."; "Confirm RSVP"):**
> I do not want to combine event photography and public guest list visibility into a single mandatory disclaimer.
> Please separate the following:
>
> * Private guest list: Available to the organizer for event management.
> * Public attendance count: Organizer-controlled.
> * Public guest list: Organizer-controlled, with individual guest opt-in. Default to private.
> * Event photography: An organizer-configurable notice when applicable.
> * Commercial or promotional use of photographs: Separate consent requirements subject to legal review.
>
> A guest should be able to RSVP or purchase tickets without agreeing to have their name publicly displayed.
> If consent is collected, Daali should record the specific consent, wording version, guest selection, event ID and timestamp.
> Do not treat one guest's acceptance as consent on behalf of every person in their party.
> Please document this as a proposed product requirement. Do not introduce new functionality or modify the existing privacy rules until approved.
> All final legal wording must be reviewed before production.

Reference picture saved: C:\Users\dtate\Downloads\daali-ref-your-details-consent-proposed.png (SHA256 cef25b9a6b079447ab1010e5b7904b7ab9f19b7b5adbbf23584cceb61d7178b6). The wording in the picture is illustrative, not approved legal wording.

**Proposed requirements, numbered for later approval (her words govern).**
- P1. Private guest list: available to the organizer for event management.
- P2. Public attendance count: organizer-controlled.
- P3. Public guest list: organizer-controlled, with individual guest opt-in; default private.
- P4. Event photography: an organizer-configurable notice, shown when applicable.
- P5. Commercial or promotional use of photographs: separate consent requirements, subject to legal review.
- P6. A guest can RSVP or purchase tickets without agreeing to have their name publicly displayed.
- P7. Where consent is collected, Daali records the specific consent, the wording version, the guest's selection, the event ID and the timestamp.
- P8. One guest's acceptance is not consent on behalf of the other people in their party.
- P9. No new functionality and no change to the existing privacy rules until approved.
- P10. All final legal wording is reviewed before production.

**Effect on earlier sections.**
- The single disclaimer line drafted by the design session in §12.149, and the instruction to build it, are WITHDRAWN. It combined photography and guest list visibility into one mandatory acceptance, which she does not want.
- The public "going" strip (§12.148 item 3, §12.149) is HELD, not built: it would show attendance publicly, which P2, P3 and P9 place under organizer control and prior approval. "View guest list" stays as it is today, owner only.
- Her statement in §12.149 that guests do not see the guest list unless they log in stands as recorded and is to be reconciled with P3 when this is taken up for approval.
- Still authorized from §12.148: removing the white banner, and optional directions. The repeating-events plan stays PLAN ONLY.

---

## 12.151 Guest list visibility: both decisions stand; three separate requirements (Dec 10, 2026)

**Status: PROPOSED, continuing §12.150. Not approved for building. Nothing in this section is authorized to be built.**

**Context.** The design session noted that her statement in §12.149 (guests do not see the guest list unless they log in) and P3 of §12.150 (guest list organizer-controlled with guest opt-in) would need reconciling.

**Daaliyah, verbatim (Dec 10):**
> Both decisions should remain in effect. They are complementary, not contradictory.
> The organizer controls whether the guest list is visible to other guests. Individual guests must opt in to having their names displayed.
> Anyone wanting to view the guest list must log in, regardless of whether the organizer has enabled visibility.
> The attendance count may remain visible without authentication if the organizer enables it.
> Guests must still be able to RSVP or purchase tickets without creating an account.
> Guest contact information must never be displayed to other guests.
> Use "Guest list visibility" instead of "Public guest list."
> Authentication, organizer permission and individual guest consent are three separate requirements. Do not treat one as a substitute for another.

**Added to the proposed requirements of §12.150 (her words govern).**
- P3 is renamed: "Guest list visibility", not "Public guest list". The organizer controls whether the guest list is visible to other guests; individual guests must opt in to having their names displayed; default private.
- P11. Anyone wanting to view the guest list must log in, regardless of whether the organizer has enabled visibility.
- P12. The attendance count may be visible without authentication if the organizer enables it.
- P13. Guests can RSVP or purchase tickets without creating an account.
- P14. Guest contact information is never displayed to other guests.
- P15. Authentication, organizer permission and individual guest consent are three separate requirements; none substitutes for another. A name is shown to another guest only when all three hold: the viewer is logged in, the organizer has enabled guest list visibility, and that guest has opted in.

**Design-session note.** The design session was wrong to call the two statements in need of reconciling; they are complementary, as she says. P11 depends on guest log-in, which does not exist today and is not authorized (§12.112).

---

## 12.152 White banner removed, directions optional; repeating-events plan and two reports received (Dec 10, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted the report with no ruling of her own. Acceptance of the repeating-events plan is hers and is not recorded here; nothing in the plan is authorized to be built.

**Reported by Claude Code (feature branch only; commits `66bc4d8`, `0721cfd`).**
- White banner: the white header bar and its line removed on the main page (signed in and out) and My Events; wordmark and profile circle unchanged.
- Directions: "Get directions" shows only when the event has an address; a checkbox under Address in Verify Details, "Show "Get directions" on the event page", ticked by default, shown only when an address is entered; stored in existing draft data, no database change. Her Bar Fest page shows "Multiple Venues" and no "Get directions".
- Not built, as instructed: the "going" strip (never started), the disclaimer line, consent storage, guest log-in. "View guest list" unchanged, owner only.
- Tests: unit 1,424 pass, 0 fail, 2 skipped; integration on the test database 134 of 134.
- Procedural slip, self-reported: its first commit copied the Downloads addendum after §12.151 had been appended, a version newer than the note authorized; the second commit set the repo copy back to the §12.150 version. No requirement in §12.151 was acted on.

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-header-directions-150-2026-12-10\`: `SHA256SUMS.txt` hashes to `7f84880352c80b27ccff2dc0b3f42d3379cbaaf8538fa49c3b0b54b3da9c4329`; all 25 listed files check OK; no key, token, connection-password or hosted-project patterns.
- Record fingerprints before and after are byte-identical.
- Captures viewed at 1440: My Events header with no white bar; her Bar Fest page with no "Get directions".

**Repeating-events plan (PLAN ONLY), in short.**
- Asked in the first step under the date: "Does this event repeat?" with Does not repeat (default), Every week on the weekday, Every month on the nth weekday; then "How many dates?" (up to 12), listing the dates to be created.
- One series plus one ordinary event per date; each date has its own RSVPs, capacity, guest list, close and check-in. The series has one page address showing one page with the row of date cards; each date also has its own link. All dates are created at publish; "Add more dates" adds more; nothing runs in the background.
- Carries over per section 2.4, except the flyer is reused and dates come from the rule. Guests, RSVPs, sales, check-ins, recap photos and (at first) early bird end date do not carry over.
- Edits apply to all upcoming dates; moving day or time changes only dates with no RSVPs; "Stop repeating" deletes future dates with no RSVPs and keeps the rest for the host to close.
- My Events: one card per series.
- Database: one migration (a new series table, two optional columns on events, one optional column on page addresses); existing events untouched.
- Recommended first version: weekly and monthly-on-nth-weekday, up to 12 dates, the date-row page, edits to all upcoming dates, "Stop repeating", one My Events card. Later: single-date edits, every-2-weeks, monthly by date number, a flyer per date, automatic new dates, cancellation notices.
- Gap named by Claude Code for before production: Daali cannot email guests, so guests are not told when a date is cancelled.

**Reports (report only).**
- §12.150: P1 exists; P6 is true today; P2, P3, P4 and P7 each need a database change; P5 waits for legal wording; P3 also depends on guest log-in.
- Guest log-in: needs real guest accounts and sign-in; today anyone signed in counts as an organizer, so separating guests from organizers is an authentication redesign, not authorized (§12.112).

**Design-session review of the plan.** It follows her reference picture and §12.148, reuses existing events for each date, and keeps existing events untouched. Recommended: accept the first version as planned. The migration will need her separate yes.

---

## 12.153 Corrections accepted; documentation rule; repeating events: architecture agreed, revised plan requested (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10):**
> I accept the reported white banner and Get directions corrections.
> Going forward, verify the authorized addendum version and SHA256 before committing documentation. Do not automatically import newer versions from Downloads.
> Regarding repeating events, I agree with the following architecture:
>
> * One event series containing individual event occurrences.
> * Independent RSVP, capacity, guest list and check-in records for each occurrence.
> * One shareable series page with selectable date cards.
> * Individual shareable links for each occurrence.
> * One card representing the series in My Events.
> * A maximum of 12 occurrences for the initial release.
>
> However, please revise the plan to address:
>
> 1. Daily, weekly, every two weeks, monthly by weekday and monthly by calendar date recurrence options.
> 2. Ending after a specified number of occurrences or on a specified date, subject to the initial occurrence limit.
> 3. Editing this event only, this and following events, or all upcoming events.
> 4. Preserving published event links when a series is stopped. Do not automatically delete published occurrences.
> 5. Handling unavailable dates, daylight saving time and events that extend past midnight.
> 6. Distinguishing recurring events from multi-day events and multiple distinct events promoted on one flyer.
> 7. Identifying the transactional email requirements for RSVP confirmations, cancellations and material event changes.
>
> Guest login, public guest list visibility, consent storage and authentication redesign remain deferred.
> Please also identify where transactional email fits into our current development roadmap. I do not want to introduce marketing automation at this stage.
> Return the revised plan with implementation complexity, dependencies, database requirements and recommended build order.
> This is planning authorization only. No schema changes, migrations or implementation are authorized.

**Effect.**
- The white banner removal and optional "Get directions" (§12.152) are accepted by her.
- Standing rule for Claude Code from now on: before committing documentation, verify the authorized addendum version and SHA256; do not automatically import newer versions from Downloads.
- Repeating events: the architecture above is agreed. The design session's recommendation in §12.152 to accept the first plan as written is superseded; she has asked for a revised plan on seven points. PLANNING ONLY: no schema changes, no migrations, no implementation.
- Deferred, unchanged: guest log-in, guest list visibility, consent storage, authentication redesign. No marketing automation.

---

## 12.154 Repeating events: revised plan received and reviewed (Dec 10, 2026)

**Status:** revised plan received from Claude Code and reviewed by the design session against §12.153. Daaliyah pasted the plan with no ruling of her own. PLANNING ONLY: no schema change, migration or implementation is authorized. The design session cannot open the repo; nothing in the plan was verified against code.

**The plan, by her seven points.**
1. Repeat options, asked in the first step under the date ("Does this event repeat?"): Does not repeat (default); Every day; Every week; Every two weeks; Monthly by weekday (for a 5th weekday the host picks "last" or "5th"); Monthly by date (a month without that day is skipped, not moved, and the preview says so).
2. Ending: after a number of dates (2 to 12) or on a chosen end date, never more than 12; if the end date would exceed 12 the plan stops at 12 and says so. Before publishing the host sees every date to be created, with weekday, time and time zone.
3. Editing: on save, "This event only", "This and following events" or "All upcoming events". A single date's own changes are remembered so a later series-wide edit does not silently overwrite them. Dates that have started or passed, and fields locked because guests have RSVP'd, are never changed; any date that could not take a change is listed with the reason. A rule change with "This and following" splits the series behind the scenes.
4. Stopping: "Stop repeating" only stops new dates being added. Nothing is deleted; every published date and link stays live and guests keep their RSVPs. The host can cancel a single date; its link then shows "This date was cancelled". After the last date the page reads "This series has ended" and stays up.
5. Unavailable dates: the host unticks a date in the preview before publishing (not created, not counted towards 12), and cancels it after publishing. Daylight saving: each date is worked out in local clock time; a start time that does not exist or happens twice on a clock-change night is adjusted and flagged in the preview. Past midnight: the event belongs to the day it starts; dates may not overlap.
6. Not a series: a multi-day event is one event with one RSVP and needs an end-date field that does not exist today; several distinct events on one flyer have no repeat rule and need the flyer reading to change, which is not authorized (§12.132); a rescheduled event is one event whose date changed. In the first release the host chooses repetition; Daali never infers it from a flyer.
7. Transactional email: RSVP confirmation exists (for a series it must name and link the chosen date); cancellation email and material-change email (date, time, venue, address or time zone on a date with guests) are not built and are required before production; a guest's own change or cancellation receipt is not sent today; no email when a series is stopped. Only that date's confirmed guests, nothing promotional; one email per guest per save; a failed email never undoes the change and can be resent; wording reviewed before production; cancellation and change emails need queued sending for large guest lists; day-before reminder left out unless she decides otherwise.

**Roadmap position proposed for email.** A short email phase next, before repeating events, because single events already need it: a host can change or close an event after guests RSVP and nobody is told. Listed as a before-production item beside §12.146. No marketing automation.

**Database requirements (none authorized).** One or two migrations: a series table (rule, ending, skipped dates, status; no public access); on each event its series, its date and which fields it keeps as its own; a cancelled state for a date, separate from "Closed"; page addresses able to point at a series; new email types and a record of what changed. Existing events untouched. Before publishing, the repeat choice is kept in the draft with no migration.

**Build order proposed.** T1 emails (medium; needs migration, wording review, email configured in production); R1 repeat question, date calculation, preview, creating dates at publish (large); R2 series page and per-date links (medium); R3 My Events card (small to medium); R4 stop repeating, cancel one date, add more dates (medium); R5 editing "This event only" and "All upcoming events" (medium); R6 "This and following", with series splitting (large). Recommended: T1, then R1 to R5 for the first release; R6 next.

**Decisions Claude Code asks of her.** (a) receipts to guests for their own change or cancellation; (b) monthly by date skips months without that day; (c) 5th weekday offers "last" and "5th"; (d) no day-before reminder for now; (e) "This and following" (R6) in the second release; (f) recording a cancellation time rather than a new status.

**Design-session review.** The plan addresses all seven points, keeps the agreed architecture, defers what she deferred and includes no marketing automation. Two items are hers to decide because they change order or scope: email before repeating events, and (e), since she asked for "this and following" in §12.153. On the others the design session would answer: (a) yes; (b), (c), (d) as recommended; (f) Claude Code's technical choice.

---

## 12.155 Revised repeating-events plan agreed; additional requirements; T1 preparation only (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10). Her message opened with a request to the design session, "give a mock up for the rsvp email", followed by:**
> I agree with the revised repeating-events plan and the proposed build order: T1 first, followed by R1–R5. R6 can follow in the second release.
> Before authorizing implementation, incorporate these additional requirements:
> 1. Transactional email
> Include:
>
> * RSVP confirmation.
> * RSVP update confirmation.
> * Guest cancellation confirmation.
> * Organizer removal notification.
> * Event cancellation notification.
> * Material event change notification.
>
> Use one reusable, professionally branded Daali email template containing the applicable event flyer, event title, organizer, date, time, location, admission details and relevant event or RSVP management links.
> Review the existing Phase 0D notification architecture and current repository implementation before introducing new notification infrastructure. Reuse existing delivery records, provider abstractions, deduplication, retry and failure-handling mechanisms where available.
> Queue notifications rather than sending them synchronously within event mutations.
> No marketing automation or reminders at this stage.
> 2. Event cancellation
> Prefer an explicit CANCELLED lifecycle state with a cancellation timestamp.
> Closing registration and cancelling an event are distinct organizer actions and must remain distinct throughout the application.
> Review this against the original Event lifecycle architecture before preparing the migration.
> 3. Daylight saving time
> Do not silently adjust ambiguous or nonexistent local times.
> Flag affected occurrences in the preview and require the organizer to confirm a valid time or exclude the occurrence.
> 4. Recurrence limits
> Clarify that the maximum of 12 occurrences includes the original event date, and document how additional dates can be added as earlier occurrences pass.
> 5. Production boundaries
> All existing restrictions remain in effect.
> Prepare T1 only, including the migration rehearsal, email mockups, acceptance tests and evidence.
> Stop for approval before applying any migration to the development database or beginning repeating-event implementation.
> No live email delivery is authorized.

**Effect.**
- The revised plan of §12.154 and its build order (T1, then R1 to R5; R6 in the second release) are agreed.
- Her requirements above replace the plan where they differ: six email types on one reusable branded template; reuse of the Phase 0D notification architecture; queued sending; an explicit CANCELLED lifecycle state with a cancellation timestamp (not only a recorded time), distinct from closing registration; no silent daylight-saving adjustment; the 12-occurrence limit includes the original date.
- Authorized now: PREPARATION of T1 only (migration rehearsal on the test database, email mockups, acceptance tests, evidence). Not authorized: applying any migration to the development database, any repeating-event implementation, any live email delivery.
- The design-session answers suggested in §12.154 for the smaller questions were not ruled on by her except where her text above covers them (receipts for guest update and cancellation are in her list; no reminders).

---

## 12.156 RSVP confirmation email: design-session mockup (Dec 10, 2026)

**Status:** mockup produced by the design session at her request in §12.155 ("give a mock up for the rsvp email"). NOT yet seen or approved by her. It is a reference for the one reusable template required by §12.155, not approved wording.

**Where it is.**
- Design canvas: "Daali Events · RSVP confirmation email", https://claude.ai/artifact/D6BnmEcyr5naGe2J4wjoo4 (desktop and phone artboards).
- Plain HTML copy for Claude Code: C:\Users\dtate\Downloads\daali-ref-email-template-rsvp-confirmation.html (SHA256 7ad3563db64883561ee4f5fbbb22e062cafae6057539f4874307c5460a2fa5d2).

**What it shows.** The existing Board 6 confirmation email carried into one branded template, in Daali's light style and existing colours: the Daali wordmark with a status label ("RSVP confirmed"); "You're on the list!" and "See you there, Jordan."; the event flyer; event title; "Hosted by" the organizer; date and time with zone; venue, address and "Get directions"; admission ("RSVP × 2", "Free"); "View event page" and "Add to calendar" buttons; "Change or cancel RSVP" with the cutoff line; the reason-for-this-email line; "Powered by Daali". On desktop the flyer sits beside the details; on a phone it stacks above them. The flyer in the mockup is a drawn stand-in for the event's real flyer; all data is example data.

**Intended reuse across the six email types of §12.155.** Same frame; what changes is the status label, the heading and one line under it, and which buttons and links apply.

---

## 12.157 RSVP email mockup: liked, with two changes (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), on the mockup of §12.156:**
> i like it but the buttons are long. Removed You're getting... leave Powered by Daali

**Recorded from her words.**
1. She likes the email mockup.
2. The buttons are too long.
3. The line "You're getting this email because you RSVP'd to ... on Daali." is removed. "Powered by Daali" stays.

**Changes made to the mockup by the design session.**
- "View event page" and "Add to calendar" are compact, sized to their words, side by side and centred, on desktop and phone, instead of full-width stacked.
- The "You're getting this email..." line is removed; "Powered by Daali" remains.

**Reference now in force for the email template:** C:\Users\dtate\Downloads\daali-ref-email-template-rsvp-confirmation-v2.html (SHA256 c903e4582cac5ede19a1ce17aa4281bd77090a9dafa1bb0d3aeee442da55a9a3). It replaces the file named in §12.156, which is left in place and superseded. Canvas: https://claude.ai/artifact/D6BnmEcyr5naGe2J4wjoo4

**Design-session note.** Whether transactional email must state why the recipient received it is a wording question for the pre-production legal review (§12.150 P10); her removal stands for the design.

---

## 12.158 Guests change or cancel an RSVP only if the host allows it (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), while viewing the RSVP email mockup, which shows a "Change or cancel RSVP" link:**
> guests should only be able to change or cancel and RSVP if allowed by host

**Effect.** This changes the rule built under §12.50 and §12.129 (E2), where every guest can change or cancel in place until the event start. Changing or cancelling becomes a host setting for the event.

**Design-session calls (small; she may overrule).**
- One host switch per event, on the Tickets step: "Guests can change or cancel their RSVP". On by default, which keeps today's behaviour; the host switches it off. The existing cutoff at the event start still applies when it is on.
- When it is off: no "Change or cancel RSVP" link and no cutoff line in the confirmation email, on the confirmation screen or on the guest's RSVP page; the private link shows the RSVP read-only; no guest update or guest cancellation emails are sent because neither can happen. The host can still remove a guest, and the organizer-removal email still applies.
- The email mockup of §12.157 shows the "allowed" state and is unchanged.
- This is part of T1 preparation (§12.155): nothing is applied to the development database until she approves.

---

## 12.159 Correction to §12.158: the Dec 1 rule covered free RSVPs only; host decides either way (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), on the design session's statement that "every guest can change or cancel until the event starts, a rule you approved on Dec 1":**
> i remember saying for free events, not ticketed events. Either way this is up to the host

**Correction.** She is right. §12.50 is titled "free RSVP changes in place, with a cutoff at the event start". The design session's wording in §12.158 ("every guest") overstated it; the Dec 1 rule covered free RSVPs, not ticketed events. §12.158 stands otherwise.

**Effect.** For free RSVPs and for ticketed events alike, whether a guest may change or cancel is the host's choice per event. What changing or cancelling a paid ticket means (refunds) is not designed and belongs with the payments decision; nothing is authorized for it.

---

## 12.160 T1 preparation received and verified (Dec 10, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted the report with no ruling of her own. Approval of the email mockups and of applying the migration is hers and is not recorded here. No T1 code is written; nothing was applied to the development database; no email was sent.

**Reported by Claude Code (commit `5e4eae8`, addendum sync through §12.159 after verifying its SHA256).**
- Phase 0D review: reused as is are the delivery records, writing the email record in the same transaction as the action, protection against duplicate sends, the Resend and console providers, the rule that a failed email never undoes the action, and the manual resend. Changed: today the RSVP request waits for the email to send; T1 adds the queue the 0D documents planned (a worker with a lease, retries with growing delay, failures handed back for resend), using new columns on the existing table. The production scheduler that runs the queue is deployment configuration and is not authorized.
- Lifecycle review: Phase 0A left CANCELLED out deliberately, with status checks written so that adding it forces a decision at each place. Proposed rule: a published or closed event can be cancelled; cancelled is final; a never-published event is deleted, not cancelled; the database requires a cancellation time exactly when the status is CANCELLED. Closing and cancelling stay separate: two commands, two buttons, different public text, different My Events labels; closing sends no email, cancelling emails each confirmed guest.
- Guest switch (§12.158): one column on the existing tickets setting, on by default; enforced on the server.
- Migration `20261212000000_daali_t1_email_and_cancelled`, 7,094 bytes, SHA256 `0177a51a0e04d0add3878f4b193495f886fb1acdd7d9cf865e896765832358b8`.
- Rehearsal on the disposable test database only: applied cleanly; schema matched; seeded rows unchanged; 18 rule checks as expected (one check corrected by Claude Code and re-run); today's code 125 of 125 integration tests against the migrated database; containment passed before and after (60 tables, 0 network calls); a second deploy found nothing to apply.
- Seven email mockups at desktop and 390, on the v2 frame with a real flyer image: confirmation (changes allowed; changes not allowed), update, guest cancellation, organizer removal, event cancellation, material change with "What changed". Wording draft.
- Acceptance tests written (parts A to G); part A passed in the rehearsal.
- Repeating-events plan updated for daylight saving (flag and require a valid time or exclusion) and the limit (12 includes the original date; "Add more dates" never beyond 12 dates not yet ended, never automatic).

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-t1-preparation-159-2026-12-10\`: `SHA256SUMS.txt` hashes to `6c7a0b69ed7f7f0ccd4a3dc16d56c5fed0f342443f865e202833d95c5670cd1e`; all 46 listed files check OK; no key, token, connection-password or hosted-project patterns.
- The migration, read in the evidence copy (it is not yet in the project's migrations folder): hashes to the reported value. It is additive only: adds the CANCELLED status value and a `cancelledAt` column on events with two check rules; adds five notification types and a "skipped" status; adds four queue columns, two check rules and one index on the existing deliveries table; adds `guestChangesAllowed` (default true) on `daali_ticket_settings`; ends with the containment check. It creates no table and contains no DROP, DELETE, TRUNCATE or data UPDATE. Note: added status and type values cannot be removed afterwards.
- Rehearsal files read: rule checks as described; 125 of 125; the development database still shows 41 migrations.
- Five mockup pictures viewed (confirmation in both states, organizer removal, event cancellation, material change): they follow the v2 frame, with compact centred buttons, no "You're getting this email" line, "Powered by Daali" kept, and no change-or-cancel link when changes are not allowed.

**Design-session review.** The preparation meets §12.155 items 1, 2 and 5 and §12.158. Recommended: approve the mockups as designs with wording still draft, and approve the migration for the local development database. One wording note for the later review: the removal email says to contact the host but gives no way to do so.

---

## 12.161 For discussion: viewing tickets and adding them to a wallet; informational-only events (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10). The first sentence breaks off in her message as shown:**
> one thing we need to discuss, the tickets, much like the hampton fundraiser, user should be view and add tickets to wallet if the. also i was looking at POSH. it allows hosts to upload Flyers with no RSVP. The flyer could be informational only, no rsvp or tickets. Daali should allow this

**Recorded from her words.**
1. Tickets, for discussion: as with the Hampton fundraiser, a guest should be able to view their tickets and add them to a wallet. The condition she began ("if the") is unfinished and is not guessed here.
2. Informational-only events: a host can publish a flyer as information only, with no RSVP and no tickets. "Daali should allow this."

**Effect.**
- Item 2 reverses section 1.5 (Publishing requirement), under which an event needs at least one management capability to publish, and the Publish checklist built under §12.129, which shows "Set ticket prices" when Tickets is off and there are no sections. It also touches §12.124 (the "Is this a free event?" Yes/No pop-up at the last "Save and continue"), which today offers no way to say "neither".
- Nothing is authorized to be built by this section. Item 1 is open for discussion. Item 2 is decided in principle; how it works is proposed by the design session in the conversation for her answer.

**Background checked by the design session (project documents only; the design session cannot open the repo).** The fundraiser admission addendum gives each admission its own pass with a QR code, sent in the confirmation email, scanned once at the door, with `used` and `void` states and a roster searchable by the purchaser's name. The project documents searched do not mention Apple Wallet or Google Wallet.

---

## 12.162 Free RSVP is the host's choice; no required event task; wallet not in this phase (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), answering two points put to her by the design session.**

On "Does a free RSVP get a ticket and QR code too, or only paid tickets?":
> RSVP for free should be up to the host. Daali also can't assume every free event means RSVP. A host should be able to upload a flyer and chose. I know I said there has to be an event task, but that is not the case.

On wallet needing an Apple Developer account and a Google Wallet issuer account:
> add to wallet will not be included this phase

**Recorded from her words.**
1. Whether a free event has an RSVP is up to the host. Daali does not assume that a free event means RSVP. A host can upload a flyer and choose.
2. The requirement that an event must have an event task (section 1.5, Publishing requirement) is withdrawn by her. This confirms informational-only events (§12.161 item 2).
3. Add to wallet is not included in this phase.

**Effect.**
- Section 1.5 no longer applies: an event can be published with no RSVP, no tickets and no other capability.
- §12.124 (T2) is changed where it conflicts: at the last "Save and continue", answering that the event is free must not by itself add an RSVP.
- Apple Wallet and Google Wallet are out of scope for this phase. Viewing tickets (§12.161 item 1) remains open for discussion, without wallet.

**Design-session calls (small; she may overrule).**
- The pop-up at the last "Save and continue" becomes one question with three answers, in place of "Is this a free event?" Yes / No: "How do guests attend?" with "Free, with RSVP" (adds the free RSVP and stays, as Yes does today), "Tickets" (goes to the Tickets page, as No does today) and "No RSVP or tickets" (goes to Publish). It appears only when the host has not already added Tickets.
- Her answer did not say whether a free RSVP also gets a viewable ticket with a QR code. Left open; it is put to Claude Code as part of the report on viewing tickets.

---

## 12.163 No prompt at the last step; "free" alone does not add Tickets (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), on the design session's call in §12.162 to replace the pop-up with a three-answer question:**
> with the new direction, host is not prompted at all. if rsvp is not listed on flyer but "free" is, do not add the ticket task

**Effect.**
- The design-session call in §12.162 (a "How do guests attend?" question with three answers) is OVERRULED and withdrawn.
- The pop-up at the last "Save and continue" is removed altogether. This replaces §12.124 (T2) and §12.126 where they provide the "Is this a free event?" Yes / No pop-up. The last "Save and continue" goes to Publish with no question.
- Flyer reading: the Tickets step is added only when the flyer mentions tickets or RSVP. A flyer that says "free" without mentioning RSVP does not add the Tickets step. This narrows §12.123, under which "free admission" also added it.
- A host who wants RSVP or tickets adds Tickets from "Add to your page". An event with neither publishes as information only (§12.162).

---

## 12.164 Clarification to §12.163: "Save and continue" goes to the next step (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10), on the design session's summary that "Save and continue" goes straight to Publish:**
> save and continue goes to the next step. published might not be the next step

**Clarification.** "Save and continue" always goes to the next step in the host's list, whatever that step is (Tickets, Sections & VIP, Additional Info, or Publish when nothing else remains). Removing the pop-up (§12.163) changes nothing else about where it goes: it simply no longer asks a question on the way.

---

## 12.165 T1 still awaiting her two approvals; part A ready; report on viewing tickets received (Dec 10, 2026)

**Status:** report received from Claude Code. Daaliyah pasted it with no ruling of her own. Not verified against code; the design session cannot open the repo. No evidence folder was named for this report.

**Reported by Claude Code (commit `20d147f`, addendum synced through §12.164 after verifying its SHA256).**
- T1 has NOT started. The note carrying her approval of the seven email mockups and of migration `20261212000000_daali_t1_email_and_cancelled` (drafted by the design session after §12.160) did not reach Claude Code, and it correctly did not apply the migration or build T1 without it. Nothing has been built or applied.
- Part A (§12.162 to §12.164) can be done without touching the extraction instructions: whether a flyer adds the Tickets step is decided in Daali's own handling of what the reader returns. Today "free admission", "free entry", "free event" and a ticket line that just says "Free" all add Tickets; after the change only tickets, RSVP, registration or a printed admission price will. No database change. Ready to build once T1 is finished.

**Report on viewing tickets (report only; no wallet).**
- The fundraiser today: one pass per person admitted, created when payment is confirmed, each with its own unguessable code, a number, an optional name and a state (active, used, void), recording when and by whom it was checked in; QR codes hold only the code, not a web link; one confirmation email per purchase with a ticket block and QR per pass and a link to the passes page; guest pages need no login (the private link is the key), with one page for all of a supporter's passes and a forwardable page per pass; door staff use their own revocable link to scan or search and check in, with undo and a log, and can only use passes, never create them; a roster searchable by name, email or phone with a headcount.
- Reuse for Events: the approach and design, not the records, because the fundraiser's passes are tied to the older fundraiser event records and project rules keep Daali Events separate. "View tickets" would sit on the guest's existing private RSVP page, one QR per person, labelled "Guest 1 of 3" and so on, each with its own forwardable link. New for Events: its own ticket records with active, used and void states; rules for when an RSVP grows, shrinks or is cancelled; voiding when the event is cancelled (uses T1's CANCELLED); staff check-in links and the check-in log.
- A ticket and QR for a free RSVP. For: one door process for every event and a real headcount; the same guest experience free or paid. Against: every RSVP becomes forwardable codes; changing the RSVP size must create or void tickets; longer emails; a casual event may need only the guest list. Paid tickets cannot be bought until payments are authorized, so until then "View tickets" would show only free RSVPs.
- Options put to her: (1) QR codes for paid tickets only; (2) QR codes for every RSVP and ticket; (3) the host's choice per event, a checkbox on the Tickets step such as "Guests get a ticket with a QR code". Claude Code recommends (3).
- Complexity: V1 "View tickets" with a QR per person, medium; V2 door check-in, medium to large. Depends on T1, part A, and payments for paid tickets. Database: one migration (Daali's own ticket table, staff check-in links, check-in log, no public access); option 3 adds one column on the Tickets setting. Suggested place: after T1 and part A, and after R5.

**Design-session review.** Option 3 fits her rule that these things are up to the host (§12.162). Hers to decide: the two T1 approvals; which of the three options; and where V1 and V2 sit in the order.

---

## 12.166 T1 migration applied; T1 and part A built; evidence verified (Dec 10, 2026)

**Authorization.** Daaliyah sent Claude Code the note following §12.165: the seven email mockups approved as designs (wording still draft); yes to migration `20261212000000_daali_t1_email_and_cancelled` once on the local daali-dev-db only; build T1, then part A; stop before repeating events and tickets with QR codes.

**Reported by Claude Code (feature branch only; commits `f7f6be3`, `4aa3fac`, `656a8eb`, `d6c061d`, `aea4da2`, `5a745f8`; addendum synced through §12.165 after verifying its checksum).**
- Migration applied once to the local daali-dev-db: file matched its checksum; backup `daali_dev-pre-t1-2026-12-10.dump` verified; containment passed before and after, catalog only, 0 network calls; no retry. Notes: the first copy of the backup out of the container failed on a path format before anything was written, and the second verified; the event's whole-row fingerprint changed only because the row gained the new empty "cancelled at" column.
- T1: every action only queues its email; a worker sends after the response, retries up to 5 times (waits of 1, 5, 15 and 60 minutes), marks a message that no longer applies as "skipped"; manual Resend still works; with no scheduler a waiting retry goes out with the next action, when the host opens the guest list, or on Resend. Six emails on the approved frame. Cancelled shown on the page, My Events, the calendar file and the guest list, and final. "Close RSVPs" and "Cancel event" are separate buttons with different questions; closing emails nobody. "Remove" on a guest asks first. Guest switch: a checkbox on the Tickets step, on by default, enforced on the server; when off, no change link anywhere and the private page is read-only.
- Part A: pop-up removed; "Save and continue" goes to the next step in the list; "free" alone no longer adds Tickets (tickets, RSVP, registration or a printed admission price do; section and VIP prices never count); an event can publish with no RSVP or tickets; such a page shows the flyer and details with share and "Get directions" and no RSVP button; adding Tickets through "Edit event" brings the button back.
- Its other choices: a material change is a change to date, start or end time, time zone, venue name or address, one email per confirmed guest per save listing old and new values; cancelling keeps guests' RSVPs for the record and sends nothing to guests who had already cancelled; cancellation, removal and guest-cancellation emails leave out "Get directions" and "Add to calendar"; a closed or cancelled event's flyer is now shown publicly (it did not load for visitors on a closed event before); Close, Cancel and Remove live on the owner-only guest list.
- Tests, no paid calls, test database only: unit 1,432 pass, 0 fail, 2 skipped; Events integration 304 of 305.

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-t1-build-165-2026-12-10\`: `SHA256SUMS.txt` hashes to `00256accd79d58724a9aaed3f1376dedf038ecc775a1fc923137bff048aaca87`; all 106 listed files check OK; no key, token, connection-password or hosted-project patterns.
- The migration file in the project hashes to `0177a51a0e04d0add3878f4b193495f886fb1acdd7d9cf865e896765832358b8`, the value she approved. Apply log: one migration applied, exit 0; 42 migrations now applied.
- Records: her 3 drafts unchanged; her published event ("WEST VILLAGE Winter Bar Fest", PUBLISHED) unchanged when hashed over the columns that existed before, as Claude Code's verdict file explains.
- Captures viewed at 1440: owner guest list with "Close RSVPs", "Cancel event" and "Remove"; cancelled event page; Tickets step with the guest switch; information-only event page.

**Findings by the design session.**
1. The one failing integration test is not a list that merely needs extending. It is the architecture guard from the event-path gate-independence spec ("a Prisma write outside src/commands/** and the named db helpers"). It flags database writes in files added Dec 8 to 10, among them `src/db/eventFlyerTarget.ts`, `src/db/pageLooks.ts` and `src/db/ticketSettings.ts`. Whether those writes belong in commands or are legitimate named helpers is an engineering decision to make deliberately before any merge; it does not affect hands-on testing.
2. The cancelled event page still shows the RSVP row with its quantity buttons, greyed, above "This event is cancelled."
3. On a short page such as the information-only event, the page's background stops with the content and a white band shows below it.

**Design-session calls (small; she may overrule).** Items 2 and 3 are to be fixed: no RSVP or ticket rows on a cancelled event's page, and the page background fills the window. Item 1: report only from Claude Code with its recommendation per file; no change to the guard until she decides.

---

## 12.167 Architecture guard investigation first; QR check-in and email queue directions (Dec 10, 2026)

**Daaliyah, verbatim (Dec 10):**
> I agree with the §12.166 instructions.
> I want the architecture guard investigation completed before we authorize repeating events or QR-code ticketing.
> The command architecture is foundational to Daali's future AI capabilities. Do not weaken the guard simply to obtain a passing test. We need to understand and resolve each flagged write against our original architectural requirements.
> Two additional product notes:
>
> * QR-code admission and check-in should eventually be an organizer-controlled option, available for both free and paid events.
> * Automatic transactional email queue processing must be added to the production readiness checklist. Delivery and retries must not depend on an organizer opening the guest list or performing another action.
>
> These are product direction decisions only. They do not authorize implementation.
> Complete the two visual corrections and return the architecture investigation report. All existing restrictions remain unchanged.

**Effect.**
- The §12.166 instructions are agreed: the two visual corrections are authorized; the guard investigation is report only.
- Order: the architecture guard investigation is completed, and each flagged write resolved against the original architectural requirements, before repeating events (R1 to R6) or QR-code ticketing (V1, V2) are authorized. The guard is not to be weakened to obtain a passing test.
- Product direction, not authorization: QR-code admission and check-in will be an organizer-controlled option for both free and paid events. This answers the question left open in §12.162 and §12.165 (option 3, the host's choice per event).
- Production readiness checklist, added: automatic processing of the transactional email queue. Delivery and retries must not depend on an organizer opening the guest list or performing another action. (Today, with no scheduler, a waiting retry goes out only with the next action, when the host opens the guest list, or on Resend: §12.166.)

**Production readiness checklist as recorded so far in this addendum (for reference; not a new ruling):** section and VIP quantity buttons that do nothing until payments exist (§12.146); legal review of all guest-facing wording, including email wording and any consent wording (§12.150 P10, §12.155, §12.157); cancellation and change notices reaching guests by real email (§12.154); automatic email queue processing (this section); the architecture guard passing without being weakened (this section).

---

## 12.168 Two visual corrections in; architecture guard investigation report received (Dec 10, 2026)

**Status:** report received from Claude Code. Daaliyah pasted it with no ruling of her own. The decisions it asks for are hers and are not recorded here. No code, guard or allowed-list change was made for the investigation. Repeating events and QR tickets have not been started.

**Reported by Claude Code (commit `bdd18c5` for the corrections; addendum synced through §12.167, commit `eff99c1`).**
- Cancelled event page: no RSVP, ticket, section or VIP rows and no quantity buttons; flyer, details and "This event is cancelled." stay. Short pages: the page's own background fills the window, Dark or Light. Unit suite 1,432 pass, 0 fail, 2 skipped; her records unchanged.
- The original requirement, as quoted: Phase 0A, "The organizer UI calls these. Daali will call the same ones. There is no second path and no privileged persistence escape hatch."; the product flow spec, "Every write goes through one command, whoever triggers it." A command gives each write an owner check in one place, safe repeat of a request, a record of the command, and a stamp of who acted, human or AI. The guard enforces "no write outside the command layer and its named db helpers"; a named helper is one whose statement "IS the guarantee, and ... cannot be expressed as a delegate call inside a command" (in practice a single SQL statement that is itself the safety rule, such as the seat lock or the atomic quota counters).
- Five flagged writes, all added Dec 8 to 10:
  1. `writeEventValues` (Dec 8): puts a replacement flyer's details onto an unpublished event; runs only inside the `confirmFlyerReplacement` command. Recommended: move into the command layer (small, low risk).
  2. `writePageLookChoice` (Dec 9): saves the Light/Dark choice; its own route with no command. Recommended: a small command the existing route calls (medium, low to moderate risk). Named by Claude Code as the clearest break: an organizer decision with no command, which an agent could not make through the commands.
  3. `saveFlyerPalette` (Dec 9): stores colours worked out from the flyer image; in the upload route, outside any command. Recommended: pass the colours into the upload's own command (small to medium, low risk).
  4. `syncTicketSetting` (Dec 10): keeps the typed Tickets setting matching the draft; runs only inside three commands. Recommended: move into the command layer as a shared module (small, low risk).
  5. `writeEventTicketTypes` (Dec 9): replaces an event's ticket types; runs only inside three commands. Recommended: the same (small, low risk).
  Claude Code does not recommend adding any of the five to the allowed list: none fits the named-helper definition. Done when the guard passes unchanged, its integration check passes and the Events suite stays green.
- One more write the guard misses: the public event page (`src/app/[vanity]/page.tsx`, added Dec 10) records the first visit to a page address while showing the page; the guard does not scan that folder. Claude Code says it fits the named-helper definition (one statement that only ever records the first visit) and recommends making it a named helper, adding it to the allowed list and adding that folder to the scanned paths; the last two edit the guard and need her yes.
- Two blind spots in the guard: it does not see raw SQL writes made with `$queryRaw` (today all such writes are in allowed files), and it does not scan some folders. T1's email writes are in allowed files. Other unscanned writes are legacy Boards, fundraiser and Game Day code from before Dec 8, outside this guard's scope.
- How it was missed: the guard is not part of `npm test`; integration runs on Dec 8 to 10 used chosen subsets that left out the guard's test; when it failed in the T1 round it was reported as "pre-existing" without investigating what it protects; the new helpers were never checked against the allowed list. CI runs the guard on every push, so the feature branch has very likely been failing CI since Dec 8; Claude Code cannot confirm this from her machine.
- To stop it recurring: every round it will run the guard and its integration test and report both, treating any failure as stop-and-ask. Three changes it asks approval for: reading CI results from her machine; making `npm test` run the guard first; widening the guard to the public page folder and to raw SQL writes.
- Evidence: `C:\Users\dtate\daali-backups\m1a-visual-guard-167-2026-12-10\`, 17 files plus `SHA256SUMS.txt`.

**Design-session verification (read-only; the design session cannot open the repo).**
- The evidence folder was NOT opened: the folder-access prompt went unanswered. Its checksums, captures and guard output are unverified.
- Cross-checked from material already verified: the guard output saved in the T1 evidence (§12.166) lists violations in exactly four files, `src/db/eventFlyerTarget.ts`, `src/db/pageLooks.ts` (two writes), `src/db/ticketSettings.ts` and `src/db/ticketTypes.ts`, which matches the five functions reported. The project's Phase 0A-0D plan states the rule in the same terms: "Every mutating operation is a command. The organizer UI calls commands. Daali will call the same commands. There is no second path and no privileged persistence escape hatch for the agent."

**Design-session review.** The report answers each point asked in §12.167 and does not weaken the guard. Recommended to her: approve the five fixes as proposed; approve widening the guard (more scanned folders, raw SQL writes) and running it in `npm test`, since both strengthen it; treat the first-visit write as the one allowed-list addition, on condition that it is a single statement and that the guard's diff is shown to her. Reading CI results from her machine would need a GitHub sign-in on that machine, which is a credential matter for her to decide; she can view the CI result on GitHub herself.

---

## 12.169 Architecture guard: additional acceptance requirements (Dec 10, 2026)

**Context.** Daaliyah's message accepts the design session's recommendations in §12.168 by reference ("All §12.168 restrictions remain unchanged") and adds requirements. The decisions sent to Claude Code with this section are: the five flagged writes resolved into commands with none added to the allowed list; the guard strengthened (more scanned folders, raw SQL writes, run by `npm test`); the first-visit write allowed as a named helper only on showing her the guard's diff before committing; no reading of CI results from her machine.

**Daaliyah, verbatim (Dec 10):**
> ADDITIONAL ACCEPTANCE REQUIREMENTS:
>
> 1. Include negative tests demonstrating that the strengthened architecture guard detects unauthorized direct Prisma writes and raw SQL mutations, while continuing to permit legitimate read-only queries and authorized database helpers.
> 2. For the first-visit helper, demonstrate that:
>    * An existing first-visit timestamp cannot be overwritten.
>    * Concurrent visits cannot produce conflicting results.
>    * No unrelated fields can be modified.
>    * A failure to record the visit does not prevent the public event page from rendering.
> Explain whether organizer previews, automated crawlers and social media link previews currently trigger the first-visit timestamp, and what product behavior depends on that timestamp. Report only; do not change that behavior without approval.
> 3. Provide the final pushed commit SHA so I can independently verify its GitHub CI results.
> 4. No subsequent development phase begins until the applicable architecture guard, integration tests, unit tests and required CI checks pass.
>
> All §12.168 restrictions remain unchanged. No additional feature development is authorized.

**Effect.**
- Requirements 1 to 3 are added to the acceptance of the architecture guard work.
- Requirement 4 is a standing gate from now on: no subsequent development phase (repeating events R1 to R6, QR tickets V1 and V2, or any other) begins until the applicable architecture guard, integration tests, unit tests and required CI checks pass. She verifies CI herself on GitHub from the commit SHA Claude Code provides.
- No additional feature development is authorized.

---

## 12.170 Architecture guard: decisions 1 and 2 done; decision 3 held for her yes; evidence verified (Dec 11, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. Approval of decision 3 is hers and is not recorded here.

**Reported by Claude Code.** Commit for her CI check: `f0798bef0b48e20a45a080a016b1f4633db4f686` on `feat/daali-events-slice-d1`.
- Guard: before, failed with 7 flagged writes in 4 files; after `f0798be`, passes over 273 files with no change to its allowed list; the guard's integration test passes for the first time since Dec 8.
- Decision 1: `writeEventValues`, `syncTicketSetting` and `writeEventTicketTypes` moved unchanged into the command layer, called only by commands. The Light/Dark choice is a command (`setPageLook`) called by the existing route, and the editor now sends an idempotency key with that save. Flyer colours are worked out by the upload route and saved by the upload's own command after the owner check; the route writes nothing. Nothing changed on screen; `runCommand` untouched; every command checks the actor. The page-look and colour tables have no columns for storing who acted; adding them would be a database change and was not done.
- Decision 2: the guard now scans the guest RSVP routes, the address check, the flyer image route, the flyer library and the RSVP-link reader; catches raw SQL writes while allowing read-only queries and row locks; `npm test` runs it first. While scanning the flyer library the guard mistook the AI reader's call for a database write; instead of an exception, the guard now reads the real model names from the database schema, with a fallback to the old pattern.
- Negative tests 10 of 10: legitimate code passes and 9 kinds of unauthorized write are caught; with raw-SQL detection switched off exactly the 4 raw-SQL cases fail.
- Tests on `f0798be`: guard OK; unit 1,442 pass, 0 fail, 2 skipped; Events integration 305 of 305; her records unchanged.
- Decision 3, built and tested but NOT committed: a helper of one statement that records the first visit only while the timestamp is empty; tests 4 of 4 (never overwritten; 25 visits at once produce one winner; no other column or row changes; a forced database failure does not stop the page and the next visit records it). Today a failed write would break the page; with the helper it will not. The guard change is two entries: scan `src/app/[vanity]`, and add `src/db/vanityFirstVisit.ts` to the allowed list.
- First-visit behaviour today (report only, unchanged): any visit to a published, closed or cancelled event's page address sets it, with no way to tell visitors apart, including her own visits, email links, crawlers and social-media link previews; the editor's preview, the screen right after publishing and draft pages do not. Nothing in the app reads the timestamp yet. It will matter for the address-change feature, not built: an address never visited could be deleted, while a visited one must keep redirecting, so an address shared once in a chat would count as visited.
- Other: the previous session ended mid-round and Docker had stopped; Claude Code restarted Docker Desktop and the development database came back on its own. The app runs on port 3010 with the pushed code only.

**Verified by the design session (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-guard-169-2026-12-10\`: `SHA256SUMS.txt` hashes to `3cdf242169379e3e379db01a6022978a0d162953b7bffcbe36406d0dcc229f9f`; all 17 listed files check OK; no key, token, connection-password or hosted-project patterns.
- Guard output read: before, "Event path isolation FAILED", exit 1; after decisions 1 and 2, "Event path isolation OK — 273 files", exit 0; with the held decision 3 applied, OK over 278 files, exit 0.
- Test logs read: negative guard tests 10 of 10, and 6 pass with 4 fail when raw-SQL detection is switched off; first-visit 4 of 4; integration 181 of 181 and 124 of 124 (305); unit 1,442 pass, 0 fail, 2 skipped.
- The held guard diff, read in full: exactly two additions to `scripts/check-event-isolation.sh`, `"src/app/[vanity]"` in the scanned paths and `"src/db/vanityFirstVisit.ts"` in the write allowed list, with comments. No removal and no other change. Its comment already says "(approved by Daaliyah)", which is true only once she approves.
- The held helper, read in full: one `UPDATE` on `daali_vanity_paths` that sets only `firstResolvedAt`, only where the address matches and `firstResolvedAt` is empty; a wrapper catches a failure and logs it so the page still renders. The page's previous direct write is replaced by the wrapper.

**Design-session review.** The work meets §12.168 and §12.169 requirements 1 and 2 on the evidence. Recommended: approve decision 3. Two points for her: (a) the gate in §12.169 requirement 4 also needs the GitHub CI checks, which only she can see; it is simplest to check CI once, on the commit that includes decision 3. (b) The page-look and flyer-colour rows carry no record of who acted in their own tables; Claude Code is to state plainly whether the command execution record carries the actor stamp for those two commands, since §12.168 required it.

---

## 12.171 Decision 3 committed; all local checks pass; CI confirmation pending with her; actor-stamp gap reported (Dec 11, 2026)

**Authorization.** Daaliyah sent Claude Code the yes for decision 3 in the note following §12.170.

**Reported by Claude Code.** Final pushed commit `d9be00a1fbe13a9068c09101ae6ae7e70fe2301f` on `feat/daali-events-slice-d1`; origin matches. Addendum synced through §12.170 after verifying its checksum (commit `4ea0adc`). It is waiting for her CI confirmation and has started nothing new.
- Decision 3: the held patch applied unchanged (helper, the page's switch to it, its tests, the guard change); the committed guard change is identical to the held `guard.diff`, with no other guard change; first-visit behaviour unchanged.
- Results: guard passes over 278 files; guard integration test (T7) passes; negative guard tests 10 of 10; first-visit tests 4 of 4; Events integration 309 of 309; unit 1,442 pass, 0 fail, 2 skipped, typecheck clean. Integration ran on the approved test database, one run at a time.
- Who acted, for the page-look save and the flyer colours: not recorded anywhere for either. The command execution record has no columns for who acted and `runCommand` does not save it; the actor is used only for the owner check. The page-look and flyer-colour tables have no such columns. The page-look save creates an execution record holding only the command name, idempotency key, input hash and result. The flyer upload sends no idempotency key and so creates no execution record. Recording the actor would take: a database change (actor columns on the execution record table, or on the page-look and flyer-colour tables); a change to `runCommand` so it saves the actor, which she has ruled out without approval; and an idempotency key on the flyer upload. A visitor who is not signed in would show only as a human with no user id. Nothing was changed.
- Evidence: `C:\Users\dtate\daali-backups\m1a-guard-170-2026-12-11\`, 11 files plus `SHA256SUMS.txt`.

**Design-session verification (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- The evidence folder was NOT opened: the folder-access prompt went unanswered. Its checksums and test output are unverified.
- Checked in the project folder on her computer instead: `src/db/vanityFirstVisit.ts` is byte-identical to the held copy verified in §12.170; `scripts/check-event-isolation.sh` scans `src/app/[vanity]`; its write allowed list holds the eleven earlier entries plus `src/db/vanityFirstVisit.ts` and nothing else new.

**Finding by the design session on the actor stamp.** The project's Phase 0A-0D plan does not put the actor on the command execution record. It says: "No separate audit table in slice 1. Every log row that already exists carries the stamp" (`actorKind`, `actorUserId`, `actorEventPersonId`, `planExecutionId`), written "to the log row the command already writes", and its `CommandExecution` table is specified without actor columns. So the execution record lacking the actor is as designed. The gap is narrower and different: rows written by the newer commands, in tables added Dec 8 to 10, carry no actor stamp. This was established for page look and flyer colours only; whether the other tables added in M1a (ticket types, tickets setting, sections, VIP packages, and the T1 changes) carry the stamp has not been reported.

**The gate (§12.169 requirement 4).** Guard, integration and unit checks pass on Claude Code's report. The required CI checks on `d9be00a` are for her to verify on GitHub; until she confirms, no subsequent development phase begins.

---

## 12.172 Clarification for the actor-stamp investigation (Dec 11, 2026)

**Daaliyah, verbatim (Dec 11):**
> Additional clarification for the §12.171 investigation:
> The original Phase 0 architecture requires actor stamps on applicable log records. It does not necessarily require actor columns on every persistence table.
> When conducting the investigation, distinguish between:
>
> * Organizer-initiated changes.
> * Guest-initiated changes.
> * Future AI-initiated changes.
> * Automatically derived data.
> * Background system operations.
> * Existing audit and log records.
>
> Classify each finding as one of the following:
>
> 1. Actual violation of an approved architectural requirement.
> 2. Missing functionality needed for future AI capabilities.
> 3. Optional audit enhancement.
> 4. No change required.
>
> Evaluate authorization, idempotency and actor attribution separately.
> Do not recommend database changes simply because a table lacks actor columns. Determine whether existing log records can provide the necessary accountability.
> If a broader audit architecture is recommended, explain how it would avoid duplicating information across multiple tables and how it would support future Daali capabilities.
> This remains report only. No code changes, migrations or changes to runCommand are authorized.

**Effect.** This governs the investigation requested after §12.171 and replaces the design session's wording of it where they differ.

**Correction to §12.171.** The design session's finding there read the Phase 0 plan too broadly, as though the stamp belonged on the row each command writes. The plan says the stamp is carried by "every log row that already exists"; it requires actor stamps on applicable log records and does not necessarily require actor columns on every table. Whether any table added in M1a is in violation is therefore not established; it is the question the investigation is to answer, by her four classifications.

---

## 12.173 Actor-stamp and accountability investigation report received (Dec 11, 2026)

**Status:** report received from Claude Code. Daaliyah pasted it with no ruling of her own. Nothing was changed. The ruling it asks for is hers and is not recorded here.

**Reported by Claude Code.** Code under CI check is still `d9be00a`; the addendum was synced as `7f52ffe` (addendum only). Guard passes (278 files) and its integration test (T7) passes. The Phase 0 plan itself is not in the repo, so it was quoted as copied into §12.171; the same rule is in the code's authorization file: "Written onto every log row a command already writes. No separate audit table."

**Findings, by her classifications (§12.172).**
- *1. Actual violation (one, on the wording; needs her ruling).* Flyer handoff section 5 rule 9: "AI writes only through the draft-saving command interface, with the actor recorded as the agent". First half met: the flyer reading writes only through commands. Second half not met: those commands run as the organizer and nothing records AGENT as the actor. What exists: each field the reading filled is marked "from the flyer" and becomes the organizer's once edited, so "which values did Daali fill?" can be answered today.
- *2. Missing for future AI (two).* (a) No log row for event and draft edits (details, sections, VIP packages, ticket types, the tickets setting, the guest switch, page look, flyer replacement); approved changes made by Daali through the event edit command would look exactly like the organizer's. (b) The "Never" rules are not enforced in code: the spec says publish, close and RSVPs are never done by AI, but the code accepts an AI acting on the organizer's behalf. Nothing calls them that way today.
- *3. Optional enhancements (two).* The flyer upload sends no idempotency key, so a retry after a lost response would store a second flyer and count a second reading. Event-changed and event-cancelled email rows do not name the change that caused them.
- *4. No change required.* Guest actions (RSVP create, change, cancel, organizer removal) carry the full stamp as Phase 0 requires. Organizer changes: today only the owner can make them, so the owner is the actor; no log row is required. Derived and background data: flyer colours (from the image's pixels, not AI), the first-visit timestamp, quotas, access tokens, the email worker.
- No execution record because no key is sent: saving a draft or an event (including the tickets setting and the guest switch); sections, VIP packages and ticket types; flyer replacement; flyer upload; deleting a draft; claiming a draft at sign-in. The plan expects a key on Review and public forms, starting a draft before sign-in, publishing and the page-address commands, and all of those send one. Each of the others sets or replaces values, so a repeat changes nothing, except the upload.

**Claude Code's recommendation.** No database change now. Before the first AI write path is approved, add one event activity log for event and draft commands only: the event or draft, the command name, the names of the fields changed (not values), the stamp, the time, and the execution record's id when there is one. It would not repeat the RSVP and sign-up logs; the execution record stays for replay and the email rows stay the send log. It would enable "changed by Daali" labels, showing or undoing what one approved plan did, the Activity view the spec names, and answering who changed a field. One new table, needing her approval when the time comes. To stop recurrence: a three-part check on every new or changed write path each round (who may do it; whether a key is sent and expected; which record says who acted), and three proposed automatic checks, none built: every log table carries the stamp and every command writing a log row fills it; every Events save sends a key or is on a written list with its reason; every "Never for AI" command refuses an AI actor.

**Design-session verification.**
- The evidence folder `C:\Users\dtate\daali-backups\m1a-actor-report-172-2026-12-11\` was NOT opened: the Claude desktop app was not available on her computer to show the access prompt. Its checksums, report and extracts are unverified. The design session cannot open the repo.
- Checked against project documents: the flyer build handoff, section 5, reads "9. **AI writes only through the draft-saving command interface**, with the actor recorded as the agent, as the engine already does for agent actions." and "8. **AI never publishes.** Reading ends at a draft." Claude Code's quotation of rule 9 is accurate.

**Design-session review.** The report follows her classifications and recommends no database change now. On the ruling asked: the field markings record which values came from the flyer; they do not record an actor, which is what rule 9's words require. Finding 2(b) touches an approved rule as well (rule 8), although nothing breaks it today; refusing an AI actor in the "Never" commands needs no database change.

---

## 12.174 Actor attribution investigation accepted; five rulings (Dec 14, 2026)

**Daaliyah, verbatim (Dec 14):**
> I accept the actor attribution investigation and its classifications, with the following rulings.
>
> 1. FLYER HANDOFF RULE 9
>
> The "from the flyer" field markings do not fully satisfy the actor attribution requirement.
>
> Keep this as a documented open violation to resolve before production.
>
> Distinguish between the organizer initiating the flyer upload, Daali extracting and proposing information, and the organizer confirming the details.
>
> Do not simply label the entire human-initiated upload command as AGENT.
>
> No extraction changes or database migrations are authorized now.
>
> 2. NEVER FOR AI RULES
>
> I agree that these restrictions should be enforced at the command authorization boundary now, after GitHub CI confirmation.
>
> Review the complete approved list of Never for AI actions.
>
> Add explicit authorization enforcement and negative tests proving that an AGENT actor cannot perform prohibited actions, even when acting on behalf of an authorized organizer.
>
> Preserve existing human authorization and functionality.
>
> No database change or modification to runCommand is authorized.
>
> 3. EVENT ACTIVITY LOG
>
> Accept the proposed shared event activity log as a future architectural direction.
>
> Defer implementation until before AI-driven event management is introduced.
>
> Do not duplicate existing RSVP and sign-up logs or change the purpose of CommandExecution.
>
> Document that recording field names alone does not support undo functionality. Undo requires a separate design decision.
>
> 4. FLYER UPLOAD IDEMPOTENCY
>
> Record this as a production-readiness requirement. A retried upload must not unnecessarily duplicate stored flyers, consume extraction quotas or incur additional AI processing charges.
>
> Return a proposed correction separately. No implementation is authorized yet.
>
> 5. DEVELOPMENT SAFEGUARDS
>
> Adopt the three-part review for new write paths: authorization, idempotency and actor attribution.
>
> Keep the architecture guard and its integration test mandatory.
>
> Do not prepare a migration or start additional feature development.
>
> GitHub CI confirmation remains the prerequisite for any further implementation. All existing restrictions remain unchanged.

**Effect.**
- The investigation of §12.173 and its classifications are accepted.
- OPEN VIOLATION, documented, to resolve before production: flyer handoff section 5 rule 9 (actor attribution for the flyer reading). The resolution must distinguish three things: the organizer initiating the upload; Daali extracting and proposing information; the organizer confirming the details. The whole human-initiated upload command is not to be labelled AGENT. No extraction change or migration is authorized now.
- AUTHORIZED, but only after she confirms GitHub CI: enforcement of the "Never for AI" rules at the command authorization boundary, covering the complete approved list, with negative tests proving an AGENT actor cannot perform prohibited actions even on behalf of an authorized organizer; human authorization and functionality preserved; no database change; `runCommand` not modified.
- FUTURE DIRECTION, deferred until before AI-driven event management: the shared event activity log. It must not duplicate the RSVP and sign-up logs or change the purpose of CommandExecution. Recorded as she directs: recording field names alone does not support undo; undo requires a separate design decision. (This qualifies Claude Code's statement in §12.173 that the log would enable undoing what an approved plan did.)
- PRODUCTION READINESS, added: flyer upload idempotency. A retried upload must not unnecessarily duplicate stored flyers, consume extraction quotas or incur additional AI processing charges. A proposed correction is to be returned separately; no implementation is authorized.
- STANDING SAFEGUARDS: the three-part review for every new write path (authorization, idempotency, actor attribution); the architecture guard and its integration test stay mandatory. No migration is to be prepared and no additional feature development started.
- GitHub CI confirmation, by her, remains the prerequisite for any further implementation.

**Production readiness checklist, updated (reference only; earlier items in §12.167):** flyer handoff rule 9 actor attribution (open violation); flyer upload idempotency; automatic email queue processing; section and VIP quantity buttons; legal review of guest-facing wording; real delivery of cancellation and change notices; the architecture guard passing unweakened.

---

## 12.175 "Never for AI" list, enforcement plan and flyer-upload idempotency proposal received (Dec 14, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. No code was changed. Implementation of item 2 of §12.174 still waits for her GitHub CI confirmation on `d9be00a`.

**Reported by Claude Code.** Addendum synced through §12.174 after verifying its checksum (commit `3d43c35`, addendum only). Guard passes over 278 files; guard integration test 7 of 7 including T7.

**A. The approved "Never for AI" list.** Sources: the Product Flow Spec (`docs/daali-product-flow-spec.md`, Oct 10), the flyer handoff section 5, the page-address addendum section 5. No code builds an AGENT actor today, so nothing reaches these commands as an AI. Ten prohibited actions backed by eight commands, none of which refuses an AGENT actor today:
1. Publish — `publishEvent` — an agent acting for the owner passes.
2. Claim a page address — inside `publishEvent` — covered once 1 is enforced.
3. Close — `closeEvent`.
4. Cancel an event — `cancelEvent` — on an already-cancelled event it answers "success" before checking who is acting.
5. RSVP for someone — `registerForEvent` — no actor check at all.
6. Change a guest's RSVP — `changeRegistrationPartySize` — Claude Code's reading of "RSVP or sign up on someone's behalf: Never".
7. Cancel an RSVP through the guest's link — `cancelRegistration`.
8. Remove a guest — `cancelRegistration`.
9. Sign up for a slot — `claimSlot`.
10. Cancel a sign-up — `cancelClaim`.
Prohibited but with no command yet: changing or releasing a page address; saving payment details; confirming a contribution; running a drawing or picking a winner. Needing no command: estimating raised amounts (a limit on what the AI may say); sending messages (no messaging command; T1 emails are sent by the system). Not on the list, so allowed with approval: creating an event, editing an event, sign-up slots. Deleting a draft is not mentioned anywhere and was left off.

**B. Plan for item 2 (to be built only after her CI confirmation).** One function, `refuseAgent`, in `src/lib/commands/authorize.ts`, beside a named list of the eight commands with each rule quoted, answering with the existing "forbidden" error (routes keep returning 403). It runs first in each of the eight commands, before any read, lock, the "already cancelled" shortcut or `runCommand`; a refused call writes nothing, not even an execution record. Unchanged: `runCommand`, the database, the routes. Negative tests on the test database: for each command an agent acting for the real owner, with a plan id and an idempotency key, is refused; a before-and-after snapshot of everything the command could touch must match; an agent carrying a real guest's identity is refused, and so is an agent with no organizer behind it; the identical call by a human succeeds; edge cases (an agent cancelling an already-cancelled event; an agent publishing with a chosen address, with no address claimed); static checks (the list is exactly the eight commands, each calls the check first, nothing else calls it); event editing and adding a slot still accept an agent. No existing test edited; guard, guard integration test, unit suite, full Events integration set and typecheck before and after; routes untouched; an app check on a throwaway test event.

**C. Flyer upload idempotency (proposal only).** The upload screen sends one idempotency key per chosen file and reuses it on a retry; the server fingerprints the image, so the same key with a different file is refused. The flyer id is derived from the key, so a retry overwrites the same stored image; a finished upload is answered from its execution record with no storage, quota or AI call; a half-finished upload replays its quota reservation; the AI's reading is saved next to the image in the flyer store, so a retry reuses it; a simultaneous second request gets "still being read". Remaining case: a first request that died mid-reading, where a retry after the reader's time limit reads once more (at most one extra charge). Needs: the key on the upload screen; route changes; two small command changes; one small saved-reading file per flyer; tests. No database change in this version. The saved reading is text read from the flyer and should follow the image's retention and deletion rules.

**Other.** Claude Code withdrew its earlier "undo" claim, following §12.174. It asks: should deleting a draft be added to the "Never for AI" list when item 2 is built?

**Verified by the design session (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-never-for-ai-174-2026-12-14\`: `SHA256SUMS.txt` hashes to `3f47d840d54848c4bbfa7a7c38dc71231b702efde0f6ef6b67d09d704889bb15`; all 12 listed files check OK; no key, token, connection-password or hosted-project patterns.
- Guard output read: "Event path isolation OK — 278 files", exit 0; guard integration test exit 0.
- The source extract of the Product Flow Spec in the folder shows the quoted rows: `publishEvent` "Never; organizer only"; `closeEvent` "Never"; `registerForEvent` "Never"; `claimSlot` "Never"; "Publish, close or cancel anything | Never | Organizer action only"; "RSVP or sign up on someone's behalf | Never | Not allowed".

**Design-session review.** The list is traced to its sources and the plan enforces at the authorization boundary without touching `runCommand` or the database, as §12.174 requires. Points for her: (a) item 6 rests on Claude Code's reading, not on a rule naming that command; (b) `cancelEvent` answering "success" on an already-cancelled event before checking who is acting is an ordering weakness for any caller, not only an agent; the plan's placement of the check first addresses the agent case; (c) whether deleting a draft joins the list is her decision, since it changes the approved list; (d) proposal C stores the text read from a flyer in a new saved file, which brings it under her retention rules.

---

## 12.176 "Never for AI": final decisions; authorization work approved subject to her CI confirmation (Dec 14, 2026)

**Daaliyah, verbatim (Dec 14):**
> The Never for AI investigation and proposed authorization approach are accepted, with the following final decisions:
> 1. AI restrictions
>
> * Add deleting an event draft to the Never for AI list.
> * Explicitly prohibit AI from changing, cancelling or removing a guest's RSVP.
> * Enforce all previously identified Never for AI restrictions.
> * Future commands must have an explicit AI permission classification. Unclassified commands must deny AI execution by default.
>
> 2. Authorization enforcement
> Approve the proposed command-boundary authorization checks, subject to my GitHub CI confirmation.
>
> * Refuse prohibited AI actions before database reads, writes, locks, idempotency replay or execution-record creation.
> * Correct the cancellation authorization ordering. Verify ownership before returning success for an already-cancelled event.
> * Include negative tests for unauthorized human actors and AI actors.
> * Preserve existing authorized human functionality.
> * Do not modify runCommand.
>
> 3. Flyer upload idempotency
> Accept the proposal as a future production-readiness requirement, not implementation authorization.
> Before implementation, clarify:
>
> * How the maximum of one additional AI charge is guaranteed across repeated failures and timeouts.
> * How concurrent requests are prevented from triggering duplicate extraction.
> * How saved extraction results inherit the original flyer's access, retention and deletion protections.
> * How abandoned or partially completed uploads are recovered or cleaned up.
>
> Do not change the flyer extraction instructions.
> 4. Actor attribution
> The flyer handoff actor attribution violation remains documented for resolution before production.
> The event activity log remains deferred until before AI-driven event management.
> No database changes are authorized.
> 5. Implementation boundaries
> After I confirm GitHub CI, implement only the approved authorization corrections and associated tests.
> Return:
>
> * Architecture guard results.
> * Guard integration test results.
> * Negative authorization test results.
> * Full unit and Events integration test results.
> * Typecheck results.
> * Final pushed commit SHA.
> * Evidence folder and checksums.
>
> Do not begin repeating events or QR-code admission until I approve the completed authorization work.
> All existing restrictions remain unchanged.

**Effect.**
- The approved "Never for AI" list now also includes deleting an event draft, and explicitly includes changing, cancelling or removing a guest's RSVP (settling item 6 of §12.175, which had rested on Claude Code's reading).
- New standing architectural rule: every future command must carry an explicit AI permission classification, and an unclassified command denies AI execution by default.
- The command-boundary authorization checks of §12.175 B are approved, SUBJECT TO her GitHub CI confirmation, with: refusal before database reads, writes, locks, idempotency replay or execution-record creation; the cancellation ordering corrected so ownership is verified before "success" is returned for an already-cancelled event; negative tests for unauthorized human actors as well as AI actors; authorized human functionality preserved; `runCommand` not modified.
- Flyer upload idempotency (§12.175 C): accepted as a future production-readiness requirement, not authorized for implementation; four clarifications required before implementation; extraction instructions unchanged.
- Unchanged: the flyer handoff rule 9 violation stays documented for resolution before production; the event activity log stays deferred until before AI-driven event management; no database changes are authorized.
- After the authorization work, repeating events and QR-code admission still wait for her approval of the completed work.

**Design-session note.** The default-deny rule goes further than Claude Code's plan in §12.175 B, which named eight commands to refuse and left event editing and adding a slot accepting an agent. Under her rule the commands an AI may run must be classified as allowed explicitly; anything unclassified is refused.

---

## 12.177 Command classification: 14 of 22 classified from approved documents, 8 put to her; upload clarifications; correction on cancellation ordering (Dec 14, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. Nothing is implemented; the code is still `d9be00a`; Claude Code is waiting for her CI confirmation. The classification of the eight uncovered commands is hers and is not recorded here.

**Reported by Claude Code.** Addendum synced through §12.176 after verifying its checksum (commit `d445dc2`, addendum only). Guard passes, 278 files; guard integration test 7 of 7 including T7.

**Correction by Claude Code to its last report.** It had said cancelling an already-cancelled event "answers success before checking who is acting". That overstated it. The code checks sign-in, then ownership, and only then returns the "already cancelled" success; idempotency replay also comes after ownership. A human who is not the owner is already refused. What is missing is only the AI check, which the new check adds first. It will still add a test where a non-owner, a signed-out caller and an AI each try to cancel an already-cancelled event and are refused with nothing written, and a comment so the order is not changed later.

**Classification of the 22 Daali Events commands (no classification means deny AI).**
- Allowed with approval (5): `createEvent` ("Approved plan → Review → Create event"); `updateEvent` ("Approved change proposal"); `addSlot`, `removeSlot`, `setSheetOpen` ("Add, edit, remove, open/close slot ... Approved proposal (after the draft exists)").
- Never (9): `publishEvent`, `closeEvent`, `cancelEvent` ("Publish, close or cancel anything: Never"); `deleteDraft` (her decision 1, §12.176); `registerForEvent`, `changeRegistrationPartySize`, `cancelRegistration` (the spec's "Never" rows plus her decision 1); `claimSlot`, `cancelClaim` (the spec's "Never" rows).
- Not covered by the approved documents (8), all M1a editor commands that the Product Flow Spec predates: `createDraft` (the spec's AI prefill happens on Review; M1a creates the draft first); `updateDraft` (flyer handoff rule 9 names "the draft-saving command interface", but that rule is the open violation); `claimDraft` (tied to a human signing in); `setPageLook`; `replaceEventSections` (sections, VIP packages, ticket types; possibly covered by "change request on an existing item"); `beginFlyerRead`, `attachFlyer` (the upload, which she ruled human-initiated); `confirmFlyerReplacement` (a human step). Claude Code recommends NEVER for all eight for now, since no AI path exists and any can be reclassified later with a quoted source. It names `replaceEventSections` and `updateDraft` as having the strongest case for "allowed with approval" later.
- How the check will work: every command gets a classification with its source quoted, in one table in `authorize.ts`; each command checks it first, before any read, lock, idempotency replay or execution record; a missing classification, or NEVER, refuses an AI actor; a static test fails if any command has no classification or does not check it first. Human actors, `runCommand`, the database and the routes do not change.

**The four clarifications on flyer upload idempotency (report only; §12.176 decision 3).**
1. At most one extra AI charge: Claude Code states its earlier proposal did not actually cap repeated retries, and this design does. Before any AI call a request must create an "attempt 1" or "attempt 2" marker beside the image; creation is atomic and fails if the marker exists, so only the request that creates it may call the AI; only two markers can exist, so at most two AI calls per upload however many retries, failures or timeouts; after that the screen says to upload the file again, counted normally against the daily limits. The local store supports atomic creation; a store that did not would need a database row, a migration, and it would come back to her first.
2. Concurrent requests: the same marker; the second request gets "still being read" and never calls the AI. The reservation is already single-use per key.
3. Access, retention and deletion: the saved reading sits in the same private store and folder as the image; no route serves it; one shared removal step deletes the image, its reading and its markers together wherever an image is removed today, so the reading never outlives the image. Replaced images remain the deferred orphan clean-up (H-018), and whatever rule she sets there applies to the reading too.
4. Abandoned or half-finished uploads: a retry reuses what exists; if never retried, the reserved cost stays counted for that UTC day and the image and marker stay until the draft is deleted or the orphan clean-up runs. Not covered: a sweep for never-attached uploads, which is H-018, deferred and not authorized.
No database change is needed for any of this; extraction instructions unchanged.

**Verified by the design session (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-ai-classification-176-2026-12-14\`: `SHA256SUMS.txt` hashes to `b425f2b7e1da4d01325af720a6d6c8ea20d08a75376287c3f6273eb3102f07be`; all 10 listed files check OK; no key, token, connection-password or hosted-project patterns.
- The extract of command names lists exactly 22, matching 5 + 9 + 8. `convertDraft`, a file in the commands folder, is explained in the report as running only inside `claimDraft` and `updateDraft`, not a command of its own.
- The `cancelEvent` extract shows the order as corrected: organizer check, then the ownership check, then the "already cancelled" success.
- The Product Flow Spec extract shows the three "approved" rows quoted for the five allowed commands.

**Correction by the design session.** §12.175 point (b), and what the design session told her then, repeated Claude Code's overstated claim that `cancelEvent` returns success before checking who is acting. On the code extract it does not; ownership is checked first. Her instruction in §12.176 to verify ownership before returning success for an already-cancelled event is therefore already met for human callers; the tests she required will show it.

**Design-session review.** Classifying the eight as NEVER for now is consistent with her default-deny rule (§12.176) and does not affect flyer reading, because the upload commands run as the organizer. Recommended to her: approve NEVER for all eight; a later change to "allowed with approval" for any of them needs a quoted source and her decision.

---

## 12.178 GitHub CI on d9be00a: 4 of 4 checks shown passing (Dec 14, 2026)

**Daaliyah (Dec 14) sent a picture of the GitHub page for commit `d9be00a` with no words of her own.** Saved as C:\Users\dtate\Downloads\daali-ci-d9be00a-4of4-2026-12-14.png (SHA256 bb0209df1a425e07b87af543af89222ba73ef7eaf6c3227f92d714bb466fd354).

**What the picture shows.** "Commit d9be00a"; committed by lmstech23 and claude, 3 days ago; a green tick with "4 / 4" beside it; the commit title "fix(daali-events): first-visit write goes through a named one-statement helper"; branch `feat/daali-events-slice-d1`; 4 files changed (`scripts/check-event-isolation.sh`, `src/app/[vanity]/page.tsx`, `src/db/vanity-first-visit.integration...`, `src/db/vanityFirstVisit.ts`); and the guard diff adding `"src/app/[vanity]"` to the scanned paths, as verified by the design session in §12.170.

**Effect.** The design session reads the picture as her verification that the checks on `d9be00a` pass: 4 of 4. This is the design session's reading of a picture, not her words; her confirmation to Claude Code is given by her sending the go-ahead. The design session cannot see GitHub and has not seen the names of the four checks, so it cannot say from the picture which are the required ones.

**The gate (§12.169 requirement 4)** for the authorization work of §12.176 and §12.177: architecture guard, guard integration test, integration and unit tests pass on Claude Code's reports (§12.171, §12.177), and CI on `d9be00a` shows 4 of 4.

---

## 12.179 CI gate satisfied; AI authorization implementation authorized (Dec 14, 2026)

**Daaliyah, verbatim (Dec 14):**
> GitHub CI on commit d9be00a1fbe13a9068c09101ae6ae7e70fe2301f is confirmed. All four checks passed. Screenshot evidence is attached.
> The CI gate is satisfied.
> Proceed with the approved AI authorization implementation only, exactly as specified in §12.177.
> Return:
>
> * Architecture guard results.
> * Guard integration test results.
> * Negative authorization test results.
> * Full unit and Events integration test results.
> * Typecheck results.
> * Final pushed commit SHA.
> * Evidence folder and checksums.
>
> Do not begin repeating events or QR-code admission until I approve the completed authorization work.
> All existing restrictions remain unchanged.

**Effect.**
- Her confirmation, in her own words, that CI on `d9be00a` passed 4 of 4 and that the CI gate (§12.169 requirement 4) is satisfied. This replaces the design session's reading of the picture in §12.178; the screenshot she refers to is the one saved there.
- AUTHORIZED: the AI authorization implementation only, exactly as specified in §12.177 with the decisions of §12.176: the classification table (5 allowed with approval, 9 never, 8 denied by default), default deny for unclassified commands with the static test, the check first in every command, the cancellation tests, negative tests for unauthorized human and AI actors, authorized human functionality preserved, `runCommand` unmodified, no database change.
- By sending these words she also approves classifying the eight uncovered commands as NEVER for AI, which §12.177 had left to her.
- Repeating events and QR-code admission wait for her approval of the completed authorization work.

---

## 12.180 AI authorization work built; evidence verified; two unrelated integration tests failing (Dec 14, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. Her approval of the completed authorization work, and of the two fixes Claude Code asks for, is hers and is not recorded here.

**Reported by Claude Code.** Final pushed commit `a2c1bb33444a7cc4d585a373f26be952616920b4` on `feat/daali-events-slice-d1`; origin matches. Addendum synced through §12.179 after verifying its checksum (commit `661409d`).
- Built as §12.177 specifies: a classification table in `src/lib/commands/authorize.ts` with every Events command and its quoted source (5 allowed with approval, 9 never, the 8 uncovered commands never with her §12.177 source); default deny (an AI actor is refused unless its command is listed as allowed; a command with no entry refuses it too); the check first in all 22 commands, before any read, lock, idempotency replay or execution record; a comment in `cancelEvent` protecting the order. Unchanged: `runCommand`, the database, the routes, the extraction instructions, her drafts and published event.
- Results: architecture guard passes, 279 files; guard integration test 7 of 7; static authorization test 9 of 9; integration authorization test 14 of 14; unit suite 1,451 pass, 0 fail, 2 skipped; typecheck clean; Events integration 321 of 323.
- The 14 integration tests: an AI is refused for every "never" command even when acting for the event's own organizer with a plan id and an idempotency key, with every Events table unchanged afterwards including execution records; an AI using a guest's own identity is refused; unauthorized humans (a non-owner, a signed-out caller, another guest) are refused with nothing written; on an already-cancelled event a non-owner, a signed-out caller and an AI are each refused with nothing written; the same call by the right person succeeds; the five allowed commands accept an AI acting for the owner and refuse one acting for someone else.
- Mutation check: with the check temporarily removed from `cancelEvent`, both test files failed and an AI acting for the owner cancelled the event; with one table entry temporarily deleted, the static test failed. Both files restored byte-identical.
- The two failing tests, each reported as failing the same way without this change: (1) the flyer date test ("FRIDAY, DEC 11TH", no year) expects "the coming December 11", which passed on Dec 11, so the test depends on today's date; (2) the T1 email retry test ("waits before the retry"): the Docker test database's clock is 39 seconds behind the computer's, so a 1-minute retry wait looks like about 21 seconds to a test expecting more than 30. Neither test nor the Docker setup was changed.
- Not done: the manual check of publish, cancel, RSVP and remove in the running app that it had planned; it relies on the T1 and publish tests through the real routes.
- It asks approval for: a test-only fix so the flyer date test uses a set date for "today"; and restarting Docker Desktop to resync the test database's clock, which briefly restarts her development database, then rerunning the T1 email test.

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-ai-auth-179-2026-12-14\`: `SHA256SUMS.txt` hashes to `d4f9eea6ed2f7f86cc60dd19d4cdfa50b3e3f737791cf71b9e79305f3e7043c9`; all 16 listed files check OK; no key, token, connection-password or hosted-project patterns.
- The commit's diff, read by file list: 20 command files, `src/lib/commands/authorize.ts`, and two new test files. It touches no `runCommand` file, no `prisma/` file and no `src/app/` route.
- The table in the diff: five entries `ALLOWED_WITH_APPROVAL`, nine `NEVER`, and the eight uncovered commands `NEVER` with a "not covered" source. The refusal returns "allowed" only when the command's entry is `ALLOWED_WITH_APPROVAL`, so a missing entry is refused.
- Test output read: guard "OK — 279 files"; static test 9 of 9; unit 1,451 pass, 0 fail, 2 skipped; integration 180 of 181 and 141 of 142. The two failures are the tests named: "§12.130 DRAWBAR: 'FRIDAY, DEC 11TH' ... no year" and "B4/B5: a failed send never undoes the RSVP; it waits and retries ...". Both also fail in the "without this change" runs saved in the folder.

**Design-session review.** The authorization work meets §12.176 and §12.177 on the evidence. The two failures are not caused by it. Under §12.169 requirement 4 the gate needs the integration tests passing, so they must be resolved before the next phase. Points for her: (a) the flyer date test fix is test-only; (b) the retry failure shows the retry wait is measured across two clocks, the database's and the application's; in production those can differ too, so it is worth knowing which clock the wait uses before treating it as only a test problem; (c) restarting Docker restarts her development database for a moment; its data is kept.

---

## 12.181 Round stopped: development database did not come back after the Docker restart (Dec 14, 2026)

**Authorization.** Daaliyah sent Claude Code the note following §12.180: the test-only date fix; a Docker Desktop restart with her records fingerprinted before and after and the instruction "If the dev database does not come back by itself, stop and tell me; do not repair it"; a report on the retry clock; the manual app check.

**Reported by Claude Code.** It stopped partway. After the Docker Desktop restart, the `daali-dev-db` container did not come back by itself. It has not been started or repaired; nothing was recreated, reset or migrated. The container shows "Exited (0)", stopped at 15:44 UTC by the restart; its restart setting is "unless-stopped". The before fingerprint was taken just before the restart. Docker is running; the test database is stopped; the app on port 3010 is running but any page needing the database fails until `daali-dev-db` runs again.
- Item 1 done, test-only, in the working tree, not committed: by running the full unit suite and full Events integration set with the program's clock moved forward one and four years, exactly three tests were found to depend on the real date, and each now uses a set "today": the flyer date test in `flyer-time-pipeline` (clock set to Dec 1, 2026; checks for exactly 2026-12-11); My Events grouping in `my-events-143` (would have failed from Mar 13, 2027); informational event RSVP in `informational-a` (would have failed from Apr 17, 2027). The unit suite has no date-dependent tests. Product code and extraction instructions unchanged.
- Item 3, report only: the database clock does all the queue timing (when an email is queued, due and picked up; the retry waits; the lock that stops two workers sending the same email). The application clock is used in one place in the queue code, deciding whether an email still offers the guest a change link before the event starts, and the rule that allows or refuses the change uses the same clock. So the queue does not mix clocks and a clock difference cannot cause a duplicate or lost email; the failing test is the only place that compares the two. In production, a difference would make retries early or late by its size, and right at an event's start an email could show or hide the change link a few seconds off. Recommended for the production readiness list: keep the queue on the database clock; add a health check alerting when database and application clocks differ by more than a few seconds; change that test to compare against the database's own time (test-only, needing her approval).
- Not done because of the stop: the after fingerprint; the manual check; the full reruns; the commit and push. The addendum sync is committed locally (`2e0310e`) but not pushed; the last pushed SHA is still `a2c1bb3`.
- It asks: may it start the existing container with a plain `docker start daali-dev-db` (no recreate, reset or migration), compare the fingerprint with the one taken before the restart, and finish the round only if it matches?

**Verified by the design session (read-only; the design session cannot open the repo).** Evidence folder `C:\Users\dtate\daali-backups\m1a-date-tests-clock-180-2026-12-14\`: `SHA256SUMS.txt` hashes to `4d38c22919b19e9671f58a52909deb17069483b759012c866870a461d7a22405`; all 15 listed files check OK; no key, token, connection-password or hosted-project patterns. The test diff touches three test files only (`flyer-time-pipeline`, `informational-a`, `my-events-143` integration tests). The folder holds the container status after the restart and the before fingerprint.

**Design-session review.** Claude Code followed the stop instruction. Starting the existing container with `docker start` does not recreate it or touch its data volume; the fingerprint comparison then shows whether her records are as they were. Recommended: yes to the plain start, with a stop if the fingerprint differs; yes to the test-only change comparing against the database's own time.

---

## 12.182 Development database restarted intact; round finished; all checks pass locally (Dec 14, 2026)

**Authorization.** Daaliyah sent Claude Code the note following §12.181: yes to a plain `docker start daali-dev-db` with a fingerprint comparison; the test-only change to the email retry test; finish the round.

**Reported by Claude Code.** Final pushed commit for her CI check: `79045583af664ad81405db65e8e470e0e3aadaaa` on `feat/daali-events-slice-d1`; origin matches. Addendum synced through §12.181 after verifying its checksum (commit `f63a3f5`).
- Development database: `docker start daali-dev-db` started it; its fingerprint matched the one taken before the restart on all 8 lines, and matched again after the manual check's test data was removed. Probable reason it did not restart by itself: Docker Desktop's restart stops containers cleanly first, which "unless-stopped" treats as stopped; the setting was not changed. The restart did not fix Docker's clock, still about 40 seconds behind the computer.
- Test-only changes (commit `7904558`): the three date-dependent tests use a set "today" (flyer date test, Dec 1, 2026; My Events, Dec 14, 2026; informational-event RSVP, Dec 14, 2026); the email retry test measures the wait against the database's own time. Product code unchanged.
- Manual check, on a throwaway event on localhost:3010: done by sending the same requests the app's screens send, through the running app, signed in as a throwaway owner, over HTTP and checking the page HTML, not by clicking in a browser. Created, saved and published a draft; the public page showed the title and RSVP form; a guest RSVP'd and the owner removed them; a second guest RSVP'd; another signed-in organizer was refused when removing that guest; a signed-out cancel was refused; the owner cancelled the event, notifying 1 guest; the public page said cancelled; an RSVP after cancellation was refused; another organizer was refused when cancelling the already-cancelled event. Four emails were produced, written only to the dev server console and addressed to example.com; no email key is set. Clean-up: the sign-in stand-in reverted byte-identical; all 26 test rows deleted, including the 7 execution records.
- Results: architecture guard passes, 279 files; guard integration test 7 of 7; static authorization test 9 of 9; integration authorization test 14 of 14; unit suite 1,451 pass, 0 fail, 2 skipped; Events integration set 323 of 323; typecheck clean.

**Verified by the design session (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-date-tests-clock-180-2026-12-14\`: `SHA256SUMS.txt` now hashes to `700a3224bfbca421c033e49ace8760c962dab5c4a1e87ead1808c0b8f42cfbc7`; all 31 listed files check OK; no key, token, connection-password or hosted-project patterns.
- The three fingerprint files (before the Docker restart, after it, and after the manual check's clean-up) are byte-identical.
- Test output read: guard "OK — 279 files"; static test 9 of 9; unit 1,451 pass, 0 fail, 2 skipped; integration 181 of 181 and 142 of 142.
- The test diff touches four test files only: the three date tests and `t1-email-cancel`.

**Notes by the design session.** (a) The manual check created and then deleted 26 rows in her development database, under her authorization for a throwaway event; her own records are unchanged by fingerprint. (b) It was done over HTTP with a temporary sign-in stand-in in the code, reverted afterwards; it is not a substitute for her own look in a browser. (c) Docker's clock is still about 40 seconds behind; the tests no longer depend on it.

**The gate.** Guard, guard integration, authorization, unit, integration and typecheck pass on the evidence. CI on `7904558` is for her to verify. Her approval of the completed authorization work, required before repeating events or QR-code admission, is not recorded here.

---

## 12.183 CI verified on 7904558; authorization work formally approved; repeating events R1 to R5 authorized, R1 scope first (Dec 14, 2026)

**Daaliyah, verbatim (Dec 14):**
> GitHub CI has been verified on commit `79045583af664ad81405db65e8e470e0e3aadaaa`. All four checks passed.
> The completed authorization work and associated test-only fixes are approved.
> Before proceeding:
>
> * Confirm that the two skipped unit tests are existing, documented exclusions.
> * Record the GitHub CI verification and formal approval in the addendum.
> * Retain the Docker clock discrepancy and container restart behavior as documented, non-blocking infrastructure issues.
> * Preserve the current dev database and existing event data.
>
> Proceed with the previously agreed repeating events plan (R1–R5), following the established implementation sequence and approval gates. Provide the R1 implementation scope before making changes.
> Do not begin QR-code admission or check-in implementation yet. Do not expand the approved scope or introduce unrelated changes.

**GitHub CI verification, recorded as she directs.** Verified by Daaliyah on GitHub on Dec 14, 2026: commit `79045583af664ad81405db65e8e470e0e3aadaaa` on `feat/daali-events-slice-d1`, all four checks passed. (Earlier verification: commit `d9be00a1fbe13a9068c09101ae6ae7e70fe2301f`, 4 of 4, §12.178 and §12.179.) The design session cannot see GitHub; this records her verification.

**Formal approval, recorded as she directs.** The completed AI authorization work (commit `a2c1bb33444a7cc4d585a373f26be952616920b4`; §12.176, §12.177, §12.180) and the associated test-only fixes (commit `7904558`; §12.181, §12.182) are APPROVED by Daaliyah on Dec 14, 2026. The gate of §12.169 requirement 4 is met for the next phase: architecture guard, guard integration test, authorization tests, unit suite, Events integration set, typecheck and CI all pass.

**Documented, non-blocking infrastructure issues, retained as she directs.**
1. Docker clock discrepancy: the Docker test database's clock runs about 40 seconds behind the computer's; a Docker Desktop restart did not correct it; the tests no longer depend on it (§12.180 to §12.182).
2. Container restart behaviour: `daali-dev-db`, with restart setting "unless-stopped", does not come back by itself after a Docker Desktop restart and must be started with a plain `docker start daali-dev-db`; the setting is unchanged (§12.181, §12.182).

**Effect.**
- To confirm before proceeding: that the two skipped unit tests are existing, documented exclusions.
- The current development database and existing event data are preserved.
- AUTHORIZED: the previously agreed repeating-events plan, R1 to R5 (§12.153 to §12.155, §12.160), following the established implementation sequence and approval gates. Claude Code provides the R1 implementation scope BEFORE making changes. R6 remains for the second release.
- NOT authorized: QR-code admission or check-in implementation; any expansion of the approved scope; unrelated changes.

**Requirements already ruled that R1 to R5 must carry (reference, not new rulings).** The agreed architecture and the limit of 12 occurrences including the original date (§12.153, §12.155); recurrence options and endings (§12.153); no silent adjustment of ambiguous or nonexistent local times, with flagged occurrences confirmed or excluded by the organizer (§12.155); published links preserved and nothing deleted when a series is stopped (§12.153); CANCELLED distinct from closed (§12.155); every mutating operation a command, the architecture guard and its integration test mandatory (§12.167 to §12.169); every new command with an explicit AI permission classification, unclassified denied (§12.176); the three-part review of each new write path, authorization, idempotency and actor attribution (§12.174); migrations only on the local development database, each with her yes; no live email.

---

## 12.184 The two skipped unit tests: one documented, one not; R1 scope not started (Dec 14, 2026)

**Status:** report received from Claude Code. Daaliyah pasted it with no ruling of her own. Claude Code stopped before the R1 scope, as §12.183 instructed ("If either is not a documented exclusion, stop and tell me"); it wrote nothing for R1 and changed no code. How the undocumented skip is handled is hers and is not recorded here.

**Reported by Claude Code.** Addendum synced through §12.183 after verifying its checksum (commit `849cd58`, addendum only). Guard passes, 279 files; guard integration test 7 of 7 including T7. Unchanged: the development database and her event data, the container's restart setting, Docker's configuration.
- Both skips are deliberate markers, not missing tests: when `npm test` runs without a test database each shows as "skipped" so the run does not look complete when the database tests did not run; in both files the real tests run whenever a test database is given.
  1. "concurrency + backfill coverage (set TEST_DATABASE_URL to run)", `src/lib/confirm-square.integration.test.ts`; stands in for the fundraiser admission concurrency tests; since commit `0a55b79`, Aug 28, 2026 (A8). DOCUMENTED: CLAUDE.md, Build state section, "`npm test` alone reports 1 skipped when that database is absent — the skip is the signal that concurrency went unverified, not noise."
  2. "merch real-database coverage (set TEST_DATABASE_URL to run)", `src/domain/merch/merch.integration.test.ts`; the same marker for the merch tests; since commit `cc549e1`, Oct 16, 2026 (standalone merch). NOT DOCUMENTED: no document names it; the addendum has recorded "2 skipped" in several reports without saying what the second is; CLAUDE.md still says "1 skipped", out of date since Oct 16.
- Also reported: the Events integration set it runs does not include the merch tests, so on her machine the merch database tests have not been run in these rounds; it presumes her GitHub CI runs them but cannot see it.
- It proposes a documentation-only commit: a short line in CLAUDE.md naming both skips and correcting "1 skipped" to "2 skipped". Evidence: `C:\Users\dtate\daali-backups\m1a-skips-183-2026-12-14\`.

**Design-session verification (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- The evidence folder was NOT opened: the folder-access prompt went unanswered.
- Checked in the project folder on her computer instead: CLAUDE.md reads "`npm test` alone reports **1 skipped** when that database is absent"; both skip markers exist as quoted, in `src/lib/confirm-square.integration.test.ts` and `src/domain/merch/merch.integration.test.ts`.

**Design-session review.** The finding is accurate on what could be checked. The documentation correction is a small, documentation-only change. The more substantive point is the second one: the merch database tests are not part of the rounds run on her machine, and merch is live in production; whether CI runs them is something only she can see on GitHub, in the list of the four checks.

---

## 12.185 Evidence for §12.184 verified (Dec 14, 2026)

**Status:** verification only. In §12.184 the evidence folder could not be opened; Daaliyah asked the design session to try again and granted access. No ruling of hers is recorded here.

**Verified by the design session (read-only).** Evidence folder `C:\Users\dtate\daali-backups\m1a-skips-183-2026-12-14\`: `SHA256SUMS.txt` hashes to `b7eaf2f586a7a77a59c390de86c6600782d56ec049b77290bbbd023d15b0fff3`; all 3 listed files check OK; no key, token, connection-password or hosted-project patterns.
- Guard output: "Event path isolation OK — 279 files".
- The skip evidence shows the two skipped lines from the last `npm test` run: "merch real-database coverage (set TEST_DATABASE_URL to run) # SKIP TEST_DATABASE_URL not set — merch concurrency coverage did not run" and "concurrency + backfill coverage (set TEST_DATABASE_URL to run) # SKIP TEST_DATABASE_URL not set — real-database coverage did not run"; the code excerpts for both markers; the introducing commits (`0a55b79`, Aug 28, 2026; `cc549e1`, Oct 16, 2026); the CLAUDE.md passage reading "1 skipped"; and a search finding no document that names the merch skip.

**Result.** Claude Code's finding in §12.184 is confirmed on the evidence: the fundraiser marker is a documented exclusion; the merch marker is deliberate but undocumented.

---

## 12.186 Skip markers are conditional coverage indicators; requirements for the merch test run and the CI review (Dec 14, 2026)

**Daaliyah, verbatim (Dec 14):**
> When running the merchandise database tests, report the exact command, total tests discovered, passed, failed and skipped. Confirm that the actual database-dependent tests executed, rather than only the skip marker.
> When reviewing the CI workflow, distinguish between tests explicitly executed and tests discovered but conditionally skipped. A successful CI check alone is not evidence that database-dependent tests ran.
> Document both skip markers as conditional coverage indicators, not permanent test exclusions.
> The previously approved Events authorization work remains closed. Do not reopen it unless a newly identified defect directly affects that implementation.

**Effect.**
- By adding requirements to them, she accepts the design session's recommendations after §12.184: the documentation-only correction to CLAUDE.md, one run of the merch database tests on the disposable test database, and a read-only review of the CI configuration, followed by the R1 scope.
- The merch run must report the exact command and the totals discovered, passed, failed and skipped, and must confirm the database-dependent tests themselves executed, not only the marker.
- The CI review must separate tests explicitly executed from tests discovered but conditionally skipped. Standing principle: a successful CI check alone is not evidence that database-dependent tests ran.
- Both skip markers are documented as conditional coverage indicators, not permanent test exclusions. This corrects the wording "existing, documented exclusions" used for them in §12.183 to §12.185.
- The Events authorization work approved in §12.183 remains closed, to be reopened only for a newly identified defect that directly affects it.

**Design-session note.** Her principle applies to earlier records as well: the "4 of 4" CI results recorded in §12.178, §12.179 and §12.183 show that four checks passed; they do not by themselves show which database-dependent tests ran inside them. The CI review now requested is what will establish that.

---

## 12.187 Skip markers documented; merch database tests run; CI coverage reviewed; R1 scope received (Dec 14, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. Approval of the R1 scope and its four decisions, and any decision on CI coverage, are hers and are not recorded here. No R1 code or migration has been written.

**Reported by Claude Code.** Addendum synced through §12.186 after verifying its checksum (commit `3679316`, addendum only). Guard passes, 279 files; guard integration test 7 of 7. Not touched: the development database, her event data, the container's restart setting, Docker's configuration. The authorization work stays closed; nothing new found that affects it.
1. CLAUDE.md, documentation only (commit `bf08abd`): "1 skipped" corrected to "2 skipped"; both markers named and described as "conditional coverage indicators, not permanent test exclusions", each standing in for a real-database suite that runs only when `TEST_DATABASE_URL` is set, with the command that runs the real tests (`npm run test:integration` for fundraiser admission; `npm run test:integration:merch` for merch).
2. Merch database tests: command `npm run test:integration:merch`, on the disposable test database only, three merch database test files. 64 tests found, 64 passed, 0 failed, 0 skipped (main merch file 48; routes 14; legacy Board isolation 1; the marker 1, which ran and passed). No skip lines in the output; the test database recorded rows the tests wrote (75 orders, 69 order lines, 132 variants, 34 notifications). `.env` has no Stripe secret and no email provider key; Stripe was a fake; no hosted database contacted. Merch code and migration history unchanged.
3. CI review, read only. The workflow has two jobs and runs on push and on pull request, which gives four checks when a pull request is open; the check names are inferred, since it cannot see GitHub.
   - "typecheck and tests": no database. Runs install, prisma generate, typecheck, the guard, the reserved-address check and `npm test`. Every unit test runs, including the static AI permission test. All 59 database test files are found but skipped; the "2 skipped" count covers only the two markers and the 59 skipped files are not counted at all. Its warning text is out of date (still says 1 skipped and mentions only the money path); left unchanged.
   - "event database and concurrency suites": gets a real disposable Postgres on the runner; runs only 11 named files and fails on any skip, failure or missing test; includes the guard's integration test (T1 to T7, minimum 7).
   - What CI does NOT run: the merch database tests (never run in CI; today's local run is their only run in these rounds); the fundraiser admission concurrency tests; 16 of the 27 Events database test files, including the AI authorization database test, T1 email and cancellation, tickets, and My Events (all 16 passed locally in §12.182); 28 legacy Board and fundraiser database test files. In total CI runs 11 of 59 database test files against a database.
4. R1 scope (summary; full text in `R1-SCOPE.md`).
   - Delivers: on Verify Details under Time zone, "Does this event repeat?" (every day; every week; every two weeks; monthly by weekday; monthly by date); "Ends" (after N dates, or on a date) with "Up to 12 dates, including this one."; a list of every date with tick boxes showing date, weekday, time and zone; clock-change dates flagged with the reason, publishing blocked until the host sets a valid time or unticks the date, nothing moved silently; publishing creates the series and every date in one step, all or nothing, each date its own event with its own RSVPs, capacity, guest list and link. Single events keep today's code exactly.
   - Left for later: R2 the date-card page and series address; R3 one My Events card; R4 stop repeating, cancel one date, add more dates; R5 edit scopes.
   - Commands: two new, `events.setRepeat` and `events.publishSeries`; no existing command changes; `publishEvent` stays byte-identical. `events.publishSeries` proposed NEVER for AI ("Publish, close or cancel anything | Never | Organizer action only"). `events.setRepeat` is not covered by any approved document; proposed NEVER, put to her.
   - Database: one additive migration, described only: a new series table and two empty optional columns on events; existing rows untouched; rehearsed on the test database first; applied to the development database only with her yes.
   - Showing single events unchanged: file checksums of existing commands and time code; existing tests with no edits; a fingerprint of her development database before and after; her published page compared after normalising build ids; a manual check on a throwaway single event.
   - Before R2 and R3 exist: each date shows today's page for its own date, and My Events shows one card per date; feature branch only.
   - Four decisions asked of her: (1) until R2, the address she chooses goes on the first date and the other dates use only their own Daali link, a temporary exception to "an address is required at publish"; (2) `events.setRepeat` classified NEVER for AI; (3) with "After N dates", N counts the dates actually created, so unticking a date brings in the next one; (4) R1's new database test file added as a named suite in the CI database job.

**Verified by the design session (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-merch-ci-186-2026-12-14\`: `SHA256SUMS.txt` hashes to `5f457ba08c69bd4634ac2fc8a2f4ac40f8f1c0d553c90128d1a6f88bbe6dc8f3`; all 14 listed files check OK; no key, token, connection-password or hosted-project patterns.
- Merch run output read: 64 tests, 14 suites, 64 pass, 0 fail, 0 skipped; no "# SKIP" lines; per-suite counts 48, 14, 1 and 1; the rows-inserted file shows merch tables populated on the test database (orders 75, order lines 69, variants 132, notifications 34). The database-dependent tests ran.
- CI workflow file read in the project folder (`.github/workflows/ci.yml`): triggers on push and pull_request; two jobs, "typecheck and tests" and "event database and concurrency suites"; the second starts the disposable database and runs separately named suites.
- `R1-SCOPE.md` read in its sections on screens, commands and AI classification.

**Findings by the design session.**
1. CI coverage. Her gate (§12.169 requirement 4) names "required CI checks". On Claude Code's review, a green result covers the unit tests, typecheck, the guard, and 11 database test files. It does not cover the AI authorization database test, the T1 email and cancellation tests, or any merch or fundraiser admission database test. Those have been shown passing only on her machine.
2. An inconsistency in the R1 scope. Under actor attribution for both new commands it says "The command execution record carries the actor". Claude Code's own report recorded in §12.171, and the Phase 0 plan, say the execution record has no actor columns and `runCommand` does not save the actor. One of the two statements is wrong and the scope needs correcting before approval.
3. `events.publishSeries` copies `publishEvent`'s address-collision handling instead of sharing it, so that `publishEvent` stays byte-identical. That keeps single events untouched at the cost of the same logic existing in two places.
4. On decision (3): with "After N dates", unticking a date extends the series to a later date. The preview list must make that visible to the host.

---

## 12.188 CI coverage widened to 31 database test files; R1 scope corrected; awaiting her CI check (Dec 14, 2026)

**Authorization.** Daaliyah sent Claude Code the note following §12.187: widen CI coverage first (workflow file only) and stop for her CI check; correct the R1 scope's actor attribution; her four R1 answers.

**Reported by Claude Code.** CI change pushed as `f4167eab09618fc074dc9d3761ee63ac0fe222d4`; it has stopped for her CI check. No R1 code and no migration written. Addendum synced through §12.187 after verifying its checksum (commit `731926b`).
- CI coverage, workflow file only: 20 database test files added to the database job as named suites (the 16 Events files, including the AI authorization test with 14 tests and T1 email and cancellation with 15; the fundraiser admission concurrency tests, 9; the three merch files, 49, 14 and 1). Each fails on any skip, failure, missing test or failed cleanup; a failure stops the suites after it and they are reported NOT RUN, never as passed; minimums are today's real test counts. The "typecheck and tests" job's warning text now says "2 skipped", calls them the two conditional coverage indicators, and states that no database test runs in that job. No product code, test logic or legacy code changed.
- Validation: the edited workflow's own commands run in CI order from a clean copy of the repo with no `.env`, on UTC time, twice, each on a fresh disposable test database. All 31 suites passed both times; totals 371 tests, 371 passed, 0 failed, 0 skipped. Remaining small risk it names: these files have never run on Linux, so a file-name capitalisation mismatch could fail one; the job would name it. About 20 to 30 extra seconds expected on GitHub.
- Inventory: 59 database test files in the repo; 31 now run in CI. The 28 that do not are legacy Board and fundraiser files. They were never in CI because the database job was set up in November for the Event suites only; no record shows a decision to leave them out. 27 of the 28 pass on the test database today (400 tests). `close-board` fails to load: `src/lib/stripe.ts` stops with "STRIPE_SECRET_KEY is not set" when loaded; her `.env` has no such key, so the file has not been passing on her machine. It was not tried with a fake key, because that code path can call Stripe.
- Its recommendations for the legacy files (report only): add the 27 passing files to CI; fix `close-board`'s test with a fake Stripe module, a test-only change, then add it; build an automatic check that fails CI when a database test file is neither run in CI nor listed in a committed exclusions file with a reason.
- R1 scope corrected: the §12.171 report is correct and the scope was wrong; the command execution record has no actor column and `runCommand` does not save the actor. Both new commands check that the actor is a human, and publishing also checks ownership; neither stores who acted, which is also true of `publishEvent` and every draft save today. A new section 3.5 says so and proposes, for her yes, an actor stamp on the new series row in the existing form (`actorKind`, `actorUserId`), with `runCommand` unchanged. Her four answers are written in; unticking a date with "After N dates" now shows the added date, for example "Fri, Feb 19 · ... · Added because Dec 25 is unticked", with the unticked date greyed as "Not created". On the copied address handling: copied so `publishEvent` stays byte-identical, with R1's tests running the same double-click cases against both copies so they cannot drift apart.
- Housekeeping: guard passes on 279 files; T1 to T7 passed 7 of 7 in both runs; the development database, her event data, the restart setting and Docker's configuration untouched.
- It asks: once CI on `f4167ea` passes, does she approve the corrected R1 scope; should the series row get an actor stamp; should the 27 passing legacy files be added to CI and `close-board`'s test be fixed so it can join them?

**Verified by the design session (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-ci-coverage-187-2026-12-14\`: `SHA256SUMS.txt` hashes to `819542347ce2b1079b5cee047613172badc984a14279114281cb9cad9cd70199`; all 177 listed files check OK; no key, token, connection-password or hosted-project patterns.
- The final local CI-order run: 31 exit-status files, all zero.
- The workflow file in the project folder now names 31 database test files as suites, including the AI authorization test ("Events - AI authorization (12.177)", minimum 14) and T1 email and cancellation (minimum 15).
- The corrected scope's section 3.5, read in full: it states that the execution record has no actor column and that `runCommand` does not save the actor, and it distinguishes the proposed series-row stamp from the deferred activity log of §12.174.

**Design-session review.** The CI change is confined to the workflow and does what was asked; the scope's inconsistency is corrected. Recommended to her: yes to the actor stamp on the series row (the one new record R1 creates; two columns in a migration R1 needs anyway; no change to `runCommand`); yes to adding the 27 passing legacy files to CI and to the automatic check for unlisted test files; the `close-board` fix touches a legacy Board test file, so it needs her explicit yes as an exception to "no change to legacy Boards", and is test-only. The gate remains her CI check on `f4167ea`.

---

## 12.189 CI confirmed on f4167ea; §12.188 approved; Step 1 only (Dec 14, 2026)

**Daaliyah, verbatim (Dec 14):**
> GitHub CI on commit f4167eab09618fc074dc9d3761ee63ac0fe222d4 is confirmed. All four displayed checks passed. Screenshot evidence is attached.
> I approve §12.188 as written, including:
>
> * Adding the remaining 27 passing legacy database test files to CI.
> * Mocking Stripe in the close-board test as a test-only exception.
> * Adding close-board to CI.
> * Implementing the automatic database test coverage completeness check.
> * Recording actorKind and actorUserId on the new recurring event series record as part of R1.
>
> Proceed with Step 1 only. Push the changes, return the final commit SHA, test results and evidence, then STOP for my GitHub CI confirmation.
> Do not begin R1 implementation or migration preparation until I confirm the next CI result.
> All existing restrictions and safeguards remain unchanged.

**GitHub CI verification, recorded.** Verified by Daaliyah on GitHub on Dec 14, 2026: commit `f4167eab09618fc074dc9d3761ee63ac0fe222d4`, all four displayed checks passed. This is the first CI result that includes the widened database job (31 database test files; §12.188). The screenshot she refers to did not reach the design session with her message, so no copy is saved; the record rests on her statement. The design session cannot see GitHub.

**Effect.**
- §12.188 is approved as written: the corrected R1 scope with her four answers (§12.187), and the five items she lists.
- EXCEPTION, explicit and test-only: the `close-board` legacy Board test may be changed to mock the Stripe module. No legacy product code changes.
- AUTHORIZED NOW: Step 1 only, completing CI coverage: the 27 passing legacy database test files added to CI; `close-board` fixed and added; the automatic completeness check. Push, return the final commit SHA, test results and evidence, then STOP for her CI confirmation.
- NOT yet authorized: R1 implementation and migration preparation, which wait for her confirmation of the next CI result. The series-row actor stamp (`actorKind`, `actorUserId`) is approved as part of R1 when R1 proceeds.

---

## 12.190 Step 1 held before pushing: the cash-ledger legacy test fails its final cleanup (Dec 14, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. Claude Code stopped before pushing, as §12.189 instructed ("If you expect any suite to fail on the CI runner, tell me first"). The only push this round is the addendum sync (commit `bd1d468`, checksum verified). The decision it asks for is hers and is not recorded here.

**Reported by Claude Code.**
- `Legacy - cash-ledger`: all 13 tests pass but its final cleanup fails every time. It deletes its test boards without first deleting their owner collaborator rows, so the database refuses with a foreign-key error; the same test's per-test cleanup already deletes those rows first, and the final cleanup lacks that one line. A pre-existing defect in the test, not introduced by this change. In CI it would fail the job and the 22 legacy suites after it would show NOT RUN.
- Correction to its last report: it said 27 of the 28 legacy files pass; the true figure was 26. Its report-only runner judged only test counts and the exit code, and when a cleanup step fails node still exits 0 with all counts green, which is the gap CI's suite checker closes. It re-checked every legacy file from that run; only `cash-ledger`, and the already-known `close-board`, were affected.
- Ready in the working tree, not committed: 28 legacy suites added to the CI database job with the same checks; the `close-board` test with the Stripe module replaced by a fake that throws if anything calls it (10 of 10 with no Stripe key; no product code changed); the completeness check `scripts/check-db-test-coverage.mjs` with `ci-db-exclusions.txt` (no entries), finding 59 database test files, all 59 run in CI; one added gate line, since the flyers suite was never re-checked by CI's final gate and the new check requires every suite to be.
- The completeness check shown failing, then restored: with `winner-sms` removed from the workflow it failed, naming the file as "neither run in CI nor listed in ci-db-exclusions.txt with a reason"; it also failed for an exclusion with no reason, an exclusion naming a missing file, a suite that runs but is not re-checked by the gate, and a file both run and excluded; a valid exclusion passed; the restored workflow's hash matches its pre-demo hash.
- Rehearsals, each from a clean copy with no `.env`, on UTC, in CI order, on a fresh test database: the exact workflow, 36 suites pass, `cash-ledger` fails, 22 NOT RUN, the job failing with a clear message; a diagnostic with the missing line added to `cash-ledger` in the throwaway copy only, all 59 suites pass (806 tests discovered, 806 passed, 0 failed, 0 skipped). Its first rehearsal was discarded: its own local runner had a bash quoting fault on Windows, now fixed.
- Guard passes, 279 files; guard integration test 7 of 7 in both valid rehearsals; typecheck clean; unit suite 1,453 tests, 1,451 passed, 0 failed, 2 skipped. The development database, her event data, `runCommand` and Docker untouched.
- It asks: may it add one line to `cash-ledger`'s final cleanup, test-only like `close-board`'s (`await db.boardCollaborator.deleteMany({ where: { boardId: b } });`), then rehearse again and push? Otherwise it can push as is, with `cash-ledger` failing in CI and the 22 suites after it NOT RUN.

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-ci-complete-189-2026-12-14\`: `SHA256SUMS.txt` hashes to `aa5cad1307459c827880e0e11831d4a47055249daa337e4c0a41abd4a32171d0`; all 251 listed files check OK; no key, token, connection-password or hosted-project patterns.
- The `cash-ledger` output from the exact-workflow rehearsal shows "Foreign key constraint violated on the constraint: `board_collaborators_board_id_fkey`" together with 13 tests, 13 pass, 0 fail, 0 skipped.
- The diagnostic rehearsal holds 59 exit-status files, all zero.
- The held working-tree diff touches two files: `.github/workflows/ci.yml` and `src/lib/close-board.integration.test.ts`, the latter replacing `@/lib/stripe` with a mock.
- Unit output: 1,453 tests, 1,451 pass, 0 fail, 2 skipped; guard exit 0.

**Design-session review.** Claude Code stopped as instructed and corrected its own earlier count. The requested change is one cleanup line in a legacy Board test file; like `close-board`, it needs her explicit yes as a test-only exception to "no change to legacy Boards". Recommended: yes. Pushing as is would leave 22 legacy suites unverified on GitHub and the job red.

---

## 12.191 §12.190 approved with five acceptance clarifications (Dec 14, 2026)

**Daaliyah, verbatim (Dec 14):**
> I approve §12.190 with the following acceptance clarifications:
>
> 1. Before adding the cash-ledger cleanup line, confirm that the board IDs being cleaned up belong exclusively to test-created records. The cleanup must not affect unrelated boards or collaborators.
> 2. Confirm that the close-board Stripe mock preserves all original test assertions and does not silently bypass payment-related behavior that those tests are intended to verify.
> 3. The CI exclusions file must remain empty for this implementation. Any future exclusion requires my explicit approval, not merely a documented reason.
> 4. Return the complete changed-file inventory, including the new completeness-check script and exclusions file. The previous oversight report identified only two changed files, which does not account for the new files.
> 5. Rehearse the exact final changes, not a diagnostic variant, against a fresh disposable test database. All 59 database test suites must pass, including cleanup and completeness checks, before pushing.
>
> All other §12.190 instructions and standing restrictions remain unchanged.
> Stop for my GitHub CI confirmation before beginning R1.

**Effect.**
- The one-line `cash-ledger` cleanup change is approved as a test-only exception, subject to clarification 1.
- Standing rule from now on: the CI exclusions file stays empty for this implementation, and any future exclusion requires her explicit approval; a documented reason alone is not enough. This tightens the completeness check as described in §12.188 and §12.190.
- The push is conditional on clarification 5: the exact final changes rehearsed on a fresh disposable test database with all 59 database test suites passing, including cleanup and the completeness check.
- R1 still waits for her GitHub CI confirmation.

**Correction by the design session (her clarification 4).** In §12.190 the design session wrote that the held working-tree diff "touches two files". That was incomplete. The diff shows only changes to files already tracked; the change set also contains two NEW files, `scripts/check-db-test-coverage.mjs` and `ci-db-exclusions.txt`, which were present in the evidence folder's `changes` directory and were not counted. With the approved `cash-ledger` line, the change set is at least five files: `.github/workflows/ci.yml`, `src/lib/close-board.integration.test.ts`, the `cash-ledger` test file, `scripts/check-db-test-coverage.mjs` and `ci-db-exclusions.txt`. Claude Code is to return the complete inventory.

---

## 12.192 CI now runs all 59 database test files; her five points verified; awaiting her CI check (Dec 14, 2026)

**Authorization.** Daaliyah sent Claude Code the note following §12.191 with her five acceptance clarifications.

**Reported by Claude Code.** Pushed as `9969c89ec343ea0a06a45a68b17b813c2af8a7c3`; the exact commit was rehearsed before pushing. It has stopped for her GitHub CI check; R1 has not started and no migration has been prepared. Addendum synced through §12.191 after verifying its checksum (commit `3fa9a79`).
1. `cash-ledger` deletes only boards the test created: `boardId` and `otherBoardId` start empty and are assigned in three places only (lines 228, 233, 244), each from `seedBoard()`, which creates a new board with a database-generated id under the test's own randomly named host plus that board's one owner row; the final cleanup loops over exactly those two ids, skips an empty one, and filters every delete to one of them; after the rehearsal the test database had 0 leftover boards, hosts or collaborator rows from it.
2. The `close-board` Stripe fake: 27 assertions before and 27 after, same text and order; the only removed line is the import. The test checks the close guard (how ticket reservations and cash squares block or do not block closing, and what counts in the final total). No assertion passes only because of the fake: Stripe is called only when closing a board with card checkouts in progress, and the test never creates one; the fake was needed only because the Stripe module refuses to load without a key. The test was never meant to go through Stripe, so card-checkout reconciliation is not covered by this file, before or after. The fake throws and also marks the test process as failed, since the only code that would call it swallows errors; a probe showed such a file is reported not ok.
3. The exclusions file is empty in the commit; its first line reads "EVERY ENTRY IN THIS FILE REQUIRES DAALIYAH'S EXPLICIT APPROVAL", followed by her §12.191 words; the check's failure messages say an exclusion requires her explicit approval, not merely a documented reason.
4. Inventory, 5 files by git's own list: `.github/workflows/ci.yml` (modified); `ci-db-exclusions.txt` (added); `scripts/check-db-test-coverage.mjs` (added); `src/lib/cash-ledger.integration.test.ts` (modified, one cleanup line); `src/lib/close-board.integration.test.ts` (modified, Stripe faked). Its earlier count of two missed the new files because `git diff` does not show untracked files.
5. Rehearsal of the exact commit, from a clean copy of `9969c89` with no `.env`, in CI order, on a fresh test database: completeness check 59 tracked, 59 run in CI, 0 excluded, 0 unaccounted for; all 59 suites passed, 806 tests discovered, 806 passed, 0 failed, 0 skipped; every exit code 0; no cleanup failed.
- Guard passes, 279 files; guard integration test 7 of 7; typecheck clean; unit suite 1,453 tests, 1,451 passed, 0 failed, 2 skipped. The development database, her event data, `runCommand`, product code and Docker unchanged.

**Verified by the design session (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-ci-final-191-2026-12-14\`: `SHA256SUMS.txt` hashes to `8dd8c6859b9a71f238f28cc8713db4fe41f6d592af405c3dd5cb6e70feb538be`; all 142 listed files check OK; no key, token, connection-password or hosted-project patterns.
- Point 1, read in the test file on her computer: `boardId` and `otherBoardId` are declared empty and assigned only from `seedBoard()` at lines 228, 233 and 244; the final cleanup loops `for (const b of [boardId, otherBoardId])` and every delete in it is filtered by `boardId: b`. The commit's patch adds exactly one line to this file, the approved one.
- Point 2: the before and after assertion lists in the folder are byte-identical, 27 lines each.
- Point 3, read in the project folder: `ci-db-exclusions.txt` has no entries, only comments, opening with the line quoted above and her §12.191 words; it requires her approval's section number as a field of any future entry.
- Point 4: git's name-status file and the patch both list the same five files, two added and three modified.
- Point 5: the exact-commit rehearsal holds 59 exit-status files, all zero, with no foreign-key or cleanup-failure text; the completeness check output reads "59 tracked; 59 run in CI by 59 suites; 0 excluded ... 0 unaccounted for", exit 0.
- Unit output 1,453 tests, 1,451 pass, 0 fail, 2 skipped; guard "OK — 279 files", exit 0.

**Note by the design session.** Point 2 leaves one thing on record: no database test in the repo exercises card-checkout reconciliation when a board with card checkouts in progress is closed. That is legacy fundraiser behaviour outside the Events work and was true before this change.

**The gate.** All local checks pass on the evidence. CI on `9969c89` is hers to verify; R1 implementation and migration preparation wait for it (§12.189, §12.191).

---

## 12.193 R1 begun; its migration written and rehearsed; awaiting her yes to apply (Dec 15, 2026)

**Context.** Claude Code's report shows it received the note drafted after §12.192, which carries Daaliyah's confirmation that GitHub CI on `9969c89ec343ea0a06a45a68b17b813c2af8a7c3` passes with all 59 database test files running, and her go-ahead to begin R1 with the migration first. Her confirmation reached the design session only through that report; no words of hers on it were given to the design session directly.

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. The migration is NOT applied to the development database. Her yes or no on applying it is not recorded here.

**Reported by Claude Code.** Addendum synced through §12.192 after verifying its checksum (commit `4c46b8c`). No R1 code exists yet; localhost:3010 unchanged.
- Migration `prisma/migrations/20261215000000_daali_r1_event_series/migration.sql`, 10,748 bytes, SHA256 `26c84845bee88079469aca795c4b65c9bf51e9f5f82e3c015a4b0d25d915b807`.
- It adds, removing or rewriting nothing: a series table holding the rule (frequency, week of the month, first date, local start and end time, time zone, how it ends, unticked dates, clock-change answers, and the actor stamp `actorKind`, `actorUserId`); two optional columns on events (which series, which date), empty on every existing event; database rules (2 to 12 dates including the original; end date not before the first; start and end time not equal; the original date never unticked; no date twice in a series; a series with dates cannot be deleted); no public or client access, ending with the automatic containment check. Two choices within scope: the acting user is required; the unticked-dates list is capped at 200.
- Rehearsal on the disposable test database only: applied cleanly, one new migration, 43 in total; with a seeded draft, published, closed and cancelled event, all 30 existing Daali tables identical afterwards and the new columns empty; containment passed before and after (31 tables); schema matches with no difference; a second run found nothing to apply; rule tests 34 of 34; today's code against the migrated database, all 59 CI database suites, 806 of 806; the new client on a database rebuilt from scratch, 59 of 59, 806 of 806.
- A defect the rehearsal caught and fixed: the first attempt accepted a series ending "after N dates" with no N, because a database rule treats an unknown result as a pass. An explicit "must have a number" test was added, the same gap closed for an empty entry in the unticked-dates list, two rule tests added, and the whole rehearsal rerun; the checksum above is for the fixed file.
- Guard passes, 279 files; guard integration test 7 of 7; test database stopped.
- Proposed apply order: commit the file and confirm its checksum; back up `daali_dev` with a checksum; check protection before; fingerprint her drafts and published event; run the command once (`CHECKPOINT_DISABLE=1 npm run dev:db:up`); check protection again; confirm her records identical; only then update the app's database code, restart localhost:3010 and confirm her event page loads. The development database has 42 migrations applied; its restart setting is unchanged.

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-r1-migration-192-2026-12-15\`: `SHA256SUMS.txt` hashes to `0913dd0f316739ab88096ad224b5c3d5144fd60e696ef38e1ed1d77a36121b2b`; all 288 listed files check OK; no key, token, connection-password or hosted-project patterns.
- The migration, read in full in the evidence copy (it is not yet in the project's migrations folder, consistent with "commit the file" being the first apply step): hashes to the reported value, 10,748 bytes. It creates three enum types and one table, `daali_event_series`, with check rules and one index; adds two nullable columns to `daali_events` (`seriesId`, `occurrenceDate`) with a rule that both are set or both empty, a unique index on the pair, and a foreign key that refuses deleting a series that has dates; enables row-level security on the new table, revokes PUBLIC, anon and authenticated, grants service_role; ends with the containment check. It contains no DROP, DELETE, TRUNCATE or data UPDATE and alters no existing column.
- Rehearsal files read: existing-table fingerprints "IDENTICAL"; schema "No difference detected."; second deploy "No pending migrations to apply."; rule tests 34 pass, 0 fail; both 59-suite runs hold 59 exit-status files, all zero; the read-only check of the development database shows 42 migrations applied, the latest being the T1 migration.

**Notes by the design session.**
1. The database enforces "2 to 12" for a series ending after a number of dates. For a series ending on a date, the database checks only that the end date is not before the first; the 12-date limit there is enforced by the publishing command, per the scope. Both paths must be covered by R1's tests.
2. The actor stamp requires a user id, as she approved (§12.189); an AI cannot run the publishing command at all (§12.187).

**Design-session review.** The migration is additive and matches the approved scope and the series-row actor stamp. The apply order is the same safe order used for T1. Recommended: yes.

---

## 12.194 R1 built and migration applied locally; evidence verified; CONFLICT found with a parallel revised R1–R5 design (Dec 15, 2026)

**Authorization.** Claude Code's report shows it received the note drafted after §12.193 carrying her yes to apply migration `20261215000000_daali_r1_event_series` once to the local daali-dev-db and to build R1.

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. Her CI check and her approval of R1 are not recorded here.

**Reported by Claude Code.** R1 pushed as `11c85a30bbfdc89a2e70d9f5fa1dc291a39106ba`; migration commit `188c1d3`; addendum synced through §12.193 (commit `cc0c37e`). It has stopped for her CI check and will not begin R2 until she approves R1.
- Migration applied in the eight steps: committed file matches its checksum; backup `daali_dev-pre-r1-2026-12-15.dump` verified readable (the first backup attempt wrote nothing because Git Bash rewrote the file path, and was repeated before anything was applied); containment passed before and after, 0 network calls; applied once without recreating the container, 42 to 43 migrations; her records identical (her event's whole-row hash changed only because it gained two empty columns; over its original columns unchanged, still PUBLISHED); the app's database code updated, localhost:3010 restarted, her event page loads. Restart setting unchanged.
- R1: "Does this event repeat?" on Verify Details, then "Ends" and the list of dates; an unticked date shows "Not created" and its replacement says "Added because ... is unticked"; clock-change dates flagged with the reason, nothing moved; publishing creates every date in one step, all or nothing, with her address on the first date and each other date on its own link; the series record stores `actorKind` and `actorUserId`; `events.setRepeat` and `events.publishSeries` NEVER for AI, table now 24 commands.
- Results: guard passes, 290 files; guard integration test 7 of 7; static authorization test 10 of 10; database authorization test 14 of 14 plus R1's own; unit suite 1,517 tests, 0 failed, 2 skipped on her machine and 3 in a copy with no `.env`; all 60 database suites from a clean copy of the exact commit in CI order, 821 discovered, 821 passed, 0 failed, 0 skipped; typecheck clean; the 12-date limit tested on both paths; R1's database test file a named CI suite; exclusions file empty; `publishEvent` byte-identical (checksum `0e231bbb…3ec4` before and after); single events unchanged by file checksums, her page's rendered content, and a manual check on a throwaway event.
- Two things it flags: the "typecheck and tests" check will likely show 3 skipped on GitHub, not 2, because an existing test checks `.env` and skips without one, while CLAUDE.md and the CI text say 2 (nothing changed); a first unit run took 77 minutes because the computer paused mid-run, and 66 seconds when rerun.
- Choices: each further date has early bird turned off; if the event's date or time changes after the repeat was chosen, publishing refuses and asks her to check the dates; until R3, My Events shows each date as its own card. 13 choices in the README.

**Verified by the design session (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-r1-build-193-2026-12-15\`: `SHA256SUMS.txt` hashes to `63e141e0a5f0e1f05f047f27ac7532cd224eee36811b765d13bc82fe71f345b2`; all 206 listed files check OK; no key, token, connection-password or hosted-project patterns.
- The migration file now in the project folder hashes to `26c84845bee88079469aca795c4b65c9bf51e9f5f82e3c015a4b0d25d915b807`, the value reviewed in §12.193.
- Records verdict read: 3 drafts identical; page addresses, page looks, ticket types, registrations, people identical; her event identical over the pre-R1 columns, new columns empty, status PUBLISHED.
- The exact-commit rehearsal holds 60 exit-status files, all zero. Unit output: 1,517 tests, 0 fail, 2 skipped (3 in the no-`.env` copy).
- One capture viewed (the unticked and added dates on Verify Details).

**CONFLICT FOUND BY THE DESIGN SESSION.** The Daali project now holds a document the design session did not write and had not seen: `claude/daali-scheduling-series-revised-r1-r5-design.md`, dated December 15, 2026, "Daali — Scheduling on the Series Engine: Revised R1–R5 Design and Dependency Assessment", with a companion `claude/daali-commercial-model-scheduling-assessment.md`. It says it responds to "her eight-point instruction of Dec 15", was read from the feature branch at `cc0c37e` with the addendum through §12.193, and is a read-only assessment in which "Nothing here is approved or implemented". The design session treats it as information, not as her ruling; her eight-point instruction was not given to the design session.
- It states: "The rehearsed R1 migration needs revising before it is applied", because the migration "stores one rule on the series and enforces 2 to 12 dates in the database", which does not fit several weekdays, different times per day, custom dates and open-ended schedules. It adds that the migration "was never applied to the development database, so it can be rewritten in place with no corrective migration."
- That premise is no longer true. The migration has since been applied to the local daali-dev-db, and R1 has been built on it and pushed (this section).
- Changes it proposes to R1 as built: the entry point moves from "Does this event repeat?" under Time zone to Scheduling under "Add to your page"; one rule per series becomes rule rows; the 2-to-12 limit becomes a calendar booking window (recommended 8 weeks, minimum 3 dates, ceiling about 60) with open-ended schedules; uniqueness moves from series-and-date to rule-and-date so two sessions can share a day; unticked dates become exception rows; "the original date is never unticked" is dropped; dates are topped up by a scheduled job. It keeps the series, one event row per date, isolated RSVPs and capacity, the date preview, clock-change safeguards, the actor stamp, cancellation, R2 to R5 and the "never for AI" classification.
- It lists sixteen founder decisions as still open, six of them "needed before the R1 migration is rewritten".
- It also reports, as engineering risks needing their own approvals: `runCommand` commits a returned failure; the production build depends on live Stripe and email keys; CI does not run a production build.

**Effect of the conflict.** Two lines of work now disagree about R1. If she adopts the revised direction, R1 as built is partly superseded, and because the migration is already applied locally, the schema would be changed by a further forward migration, not by rewriting the applied one (the standing rule against editing migration history applies). Nothing is merged, deployed or in production; the applied migration is on her local development database only. Which direction governs is her decision. Until she rules, the design session recommends that R1 not be approved and R2 not begin.

---

## 12.195 R1 on hold; one shared series engine; focused read-only reconciliation ordered (Dec 15, 2026)

**Daaliyah, verbatim (Dec 15):**
> I agree with placing R1 on hold until the scheduling requirements are reconciled.
> However, I do not want to discard the completed R1 architecture or automatically treat the revised scheduling design as requiring a complete rebuild.
> My preferred architectural direction is one shared series engine supporting both repeating events and expanded scheduling.
> Please conduct a focused, read-only reconciliation against the actual R1 implementation at commit 11c85a30bbfdc89a2e70d9f5fa1dc291a39106ba.
> Identify:
>
> * Which existing R1 components can be retained unchanged.
> * Which components need extension.
> * Which components would need replacement.
> * Whether multiple weekdays, different session times by weekday and manually selected dates can be accommodated through additive changes.
> * How a rolling booking window would differ from the existing 12-occurrence limit.
> * Which scheduling features require automatic background processing and which can operate without it.
> * The impact on R2–R5, including public pages, registration, capacity, editing and cancellation.
> * The minimum additional database changes required.
>
> Distinguish essential architectural changes from features that can be delivered incrementally.
> Do not assume all revised scheduling proposals are approved. Present the unresolved product decisions and your recommendations together.
> Preserve the applied R1 migration. Do not rewrite migration history. Any necessary schema adjustment must be a new forward migration requiring my separate approval.
> This is a focused design reconciliation only. No code, migrations, database changes or R2 implementation are authorized.
> All standing restrictions remain unchanged.

**Effect.**
- R1 (commit `11c85a30bbfdc89a2e70d9f5fa1dc291a39106ba`) is ON HOLD: not approved, not discarded. R2 does not begin.
- Her preferred architectural direction, recorded: one shared series engine supporting both repeating events and expanded scheduling. The completed R1 architecture is not to be discarded, and the revised scheduling design (the project document described in §12.194) is not to be treated as requiring a complete rebuild, nor are its proposals to be assumed approved.
- ORDERED: a focused, read-only design reconciliation against the actual R1 implementation at that commit, covering her eight points, separating essential architectural changes from features that can be delivered incrementally, and presenting unresolved product decisions with recommendations.
- Migration `20261215000000_daali_r1_event_series` stays as applied. Migration history is not rewritten. Any schema adjustment is a new forward migration needing her separate approval.
- NOT authorized: code, migrations, database changes, R2 implementation.

**Who does the reconciliation.** It must be made against the actual implementation, which is in the repository. The design session cannot open the repo, so the reconciliation is put to Claude Code, which can read the code at that commit; the design session will review its report against her eight points, the addendum and the revised-design document.

---

## 12.196 Revised-design document supplied to Claude Code for the reconciliation (Dec 15, 2026)

**Status:** housekeeping. No ruling of hers is recorded here.

**Reported by Claude Code.** It did not start the reconciliation ordered in §12.195 because it did not have the main revised scheduling design, and it was told to say so and not reconstruct it. It found the companion, `C:\Users\dtate\Downloads\daali-commercial-model-scheduling-assessment.md` (18,926 bytes), but not "Daali — Scheduling on the Series Engine: Revised R1–R5 Design and Dependency Assessment". Addendum synced through §12.195 after verifying its checksum (commit `d2d9c4d`, addendum only); guard passes, 290 files; guard integration test 7 of 7; localhost:3010 running and her event page loads; her drafts and published event unchanged; no code, migration or database change. Evidence: `C:\Users\dtate\daali-backups\m1a-reconcile-195-2026-12-15\` (not opened by the design session).

**Done by the design session.** The main document exists only in the Daali project (`claude/daali-scheduling-series-revised-r1-r5-design.md`), which Claude Code cannot reach. The design session read it there and saved a copy to her computer: `C:\Users\dtate\Downloads\daali-scheduling-series-revised-r1-r5-design.md`, SHA256 `ab29f11d6351a140f81e1b5f35ff594bb9febc54518a41eb80d22bc8368b5f27`, 20943 bytes. The copy was written out by the design session from the project document's text, not transferred as a file, so the project document remains the original; if the two ever differ, the project document governs. The design session changed nothing else.

---

## 12.197 Four additional points on the reconciliation; copy of the revised design checked against the original (Dec 16, 2026)

**Daaliyah, verbatim (Dec 16):**
> I reviewed §12.196 and agree with the read-only reconciliation. However, I have four additional points that need to be addressed:
> 1. Document integrity
> The revised scheduling design was manually reconstructed. Its SHA256 verifies the reconstructed copy's integrity, not its fidelity to the original project document. Please verify the content against the original before it becomes the basis for architectural decisions.
> 2. Automatic scheduling
> Challenge whether automatic replenishment of future occurrences is necessary for the initial scheduling release. Distinguish between:
>
> * Flexible recurrence rules.
> * A rolling booking window.
> * Automatic generation of future occurrences.
>
> These are separate capabilities and do not necessarily need to be implemented together.
> 3. Commercial independence
> The underlying scheduling engine should remain independent of subscription billing and commercial entitlements. Future entitlement rules can govern access to capabilities without coupling the scheduling architecture to billing.
> 4. Minimize R1 rework
> The reconciliation must demonstrate why any existing R1 component requires replacement rather than extension. Do not recommend rebuilding working functionality solely to accommodate the revised design.
> For each proposed change, identify:
>
> * Why it is necessary.
> * Whether it is foundational or incremental.
> * Its dependencies and impact on R2–R5.
> * Whether it introduces unnecessary complexity.
>
> Please review these points independently, challenge them where appropriate, and incorporate the agreed requirements into the reconciliation instructions for Claude Code.
> No implementation, migration or database changes are authorized.

**Point 1, document integrity: what the design session did, and its limit.** She is right that the SHA256 in §12.196 proves only that the copy has not changed since it was saved. On Dec 16 the design session read the original project document again and set it beside the saved copy, both in the same character-escaped form, and compared them passage by passage from the title to the last line. No difference was found in wording, numbers, section references, tables or the sixteen listed decisions. The saved copy still hashes to `ab29f11d6351a140f81e1b5f35ff594bb9febc54518a41eb80d22bc8368b5f27`. This is a comparison by reading, not a machine comparison: the design session has no tool that transfers the project document as a file or returns its checksum. A byte-level proof needs the original exported from the project to her computer, where the two files can be compared by machine. Until then the project document remains the original and governs if any difference is ever found.

**Points 2 to 4: the design session's independent review.**
- *Point 2, agreed.* The three capabilities are separable, and the revised design ties them together more than it needs to. Flexible recurrence rules are a matter of how a schedule is stored and calculated. A booking window is a rule about how far ahead dates exist or can be booked. Automatic generation is background processing. Only an open-ended schedule needs dates to appear without anyone acting; a schedule with an end can have all its dates created at publish, as R1 does today, and extended by the host with "Add more dates", already planned in R4. Challenge to carry into the reconciliation: if "no end" is offered without any replenishment, a class would quietly run out of dates, so the first release should either not offer "no end" or say plainly how dates are added; and creating dates when a public page is opened is not a free alternative to a scheduled job, because it is a database write triggered by an anonymous page view, which the command architecture and its guard must account for.
- *Point 3, agreed, and it applies to the revised design itself.* That document argues for a calendar window partly because it "limits how far ahead one month's subscription can sell", and its section 5 sets entitlement rules beside the engine. That is a commercial reason offered for an engine design. The engine should take neutral settings and never read billing or entitlement state; any entitlement check belongs at the boundary where an action is requested. The choice of window, if any, should stand on scheduling grounds alone.
- *Point 4, agreed, with one caution.* Replacement must be shown to be necessary, not assumed. The caution: a change can be made by extension and still leave the engine worse, for example by keeping the single rule on the series row and adding a second place for further rules, so that a schedule is described in two places. The reconciliation should therefore show both the least-rework path and any lasting complexity that path would leave, so she can weigh them. It should also say plainly where a database rule that R1 applied (the 2-to-12 rule, and one date per series per day) would have to be relaxed or dropped by a forward migration, since removing a rule is not an addition even when existing rows are unaffected.

**Effect.** The four points, as reviewed above, are incorporated into the reconciliation instructions for Claude Code. No implementation, migration or database change is authorized.

---

## 12.198 Reconciliation received: R1 is the shared series engine; no replacement needed (Dec 16, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. Nothing was changed: no code, migration or database change. Her decisions on it are not recorded here.

**Reported by Claude Code.** Addendum synced through §12.197 after verifying its checksum (commit `a7ae389`); both design documents' checksums matched before reading. Guard passes, 290 files; guard integration test 7 of 7; localhost:3010 running; her records unchanged. Full report: `RECONCILIATION.md`.
- Conclusion: R1 needs no replacement. It already is the shared series engine, and her three named features fit by extension.
- Retained unchanged: the two columns on events (`seriesId`, `occurrenceDate`) with their pair rule and foreign key; `events.setRepeat`; the date list and tick boxes; the Publish step; the publish route switch; the AI classification. Small extension: `events.publishSeries` writes the new options, with its transaction, copying and rollback as they are. Extended: the date calculation (`src/domain/seriesDates.ts`), the stored choice's validator (`draftDetails.ts`), the Verify Details controls. Clock-change detection, past-midnight handling, the overlap check and the 12-date cap untouched; clock-change answers would need a date-plus-time key only if two sessions on one day are allowed.
- Her three named features: several weekdays, one new optional column (`weekdays`), no R1 rule relaxed; different times by weekday with one session a day, one new optional column (`sessionTimes`), no rule relaxed; hand-picked dates, one new enum value (`CUSTOM`, which cannot be removed later) plus one relaxation of the ending rule.
- The main trade-off, "rules become rows": needed only for two sessions on the same day, or for mixing kinds of rule ("every Tuesday plus the first Saturday"). The cheaper path, columns, leaves times described in two places on the series row. If either feature is expected soon, adopting rows now is cheaper overall, because the development database has 0 series today; once hosts have series, the move becomes a real data migration.
- The three capabilities are separate: flexible rules need no background processing; a booking window needs none either (R1 plus the already-planned "Add more dates" in R4 is a window of 12 upcoming dates the host keeps topped up); automatic generation is the only one needing background work (a scheduled job, a system actor, dates held on clock-change nights) and is needed only for "no end". A first release can create every date at publish and let the host extend, without "no end". Creating dates when a public page is opened is recommended against, as an anonymous visit writing to the database.
- Billing stays out of the engine: it reads no billing state today and the guard enforces that; the calendar window's subscription argument does not hold on scheduling grounds while dates are created at publish; a future entitlement check would sit before a command runs.
- Database changes, each a new forward migration needing her yes, the applied R1 migration not rewritten. Additions: D1 `weekdays`; D2 `sessionTimes`. Addition plus relaxation: D3 `CUSTOM` and the ending rule. Later, each a relaxation or removal: D4 "no end"; D5 the 2-to-12 range if the cap changes; D6 one date per series per day, for same-day sessions; D7 a `SYSTEM` actor (the actor enum is shared with registrations and logs); D8 "created through" and exception rows. D9 R4's "stopped" state and R2's series address, as already planned. None affects an existing row, since there are 0 series and 0 series-linked events; each relaxation removes a guarantee the database gives now, to be held by the command with a test. For the three named features the minimum is D1, D2 and D3.
- Impact on R2 to R5: none needs R1 reworked. The heaviest is R5 with times per weekday, where "all upcoming" becomes "all upcoming on that weekday" for a time change.
- Its recommendations on the open decisions: columns unless same-day sessions or mixed rules are expected in the next releases; several weekdays, times by weekday and hand-picked dates in the first release; two sessions on one day not in the first release; keep "every two weeks" and "after N dates"; "no end" and automatic generation in a later release; keep the cap of 12 upcoming dates, host-extended, deciding only whether daily schedules need more; where scheduling is set (under Time zone, or "Add to your page") is her design decision and the engine is the same either way; flyer reading of a stated schedule is a separate decision and must not run through `events.setRepeat`, which is NEVER for AI.
- A defect it found in its own R1 commit: `src/domain/draftDetails.ts` was converted from Windows to Unix line endings; its real change is 154 lines added and 1 changed, but git shows 783 added and 630 deleted, which buries the change. The other 8 modified files are correct. Restoring the line endings would be a forward commit with no content change, needing her approval.

**Verified by the design session (read-only; the design session cannot open the repo and has not read R1's code).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-reconcile-197-2026-12-16\`: `SHA256SUMS.txt` hashes to `9a5d7a50d5138f525bd9c077d260322c5348db5837dde3ef7fd6e47d89d41fce`; all 8 listed files check OK; no key, token, connection-password or hosted-project patterns.
- `RECONCILIATION.md` read in its sections on components, the three features, the window, impact on R2 to R5, database changes, the per-change table, database honesty and the sixteen decisions. Each component verdict cites a file, each database change is marked as adding or relaxing, and each "replace" candidate shows the extension considered, as §12.197 required.
- The line-endings finding is consistent with the R1 commit's patch saved in the earlier evidence, which shows several hundred lines added and removed in `draftDetails.ts`; the file in the project folder has Unix line endings now.

**Design-session review.**
1. The reconciliation does what §12.195 and §12.197 asked and does not recommend rebuilding anything.
2. The one essential architectural decision is columns or rows, and it turns on a product question only she can answer: will a host need two sessions on the same day (for example a class at 10 AM and again at 6 PM), or a schedule that mixes kinds of rule? Claude Code treats both as not asked for. The design session's view: for schedules of classes, two sessions in a day is ordinary, not exotic; if scheduling for classes is where this is going, rows now, while there are 0 series, avoids a real data migration later, at the cost of more work now than her three named features need. If repeating events (one session per day) is the realistic first use, columns are enough.
3. Everything else can be delivered incrementally, as the report says. "No end", automatic generation and a calendar window can wait without rework.
4. The placement of scheduling (under Time zone, or "Add to your page" per a mockup the design session has not seen) is a design decision of hers and does not affect the engine.

---

## 12.199 Her seven points on the reconciliation; the design session's independent review and consolidated recommendation (Dec 16, 2026)

**Daaliyah, verbatim (Dec 16):**
> I reviewed Claude Code's §12.197 reconciliation. The conclusion that R1 requires extension rather than replacement is encouraging. However, I have several technical and product concerns that I want you to independently review.
> 1. Scheduling rule architecture — preference for rows rather than additional columns
> Daali needs to accommodate more than repeating social events. Fitness instructors, dance instructors, churches, tutors and training companies may have multiple sessions on the same day or different recurrence patterns within one schedule.
> Given that the dev database currently has zero series records, I prefer establishing a flexible rule model now rather than introducing additional columns that may subsequently need replacement.
> Challenge this recommendation against the actual R1 implementation. Compare complexity, database constraints, validation, migration requirements and future rework. Explain whether rule rows can accommodate the future capabilities without requiring their immediate implementation.
> 2. First-release capabilities
> My recommendation is to include several weekdays, different times by weekday and hand-picked dates.
> Retain existing daily, weekly, biweekly and monthly capabilities.
> Evaluate multiple sessions on the same day separately. I want architectural support for it, even if its interface and implementation are deferred.
> Mixed recurrence patterns may also be deferred as an organizer-facing capability.
> 3. Challenge the 12-date limit
> Do not automatically preserve the 12-date restriction simply because R1 currently enforces it.
> A daily schedule would provide only 12 days of availability, and a three-times-weekly schedule would provide only four weeks.
> Distinguish:
>
> * Maximum occurrences per publishing transaction.
> * Maximum upcoming bookable occurrences.
> * Maximum lifetime occurrences per series.
> * Booking horizon.
>
> Identify the original justification for 12 and recommend limits appropriate for expanded scheduling. Do not remove safeguards without proposing replacements.
> 4. Automatic generation
> I agree with deferring no-end schedules and automatic replenishment. Do not introduce anonymous public-page writes.
> The architecture should accommodate future automatic generation without requiring it for the initial release.
> 5. Commercial independence
> Keep the scheduling engine independent of subscription billing and entitlement storage.
> 6. Line endings
> I support restoring draftDetails.ts to its original line endings in an isolated forward commit, with normalized-content verification proving no functional changes.
> 7. Document integrity
> Confirm whether the reconstructed scheduling document has been compared with the original project document. Matching the reconstructed file's checksum alone does not establish fidelity.
> Please independently challenge these recommendations, identify anything I have overlooked, and provide a consolidated recommendation covering all 16 outstanding product decisions.
> We should settle these decisions together rather than discovering additional conflicting requirements during implementation.
> No scheduling implementation, migration preparation, database changes or R2 work is authorized yet. Preserve the existing R1 implementation and applied migration.
> All standing restrictions remain unchanged.

**Recorded from her words (her stated preferences; the decisions are settled together, not yet ruled individually).** Rule rows preferred over additional columns; first release to include several weekdays, different times by weekday and hand-picked dates, retaining daily, weekly, biweekly and monthly; architectural support for multiple sessions on the same day with its interface deferred; mixed recurrence patterns deferrable as an organizer-facing capability; the 12-date limit to be challenged, not preserved by default, with no safeguard removed without a replacement; no-end schedules and automatic replenishment deferred, no anonymous public-page writes, the architecture to accommodate future automatic generation; the engine independent of billing and entitlement storage; the line-endings restoration supported as an isolated forward commit with normalized-content verification.

**What the design session looked at.** For this review the design session read, on her computer, the applied R1 migration, and the outline of R1's date calculation (`src/domain/seriesDates.ts`), the stored repeat choice (`DraftRepeat` in `src/domain/draftDetails.ts`) and `src/commands/events/publishSeries.ts`. It cannot open the repository on GitHub and has not run anything. Findings relied on below: the series rule is read by product code in one place only, `publishSeries.ts`; a draft holds its repeat choice inside its details document, not in the series table; the cap is a single constant, `SERIES_MAX = 12`, in the date calculation, repeated as a database check on "after N dates".

**Point 7, document integrity.** Yes. On Dec 16 the design session read the original project document again and compared it with the saved copy passage by passage, both in the same character-escaped form, from title to last line; no difference was found (§12.197). That is a comparison by reading, not by machine. A machine comparison needs the original exported from the project to her computer.

**Point 1, rows or columns: the design session agrees with rows, now.**
- Cost against R1 as built: one new rules table; the date calculation takes a list of rules instead of one; `publishSeries` writes the rule rows; the stored choice in the draft becomes a list. Because the draft keeps its choice in its details document, the draft side needs no database change. Because only `publishSeries` reads the series rule, there is one reader to change. The date arithmetic, clock-change detection, past-midnight handling, overlap check, the transaction, copying and rollback are unaffected.
- It is not purely additive, and should not be described so. The applied series table requires a frequency and a start time on the series row. With rules as rows those fields belong to the rule, so a forward migration would remove them, and the checks on them, from the series row and re-create the checks on the rule row. With 0 series this affects no data. The alternative, keeping them on the series row as well, is the two-places problem.
- Constraints and validation improve with rows: each rule row carries its own time-format and start-not-equal-end checks, and a uniqueness rule can stop the same rule being entered twice.
- Rows carry the future capabilities without building them. A hand-picked date is a rule row of kind "one date", so custom dates need no separate mode. Two sessions on one day is two rows. Mixed patterns is rows of different kinds. Future automatic generation identifies a date by its rule and its day, which is what makes topping up safe to repeat.
- To give same-day sessions architectural support now, one more thing must be settled while there are 0 rows: what makes a date unique within a series. Today it is series plus day. It should become series plus day plus local start time, with each date recording the rule it came from. The first release's command still refuses two sessions on one day; the database stops refusing it, so the command must hold that rule, with a test. The same question applies to unticked dates and clock-change answers, which are keyed by day today.
- Cost now: R1's 78 scheduling tests are rewritten to the new rule shape. This is the real rework, and it is the price of not migrating live series later.

**Point 2, first-release capabilities: agreed.** Several weekdays, times by weekday, hand-picked dates; daily, weekly, every two weeks and monthly kept; same-day sessions and mixed patterns supported in storage and not offered to organizers.

**Point 3, the 12-date limit.**
- Origin: the number first appears in Claude Code's first repeating-events plan ("How many dates?" up to 12, §12.152) with no reason given, and she adopted it as "A maximum of 12 occurrences for the initial release" (§12.153). No technical justification is recorded. It was a first-release simplification.
- Her four limits are different things and should be set separately. Proposals, as starting points to be checked by Claude Code against the code, not rulings:
  1. Per publishing transaction: a technical safeguard. Publishing creates, for every date, an event with its copied settings, sections, VIP packages and ticket types, in one all-or-nothing transaction. Proposed ceiling: 60 dates per publish or per "Add more dates", to be confirmed by measuring, not assumed.
  2. Upcoming bookable dates per series: a product limit. Proposed: 60.
  3. Lifetime dates per series: a safeguard so lists and pages stay bounded. Proposed: 500, to be revisited when automatic generation is taken up.
  4. Booking horizon: no date created more than 12 months ahead.
  With these, a daily schedule is bookable about 8 weeks ahead, three times a week about 20 weeks, weekly up to a year, monthly a year.
- Replacement safeguards: the database can only bound the "after N dates" number; it cannot count dates. The upcoming and lifetime limits would be held by the publishing and "Add more dates" commands while holding the series row, each with a test, and the minimum of 2 dates stays.

**Points 4 and 5: agreed.** No-end schedules and automatic replenishment deferred; no anonymous public-page writes. Rule rows and rule-plus-day identity are what a later generator needs; nothing else should be added for it now, and in particular no system actor, because the actor list is shared with registrations and logs and a value added to it cannot be removed. The limits above are engine safeguards passed in as settings; the engine reads no billing or entitlement state.

**Point 6: agreed.** Additionally worth asking: whether any other file had its line endings changed in any commit since Dec 8, and what will stop it recurring.

**What she may have overlooked (design-session findings).**
1. Whether every session in a schedule shares one name, capacity and price. R1 copies the event's settings to every date. A beginner class and an advanced class in one schedule would differ. Proposed: shared in the first release, differences made by editing a single date (R5); a per-rule label or capacity can be added later without rework.
2. Long lists. Up to 60 dates on the editor's date list and on the R2 series page need grouping by month and a "show more"; neither design shows this.
3. What "the first date" means once a schedule has several rules, and which date carries her chosen page address until R2.
4. Rows are not purely additive on the applied migration (above). She should approve that knowingly.
5. Drafts already holding a repeat choice in the old shape, if any exist, must still open.
6. The decision on where scheduling is set interacts with everything else: with day pills, times per day, hand-picked dates and a long date list, the control no longer fits comfortably under Time zone.

**Consolidated recommendation on the sixteen decisions of the reconciliation.**
1. One engine for repeating events and scheduling: yes; R1 is it.
2. Rule shape: rows, now.
3. Several weekdays: first release.
4. Different times by weekday: first release.
5. Two sessions on one day: supported in storage now (identity by series, day and start time); not offered or accepted by the commands in the first release.
6. Hand-picked dates: first release, stored as "one date" rule rows.
7. "Every two weeks" and "after N dates": keep.
8. "No end": later.
9. The cap: replace the single 12 with the four limits above, subject to Claude Code's check.
10. Automatic generation: later, with its own approval; no system actor now.
11. Creating dates when a public page is opened: no.
12. Where scheduling is set: its own Scheduling step under "Add to your page", with Verify Details showing a one-line schedule summary in place of Date, Starts and Ends when Scheduling is on. This is her design decision and the design session has not seen her mockup.
13. Date preview and time zone on the scheduling screen: keep, grouped by month for long lists.
14. Entitlement checks: later, at the request boundary only.
15. Flyer reading of a stated schedule: later, its own approval; never through a command that is NEVER for AI.
16. Line endings: restore in an isolated forward commit with a normalized-content comparison.

**Status of this section.** The consolidated recommendation is the design session's and is not a ruling. Nothing is authorized: no scheduling implementation, migration preparation, database change or R2 work. R1 and its applied migration are preserved.

---

## 12.200 Agreements on §12.199; five concerns to be incorporated into the single planned assessment (Dec 16, 2026)

**Daaliyah, verbatim (Dec 16):**
> I reviewed your consolidated §12.199 recommendations. I agree with the rule-row architecture, the first-release capabilities, preserving R1, deferring automatic generation and maintaining commercial independence.
> However, I want the following concerns incorporated into Claude Code's assessment before we finalize the decisions.
> 1. Scheduling limits
> Challenge whether the proposed 500-date lifetime limit is necessary at all. Long-running organizers should not be forced to create replacement series simply because they have used Daali successfully for several years.
> Evaluate pagination, indexed queries and upcoming-occurrence limits as alternatives.
> Treat 60 occurrences per transaction, 60 upcoming occurrences and a 12-month booking horizon as proposed values, not approved requirements.
> Publishing benchmarks should include realistically configured events with tickets, sections and additional information, not only minimal event records.
> 2. Occurrence identity
> Distinguish permanent occurrence identity from scheduling uniqueness and rule association.
> Assess what happens when an organizer changes the date or start time of an existing occurrence that already has registrations.
> Existing event IDs, public links and registration associations must remain stable when an occurrence is legitimately rescheduled. Explain the implications for R4, R5 and future automatic generation.
> 3. Scheduling placement
> My preference is an optional Scheduling capability under "Add to your page," with a summary on Verify Details.
> Do not make scheduling a mandatory editor step for organizers creating one-time events.
> Validate this against the approved mockup and existing editor architecture.
> 4. Test preservation
> The statement that 78 scheduling tests need rewriting concerns me.
> Distinguish tests requiring input-structure changes from tests requiring approved behavioral changes and tests that can remain unchanged.
> Preserve existing behavioral guarantees, including daylight saving time, atomic publishing, rollback, overlap prevention and authorization. Do not weaken assertions to accommodate the new architecture.
> 5. Line endings
> I support the isolated restoration commit. The inspection of other files since December 8 should remain narrow and automated. No unrelated formatting changes are authorized.
> Please challenge these points independently and incorporate them into §12.199's report-only instructions where appropriate.
> I do not want another separate investigation round. Consolidate these questions into the assessment already planned.
> No scheduling implementation, migration preparation, database changes or R2 work is authorized. The isolated line-ending correction remains the only authorized source-file change.
> All standing restrictions remain unchanged.

**AGREED BY HER (rulings in principle, from her first sentence).** The rule-row architecture; the first-release capabilities (several weekdays, different times by weekday, hand-picked dates, with daily, weekly, biweekly and monthly retained); preserving R1; deferring automatic generation; commercial independence of the engine. Her stated preference on placement: an optional Scheduling capability under "Add to your page", with a summary on Verify Details, never a mandatory step for one-time events. The limits (60 per transaction, 60 upcoming, 12-month horizon) are proposed values only, not approved. The isolated line-endings correction is the only authorized source-file change.

**The design session's independent review of the five concerns.**
1. *Lifetime limit: she is right, and the design session withdraws the proposal.* The 500 figure in §12.199 had no basis beyond keeping lists bounded, and a cap is the wrong tool for that: dates that have passed cost nothing to keep if lists are paged and queries use an index on the series and its dates. A limit on upcoming dates already bounds what any one screen or action handles. A lifetime cap would punish exactly the organizers the product wants to keep.
2. *Occurrence identity: she is right, and §12.199 blurred three things.* A date's permanent identity is its event record: its id, its public link and its registrations. Scheduling uniqueness is a rule that stops the same slot being created twice. Rule association records which rule produced it. §12.199 proposed uniqueness by series, day and start time; if that were also the live date and time, rescheduling an occurrence would change the thing uniqueness is built on, and a later generator, finding the original slot empty, could create it again beside the moved one. The assessment must therefore separate the slot an occurrence was generated for, which should not change, from when the occurrence actually takes place, which the organizer may change.
3. *Placement: agreed.* It matches the design session's recommendation 12. The design session has not seen the approved mockup, so its validation rests with Claude Code and with her.
4. *Tests: her concern is fair, and the design session's statement was loose.* "78 tests rewritten" took Claude Code's count of R1's scheduling tests and assumed all would change; the design session had not read the tests. A test that feeds one rule and checks dates, flags, rollback or refusal needs at most its input reshaped; its assertions should not move. Only tests of the 2-to-12 limit, or of rules deliberately changed, would need new behaviour, each tied to an approved decision.
5. *Line endings: agreed.* A narrow automated check, with nothing reformatted.

**Effect.** The five concerns are folded into the one assessment already planned; no further investigation round. No scheduling implementation, migration preparation, database change or R2 work is authorized.

---

## 12.201 Line endings restored; the single scheduling assessment received; 26 decisions set out (Dec 16, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. Her rulings on the 26 decisions, her CI check on `085a8e1` and her answer on the Docker clock are not recorded here. No scheduling implementation, migration or database change was made.

**Reported by Claude Code.** Addendum synced through §12.200 after verifying its checksum (commit `fadde5f`).

*Part A, line endings.* Pushed as `085a8e105c4f3b76b2308a76d12b1650dd198641`, changing `src/domain/draftDetails.ts` only. Content identical once line endings are ignored; against the commit before R1 the diff shows only R1's real change, 154 lines added and 1 changed. The scripted check since December 8 found 40 line-ending changes in 37 files, most on December 9 before R1 (`6709c34` alone converted 24 files, including this one); the other 39 were left alone. Checks on `085a8e1`: guard passes, 290 files; typecheck passes; guard integration test 7 of 7; unit 1,514 passed, 0 failed; database suites, all 60 ran, 820 of 821 passed. The one failure is test B6 in "T1 email and cancellation", attributed to Docker's virtual machine clock, which runs about 8 seconds off the computer's and jumps: seven jumps forward and one 8.4-second step back in 70 seconds. A backward step between a confirmation and a cancellation queued milliseconds apart leaves the confirmation unsent. Its first explanation blamed the application's clock and was wrong; the report says so. The same clock serves her development database.

*Part B, the assessment's main findings.*
- No product code reads the series table. `publishSeries` only writes it; everything else reads the schedule from the draft. Moving rules into rows changes one writer and no readers.
- Occurrence identity: permanent identity is the event (its id, link, registrations), never changing; scheduling uniqueness is the slot it was made for, rule and day (`seriesRuleId` plus `slotDate`), never changing; when it happens is `startsAt` and `endsAt`, changeable by the organizer. Moving a published date already keeps its id, link and RSVPs, and the stored series day is not touched. Recommended: keep that day as the permanent slot, unique on (rule, slot day), not on series, day and start time; otherwise a moved date could be recreated beside itself. It names the same hazard for unticked dates and clock-change answers, which belong to slots. Gaps found today: nothing stops a moved date overlapping another date in the series or moving onto another date's day. R2 must show and sort dates by `startsAt`, never by the slot day.
- Publishing has a hard 5-second limit, from Prisma's default transaction setting inside `runCommand`. That limit, not 12, caps dates per publish. Measured on the test database with today's `publishSeries` unchanged: about 215 ms for 12 fully configured dates (4 paid ticket types, 4 sections, 3 VIP packages, long description and additional information, cover image, page look), about 17 ms per extra date, 8 sequential database calls per date. By estimate, 60 dates fit only if the production database is under about 3 ms away; about 26 at 10 ms. Inserting all dates in a few statements would make the cost nearly flat. It could not measure more than 12 dates or the production round trip without changing code or using a hosted database.
- 12 has no recorded basis: it started as a number in its own first plan (§12.152).
- Limits: no lifetime cap; 60 upcoming and a 12-month horizon reasonable; per publish by measurement; the database keeps "at least 2" plus a fixed technical backstop on "after N" (proposed 400).
- Tests: of R1's 78 scheduling tests, 56 stay unchanged, 13 change only input or fixture shape, 9 change behaviour, each tied to the limits or placement decision. R1 has no test that an overlap is refused, because its rules cannot produce one; the new design can, so it needs new tests.
- Placement: it does not have the approved scheduling mockup and did not reconstruct it. The editor's "Add to your page" chips already support a Scheduling step; a one-time event would simply lose R1's "Does this event repeat?" question.
- Old drafts: if a draft's repeat choice stopped validating it would silently publish as a single event; recommended to refuse it instead.
- Size: about 1,800 to 2,500 changed or new lines including tests; a migration of about 150 lines; several build sessions. Byte-identical: `publishEvent.ts`, `runCommand.ts`, `updateEvent.ts`, `setRepeat.ts`, `authorize.ts`, the publish and repeat routes, the Publish step, the live page, the applied R1 migration. Build order with gates: her rulings; a mockup of the Scheduling chip and step, the Verify Details summary and the long list, for her approval; the addendum and R1 scope revised; the migration written and rehearsed, for her yes; the engine; the commands with a realistic benchmark; the screens; full CI and evidence; R2 only after that.

*The 26 decisions (its section 10).* 1 to 16 as in §12.199, with these differences from the design session: decision 5, identity is the unchanging slot (rule, day) with the actual time separate; decision 6, the ending may be empty for a hand-picked-only schedule, a relaxation; decision 9, no lifetime limit, 60 upcoming, 12 months, per publish by measurement; decision 16 done. Additions: 17 rename `occurrenceDate` to `slotDate` while empty; 18 a database trigger refusing changes to a date's slot once set; 19 published rule rows never edited in place, with R5's "all upcoming" splitting the rule (otherwise store the slot's start time too); 20 R1's flat `repeat` shape stays valid on read and write; 21 a draft with an invalid `repeat` is refused at publish; 22 `publishSeries` inserts all dates in a few statements; 23 the same start time on two dates refused, and overlap refusal tested; 24 moving a date checked against overlap with its neighbours, in R5; 25 the upcoming count excludes cancelled and ended dates; 26 the Docker clock fault, to fix by restarting Docker Desktop with her approval, or leave.

**Verified by the design session (read-only; the design session cannot open the repo and cannot see GitHub CI).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-assess-200-2026-12-16\`: `SHA256SUMS.txt` hashes to `d984f5d0f052e1b19752681bb02e62bf8efed5dbf91a2aed85af99a08fb79785`; all 85 listed files check OK; no key, token, connection-password or hosted-project patterns.
- Line endings: the normalized comparison shows the file's content hash identical before and after once line endings are ignored, 783 of 783 lines with Windows endings after, 630 of 630 before R1, and the change against pre-R1 as 154 added and 1 changed. The file in the project folder now has Windows line endings on all 783 lines.
- `ASSESSMENT.md` read in its sections on occurrence identity, limits, rework and order, and the decisions table. The benchmark output holds the timed runs. The database clock samples record forward jumps of about 8 seconds. Test B6 is the one failing test in the local run.

**Design-session review.**
1. The assessment answers §12.199 and §12.200 and corrects the design session on occurrence identity: the unchanging slot (rule, day), with the actual time separate, is the right model. The design session's "series, day and start time" is withdrawn.
2. On decision 26 the design session disagrees with Claude Code, on the record. Restarting Docker Desktop was tried on Dec 14 and did not correct the clock (§12.182), and the development database did not come back by itself afterwards and had to be started by hand (§12.181), contrary to "its restart setting brings it back". Both are recorded as non-blocking infrastructure issues she chose to retain (§12.183). A restart is unlikely to fix it and has a known side effect.
3. The clock finding shows something beyond her computer: the email queue decides order from database timestamps, so a clock that steps backward can leave a queued message unsent. Production clocks rarely step, but the ordering should not depend on it. This belongs on the production readiness list beside the clock health check of §12.181.
4. Decision 19 changes the earlier picture of R6. If "all upcoming" works by ending one rule and starting another, "this and following" is the same mechanism, and R6 (rated large in §12.154) should be reassessed as small.
5. Decision 22 rewrites the part of `publishSeries` that creates dates. It is justified by the measurement, but it is the one place where working, tested behaviour is restructured; atomic publishing and rollback must be shown unchanged by the existing tests with their assertions untouched.
6. The per-publish value cannot be finalized on her computer, because the production database's distance is unknown and may not be measured from here. It should be a setting, benchmarked on the test database at the chosen size, and confirmed against production-like conditions before launch. Until R4's "Add more dates" exists, the per-publish value is also the most dates a host can have.
7. The 39 other line-ending changes remain. They are harmless to behaviour but bury real changes in review, as this one did. Normalizing them is a separate decision of hers and nothing is authorized.
8. Neither Claude Code nor the design session has the approved scheduling mockup. The build order's second gate depends on it.

---

## 12.202 Seven further points; the full 26-decision table with proposed rulings (Dec 16, 2026)

**Daaliyah, verbatim (Dec 16):**
> I reviewed §12.201 and agree with the overall direction. Before finalizing the ruling, please address these additional points:
> 1. Complete decision visibility
> Provide the full 26-decision table from ASSESSMENT.md, including Claude Code's recommendations and your proposed rulings. I do not want to approve decisions collectively by number without seeing their actual content. This is not a request for another investigation.
> 2. Occurrence identity and immutable rules
> I support separating the permanent scheduling slot from the actual occurrence date and time.
> However, uniqueness on (rule, slotDate) does not by itself prevent different rules from generating duplicate or overlapping sessions.
> Ensure the revised scope addresses cross-rule duplicate prevention, overlap validation, preservation of existing event IDs and registrations, and protection against deleting published rule rows referenced by occurrences.
> Confirm that the proposed database trigger does not interfere with legitimate rescheduling, cancellation or rule replacement.
> 3. Bulk publishing
> I support reducing database round trips without modifying runCommand.
> In addition to preserving the existing behavioral assertions, require a failure-injection test that demonstrates complete rollback if bulk occurrence creation fails partway through.
> Preserve event-specific links, ticket and section configurations, ownership, idempotency and all existing authorization guarantees.
> 4. Scheduling limits
> I support no lifetime limit, 60 upcoming occurrences and a 12-month booking horizon as initial settings.
> The upcoming-occurrence limit must also be enforced during Add more dates, including concurrent requests.
> Define the database technical backstop explicitly before migration approval. The per-publish limit remains subject to measurement and production-like validation.
> 5. Docker and email reliability
> I agree that Docker Desktop should not be restarted. Keep the local clock and restart behavior documented.
> Record email queue ordering under backward clock adjustments as a separate production-readiness concern. Report only; no implementation.
> The local database suite result remains 820/821 until a successful run is demonstrated. GitHub CI on 085a8e105c4f3b76b2308a76d12b1650dd198641 remains subject to my verification.
> 6. R6
> Reassess the technical size of "this and following," but do not automatically reduce its overall estimate without considering existing registrations, individual occurrence overrides and cancellation behavior.
> 7. Scope
> I agree that the next authorized work should be documentation only. Leave the Scheduling interface open until the approved mockup is supplied.
> Please consolidate these points into the final scheduling scope and decision table. No additional engineering investigation is requested unless an actual technical blocker is identified.
> No scheduling implementation, migration preparation, database changes, R2 work, Docker changes or unrelated formatting changes are authorized.
> All standing restrictions remain unchanged.

**Recorded now, as she directs.**
- Production readiness, a separate item: email queue ordering under backward clock adjustments. Report only; no implementation.
- The local database suite result on `085a8e1` stands as 820 of 821 until a successful run is demonstrated. GitHub CI on `085a8e105c4f3b76b2308a76d12b1650dd198641` remains subject to her verification.
- Docker Desktop is not restarted; the local clock and container restart behaviour stay documented (§12.183).
- Her support, stated: separating the permanent slot from the actual date and time; reducing database round trips without modifying `runCommand`; no lifetime limit, 60 upcoming occurrences and a 12-month booking horizon as initial settings; documentation only as the next authorized work, with the Scheduling interface left open until the approved mockup is supplied.

**The design session's review of points 2, 3, 4 and 6.**
- *Point 2.* She is right: uniqueness on rule and slot day guards one rule against itself, not two rules against each other. "Every Tuesday at 6 PM" and a hand-picked "Tue Jan 6 at 6 PM" would be two different slots for the same session. Two separate protections are needed. Exact duplicates across rules can be stopped by the database if each occurrence also stores, unchanging, the local start time of its slot, with uniqueness on series, slot day and slot start time. Overlaps that are not exact duplicates cannot be expressed as a simple uniqueness rule and belong to the planner and to the commands, checked while holding the series row, with tests. On the trigger: it must refuse changes only to the slot fields (rule, slot day, slot start time) and nothing else, so that changing when an occurrence happens, cancelling it, and adding rule rows are all unaffected. Rule replacement needs one thing stated plainly: "never edited in place" must still allow a rule to be ended at a date, which is a change to the rule row. Deleting a rule row that occurrences refer to should be refused by the database, as deleting a series with dates already is.
- *Point 3.* Agreed. The existing tests show rollback when a check refuses; they do not show it when creation itself breaks halfway. A failure-injection test is the right proof for the restructured path.
- *Point 4.* Agreed. Two "Add more dates" requests at once must not each count 59 and both add. The count and the inserts must happen under one lock on the series row. The backstop must be a stated number with a stated purpose before any migration is approved.
- *Point 6.* Agreed, and it corrects the design session. §12.201 said R6 "should be reassessed as small" on the strength of the shared mechanism alone. The mechanism is only part of it: dates after the split point that already have registrations, dates the host has individually edited, and cancelled dates each need a rule for what "this and following" does to them.

**THE 26 DECISIONS: Claude Code's recommendation (ASSESSMENT.md section 10) and the design session's proposed ruling.** Proposed rulings are proposals for her decision, not rulings.

| # | Decision | Claude Code recommends | Proposed ruling |
|---|---|---|---|
| 1 | One engine for repeating events and scheduling | Yes; R1 is it | Accept |
| 2 | Rule shape | Rows, now, one start time per row | Accept |
| 3 | Several weekdays | First release | Accept |
| 4 | Different times by weekday | First release, as several rule rows | Accept |
| 5 | Two sessions on one day | Supported in storage now; identity is the unchanging slot (rule, day); actual time separate | Accept, adding: the slot also stores its local start time, unchanging, so the database can refuse the same session created by two different rules; the first release's commands still refuse two sessions on one day |
| 6 | Hand-picked dates | First release, as "one date" rows; the ending may be empty for a hand-picked-only schedule (a relaxation) | Accept, the relaxation stated as such in the migration |
| 7 | "Every two weeks" and "after N dates" | Keep | Accept |
| 8 | "No end" | Later | Accept |
| 9 | Limits | No lifetime limit; 60 upcoming; 12-month horizon; per publish by measurement; the database keeps at least 2 plus a backstop | Accept as initial settings passed in, never read from billing. Per-publish set by measurement on realistically configured events and validated under production-like conditions before launch. The upcoming limit enforced in publishing and in "Add more dates", including concurrent requests, under one lock on the series row. The database backstop defined explicitly, number and purpose, before migration approval |
| 10 | Automatic generation | Later; no system actor now | Accept |
| 11 | Dates created when a public page is opened | No | Accept |
| 12 | Where scheduling is set | Optional Scheduling under "Add to your page", summary on Verify Details, time zone staying on Verify Details | Accept as direction; never a mandatory step for one-time events; screens left open until she supplies the approved mockup |
| 13 | Date preview and time zone | Keep, grouped by month, with "Show more" | Accept, subject to the mockup |
| 14 | Entitlement checks | Later, at the request boundary only | Accept |
| 15 | Flyer reading a stated schedule | Later; never through a command that is NEVER for AI | Accept |
| 16 | Line endings in draftDetails.ts | Done, 085a8e1 | Done; her CI verification pending; local database result 820 of 821 until a successful run is shown |
| 17 | Rename occurrenceDate to slotDate while empty | Yes | Accept |
| 18 | Database trigger refusing changes to a date's slot once set | Yes | Accept, limited to the slot fields only; the scope must show it does not interfere with rescheduling, cancellation or rule replacement, with a test for each |
| 19 | Published rule rows never edited in place; "all upcoming" splits the rule | Yes | Accept, clarified: a rule may be ended at a date; nothing else on it changes; a rule row that occurrences refer to cannot be deleted |
| 20 | R1's flat repeat shape stays valid on read and write | Yes | Accept |
| 21 | A draft with an invalid repeat is refused at publish, never published as a single event | Yes | Accept |
| 22 | publishSeries inserts all dates in a few statements | Yes, before raising the per-publish limit | Accept, without modifying runCommand; existing assertions untouched; plus a failure-injection test proving complete rollback when bulk creation fails partway; each date's own link, ticket and section configuration, ownership, idempotency and authorization preserved |
| 23 | The same start time on two dates refused; overlap refusal tested | Yes | Accept, covering dates produced by different rules as well as by one |
| 24 | Moving a date checked against overlap with its neighbours | In R5, not now | Accept; moving a date keeps its event id, link and registrations |
| 25 | The upcoming count excludes cancelled and ended dates | Yes | Accept |
| 26 | Docker clock | Restart Docker Desktop with approval, or leave | Do not restart; keep documented |

**Additional items for the scope, from her points.**
- A. Email queue ordering under backward clock adjustments: production readiness, report only.
- B. R6 "this and following": technical size reassessed, with existing registrations, individual occurrence overrides and cancellation behaviour considered before its estimate changes.
- C. The Scheduling interface stays open until the approved mockup is supplied.

**Status.** The table is the design session's proposal. No scheduling implementation, migration preparation, database change, R2 work, Docker change or unrelated formatting change is authorized.

---

## 12.203 Final scheduling scope received and reviewed; two gaps found before approval (Dec 16, 2026)

**Context.** Claude Code's report shows it received the note drafted after §12.202, in which Daaliyah accepts the "Proposed ruling" column of the 26-decision table for all 26 decisions, with its three additional items, and authorizes documentation only. Her acceptance reached the design session through that report.

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. Her approval of the scope is not recorded here. No code, migration, database or Docker change was made.

**Reported by Claude Code.** Addendum synced through §12.202 after verifying its checksum (commit `0b61eb7`). The scope, `SCHEDULING-SCOPE.md`, replaces `R1-SCOPE.md` and follows the §12.202 rulings; it found no technical blocker.
- Rules as rows: a new rules table with one start time per row; the forward migration listed item by item, 40 items, each marked addition, relaxation, removal, re-creation or keep. Two removals it draws attention to: one date per day of a series is no longer refused by the database, the commands hold it; "the first date is never skipped" cannot be checked on a rule row, so the planner and command hold it with R1's existing tests.
- Duplicates across rules: each date stores its slot (series, rule, day, start time), the start time held to its rule's by the database; uniqueness on series, day and start time refuses a weekly Tuesday 6 PM rule plus a hand-picked Tuesday Jan 6 at 6 PM.
- Overlaps: refused by the planner and the commands using actual times; two equal start times always refused, closing a gap R1 has today; "Add more dates" and moving a date in R5 both lock the series row first.
- The trigger guards only the four slot fields; rescheduling, cancelling and replacing a rule do not touch them, each with its own test.
- Rule rows are never edited, except that a rule can be ended at a date, which can only be set or moved earlier; a rule that dates refer to cannot be deleted.
- Bulk publishing: the same small number of database statements whatever the number of dates, `runCommand` unchanged; a failure-injection test breaks creation at three points and proves nothing is left behind; links, ticket and section setup, ownership, idempotency and authorization each mapped to a named mechanism and test.
- Limits: no lifetime limit, 60 upcoming, 12-month horizon, as settings never read from billing; a concurrency test for two "Add more dates" requests at once; the database backstop is 400 for "after N dates" (one session a day gives at most 366 dates in a year); per-publish measured at its build gate; production-like validation a readiness item.
- Tests: all 78 R1 tests listed by name (56 unchanged, 13 input-only, 9 behaviour, each tied to its decision); 12 new pure-code tests, 19 new database tests and a benchmark; and how it will prove no assertion was weakened.
- R6 not reduced: the shared mechanism is small, nine open questions remain, size stays medium to large.
- Production readiness: email queue ordering under a backward clock step as its own item, report only. Scheduling interface left open for her mockup.
- Corrections to its own earlier reports: `src/db/eventSeries.ts` will change by a few lines for decision 21, not stay byte-identical; and its statement that Docker's restart setting would bring her database back was wrong, as §12.181 and §12.182 show.
- Checks on `0b61eb7`: guard passes, 290 files; guard integration test 7 of 7. The local database result stays 820 of 821 on `085a8e1`; CI on `085a8e1` is hers to verify.
- It asks: does she approve the scope; and when "Add more dates" asks for more than the 60-date limit leaves room for, should it be refused outright with the room left shown (its recommendation) or add as many as fit?

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-scheduling-scope-202-2026-12-16\`: `SHA256SUMS.txt` hashes to `3202d2b21cf835673d6131c764489c21937cd785989dbb8b9d157466c713e84b`; all 8 listed files check OK; no key, token, connection-password or hosted-project patterns. `SCHEDULING-SCOPE.md` hashes to `03c23fc494b5db07cb8158e713c1115c0e5d07c76bef4c3e1a3ff448f340c6dd`, 55,843 bytes, 774 lines.
- Read in full by the design session: section 1 (the rules table and the 40-item migration table), section 2 (identity, duplicates and overlaps, the slot guard, immutable rules, deleting rules, automatic generation), section 4 (limits, concurrency, measurement, the backstop), section 6 (R6), sections 8 to 10 (interface, build order, open questions). Sections 3, 5 and 7 were read by their headings and summaries only.

**Design-session review.** The scope carries every §12.202 ruling and her four concerns on identity, bulk publishing, limits and R6. It names its relaxations and removals as such. Two gaps were found.
1. *Unticked dates after publishing.* The scope makes a published rule row unchangeable except for ending it, and keeps a rule's unticked dates and clock-change answers on that row. Both are fixed at publish. But "Add more dates" will, later, offer the host new dates to tick or untick, and may reach a clock-change night that was beyond the dates first published. The scope does not say where an unticked date or a clock-change answer goes when it is given after publishing. If it is not recorded, the next "Add more dates", or a future generator, would offer or create a date the host declined. The scope's own search for these terms shows no treatment of it. This must be settled before the migration is written, because it decides what the rule guard trigger allows.
2. *Series created by testing R1.* The scope's migration "refuses to run if any series row or series date exists", relying on there being 0 today. R1's "Does this event repeat?" question is live on localhost:3010. If she, or a test left behind, publishes a repeating event before that migration, it will refuse to run. The scope should say what happens then, and she should know not to publish a repeating event on localhost meanwhile unless that is intended.

**On the question asked.** Refusing an "Add more dates" request that exceeds the room left, and showing the room left, matches the all-or-nothing rule used everywhere else in publishing; the design session agrees with Claude Code's recommendation.

---

## 12.204 Both gaps agreed; schedule exceptions, migration safeguards and "Add more dates" to be incorporated into the scope revision (Dec 16, 2026)

**Daaliyah, verbatim (Dec 16):**
> I reviewed §12.203 and agree with both gaps you identified. Please incorporate the following recommendations into the existing scope revision.
> 1. Schedule exceptions
> Evaluate a separate schedule exceptions table rather than relaxing the immutability of published scheduling rules to accommodate post-publication decisions.
> Distinguish the original recurrence rule from subsequently recorded skipped dates and clock-change decisions.
> The proposed design must ensure:
>
> * Previously skipped dates are not silently offered or generated again.
> * Clock-change decisions remain associated with the correct scheduling slot.
> * Skipping an unpublished date is distinct from cancelling a published occurrence.
> * Cancelled occurrences are not automatically regenerated.
> * Restoring a previously skipped date, if supported, requires an explicit organizer action.
> * Concurrent Add more dates requests cannot create a date that another request has just excluded.
>
> Challenge whether a separate exceptions table is appropriate against the existing schema. Do not assume my proposed storage model is approved.
> 2. Migration safeguards
> I agree that the forward migration must refuse to proceed if unexpected existing series records are present.
> Require both a read-only preflight immediately before migration approval and a database-level check during migration.
> If existing series records are discovered, stop and present a preservation strategy for approval. No automatic deletion, resetting or modification of existing records.
> 3. Add more dates
> I agree with all-or-nothing behavior. Refuse requests exceeding the remaining upcoming-occurrence capacity, clearly show the number of dates that can still be added, and allow the organizer to revise their selection. No partial creation.
> Please incorporate these points into §12.203 rather than initiate another separate assessment.
> Once the two gaps are resolved, return the revised scheduling scope, checksum and concise change summary for final approval.
> No implementation, migration preparation, database changes, R2 work or Docker changes are authorized.
> All standing restrictions remain unchanged.

**RULED.**
- Both gaps in §12.203 are agreed and must be resolved in the scope revision.
- Migration safeguards: the forward migration refuses to proceed if unexpected existing series records are present, with BOTH a read-only preflight immediately before migration approval AND a database-level check during the migration. If existing series records are discovered: stop and present a preservation strategy for her approval; no automatic deletion, resetting or modification of existing records.
- "Add more dates": all or nothing. A request exceeding the remaining upcoming-occurrence capacity is refused, the number of dates that can still be added is clearly shown, and the organizer may revise the selection. No partial creation.

**TO BE EVALUATED, not approved.** A separate schedule exceptions table, in place of relaxing the immutability of published rules, with the six guarantees she lists.

**The design session's independent review of point 1.**
- A separate exceptions table is the cleaner fit with what has been ruled. It keeps the published rule exactly as the organizer set it, and records later decisions as separate facts with their own time and actor, which an append-only list on the rule row could not carry.
- One caution against creating the two-places problem again in a new form. The scope as written keeps the unticked dates and clock-change answers chosen BEFORE publishing on the rule row. If decisions made AFTER publishing go to an exceptions table, the same kind of fact would live in two places depending on when it was decided. The simpler model is one place for all of them: the rule row holds only the recurrence rule; every skipped slot and every clock-change decision, whenever made, is an exception keyed to its slot (rule and day). That removes two columns from the planned rule row, so it changes the migration table.
- The distinctions she asks for then fall out of the model. A skipped slot has an exception record and no event. A cancelled occurrence is an event that keeps its slot and its status. A slot that has either is never created again. Restoring a skipped date is a deliberate change to its exception record, best kept as a record that it was restored, not erased.
- What the database cannot do by a simple rule is guarantee across two tables that a slot is not both skipped and created. That, and the concurrency guarantee, rest on the series-row lock already in the scope: a request that records a skip and a request that adds dates must both take it first.
- A clock-change decision, once its date exists, is already embodied in that date's actual time. The record matters for dates not yet created and for explaining later why a date sits at an unusual time.

**Effect.** These points are incorporated into the existing scope revision; no separate assessment. No implementation, migration preparation, database change, R2 work or Docker change is authorized.

---

## 12.205 Revised scheduling scope received; both gaps closed; evidence verified (Dec 16, 2026)

**Status:** report received from Claude Code and evidence verified. Daaliyah pasted it with no ruling of her own. Her final approval of the scope, of the storage model and on "Restore this date" is not recorded here. No code, migration, database or Docker change was made.

**Reported by Claude Code.** Addendum synced through §12.204 after verifying its checksum (commit `86e781f`). Revised scope: `SCHEDULING-SCOPE.md`, SHA256 `a19aaf66f23f98e1fe7c57c4766a7410dcc48b64503f0b81c17260d9d6cdf6a9`. `CHANGES.md` lists what changed in 21 items; a full line diff against the previous version (`03c23fc4…`) shows 207 lines added, 25 removed, no reformatting. No technical blocker found. Guard passes, 290 files; guard integration test 7 of 7; her development database only read.
- *Gap 1, new section 2.7.* Recommendation, not yet approved: one schedule-exceptions table holding every unticked date and every clock-change answer, whether chosen before or after publishing, each row tied to its slot (rule and day) and recording who acted and when. Rule rows then hold only the recurrence rule. Before publishing, the choices stay in the draft as now; publishing turns each into an exceptions row, so after that there is one place. Alternatives compared and set aside: lists on the rule row that may only grow (break ruling 19, carry no actor or time, cannot record a restore); a table for after-publish decisions only (the same kind of fact in two places); skipped dates as event rows (one database rule would refuse "both skipped and created", but every existing page, list and email would see rows that are not events). Exception rows are never edited or deleted: restoring a date or changing an answer withdraws the old row and keeps it as history. A slot cannot be both skipped and created: the commands check under the series lock, and two database triggers refuse it even if a command gets it wrong. A guarantee recovered: the database can again refuse skipping the first date once a series is published. Each of her six guarantees has a mechanism and a named test, X1 to X6. The migration table has 49 items, was 40: nine added, one withdrawn.
- *Gap 2, new section 1.4.* "Unexpected" means any series row, any series date, or any draft holding a repeat choice. Her development database, read only: 0, 0 and 0. Check 1: a read-only count immediately before her approval is asked, a new build step G4a. Check 2: inside the migration, the three tables are locked and counted before anything changes; any count above 0 stops it with nothing changed. If anything is found: a preservation strategy comes to her (keep and convert, or keep and wait); nothing is deleted, reset or modified.
- *"Add more dates"*, as ruled: over capacity the request is refused whole and shows how many dates can still be added (for example "You can add 3 more dates. You picked 5."); the selection comes back to revise; nothing is partly created; test D20.
- It asks: does she approve the scope; does she approve the single schedule-exceptions table keyed to each slot as the storage model; should R4 include a "Restore this date" action (its recommendation), recording the restore and creating the date in one step, all or nothing, or does a skipped date stay skipped for good in the first release?

**Verified by the design session (read-only; the design session cannot open the repo).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-scheduling-scope-204-2026-12-16\`: `SHA256SUMS.txt` hashes to `37410d93000b95b8917e0d489fa0080ba272c1ce6a4919909337d5e0b119e158`; all 11 listed files check OK; no key, token, connection-password or hosted-project patterns.
- `SCHEDULING-SCOPE.md` hashes to `a19aaf66f23f98e1fe7c57c4766a7410dcc48b64503f0b81c17260d9d6cdf6a9` (83,386 bytes, 991 lines); `CHANGES.md` to `5a342421ee3e35b40c539a68402278f6ccde9eba444f3bdb86e811a23829e71d`.
- The "previous" file kept in the folder hashes to `03c23fc494b5db07cb8158e713c1115c0e5d07c76bef4c3e1a3ff448f340c6dd` and is identical to the version reviewed in §12.203, so the diff is against the right base. The diff file shows 207 added and 25 removed lines.
- The read-only count file shows series rows 0, series dates 0, drafts with a repeat 0.
- Read in full by the design session: `CHANGES.md`; new section 2.7 (options compared, the exceptions table, the six guarantees, the three triggers, the locks); new section 1.4 (migration safeguards). The rest of the scope was reviewed in §12.203 and is covered here through the change list and diff counts, not re-read line by line.

**Design-session review.**
1. Gap 1 is closed the way §12.204 asked: one place for every skip and clock-change answer once published, the rule row holding only the recurrence rule, each decision recorded with who and when, nothing erased. The four options are compared against the existing schema, and the recommended one is justified against the cheaper ones.
2. Gap 2 is closed as ruled: both checks, the definition of "unexpected", and a preservation strategy with no deletion, reset or change.
3. Cost to see clearly before approving: the design now has three tables and three database triggers where R1 has one table and none. Each trigger exists to make a ruled guarantee hold even if a command is wrong, and each has tests listed; but triggers act out of sight of the commands, so the tests that prove what each allows and refuses are part of what she is approving.
4. "Restore this date" is cheap under this model, because withdrawing a skip and creating its date is one small command using checks that already exist, and the alternative is that a host who unticks the wrong date can never get it back. It belongs to R4, so it does not enlarge the first build.
5. Remaining before anything is built: her approval of this scope; her GitHub CI check on `085a8e1`; the approved scheduling mockup, which neither Claude Code nor the design session has.

---

## 12.206 FINAL APPROVAL: scheduling architecture scope, storage model, "Restore this date"; acceptance conditions; assessment closed; proceed to G2 (Dec 16, 2026)

**Daaliyah, verbatim (Dec 16):**
> I reviewed §12.205 and support approving all three decisions:
>
> 1. SCHEDULING-SCOPE.md as the final scheduling architecture scope.
> 2. The single schedule-exceptions table as the storage model.
> 3. Restore this date as an R4 capability.
>
> Please record the following implementation acceptance conditions:
>
> * Historical exception records must be distinguishable from currently effective exceptions. Restored or withdrawn exceptions must not incorrectly prevent subsequent valid operations.
> * Restore this date must pass the same authorization, upcoming-occurrence limit, booking horizon, overlap, duplicate, clock-change and series eligibility checks as Add more dates.
> * If restoration fails, the existing skip remains effective and no occurrence is created.
> * Restoring a skipped unpublished date is not equivalent to reopening a cancelled published occurrence.
> * Database triggers must enforce narrowly defined integrity guarantees. Their permitted operations, prohibited operations and concurrency behavior must be tested.
>
> These are implementation acceptance conditions, not authorization to begin implementation or a request for another design investigation.
> I support closing the scheduling architecture assessment. Incorporate these conditions into the approval record and proceed to G2, the scheduling mockup.
> All §12.205 restrictions remain unchanged. No scheduling implementation, migration preparation, database changes or R2 work is authorized.

**APPROVAL RECORD.**
1. APPROVED as the final scheduling architecture scope: `SCHEDULING-SCOPE.md`, SHA256 `a19aaf66f23f98e1fe7c57c4766a7410dcc48b64503f0b81c17260d9d6cdf6a9` (83,386 bytes, 991 lines), in `C:\Users\dtate\daali-backups\m1a-scheduling-scope-204-2026-12-16\`, verified by the design session in §12.205. It replaces `R1-SCOPE.md`.
2. APPROVED as the storage model: the single schedule-exceptions table, keyed to each slot (option b of the scope's section 2.7).
3. APPROVED as an R4 capability: "Restore this date".
The rulings behind the scope are the 26 decisions of §12.202, with §12.204 (migration safeguards; "Add more dates" all or nothing).

**IMPLEMENTATION ACCEPTANCE CONDITIONS (binding on the build; her words above govern).**
- AC1. Historical exception records are distinguishable from currently effective exceptions. Restored or withdrawn exceptions must not incorrectly prevent subsequent valid operations.
- AC2. "Restore this date" passes the same authorization, upcoming-occurrence limit, booking horizon, overlap, duplicate, clock-change and series eligibility checks as "Add more dates".
- AC3. If restoration fails, the existing skip remains effective and no occurrence is created.
- AC4. Restoring a skipped unpublished date is not equivalent to reopening a cancelled published occurrence.
- AC5. Database triggers enforce narrowly defined integrity guarantees. Their permitted operations, prohibited operations and concurrency behaviour are tested.
These are acceptance conditions, not authorization to begin implementation and not a request for another design investigation.

**CLOSED.** The scheduling architecture assessment (§12.194 to §12.205) is closed.

**NEXT: G2, the scheduling mockup.** The Scheduling interface stays open until the mockup is approved (§12.202 item C; the scope's section 8).

**Standing, unchanged.** No scheduling implementation, migration preparation, database changes or R2 work is authorized. R1 (commit `11c85a3`) and the applied migration `20261215000000_daali_r1_event_series` are preserved. The local database suite result on `085a8e1` remains 820 of 821 until a successful run is demonstrated; GitHub CI on `085a8e105c4f3b76b2308a76d12b1650dd198641` remains subject to her verification. Docker Desktop is not restarted. No repeating event is to be published on localhost:3010 before the forward migration unless she intends it (the scope's section 1.4).

**Note by the design session on G2.** The scheduling mockup the earlier documents refer to was shown as pictures in another conversation of hers ("Subscription expiration rules", Dec 15), which the design session can find but whose pictures it cannot open. From that conversation's text it shows: Scheduling under "Add to your page"; choices of one-time, weekly, monthly and custom; "Which days?" day pills; a single Start time and End time; a start date and end date; and a schedule summary line; with no time zone and no list of dates. The rulings since then require changes to it: different times on different days; the date preview with tick boxes and clock-change flags, grouped by month with "Show more"; the time zone; "every two weeks" and "after N dates" kept; no "no end"; a one-line summary on Verify Details; long lists; and never a mandatory step for one-time events.

---

## 12.207 RECORD: approved scope committed unedited; AC1 to AC5 appendix; verified by the design session (Dec 16, 2026)

**Reported by Claude Code (Dec 16), documentation only, plain push:**
- `ba8d157`: addendum synced through §12.206 (repo copy hashes to `77cf1727…53d3`).
- `937742e`: `docs/daali-events/SCHEDULING-SCOPE.md`, exactly as approved.
- `565f958`: `docs/daali-events/SCHEDULING-SCOPE-acceptance-conditions.md`, the AC1 to AC5 appendix.
- Architecture guard passes on 290 files; its integration test passes 7 of 7; disposable test database removed afterwards. No code, migration, database or Docker change. Nothing written about placement or screens.

**Verified by the design session (read only; it cannot open the repository on GitHub or see GitHub CI).**
- Evidence folder `C:\Users\dtate\daali-backups\m1a-scope-commit-206-2026-12-16\`: `SHA256SUMS.txt` = `bb8d860d0f5b816ad52fbaf905ef4b8f8b6e80a49a8514f38987f00c73611fa4`; all 6 files check OK; no key or secret patterns; the one connection string shown is the disposable test database on localhost:55432 with its password masked.
- In the project folder on her computer: `SCHEDULING-SCOPE.md` hashes to `a19aaf66f23f98e1fe7c57c4766a7410dcc48b64503f0b81c17260d9d6cdf6a9` (the approved value); the appendix hashes to `b627aaaf4f3c27397d05fe2bd85b6f060591b11427a14732c2efb982024dde82`; the repo addendum hashes to `77cf1727a90895ebf4f5a547489218a6da07b7b7cdebc7f92086a216a18353d3`.
- The appendix was read. It does not edit the scope. It maps each condition to existing tests and names six tests to add at their gates: X9 (G4 and R4) and N13 (G5) for AC1; X10 (R4) for AC2; X11 (R4) for AC3; X12 (R4) for AC4; X13 (G4) for AC5. It states that every condition is partly covered and none fully, and that CI minimums rise to include the new tests with none skipped or excluded.

**Design session's reading.** The appendix stays within §12.206: it lists tests and designs nothing further. No ruling is needed. The appendix is a working document beside the approved scope, not part of it; the scope's approved checksum is unchanged.

**Standing, unchanged.** G2, the scheduling mockup, is next and is hers to supply or approve. No scheduling implementation, migration preparation, database changes or R2 work is authorized. Local database suites remain 820 of 821 as recorded; GitHub CI on `085a8e105c4f3b76b2308a76d12b1650dd198641` and on these three documentation commits remains subject to her verification.

---

## 12.208 G2: the scheduling mockup (Dec 18 direction, Dec 19 refinements); wordmark on localhost; move forward (Dec 16 to 19, 2026)

**Daaliyah, verbatim (Dec 16), on the starting point and on GitHub:**
> We already created scheduling mockups in my December 15 conversation titled "Subscription expiration rules." Your Commercial Model & Scheduling Assessment explicitly references both the weekly and monthly mockups.
> Those mockups are our design starting point.
> Please reconcile them with the approved SCHEDULING-SCOPE.md and its acceptance conditions.
> Retain the existing visual design and organizer experience. Change only what our subsequent product rulings require.
> Produce the revised desktop and mobile mockups for my G2 approval.
> If you no longer have access to the original images, tell me. Do not recreate the design from assumptions.
> Also, I have verified the GitHub commits.
> No code, migration or database changes are authorized.

**Daaliyah, verbatim (Dec 18), with a screenshot of a two-column Scheduling screen ("Schedule" beside "Your dates"):**
> i like this direction better.

**Daaliyah, verbatim (Dec 19), with pictures of the clock-change panel and the Review & publish screen:**
> I prefer the December 18 scheduling mockup. Preserve this visual direction. Do not redesign it.
> Before final G2 approval:
>
> * Demonstrate the fall-back clock-change scenario.
> * Demonstrate the replacement-date behavior when an organizer selects After N sessions and unticks a date.
> * Demonstrate initial scheduling limit and booking horizon validation.
> * Confirm that the date, time and time zone already entered in Verify Details carry into Scheduling.
> * Show what happens after Continue, using the existing editor navigation. Save the schedule and proceed to the next selected step without introducing a redundant review screen.
> * Include a compact, expandable scheduling summary on the existing Publish screen.
> * Step numbering must reflect the organizer's selected capabilities rather than a fixed number of steps.
>
> Preserve the approved scheduling scope. These are final mockup refinements only. No architecture reassessment, product code or database changes are authorized.

**Daaliyah, verbatim (Dec 19), on the wordmark drawn in the mockup:**
> what happened to Daali? whay was it changed?????

> Still not right. it was decided the dot over the I would be different!

**Daaliyah, verbatim (Dec 19):**
> it hasn't been fixed on the localhost. make sure it does. Let's move forward with the sheduling pages. i'm ready to finish

**THE G2 MOCKUP.**
- Design canvas (hers): "Daali Events · Scheduling (G2 mockup)", https://claude.ai/artifact/4GEjyx4etmovmDuH4UkFKa, page "New direction (Dec 18)": 16 desktop and 11 phone screens.
- Static copies for the build session: `C:\Users\dtate\Downloads\daali-scheduling-g2-mockup-dec19\` (27 HTML files, `README.md`, `SHA256SUMS.txt` = `446796215130031ad0a56616703082589faec2845e6cd35d6241850a2a18eed5`).
- The earlier version (Dec 16, from her two Dec 15 pictures) is kept on the canvas page "Earlier version (Dec 16)". It is superseded by her Dec 18 direction and is not the reference.

**What the mockup settles (each from a ruling or from her Dec 19 list).**
1. Layout: one Scheduling step, "When does your event happen?", with "Schedule" on the left and "Your dates" on the right; on a phone "Your dates" sits under "Schedule". Back and Continue at the foot.
2. Frequency choices: One time, Daily, Weekly, Every 2 weeks, Monthly, Custom dates. No "no end" (ruling 8).
3. Weekly: day squares; one session time, or "Different times for other days" giving one time per chosen day (rulings 3 to 5).
4. Ends: "After N sessions" or "On a date" (ruling 7).
5. Monthly: a day of the month or a weekday of the month; a month without that day is skipped, never moved.
6. Custom dates: hand-picked dates, each with its own time; at least 2; one session a day (rulings 5, 6).
7. "Your dates": every date with a tick box, grouped by month, "Show N more" for long lists; an unticked date stays listed as "Skipped" (ruling 13).
8. After N sessions with a date unticked: N are still created and the next date is marked as added. With "On a date", unticking makes one fewer (the scope's unchanged tests 15 and 16).
9. Limit: "After N" above 60 upcoming sessions is refused at the Ends field and Continue is off. Booking horizon: dates stop at 12 months with a note naming the last date, and Continue stays on (ruling 9; the scope's 4.1 and 5.3).
10. Clock change: the flagged date asks inside "Your dates" for a time (clocks forward) or which of the two (clocks back), or "Skip this date"; Continue is off until every flagged date is answered or skipped.
11. First open: the date, time and time zone from Verify Details are already filled in.
12. After Continue: the schedule is saved and the organizer goes to their next selected step, with a one-line confirmation and no review screen.
13. Publish: a compact Scheduling card (the rule, the time, the range and time zone) that opens to list every session, with "Publishing will create all N scheduled sessions."
14. Step numbering counts the steps the organizer selected, plus Publish. A one-time event with Scheduling not added never sees the step (ruling 12).
15. After publishing (R4, later gate): "Add more dates" with the room left, all or nothing; "Restore this date" on a skipped date (§12.204, §12.206).
16. The time zone is shown on the Scheduling step and in the Publish summary.

**Small calls made by the design session (hers to overrule).**
- (a) Scheduling sits directly after Verify Details in the step order. Her screenshot read "Step 3 of 5"; the mockup's example reads "Step 2 of 4".
- (b) The clocks-forward panel offers her three times plus "Another time", because the approved scope lets the organizer enter any time that exists that night.
- (c) The word is "sessions" on these screens, as in her screenshot.
- (d) Once a repeating schedule is set, Scheduling is the one place to change the date, time and schedule; Verify Details and Publish show the summary with a link to edit it. The time zone stays on Verify Details.
- (e) The build uses the app's existing colours, fonts and components. The mockup's blue was matched by eye to her screenshot; the build's "Daali blue" is `#1D4ED8`.
- (f) The next step after Continue and the rest of the Publish screen are not redrawn; they are the existing screens.

**CORRECTION by the design session (wordmark).** In the Dec 18 and first Dec 19 screens it drew the Daali wordmark wrongly, twice: first as typed text ("daali." with a full stop), then as the mark with an ordinary dotted "i". The approved wordmark is §12.73 (Dec 4): the custom "D", "aal", a dotless stem and a slash above it. All 27 screens now use the approved reference (`daali-desktop-designs-dec2\daali-wordmark-slash-i-SOURCE.html`). Nothing in the product was changed by the design session.

**FINDING (wordmark in the build).** The wordmark component in her project folder (`src/app/events/_components/chrome.tsx`, `DaaliMark`), read on Dec 19, draws the "D" followed by plain "aali" with the ordinary dot. The slash-i change was built on branch `feat/daali-wordmark-slash-i` (§12.75), whose pull request was authorized to open and not to merge. She confirms localhost does not show the approved wordmark and directs that it be fixed.

**RULED (her words above).**
- The Dec 18 visual direction is the scheduling design; it is not redesigned.
- The approved wordmark (§12.73) is to be on localhost.
- Move forward with the scheduling pages.
- GitHub commits verified by her (Dec 16); the design session cannot see GitHub.

**Standing, unchanged unless she says otherwise.** The scope's gates remain: the migration is rehearsed on the disposable test database only, and applying it to her development database needs the read-only preflight and her separate yes. `runCommand` is not modified. No production or hosted database contact. Docker Desktop is not restarted. Her drafts and published event are preserved. She should not publish a repeating event on localhost:3010 before the forward migration.

---

## 12.209 G2 continued: visuals before approval; Daali colour theme on every new or changed page; compact "Add to your page"; prompt for the build (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), with Gemini's "After (compact)" picture of the editor's left column and a capture of the column as built:**
> thes are words. once i see the visual I can approve or ask for changes. Add to your pages items are bulky. Gemini sent a modification

**Daaliyah, verbatim (Dec 19), with a capture of the editor on localhost:**
> I haven't sent Claude Code anything yet. I want to make sure any new pages created or updates still maintain have Daali color theme

**Daaliyah, verbatim (Dec 19):**
> right the prompt for claude code

**CORRECTION to §12.208.** §12.208 listed six "small calls" in words and gave a prompt before she had seen them drawn. Her ruling: she approves from visuals, not from words. The prompt in the design session's reply of that hour was not sent and is withdrawn. The mockup checksum given in §12.208 (`44679621…a18eed5`) is superseded by the one below.

**RULED (her words above).**
1. She approves or changes a design from what she sees. A decision described only in words is not approved.
2. Every new page and every update keeps the Daali colour theme.
3. The "Add to your page" items in the editor's left column are too bulky; the compact form is the direction.

**THE MOCKUP AS SENT TO THE BUILD.**
- Canvas (hers): "Daali Events · Scheduling (G2 mockup)", https://claude.ai/artifact/4GEjyx4etmovmDuH4UkFKa, page "New direction (Dec 18)", now 30 screens.
- Static copies: `C:\Users\dtate\Downloads\daali-scheduling-g2-mockup-dec19\` (30 HTML files, `README.md`, `SHA256SUMS.txt` = `3ae120ca8be80ed96077becb6c9edea9cfe97d656b3e65033d3fd776e7634ee8`). This replaces the earlier copies in the same folder.
- Changes since §12.208, layout unchanged:
  - All screens redrawn in the app's own theme, taken from `src/app/events/_components/chrome.tsx` in her project folder: page `#F3F2EE`, ink `#0F1419`, muted `#3B4450`, edges `#E2E0DA` and `#C9C6BE`, Daali blue `#1D4ED8`, Inter Tight, the wordmark of §12.73. The foot of each step shows the editor's own outlined "Back" and blue "Save and continue".
  - Three screens added (files `V4…`): the editor's left column in compact form, with Scheduling in "Add to your page" (not added; added and current; back on Verify Details); the Scheduling step beside that column, second in the step order; Verify Details once a schedule is set, where the date and time are one summary line with "Edit schedule" and the time zone stays.
  - The clocks-forward panel offers "Another time" beside her three times and "Skip this date".

**What the design session saw and did not see.** It viewed the Scheduling and Publish screens in the Daali theme. After that it made frames taller and kept the foot buttons on one line, and did not view them again. It could not view the three `V4` editor screens up close. She reviews on her own screen.

**Not drawn, left to the existing build.** The guest page preview column on the right of the editor is not in the mockup. Whether it stays visible on the Scheduling step is hers to rule; until she does, the build reports what fits and does not decide.

**Status.** She has asked for the prompt for the build. The scope's gates stand: the migration is rehearsed on the disposable test database only; her development database needs the read-only preflight and her separate yes. `runCommand` is not modified. No hosted or production database contact. Docker Desktop is not restarted. Her drafts and published event are preserved.

---

## 12.210 RECORD: wordmark on localhost; compact "Add to your page" built; scheduling stopped at G3 on a mockup conflict (Dec 19, 2026)

**Reported by Claude Code (Dec 19), plain push:**
- `9475916`: addendum synced through §12.209.
- `43fa8a1`, Part 1: the §12.73 wordmark on `feat/daali-events-slice-d1`, one commit, the component and a test. Pull request #12 (opened Dec 5 against `integration/daali-event`) is still open and was never merged; this branch was cut before it. PR #12 is untouched.
- `2757283`, Part 2: "Add to your page" as slim full-width rows with a tick or plus on the right and "N added" beside the heading. Items, order and behaviour unchanged. The rows use the editor's existing colours, so an added row's outline is Daali blue.
- Part 3: STOPPED at G3. The mockup's monthly screen ("A weekday of the month" with free Occurrence and Day lists) conflicts with the approved scope, where R1 ties the week and weekday to the start date and offers "last" or "fifth" only for a fifth weekday (§12.154 c); three tests the scope keeps unchanged rest on that. G3, G4, G4a and G5 not started. Her development database neither read nor written.
- Measured for her question: with the guest page preview showing, the editor's middle column is 650 px at every desktop width (the editor is capped at 1240 px); "Schedule" and "Your dates" side by side need about 936 to 988 px.
- Noted for later gates: the "up to 60 sessions" message assumes the per-publish limit is at least 60 (set by measurement at G6); the mockup's "Step 2 of 4" header and "Save & exit" link do not exist in the editor today.
- Checks on `2757283`: architecture guard passes (291 files), its integration test 7 of 7; unit suite 1,518 passed, 0 failed, 2 skipped; typecheck clean; exclusions file empty.
- One slip reported by it: a `git stash` was run by mistake, used to confirm the new test fails on the old wordmark, then restored and dropped; nothing lost.

**Verified by the design session (read only; it cannot open the repository on GitHub or see GitHub CI).**
- Evidence `C:\Users\dtate\daali-backups\m1a-g2-build-209-2026-12-19\`: `SHA256SUMS.txt` = `1a73973d8bf6961f4ee68cf372df59e1683cf2d5a4405bd6d15e0d505d7651eb`; all 89 files check OK; no key or secret patterns.
- Viewed: the wordmark after the change in the editor's top bar and on the dark guest page ("Powered by"): the "D", "aal", the dotless stem and the slash, as approved. The wordmark component in her project folder now carries the approved source's numbers.
- Viewed: "Add to your page" before and after on desktop and after on a phone: slim rows, added rows light blue with a Daali blue outline and tick, others white with a plus. It matches the compact direction and uses only existing colours.
- Viewed for the first time, from its renders: the design session's own editor screen for Scheduling.
- The repo addendum in her project folder hashes to `ed8ea8c4…2668`.

**CORRECTION by the design session (monthly screen).** The conflict is the mockup's, not the scope's. The two free lists, Occurrence and Day, were carried over from her Dec 15 picture without being checked against §12.154 c and the scope's unchanged tests. The monthly screens are redrawn: "Starts on" first, then two choices worded from that date ("The 9th of every month", "The second Saturday of every month"), with a line saying both come from the start date. This follows the approved scope and changes no test. It is drawn for her approval; it is not approved by this section.

**Drawn for her decision, not decided.**
- Scheduling in the editor, two ways: Option A, the guest page preview hidden on this step with "Schedule" and "Your dates" side by side; Option B, the preview kept with "Your dates" under "Schedule".
- The editor screens no longer draw "Save & exit" or "Step 2 of 4": the editor's own top bar and left column already show them.

**Open for her.** The monthly screen as redrawn; Option A or B; the compact rows as built; whether pull request #12 is closed as superseded.

**Standing, unchanged.** No scheduling work proceeds until she rules. All restrictions of §12.209 stand.

---

## 12.211 RULED: no guest page preview on the Scheduling step; preview stays after flyer upload; a flyer that names repeating days checks Scheduling but fills nothing in (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), on the design session's simplified drawing of a one-time class:**
> why doesn't it follow the event layout? It doesn't give the instructor the option to upload a flyer

**Daaliyah, verbatim (Dec 19), with a capture of Option A (the Scheduling step beside the left column, no preview):**
> this one. for multiple schedules, i don't think there should be a preview on the multiple days page. However the host should see a preview after the flyer is uploaded. If they flyer says Tuesdays and Saturdays, schedule should be checked but Daali shouldn't fill that in

**CORRECTION by the design session.** Its first drawing of a one-time class left out parts of her real Verify Details screen, including "View original flyer" and "Upload new flyer". A one-time event's editor is not changed by Scheduling in any way; the drawing was redrawn to match her localhost screen.

**RULED (her words above).**
1. On the Scheduling step the guest page preview is not shown. "Schedule" and "Your dates" sit side by side (Option A of §12.210).
2. The host still sees the guest page preview after a flyer is uploaded, as today. The preview is removed from the Scheduling step only.
3. When a flyer names repeating days (her example: "Tuesdays and Saturdays"), Scheduling is checked in "Add to your page". Daali does not fill the schedule in: no frequency, days or dates are set from the flyer.

**Design session's reading of ruling 3, for her to confirm or correct.**
- It changes earlier rulings in one respect. The scope's ruling 15 ("flyer reading a schedule: later, never through a NEVER command") and the earlier rule that a flyer does not create a repeat stay true for the schedule's content: nothing is filled in. What is new is that the flyer can cause the Scheduling capability to be added.
- It needs the flyer reading to recognise that a flyer names repeating days. That is a change to the extraction instructions and output, which needs her separate approval, is not tested against her 20 hands-on flyers, and makes no paid call in tests.
- It is not part of the scheduling build now waiting at G3. It is its own later piece, after the Scheduling step exists.
- Drawn for her, not approved: Verify Details after such a flyer, with Scheduling checked, the preview shown, and one line saying the flyer mentions the days and nothing was filled in; then the Scheduling step with nothing chosen, no dates, and "Save and continue" off until she chooses a schedule or removes Scheduling.

**Still open for her.** The monthly screen as redrawn (§12.210); the compact "Add to your page" rows as built (§12.210); the two flyer screens above.

**Standing, unchanged.** No scheduling work proceeds until she rules and a prompt is sent. No extraction instruction or prompt change is authorized. All restrictions of §12.209 stand.

---

## 12.212 CORRECTION by Daaliyah to §12.211 ruling 3: a flyer that lists days ticks those days; a one-time class does not get Scheduling (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19):**
> let me correct, if the flyer list days, Daali can check the days under the schedule task. If it is a one time class, schedule should not be selected

**RULED (replaces ruling 3 of §12.211; rulings 1 and 2 of §12.211 stand).**
- If the flyer lists days (her example: Tuesdays and Saturdays), Scheduling is added and Daali may tick those days on the Scheduling step.
- If the flyer is for a class that happens once, Scheduling is not selected.

**Design session's reading, for her to confirm or correct.**
- "Tick the days" is drawn as Frequency "Weekly" with the listed weekdays ticked, because the day squares only exist under a weekly schedule. The session time already comes from the flyer through Verify Details. The start date, when it ends, and therefore the dates themselves are left for the host; "Save and continue" is off until they are chosen. Verify Details carries one line saying what was ticked.
- This is reading a schedule from a flyer, which the scope's ruling 15 placed "later, never through a NEVER command". It stays a later piece: it needs her approval of a change to the extraction instructions and output, its own tests with no paid calls, no use of her 20 hands-on flyers, and the AI writing only through the draft-saving command it is already allowed.
- Not part of the scheduling build now waiting at G3.

**Drawn for her, not approved by this section:** the two "4 ·" screens on the canvas page "DECIDE HERE".

**Still open for her.** The monthly screen as redrawn; the compact rows as built; the two flyer screens.

---

## 12.213 G2 APPROVED: monthly screen, compact "Add to your page", flyer-days screens; build restarts at G3 (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), answering the three open items on the canvas page "DECIDE HERE":**
> 1 yes, 3 yes, 4 yes

**APPROVED (each from a screen she looked at).**
1. The monthly screen as redrawn (§12.210): "Starts on" first, then two choices worded from that date. It follows the approved scope and §12.154 c; no test changes.
2. Scheduling in the editor: Option A, no guest page preview on the Scheduling step (her ruling in §12.211).
3. The compact "Add to your page" rows as built in commit `2757283`, with the Daali blue outline on added rows.
4. The two flyer screens (§12.212): a flyer that lists days adds Scheduling and ticks those days as a weekly schedule; the start date, the ending and the dates are the host's; a one-time class does not get Scheduling. Approved as the design. Building it is a later piece and is NOT authorized by this section: it needs her approval of a change to the extraction instructions and output.

**G2 is complete.** The scheduling design is the canvas page "New direction (Dec 18)" as it stands, in the Daali theme.
- Static copies for the build: `C:\Users\dtate\Downloads\daali-scheduling-g2-mockup-dec19\` (34 HTML files, `README.md`, `SHA256SUMS.txt` = `9191c21a3c791f46d45c23e1184e9935a56d162178889859e13da779f25ecdbc`). This replaces the earlier copies and the checksum in §12.209.
- In those files: the top bar, "Save & exit" and "Step 2 of 4" line on the `V2` and `V3` screens are not part of the design; the editor's own top bar and left column are used. `V4EditorScheduling` is the approved placement. `V4OneTime…` shows that a one-time event's editor is unchanged, flyer buttons included. `V4Flyer…` is the later piece.

**What the design session saw.** It viewed the Scheduling and Publish screens in the Daali theme, the approved placement screen from the build session's render, and the build session's captures of the wordmark and the compact rows. It did not view the redrawn monthly screens, the one-time screens, the flyer screens or the "DECIDE HERE" page; she reviewed those on her own screen and approved.

**Not ruled.** Pull request #12 (the earlier wordmark branch) stays open; closing it is hers to decide.

**Standing, unchanged.** The scope's gates: the migration is rehearsed on the disposable test database only; her development database needs the read-only preflight and her separate yes. `runCommand` is not modified. No hosted or production database contact. No extraction instruction or prompt change. Docker Desktop is not restarted. Her drafts and published event are preserved. Every new page and update keeps the Daali theme.

---

## 12.214 RECORD: G3, G4 and G5 done; read-only preflight clean; stopped at G4a for her yes (Dec 19, 2026)

**Reported by Claude Code (Dec 19), plain push:**
- `c55983a`: addendum synced through §12.213. `9452d09`: G3 documents (the interface section as a new file beside the unchanged scope; notes for R4 and R5; readiness entries). `04e688e`: G4, the forward migration `20261219000000_daali_scheduling_rules`, written as the scope's section 1.3 lists it and kept in `prisma/pending/` as `.pending` files so nothing applies it. `a88239d`: G5, the pure date-calculation engine.
- G4 on the disposable test database only: all 44 migrations replay; the catalog read matches every item; D1 to D9, X1 to X4, X6, X7, X9 and X13 pass 21 of 21; switching off each trigger fails exactly the tests that depend on it; M1 to M4 refuse each kind of unexpected record with nothing changed, and an injected fault rolls everything back. One defect caught and fixed in rehearsal (the relaxed ending check let a row with no ending but a count through); first-run results kept.
- G4a, her development database, read only: 0 series rows, 0 series dates, 0 drafts holding a repeat, 43 migrations applied. The migration was not applied.
- G5: tests N1 to N13 (64 tests) pass; for 16 of R1's scenarios the new engine plans what R1 plans; the assertion ledger shows all 78 R1 tests unchanged against `085a8e1`.
- Deviation it reports from the scope's G5 line: R1's date code, its 12-date limit and R1's tests stay untouched until G6, so R1's live publishing is not broken before the migration and commands exist. The scope's 13 input-shape and 9 behaviour test changes therefore happen at G6.
- Two points recorded, not stopped on: at G7 the one-time editor will differ from today in exactly two ways (a "Scheduling" row, not added, in "Add to your page"; R1's "Does this event repeat?" leaving Verify Details); the mockup's Publish frame is not the editor's real Publish step, which stays, with only the Scheduling card added.
- Its finding on applying the migration: it cannot go onto her development database by itself. Today's app reads whole event rows when cancelling or closing an event, attaching or replacing a flyer, and publishing a repeating event, and those would fail on localhost:3010 against the renamed column. It proposes one step at G6: the migration with its schema, the regenerated client and the matching code, never the migration alone.
- Checks: architecture guard OK (296 files); its integration test 7 of 7; unit suite 1,582 passed, 0 failed, 2 skipped; typecheck clean; database coverage 60 of 60; exclusions file empty. No stash, Docker not restarted, PR #12 untouched.

**Verified by the design session (read only; it cannot open the repository on GitHub or see GitHub CI).**
- Evidence `C:\Users\dtate\daali-backups\m1a-scheduling-g3-g5-213-2026-12-19\`: `SHA256SUMS.txt` = `c200ea4c02bf5158c46d89e6204b1bd0b79f3aec46a059666ad10fe66a723e74`; all 79 files check OK; no key patterns; the only connection string is the disposable test database on localhost:55432 with its password masked; no hosted project name appears.
- The preflight output: run inside a transaction marked read only, on `daali_dev` in the local container; the three counts are 0; latest applied migration `20261215000000_daali_r1_event_series`; 43 applied.
- The pending migration (501 lines, SHA256 `8ccd0f882278ee81972f707bf30a70ab4ea5857863a0b7d636f00e21c57e74be`): it opens with the refusal check for unexpected records; the columns and constraints it drops are on the series table, which holds 0 rows; it contains no DELETE, TRUNCATE or UPDATE of her data; it ends with the containment checks.
- Test outputs: G4 21 of 21; each deliberate trigger break fails; guard test 7 of 7; unit 1,582 passed.
- In her project folder: the approved scope still hashes to `a19aaf66…f6a9`; the migrations folder still ends at `20261215000000_daali_r1_event_series`; the new migration is only under `prisma/pending/`; the repo addendum hashes to `15c71602…6b8d`.

**Design session's reading.**
- Stopping at G4a was correct, and so is its finding: the migration renames a column the running app still reads, so applying it alone would break localhost:3010. Applying it together with the code that matches it is the safer order. This changes the scope's sequence (migration first, then G5 and G6) but not its safeguards.
- The G5 deviation is sound for the same reason and loses nothing: the 22 test changes move to G6 and are still shown against the ledger.
- The two differences on the one-time editor are expected and are what she approved: Scheduling offered, and the old repeat question gone.
- Recommended, hers to rule: YES to the migration, applied only as one step at G6 with the schema, client and matching code; that combined step rehearsed on the disposable test database first; immediately before applying: a verified backup, containment before and after, her records fingerprinted, the preflight re-run; stop on anything unexpected with no retry or repair. G6 then reports the benchmark numbers for her per-publish value. Screens (G7) stay unauthorized.

**Awaiting her.** Her yes or no on the migration; her GitHub CI verification on `c55983a`, `9452d09`, `04e688e` and `a88239d`.

---

## 12.215 RECORD: her yes was pasted; G6 built; the apply to her development database STOPPED on two drafts her terms did not name (Dec 19, 2026)

**Her yes.** She pasted the design session's text of §12.214's reply to Claude Code: YES to applying migration `20261219000000_daali_scheduling_rules` (pending file SHA256 `8ccd0f88…74be`) to `daali-dev-db` on five terms (one step at G6 with schema, client and code; rehearsed on the test database first; backup, containment, fingerprint and preflight immediately before; after-checks with "my 3 drafts and 1 published event identical"; stop on anything unexpected), with G6 authorized and GitHub CI on `c55983a`, `9452d09`, `04e688e` and `a88239d` verified by her. The design session did not receive her words separately; this is recorded from Claude Code's report.

**Reported by Claude Code (Dec 19), plain push:** `7d9b52c` (addendum synced through §12.214); `66325a7` (G6).
- STOPPED before touching her development database. Term 3's checks passed immediately before applying (backup matched and readable; containment PASS; preflight 0, 0, 0; 43 migrations), but the fingerprint found 5 drafts where term 4 names 3. Her three drafts and her published event are unchanged. The two others were created by a signed-in organizer through the app: an unnamed draft made by hand on Dec 16 at 23:23 UTC, and a "WEST VILLAGE Winter Bar Fest" draft from a flyer upload on Dec 18 at 16:31 UTC. Nothing was applied; her database was only read; a backup file was written outside it; localhost:3010 was not stopped.
- Rehearsal of the combined step on the disposable test database, from a fresh replay of 43 migrations seeded like her database: before-checks pass; only the 44th migration applied; after-checks pass with an identical records fingerprint; the published page opens, cancelling works, flyer replacement tests pass 11 of 11; all 62 database suites and CI's gate, 851 of 851.
- G6: publishing creates all dates in a fixed number of statements, `runCommand` unchanged. Refused at publish: a repeat that cannot be read, and an old-style repeat that the 12-month limit would shorten (the old picker cannot show that limit, and publishing must not create fewer dates than it showed). D6/D7, D10 to D15, X8 and the failure-injection test pass; D12 breaks the publish at three points and each rolls back completely. Ledger against `085a8e1`: 9 shape-only and 7 behaviour changes, none weakened, unlisted or removed. Moved to G7: 4 picker shape changes and 2 decision-12 behaviour tests. Unit suite 1,584 tests: 1,581 passed, 0 failed, 3 skipped. Typecheck clean; guard OK; exclusions file empty.
- Benchmark (not chosen): each publish sends the same 30 statements whatever the number of dates. A fully set-up event, locally: 12 dates 116 ms; 30 dates 258 ms; 60 dates 346 ms. By its estimate 60 dates would take about 0.93 s with the database 20 ms away, against a 2.5 s target. The real production distance is not measured.
- Its three questions: whether the two drafts are hers and the apply may proceed with 5 drafts and 1 published event kept identical; whether it may stop and restart localhost:3010 for the step, as in R1's apply (§12.193); her per-publish value.

**Verified by the design session (read only; it cannot open the repository on GitHub or see GitHub CI).**
- Evidence `C:\Users\dtate\daali-backups\m1a-scheduling-g6-214-2026-12-19\`: `SHA256SUMS.txt` = `857ebd5e529ddd75e2106fca5d2b184d5527f2657e1523ae4b95efccda553ec5`; all 139 files check OK; no key patterns and no hosted project name in the files it scanned. It did not open the database backup (`dev-apply\step-before\daali_dev-pre-scheduling-20261219T233546Z.dump`), which holds her data.
- The before-apply files: containment run in `--catalog-only` mode against `localhost:55433/daali_dev`; the preflight inside a read-only transaction, three counts 0; the fingerprint lists 5 drafts (two with no name, one stand-in, two "WEST VILLAGE Winter Bar Fest", one of them tied to the published event) and 1 published event, 0 registrations.
- The benchmark output shows a constant statement count per configuration as the number of dates rises.

**Design session's reading.**
- Stopping was right. Her terms named a count; the database did not match it; the rule is to stop and ask, not to decide the records are hers.
- The two drafts are consistent with her own use: her Dec 19 capture of the editor on localhost shows a "WEST VILLAGE Winter Bar Fest" draft on Verify Details. Only she can confirm.
- Stopping and restarting localhost:3010 for the step has precedent (§12.193) and a real cause (a running server keeps the old database client in memory). It conflicts with "Keep localhost:3010 running" only for the minutes of the step.
- Per-publish value: 60 is the natural choice. It equals the upcoming limit, so an organizer is never told one number by the screen and another by publishing, and 60 dates measured 346 ms locally. It stays a production-readiness item until measured against the real production distance (the scope's 7.2).
- The new refusal of an old-style repeat that the horizon would shorten is consistent with the rulings: nothing is created that the organizer was not shown.

**Awaiting her.** Her answers to the three questions; her GitHub CI verification on `7d9b52c` and `66325a7`.

---

## 12.216 RULED: the two extra drafts are to be deleted before the migration is applied (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), on Claude Code's question about the two drafts her terms did not name:**
> if i was not logged in, then all drafts should be removed

**Asked by the design session,** because Claude Code reports both drafts were created while signed in, so a "not logged in" rule would not remove them: "What should happen to drafts before the migration is applied?" with four choices (keep all 5; report signed-out drafts; delete signed-out drafts; delete the 2 extra drafts).

**Her answer:** "Delete the 2 extra drafts".

**RULED.**
- The two drafts created on Dec 16 at 23:23 UTC (unnamed, made by hand) and Dec 18 at 16:31 UTC ("WEST VILLAGE Winter Bar Fest", from a flyer upload) are to be deleted before the scheduling migration is applied. In the before-apply fingerprint of §12.215 they are the two newest draft ids, `cmxqrad8s002qtsp8hy307o0z` and `cmxt7gdq8002vtsp81p41q1c2`.
- Her records after that are the three drafts and one published event her earlier terms named. Those terms then stand as written.

**How, as recommended by the design session (hers to overrule).** She deletes the two drafts herself in the app, from each draft's "Draft options". Reasons: deleting a draft is classified "never for AI" (§12.177); there is no developer actor to record a deletion honestly under; and it keeps every write to her data inside the product's own command, by its owner. Claude Code then confirms, read only, that exactly those two are gone and the other three drafts and the published event are identical, before it applies anything.

**Noted.** Deleting the flyer draft leaves its uploaded image in storage; orphan-image cleanup is deferred (H-018). Her earlier point, that drafts made while signed out should be removed, is the existing rule for anonymous drafts, whose expiry job is built and deliberately not scheduled until deployment preparation (§12.42); it is not changed here.

---

## 12.217 RECORD: apply stopped again, the two drafts were not deleted; Claude Code moved her working folder to G6 early (Dec 19, 2026)

**Reported by Claude Code (Dec 19):** `8fd915a` (addendum synced through §12.216).
- STOPPED at her read-only check. Both drafts are still in her development database: `cmxqrad8s002qtsp8hy307o0z` (last changed Dec 18 16:30 UTC) and `cmxt7gdq8002vtsp81p41q1c2` (last changed Dec 18 16:31 UTC). Her other three drafts, the published event, its address and its ticket types match the Dec 19 fingerprint line for line. Nothing was applied, deleted or repaired; localhost:3010 was not stopped.
- A mistake it reports: a command meant only to check whether her folder could fast-forward actually did it, moving her working folder to `66325a7` (G6) at about 23:45 UTC with localhost:3010 running, before the safeguards and before stopping the server. Not undone, under her no-undo rule. Her folder is now at `8fd915a`. It checked: her database unchanged; the shared Prisma client still the old one; `/events` and her published page answer 200. Until the apply, publishing a repeating event on localhost would fail and write nothing.
- The architecture guard passes (298 files). Its integration test failed 3 of 7 in her folder, each from the old Prisma client looking for `occurrenceDate` on a fresh test database; the same test passed 7 of 7 in the G6 rehearsal. It expects this to clear when the apply step regenerates the client.
- Her per-publish value of 60 is not in the code yet; it goes in with the apply step.

**Verified by the design session (read only; it cannot see GitHub).** Evidence `C:\Users\dtate\daali-backups\m1a-scheduling-apply-216-2026-12-19\`: `SHA256SUMS.txt` = `ab9833756bf4a69b2fac6c5b72714865263d2d78669cf8fdf5a60cf700d235c3`; all files check OK; no key patterns. In her project folder the migrations directory now contains `20261219000000_daali_scheduling_rules`, which confirms the folder was moved forward.

**Design session's reading.**
- Stopping was right again. The prompt of §12.216 was pasted before the two drafts were deleted, or the deletes did not complete.
- The early fast-forward is a real departure from the authorized order: for now localhost runs G6 code against a database and client that have not been migrated. No data was changed and the exposed failure writes nothing, so the safest course is to finish the authorized step soon, not to undo. The integration test of the guard must pass 7 of 7 after the apply; 3 of 7 is not accepted as a final state.
- Because the migration file is now in her migrations folder, any command that brings her development database up to date would apply it without the safeguards. Nothing of that kind is to be run by anyone until the authorized step.

**Awaiting her.** The two drafts deleted in the app; then her word to Claude Code to check again and apply.

---

## 12.218 RULED: Claude Code deletes the two extra drafts; she is not to be given the task (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19):**
> I said before to delete the drafts. I shouldn't have do anything

**CORRECTION by the design session.** In §12.216 she ruled "Delete the 2 extra drafts". The design session then recommended that she delete them herself and wrote the prompt that way. That turned her ruling into a task for her, and the apply stopped a second time because the drafts were still there. Her ruling was an instruction to have them deleted, and it stands as she gave it.

**RULED.**
- Claude Code deletes the two drafts `cmxqrad8s002qtsp8hy307o0z` (unnamed, Dec 16) and `cmxt7gdq8002vtsp81p41q1c2` ("WEST VILLAGE Winter Bar Fest", Dec 18) from her development database, on her explicit written authorization here. This is the explicit authorization her standing rule requires before her data is deleted. It covers those two drafts and nothing else.
- Then the scheduling migration is applied on the terms already set (§12.214 to §12.217), with her records being 3 drafts and 1 published event.

**Conditions set by the design session (hers to overrule).**
- The deletion goes through the product's existing delete-draft command, so the draft and its flyer are removed the way the app removes them. No hand-written SQL delete.
- The "never for AI" classification of that command (§12.177) is not changed, weakened or bypassed in code. This is a one-time developer action on the owner's written instruction, not an AI actor inside the product, and the evidence says so plainly: who ran it, when, on which two ids, under this section.
- A verified backup first; the fingerprint before and after, showing exactly those two drafts gone and every other line identical.
- If the command cannot be run without changing code, bypassing a check or touching anything else: stop and report.

---

## 12.219 RECORD: the two drafts deleted; scheduling migration applied to her development database; per-publish value 60 (Dec 19, 2026)

**Her instruction.** She pasted the design session's text of §12.218's reply: explicit authorization to delete drafts `cmxqrad8s002qtsp8hy307o0z` and `cmxt7gdq8002vtsp81p41q1c2` and nothing else; then apply the migration on the terms of §12.216 and §12.217; per-publish value 60; the guard's integration test must pass 7 of 7.

**Reported by Claude Code (Dec 19, 7:03 to 7:05 PM Eastern), plain push:** `4a36592` (addendum synced through §12.218); `c25b62d` (final).
- Deletion: a fresh verified backup first. Only the two named drafts, at 00:03 UTC on Dec 20, with the product's `deleteDraft` command, unchanged; no code changed, no check bypassed, the "never for AI" classification untouched. The command has no developer actor, so it was called with her user id as a human organizer, and it checked ownership itself; the evidence states this. Removed with them: the Dec 18 draft's own flyer file, 2 ticket-setting rows and 1 page-look row. Her published event's flyer is untouched.
- Migration: file matched `8ccd0f88…74be`; fresh verified backup; containment `--catalog-only` passed; preflight 0, 0, 0. localhost:3010 down at 00:04:36 UTC and back at 00:05:18 UTC (about 42 seconds). Only `20261219000000_daali_scheduling_rules` applied, once; client regenerated; per-publish value 60 put in as a setting never read from billing, kept on the readiness list.
- After: containment passed; 44 migrations, none unfinished; fingerprint identical (3 drafts, 1 published event); new scheduling tables empty; localhost 200 and her published page opens.
- Checks: architecture guard OK; its integration test 7 of 7 on a fresh test database; G6 suite 9 of 9; R1 suite 15 of 15; typecheck clean; scheduling unit tests 127 of 127. No migrate resolve, no change to migration history, no stash, no Docker restart, no hosted database. PR #12 untouched. G7, R2, R4 to R6 and the flyer-days piece not started. The early fast-forward of §12.217 was not undone; her folder is at `c25b62d` with nothing uncommitted.

**Verified by the design session (read only; it cannot open the repository on GitHub or see GitHub CI).**
- Evidence `C:\Users\dtate\daali-backups\m1a-scheduling-apply-218-2026-12-19\`: `SHA256SUMS.txt` = `91195d0b486673fdb45b99f89dd53cdac35e633ab6d4b47ccafe547ce11d319d`; all 38 files check OK; no key patterns or hosted project names in the text files. It did not open the two database backups.
- The deletion statement (`2-delete\ATTESTATION.md`) says who ran it, when, which two ids, where (the local container and the local flyer folder), how, and the actor given. The fingerprint difference shows exactly the two draft lines and one page-look line gone, drafts 5 to 3, every other line identical.
- After the apply: the fingerprint lists her three drafts and her published event with the same row hashes as on Dec 19; 44 migrations, latest `20261219000000_daali_scheduling_rules`, 0 unfinished; series, rules and exceptions tables at 0 rows. The applied migration file hashes to `8ccd0f882278ee81972f707bf30a70ab4ea5857863a0b7d636f00e21c57e74be`. The step log shows localhost:3010 stopped, the single migration applied, the client generated, and three files changed for the per-publish setting.
- Test outputs: guard integration test 7 of 7; G6 9 of 9; R1 15 of 15.

**Design session's reading.**
- The step is complete and within her authorization. The code, the client and the database agree again, which closes the mismatch left by the early fast-forward of §12.217.
- The deletion was recorded honestly: it names Claude Code as the one who ran it and says the command was given her identity because no developer actor exists. That is the same gap as the open actor-attribution item (rule 9); it is noted, not hidden.
- Not shown this round: the full unit suite (only the 127 scheduling unit tests were run) and the full database suites after the apply. They are owed at the next round before any further phase is accepted.
- R1's "Does this event repeat?" is still on Verify Details until G7. A repeating event published through it now creates dates under the new engine, within the limits it can show.

**Standing.** G6 and the migration are done. G7 (screens), G8, R2, R4, R5, R6 and the flyer-days piece are not authorized. GitHub CI on `4a36592` and `c25b62d` is hers to verify.

---

## 12.220 RULED: G7 authorized with three acceptance clarifications; administrative use of her organizer identity is not a standing workaround (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19):**
> I support the proposed §12.219 G7 instructions, with three clarifications:
>
> 1. Actor identity: The two draft deletions were specifically authorized. However, executing administrative operations under my organizer identity must not become a standard development workaround. Document this limitation and require my explicit authorization before repeating such an operation. No authentication redesign is authorized.
> 2. Scheduling interaction acceptance: In addition to the requested visual captures, verify that:
>    * Save and continue preserves the schedule.
>    * Navigating backward and forward retains selected weekdays, times, dates and exceptions.
>    * Leaving and resuming a draft restores its saved schedule.
>    * Edit schedule opens the existing configuration rather than resetting it.
>    * Unresolved clock-change conflicts prevent continuing.
>    * Changes to dependent event details trigger the approved schedule revalidation behavior.
> 3. Visual fidelity: Preserve the approved December 19 mockup and existing Daali editor components. Do not introduce redundant review screens, new branding, fixed step numbering or additional configuration options.
>
> These are G7 acceptance clarifications, not new features or an architecture reassessment.
> All §12.219 implementation boundaries, regression testing requirements and approval gates remain unchanged.

**RULED.**
- G7 (the Scheduling screens) is authorized on the instructions the design session proposed with §12.219, with the three clarifications above as acceptance conditions.
- STANDING RULE, new: running an administrative or developer operation under her organizer identity is not a development workaround. The Dec 19 deletions (§12.218, §12.219) were a specific authorization and set no precedent. Any repeat needs her explicit authorization each time. The limitation is to be documented. No authentication redesign is authorized.

**G7 acceptance conditions, numbered for the record (her words govern).**
- AC6. "Save and continue" preserves the schedule.
- AC7. Navigating backward and forward retains the selected weekdays, times, dates and exceptions.
- AC8. Leaving and resuming a draft restores its saved schedule.
- AC9. "Edit schedule" opens the existing configuration; it does not reset it.
- AC10. An unresolved clock-change conflict prevents continuing.
- AC11. A change to an event detail the schedule depends on triggers the approved schedule revalidation behaviour.
- AC12. Visual fidelity: the approved Dec 19 mockup and the existing Daali editor components; no redundant review screen, no new branding, no fixed step numbering, no additional configuration options.

**Design session's note on AC11 (a challenge, for her and the build).** "The approved revalidation behaviour" is defined in parts, not as one statement: the planner recalculates the dates from the rule; a clock-change answer belongs to its slot and a date on a clock-change night must be answered or skipped before continuing (§12.155; the scope's 2.7); the time zone is set on Verify Details and the schedule uses it (§12.208, §12.213). What is not written down is what happens to dates the organizer has already unticked, and to clock-change answers already given, when the start date, the session time or the time zone is changed afterwards. The build is to state which behaviour the approved scope and R1's unchanged tests already fix, verify exactly that, and report any case they do not fix. It is not to invent a rule.

---

## 12.221 RECORD: G7 built, the Scheduling screens; five decisions returned to her (Dec 19 to 20, 2026)

**Reported by Claude Code, plain push:** `c2925b519655cde7d366b08558c733dd6e908a0a` on `feat/daali-events-slice-d1` (`e9810a6..c2925b5`); it fast-forwarded her folder to that commit.
- Before any new work, on the migrated state: unit suite 1,584 tests, 1,581 passed, 0 failed, 3 skipped; database suites 851 passed, 0 failed.
- After the build: typecheck clean; unit suite 1,603 tests, 1,600 passed, 0 failed, the same 3 skipped; architecture guard and its tests pass; database suites on a fresh replay of all 44 migrations 856 passed, 0 failed, 0 skipped (851 plus 5 new G7 tests, in CI with a minimum of 5); `ci-db-exclusions.txt` empty.
- Her standing rule of §12.220 is in the repo as item 5 of `open-engineering-items.md`. Nothing ran under her identity this round.
- One-time events: the before-and-after comparison shows exactly the two expected differences (the "Scheduling" row, not added; R1's repeat question gone), for a hand-built draft and a flyer draft, on every step; flyer buttons and the published guest page unchanged.
- The 4 shape tests and 2 decision-12 tests moved over; ledger 0 unlisted, 0 removed, none weakened.
- AC6 to AC11: a scripted browser run passed all 31 checks. The repo has no UI test harness, so the script stays with the evidence; the logic behind each check has repo tests.
- Visual: only existing colours and the editor's own fields, labels and cards. Where the mockup used a colour the app lacks (the amber clock-change panel, the limit red) it used the editor's existing warning style; each swap is listed in its report.
- Its five decisions for her: (1) confirm `events.setSchedule` as never for AI, as `events.setRepeat` is (§12.187); (2) confirm the Scheduling card on Publish sits below the unfinished items and above "Choose your page address"; (3) AC11 has two cases no ruling covers: today an unticked date, or a clock-change answer, stays tied to its date when the start date, time or zone changes afterwards, so an answer given for one clock time can still settle that date after the time moves; tests marked "NOT RULED" record this; (4) for AC7 it made the "Different times for other days" switch keep unticked dates and clock-change answers, after its first browser run showed a skipped date coming back ticked (its script had recorded that check as passing without testing it; fixed); (5) two places use two fields where the mockup draws one: "Session time" (start and end) and "Ends" (the choice plus a number or date).
- Process notes it reports: its first local commit picked up 65 test-output files by mistake, removed before pushing (the pushed commit holds the 19 intended files); the capture copy first showed the wordmark in a fallback font, fixed and every capture retaken; her 3 drafts and published event unchanged; localhost:3010 running on the new code. G8, R2, R4, R5 and R6 not started.

**Verified by the design session (read only; it cannot open the repository on GitHub or see GitHub CI).**
- Evidence `C:\Users\dtate\daali-backups\m1a-g7-220-2026-12-20\`: `SHA256SUMS.txt` = `d17c09d99d120bdd2f8d5da792779bbb99f7c5bc14f762a298747198391e4356`; all 169 entries check OK; no key patterns or hosted project names in the text files.
- Viewed, capture beside mockup: weekly (desktop and phone), monthly, clocks go forward, and the Publish card open. Layout, wording, the day squares, the dates list, the monthly choices worded from the start date, "Another time" and "Skip this date", and the Publish card all follow the approved mockup, in the app's theme and with the approved wordmark. The editor's own left column, "Back" and "Save and continue" are used; there is no "Save & exit" and no "Step n of m" line. The guest page preview is absent on the Scheduling step and present on Publish.
- Seen differences from the mockup: the clock-change panel is the editor's light red warning, not the amber of her picture; "Session time" is two time fields; "Ends" is a choice with a number field under it; date fields show the browser's own format (01/05/2027); on a phone the step content sits under the Steps and "Add to your page" blocks, as the editor already does.
- Not viewed: the other 24 comparison images.

**Design session's reading.**
- G7 meets its acceptance conditions as reported, and the visuals it viewed are faithful.
- Fast-forwarding her folder to its own commit is within "your own commits", but it does put new code under the running localhost each round; noted, not objected to.
- The guest page preview on Publish shows only the first date of a repeating schedule. The page that lists every date is R2, not built.
- Recommended on the five decisions (hers to rule): (1) yes, never for AI, noting that the later flyer-days piece will need its own ruling on how the days get ticked; (2) yes, as built; (3) rule that a change to the start date, a session time or the time zone clears any clock-change answer for the dates it affects, so the organizer is asked again, and keeps a skipped date skipped only where that same date is still in the new list; (4) keep skipped dates across the switch, with clock-change answers following rule 3; (5) accept both.

**Awaiting her.** The five decisions; the amber-to-warning colour swap, from the capture; GitHub CI on `c2925b5`.

---

## 12.222 REQUIREMENT restated: a host who creates an event by hand is given the option to upload a flyer that guests will see (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), with a capture of a hand-built draft's "Event details" step on localhost:**
> just tried creating and event manually. there is no way to upload a flyer

**Daaliyah, verbatim (Dec 19), after the design session told her to start from "Upload your flyer" instead:**
> To add a flyer today: go back to the home page and start with "Upload your flyer". Daali fills in the details, and you correct them. absolutely not. I have said this before, not everyone will use the upload flyer feature. If a host decides to create manually. they will be given the option to upload a flyer that the guest will see. wth??? and this is not about scheduling!!!

**CORRECTION by the design session.** It answered a missing requirement with a workaround. It had also told her earlier the same day that a one-time class "still gets" the flyer buttons, and drew them, without saying those buttons exist only on a draft that began from a flyer. Both were wrong for a host who builds by hand.

**REQUIREMENT (her words above; not new).** A host who creates an event manually is given the option to upload a flyer, and guests see it. This is independent of the "Upload your flyer" entry path and independent of Scheduling. It is on record from the start: the cover rule (decided Nov 22): "Whatever is uploaded becomes the cover. The host is never asked 'cover only?'"; "If Daali finds event details on it, one prompt: 'Use these details from your flyer?'… Yes / No"; "No details found, no prompt"; and §12.72 item 5, which kept that Yes/No interaction for a host who adds a flyer to an event built by hand.

**State of the build, from her capture and the code in her project folder (read only).** "View original flyer" and "Upload new flyer" are shown only when the draft already has a flyer. A draft created with "Build it yourself" shows "Event details" with no way to add one. The Scheduling work did not change this; Claude Code's G7 comparison for a hand-built draft shows only the two expected differences. It is a gap between the approved design and the build, older than Scheduling.

**Drawn for her approval, not approved by this section** (canvas page "DECIDE HERE"): A, the "Event details" step of a hand-built event with an optional "Add a flyer or photo" box (JPG or PNG, up to 10 MB) and the line that guests see it at the top of the page; B, after adding: the flyer on the guest page preview, the existing "Use these details from your flyer?" Yes/No box when details are found, and "View original flyer" and "Upload new flyer" from then on.

**To be built as its own piece, separate from Scheduling, on her approval of the look.** It reuses what exists: the upload, the reading, the Yes/No question and the flyer buttons. Open points for the build to report, not decide: whether a flyer added this way counts against the daily reading limit like any other reading (§12.75 says a declined reading counts), and what the host sees when the limit or the spending ceiling is reached (the flyer is still saved as the cover).

---

## 12.223 RULED on the built Scheduling step: "Repeat until", a date by default, "Never end"; "After a number of sessions" removed (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), with a capture of the built "Ends" field showing "Choose when it ends" and the message "Choose how this event ends.":**
> Change "End" to "Repeat Until" Remove "Choose when it ends" Default should be a calendar for the host to chose a date. Another drop down option "never end" remove "after a number of sessions.

**RULED (her words above).**
1. The label "Ends" becomes "Repeat until".
2. "Choose when it ends" is removed. The default is a calendar for the host to choose a date.
3. The drop-down gains the option "Never end".
4. "After a number of sessions" is removed.

**What this changes in earlier rulings, stated so nothing is changed silently.**
- Ruling 7 of §12.202 kept "after N dates". Her item 4 reverses it for the screen. The design session reads it as removing the choice from the interface; the engine's support and its tests can stay, unused, so no approved test is deleted. The "one date skipped, one added" behaviour (§12.208 item 8) then no longer arises for an organizer, since it exists only with "after N".
- Ruling 8 of §12.202 deferred "no end" to later, with automatic generation of dates and any background job also deferred (rulings 10 and 11). Her item 3 brings "Never end" forward.

**Design session's reading of "Never end", for her to confirm or correct.** With nothing running in the background, "Never end" cannot mean dates appear forever by themselves. It can mean: Daali creates the sessions the limits allow now (the next 12 months, up to 60 upcoming), says so on the screen with the last date, and the organizer adds more as they pass. Adding more is "Add more dates" (R4), which is not built; until it is, a never-ending schedule stops at its last created date. True automatic extension stays deferred with rulings 10 and 11.

**For the build to establish before changing anything (report, not decide).** Whether "Never end" can be stored without a new migration. The applied migration already lets the series ending be empty; the approved scope allows that only for hand-picked dates and holds it by the command and test N4. If storing "Never end" needs a new migration, that needs her separate yes.

**Drawn for her, not approved by this section** (canvas page "DECIDE HERE"): 1, "Repeat until" with "A date" chosen by default and a calendar field, the two choices shown open; 2, "Never end" with the line saying how far Daali creates sessions.

---

## 12.224 RULED: "Repeat until" is a calendar; "Never end" is its own selection; build it (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), on the design session's first drawing, which split the control into a drop-down and a second field labelled "Last day":**
> why was last day added???? I  didn't ask for that

**Daaliyah, verbatim (Dec 19), on the second drawing, which put "Never end" inside the calendar's menu:**
> no never end is it own selection. build the second calendar

**CORRECTION by the design session.** Two drawings in a row added something she had not asked for: first a field labelled "Last day", then "Never end" folded into the calendar menu. Both are withdrawn.

**RULED.**
- "Repeat until" is a calendar date field, like "Starts on". It is the default.
- "Never end" is its own selection, separate from the calendar.
- No "Last day" field or label. No "Choose when it ends". No "After a number of sessions" (§12.223).
- Build it.

**Design session's reading of "the second calendar":** the calendar date field for "Repeat until", the second on the step after "Starts on", using the editor's existing date field. "Never end" is a tick box under it; when ticked, the date field is set aside and a line says how far Daali creates sessions. Hers to correct.

**"Never end", as described to her in the reply to §12.223 and not objected to:** Daali creates the sessions the limits allow (the next 12 months, up to 60 upcoming) and says so with the last date; the organizer adds more as they pass, which needs "Add more dates" (R4, not built); nothing extends by itself; automatic generation stays deferred (rulings 10 and 11 of §12.202).

**Drawn** on the canvas page "DECIDE HERE", screens 1 and 2, replacing the withdrawn drawings.

---

## 12.225 APPROVED: the "Repeat until" design with "Never end" as its own tick box (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), after viewing the canvas screen "2 · Repeat until: Never end" and sending its capture:**
> screen 2 is the choice

**APPROVED.** The design shown on screen 2: under "Session time", a field labelled "Repeat until" that is a calendar date field of the same kind as "Starts on"; under it a tick box "Never end"; when ticked, the date field is greyed out and the line reads "Daali creates your sessions for the next 12 months, up to 60. You can add more as they pass."; "Your dates" shows the count and the last date.

**Design session's reading, hers to correct:** she approved this design for the control. The default state stays as she ruled in §12.223 ("Default should be a calendar for the host to chose a date"): "Never end" unticked, the calendar active (screen 1 is the same design in that state).

**Unchanged:** §12.223 and §12.224 rulings; the meaning of "Never end" recorded in §12.224; automatic generation stays deferred; any migration needs her separate yes.

---

## 12.226 RULED: remove the line under the monthly "Repeat on" choices; prompt held (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), with a capture of the built monthly screen on which she circled in red the line "Both choices come from your start date. To repeat on a different day, change Starts on.":**
> not yet. i have another change. remove this

**RULED.** Remove that line from the monthly Scheduling screen, desktop and phone. The two "Repeat on" choices stay and still follow the start date (§12.154 c, §12.213); only the explanatory line goes.

**"not yet":** the Claude Code prompt given after §12.225 is held and not to be pasted. It will be reissued once with this change included when she says her changes are complete.

**Drawn:** the monthly boards on the canvas no longer carry the line, and now show the approved "Repeat until" control (§12.225) in place of "Ends".

---

## 12.227 RULED: remove the line under "+ Add a date" on Custom dates (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), with a capture of the built Custom dates screen on which she circled in red the line "Pick at least 2 dates. One session a day for now.":**
> remove

**RULED.** Remove that line from the Custom dates Scheduling screen, desktop and phone.

**Design session's reading, hers to correct:** only the always-shown line goes. The rules behind it are unchanged (a schedule needs at least 2 dates; one session a day), so a host who tries to continue with one date still sees the existing message at that moment.

**Drawn:** the Custom dates boards on the canvas no longer carry the line. Prompt remains held (§12.226).

---

## 12.228 DEFECT REPORTED BY DAALIYAH: "Save and continue" did nothing (Dec 19, 2026)

**Daaliyah, verbatim (Dec 19), from hands-on use of the Scheduling step on localhost:3010, sent directly after her Custom dates capture (one date entered, §12.227):**
> when I clicked on "save and continue" nothing happened

**What the design session read in her local project folder (read only; it cannot run the app, cannot open the repo on GitHub and cannot see GitHub CI):** in `src/app/events/drafts/[draftId]/editor.tsx`, "Save and continue" on the Scheduling step returns without saving or moving when the schedule is unfinished (AC10), and relies on a message shown on the step. In `src/app/events/_components/scheduling-step.tsx` those messages are small 13px lines, some in the "Your dates" column, and "Choose a schedule first." shows only when there are no dates and no errors at all. The design session did not confirm which state she was in; the likeliest is Custom dates with a single date.

**Finding.** Whatever the state, a press that is refused with nothing she could see fails AC10 ("Unresolved… prevent continuing" was meant to be explained on the screen, not silent). To be fixed by Claude Code: reproduce it, report the cause, and make every refused "Save and continue" on this step say why, in plain words, where the host is looking, and bring that message into view. With §12.227 removing the always-shown "Pick at least 2 dates" line, the at-least-2-dates message must appear at the moment of the press.

No ruling of hers is changed. Prompt remains held (§12.226).

---

## 12.229 REPORT RECEIVED: "Repeat until", two lines removed, refused "Save and continue" now explained (Dec 19, 2026)

**Daaliyah pasted Claude Code's report without comment (Dec 19, 11:22 PM ET). No ruling of hers is recorded in this section.**

**Reported by Claude Code.** Commits `108f336` (addendum sync) and `b63c8589b733e1538d775a0345891119dc8f22bf` (latest, on `feat/daali-events-slice-d1`). Step 1: (a) no new migration needed; "Never end" is saved in the draft as its own value and stored on the series as no ending; (b) no saved schedule uses a session count; (c) the §12.228 cause: with Custom dates and one date the refusal "A repeating event needs at least 2 dates." was filed under the "Ends" field, which Custom dates never shows, so nothing appeared. Built: §12.223 to §12.228 items A, B and C. Tests: typecheck clean; unit 1622 (1620 pass, 0 fail, 2 skipped); guard passes; on the test database T1–T7 7/7, Scheduling (G7) 7/7, bulk publishing (G6) 9/9 (database suites ran on `51a5f29`; `b63c858` changes one message's wording). `SCHEDULING-SCOPE.md` untouched; changes in a new appendix file. Raised for her attention: captures were made on a copy against the disposable test database, not on localhost:3010; "Choose a date, or tick Never end." appears only on pressing "Save and continue"; two added messages ("Choose a start date.", "Choose a start time."); the publish refusal still reads "Choose how this event ends." because changing it would change approved engine tests.

**Verified by the design session (read only).** Evidence folder `C:\Users\dtate\daali-backups\m1a-scheduling-228-2026-12-19\`: `SHA256SUMS.txt` hashes to `22d28504dff1ee3b50957c7a6a1f7435cd61a51658aa97dac8274a75f429e090`, 66 entries, all OK; no key or credential patterns found. Test outputs read: unit 1620 pass / 0 fail / 2 skipped; T1–T7 7 pass; final commit file names `b63c858…`. Development database read-only counts, before and after identical: 4 drafts, 0 with a schedule, 0 series, 2 events (DRAFT, PUBLISHED). Captures viewed (desktop): "Repeat until" empty, "Never end" ticked (50 sessions, last date Dec 14, 2027), Monthly without the removed line, refused Custom dates with one date ("A repeating event needs at least 2 dates." under "+ Add a date"), refused empty "Repeat until" ("Choose a date, or tick Never end.", field outlined). They match the approved design (§12.225) and the Daali theme. Not viewed: the phone captures and the clock-change, no-weekday and no-start-date refusals.

**Noted.** The counts are 4 drafts and 2 events where §12.219 recorded 3 drafts and 1 published event; the difference is consistent with the hand-built event she created on Dec 19 (§12.222) and was not changed by this work (before equals after). The design session cannot open the repo on GitHub and cannot see GitHub CI; CI on `b63c858` is hers to verify.

**Suggested to her:** accept. Open small point: the publish-time refusal still reads "Choose how this event ends."; rewording it means changing approved engine tests and needs her yes.

---

## 12.230 RULED: a host cancels an event from "Edit event" (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), with a capture of her published event page showing "View guest list" and "Edit event":**
> There isn't a way to remove a published event. What if a host cancels the event?

**On being told that "Cancel event" exists today only on the "View guest list" page, she said, verbatim (Dec 20):**
> no I don't want to take extra steps to cancel an event. The host should open the event, click on edit event and cancel

**RULED.** A host cancels a published event by opening the event, clicking "Edit event", and cancelling there. Reaching it only through "View guest list" is not acceptable.

**What exists today (read by the design session in her local project folder; it cannot run the app, cannot open the repo on GitHub and cannot see GitHub CI).** The `cancelEvent` command, `POST /api/events/[id]/cancel`, and the "Cancel event" button with its confirmation ("Cancel this event?" / "Your event page will say the event is cancelled, and every guest who RSVP'd is emailed. This can't be undone." / "Cancel event", "Keep event") in `src/app/events/_components/event-actions.tsx`, used only on `/e/[slug]/guests`. There is no way to delete a published event.

**Not ruled.** Where exactly on the Edit event screen; whether "Cancel event" also stays on the guest list page; whether a host can remove or hide a cancelled event from their own list. `cancelEvent` stays "never" for AI (§12.177). This is separate from scheduling.

**Drawn for her approval (design session's proposal, hers to change):** on the Edit event screen of a published event, the existing top-right pill reads "Event options" in place of "Draft options"; opened, it shows the event's name and "Cancel event"; pressing it shows the existing confirmation. No new command, colour or component. Canvas page "DECIDE HERE", screens C1 and C2.

---

## 12.231 RULED: no explanatory line under "Cancel event"; do not assume every action needs explaining (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), on canvas screen C1, where the design session had put "Tell your guests it will not happen" under "Cancel event":**
> remove the extra verbiage under "cancel event" it's not needed. some assuming ever actions needs and explaining

**RULED.** Remove the line under "Cancel event" in the Event options menu. The menu item is the words "Cancel event" alone.

**STANDING GUIDANCE, from her words, for the design session and for Claude Code:** do not assume every action needs an explanation. Do not add helper or explanatory lines under controls unless she asks for them. This is consistent with her removals in §12.223 ("Choose when it ends"), §12.224 ("Last day"), §12.226 and §12.227. Messages that say why a press was refused (§12.228) are not affected.

**Drawn:** screen C1 redrawn without the line. Awaiting her approval of C1 and C2.

---

## 12.232 RAISED BY DAALIYAH: Share should be more visible on the event page (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), with two captures: a Gemini mockup titled "Daali Host Event Share Mockup" showing a blue "Share" button with an icon beside "View guest list" and "Edit event", and her built event page where Share is an icon-only circle at the top right:**
> i assumed share would be more visible. Gemini a mockup

**Her requirement, as the design session reads it:** Share on the event page is a visible, labelled button beside "View guest list" and "Edit event", as in the Gemini mockup, and no longer an icon alone at the top right.

**Not taken from the Gemini mockup, because she did not ask for them:** the "HOST VIEW" tag and the "Event / Guests (214) / Edit" switch at the top right.

**Small call by the design session, hers to overrule:** guests get the same labelled Share button (they do not see "View guest list" or "Edit event"), so the icon-only circle goes for everyone. What Share does when pressed is unchanged.

**Drawn for her approval:** canvas page "DECIDE HERE", screens S1 (host) and S2 (guest), in Daali blue (#1D4ED8) with the existing share icon. Not yet approved; nothing sent to Claude Code. Separate from scheduling.

---

## 12.233 APPROVED: Cancel from Edit event (C1, C2) and the visible Share button (S1, S2) (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), in reply to "Waiting on your yes for these: S1 and S2 (Share), C1 and C2 (Cancel from Edit event)":**
> approve all

**APPROVED, as the design session reads "all": the four screens it had just asked about.**
- C1: on the Edit event screen of a published event, the top-right pill reads "Event options"; opened, it shows the event's name and "Cancel event" alone, with no line under it (§12.231).
- C2: pressing it shows the existing confirmation, wording unchanged.
- S1: on the event page, "Share" is a labelled Daali blue button with the share icon beside "View guest list" and "Edit event".
- S2: guests see the same "Share" button alone. The icon-only circle at the top right goes for everyone. What Share does when pressed is unchanged.

**Not assumed to be covered by "all" (still open, hers to say):** the hand-built event flyer screens A and B (§12.222); the five G7 decisions and the light red clock-change panel (§12.221); the publish-time wording "Choose how this event ends." (§12.229).

**Small calls by the design session, hers to overrule:** "Cancel event" also stays on the guest list page; after cancelling from Edit event the host lands on the event page, which shows it as cancelled; a closed event can be cancelled the same way; a cancelled event shows no "Cancel event". `cancelEvent` stays "never" for AI. No new command.

Static copies added to `C:\Users\dtate\Downloads\daali-scheduling-g2-mockup-dec19\` (V6CancelMenu, V6CancelConfirm, V7ShareHost, V7ShareGuest).

---

## 12.234 REPORT RECEIVED: Cancel from Edit event and the Share button built; one test failure and one missing draft noted (Dec 20, 2026)

**Daaliyah pasted Claude Code's report without comment (Dec 20, 9:28 AM ET). No ruling of hers is recorded in this section.**

**Reported by Claude Code.** Commits `aad3535` (addendum sync) and `5ee5cb201cddb91afd5e306ccff76335ab243e59` (latest, on `feat/daali-events-slice-d1`). Step 1: (a) a published event's editor showed no top-right pill; (b) Share was an icon-only circle seen by everyone, opening the share sheet or copying the link. Built: §12.233 items A and B. Typecheck clean; unit 1636 (1634 pass, 0 fail, 2 skipped); guard passes; T1–T7 7/7; 14 new tests. Raised: (1) in the existing cancellation suite, test "C6/C7/C10" failed once on `5ee5cb2` (expected 2 guest emails queued, got 0) while the same suite passed 15/15 on `aad3535`; not rerun, not repaired; (2) her development database now shows 3 drafts and 1 event where the previous round showed 4 and 2; (3) Share was given the existing row's button size, smaller than the mockup's 48px; (4) the editor's guest page preview and the Publish step now show the "Share" button in place of the circle; (5) a cancelled event's page has no "Edit event", unchanged.

**Verified by the design session (read only; it cannot open the repo on GitHub and cannot see GitHub CI).** Evidence folder `C:\Users\dtate\daali-backups\m1a-cancel-share-233-2026-12-20\`: `SHA256SUMS.txt` hashes to `e18c61884d49dae2bdf9f01705986079d40f80062917946c277fca63d644184a`, 49 entries, all OK; no key or credential patterns found. Read: unit 1634 pass / 0 fail; T1–T7 7 pass; cancellation suite on `5ee5cb2` 14 pass / 1 fail (C6/C7/C10, "0 !== 2"); control on `aad3535` 15 pass. The capture harness's stand-in sign-in (`4-scripts/stub-auth.mjs`) is a local script outside the repository that answers for one made-up user; it was read and touches no real sign-in service. The localhost:3010 log excerpt shows the draft `cmxv95abu0000tsqg171kvwdm` opened, then a DELETE of that draft through the product's own route, then a visit to her published page. Captures viewed (desktop): "Event options" open ("PUBLISHED EVENT", the name, "Cancel event" alone in red), the confirmation with wording unchanged, the event page with "View guest list", "Edit event" and a blue "Share", and the page after cancelling ("This event is cancelled."). They match C1, C2 and S1. Not viewed: the phone captures and the guest view.

**Open, for her.**
- The failed test is unexplained. One failure against one pass does not show whether it is a timing fault in the test or a real fault in guest emails after an event change. The design session suggests she authorize Claude Code to rerun that one suite on `5ee5cb2` on the disposable test database, report only, no repair, before anything further is built.
- Whether she deleted the hand-built draft herself on localhost:3010. The log is consistent with that; the design session cannot tell who pressed it.
- Share button size: left at the existing row size.

---

## 12.235 CONFIRMED: Daaliyah deleted the hand-built draft herself (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), asked whether she deleted the hand-built draft `cmxv95abu0000tsqg171kvwdm` on localhost:3010:**
> i deleted it

**CONFIRMED.** The change in her development database between rounds (4 drafts and 2 events, to 3 drafts and 1 event) was her own deletion through the product. It is closed as a question. Her records are again 3 drafts and 1 published event ("WEST VILLAGE Winter Bar Fest").

Still open from §12.234: the rerun of the cancellation suite on `5ee5cb2`, and her GitHub CI check.

---

## 12.236 Her further words on the deleted draft (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), first asking what §12.235 was about:**
> wait what are you asking that I deleted?

**Then, after the design session explained it meant only the unpublished hand-built draft from Dec 19 and not her published event:**
> the hand built was deleted

**Read by the design session together with her earlier "i deleted it" (§12.235):** she deleted the hand-built draft herself. §12.235 stands. If she later says otherwise, a correction is to be recorded and the deletion traced.

---

## 12.237 REPORT RECEIVED: the C6/C7/C10 failure did not recur in three reruns (Dec 20, 2026)

**Daaliyah pasted Claude Code's report without comment (Dec 20, 11:37 AM ET). No ruling of hers is recorded in this section.**

**Reported by Claude Code.** Addendum sync `8312c11` (addendum only), pushed. The cancellation suite ran three times on `5ee5cb2`, one at a time, each against a freshly rebuilt disposable test database: 15/15 each time, C6/C7/C10 included. No code or test changed; nothing repaired. Its judgement: the test is sensitive to timing (it counts emails immediately after one pass of the queue; the queue never raises an error, stops quietly if picking up fails, and retries a failed send a minute later), not a product fault. Not ruled out: the two emails in the failed run could have been marked "skipped", which is permanent; that run's database is gone. Offered, needing her yes: a small test change that prints the emails' status whenever the count is wrong. An empty scratch folder could not be deleted (Windows reports it in use).

**Verified by the design session (read only; it cannot open the repo on GitHub and cannot see GitHub CI).** Evidence folder `C:\Users\dtate\daali-backups\m1a-c6-c7-c10-check-2026-12-20\`: `SHA256SUMS.txt` hashes to `5a7bdc7baf2ec1f69137cda3be36dc5eb63ffed6945bc782531355141eb61910`, 7 entries, all OK; no key or credential patterns found. `run1.txt`, `run2.txt`, `run3.txt` each show 15 pass, 0 fail, with C6/C7/C10 "ok".

**Design session's view, for her.** Three passes after one failure make a timing-sensitive test the likeliest explanation, but the cause of the one failure is not proven. Suggested: (1) treat it as not blocking; (2) say yes to the diagnostic print, which adds information on failure and weakens nothing; (3) add to the production-readiness list that the email queue fails quietly, so a guest email that is skipped or stuck should be logged where she can see it before live email is turned on. GitHub CI on `5ee5cb2` remains hers to verify.

---

## 12.238 STANDING GUIDANCE: "Needs your attention" must say what to do (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), on the design session's report for §12.237:**
> your "need your attention" aren't telling what needs to be done. I need direct yes/no or do this or that

**STANDING GUIDANCE, for the design session and for Claude Code's reports:** every item under "Needs your attention" is put as a direct yes/no question or a direct instruction ("do this"), with the recommended answer stated. Background and reasoning do not stand in for the ask.

---

## 12.239 RULED: the isolated email test failure is non-blocking; diagnostic approved; email visibility required before production; continue with the roadmap (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20):**
> I agree that the isolated email test failure is non-blocking. Approve the test-only diagnostic addition during the next implementation round. Do not change the email queue or introduce artificial delays to make the test pass.
> Keep the root cause recorded as unconfirmed. Before production, Daali must provide visibility into failed, skipped and delayed transactional emails, with an appropriate recovery mechanism.
> This does not require a separate development round. Continue with the approved roadmap.

**RULED.**
1. The single C6/C7/C10 failure on `5ee5cb2` (§12.234, §12.237) is non-blocking.
2. The test-only diagnostic (print the emails' status when the count is wrong) is approved, to be added during the next implementation round, not as its own round.
3. Do not change the email queue. Do not introduce artificial delays to make the test pass.
4. The root cause stays recorded as UNCONFIRMED.
5. PRODUCTION-READINESS REQUIREMENT: before production, Daali must provide visibility into failed, skipped and delayed transactional emails, with an appropriate recovery mechanism. Not authorized to build now.
6. Continue with the approved roadmap.

**Not answered in this message (still open):** her GitHub CI result on `5ee5cb2`; acceptance of the Cancel and Share work as built; the Share button size; the Publish wording "Choose how this event ends."; the hand-built flyer screens A and B (§12.222); the five G7 decisions and the light red clock-change panel (§12.221).

---

## 12.240 REPORT RECEIVED: G8 full regression passed; her CI check and nine answers awaited (Dec 20, 2026)

**Daaliyah pasted Claude Code's G8 report without comment (Dec 20, 12:09 PM ET). No ruling of hers is recorded in this section.**

**Reported by Claude Code.** Commits `08d511f` (addendum sync) and `c6ae80eac0d65755bbb6ca4d8d2e212f804e7183` (latest, on `feat/daali-events-slice-d1`; the test-only diagnostic of §12.239, email queue untouched). Full regression, one heavy command at a time: typecheck clean; unit 1636 (1634 pass, 0 fail, 2 skipped); guard passes; the whole CI database job run locally as `ci.yml` writes it against the disposable test database: 63 suites, 858 tests, 858 pass, 0 fail, 0 skipped, T1–T7 7/7; `ci-db-exclusions.txt` empty; development database read only (1 published event, 3 drafts). CI's final gate fails the job if any suite is missing, skipped, failing or below its minimum test count. Six sign-in suites (`*.local.test.ts`) never run in CI and did not run here. Not covered: AC2, AC3 and the restore part of AC4 (need R4); AC11's two unruled cases. Proved by captures or the earlier browser run only: AC7, AC9, AC12 and the warning-style ruling. Nine questions put to her (CI check on `c6ae80e`; AC11; the five G7 decisions; light red panel; publish wording; 48px buttons; Cancel and Share acceptance; local sign-in stack; browser tests).

**Verified by the design session (read only; it cannot open the repo on GitHub and cannot see GitHub CI).** Evidence folder `C:\Users\dtate\daali-backups\m1a-g8-239-2026-12-20\`: `SHA256SUMS.txt` hashes to `4140e638e276c2456db4e9b2793764bf4e11c860607bf1ea1705065d3ca06216`, 81 entries, all OK; no key or credential patterns found. Read: unit 1634 pass / 0 fail / 2 skipped; database job summary "tests=858 pass=858 fail=0 skipped=0"; `ci-db-exclusions.txt` 0 entries; the read-only development database listing shows her published event (path ACTIVE) and her 3 drafts; the open-items list (21 items).

**Noted by the design session.** Open item 9 of Claude Code's list: under "Never end" the screen says "You can add more as they pass.", but adding more is R4 and is not built. The sentence is not yet true. For her to decide.

**G8's gate remains:** GitHub CI on `c6ae80e` verified by her, then her approval. R2 needs her separate approval.

---

## 12.241 RAISED BY DAALIYAH: no way back to the home page from the event page (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), with a capture of her published event page on localhost:3010 showing "View guest list", "Edit event" and the new "Share" button:**
> there isn't a way for me to get back to the home page.

**Her requirement, as the design session reads it:** a host viewing their own event page needs a way back to the Events home page (My events).

**Observed in the capture:** the Share button is built as approved (§12.233). The page has no link to the home page; "Powered by Daali" is at the foot.

**Drawn for her approval (design session's proposal, hers to change):** for the host only, a "‹ My events" button at the start of the same row, in the existing button style, leading to the Events home page. Guests see no change. No explanatory text. Canvas page "DECIDE HERE", screen H1. Not approved; nothing sent to Claude Code. Separate from scheduling.

---

## 12.242 Her response to H1: keep "My events"; the Daali logo is missing too (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), on canvas screen H1:**
> i like "my event" but Daali logo is missing also

**Read by the design session:** she likes the "My events" button; the event page must also carry the Daali logo.

**Redrawn for her approval:** H1 now shows the Daali wordmark (§12.73, the slash-i mark, in white on the dark page) at the top left above the row, leading to the Events home page, and keeps "‹ My events" at the start of the row. Drawn for the host view. Whether guests also see the logo at the top (they have "Powered by Daali" at the foot today) is not ruled. Not approved; nothing sent to Claude Code.

---

## 12.243 STANDING RULING, RESTATED: Daali goes live as a full event management platform; only fundraising and volunteers wait (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), after the design session described the Event Dashboard as "on the list for a later milestone":**
> what do you mean a later milestone. Host needs all tools. Once again Daali will be full event platform management when it goes live. what will not be included yet is the fundraising and volunteer features. All tools an event planner, promoter, instructor will be available when Daali goes live. i've said it before, features will be implemented in phases, but all the things discussed except fundraiser and volunteer will be implmented. I will not repeat this again

**STANDING RULING.**
1. When Daali goes live it is a full event management platform. Every tool discussed for an event planner, promoter or instructor is available at go-live.
2. The only features not included at go-live are fundraising and volunteers.
3. Features are built in phases. A phase is build order before go-live. It is not a reason to leave a discussed feature out of the live product.
4. She has said this before and will not repeat it.

**CORRECTION by the design session.** Its wording "a later milestone" and "out of scope" read as if the Event Dashboard (Event Snapshot, tickets sold, revenue, RSVPs, tabs), payments and the other designed tools might come after launch. That is wrong. "M1a" and similar labels name build phases only. From here the design session and Claude Code describe such items as "a later build phase, before go-live", never as out of the product, and the production-readiness list is to be read as including every discussed tool except fundraising and volunteers.

No build is authorized by this section; each phase still needs her approval.

---

## 12.244 APPROVED: the Daali logo and "My events" on the event page; guests see the logo (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), in reply to "Approve H1 as drawn for the host?" and "Should guests also see the Daali logo at the top of the event page?":**
> approved. yes guests can see the logo. guests could be host.

**APPROVED.**
1. H1: on the event page the host sees the Daali wordmark (§12.73) at the top left above the row, and "‹ My events" at the start of the row before "View guest list", "Edit event" and "Share".
2. Guests see the Daali wordmark at the top of the event page too. Her reason: "guests could be host."
3. Guests do not see "My events", "View guest list" or "Edit event".

**Small calls by the design session, hers to overrule:** the wordmark leads to the Daali Events home page for everyone (where a guest can start their own event); it is white on a dark page look and ink on a light page look; "Powered by Daali" at the foot stays.

**Design session's reading of "approved":** it answers H1. It is not taken as answering the twelve G8 items of §12.240, which stay open, including her GitHub CI check on `c6ae80e` and her approval of G8.

Static copy added to `C:\Users\dtate\Downloads\daali-scheduling-g2-mockup-dec19\V8HomeHost.html`.

---

## 12.245 STANDING PREFERENCE: each new feature gets its own chat (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20):**
> i also want each new feature to have a new chat. i know i have new ideas. so this chat has been scheduling and small findings. what is the next feature after this or is there more to the scheduling feature?

**STANDING PREFERENCE.** Each new feature is worked in its own chat. The current chat is scheduling and the small findings raised during it (Cancel from Edit event, Share, the logo and "My events").

**Design session's answer, recorded for continuity.** Scheduling is not finished. Built and tested: the Scheduling step and publishing a schedule (G1 to G8; G8 awaits her GitHub CI check on `c6ae80e` and her approval). Remaining scheduling phases, each needing its own approval: R2 (the page that groups a repeating event's dates, and per-date links), R3 (one My Events card per repeating event), R4 (stop repeating, cancel one date, add more dates, restore a date), R5 (editing one date or all), R6 ("this and following", after its nine questions are ruled), and reading a flyer's days into the schedule (needs her approval of an extraction change). Separate features waiting for their own chats include the hand-built event flyer upload (§12.222) and, per §12.243, every other discussed tool except fundraising and volunteers.

**Handoff.** When a feature moves to a new chat, the design session writes a handoff naming the addendum's path, SHA256, bytes and lines, the standing restrictions, and what is open.

---

## 12.246 REPORT RECEIVED: the Daali wordmark and "My events" on the event page built (Dec 20, 2026)

**Daaliyah pasted Claude Code's report without comment (Dec 20, 3:18 PM ET). No ruling of hers is recorded in this section.**

**Reported by Claude Code.** Commits `2d23886` (addendum sync, of the version she authorized, `80dd9967…`, through §12.244) and `2b0c4f58b9b1b751b43ccae9c843cb96fc7e4079` (latest, on `feat/daali-events-slice-d1`). Built: §12.244's eight items. Typecheck clean; guard passes; unit 1,647 pass, 0 fail, 2 skipped; T1–T7 7/7; 13 new tests; `ci-db-exclusions.txt` empty. Captures on a copy against the disposable test database with a made-up host; 62 of 62 browser checks. Raised: her CI check on `2b0c4f5`; the Downloads addendum had since changed to `472ef449…` (§12.245) and was not imported; three new drafts in her development database made Dec 20 at about 12:32 to 12:34 PM ET through localhost:3010 ("ROOFTOP BRUNCH & BEATS", an untitled draft, "LAUGH LOUNGE COMEDY NIGHT"), two with flyer uploads; on a phone the wordmark is at the very top above the flyer, the host's row wraps with "Share" on a second line; the editor preview shows the guest view.

**Verified by the design session (read only; it cannot open the repo on GitHub and cannot see GitHub CI).** Evidence folder `C:\Users\dtate\daali-backups\m1a-home-logo-244-2026-12-20\`: `SHA256SUMS.txt` hashes to `6b4ef2d64e66b3273c7d79d5fe0551127cfaa4cf914accbfadf5069c8a9310b5`, 28 entries (the report says 27), all OK; no key or credential patterns found. Read: unit 1647 pass / 0 fail; T1–T7 7 pass. The read-only development database listing shows her published event (path ACTIVE), her three earlier drafts, and the three new drafts with those times; the localhost:3010 log excerpt shows three draft creations and two flyer uploads through the product. Captures viewed: desktop Dark host (wordmark top left; "‹ My events", "View guest list", "Edit event", "Share"), phone Dark host (same, "Share" on a second line), desktop Light guest (wordmark in ink and "Share" only). They match H1 and §12.244.

**Small calls by the design session, hers to overrule:** on a phone the wordmark stays at the very top; the wrapped row stays; the editor preview keeps showing the guest view.

**Open, for her:** GitHub CI on `2b0c4f5` (and still `c6ae80e` for G8); whether the three new drafts are hers; the G8 items of §12.240.

---

## 12.247 GitHub CI verified by Daaliyah: "passed" (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), after being asked to check GitHub CI on commits `2b0c4f5` and `c6ae80e` and to answer "passed" or "failed":**
> passed

**RECORDED.** She verified GitHub CI herself and reports it passed. The design session cannot see GitHub CI and takes this as covering both commits she was asked about: `c6ae80eac0d65755bbb6ca4d8d2e212f804e7183` (G8) and `2b0c4f58b9b1b751b43ccae9c843cb96fc7e4079` (the wordmark and "My events"), the latter being the later commit on the same branch. If she checked only one, she is to say which.

**G8's first condition (GitHub CI verified by her) is met. Still needed to close G8:** her approval, and her answers to the open items of §12.240. R2 needs her separate approval.

---

## 12.248 RULED: the 14 G8 recommendations accepted, with one clarification; three corrections, then G8 closes and R2 moves to a new chat (Dec 20, 2026)

**Daaliyah, verbatim (Dec 20), in reply to the design session's list of 14 items:**
> All 14 recommendations are accepted, with one clarification:
> Switching on "Different times for other days" preserves unticked dates and valid clock-change answers. Changing a day's session time must invalidate any clock-change answer affected by that change.
> Unticked dates remain associated with their original calendar dates.
> Keep extra sign-in tests and browser test automation deferred.
> Complete the three approved corrections, verify them, close G8 and proceed to R2 in a new chat.
> Automatic date replenishment for "Never end" remains on the roadmap. That decision is already settled and does not need to be revisited.

**The 14 items as put to her, all accepted.**
Changes to build: (1) if the host changes the start date, time or time zone after answering a clock-change question, Daali clears that answer and asks again; (2) the Publish message "Choose how this event ends." becomes "Choose a date, or tick Never end."; (3) under "Never end" the words "You can add more as they pass." come off until "Add more dates" exists, leaving "Daali creates your sessions for the next 12 months, up to 60."
Staying as built: (4) unticked dates are kept if the host later changes the start date, time or time zone; (5) AI is never allowed to set or change a schedule; (6) the schedule card's place on Publish; (7) "Different times for other days" keeps the host's unticked dates and answers; (8) Session time as two fields; (9) the light red clock-change panel; (10) the event page buttons' current size; (11) the Cancel and Share work accepted as built.
Not done now: (12) extra sign-in tests; (13) browser test automation.
(14) G8 is approved.

**Her clarification, RULED.**
- Switching on "Different times for other days" preserves unticked dates and VALID clock-change answers.
- Changing a day's session time must invalidate any clock-change answer affected by that change. (This settles AC11 together with item 1: an answer given for one clock time does not settle a different one.)
- Unticked dates remain associated with their original calendar dates.

**Also ruled.** Extra sign-in tests and browser test automation stay deferred. Automatic date replenishment for "Never end" remains on the roadmap; that is settled and not to be revisited (consistent with §12.243: it is built in a later phase before go-live).

**Sequence she set.** Complete the three corrections, verify them, close G8, then R2 in a new chat (§12.245). The wording change in item 2 changes expected text in approved engine tests; that change of expected text is authorized by her acceptance of item 2 and nothing else in those tests may be weakened.

**Earlier, verbatim, on being told "passed" was taken as covering both commits "tell me if you only checked one":**
> goodness. why would i just check one?
Both commits' CI passed (§12.247 stands without its hedge). The design session also treats the three drafts of Dec 20, 12:32 PM as hers without asking again.
