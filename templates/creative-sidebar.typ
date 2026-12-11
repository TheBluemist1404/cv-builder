#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.52in, y: 0.52in){{/if}}{{else}}(x: 0.52in, y: 0.52in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 9.3pt, fill: rgb("#292524"));
#set par(justify: true, leading: 0.55em);

#let ink = rgb("#292524");
#let coral = rgb("{{#if style}}{{#if style.accentColor}}{{style.accentColor}}{{else}}#c2415d{{/if}}{{else}}#c2415d{{/if}}");
#let blush = rgb("#fff1f2");
#let muted = rgb("#78716c");

// Expressive asymmetric header
#grid(
  columns: (12pt, 1fr),
  column-gutter: 12pt,
  [#rect(width: 12pt, height: 54pt, fill: coral, radius: 3pt)],
  [
    #text(size: 25pt, weight: "bold", fill: ink)[
      {{personalDetails.firstName}} {{personalDetails.lastName}}
    ]
    #v(-0.05em);
    #text(size: 11.5pt, fill: coral, weight: "bold")[{{personalDetails.jobTitle}}]
  ],
)
#v(0.6em);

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
      #v(0.75em);
      {{/if}}
      #text(size: 10pt, weight: "bold", fill: coral)[CONTACT]
      #v(0.35em);
      {{#if personalDetails.phoneNumber}}{{personalDetails.phoneNumber}}{{#if personalDetails.email}} \ {{/if}}{{/if}}{{#if personalDetails.email}}{{personalDetails.email}}{{/if}}

      {{#each socialLinks}}
        {{#if link}}
        #v(0.3em);
        {{#if label}}#text(weight: "bold")[{{label}}] \ {{/if}}{{link}}
        {{/if}}
      {{/each}}

      {{#each skills}}
        {{#if @first}}
        #v(0.9em);
        #line(length: 100%, stroke: (paint: coral, thickness: 0.7pt));
        #v(0.55em);
        #text(size: 10pt, weight: "bold", fill: coral)[SKILLS]
        #v(0.3em);
        {{/if}}
        #text(weight: "bold")[{{skill}}] \
        {{description}}
        #v(0.38em);
      {{/each}}

      {{#each education}}
        {{#if @first}}
        #v(0.7em);
        #line(length: 100%, stroke: (paint: coral, thickness: 0.7pt));
        #v(0.55em);
        #text(size: 10pt, weight: "bold", fill: coral)[EDUCATION]
        #v(0.3em);
        {{/if}}
        #text(weight: "bold")[{{degree}}] \
        {{school}} \
        #text(size: 8.3pt, fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]
        {{#if address}}
        #text(size: 8.3pt, fill: muted)[{{address}}]
        {{/if}}
        {{#if description}}
        #v(0.12em);
        {{description}}
        {{/if}}
        #v(0.5em);
      {{/each}}
    ]
  ],
  [
    {{#if professionalSummary.summary}}
    #text(size: 11pt, weight: "bold", fill: coral)[ABOUT]
    #v(0.18em);
    {{professionalSummary.summary}}
    #v(0.65em);
    {{/if}}

    {{#each workExperience}}
      {{#if @first}}
      #text(size: 11pt, weight: "bold", fill: coral)[EXPERIENCE]
      #v(0.25em);
      {{/if}}
      #grid(
        columns: (1fr, auto),
        column-gutter: 9pt,
        [#text(size: 10pt, weight: "bold")[{{jobTitle}}]],
        [#text(size: 8.5pt, fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
      )
      #text(fill: coral, weight: "bold")[{{employer}}]
      {{#if address}} #text(fill: muted)[  |  {{address}}]{{/if}}
      {{#if description}}
      #v(0.14em);
      {{description}}
      {{/if}}
      #v(0.5em);
    {{/each}}

    {{#each projects}}
      {{#if @first}}
      #v(0.15em);
      #text(size: 11pt, weight: "bold", fill: coral)[SELECTED WORK]
      #v(0.25em);
      {{/if}}
      #grid(
        columns: (1fr, auto),
        column-gutter: 9pt,
        [#text(weight: "bold")[{{projectName}}]],
        [{{#if startDate}}#text(size: 8.5pt, fill: muted)[{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}]{{else}}{{#if endDate}}#text(size: 8.5pt, fill: muted)[{{endDate}}]{{/if}}{{/if}}],
      )
      {{#if builtAt}}#text(fill: coral)[{{builtAt}}]{{/if}}
      {{#if description}}
      #v(0.14em);
      {{description}}
      {{/if}}
      #v(0.5em);
    {{/each}}

    {{#each customSections}}
      {{#if sectionTitle}}
      #v(0.15em);
      #text(size: 11pt, weight: "bold", fill: coral)[{{sectionTitle}}]
      #v(0.25em);
      {{/if}}
      {{#if sectionContent}}
      {{sectionContent}}
      #v(0.5em);
      {{/if}}
    {{/each}}
  ],
)
