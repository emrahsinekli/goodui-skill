# Direction: decide before you build

A generated page looks generated because every axis was left at its default: the default font, the default accent, the default hero, the default three cards. A direction is a handful of decisions taken from the subject, written down before code so the build can be checked against them.

## Write these five lines

```
Subject:    what this is and the world it lives in (materials, tools, places, documents, era, vocabulary)
Reader:     who opens it, on what device, where, in what light, in what state of mind
Job:        the one thing the page must get done (one action, one understanding, one task)
Memorable:  the single element someone would describe to a friend; boldness goes here and nowhere else
Refuse:     the generic version of this page, named concretely, which you will not build
```

Then the tokens that follow from it:

```
Type:     display face + text face (or one family), and why they fit the subject
Colour:   4-6 named OKLCH values: ground, ink, muted ink, one accent, one signal if needed
Space:    density (airy marketing / compact tool) and the base unit
Shape:    radius and edges (sharp, soft, mixed by role), borders vs shadows vs tints
Motion:   the one moment that moves, and the speed of everything else
```

## Where the decisions come from

Look at the subject's own world and borrow from it, not from other websites.

- **Materials and objects.** A tide table, a barber's chair, a lab notebook, a shipping label, a ticket stub, a ledger, a recipe card. Their paper, ink, grids, rules, stamps and typefaces are free design material.
- **The vernacular.** How people in that field write and lay things out: train timetables are dense tables with tabular figures; a wine list has a rhythm of name, region, price; a code review is a diff. Using the field's own forms makes a page feel like it belongs.
- **The scene.** A night-shift nurse reads in a dim ward on a phone: dark, large, calm. A buyer compares plans at a desk in daylight: light, dense, exact. Light or dark, size and density come from here.
- **The job.** If the page exists to get a booking, the booking is the hero, not a description of it. If it exists to explain, the explanation is the hero.

## The default check

Before building, write one sentence describing the page a model would produce for this brief with no direction: "centred headline 'Streamline your X', purple gradient, three feature cards with icons, testimonials, pricing in three columns". Compare your plan to that sentence. Every part of your plan that matches it needs a reason from the subject, or it changes. Do this for real: it is the step that separates a decided page from a generated one.

## Two examples

The same instruction ("make a landing page") for two subjects.

**A neighbourhood barber in Kadıköy that takes bookings online.**
Subject: chairs, mirrors, hot towels, a hand-painted shop sign, a chalkboard price list, appointment book. Reader: locals on phones, often on the street, deciding in under a minute. Job: book a slot. Memorable: the chalkboard price list as the hero, each service a line with its price and a "book" link that opens today's free slots. Refuse: dark luxury "grooming lounge" template with a stock photo of a beard and a "Book now" button over it.
Type: a condensed sign-painter style display for names and prices, a plain humanist sans for the rest. Colour: chalk-black ground for the board only, warm paper for the page, one barber-pole red for actions. Motion: none except the slot list opening.

**An invoicing tool for freelance translators.**
Subject: invoices, word counts, language pairs, currencies, deadlines. Reader: a translator at a desk between jobs, in daylight, irritated by admin. Job: understand "this sends correct invoices in your client's currency in a minute", start free. Memorable: a real invoice that fills itself in as the visitor changes the word count and the language pair. Refuse: hero "Get paid faster" + gradient + dashboard screenshot tilted in 3D + three cards "Fast / Secure / Simple".
Type: a precise serif for the invoice (it is a document), a neutral grotesk for the interface. Colour: paper white, ink blue-black, one green for "paid". Motion: the invoice recalculating; nothing else moves.

Notice that neither direction is a "style". Both come from the subject, and neither would fit the other product.

## When the brief already decides

The brief's words win. "Use our brand colours", "dark mode only", "like Linear", "brutalist", a supplied font or palette: follow it exactly, even when it is on the refuse list, and still apply the floor (contrast, sizes, focus, overflow). Note in the report that the brief chose it.

## Redesign vs refinement

- **Refinement** (polish, fix, tidy): keep the existing identity, copy, behaviour and everything outside the request. Fix what `check` finds; do not restyle what works.
- **Redesign** (new look): the old look is evidence of what the product is, not a constraint. Write a new direction; keep the content, functions and facts. Do not land halfway (new colours on the old layout).
