#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.65in, y: 0.6in){{/if}}{{else}}(x: 0.65in, y: 0.6in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 9.7pt, fill: rgb("#263238"));
#set par(justify: true, leading: 0.68em, spacing: 0.68em);
#set list(indent: 0.6em, body-indent: 0.5em, spacing: 0.52em);

#let accent = rgb("{{#if style}}{{#if style.accentColor}}{{style.accentColor}}{{else}}#3454d1{{/if}}{{else}}#3454d1{{/if}}");
#let pale = rgb("#eef2ff");
#let muted = rgb("#64748b");

#let section_heading(title) = block(
  width: 100%,
  above: 1.55em,
  below: 0.78em,
  sticky: true,
)[
  #box(fill: pale, inset: (x: 8pt, y: 3.5pt), radius: 3pt)[
    #text(size: 10.5pt, weight: "bold", fill: accent)[#title]
  ]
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

// Modern color-block header
#let headerBody = [
  #set par(justify: false)
  #set text(hyphenate: false)
  #block(above: 0pt, below: 0.65em)[
    #text(size: 23pt, weight: "bold", fill: white)[
      {{personalDetails.firstName}} {{personalDetails.lastName}}
    ]
  ]
  {{#if personalDetails.jobTitle}}
  #block(above: 0pt, below: 0.55em)[#text(size: 11pt, fill: rgb("#e8edff"))[{{personalDetails.jobTitle}}]]
  {{/if}}
  #let contactItems = (
    {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
    {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
    {{#each socialLinks}}{{#if link}}[{{#if href}}#link("{{href}}")[{{link}}]{{else}}{{link}}{{/if}}],{{/if}}{{/each}}
  )
  #if contactItems.len() > 0 [
    #block(above: 0pt, below: 0pt)[#text(size: 8.5pt, fill: white)[#contactItems.join([  |  ])]]
  ]
]
#block(
  width: 100%,
  fill: accent,
  inset: (x: 18pt, y: 15pt),
  radius: 5pt,
  below: 0.65em,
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
#section_heading[PROFILE]
#block(width: 100%, above: 0pt, below: 0.85em)[
  {{professionalSummary.summary}}
]
{{/if}}

{{#each workExperience}}
  {{#if @first}}
  #section_heading[EXPERIENCE]
  {{/if}}
  #block(width: 100%, above: 0pt, below: 1.15em)[
    #entry_header((
      [#text(size: 10.2pt, weight: "bold")[{{jobTitle}}]],
      [#text(fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
      {{#if employer}}[#text(fill: accent, weight: "bold")[{{employer}}]], [#text(fill: muted)[{{address}}]],{{else}}{{#if address}}[], [#text(fill: muted)[{{address}}]],{{/if}}{{/if}}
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
  #section_heading[PROJECTS]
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

{{#if education}}
  {{#if skills}}
    #grid(
      columns: (1fr, 1fr),
      column-gutter: 18pt,
      [
        #set par(justify: false)
        #set text(hyphenate: false)
        {{#each education}}
          {{#if @first}}
          #section_heading[EDUCATION]
          {{/if}}
          #block(width: 100%, above: 0pt, below: 1.15em)[
            {{#if degree}}#text(weight: "bold")[{{degree}}]{{#if school}} \ {{/if}}{{/if}}{{#if school}}{{school}}{{/if}}
            {{#if startDate}}
            \ #text(size: 8.5pt, fill: muted)[{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{#if address}}  |  {{address}}{{/if}}]
            {{else}}
            {{#if endDate}}
            \ #text(size: 8.5pt, fill: muted)[{{endDate}}{{#if address}}  |  {{address}}{{/if}}]
            {{else}}
            {{#if address}}
            \ #text(size: 8.5pt, fill: muted)[{{address}}]
            {{/if}}
            {{/if}}
            {{/if}}
            {{#if description}}
            #block(width: 100%, above: 0.6em, below: 0pt)[
              {{description}}
            ]
            {{/if}}
          ]
        {{/each}}
      ],
      [
        #set par(justify: false)
        #set text(hyphenate: false)
        {{#each skills}}
          {{#if @first}}
          #section_heading[SKILLS]
          {{/if}}
          #block(width: 100%, above: 0pt, below: 0.55em)[
            #text(weight: "bold")[{{skill}}]{{#if description}} \ {{description}}{{/if}}
          ]
        {{/each}}
      ],
    )
  {{else}}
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
  {{/if}}
{{else}}
  {{#if skills}}
    {{#each skills}}
      {{#if @first}}
      #section_heading[SKILLS]
      {{/if}}
      #block(width: 100%, above: 0pt, below: 0.55em)[
        #text(weight: "bold")[{{skill}}:] {{description}}
      ]
    {{/each}}
  {{/if}}
{{/if}}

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
