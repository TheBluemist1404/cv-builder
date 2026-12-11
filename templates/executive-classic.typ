#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.72in, y: 0.65in){{/if}}{{else}}(x: 0.72in, y: 0.65in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 10pt, fill: rgb("#202020"));
#set par(justify: true, leading: 0.62em);

#let navy = rgb("{{#if style}}{{#if style.accentColor}}{{style.accentColor}}{{else}}#1e3557{{/if}}{{else}}#1e3557{{/if}}");
#let gold = rgb("#9a6b22");
#let muted = rgb("#5f6368");

// Refined executive masthead
#align(center)[
  #text(size: 24pt, weight: "bold", fill: navy)[
    {{personalDetails.firstName}} {{personalDetails.lastName}}
  ]
  #v(0.08em);
  #text(size: 11pt, tracking: 0.8pt, fill: gold)[{{personalDetails.jobTitle}}]
  #v(0.35em);
  #let contactItems = (
    {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
    {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
    {{#each socialLinks}}{{#if link}}[{{#if label}}{{label}}: {{/if}}{{link}}],{{/if}}{{/each}}
  )
  #if contactItems.len() > 0 [
    #text(size: 8.8pt, fill: muted)[#contactItems.join([  |  ])]
  ]
]
#v(0.35em);
#line(length: 100%, stroke: (paint: gold, thickness: 0.9pt));

{{#if professionalSummary.summary}}
#v(0.6em);
#align(center)[#text(size: 11pt, weight: "bold", fill: navy)[EXECUTIVE PROFILE]]
#v(0.25em);
{{professionalSummary.summary}}
{{/if}}

{{#each workExperience}}
  {{#if @first}}
  #v(0.7em);
  #align(center)[#text(size: 11pt, weight: "bold", fill: navy)[PROFESSIONAL EXPERIENCE]]
  #v(0.12em);
  #line(length: 100%, stroke: (paint: rgb("#c6b38e"), thickness: 0.5pt));
  #v(0.35em);
  {{/if}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [#text(size: 10.3pt, weight: "bold", fill: navy)[{{employer}}]],
    [#text(fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
  )
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [#text(weight: "bold")[{{jobTitle}}]],
    [#text(fill: muted)[{{address}}]],
  )
  {{#if description}}
  #v(0.18em);
  {{description}}
  {{/if}}
  #v(0.55em);
{{/each}}

{{#each education}}
  {{#if @first}}
  #v(0.2em);
  #align(center)[#text(size: 11pt, weight: "bold", fill: navy)[EDUCATION]]
  #v(0.12em);
  #line(length: 100%, stroke: (paint: rgb("#c6b38e"), thickness: 0.5pt));
  #v(0.35em);
  {{/if}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [#text(weight: "bold")[{{degree}}]],
    [#text(fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
  )
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [{{school}}],
    [#text(fill: muted)[{{address}}]],
  )
  {{#if description}}
  #v(0.15em);
  {{description}}
  {{/if}}
  #v(0.45em);
{{/each}}

{{#each skills}}
  {{#if @first}}
  #v(0.2em);
  #align(center)[#text(size: 11pt, weight: "bold", fill: navy)[CORE COMPETENCIES]]
  #v(0.12em);
  #line(length: 100%, stroke: (paint: rgb("#c6b38e"), thickness: 0.5pt));
  #v(0.35em);
  {{/if}}
  #block(below: 0.25em)[#text(weight: "bold", fill: navy)[{{skill}}:] {{description}}]
{{/each}}

{{#each projects}}
  {{#if @first}}
  #v(0.65em);
  #align(center)[#text(size: 11pt, weight: "bold", fill: navy)[SELECTED INITIATIVES]]
  #v(0.12em);
  #line(length: 100%, stroke: (paint: rgb("#c6b38e"), thickness: 0.5pt));
  #v(0.35em);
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

{{#each customSections}}
  {{#if sectionTitle}}
  #v(0.2em);
  #align(center)[#text(size: 11pt, weight: "bold", fill: navy)[{{sectionTitle}}]]
  #v(0.12em);
  #line(length: 100%, stroke: (paint: rgb("#c6b38e"), thickness: 0.5pt));
  #v(0.35em);
  {{/if}}
  {{#if sectionContent}}
  {{sectionContent}}
  #v(0.45em);
  {{/if}}
{{/each}}
