#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.62in, y: 0.55in){{/if}}{{else}}(x: 0.62in, y: 0.55in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 9.5pt, fill: rgb("#172033"));
#set par(justify: true, leading: 0.68em, spacing: 0.68em);
#set list(indent: 0.6em, body-indent: 0.5em, spacing: 0.52em);

#let accent = rgb("{{#if style}}{{#if style.accentColor}}{{style.accentColor}}{{else}}#0f766e{{/if}}{{else}}#0f766e{{/if}}");
#let muted = rgb("#526071");

#let section_heading(title) = block(
  width: 100%,
  above: 1.55em,
  below: 0.78em,
  inset: (bottom: 5pt),
  stroke: (bottom: 0.5pt + accent.lighten(35%)),
  sticky: true,
)[
  #text(size: 10.5pt, weight: "bold", fill: accent)[#title]
]

#let entry_header(rows) = block(
  width: 100%,
  above: 0pt,
  below: 0pt,
  sticky: true,
)[
  #grid(
    columns: (1fr, auto),
    column-gutter: 10pt,
    row-gutter: 4.5pt,
    align: (left, right),
    ..rows
  )
]

// Header
#block(width: 100%, above: 0pt, below: 0.35em)[
  #set par(justify: false)
  #set text(hyphenate: false)
  #block(above: 0pt, below: 0.65em)[
    #text(size: 25pt, weight: "bold", fill: rgb("#102a43"))[
      {{personalDetails.firstName}} {{personalDetails.lastName}}
    ]
  ]
  {{#if personalDetails.jobTitle}}
  #block(above: 0pt, below: 0.55em)[#text(size: 11pt, weight: "bold", fill: accent)[{{personalDetails.jobTitle}}]]
  {{/if}}
  #let contactItems = (
    {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
    {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
    {{#each socialLinks}}{{#if link}}[{{#if href}}#link("{{href}}")[{{link}}]{{else}}{{link}}{{/if}}],{{/if}}{{/each}}
  )
  #if contactItems.len() > 0 [
    #block(above: 0pt, below: 0pt)[#text(size: 8.5pt, fill: muted)[#contactItems.join([  \/  ])]]
  ]
]
#block(width: 100%, above: 0.6em, below: 0.5em)[
  #line(length: 100%, stroke: (paint: accent, thickness: 1.4pt))
]

{{#if professionalSummary.summary}}
#section_heading[PROFILE]
#block(width: 100%, above: 0pt, below: 0.85em)[
  {{professionalSummary.summary}}
]
{{/if}}

{{#each skills}}
  {{#if @first}}
  #section_heading[TECHNICAL SKILLS]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 0.55em)[#text(weight: "bold")[{{skill}}:] {{description}}]
{{/each}}

{{#each workExperience}}
  {{#if @first}}
  #section_heading[EXPERIENCE]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 1.15em)[
    #entry_header((
      [#text(weight: "bold", size: 10pt)[{{jobTitle}}]],
      [#text(fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
      {{#if employer}}[#text(weight: "bold", fill: accent)[{{employer}}]], [#text(fill: muted)[{{address}}]],{{else}}{{#if address}}[], [#text(fill: muted)[{{address}}]],{{/if}}{{/if}}
    ))
    {{#if description}}
    #block(width: 100%, above: 0.6em, below: 0pt)[
      {{description}}
    ]
    {{/if}}
  ]
{{/each}}

{{#each projects}}
  {{#if @first}}
  #section_heading[SELECTED PROJECTS]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 1.15em)[
    #entry_header((
      [#text(weight: "bold")[{{projectName}}{{#if builtAt}}  /  {{builtAt}}{{/if}}]],
      [#text(fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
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
