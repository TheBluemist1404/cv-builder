#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.7in, y: 0.62in){{/if}}{{else}}(x: 0.7in, y: 0.62in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 9.7pt, fill: black);
#set par(justify: true, leading: 0.58em);

#let burgundy = rgb("{{#if style}}{{#if style.accentColor}}{{style.accentColor}}{{else}}#6f1d2b{{/if}}{{else}}#6f1d2b{{/if}}");
#let muted = rgb("#555555");

// Traditional academic heading
#align(center)[
  #text(size: 22pt, weight: "bold")[
    {{personalDetails.firstName}} {{personalDetails.lastName}}
  ]
  #v(0.08em);
  #text(size: 10.5pt, fill: burgundy)[{{personalDetails.jobTitle}}]
  #v(0.3em);
  #let contactItems = (
    {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
    {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
    {{#each socialLinks}}{{#if link}}[{{#if label}}{{label}}: {{/if}}{{link}}],{{/if}}{{/each}}
  )
  #if contactItems.len() > 0 [
    #text(size: 8.7pt)[#contactItems.join([  |  ])]
  ]
]
#v(0.35em);
#line(length: 100%, stroke: (paint: black, thickness: 0.7pt));

{{#if professionalSummary.summary}}
#v(0.55em);
#text(size: 11pt, weight: "bold", fill: burgundy)[RESEARCH PROFILE]
#v(0.08em);
#line(length: 100%, stroke: (paint: burgundy, thickness: 0.45pt));
#v(0.25em);
{{professionalSummary.summary}}
{{/if}}

{{#each education}}
  {{#if @first}}
  #v(0.65em);
  #text(size: 11pt, weight: "bold", fill: burgundy)[EDUCATION]
  #v(0.08em);
  #line(length: 100%, stroke: (paint: burgundy, thickness: 0.45pt));
  #v(0.28em);
  {{/if}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [#text(weight: "bold")[{{degree}}]],
    [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
  )
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [{{#if school}}#emph[{{school}}]{{/if}}],
    [#text(fill: muted)[{{address}}]],
  )
  {{#if description}}
  #v(0.12em);
  {{description}}
  {{/if}}
  #v(0.45em);
{{/each}}

{{#each workExperience}}
  {{#if @first}}
  #v(0.25em);
  #text(size: 11pt, weight: "bold", fill: burgundy)[RESEARCH AND PROFESSIONAL EXPERIENCE]
  #v(0.08em);
  #line(length: 100%, stroke: (paint: burgundy, thickness: 0.45pt));
  #v(0.28em);
  {{/if}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [#text(weight: "bold")[{{jobTitle}}]],
    [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
  )
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [{{#if employer}}#emph[{{employer}}]{{/if}}],
    [#text(fill: muted)[{{address}}]],
  )
  {{#if description}}
  #v(0.12em);
  {{description}}
  {{/if}}
  #v(0.48em);
{{/each}}

{{#each projects}}
  {{#if @first}}
  #v(0.25em);
  #text(size: 11pt, weight: "bold", fill: burgundy)[SELECTED RESEARCH AND PROJECTS]
  #v(0.08em);
  #line(length: 100%, stroke: (paint: burgundy, thickness: 0.45pt));
  #v(0.28em);
  {{/if}}
  #grid(
    columns: (1fr, auto),
    column-gutter: 12pt,
    [#text(weight: "bold")[{{projectName}}{{#if builtAt}}  |  {{builtAt}}{{/if}}]],
    [{{#if startDate}}{{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}}{{endDate}}{{/if}}{{/if}}],
  )
  {{#if description}}
  #v(0.12em);
  {{description}}
  {{/if}}
  #v(0.45em);
{{/each}}

{{#each skills}}
  {{#if @first}}
  #v(0.25em);
  #text(size: 11pt, weight: "bold", fill: burgundy)[METHODS, TOOLS, AND LANGUAGES]
  #v(0.08em);
  #line(length: 100%, stroke: (paint: burgundy, thickness: 0.45pt));
  #v(0.28em);
  {{/if}}
  #block(below: 0.25em)[#text(weight: "bold")[{{skill}}:] {{description}}]
{{/each}}

{{#each customSections}}
  {{#if sectionTitle}}
  #v(0.25em);
  #text(size: 11pt, weight: "bold", fill: burgundy)[{{sectionTitle}}]
  #v(0.08em);
  #line(length: 100%, stroke: (paint: burgundy, thickness: 0.45pt));
  #v(0.28em);
  {{/if}}
  {{#if sectionContent}}
  {{sectionContent}}
  #v(0.45em);
  {{/if}}
{{/each}}
