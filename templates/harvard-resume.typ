#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.6in, y: 0.6in){{/if}}{{else}}(x: 0.6in, y: 0.6in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 10pt);
#set par(justify: true, leading: 0.68em, spacing: 0.68em);
#set list(indent: 0.6em, body-indent: 0.5em, spacing: 0.52em);

#let accent = {{#if style}}{{#if style.accentColor}}rgb("{{style.accentColor}}"){{else}}black{{/if}}{{else}}black{{/if}};

#show link: underline

#let section_heading(title) = block(
  width: 100%,
  above: 1.65em,
  below: 0.85em,
  inset: (bottom: 5.5pt),
  stroke: (bottom: 0.55pt + accent),
  sticky: true,
)[
  #text(size: 12.5pt, weight: "bold", fill: accent)[#title]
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
    row-gutter: 4.5pt,
    align: (left, right),
    ..rows
  )
]

// Header
#align(center)[
  #set par(justify: false)
  #set text(hyphenate: false)
  #block(above: 0pt, below: 0.65em)[#text(size: 23pt, weight: "bold")[{{personalDetails.firstName}} {{personalDetails.lastName}}]]
  {{#if personalDetails.jobTitle}}
  #block(above: 0pt, below: 0.55em)[#text(size: 10.5pt)[{{personalDetails.jobTitle}}]]
  {{/if}}
  #let contactItems = (
    {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
    {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
    {{#each socialLinks}}{{#if link}}[{{#if href}}#link("{{href}}")[{{link}}]{{else}}{{link}}{{/if}}],{{/if}}{{/each}}
  )
  #if contactItems.len() > 0 [
    #block(above: 0pt, below: 0.7em)[#text(size: 9pt)[#contactItems.join([  |  ])]]
  ]
]

{{!-- ================= Profile Summary ================= --}}
{{#if professionalSummary.summary}}
#section_heading[Profile Summary]
#block(width: 100%, above: 0pt, below: 0.85em)[
  {{professionalSummary.summary}}
]
{{/if}}

{{!-- ================= Work Experience ================= --}}
{{#each workExperience}}
{{#if @first}}
#section_heading[Work Experience]
{{/if}}
#block(width: 100%, above: 0pt, below: 1.15em)[
  #entry_header((
    {{#if employer}}[#text(weight: "bold")[{{employer}}]], [{{address}}],{{else}}{{#if address}}[], [{{address}}],{{/if}}{{/if}}
    [{{#if jobTitle}}#text(weight: "bold")[{{jobTitle}}]{{/if}}], [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
  ))
  {{#if description}}
  #block(width: 100%, above: 0.6em, below: 0pt)[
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
#block(width: 100%, above: 0pt, below: 0.55em)[#text(weight: "bold")[{{skill}}:] {{description}}]
{{/each}}

{{!-- ================= Education ================= --}}
{{#each education}}
{{#if @first}}
#section_heading[Education]
{{/if}}
#block(width: 100%, above: 0pt, below: 1.15em)[
  #entry_header((
    {{#if school}}[#text(weight: "bold")[{{school}}]], [{{address}}],{{else}}{{#if address}}[], [{{address}}],{{/if}}{{/if}}
    [{{degree}}], [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
  ))
  {{#if description}}
  #block(width: 100%, above: 0.6em, below: 0pt)[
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
#block(width: 100%, above: 0pt, below: 1.15em)[
  #entry_header((
    [#text(weight: "bold")[{{projectName}}{{#if builtAt}} | {{builtAt}}{{/if}}]],
    [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
  ))
  {{#if description}}
  #block(width: 100%, above: 0.6em, below: 0pt)[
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
#block(width: 100%, above: 0pt, below: 1.15em)[
  {{sectionContent}}
]
{{/if}}
{{/each}}
