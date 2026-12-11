#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.62in, y: 0.55in){{/if}}{{else}}(x: 0.62in, y: 0.55in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 9.5pt, fill: rgb("#172033"));
#set par(justify: true, leading: 0.55em);

#let accent = rgb("{{#if style}}{{#if style.accentColor}}{{style.accentColor}}{{else}}#0f766e{{/if}}{{else}}#0f766e{{/if}}");
#let muted = rgb("#526071");

// Header
#text(size: 25pt, weight: "bold", fill: rgb("#102a43"))[
  {{personalDetails.firstName}} {{personalDetails.lastName}}
]
#v(-0.15em);
#text(size: 11pt, weight: "bold", fill: accent)[{{personalDetails.jobTitle}}]
#v(0.3em);
#let contactItems = (
  {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
  {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
  {{#each socialLinks}}{{#if link}}[{{#if label}}{{label}}: {{/if}}{{link}}],{{/if}}{{/each}}
)
#if contactItems.len() > 0 [
  #text(size: 8.5pt, fill: muted)[#contactItems.join([  \/  ])]
]
#v(0.35em);
#line(length: 100%, stroke: (paint: accent, thickness: 1.4pt));

{{#if professionalSummary.summary}}
#v(0.55em);
#text(size: 10.5pt, weight: "bold", fill: accent)[PROFILE]
#v(0.15em);
{{professionalSummary.summary}}
{{/if}}

{{#each skills}}
  {{#if @first}}
  #v(0.65em);
  #text(size: 10.5pt, weight: "bold", fill: accent)[TECHNICAL SKILLS]
  #v(0.15em);
  {{/if}}
  #block(below: 0.25em)[#text(weight: "bold")[{{skill}}]  {{description}}]
{{/each}}

{{#each workExperience}}
  {{#if @first}}
  #v(0.65em);
  #text(size: 10.5pt, weight: "bold", fill: accent)[EXPERIENCE]
  #v(0.15em);
  {{/if}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 10pt,
    [#text(weight: "bold", size: 10pt)[{{jobTitle}}]],
    [#text(fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
  )
  #grid(
    columns: (1fr, auto),
    column-gutter: 10pt,
    [#text(weight: "bold", fill: accent)[{{employer}}]],
    [#text(fill: muted)[{{address}}]],
  )
  {{#if description}}
  #v(0.12em);
  {{description}}
  {{/if}}
  #v(0.45em);
{{/each}}

{{#each projects}}
  {{#if @first}}
  #v(0.2em);
  #text(size: 10.5pt, weight: "bold", fill: accent)[SELECTED PROJECTS]
  #v(0.15em);
  {{/if}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 10pt,
    [#text(weight: "bold")[{{projectName}}{{#if builtAt}}  /  {{builtAt}}{{/if}}]],
    [{{#if startDate}}#text(fill: muted)[{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}]{{else}}{{#if endDate}}#text(fill: muted)[{{endDate}}]{{/if}}{{/if}}],
  )
  {{#if description}}
  #v(0.12em);
  {{description}}
  {{/if}}
  #v(0.4em);
{{/each}}

{{#each education}}
  {{#if @first}}
  #v(0.2em);
  #text(size: 10.5pt, weight: "bold", fill: accent)[EDUCATION]
  #v(0.15em);
  {{/if}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 10pt,
    [#text(weight: "bold")[{{degree}}]],
    [#text(fill: muted)[{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}]],
  )
  #grid(
    columns: (1fr, auto),
    column-gutter: 10pt,
    [{{school}}],
    [#text(fill: muted)[{{address}}]],
  )
  {{#if description}}
  #v(0.12em);
  {{description}}
  {{/if}}
  #v(0.4em);
{{/each}}

{{#each customSections}}
  {{#if sectionTitle}}
  #v(0.2em);
  #text(size: 10.5pt, weight: "bold", fill: accent)[{{sectionTitle}}]
  #v(0.15em);
  {{/if}}
  {{#if sectionContent}}
  {{sectionContent}}
  #v(0.4em);
  {{/if}}
{{/each}}
