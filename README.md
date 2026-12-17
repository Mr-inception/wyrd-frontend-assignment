# All work: "What do I do first?"

Run: `python -m http.server 8000`, then open http://localhost:8000

## 3 questions at 10 am
1. What is late or due today, and who owns it?
2. What is blocked?
3. What is waiting on a client and needs a follow-up?

## What changed and why
**Removed:** the nine-column table. Every row looked the same, so urgent work was hidden. All nine fields are still shown on each item. The sidebar is hidden on phones, where the client filter covers it.

**Grouped:** items are split into Late or due today, Blocked, Waiting on client, Upcoming and Done. Each item appears once. Blocked wins over late, and late wins over client review, so the counts add up to the total.

**Moved:** three counts sit at the top, one per question. "Days late" and the owner's full name sit beside each title. Upcoming and Done are collapsed.

## States
- Normal: the default page
- Empty: `?data=empty`
- Overloaded: `?data=5x` (each item copied 5 times; long sections show 10, the rest behind a click)

## AI use
I used Claude to read the brief, plan the layout and write the HTML, CSS and JavaScript. I ran each step locally and checked the result.