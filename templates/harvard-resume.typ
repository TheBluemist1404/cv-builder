#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.6in, y: 0.6in){{/if}}{{else}}(x: 0.6in, y: 0.6in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 10pt);
#set par(justify: true, leading: 0.58em, spacing: 0.58em);
#set list(indent: 0.55em, body-indent: 0.45em, spacing: 0.36em);

#let accent = {{#if style}}{{#if style.accentColor}}rgb("{{style.accentColor}}"){{else}}black{{/if}}{{else}}black{{/if}};

#show link: underline

#let section_heading(title) = block(
  width: 100%,
  above: 1.35em,
  below: 0.5em,
  inset: (bottom: 3.5pt),
  stroke: (bottom: 0.55pt + accent),
  sticky: true,
)[
  #text(size: 11.5pt, weight: "bold", fill: accent)[#title]
]

#let entry_header(rows) = block(
  width: 100%,
  above: 0pt,
  below: 0pt,
  sticky: true,
)[
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    row-gutter: 2pt,
    align: (left, right),
    ..rows
  )
]

// Header
#align(center)[
  #set par(justify: false)
  #set text(hyphenate: false)
  #block(above: 0pt, below: 0.25em)[#text(size: 23pt, weight: "bold")[{{personalDetails.firstName}} {{personalDetails.lastName}}]]
  {{#if personalDetails.jobTitle}}
  #block(above: 0pt, below: 0.35em)[#text(size: 10.5pt)[{{personalDetails.jobTitle}}]]
  {{/if}}
  #let contactItems = (
    {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
    {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
    {{#each socialLinks}}{{#if link}}[{{#if label}}{{label}}: {{/if}}{{link}}],{{/if}}{{/each}}
  )
  #if contactItems.len() > 0 [
    #block(above: 0pt, below: 0.2em)[#text(size: 9pt)[#contactItems.join([  |  ])]]
  ]
]

{{!-- ================= Profile Summary ================= --}}
{{#if professionalSummary.summary}}
#section_heading[Profile Summary]
#block(width: 100%, above: 0.28em, below: 0.45em)[
  {{professionalSummary.summary}}
]
{{/if}}

{{!-- ================= Work Experience ================= --}}
{{#each workExperience}}
{{#if @first}}
#section_heading[Work Experience]
{{/if}}
#block(width: 100%, above: 0pt, below: 0.8em)[
  #entry_header((
    {{#if employer}}[#text(weight: "bold")[{{employer}}]], [{{address}}],{{else}}{{#if address}}[], [{{address}}],{{/if}}{{/if}}
    [{{#if jobTitle}}#text(weight: "bold")[{{jobTitle}}]{{/if}}], [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
  ))
  {{#if description}}
  #block(width: 100%, above: 0.35em, below: 0pt)[
    {{description}}
  ]
  {{/if}}
]
{{/each}}

{{!-- ================= Skills ================= --}}
{{#each skills}}
{{#if @first}}
#section_heading[Skills]
{{/if}}
#block(width: 100%, above: 0pt, below: 0.32em)[#text(weight: "bold")[{{skill}}:] {{description}}]
{{/each}}

{{!-- ================= Education ================= --}}
{{#each education}}
{{#if @first}}
#section_heading[Education]
{{/if}}
#block(width: 100%, above: 0pt, below: 0.8em)[
  #entry_header((
    {{#if school}}[#text(weight: "bold")[{{school}}]], [{{address}}],{{else}}{{#if address}}[], [{{address}}],{{/if}}{{/if}}
    [{{degree}}], [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
  ))
  {{#if description}}
  #block(width: 100%, above: 0.35em, below: 0pt)[
    {{description}}
  ]
  {{/if}}
]
{{/each}}

{{!-- ================= Projects ================= --}}
{{#each projects}}
{{#if @first}}
#section_heading[Projects]
{{/if}}
#block(width: 100%, above: 0pt, below: 0.8em)[
  #entry_header((
    [#text(weight: "bold")[{{projectName}}{{#if builtAt}} | {{builtAt}}{{/if}}]],
    [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
  ))
  {{#if description}}
  #block(width: 100%, above: 0.35em, below: 0pt)[
    {{description}}
  ]
  {{/if}}
]
{{/each}}

{{!-- ================= Custom Sections ================= --}}
{{#each customSections}}
{{#if sectionTitle}}
#section_heading[{{sectionTitle}}]
{{/if}}
{{#if sectionContent}}
#block(width: 100%, above: 0pt, below: 0.8em)[
  {{sectionContent}}
]
{{/if}}
{{/each}}
