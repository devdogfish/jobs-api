// Cover letter layout. Letter text arrives as JSON in sys.inputs.letter (never Typst source).

#let font = ("Cambria", "Caladea")
#let size = (name: 18pt, contact: 9pt, body: 11pt)
#let paragraph-gap = 2pt // extra space between lines of the letter body
#let line-height = 1.1724 // Cambria ascender + descender, in em
#let lines(n, at) = v(n * line-height * at)

#let letter = json(bytes(sys.inputs.letter))
#set page(paper: "us-letter", margin: 54pt)
#set text(font: font, size: size.body, top-edge: 0.9502em, bottom-edge: -0.2222em, hyphenate: false)
#set par(leading: 0pt, spacing: 0pt)
#set document(title: "Cover letter")

#let body(content) = {
  par(leading: paragraph-gap, content)
  v(paragraph-gap)
  lines(1, size.body)
}

#align(center, text(size: size.name, strong(letter.name)))
#lines(0.2, size.name)
#align(center, text(size: size.contact, letter.contact))
#lines(2.25, size.contact)
#letter.date
#lines(1, size.body)
#strong(letter.employer) \
#letter.location \
Re: #letter.role
#lines(1.5, size.body)
Dear Hiring Manager,
#lines(1, size.body)
#body(letter.sentences.at(0))
#body(letter.sentences.at(1) + " " + letter.sentences.at(2))
#par(leading: paragraph-gap, letter.sentences.at(3))
#v(paragraph-gap)
#lines(1.5, size.body)
Sincerely,
#lines(1, size.body)
#strong(letter.name)
