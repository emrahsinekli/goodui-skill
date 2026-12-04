# Reviewing a UI

Use this for "review this page", "why does it look generic", "is this ready", or as the last pass of your own build.

## Steps

1. `node <skill>/scripts/goodui.mjs check <url>` (add `--dark` if the product has a dark theme). Read the report.
2. Open the fold screenshots at 390 and 1440, then the slices. Look at them as the reader would, using the tests below.
3. Rank what you found by harm to the reader: can't use it (broken, unreachable, unreadable) → hard to use (contrast, small targets, overflow, unclear words) → looks generic (taste tells) → polish.
4. Answer with a table, most harmful first, and nothing you did not see or measure:

| Where | What is wrong | Fix |
| --- | --- | --- |
| Hero, 390px | Page scrolls sideways: `.pricing-grid` is 412px wide | `grid-template-columns: minmax(0,1fr)` below 640px |
| "Book" buttons | White on #E07A5F is 3.1:1 | Darken accent to oklch(0.5 0.13 35) |

## The tests the numbers cannot do

- **First five seconds.** From the fold screenshot alone: what is this, who is it for, what should I do? If any answer is missing, that is the top finding.
- **Swap test.** Replace the product name with a competitor's. If the page still works, it says nothing specific.
- **Squint test.** Blur your eyes at the 1440 screenshot: one thing should stand out first, then a clear second level. Everything equal means no hierarchy.
- **Thumb test.** On the 390 screenshot: is the main action reachable and big enough, does anything sit under the browser bars, is text at least 16px?
- **One accessory.** Name the one element you would remove. Remove it.
- **Brief check.** Compare against the direction (or the brief): every decision that matches the generic version of this page needs a reason.
