// Résumé layout. Restyle here: every font, size, colour and gap is a named value below.
// The Markdown arrives as JSON rows in sys.inputs.rows (built by src/lib/markdownResume.ts),
// so résumé text is only ever data here, never Typst source.

#let font = ("Cambria", "Caladea")
#let margin = 25pt
#let ink = black
#let grey = rgb("#555555")
#let link-ink = rgb("#0b4fd6")
#let link-pill = rgb("#e6eefc")

#let size = (name: 20pt, section: 12pt, company: 11.5pt, body: 10pt, description: 9pt)
// Gaps are in line heights (1.17 × the row's font size), as in the original renderer.
#let gap = (
  entry: 1,          // blank line between experience entries
  section: 0.6,      // before a section heading
  subheading: 0.3,   // before a ### heading outside an entry
  entry-line: 0.15,  // between company, title and description
  bullet: 0.25,      // before each list item
  paragraph: 0.4,    // after the contact line and loose paragraphs
  rule-above: 0.125, // between a section title and its rule
  rule-below: 0.5,   // after a rule
)
#let bullet-indent = (unordered: 20pt, ordered: 28pt)
#let ascent = 0.9502em  // Cambria ascender
#let descent = 0.2222em // Cambria descender
#let line-height = 1.1724 // ascent + descent, in em

#set page(paper: "us-letter", margin: margin)
#set text(font: font, size: size.body, fill: ink, top-edge: ascent, bottom-edge: -descent, hyphenate: false)
#set par(leading: 0pt, spacing: 0pt, justify: false)
#set document(title: "Résumé")

#let icon = image(bytes(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#0b4fd6' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'><path d='M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'/><path d='M15 3h6v6'/><path d='M10 14L21 3'/></svg>",
), width: 7pt)

#let styled(run, upper-case) = {
  let body = run.text.split("\n").map(part => if upper-case { upper(part) } else { part }).join(linebreak())
  if run.at("bold", default: false) { body = strong(body) }
  if run.at("italic", default: false) { body = emph(body) }
  body
}

// Consecutive runs with the same link share one pale pill; body links end with an icon.
#let runs(row, upper-case: false) = {
  let groups = ()
  for run in row.runs {
    let target = run.at("link", default: none)
    if groups.len() > 0 and groups.last().link == target and target != none {
      groups.last().runs.push(run)
    } else {
      groups.push((link: target, runs: (run,)))
    }
  }
  for group in groups {
    let body = group.runs.filter(run => not run.at("icon", default: false)).map(run => styled(run, upper-case)).join()
    if group.link == none { body; continue }
    let small = group.runs.first().at("small", default: false)
    body = highlight(fill: link-pill, radius: 2.2pt, extent: 1.6pt, top-edge: 0.86em, bottom-edge: -0.28em, body)
    if group.runs.any(run => run.at("icon", default: false)) {
      // The icon box continues the pill; its bottom sits 0.08 × 7pt below the baseline.
      body += box(fill: link-pill, radius: (right: 2.2pt), baseline: 0.56pt,
        inset: (left: 2.4pt, right: 1.8pt), outset: (top: 0.86em - 6.44pt, bottom: 0.28em - 0.56pt, right: 1.6pt), icon)
    }
    // Links in the larger company line use body size, nudged up to sit centred on it.
    if small { body = text(size: size.body, baseline: -0.35 * (size.company - size.body), body) }
    link(group.link, text(fill: link-ink, body))
  }
}

#let row-size(row) = (
  if row.kind == "name" { size.name } else if row.kind == "section" { size.section }
  else if row.at("entryLine", default: none) == 0 { size.company }
  else if row.at("entryLine", default: none) == 2 { size.description } else { size.body }
)

#let rule(font-size) = {
  v(gap.rule-above * line-height * font-size)
  block(above: 0pt, below: 0pt, move(dx: -2pt, line(length: 100% + 3pt, stroke: 1pt)))
  v(gap.rule-below * line-height * font-size)
}

#for row in json(bytes(sys.inputs.rows)) {
  let s = row-size(row)
  let lh = line-height * s
  let entry = row.at("entryLine", default: none)
  let compact = row.at("compact", default: false)
  let bullet = row.at("bullet", default: none)
  let heading = row.kind == "section" or row.kind == "subheading"

  if row.kind == "rule" { rule(size.body); continue }

  v(lh * (
    if row.at("experienceStart", default: none) == "next" { gap.entry }
    else if row.kind == "section" { gap.section }
    else if heading and not compact { gap.subheading }
    else if entry == 1 or entry == 2 { gap.entry-line }
    else if bullet != none { gap.bullet } else { 0 }
  ), weak: false)

  let body = text(size: s, fill: if entry == 2 { grey } else { ink }, runs(row, upper-case: row.kind == "section"))
  if row.kind == "name" or row.kind == "contact" { body = align(center, body) }
  let indent = row.at("indent", default: 0) * 1pt
  if bullet != none {
    let width = if bullet == "•" { bullet-indent.unordered } else { bullet-indent.ordered }
    body = grid(columns: (width, 1fr), text(size: s, bullet), body)
  }
  // Headings and entry lines stay on the page with what follows them.
  block(width: 100%, above: 0pt, below: 0pt, sticky: heading or entry != none, pad(left: indent, body))

  if row.kind == "section" { rule(s) }
  else if row.kind == "contact" or (row.kind == "paragraph" and bullet == none and not compact) {
    v(gap.paragraph * lh)
  }
}
