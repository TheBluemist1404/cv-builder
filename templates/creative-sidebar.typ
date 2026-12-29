#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.52in, y: 0.52in){{/if}}{{else}}(x: 0.52in, y: 0.52in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 9.3pt, fill: rgb("#292524"));
#set par(justify: true, leading: 0.58em, spacing: 0.58em);
#set list(indent: 0.55em, body-indent: 0.45em, spacing: 0.36em);

#let ink = rgb("#292524");
#let coral = rgb("{{#if style}}{{#if style.accentColor}}{{style.accentColor}}{{else}}#c2415d{{/if}}{{else}}#c2415d{{/if}}");
#let blush = rgb("#fff1f2");
#let muted = rgb("#78716c");

#let main_heading(title) = block(
  width: 100%,
  above: 1.25em,
  below: 0.45em,
  sticky: true,
)[
  #text(size: 11pt, weight: "bold", fill: coral)[#title]
]

#let sidebar_heading(title) = block(
  width: 100%,
  above: 1.05em,
  below: 0.42em,
  inset: (top: 5pt),
  stroke: (top: 0.65pt + coral),
  sticky: true,
)[
  #text(size: 9.8pt, weight: "bold", fill: coral)[#title]
]

#let entry_header(rows) = block(
  width: 100%,
  above: 0pt,
  below: 0pt,
  sticky: true,
)[
  #grid(
    columns: (1fr, auto),
    column-gutter: 9pt,
    row-gutter: 2pt,
    align: (left, right),
    ..rows
  )
]

// Expressive asymmetric header
#block(
  width: 100%,
  stroke: (left: 4pt + coral),
  inset: (left: 12pt, y: 2pt),
  below: 0.9em,
)[
  #set par(justify: false)
  #set text(hyphenate: false)
  #block(above: 0pt, below: 0.2em)[
    #text(size: 25pt, weight: "bold", fill: ink)[
      {{personalDetails.firstName}} {{personalDetails.lastName}}
    ]
  ]
  {{#if personalDetails.jobTitle}}
  #block(above: 0pt, below: 0pt)[#text(size: 11.5pt, fill: coral, weight: "bold")[{{personalDetails.jobTitle}}]]
  {{/if}}
]

#grid(
  columns: (30%, 1fr),
  column-gutter: 20pt,
  [
    #block(
      width: 100%,
      fill: blush,
      inset: (x: 10pt, y: 10pt),
      radius: 6pt,
    )[
      #set par(justify: false)
      #set text(hyphenate: false)
      {{#if hasPhoto}}
      #align(center)[
        #box(
          width: 68pt,
          height: 68pt,
          radius: 50%,
          clip: true,
          stroke: (paint: coral, thickness: 1.5pt),
        )[#image("/profile-photo.jpg", width: 100%, height: 100%, fit: "cover")]
      ]
      #v(0.7em)
      {{/if}}
      #block(width: 100%, above: 0pt, below: 0.35em, sticky: true)[
        #text(size: 9.8pt, weight: "bold", fill: coral)[CONTACT]
      ]
      {{#if personalDetails.phoneNumber}}
      #block(width: 100%, above: 0pt, below: 0.25em)[{{personalDetails.phoneNumber}}]
      {{/if}}
      {{#if personalDetails.email}}
      #block(width: 100%, above: 0pt, below: 0.25em)[{{personalDetails.email}}]
      {{/if}}

      {{#each socialLinks}}
        {{#if link}}
        #block(width: 100%, above: 0pt, below: 0.3em)[
          {{#if label}}#text(weight: "bold")[{{label}}] \ {{/if}}{{link}}
        ]
        {{/if}}
      {{/each}}

      {{#each skills}}
        {{#if @first}}
        #sidebar_heading[SKILLS]
        {{/if}}
        #block(width: 100%, above: 0pt, below: 0.32em)[
          #text(weight: "bold")[{{skill}}]{{#if description}} \ {{description}}{{/if}}
        ]
      {{/each}}

      {{#each education}}
        {{#if @first}}
        #sidebar_heading[EDUCATION]
        {{/if}}
        #block(width: 100%, above: 0pt, below: 0.65em)[
          {{#if degree}}#block(width: 100%, above: 0pt, below: 0.15em)[#text(weight: "bold")[{{degree}}]]{{/if}}
          {{#if school}}#block(width: 100%, above: 0pt, below: 0.15em)[{{school}}]{{/if}}
          {{#if startDate}}
          #block(width: 100%, above: 0pt, below: 0.15em)[#text(size: 8.3pt, fill: muted)[{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}]]
          {{else}}
          {{#if endDate}}
          #block(width: 100%, above: 0pt, below: 0.15em)[#text(size: 8.3pt, fill: muted)[{{endDate}}]]
          {{/if}}
          {{/if}}
          {{#if address}}
          #block(width: 100%, above: 0pt, below: 0.15em)[#text(size: 8.3pt, fill: muted)[{{address}}]]
          {{/if}}
          {{#if description}}
          #block(width: 100%, above: 0.35em, below: 0pt)[
            {{description}}
          ]
          {{/if}}
        ]
      {{/each}}
    ]
  ],
  [
    {{#if professionalSummary.summary}}
    #block(width: 100%, above: 0pt, below: 0.45em, sticky: true)[
      #text(size: 11pt, weight: "bold", fill: coral)[ABOUT]
    ]
    #block(width: 100%, above: 0pt, below: 0.8em)[
      {{professionalSummary.summary}}
    ]
    {{/if}}

    {{#each workExperience}}
      {{#if @first}}
      #main_heading[EXPERIENCE]
      {{/if}}
      #block(width: 100%, above: 0pt, below: 0.8em)[
        #entry_header((
          [#text(size: 10pt, weight: "bold")[{{jobTitle}}]],
          [#text(size: 8.5pt, fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
          {{#if employer}}[#text(fill: coral, weight: "bold")[{{employer}}]], [#text(fill: muted)[{{address}}]],{{else}}{{#if address}}[], [#text(fill: muted)[{{address}}]],{{/if}}{{/if}}
        ))
        {{#if description}}
        #block(width: 100%, above: 0.35em, below: 0pt)[
          {{description}}
        ]
        {{/if}}
      ]
    {{/each}}

    {{#each projects}}
      {{#if @first}}
      #main_heading[SELECTED WORK]
      {{/if}}
      #block(width: 100%, above: 0pt, below: 0.8em)[
        #entry_header((
          [#text(weight: "bold")[{{projectName}}]],
          [#text(size: 8.5pt, fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
          {{#if builtAt}}[#text(fill: coral)[{{builtAt}}]], [],{{/if}}
        ))
        {{#if description}}
        #block(width: 100%, above: 0.35em, below: 0pt)[
          {{description}}
        ]
        {{/if}}
      ]
    {{/each}}

    {{#each customSections}}
      {{#if sectionTitle}}
      #main_heading[{{sectionTitle}}]
      {{/if}}
      {{#if sectionContent}}
      #block(width: 100%, above: 0pt, below: 0.8em)[
        {{sectionContent}}
      ]
      {{/if}}
    {{/each}}
  ],
)
