#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.7in, y: 0.62in){{/if}}{{else}}(x: 0.7in, y: 0.62in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 9.7pt, fill: black);
#set par(justify: true, leading: 0.68em, spacing: 0.68em);
#set list(indent: 0.6em, body-indent: 0.5em, spacing: 0.52em);

#let burgundy = rgb("{{#if style}}{{#if style.accentColor}}{{style.accentColor}}{{else}}#6f1d2b{{/if}}{{else}}#6f1d2b{{/if}}");
#let muted = rgb("#555555");

#let section_heading(title) = block(
  width: 100%,
  above: 1.6em,
  below: 0.82em,
  inset: (bottom: 5pt),
  stroke: (bottom: 0.5pt + burgundy),
  sticky: true,
)[
  #text(size: 11pt, weight: "bold", fill: burgundy)[#title]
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

// Traditional academic heading
#align(center)[
  #set par(justify: false)
  #set text(hyphenate: false)
  #block(above: 0pt, below: 0.65em)[
    #text(size: 22pt, weight: "bold")[
      {{personalDetails.firstName}} {{personalDetails.lastName}}
    ]
  ]
  {{#if personalDetails.jobTitle}}
  #block(above: 0pt, below: 0.55em)[#text(size: 10.5pt, fill: burgundy)[{{personalDetails.jobTitle}}]]
  {{/if}}
  #let contactItems = (
    {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
    {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
    {{#each socialLinks}}{{#if link}}[{{#if href}}#link("{{href}}")[{{link}}]{{else}}{{link}}{{/if}}],{{/if}}{{/each}}
  )
  #if contactItems.len() > 0 [
    #block(above: 0pt, below: 0pt)[#text(size: 8.7pt)[#contactItems.join([  |  ])]]
  ]
]
#block(width: 100%, above: 0.6em, below: 0.5em)[
  #line(length: 100%, stroke: (paint: black, thickness: 0.7pt))
]

{{#if professionalSummary.summary}}
#section_heading[RESEARCH PROFILE]
#block(width: 100%, above: 0pt, below: 0.85em)[
  {{professionalSummary.summary}}
]
{{/if}}

{{#each education}}
  {{#if @first}}
  #section_heading[EDUCATION]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 1.15em)[
    #entry_header((
      [#text(weight: "bold")[{{degree}}]],
      [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
      {{#if school}}[#emph[{{school}}]], [#text(fill: muted)[{{address}}]],{{else}}{{#if address}}[], [#text(fill: muted)[{{address}}]],{{/if}}{{/if}}
    ))
    {{#if description}}
    #block(width: 100%, above: 0.6em, below: 0pt)[
      {{description}}
    ]
    {{/if}}
  ]
{{/each}}

{{#each workExperience}}
  {{#if @first}}
  #section_heading[RESEARCH AND PROFESSIONAL EXPERIENCE]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 1.15em)[
    #entry_header((
      [#text(weight: "bold")[{{jobTitle}}]],
      [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
      {{#if employer}}[#emph[{{employer}}]], [#text(fill: muted)[{{address}}]],{{else}}{{#if address}}[], [#text(fill: muted)[{{address}}]],{{/if}}{{/if}}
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
  #section_heading[SELECTED RESEARCH AND PROJECTS]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 1.15em)[
    #entry_header((
      [#text(weight: "bold")[{{projectName}}{{#if builtAt}}  |  {{builtAt}}{{/if}}]],
      [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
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
  #section_heading[METHODS, TOOLS, AND LANGUAGES]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 0.55em)[#text(weight: "bold")[{{skill}}:] {{description}}]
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
