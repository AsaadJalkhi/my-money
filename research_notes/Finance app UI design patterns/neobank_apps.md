# Neobank and wallet iOS apps: transferable UI/UX patterns (Revolut, Monzo, Wise, Cash App, Apple Wallet / Apple Card, Wio, Mashreq Neo)

Research date: 13 Dec 2026. Read this first:

- Source quality is uneven. First-party design write-ups with layout specifics are rare. Exact sizes, weights and hex values for the live apps were mostly NOT found; where a number appears below it is sourced, and where it is missing it is listed under Gaps.
- "(snippet only)" means the page could not be fetched (HTTP 403 or paywall) and the finding rests on a search-result summary of it, not on my reading of the page. Treat as lower confidence.
- No app screenshots were inspected in this research (no Mobbin or App Store image review). The quickest way to settle the visual gaps is to look at the App Store screenshots or the installed apps directly.
- Items marked "Unverified recollection" under Gaps are from my general knowledge of these apps, not from a source found in this session. They are not confirmed for the 2025-2026 versions.

## Home screen hierarchy: first number, what sits under it, and multi-account display

### Takeaway
The consistent pattern is one dominant balance, a single row of 3-4 actions directly beneath it, then accounts/pots as a horizontally scrolling card row, then recent activity. The recurring criticism is the same in every multi-account app: carousels and promo cards push the thing people actually want (the transaction list, the core action) below the fold.

### Cited Findings
- Revolut: on the home screen attention goes first to the balance on a blue gradient; secondary actions sit behind grey icons; bright orange and green accents are reserved for promotions such as referrals, not for core actions (article about 15 months old, snippet only) — [Medium, Leah Zielinski](https://medium.com/@leahszielinski/revolut-breaking-down-the-send-money-user-flow-51d2dd697e90)
- Revolut: the action row under the balance is "Add money, Move, Details, More"; account switching is "buried in a swipeable carousel" (critique from an undated personal case study, snippet only) — [Revolut Home Screen Redesign for Neurodivergent Users (PDF)](https://files.catbox.moe/6huoq0.pdf)
- Revolut: "Add money" sits at the upper left directly beneath the balance (snippet only) — [Finbold review](https://finbold.com/review/revolut-review/)
- Revolut: home screen widgets can be added, rearranged and removed (snippet only) — [Revolut mobile banking page](https://www.revolut.com/en-IE/ways-to-bank/mobile-banking/)
- Revolut: described as "modular widgetization"; the home "functions like a modular operating system" rather than "a static list of rows"; users pin what matters to the top; navigation is "hub-and-spoke" (return to a customisable dashboard, then branch out), avoiding deep nesting (Feb 2026) — [Gapsy Studio](https://gapsystudio.com/blog/financial-app-design/)
- General rule from the same article: the balance "should be the loudest element on the screen"; use tabular figures so "$1,111.00 must take up the same width as $8,888.00" (Feb 2026) — [Gapsy Studio](https://gapsystudio.com/blog/financial-app-design/)
- Monzo (redesign of 1 Nov 2023, still the basis of the current Home): "See your latest activity across all your Monzo accounts summarised in one place"; users can "Customise what you see in your Home screen, in what order, and with what level of detail" via profile (top left) > "Edit layout", which sets order and visibility of Accounts, Pots and Savings Pots; "spotlights" are tappable insight tiles on balances, bills, spending and budgets — [Monzo blog](https://monzo.com/blog/the-new-and-improved-home-screen)
- Monzo: the reason for the redesign was product sprawl (Plus, Premium, Flex, savings pots, Trends, connected accounts); the overriding experiment goal was "do no harm" (snippet only) — [Monzo blog, change aversion](https://monzo.com/blog/how-we-measured-change-aversion-with-our-new-home-screen)
- Monzo criticism: pots were shown as a horizontal stack, which suits people with many pots poorly; a user who relies on pots daily preferred the old at-a-glance view; another complaint was that the transaction list was demoted to a sub-screen while pots and virtual cards were promoted. Monzo added a "View as list" option in the Pots section's three-dot menu (2023-2024 threads, snippet only) — [Monzo Community megathread](https://community.monzo.com/t/app-evolution-feedback-megathread/141702/1)
- Wise (Sept 2025): returning users see horizontally scrolling currency cards; praised as "easy to interpret" with a clear cue to scroll, criticised because "these cards dominate the screen space" and push the transfer calculator below an "Invite and earn" promo. "Send" "is not very well emphasized" — [Pratt IXD critique](https://ixd.prattsi.org/2025/09/design-critique-wise-ios-app/)
- Wise: multi-currency balances carry flag chips (third-party spec, snippet only) — [Spectr](https://www.spectr.to/gallery/wise)
- Cash App: before the Nov 2025 refresh, available balance sat at the top of the home screen with Pay and Request buttons, and tabs "Money" and "Activity" (mid-2024, snippet only) — [WalletHub](https://wallethub.com/answers/ca/cash-app-home-screen-2140763239/)
- Apple Card: summary buttons for Weekly, Monthly and Yearly Activity sit below Card Balance in Wallet; the transaction list below is labelled "Latest Card Transactions" (snippet only) — [Apple Support](https://support.apple.com/en-us/HT209489)
- Wio Personal: App Store screenshots show a "Welcome back" greeting above a breakdown of funds by type (Accounts, Investments); a savings screen shows a "total savings" figure with progress toward goals (third-party description of the screenshots, snippet only) — [mwm.ai listing](https://mwm.ai/apps/wio-personal/1658472726)
- Wio: Spaces are labelled sub-balances inside one account (e.g. "Rent", "Travel Fund", "Emergency"), each "tracked separately in the app"; "everything lives on the main banking screen" (undated, about 2026) — [bestcreditcard.ae](https://www.bestcreditcard.ae/blog/wio-credit-card-wio-spaces-review)
- Wio criticism: no interface customisation; a "Cards" button disappeared after an update (Wio replied it moved under "Spend" in the Hub); some find the UI oversimplified; loan prompts make the app feel like "an advertising billboard" (snippet only) — [App Store reviews](https://apps.apple.com/ae/app/wio-personal/id1658472726?see-all=reviews&platform=iphone); [masarif.ae](https://masarif.ae/banks/wio-bank/reviews)
- Mashreq Neo: the Mashreq and Mashreq NEO apps were merged into one "Mashreq UAE" app with a single login and a personalised dashboard showing customer-specific card offers (coverage about three years old, snippet only) — [The Fintech Times](https://thefintechtimes.com/mashreq-enhances-digital-neo-experience-for-customers-by-launching-mashreq-uae-banking-app/)

### Inferences
- For a single-user tracker the safest home order is: one total (largest type on screen, tabular figures), one action row, accounts as a compact list rather than a carousel, then the transaction feed on the same screen. The Monzo and Wise complaints both come from carousels and tiles displacing the feed.
- Monzo's fix is worth copying directly: offer a list view for pots/accounts and let the user reorder and hide sections ("Edit layout"). In a private app with a known, small number of accounts, a fixed list is simpler than a carousel.
- Revolut's colour rule transfers well: keep the core screen near-monochrome and spend accent colour only on the few things that need attention.
- A private app has no promos, so the biggest source of clutter in these apps (invite cards, loan prompts) simply does not apply; the space can go to the feed.

### Gaps
- Balance font size and weight in any of the apps: not found in any source.
- Exact current tab-level layout of Revolut, Cash App (post Nov 2025), Wio and Mashreq home screens: no authoritative description found. Would be settled by App Store screenshots or Mobbin.
- Whether Wio shows Spaces as cards, a list or a carousel: not found.
- Mashreq Neo: no current design-level source found at all; only an older merger press story and unrelated portfolio pieces.
- Unverified recollection: Revolut shows a small account label above a large centred balance with round icon buttons under it; Monzo shows account cards with pots as tiles beneath; Wise opens on a "Total balance" figure above the currency cards. Not confirmed for 2026.

## Transaction list rows: density, logos vs icons, grouping, amount alignment, income colouring, pending/declined

### Takeaway
Documented evidence here is thin. What is sourced: merchant logo plus clean merchant name is the standard row identity (Monzo, Apple Card), with a category colour or emoji as the fallback, and pending items are kept inside the list and included in totals rather than hidden. Row density, day totals and income colouring were not confirmed by any source.

### Cited Findings
- Monzo: the app is modelled as "a reverse-chronological stream of events" with transactions as one feed item type; each merchant object carries a logo, an emoji, address and location (snippet only) — [Monzo developer docs](https://docs.monzo.com/)
- Monzo: merchant name, merchant logo URL and transaction emoji are separate fields, so a row can fall back from logo to emoji (snippet only) — [IFTTT Monzo trigger](https://ifttt.com/monzo/triggers/card_purchase)
- Monzo: feed search shows a summary line "£x spent, £x average" above results; a bug report notes it says "spent" even when results are incoming payments (older thread, snippet only) — [Monzo Community](https://community.monzo.com/t/context-of-phrasing-on-feed-search-screen/86233)
- Apple Card: shows a clear merchant name and location rather than the jumbled merchant IDs other issuers show; merchant category colour, map location and contact details come from Apple Maps (snippet only) — [9to5Mac guide](https://9to5mac.com/guides/apple-card/page/6/); [Wikipedia](https://en.wikipedia.org/wiki/Apple_Card)
- Apple Card: in activity views purchases are grouped by type, each with an icon in its category colour; pending transactions count toward Total Spending for the period (snippet only) — [Apple Support](https://support.apple.com/en-us/HT209489)
- Apple Card: "Latest Card Transactions" covers the last month; older months and years are listed further down the same screen as drill-ins (snippet only) — [Apple Support](https://support.apple.com/en-us/HT209489)
- Revolut: a card payment can go from pending to "reverted" when the merchant cancels or never collects the authorisation; a later charge by the merchant is labelled a "delayed payment" (snippet only) — [Revolut help](https://help.revolut.com/en-US/help/card-payments-withdrawals/paying-by-card-issues/declined-card-payments/why-has-my-card-payment-been-reverted/)
- Wio: card transactions show a category tag in real time on every row (undated, about 2026) — [bestcreditcard.ae](https://www.bestcreditcard.ae/blog/wio-credit-card-wio-spaces-review)

### Inferences
- A three-level identity fallback is the transferable pattern: merchant logo, then category emoji/icon in the category colour, then a neutral initial. Monzo's data model is built for exactly this.
- Cleaning the merchant name is as important as the logo. Apple's praise is specifically about replacing raw bank strings with a readable name.
- Use distinct, plainly named states rather than one "pending" bucket: pending, reverted (authorisation dropped, money back) and delayed (charged later). Revolut's vocabulary is a good model for a tracker fed by bank SMS/notifications, where authorisations and settlements arrive separately.
- Apple's "older months collapse into rows at the bottom" keeps the main list short without pagination; suitable for a single-user app.

### Gaps
- Row height, logo diameter, number of text lines per row: not found for any app.
- Day grouping with per-day totals: not confirmed by any source for any app.
- Amount alignment and income vs spending colour: not confirmed by any source.
- Declined-payment row styling: not found.
- Unverified recollection: Monzo and Revolut group rows under day headers, right-align amounts, show spending in the neutral text colour with no minus-red, and show incoming money with a "+" (green in Monzo); Monzo shows a day total on the day header; Apple Card rows show merchant, city and relative time with the Daily Cash percentage as a small badge. Not confirmed for 2026; check the apps.

## Transaction detail screens: contents, category change, notes, receipts, split

### Takeaway
The best-documented patterns are Apple Card's detail (amount, map, merchant, reward earned) and Revolut's category change that asks whether to apply to one transaction or to all past and future ones from the merchant.

### Cited Findings
- Apple Card: opening a transaction shows the charge amount, the Daily Cash earned on it and a map of the purchase location (snippet only) — [Apple Support](https://support.apple.com/en-us/119575)
- Apple Card: from an activity view, tapping a category or "Show Merchants" drills into individual purchases and sellers (2019, snippet only) — [AppleInsider](https://appleinsider.com/articles/19/04/04/how-the-apple-card-will-assist-in-managing-your-finances)
- Revolut: category is edited on the transaction details screen; tapping the current category opens a list of alternatives, with (+) to create a custom one; a follow-up prompt offers two scopes, just this transaction or every past and future payment from the same merchant (snippet only) — [Revolut help](https://help.revolut.com/en-US/help/accounts/budget-and-analytics/how-to-assign-and-adjust-categories-for-your-transactions/)
- Revolut: "Split bill" lives inside an individual payment opened from the transaction list; even split by default, per-person amounts editable; recurring payments can be auto-split via "This and future payments" (snippet only) — [Revolut help](https://help.revolut.com/en-US/help/adding-money/with-money-from-friends-or-relatives/splitting-bill/)
- Revolut receipts: conflicting. The help index lists an article "Split a bill by scanning receipts" (content not retrieved) — [Revolut help](https://help.revolut.com/en-US/help/transfers/); third-party blogs that promote competing apps say Revolut only splits by amount — [Splitty](https://splittyapp.com/learn/revolut-bill-splitting/)
- Wio: the app shows which Space a payment draws from and which rewards cap it counts toward (undated, about 2026) — [bestcreditcard.ae](https://www.bestcreditcard.ae/blog/wio-credit-card-wio-spaces-review)
- Design-critique idea (portfolio concept, not the live app): give failed transactions a direct route to help from the screen where the problem occurred (snippet only) — [woo-ux.com](https://www.woo-ux.com/revolut)

### Inferences
- The "this one / all from this merchant, past and future" prompt is the single most useful detail-screen pattern for a tracker: one correction trains the categoriser.
- The same scope wording ("This and future payments") can be reused for any rule-like edit, such as renaming a merchant or marking something recurring.
- A detail screen for a tracker can mirror Apple's order: amount first, then where (map or merchant), then metadata, then edit actions.

### Gaps
- Notes and receipt attachment on transactions in Revolut, Monzo and Wise: no source found in this session.
- Full field list and order on Monzo's and Wise's detail screens: not found.
- Unverified recollection: Monzo's detail screen has a map header, large amount, category chip, notes field, "Add receipt", "Split this bill" and a count/average of visits to that merchant. Not confirmed for 2026.

## Amount entry: keypad-first screens and taps to complete

### Takeaway
Cash App is the reference: the amount keypad is the landing screen, so the core task starts with zero navigation. Wise shows the other good pattern for conversions: two linked fields that update each other instantly, with the primary button disabled until a value exists.

### Cited Findings
- Cash App: "While most banks show you a login screen or a dashboard, Cash App shows you a keypad"; its "most radical design decision was making the 'Send Money' input the landing screen"; there is "neither a dashboard to check nor a menu to navigate"; on opening "you are already performing the core task" (Feb 2026) — [Gapsy Studio](https://gapsystudio.com/blog/financial-app-design/)
- Cash App: default flow is enter an amount, then tap "request" or "pay"; bold colour and large text are called strengths (snippet only) — [DesignRush](https://www.designrush.com/best-designs/apps/cash-app)
- Cash App: a calculator-style keyboard is available the moment the home screen loads; navigation is limited to footer buttons and top-of-screen access, no hamburger menu (2018, old, snippet only) — [Pratt IXD critique 2018](https://ixd.prattsi.org/2018/01/design-critique-cash-iphone-ios-application/)
- Cash App: dollar figures and the in-app keypad use a monospace face (Cash Sans Mono); signature colour Cash Green #00d54b; dark canvas by default (unofficial token extraction, snippet only) — [webdesignhot](https://www.webdesignhot.com/design.md/cash-app/)
- Wise (Sept 2025): two value fields (send, receive); "Entering a value in either field instantly updates the other"; currency dropdown on each field; an animated "<" cue prompts for a number; "Continue" is disabled until a value is entered; "the absence of visual distractions reinforces the app's credibility". Criticism: the exchange rate in the top right is tappable but has "low visibility as an actionable element" — [Pratt IXD critique](https://ixd.prattsi.org/2025/09/design-critique-wise-ios-app/)
- General guidance: essential actions "should be accessible in three taps or fewer" (Feb 2026) — [Gapsy Studio](https://gapsystudio.com/blog/financial-app-design/)
- Concept design note: pairing a large numeric input with a custom keypad is used to cut input errors (concept app, snippet only) — [Lavesh Sumant case study](https://laveshsumant.com/ux-case-study-premium-digital-banking-app/)

### Inferences
- For manual entry in a tracker, open "add" straight onto a large amount with a custom keypad; choose category, account and note afterwards with defaults pre-filled. That is amount, then one confirm: roughly as many taps as there are digits plus one.
- Monospaced or tabular digits stop the amount from jittering while typing.
- For a multi-currency user (AED plus others), Wise's linked two-field entry is the right model: type in either currency, see the other update live.

### Gaps
- Cash App's exact keypad layout, amount size and tap count in the post Nov 2025 version: not found. Whether the keypad is still the landing screen after that refresh is not confirmed.
- Revolut's and Monzo's amount entry screens: no sourced description (the Revolut send-flow article could not be fetched).

## Navigation: tabs, tab bar style, central action button, sheets

### Takeaway
Few tabs and a customisable home beat deep menus; evidence on exact tab sets is weak. Wise removed a central Send button from its tab bar and reviewers now say Send is under-emphasised, which is a useful caution in both directions.

### Cited Findings
- Wise (Sept 2025): primary navigation is a bottom bar, apparently four tabs; a previous version had a central Send button in the navigation that was later removed; the reviewer proposes restoring Send as a fifth, prominent item — [Pratt IXD critique](https://ixd.prattsi.org/2025/09/design-critique-wise-ios-app/)
- Cash App (mid-2024, before the Nov 2025 refresh): bottom navigation of "Money" and "Activity" tabs, a profile icon, plus Pay and Request buttons (snippet only) — [WalletHub](https://wallethub.com/answers/ca/cash-app-home-screen-2140763239/); a Money tab still existed after the refresh, with the card at the top of it — [Cash App on X, Nov 2025](https://x.com/CashApp/status/1990865255157641401)
- Cash App (13 Nov 2025): Moneybot, an AI assistant, is presented as "Helpful, AI-Powered Navigation": users type a command (send money, check weekly spending, schedule a payment) and it acts after confirmation — [Abduzeedo](https://abduzeedo.com/cash-apps-new-design-language-and-ai-assistant-moneybot); [Nasdaq press release](https://www.nasdaq.com/press-release/introducing-cash-app-releases-see-whats-new-2025-11-13)
- Revolut: "hub-and-spoke" via a customisable dashboard rather than deep nesting (Feb 2026) — [Gapsy Studio](https://gapsystudio.com/blog/financial-app-design/); analytics is entered from an icon at the top right of the Home tab rather than its own tab (snippet only) — [Revolut help](https://help.revolut.com/en-US/help/accounts/budget-and-analytics/how-can-i-see-my-spending-and-income-analytics/)
- Monzo: settings and layout editing are behind the profile avatar at the top left of Home — [Monzo blog](https://monzo.com/blog/the-new-and-improved-home-screen)
- Apple Card: secondary functions sit in a three-dot menu on the card screen; a "Recurring" entry was reportedly added there with iOS 27 (dated 14 Sept 2026 by a niche site; single low-authority source, snippet only) — [jerrycards.com](https://www.jerrycards.com/news/ios-27-apple-card-recurring-upcoming-transactions-2026)
- Wio: features are grouped under a "Hub" (Cards moved under "Spend" in the Hub); users complained when a top-level button moved (snippet only) — [App Store reviews](https://apps.apple.com/ae/app/wio-personal/id1658472726?see-all=reviews&platform=iphone)
- Stress actions such as "Freeze Card" should be reachable in a single tap (Feb 2026) — [Gapsy Studio](https://gapsystudio.com/blog/financial-app-design/)

### Inferences
- For a single-user tracker, two or three destinations are enough (Home/feed, Insights, maybe Pots), with insights also reachable from a tile on Home as Revolut and Monzo do.
- The primary action (add a transaction) deserves a permanent, obvious control. Wise's history suggests that hiding it costs clarity.
- Put settings and rarely used tools behind an avatar or a three-dot menu, not a tab.
- Moving a top-level control between versions triggers complaints (Wio, Monzo); pick the structure once.

### Gaps
- Current tab names and counts for Revolut, Monzo, Cash App (post refresh), Wio and Mashreq: no authoritative source found. Evidence for a Revolut five-item bar came only from an unofficial clone and is not reliable.
- Use of bottom sheets vs full-screen pushes in each app: not found in any source.
- Tab bar styling under iOS 26 "Liquid Glass" in these apps: not researched.

## Spending insights screens: chart types and minimalism

### Takeaway
Apple Card is the minimal extreme (one bar per day or week, coloured by category mix, with a plain category list beneath). Revolut is the flexible extreme (bar, pie or line; group by category, merchant, country, currency or card). Monzo sits between, with three tabs and a line graph against a target. All three share one structure: a total at the top, one chart, then a ranked list that drills into transactions.

### Cited Findings
- Apple Card: Weekly Activity opens a colour-coded bar chart, one bar per day; each bar's fill mixes the category colours of that day's purchases; swiping moves back through earlier weeks; below the chart a category list gives transaction counts and exact totals; the palette cannot be changed; exact proportions cannot be read off the blended bars, only a general sense of the mix (2019, old, snippet only) — [AppleInsider](https://appleinsider.com/articles/19/04/04/how-the-apple-card-will-assist-in-managing-your-finances)
- Apple Card category colours: red Health, orange Food and drink, yellow Shopping, green Travel, blue Transportation, purple Services, pink Entertainment; the same palette tints the digital card face, each colour area scaled to spend in that category (snippet only) — [creditcards.com](https://www.creditcards.com/card-advice/apple-card-colors/); [Bustle](https://www.bustle.com/p/why-does-the-apple-card-change-colors-heres-what-each-color-means-18669982)
- Apple Card: views are Weekly, Monthly and Yearly; past periods show a note under Total Spending saying how much more or less was spent than the period before (snippet only) — [Apple Support](https://support.apple.com/en-us/HT209489)
- Apple Card (iOS 27, reported 14 Sept 2026): "Recurring" has an "Upcoming" monthly calendar of expected charges and an "All" list of repeating merchants (single low-authority source, snippet only) — [jerrycards.com](https://www.jerrycards.com/news/ios-27-apple-card-recurring-upcoming-transactions-2026)
- Revolut: entry is a "Spent" widget and an "Income" widget on Home, each showing a comparison with the previous period; the analytics screen is headed by the current cycle's total with a chart beneath; chart types bar, pie and line, with a line graph for comparison against last period; group by category, merchant, country, currency or card; time frames one week to one year or custom (about 19 months old, snippet only) — [Revolut help](https://help.revolut.com/en-US/help/accounts/budget-and-analytics/how-can-i-see-my-spending-and-income-analytics/)
- Revolut: the breakdown sits under the chart with a dropdown to change grouping; a top-3 view of highest categories/merchants/countries with "See all"; tapping a bar (day, week or month) refilters the breakdown; tapping any category or merchant opens its transactions for the period (snippet only) — [Revolut help AU](https://help.revolut.com/en-AU/help/app-features/budgeting-and-analytics/how-can-i-see-a-spending-breakdown-by-category-or-merchant-or-country/); [Revolut help DE](https://www.revolut.com/en-DE/help/my-accounts/budgeting-and-analytics/how-can-i-see-a-spending-breakdown-by-category)
- Monzo Trends: three tabs, Balance, Spending and Target; Summary (and its single dial) was retired on 21 Dec 2025 in favour of an interactive graph tracking progress against a spending goal; the Target tab's "left to spend" subtracts upcoming scheduled payments and included categories; the Spending tab splits by category and merchant by month or year (snippet only) — [Monzo help](https://monzo.com/help/budgeting-overdrafts-savings/web-the-differences-between-Summary-and-Trends)
- Monzo criticism: two differently computed "Left to Spend" numbers (Balance minus Upcoming vs Target minus Spent) confused users; the chart orientation, where under budget plots above the line, clashed with one user's mental model; a false "You've spent all your overall budget this month" notification appeared with £1,137 remaining (2022-2025 threads, snippet only) — [Monzo Community](https://community.monzo.com/t/monzo-left-to-spend-missing-feature-old-monzo-design/153058); [Monzo Community](https://community.monzo.com/t/youve-spent-all-your-overall-budget-this-month/175728)
- Copilot Money (not in scope but cited as the visual benchmark): "neon-on-black", high-contrast "green vs. grey", haptic tick "for every data point" when scrubbing a graph (Feb 2026) — [Gapsy Studio](https://gapsystudio.com/blog/financial-app-design/)

### Inferences
- A minimal insights screen needs three things only: period total with a one-line comparison to the previous period, one bar chart, and a ranked category list with counts and totals that drills into transactions.
- Apple's blended bars trade precision for calm; the list underneath carries the exact numbers. This split (chart for shape, list for figures) is the reusable idea.
- Tapping a bar to refilter the list (Revolut) removes the need for a separate date picker.
- Use one fixed colour per category everywhere (rows, chart, detail). Apple's seven-colour set shows a small fixed palette is enough.
- Show exactly one "left to spend" number with one definition. Monzo's two definitions are a documented source of confusion.
- "Top 3 plus See all" keeps the first screen short.

### Gaps
- Whether Apple's 2019 bar design is unchanged in the 2026 Wallet: not confirmed; the Apple Support article text retrieved does not describe the chart. The AppleInsider page itself could not be fetched.
- Apple Card "ring": the task mentions a coloured category ring. No source found for a category ring in spending activity. Unverified recollection: the ring in Apple Card is the payment-amount wheel (drag to choose how much to pay, colour shifting from red through yellow to green as interest falls), not a spending chart.
- Exact visuals of Monzo Trends' graphs and Revolut's default chart: not found.

## Savings pots / goals: visuals and progress

### Takeaway
The shared pattern is a named, pictured container with saved amount over target and a thin progress bar. Monzo's most distinctive addition is a marker on the bar showing where you should be by today to hit the goal date.

### Cited Findings
- Monzo Pots goals (launched 2 Aug 2018, old): set in the create/edit Pot flow; saved amount on top, target beneath, progress bar alongside; a notification when the target is reached (snippet only) — [Monzo blog](https://monzo.com/blog/2018/08/02/pots-goals)
- Monzo US (about three years old): adding a goal date puts a vertical marker on the bar showing the on-track position; the required daily, weekly or monthly contribution is calculated from amount and date; an automatic deposit is one more tap; round-up savings get their own running total on the Pot screen (snippet only) — [Monzo US blog](https://monzo.com/us/blog/monzo-us-blog/pot-goals)
- Monzo: pots take a name, an image and a goal; Monzo suggests an image that depicts the goal; round-ups go to the nearest pound via a "Round up transactions" toggle, to one pot at a time (2019, old, snippet only) — [Monzo blog](https://monzo.com/blog/2019/05/07/how-to-save-money-with-monzo)
- Monzo: pots on Home appear as a horizontal stack by default with a "View as list" alternative (snippet only) — [Monzo Community megathread](https://community.monzo.com/t/app-evolution-feedback-megathread/141702/1)
- Wio: page headings "Total saved" and "Saving Spaces"; flexible spaces take automatic or manual deposits until the goal is hit; fixed spaces have 1, 3, 6 or 12-month terms; setup asks for a goal and a deadline (snippet only) — [wio.io](https://wio.io/personal-save)
- Wio: screenshots show a "total savings" balance with progress toward goals, examples "Fixed Saving Space" and a "New Car" fund (third-party description, snippet only) — [mwm.ai listing](https://mwm.ai/apps/wio-personal/1658472726)
- Wio Business: a "Saving spaces" section lower on the home dashboard has a + icon to add a space; target amount and date are optional; when the goal is reached funds are not moved automatically (Business app, not Personal; snippet only) — [Wio help desk](https://desk.wio.io/support/solutions/articles/501000414632-wio-business-flexi-saving-spaces-user-guide-faqs)
- Revolut Pockets: set money aside automatically for bills and Direct Debits, with presets such as Housing, Bills or Subscriptions funded by a recurring transfer (snippet only) — [App Store listing](https://apps.apple.com/bg/app/revolut/id932493382); [Finbold](https://finbold.com/review/revolut-review/)

### Inferences
- A pot card needs only: image or emoji, name, saved amount (large), target (small), thin bar. Add the on-track marker when a date exists; it answers "am I behind?" without a second chart.
- Show a "Total saved" figure above the pots list (Wio), so pots read as part of one number rather than separate accounts.
- Make target and date optional so a pot can be a plain bucket (Wio Business, Revolut Pockets for bills).
- Translate the goal into a per-week or per-month amount (Monzo); it is more actionable than a percentage.

### Gaps
- Whether Wio uses a bar, ring or percentage for Space progress: not found.
- Revolut's Savings Vault visuals (image tile, progress style): no source found in this session.
- Mashreq Neo goals: nothing found.
- Current (2026) Monzo pot card appearance: sources are 2018-2023.

## Payment notifications: wording and structure

### Takeaway
Monzo's push format is the clearest model: category emoji, amount and merchant in one sentence, then a running "spent today" total. Speed is part of the design: the challenger banks notify in about 3 to 4 seconds, and that immediacy is what made the feature feel special.

### Cited Findings
- Monzo push format (thread is several years old): emoji, then "You spent £5.75 in SSP Airport Services. You've spent £345 today." (snippet only) — [Monzo Community](https://community.monzo.com/t/payment-notification-emojis/119918)
- Monzo: the emoji is derived from merchant data (users point to merchant category codes), e.g. burger for restaurants, car for petrol, money-with-wings for payday or paying someone; the merchant name always accompanies it; mismatches happen (a Subway purchase got a burger); seasonal or merchant-specific sets exist (old threads, snippet only) — [Monzo Community](https://community.monzo.com/t/transaction-emoji/86468)
- Monzo: an earlier (prepaid-era) notification showed remaining balance instead of spent-today; some users wanted it back, others raised privacy worries about a balance visible on the lock screen (old thread, snippet only) — [Monzo Community](https://community.monzo.com/t/including-balance-on-transaction-notifications/28258)
- Average time for a payment notification to arrive: Revolut 2.95s, Starling 3.65s, Monzo 3.83s, NatWest 5.35s, Metro Bank 11.01s, HSBC 12.05s, Barclays 15.68s. The early instant notification "felt like a superpower" and arrived "with a categorised emoji"; what was once magical "is now an expectation of the norm" (published 6 Feb 2023, edited 1 Apr 2025; rest of the article paywalled) — [Built for Mars, UX of Banking ch. 9](https://builtformars.com/case-studies/ux-banking-chapter-9)
- Monzo: a notification is sent when a pot's goal is reached (2018, snippet only) — [Monzo blog](https://monzo.com/blog/2018/08/02/pots-goals)
- Monzo failure case: a budget notification "You've spent all your overall budget this month" fired wrongly and eroded trust (snippet only) — [Monzo Community](https://community.monzo.com/t/youve-spent-all-your-overall-budget-this-month/175728)

### Inferences
- A "payment captured" card can follow Monzo's two-line structure. Line 1: category emoji or merchant logo, amount, merchant ("AED 23.50 at Carrefour"). Line 2: one piece of running context ("AED 345 spent today"). Nothing else.
- Choose the context line deliberately: spent today is safe on a lock screen; remaining balance is more useful but more private. For a single-user private app this can be a setting.
- Show the card immediately on capture, even before categorisation is certain, and let the emoji or category be corrected in place; speed matters more than completeness.
- Any alert based on a computed budget must be right every time; one false alarm is remembered.

### Gaps
- Exact notification wording for Revolut, Wise, Cash App, Apple Card, Wio and Mashreq: not found in any source this session.
- Whether Monzo's format is unchanged in 2026: not confirmed (sources are older).
- Unverified recollection: Apple Wallet's notification shows merchant name as title with amount and card beneath; Revolut's includes an emoji, amount, merchant and remaining balance. Not sourced.

## What designers praise and criticise about each app

### Takeaway
Praise goes to focus (Cash App's keypad, Apple Card's readable merchants, Wise's restraint, Monzo's friendly emoji and customisation). Criticism goes to density and displacement (Revolut's feature load, Monzo and Wise carousels pushing the feed or the core action down, Wio's prompts and moved buttons).

### Cited Findings
- Revolut praise: modular, personalisable home that combines "a bank, a crypto exchange, a travel agent, and a robo-advisor" without deep nesting (Feb 2026) — [Gapsy Studio](https://gapsystudio.com/blog/financial-app-design/). Criticism: a feature-heavy home that creates cognitive friction, with account switching hidden in a carousel (undated personal case study, snippet only) — [PDF case study](https://files.catbox.moe/6huoq0.pdf); payments get little visual emphasis on Home (snippet only) — [Medium](https://medium.com/@leahszielinski/revolut-breaking-down-the-send-money-user-flow-51d2dd697e90)
- Monzo praise: instant, emoji-categorised notifications; freezing a card takes a single click versus two at Revolut and Starling (snippet only) — [Built for Mars](https://builtformars.com/case-studies/ux-banking-chapter-9); [Crowdfund Insider](https://www.crowdfundinsider.com/2020/06/162358-banking-user-experience-ux-specialist-peter-ramsey-reveals-that-freezing-cards-at-digital-and-regular-banks-is-still-not-user-friendly/). Criticism: the 2023 Home demoted the transaction list and made pots a horizontal scroll (snippet only) — [Monzo Community megathread](https://community.monzo.com/t/app-evolution-feedback-megathread/141702/1)
- Wise praise (Sept 2025): "minimalist, monochrome interface, smart color accents, and subtle animations"; hierarchy built from "variations in weight and size". Criticism: "the abundance of features risks overwhelming first-time or less tech-savvy users"; Send under-emphasised — [Pratt IXD critique](https://ixd.prattsi.org/2025/09/design-critique-wise-ios-app/)
- Wise visual system (unofficial extractions of the web brand, not confirmed for the iOS app): forest green #163300 for most surfaces, lime #9fe870 kept for CTAs, active tabs and highlights; pill-shaped components; Wise Sans 900 for brand moments and Inter 600 elsewhere. Card radius is given as 10px by one source and 24px by another (conflict; snippet only) — [Refero](https://styles.refero.design/style/367c0c6e-73a7-441c-a8ff-91d139ac60dc); contradicted on radius by [shadcn.io](https://www.shadcn.io/design/wise)
- Wise criticism of the 2023 rebrand: the quick transfer-cost calculator disappeared from the previous home (snippet only) — [Hacker News](https://news.ycombinator.com/item?id=35036068)
- Cash App praise: "radical reductionism builds trust faster than institutional complexity" (Feb 2026) — [Gapsy Studio](https://gapsystudio.com/blog/financial-app-design/). Nov 2025 refresh: custom typeface Cash Sans with a refined scale; "Hyper Neon Green" likened to "digital phosphor"; 650+ new "geometric, modern, and expressive" icons; custom micro-animations and haptic feedback; described as "a recalibration of Cash App's personality" (13 Nov 2025) — [Abduzeedo](https://abduzeedo.com/cash-apps-new-design-language-and-ai-assistant-moneybot)
- Apple Card praise: readable merchant names and maps instead of raw IDs (snippet only) — [9to5Mac guide](https://9to5mac.com/guides/apple-card/page/6/). Limitation: blended bars give only a rough sense of category mix and the palette is fixed (2019, snippet only) — [AppleInsider](https://appleinsider.com/articles/19/04/04/how-the-apple-card-will-assist-in-managing-your-finances)
- Wio praise: "Ease of Use" (78 mentions) and "App Design & UX" (47) top the positive review themes; App Store rating 4.8 from about 6.9k ratings on the UAE store; real-time category tracking "well executed"; called the "most polished digital banking experience in the UAE" alongside Liv and Mashreq Neo (snippet only for the first two) — [mwm.ai](https://mwm.ai/apps/wio-personal/1658472726); [bestcreditcard.ae](https://www.bestcreditcard.ae/blog/wio-credit-card-wio-spaces-review). Criticism: no customisation, oversimplified in places, intrusive loan prompts (snippet only) — [masarif.ae](https://masarif.ae/banks/wio-bank/reviews)
- Mashreq: a designer's case study on Mashreq customer care (not Neo itself) found urgent help sat four clicks deep and moved it to the front (snippet only) — [gauravi.design](https://gauravi.design/case-mashreq.html)

### Inferences
- Borrow by trait: Cash App for the entry screen (one task, huge digits, one accent colour, haptics); Apple Card for the feed and insights (clean names, fixed category colours, one chart); Monzo for tone and notifications (emoji, plain sentences, running total); Wise for restraint (monochrome base, one accent kept for the primary action, hierarchy by weight and size); Revolut for the "this / all from merchant" edit pattern and tappable charts, not for its density.
- The common failure is letting secondary content outrank the feed. In a private app, resist adding tiles above the transaction list.
- A single accent colour used only for the primary action and positive states is the shared rule across Wise, Cash App and Revolut.

### Gaps
- No first-party design-team commentary from Revolut, Wise (wise.design post not retrieved), Cash App or Monzo ("How we built the new Home screen", 1 Nov 2023, not retrieved) was read in full.
- Growth.Design, Mobbin and UX Collective teardowns for these apps: none surfaced in searches; not reviewed.
- Mashreq Neo: no credible design praise or critique of the current app found. Only an independent Behance concept with very low engagement surfaced, which is not evidence about the live app.
