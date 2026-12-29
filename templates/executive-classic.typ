#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.72in, y: 0.65in){{/if}}{{else}}(x: 0.72in, y: 0.65in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 10pt, fill: rgb("#202020"));
#set par(justify: true, leading: 0.68em, spacing: 0.68em);
#set list(indent: 0.6em, body-indent: 0.5em, spacing: 0.52em);

#let navy = rgb("{{#if style}}{{#if style.accentColor}}{{style.accentColor}}{{else}}#1e3557{{/if}}{{else}}#1e3557{{/if}}");
#let gold = rgb("#9a6b22");
#let muted = rgb("#5f6368");

#let section_heading(title) = block(
  width: 100%,
  above: 1.65em,
  below: 0.85em,
  inset: (bottom: 5.5pt),
  stroke: (bottom: 0.55pt + rgb("#c6b38e")),
  sticky: true,
)[
  #align(center)[#text(size: 11pt, weight: "bold", fill: navy)[#title]]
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

// Refined executive masthead
#align(center)[
  #set par(justify: false)
  #set text(hyphenate: false)
  #block(above: 0pt, below: 0.65em)[
    #text(size: 24pt, weight: "bold", fill: navy)[
      {{personalDetails.firstName}} {{personalDetails.lastName}}
    ]
  ]
  {{#if personalDetails.jobTitle}}
  #block(above: 0pt, below: 0.55em)[#text(size: 11pt, tracking: 0.8pt, fill: gold)[{{personalDetails.jobTitle}}]]
  {{/if}}
  #let contactItems = (
    {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
    {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
    {{#each socialLinks}}{{#if link}}[{{#if href}}#link("{{href}}")[{{link}}]{{else}}{{link}}{{/if}}],{{/if}}{{/each}}
  )
  #if contactItems.len() > 0 [
    #block(above: 0pt, below: 0pt)[#text(size: 8.8pt, fill: muted)[#contactItems.join([  |  ])]]
  ]
]
#block(width: 100%, above: 0.6em, below: 0.5em)[
  #line(length: 100%, stroke: (paint: gold, thickness: 0.9pt))
]

{{#if professionalSummary.summary}}
#section_heading[EXECUTIVE PROFILE]
#block(width: 100%, above: 0pt, below: 0.85em)[
  {{professionalSummary.summary}}
]
{{/if}}

{{#each workExperience}}
  {{#if @first}}
  #section_heading[PROFESSIONAL EXPERIENCE]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 1.15em)[
    #entry_header((
      {{#if employer}}[#text(size: 10.3pt, weight: "bold", fill: navy)[{{employer}}]], [{{#if startDate}}#text(fill: muted)[{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}]{{else}}{{#if endDate}}#text(fill: muted)[{{endDate}}]{{/if}}{{/if}}],
      [#text(weight: "bold")[{{jobTitle}}]], [#text(fill: muted)[{{address}}]],{{else}}[#text(weight: "bold")[{{jobTitle}}]], [{{#if startDate}}#text(fill: muted)[{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}]{{else}}{{#if endDate}}#text(fill: muted)[{{endDate}}]{{/if}}{{/if}}],
      {{#if address}}[], [#text(fill: muted)[{{address}}]],{{/if}}{{/if}}
    ))
    {{#if description}}
    #block(width: 100%, above: 0.6em, below: 0pt)[
      {{description}}
    ]
    {{/if}}
  ]
{{/each}}

{{#each education}}
  {{#if @first}}
  #section_heading[EDUCATION]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 1.15em)[
    #entry_header((
      [#text(weight: "bold")[{{degree}}]],
      [#text(fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
      {{#if school}}[{{school}}], [#text(fill: muted)[{{address}}]],{{else}}{{#if address}}[], [#text(fill: muted)[{{address}}]],{{/if}}{{/if}}
    ))
    {{#if description}}
    #block(width: 100%, above: 0.6em, below: 0pt)[
      {{description}}
    ]
    {{/if}}
  ]
{{/each}}

{{#each skills}}
  {{#if @first}}
  #section_heading[CORE COMPETENCIES]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 0.55em)[#text(weight: "bold", fill: navy)[{{skill}}:] {{description}}]
{{/each}}

{{#each projects}}
  {{#if @first}}
  #section_heading[SELECTED INITIATIVES]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 1.15em)[
    #entry_header((
      [#text(weight: "bold")[{{projectName}}{{#if builtAt}}  |  {{builtAt}}{{/if}}]],
      [#text(fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
    ))
    {{#if description}}
    #block(width: 100%, above: 0.6em, below: 0pt)[
      {{description}}
    ]
    {{/if}}
  ]
{{/each}}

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
