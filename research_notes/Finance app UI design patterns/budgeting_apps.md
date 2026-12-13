# Budgeting and spending-tracker iOS apps: transferable UI/UX patterns (Copilot Money, Monarch, YNAB, Lunch Money, Emma, MoneyCoach)

Research date: 13 Dec 2026. Evidence notes that apply to the whole file:

- **Text only.** I could not view screenshots (App Store images, Mobbin, Nicelydone) with the tools available, so nothing here is measured from pixels. Point sizes, font weights and exact row heights for the apps are therefore mostly unknown; see Gaps in each section.
- **"(fetched)"** = I read the page. **"(snippet)"** = seen only as a search-result summary of that URL, not the full page; treat as weaker.
- **Vibecode "Copilot Money Clone" template** is an unofficial third-party spec for a clone app. It is the most detailed layout description I found, but it mixes in things that are not Copilot features (e.g. a household "who spent what" card) and I could not check it against the real app. Every item from it is labelled "clone spec, unverified".
- **Blake Crosley's Copilot design guide** takes most of its precise numbers from Copilot's marketing website, not the app. Labelled accordingly.
- Monarch's help-centre article on reviewing returned HTTP 403 on fetch; Monarch review details come from a search snippet only.

## 1. Home/dashboard hierarchy: the one number shown first, and what sits under it

### Takeaway
The strongest pattern is Copilot's: one "left to spend" number sitting on top of a single pacing chart, followed by a fixed stack of four short cards (to review, budgets, upcoming, net this month). Monarch and MoneyCoach instead offer user-reorderable cards, which reviewers praise on desktop but call cramped on a phone.

### Cited Findings
- **Copilot: section order, top to bottom, is Dashboard Graph, To Review, Budgets, Upcoming, Net This Month, Free Months (referral).** Dashboard is the default home tab on iOS. Help article last updated 14 Apr 2026. — [Copilot help: Dashboard Tab Overview](https://help.copilot.money/en/articles/6045480-dashboard-tab-overview) (fetched)
- **Copilot: the first number is "Free to Spend", shown as e.g. "$1,380 left"**, defined as what you can still spend without exceeding this month's budget. It sits at the top of the graph, so number and chart read as one unit. — [Copilot help: Dashboard Tab Overview](https://help.copilot.money/en/articles/6045480-dashboard-tab-overview) (fetched)
- **Copilot: every card ends in a single drill-in link named after the destination tab**: "view all >" (To Review), "Categories>" (Budgets), "Recurrings>" (Upcoming), "Cash Flow >" (Net This Month). Why it works: each home card is a preview of exactly one tab, so the home screen doubles as the navigation map. — [Copilot help: Dashboard Tab Overview](https://help.copilot.money/en/articles/6045480-dashboard-tab-overview) (fetched)
- **Copilot: "Budgets" on the dashboard is a snapshot of trending categories and what is left in each, not the full list**; "Upcoming" is a horizontally scrolling list of expected recurrings; "Net This Month" is income vs spend month-to-date compared with the previous month-to-date. — [Copilot help: Dashboard Tab Overview](https://help.copilot.money/en/articles/6045480-dashboard-tab-overview) (fetched)
- **Copilot: recurring bills are excluded from the dashboard spending line**, so rent on day 1 does not make the month look blown. Why it works: the headline number answers "how is my discretionary spending going", which is the only part the user can still change. — [Copilot help: Dashboard Tab Overview](https://help.copilot.money/en/articles/6045480-dashboard-tab-overview) (fetched)
- **Copilot (clone spec, unverified): budget card reads "$X left / out of $Y budgeted" above the chart; budgets row is a row of rings with the category emoji inside, labelled "$221 left" / "$12 over"; upcoming bills are small cards with relative dates like "in 3 days"; cards are white with 20 pt corner radius and soft shadow.** — [Vibecode: Copilot Money clone template](https://www.vibecodeapp.com/templates/copilot-money) (fetched)
- **Copilot: launch shows summary first, "contextual cards and progress bars", with transaction detail one interaction deeper; no grids or walls of numbers on launch.** — [Blake Crosley: Copilot Money design guide](https://blakecrosley.com/guides/design/copilot-money) (fetched; third-party analysis, undated, © 2026)
- **Monarch: dashboard is made of rearrangeable widgets** (net worth, spending trends, upcoming bills, investments); desktop and mobile layouts can differ. — [Experian review](https://www.experian.com/blogs/ask-experian/monarch-money-review/), [Webvator review](https://webvator.com/monarch-money-review/) (snippets)
- **Monarch: the mobile dashboard uses an orange banner, "Let's review some transactions", as the entry to the review flow.** — [Monarch help: Reviewing Transactions](https://help.monarch.com/hc/en-us/articles/5528707082516-Reviewing-Transactions) (snippet; page returned 403 on fetch)
- **Monarch Flex budgeting shows one progress bar for total flexible spending** instead of a bar per category (per-category breakdown lives in Reports). Flex is the default for new users. — [envelopebudgeting.com review](https://envelopebudgeting.com/articles/monarch-money-review) (snippet)
- **YNAB: Home tab carries a "[#] New transactions" banner as the route into the review queue**; the budget itself is a separate tab. — [YNAB support: Getting Started: Transactions and Categories](https://support.ynab.com/en_us/getting-started-transactions-and-categories-SJejV3szx) (snippet; body did not load on fetch)
- **Lunch Money mobile: home has a quick-access button for unreviewed transactions placed above the "Period Summary"** (added v1.1.1, 2025); the Home tab has a period picker including "This budgeting period" (v2.6.1, 15 Oct 2026). — [App Store: Lunch Money](https://apps.apple.com/gb/app/lunch-money/id6739028463) (snippet), [Lunch Money changelog](https://feedback.lunchmoney.app/changelog) (fetched)
- **Emma: an "Everyday balance" figure sits at the top of the Feed (home)**, per a 2022 Emma blog post (older). Accounts are a list at the top of the Feed; inside an account a toggle switches "Available" / "True Balance" (balance minus pending and upcoming; paid tiers only). Example: £1,200 available with a £1,000 bill due shows True Balance £200. — [Emma blog: Forecast alternative](https://emma-app.com/blog/money-dashboards-forecast-feature-alternative), [Emma help: True Balance](https://help.emma-app.com/en/article/true-balance-l8r139/) (snippets)
- **MoneyCoach: Overview is a stack of cards the user can show, hide and reorder; an AI Insights block sits at the top (Apple Intelligence devices only); tapping a card uses a zoom transition into its detail screen** (v11, 15 Sep 2025, full Liquid Glass restyle). — [MoneyCoach 11 announcement](https://moneycoach.ai/blog/introducing-moneycoach-11-for-ios26) (fetched), [MoneyCoach features](https://moneycoach.ai/features) (snippet)

### Inferences
- The transferable Copilot recipe is: one remaining-money number, one chart that explains it, then 3 to 4 preview cards in a fixed order, each mapping to one tab. A fixed order suits a single-user app better than a customisable card grid, because the designer (who is the user) can decide the order once.
- "Left" framing (money remaining) rather than "spent" framing is common to Copilot ("$1,380 left"), Emma ("left to spend") and YNAB ("Available"). Monarch's default Flex bar also reduces the home question to one remaining figure.
- Putting the review entry point second, directly under the headline, is shared by Copilot (To Review card), Monarch (orange banner), YNAB (new-transactions banner) and Lunch Money (unreviewed button above the summary). It treats review as the daily job of the app.
- Excluding fixed recurring bills from the headline pacing figure is what keeps the number meaningful early in the month.

### Gaps
- How many cards are visible without scrolling on a current iPhone for any of these apps: not found in text; needs screenshots.
- Whether Copilot's current iOS app uses a bottom tab bar or the top "page pills" described in the clone spec: not confirmed. The official help text says tabs can be reordered in Settings > Appearance > App sections, which does not settle it.
- What YNAB's Home tab shows first besides the new-transactions banner: not found.
- MoneyCoach's and Emma's first number as of 2026: not confirmed (Emma source is from 2022).

## 2. Transaction list rows

### Takeaway
Rows are grouped by day with a relative-day header, carry a category emoji tile plus merchant on the left and the amount on the right, and use colour sparingly: green only for money in, a small blue dot for "not reviewed yet". Most of the precise row anatomy comes from an unverified clone spec, so treat the specifics as a starting hypothesis.

### Cited Findings
- **Copilot marks transaction type with small bracketed letters in the list: [I] income, [T] internal transfer, [R] recurring; regular spending has no marker.** Why it works: three one-letter tags cover the cases that would otherwise distort spending totals, without adding colour. — [Copilot help: Transaction Types](https://help.copilot.money/en/articles/3971267-transaction-types) (fetched)
- **Copilot has exactly three transaction types: Regular, Income, Internal Transfer.** Income and transfers are excluded from spending budgets; a refund stays "Regular" so it nets against the category. — [Copilot help: Transaction Types](https://help.copilot.money/en/articles/3971267-transaction-types) (fetched)
- **Copilot (clone spec, unverified): day groups headed TODAY, YESTERDAY, WEDNESDAY, NOV 5, each header showing that day's total spend; row = category tile (emoji in a soft tinted rounded square), merchant, category pill (emoji + UPPERCASE name on a tint of the category colour), optional note, amount; unreviewed rows carry a blue dot; refunds shown in green; search and filter chips above the list.** — [Vibecode: Copilot Money clone template](https://www.vibecodeapp.com/templates/copilot-money) (fetched)
- **Copilot: a "Transactions to review" card with an unreviewed count and a nudge that reviewing improves the app's suggestions is catalogued as a component.** — [Nicelydone: Copilot components](https://nicelydone.club/examples/apps/copilot-money/components) (snippet)
- **Copilot colours claimed for the app: income green #00CC4B, spending red-orange #FF4433, warning/pending yellow #FECE4C, interactive blue #1C6CFF.** — [Blake Crosley: Copilot Money design guide](https://blakecrosley.com/guides/design/copilot-money) (fetched; third-party, not confirmed by Copilot)
- **Copilot transaction detail: tap the date or the name to edit in place; category, type, split and "mark as recurring" are on the same screen; iPad/Mac also show "Similar Transactions" with their monthly total.** — [Copilot help: Transactions Tab Overview](https://help.copilot.money/en/articles/9554412-transactions-tab-overview) (fetched)
- **Lunch Money (web, 2019 to 2020, older): credits shown positive and green, debits negative with no colour; pending transactions get lower-contrast text; a green checkmark on the row is the reviewed toggle.** — [Lunch Money legacy changelog](https://lunchmoney.app/changelog) (fetched)
- **Lunch Money mobile syncs a "debit/credit sign display" preference**, i.e. the user chooses whether spending shows as negative or positive. — [Lunch Money changelog #283, 14 Nov 2026](https://feedback.lunchmoney.app/changelog) (fetched)
- **YNAB card-mode review labels a transfer between tracking accounts "Transfer" instead of "Category not needed"** (fix, 18 Nov 2026). Why it matters: rows that need no category should say what they are, not show an empty or negative state. — [YNAB What's New](https://www.ynab.com/whats-new) (fetched)

### Inferences
- A consistent convention across Copilot and Lunch Money: spending is the neutral default (plain text colour), and only inflows get colour (green). Red is kept for over-budget states, not for ordinary spending.
- Showing the day's total in the day header gives a daily-spend read without a separate chart.
- A category pill that repeats the emoji plus an uppercase name on a tint of the category colour makes category the second most visible thing on the row after the amount; this is where Copilot's "colourful" look comes from, per the clone spec and the stylr.dev note about "candy-colored category tags" on Copilot's site.
- Uncategorised and unreviewed are treated as two separate states in Monarch (auto-flag "all new" vs "only those without a category") and Lunch Money (review status independent of category). A single-user app can merge them, but should decide deliberately.

### Gaps
- Exact row height, font sizes and weights, merchant-logo vs emoji usage, and whether the amount is right-aligned with a currency symbol in each app: not found in text.
- How Monarch, YNAB, Emma and MoneyCoach rows look on iOS (icon style, grouping, pending styling): not found.
- Whether Copilot's real app shows income in green in the list: only third-party sources say so.

## 3. Review inbox and categorisation flows

### Takeaway
Three review shapes exist: a card on the home screen with one bulk "mark as reviewed" button (Copilot), a one-at-a-time swipe deck (YNAB Card Mode, Monarch, Lunch Money), and a filtered list with batch actions per group (YNAB List Mode). In all of them, correcting a category is the moment the app offers to create a rule.

### Cited Findings
- **Copilot: "To Review" is a home card listing newly imported transactions; one button, "MARK AS REVIEWED", clears the whole list; tapping a row opens it for edit, then "Save".** Why it works: the default path (everything looks right) costs one tap for the whole batch; only exceptions cost more. — [Copilot help: Dashboard Tab Overview](https://help.copilot.money/en/articles/6045480-dashboard-tab-overview) (fetched)
- **Copilot (clone spec, unverified): the card is titled TO REVIEW with a "So far today" sub-grouping; after marking reviewed it becomes "All caught up".** — [Vibecode: Copilot Money clone template](https://www.vibecodeapp.com/templates/copilot-money) (fetched)
- **Copilot: rule creation is offered immediately after you change a category. Options: "No thanks" (this transaction only) or "Create a Rule Based on the Name", then "Exact Match" or "Partial Match" (you highlight the part of the name to match), then "Create rule". A replacement rule also recategorises matching historic transactions.** Partial match exists for names that vary monthly, e.g. "GasBill032026". — [Copilot help: Transaction Name Rules](https://help.copilot.money/en/articles/3971270-transaction-name-rules-for-categorization) (fetched)
- **Copilot: the same "apply to similar?" prompt appears when changing transaction type** (Mark as Internal Transfer / Mark as Income / Mark as Regular, from the menu at top right of the transaction). — [Copilot help: Transaction Types](https://help.copilot.money/en/articles/3971267-transaction-types) (fetched)
- **Copilot: category suggestions from "Copilot Intelligence" start only after 30 reviewed transactions; a home-screen widget "Transactions To Review" allows reviewing outside the app.** — [Copilot help: Quick Start Guide](https://help.copilot.money/en/articles/11157550-quick-start-guide), [Copilot help: Adding Widgets](https://help.copilot.money/en/articles/9834331-adding-widgets) (snippets)
- **Copilot: when a category is wrong, the app offers the next-best suggestion so a fix takes a few taps.** — [Pricelesstay review](https://pricelesstay.com/blog/copilot-review) (snippet)
- **YNAB Card Mode (22 Sep 2026): one transaction per card; swipe right = approve, swipe left = skip for later; equivalent buttons "Approve" and "Skip For Now"; an accidental swipe is "just one tap to undo"; a toggle returns to classic list mode and the choice is remembered; after the queue is cleared the app moves on to covering overspending and revisiting skipped items.** — [YNAB What's New](https://www.ynab.com/whats-new) (fetched)
- **YNAB List Mode filters (23 Nov / 3 Dec 2026): the review list groups by "CC Payments, Transfers, Categorized, Uncategorized, or any payee with two or more transactions"; a whole group is approved or categorised in one tap, and finishing a group advances to the next.** Why it works: batches are formed by "these need the same decision", so one decision clears many rows. — [YNAB What's New](https://www.ynab.com/whats-new) (fetched)
- **YNAB: transfers and credit-card payments collapse into a single card so one action handles both sides; imported and manual inflows default to "Ready to Assign".** — [App Store: YNAB](https://apps.apple.com/us/app/ynab/id1010865877) (snippet)
- **Monarch: three review modes: one at a time, in a list, or by swiping on mobile. Any transaction can be flagged "needs review" by hand or by a rule; settings choose between auto-flagging all new transactions or only those arriving without a category.** — [Monarch help: Reviewing Transactions](https://help.monarch.com/hc/en-us/articles/5528707082516-Reviewing-Transactions) (snippet)
- **Lunch Money: App Store copy promises "Review transactions quickly with a swipe". Editing an unreviewed transaction marks it reviewed automatically ("by design in order to save users a click"); the unreviewed list does not refresh after an edit so rows do not vanish mid-edit; rules can mark imports reviewed on arrival; optional setting "Auto-review transactions on update".** — [App Store: Lunch Money](https://apps.apple.com/gb/app/lunch-money/id6739028463) (snippet), [Lunch Money legacy changelog, 2019](https://lunchmoney.app/changelog) (fetched, older), [Lunch Money changelog #283](https://feedback.lunchmoney.app/changelog) (fetched)

### Inferences
- Tap counts, as far as the docs allow: Copilot batch approve = 1 tap for all; Copilot fix one = tap row, tap category, pick category, answer rule prompt, Save (about 5); YNAB card approve = 1 swipe each; YNAB group approve = 1 tap per group. These are my counts from the documented steps, not measured.
- Design rule worth copying: "edit implies reviewed". If the user touched a transaction, do not ask them to also tick it off.
- Offering the rule at the moment of correction, with "No thanks" as an explicit choice, is how rules get created without a rules screen. Partial-match by highlighting part of the name is a neat low-effort rule editor.
- Undo instead of confirmation (YNAB) keeps a swipe deck fast.
- For a single user with modest volume, Copilot's inline home card is the lowest-friction form; a swipe deck pays off when the queue is long.

### Gaps
- Monarch's swipe directions and what its review card shows: not found (help page blocked).
- Lunch Money's swipe directions and Copilot's swipe actions on list rows (if any): not found.
- Whether Copilot's "MARK AS REVIEWED" has an undo: not found.

## 4. Budget / category progress visuals

### Takeaway
The best-documented idea is pacing: compare percent of budget used with percent of month elapsed, and colour by the gap. Copilot does this on its main line; Monarch and Lunch Money both added a "today" tick on budget bars in late 2026.

### Cited Findings
- **Copilot pacing colours for the dashboard line: ideal % = today's date ÷ days in month. Green when spent ÷ budget is below that pace; light orange when over pace by under 20%; dark orange when over by more than 20%; red once spending exceeds the budget itself.** The article does not say whether 20% is percentage points or relative. — [Copilot help: Dashboard Line Colors](https://help.copilot.money/en/articles/10309907-dashboard-line-colors) (snippet)
- **Copilot with budgeting switched off: last month's total, spread evenly, becomes the dotted "ideal" line.** Why it works: pacing still functions for someone who never sets budgets. — [Copilot help: Optional Budgeting](https://help.copilot.money/en/articles/6282850-optional-budgeting) (snippet)
- **Copilot (clone spec, unverified): Categories page has one summary bar stacked in category colours, then per-category progress bars with "$X left" / "$X over" and "$spent of $budget"; dashboard uses rings with emoji inside; a tag above today's dot on the chart reads "$187 under" in green or "over" in red; "SAFE TO SPEND" per day for the rest of the month.** — [Vibecode: Copilot Money clone template](https://www.vibecodeapp.com/templates/copilot-money) (fetched)
- **Monarch: Budget screen gained inline progress bars and a month-progress tick (2026 release notes); the home-screen widget is a ring showing percent of budget used with the remaining amount beside it, and amounts can be hidden so only the ring shows.** — [App Store: Monarch](https://apps.apple.com/us/app/monarch-budget-track-money/id1459319842) (snippet), [Monarch help: Using Mobile Widgets](https://help.monarch.com/hc/en-us/articles/8611706513684-Using-Mobile-Widgets) (snippet)
- **Lunch Money: "Budget period progress markers on budget bars in Spending Breakdown" (mobile v2.7.0, 14 Nov 2026); budget bars coloured green, yellow or red by status (web, Jul 2020, older).** — [Lunch Money changelog](https://feedback.lunchmoney.app/changelog) (fetched), [Lunch Money legacy changelog](https://lunchmoney.app/changelog) (fetched)
- **YNAB "Available" pill colours: green = balance above zero and covers upcoming scheduled transactions; yellow = underfunded (credit overspending, or not enough assigned for an upcoming transaction or target); red = cash overspending, needs action now; grey = empty.** A "Zz" snooze icon with a yellow amount means a scheduled transaction this month still needs funding. — [YNAB support: Colors and Icons in Your Plan](https://support.ynab.com/en_us/colors-and-icons-in-your-plan-HJQv_XHko) (snippet)
- **Emma: per-category "left of" figure is the remainder of the budget you set, explicitly distinguished from the account's available balance; budgets can follow the pay cycle rather than the calendar month.** An early Emma pitch deck credited "left to spend" with a 20-point NPS lift (old, self-reported). — [Emma help: left of vs available balance](https://help.emma-app.com/en/article/why-is-my-left-of-different-from-my-available-balance-nklig0/), [Emma pitch deck teardown](https://startupfundraising.com/library/articles/emma-pitch-deck-teardown) (snippets)

### Inferences
- A "today" tick on a horizontal bar is the cheapest way to show pacing per category: the bar's fill past the tick means ahead of pace. Two independent apps shipping it within months of each other in 2026 suggests it is now expected.
- Copilot's four-step colour rule (green / light orange / dark orange / red) separates "ahead of pace" from "over budget", so red is rare and means something.
- Bars for lists, rings for compact spots (widgets, a dashboard row). Rings carry an emoji or a percent in the middle; bars carry text beside them.
- Wording pattern: "$221 left" / "$12 over". State plus amount, no minus signs.
- A pay-cycle budget period (Emma, Lunch Money's "This budgeting period") matters if the user is paid mid-month.

### Gaps
- YNAB's mobile progress-bar anatomy (segments, striping, what is spent vs available): no official text found.
- Whether Copilot's category bars use the same thresholds as the dashboard line: not confirmed.
- Exact definition of Copilot's daily "safe to spend": only in the unverified clone spec.

## 5. Charts

### Takeaway
Few chart types, each tied to one question: a cumulative line with a dotted pace line for "how is this month going", monthly bars against a budget line for a category's history, green/red net bars for cash flow, and a line with range chips for net worth. Apple praised Copilot's charts specifically as "colorful, elegant, easy-to-parse".

### Cited Findings
- **Copilot dashboard chart: cumulative spending line for the month; dotted line = ideal rate to stay within budget; solid line = actual; the point at the end of the solid line marks today against the ideal.** — [Copilot help: Dashboard Tab Overview](https://help.copilot.money/en/articles/6045480-dashboard-tab-overview) (fetched)
- **Copilot (clone spec, unverified): category detail = 12 monthly bars (green under, orange over) beneath a budget line; cash flow = green/red monthly net bars with a % chip, spend as stacked bars by category; accounts = net-worth line with range chips 1M 3M 6M 1Y; recurrings = donut of "paid so far" plus a bill calendar with dots; goals = rings, bars and a saved line with dotted projection to the target date.** — [Vibecode: Copilot Money clone template](https://www.vibecodeapp.com/templates/copilot-money) (fetched)
- **Apple's Design Awards rationale for Copilot (2024 Innovation finalist): approachable interface, high-quality animations, "colorful, elegant, easy-to-parse charts".** — [Gear Patrol on the 2024 Apple Design Awards](https://www.gearpatrol.com/tech/apple-design-awards-best-iphone-apps/) (snippet); finalist status also at [Apple Newsroom](https://www.apple.com/newsroom/2024/06/apple-announces-winners-of-the-2024-apple-design-awards/) (snippet)
- **Copilot charts are described as the main interface rather than summaries under lists: built with Swift Charts, respond to tap and drag, tap a segment for a breakdown, swipe to change period.** — [Blake Crosley: Copilot Money design guide](https://blakecrosley.com/guides/design/copilot-money) (fetched; third-party, qualitative)
- **Copilot's net-worth chart animations are rated best in class by a 2026 review.** — [budgetingapp.net Copilot review](https://budgetingapp.net/tools/copilot/) (snippet)
- **Lunch Money (web, older): overview is a bar graph of expenses against income; monthly breakdown uses horizontal bars; query tool uses pie and stacked bars. Mobile v2.6.1 (15 Oct 2026) reports include "Top expensive purchases", "New merchants", "Highest expenses per month".** — [Lunch Money legacy changelog](https://lunchmoney.app/changelog), [Lunch Money changelog #280](https://feedback.lunchmoney.app/changelog) (fetched)
- **YNAB: Spending Breakdown filter gained search plus "Select All" / "Deselect All" (18 Nov 2026).** — [YNAB What's New](https://www.ynab.com/whats-new) (fetched)

### Inferences
- A dotted reference line is the recurring device: ideal pace (dashboard), budget level (category history), projection (goals). Solid = fact, dotted = target or forecast.
- Chart colour encodes status (under/over), not decoration; category colours are reserved for stacked breakdowns.
- Range chips (1M 3M 6M 1Y) under a line chart are the standard minimal control.
- Lunch Money's ranked-list reports ("top purchases", "new merchants") are chart alternatives that suit a phone: plain lists answering a specific question.

### Gaps
- Axis labels, gridlines, scrub/tooltip behaviour and haptics in any of these apps: not found in text.
- Monarch's mobile chart types (it is known for Sankey on web): not researched in the sources reached.
- Emma and MoneyCoach chart types as of 2026: not found beyond a mention of donuts for asset allocation in Emma.

## 6. Manual entry / quick-add

### Takeaway
A floating "+" at bottom right is the common entry point, and the documented flows are type first, then name and amount, with date, category and account pre-filled. MoneyCoach has gone furthest on speed with natural-language "Quick Entry" and entry from widgets and Control Center. I found no reliable description of any app's keypad layout.

### Cited Findings
- **Copilot: "+" at the bottom right of the Transactions tab. Flow: choose type ("Regular", "Income" or "Transfer"); date defaults to today (tap to change); enter "Transaction Name"; enter "Amount" as "Expense" or "Refund"; default category and account are pre-filled, tap either to change; "SAVE".** — [Copilot help: Creating Manual Transactions](https://help.copilot.money/en/articles/4038706-creating-manual-transactions) (fetched)
- **Copilot (clone spec, unverified): a blue "+" also sits on Dashboard and Categories; the keypad is a custom light-blue pad.** — [Vibecode: Copilot Money clone template](https://www.vibecodeapp.com/templates/copilot-money) (fetched)
- **YNAB: redesigned iOS transaction editor (4 Jun 2026) built around making transaction type obvious, so the user no longer has to reason about inflow vs outflow or whether a transfer is one transaction or two; the iOS calculator keypad supports multiply and divide; on the foldable iPhone the keypad adapts when folding (23 Oct 2026).** — [YNAB: The Clearest Way to Enter Transactions](https://www.ynab.com/whats-new/the-clearest-way-to-enter-transactions), [YNAB What's New](https://www.ynab.com/whats-new) (fetched)
- **MoneyCoach: "Quick Entry" (v12) takes a typed or spoken plain-language sentence and parses amount, date, account, category, currency and tags; a Quick Entry card sits on the Overview; the App Store listing claims about two seconds per transaction; expenses, income and transfers can also be started from interactive Home Screen widgets and Control Center.** All claims are the developer's own. — [App Store: MoneyCoach](https://apps.apple.com/us/app/moneycoach-ai-budget-planner/id989642198), [MoneyCoach features](https://moneycoach.ai/features) (snippets)
- **Lunch Money mobile: long-press on the "+" button creates a transfer (v2.2 to 2.3). Web (2019 to 2020, older): Enter in the amount field saves; new manual transactions default to the last-used currency; optional auto-negative sign.** A v2.6.1 fix: the keypad was covering the Save button in the Budget view on iOS. — [App Store: Lunch Money](https://apps.apple.com/gb/app/lunch-money/id6739028463) (snippet), [Lunch Money legacy changelog](https://lunchmoney.app/changelog), [Lunch Money changelog #280](https://feedback.lunchmoney.app/changelog) (fetched)

### Inferences
- Minimum taps for a Copilot manual expense, counted from the documented steps: +, type, name, amount, Save, so roughly 4 taps plus typing when defaults are right. Not measured.
- Shared principles: defaults for everything except amount and name; type chosen with words ("Expense"/"Refund", "Income", "Transfer") rather than a plus/minus sign; primary and secondary actions on the same button (tap = expense, long-press = transfer).
- A calculator-capable keypad (YNAB) helps with split bills and currency conversion at entry time.
- Save must stay above the keypad; Lunch Money shipped a bug where it did not.
- For a private app, a Control Center or widget entry point (MoneyCoach) may save more time than any in-app optimisation.

### Gaps
- Whether any of these apps open amount-first with the keypad already up: not confirmed in text for any of them.
- Keypad layouts, field order in YNAB's and MoneyCoach's editors, and real tap counts: need screenshots or hands-on use.
- Emma and Monarch manual-entry flows: not found.

## 7. Empty states and onboarding

### Takeaway
Thin evidence. What exists points to two ideas: an explicit "done" state for the review inbox, and delaying smart features until the user has reviewed enough transactions, with the review card itself explaining that.

### Cited Findings
- **Copilot (clone spec, unverified): after "MARK AS REVIEWED" the To Review card shows "All caught up".** — [Vibecode: Copilot Money clone template](https://www.vibecodeapp.com/templates/copilot-money) (fetched)
- **Copilot: suggestions switch on after 30 reviewed transactions, and the review card carries a nudge that reviewing unlocks this.** — [Copilot help: Quick Start Guide](https://help.copilot.money/en/articles/11157550-quick-start-guide), [Nicelydone: Copilot components](https://nicelydone.club/examples/apps/copilot-money/components) (snippets)
- **Copilot works with budgeting turned off: the pace line falls back to last month's spending.** — [Copilot help: Optional Budgeting](https://help.copilot.money/en/articles/6282850-optional-budgeting) (snippet)
- **YNAB: when the review queue is empty, Card Mode leads on to the next job (cover overspending, revisit skipped).** — [YNAB What's New](https://www.ynab.com/whats-new) (fetched)
- **Emma: features are unlocked through "quests".** — [Emma blog: Emma Quests](https://emma-app.com/blog/emma-quests-how-to-unlock-emma-features) (snippet; not read in full)

### Inferences
- An inbox that reaches a visible zero state ("All caught up") is the reward loop for daily review.
- Sensible fallbacks (last month as the budget) mean the main chart is never empty on day one.
- Chaining the end of one task into the next (YNAB) is an alternative to a dead-end empty state.

### Gaps
- Onboarding screens, first-run flows and empty-list illustrations for all six apps: I found no reliable text source. Mobbin or screen recordings would settle this.

## 8. What reviewers and designers praise or criticise about each app's look

### Takeaway
Copilot is praised for restraint plus colour in the right places: a calm surface, native feel, animated charts, bright category tags. The repeated criticism of the others is density on a phone (Monarch), utilitarian looks and too-frequent change (YNAB), and confusing navigation (Emma).

### Cited Findings
- **Copilot: 2024 Apple Design Awards finalist (Innovation); Apple cited an approachable interface, high-quality animations and "colorful, elegant, easy-to-parse charts".** — [Gear Patrol](https://www.gearpatrol.com/tech/apple-design-awards-best-iphone-apps/), [Apple Newsroom](https://www.apple.com/newsroom/2024/06/apple-announces-winners-of-the-2024-apple-design-awards/) (snippets)
- **Copilot describes its own interface as "polished and deliberately calm".** — [Copilot FAQ](https://www.copilot.money/faq) (snippet)
- **Copilot: "Clean, uncluttered interfaces", likened to a first-party Apple app and credited to being fully native.** — [Beancount forum comparison thread](https://beancount.io/forum/t/copilot-vs-monarch-vs-ynab-which-premium-budget-app-is-worth-it/98) (snippet)
- **Copilot: categorisation UI, net-worth chart animation and widgets rated best in class (2026).** — [budgetingapp.net](https://budgetingapp.net/tools/copilot/) (snippet)
- **Copilot marketing site (not the app): near-black navy canvas #000814 rather than pure black, text at 90% white, one blue #1C6CFF reserved for calls to action, colour otherwise limited to tilted candy-coloured category tags, depth from inset shadows rather than drop shadows, 112px display headline with tight tracking.** — [Blake Crosley guide](https://blakecrosley.com/guides/design/copilot-money) (fetched), [stylr.dev: Copilot Money style](https://stylr.dev/styles/copilot-money) (snippet)
- **Copilot criticism: one user reported a learning curve before the UI "clicked".** — [Blind thread](https://teamblind.com/post/co-pilot-vs-monarch-vs-ynab-and-why-uhixrv6o) (snippet)
- **Monarch: dashboard called "information-dense in the best way" on desktop, but mobile is rated "Good, slightly cluttered", with net worth and budget crammed onto one screen and small text; a Reddit quote (5 Nov 2025, relayed second-hand): "The web app is 5 stars, but the mobile app feels a bit cramped."** — [Beancount forum](https://beancount.io/forum/t/copilot-vs-monarch-vs-ynab-which-premium-budget-app-is-worth-it/98), [EarnifyHub comparison](https://earnifyhub.com/finance-money/ynab-vs-monarch-vs-copilot-2026), [Tooliverse review](https://tooliverse.ai/tools/monarch-money) (snippets)
- **YNAB: mobile is "more utilitarian than beautiful"; App Store reviewers call the app "visually cluttered", want it to open on the budget rather than Home, complain that interface changes arrive too fast to learn, and report mis-taps when updating categories.** — [EarnifyHub comparison](https://earnifyhub.com/finance-money/ynab-vs-monarch-vs-copilot-2026), [App Store: YNAB](https://apps.apple.com/us/app/ynab/id1010865877) (snippets)
- **Emma: Google Play reviewers describe a confusing layout where things are hard to find ("Horrible UI"); a 2019 community thread says the budget view does not show how much of the total is already allocated; against that, one comparison picks Emma over Snoop and Plum as the most polished UI.** — [Google Play: Emma](https://play.google.com/store/apps/details?id=com.emmaprod&hl=en_GB), [Emma Community thread (2019, older)](https://community.emma-app.com/t/budgeting-with-emma/421), [GoCancelIt comparison](https://gocancelit.com/playbook/tools-reviews/emma-vs-snoop-vs-plum) (snippets)
- **Lunch Money mobile: a UK App Store reviewer calls it streamlined and minimalist; visual redesign in v2.0.0 (6 Sep 2025).** — [App Store: Lunch Money](https://apps.apple.com/gb/app/lunch-money/id6739028463) (snippet)
- **MoneyCoach: featured by Apple in "Apps We Love" 2018 to 2021 and shown in the WWDC20 keynote (developer's own press kit); v11 adopted Liquid Glass across the app.** — [MoneyCoach press kit](https://moneycoach.ai/blog/press-kit-moneycoach) (snippet), [MoneyCoach 11](https://moneycoach.ai/blog/introducing-moneycoach-11-for-ios26) (fetched)

### Inferences
- What makes Copilot read as "beautiful", across sources: a quiet base (off-black or off-white, off-white text), a single accent for actions, colour reserved for categories and status, motion on charts, and a small number of things per screen. None of this depends on Copilot's specific palette.
- The Monarch and YNAB complaints share a cause: too many jobs on the phone home screen. A phone home screen should answer one question and link out.
- YNAB's "too many changes" complaint is a reminder that a stable layout has value to a daily user.
- Several comparison sites cited here read like SEO pages and may not reflect hands-on testing; the Apple, help-centre and changelog sources are the firm ones.

### Gaps
- No first-hand Reddit threads were retrieved (search returned none directly); Reddit sentiment here is second-hand.
- No designer teardown from Mobbin, UX Collective, Built for Mars or Growth.Design was found for any of the six apps.
- No interview in which Copilot's team explains specific app design decisions was found; Apple's Developer Spotlight on Copilot exists ([link](https://developer.apple.com/news/?id=m1mmw99d)) but is about five years old and was not read.
- App typography for all six apps (typeface, sizes, weights): not found.
