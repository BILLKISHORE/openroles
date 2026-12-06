# OpenRoles style file

One page. Every token in `apps/web/app/globals.css` and every part in `apps/web/components/ui` is re-skinned against this file. Swap a reference and rewrite its five lines to change the look.

Typefaces are fixed and are not covered here: Inter for text, Instrument Serif for headings.

## The three references

None of them is a website.

### 1. A boarding pass and its luggage tag

- Space: one solid band names the carrier, and everything else hangs off it.
- Space: fields sit in a row with no boxes around them. The gap does the separating.
- Type: a small plain label sits directly above a large value.
- Contrast: the stub is a different colour from the body, split by a perforation.
- Contrast: nothing is grey. A thing is either paper, ink or the carrier colour.

### 2. A printed station departure board

- Space: rows are slats with a thin gap between them, not lines drawn under text.
- Space: every row uses the same columns, so pay, place and visa line up down the page.
- Type: figures are tabular and right-aligned. Names are larger than everything else in the row.
- Contrast: the header row is solid ink with reversed text.
- Contrast: the row you point at fills with the line colour. There is no half state.

### 3. A colour-block paperback cover

- Space: the page is two or three flat fields stacked edge to edge, full width.
- Space: a narrow label column on the left, a wide content column on the right, on every band.
- Type: the title sits inside the colour field, large, left-aligned, never centred.
- Contrast: depth comes from one object overlapping the edge between two fields. No shadows.
- Contrast: one colour per book. Here that is one accent per site.

## Tokens

| Token | Value | Use |
|---|---|---|
| paper | `#ffffff` (dark: `#0f1218`) | page ground, tickets |
| ink | `#14171f` (dark: `#eef1f6`) | text, solid buttons, board headers, the privacy band |
| field | the site accent, full strength | the header and the title band of every page |
| tint | field mixed 10% into paper | the assistant band, the companies band, alternate slats |
| rule | ink at 14% | table cell lines only |
| radius, control | 4px | buttons and status labels |
| form field | tint fill on a 2px ink line, no box, no radius | inputs and selects |
| second action | underlined text, never a second button | "Clear", "Remove", "Run", "Delete my data" |
| radius, paper | 10px | the ticket and the chat panel |
| radius, band | 0 | every band and slat |
| shadow | none | |
| band padding | 4rem to 6rem | between fields |
| row padding | 1rem to 1.25rem | inside slats |

## Banned

- A second accent on one site. A company's own colour may mark that company's row.
- Card grids, and three equal columns.
- A hero with two buttons. One button, and the second action is a text link.
- Shadows, gradients and grey borders around boxes.
- Pill buttons, rounded chips and badges.
- Capital-letter labels, monospace labels, numbered section labels.
- Grey text on a colour field. On field, text is white.

## Layout spec

Every page starts with the field band: the header, then the page title in white. Below it the bands alternate paper and tint. Text is left-aligned throughout.

- Scout home: the field holds the headline on the left with one white button and a text link. On the right a ticket shows what a company receives. Its ink stub, listing what stays in the browser, hangs over the bottom edge of the field. Below: "How a search works" on paper as a label column and three stacked steps; the companies on tint as three slats, each marked with that company's colour; the privacy promise as a full-width ink band.
- Company home: the field holds the tagline, one button and a text link, then a strip of three boarding-pass fields. Below: the newest roles as slats on paper, then the careers agent on tint.
- Roles: title on field, the filter form and the slats on paper.
- Role detail: team, title and a strip of facts on field. Description and skills on paper, with the one action beside them.
- Profile, shortlist, how it works, conformance: title on field, content on paper. Tables use an ink header row and tinted alternate rows.
- Ask: the assistant on tint, the comparison table on paper.
