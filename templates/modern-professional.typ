#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.65in, y: 0.6in){{/if}}{{else}}(x: 0.65in, y: 0.6in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 9.7pt, fill: rgb("#263238"));
#set par(justify: true, leading: 0.58em);

#let accent = rgb("{{#if style}}{{#if style.accentColor}}{{style.accentColor}}{{else}}#3454d1{{/if}}{{else}}#3454d1{{/if}}");
#let pale = rgb("#eef2ff");
#let muted = rgb("#64748b");

// Modern color-block header
#let headerBody = [
  #text(size: 23pt, weight: "bold", fill: white)[
    {{personalDetails.firstName}} {{personalDetails.lastName}}
  ]
  #v(0.05em);
  #text(size: 11pt, fill: rgb("#e8edff"))[{{personalDetails.jobTitle}}]
  #v(0.45em);
  #let contactItems = (
    {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
    {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
    {{#each socialLinks}}{{#if link}}[{{#if label}}{{label}}: {{/if}}{{link}}],{{/if}}{{/each}}
  )
  #if contactItems.len() > 0 [
    #text(size: 8.5pt, fill: white)[#contactItems.join([  |  ])]
  ]
]
#block(
  width: 100%,
  fill: accent,
  inset: (x: 18pt, y: 14pt),
  radius: 5pt,
)[
  {{#if hasPhoto}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 14pt,
    align: horizon,
    headerBody,
    [
      #box(
        width: 58pt,
        height: 58pt,
        radius: 50%,
        clip: true,
        stroke: 2pt + white,
      )[#image("/profile-photo.jpg", width: 100%, height: 100%, fit: "cover")]
    ],
  )
  {{else}}
  #headerBody
  {{/if}}
]

{{#if professionalSummary.summary}}
#v(0.65em);
#box(fill: pale, inset: (x: 7pt, y: 3pt), radius: 3pt)[
  #text(size: 10.5pt, weight: "bold", fill: accent)[PROFILE]
]
#v(0.28em);
{{professionalSummary.summary}}
{{/if}}

{{#each workExperience}}
  {{#if @first}}
  #v(0.65em);
  #box(fill: pale, inset: (x: 7pt, y: 3pt), radius: 3pt)[
    #text(size: 10.5pt, weight: "bold", fill: accent)[EXPERIENCE]
  ]
  #v(0.32em);
  {{/if}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [#text(size: 10.2pt, weight: "bold")[{{jobTitle}}]],
    [#text(fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
  )
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [#text(fill: accent, weight: "bold")[{{employer}}]],
    [#text(fill: muted)[{{address}}]],
  )
  {{#if description}}
  #v(0.18em);
  {{description}}
  {{/if}}
  #v(0.5em);
{{/each}}

{{#each projects}}
  {{#if @first}}
  #v(0.15em);
  #box(fill: pale, inset: (x: 7pt, y: 3pt), radius: 3pt)[
    #text(size: 10.5pt, weight: "bold", fill: accent)[PROJECTS]
  ]
  #v(0.32em);
  {{/if}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [#text(weight: "bold")[{{projectName}}{{#if builtAt}}  |  {{builtAt}}{{/if}}]],
    [{{#if startDate}}#text(fill: muted)[{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}]{{else}}{{#if endDate}}#text(fill: muted)[{{endDate}}]{{/if}}{{/if}}],
  )
  {{#if description}}
  #v(0.15em);
  {{description}}
  {{/if}}
  #v(0.45em);
{{/each}}

#grid(
  columns: (1fr, 1fr),
  column-gutter: 18pt,
  [
    {{#each education}}
      {{#if @first}}
      #v(0.15em);
      #box(fill: pale, inset: (x: 7pt, y: 3pt), radius: 3pt)[
        #text(size: 10.5pt, weight: "bold", fill: accent)[EDUCATION]
      ]
      #v(0.32em);
      {{/if}}
      #text(weight: "bold")[{{degree}}] \
      {{school}} \
      #text(size: 8.5pt, fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}{{#if address}}{{#if startDate}}  |  {{else}}{{#if endDate}}  |  {{/if}}{{/if}}{{address}}{{/if}}]
      {{#if description}}
      #v(0.12em);
      {{description}}
      {{/if}}
      #v(0.4em);
    {{/each}}
  ],
  [
    {{#each skills}}
      {{#if @first}}
      #v(0.15em);
      #box(fill: pale, inset: (x: 7pt, y: 3pt), radius: 3pt)[
        #text(size: 10.5pt, weight: "bold", fill: accent)[SKILLS]
      ]
      #v(0.32em);
      {{/if}}
      #text(weight: "bold")[{{skill}}] \
      {{description}}
      #v(0.28em);
    {{/each}}
  ],
)

{{#each customSections}}
  {{#if sectionTitle}}
  #v(0.6em);
  #box(fill: pale, inset: (x: 7pt, y: 3pt), radius: 3pt)[
    #text(size: 10.5pt, weight: "bold", fill: accent)[{{sectionTitle}}]
  ]
  #v(0.28em);
  {{/if}}
  {{#if sectionContent}}
  {{sectionContent}}
  #v(0.45em);
  {{/if}}
{{/each}}
