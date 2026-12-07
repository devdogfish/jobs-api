// Layout for the data-driven POST /create-resume résumé. Data arrives as JSON in sys.inputs.resume.

#let font = ("Cambria", "Caladea")
#let size = (name: 20pt, section: 12pt, body: 10pt)
#let line-height = 1.1724 // Cambria ascender + descender, in em
#let lines(n, at: size.body) = v(n * line-height * at)

#let r = json(bytes(sys.inputs.resume))
#set page(paper: "us-letter", margin: 25pt)
#set text(font: font, size: size.body, top-edge: 0.9502em, bottom-edge: -0.2222em, hyphenate: false)
#set par(leading: 0pt, spacing: 0pt)
#set document(title: "Résumé")

#let icon = box(baseline: 0.5pt, image(bytes(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#555' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'><path d='M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'/><path d='M15 3h6v6'/><path d='M10 14L21 3'/></svg>",
), width: 7pt))
#let section(title) = {
  text(size: size.section, strong(title))
  lines(0.125, at: size.section)
  move(dx: -2pt, line(length: 100% + 3pt, stroke: 1pt))
  lines(0.5, at: size.section)
}
#let row(left, right) = grid(columns: (1fr, auto), left, right)
#let bullets(items) = for item in items { grid(columns: (20pt, 1fr), [•], item) }

#align(center, text(size: size.name, strong(r.name)))
#align(center, r.contact.map(part => {
  if part.link == none { part.text } else { link(part.link, if part.icon [#part.text#h(2pt)#icon] else { part.text }) }
}).join(" | "))
#lines(1)

#section("SUMMARY")
#r.summary
#lines(1)

#section("EXPERIENCE")
#for job in r.experience {
  row([#strong(job.role), #job.institution - #job.location], job.dates)
  bullets(job.bullets)
  lines(1)
}

#section("PROJECTS")
#for project in r.projects {
  let title = strong(project.title)
  if project.link != none { title = link(project.link, [#title#h(2pt)#icon]) }
  row([#title, #emph(project.subtitle)], project.dates)
  bullets(project.bullets)
  lines(1)
}

#section("EDUCATION")
#row(strong(r.education.university), strong(r.education.expectedGrad))
#row(r.education.degree, r.education.cumulativeGPA)
#emph(r.education.coursework)
#lines(1)

#section("SKILLS")
#for skill in r.skills [#strong(skill.label + ": ")#skill.value \ ]
