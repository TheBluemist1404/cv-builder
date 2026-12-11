#set page(paper: "a4", margin: {{#if style}}{{#if style.marginX}}(x: {{style.marginX}}, y: {{style.marginY}}){{else}}(x: 0.6in, y: 0.6in){{/if}}{{else}}(x: 0.6in, y: 0.6in){{/if}});
#set text(font: "{{#if style}}{{#if style.fontFamily}}{{style.fontFamily}}{{else}}New Computer Modern{{/if}}{{else}}New Computer Modern{{/if}}", size: 10pt);
#set par(justify: true);

#let accent = {{#if style}}{{#if style.accentColor}}rgb("{{style.accentColor}}"){{else}}black{{/if}}{{else}}black{{/if}};

#show link: underline

// Header
#align(center)[
  #text(size: 24pt, weight: "bold")[{{personalDetails.firstName}} {{personalDetails.lastName}}]

  {{#if personalDetails.jobTitle}}
  {{personalDetails.jobTitle}}
  {{/if}}

  #let contactItems = (
    {{#if personalDetails.phoneNumber}}[{{personalDetails.phoneNumber}}],{{/if}}
    {{#if personalDetails.email}}[{{personalDetails.email}}],{{/if}}
    {{#each socialLinks}}{{#if link}}[{{#if label}}{{label}}: {{/if}}{{link}}],{{/if}}{{/each}}
  )
  #if contactItems.len() > 0 [
    #contactItems.join([  |  ])
  ]
]

#v(0.3em);

{{!-- ================= Profile Summary ================= --}}
{{#if professionalSummary.summary}}
// Profile Summary Section
#text(size: 14pt, weight: "bold", fill: accent)[Profile Summary];
#line(length: 100%, stroke: (paint: accent, thickness: 0.5pt));

#v(0.5em);

{{professionalSummary.summary}}

#v(0.5em);
{{/if}}

{{!-- ================= Work Experience ================= --}}
{{#each workExperience}}
{{#if @first}}
// Work Experience Section
#text(size: 14pt, weight: "bold", fill: accent)[Work Experience];
#line(length: 100%, stroke: (paint: accent, thickness: 0.5pt));

#v(0.5em);
{{/if}}

{{#if employer}}#text(weight: "bold")[{{employer}}]{{/if}}{{#if address}} #h(1fr) {{address}}{{/if}} \
{{#if jobTitle}}#text(weight: "bold")[{{jobTitle}}]{{/if}}{{#if startDate}} #h(1fr) {{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}} #h(1fr) {{endDate}}{{/if}}{{/if}}

{{#if description}}
{{description}}
{{/if}}

#v(0.5em);
{{/each}}

{{!-- ================= Skills ================= --}}
{{#each skills}}
{{#if @first}}
// Skills Section
#text(size: 14pt, weight: "bold", fill: accent)[Skills];
#line(length: 100%, stroke: (paint: accent, thickness: 0.5pt));

#v(0.5em);
{{/if}}

#block(below: 0.25em)[#text(weight: "bold")[{{skill}}:] {{description}}]

{{#if @last}}
#v(0.5em);
{{/if}}
{{/each}}

{{!-- ================= Education ================= --}}
{{#each education}}
{{#if @first}}
// Education Section
#text(size: 14pt, weight: "bold", fill: accent)[Education];
#line(length: 100%, stroke: (paint: accent, thickness: 0.5pt));

#v(0.5em);
{{/if}}

{{#if school}}#text(weight: "bold")[{{school}}]{{/if}}{{#if address}} #h(1fr) {{address}}{{/if}} \
{{degree}}{{#if startDate}} #h(1fr) {{startDate}}{{#if endDate}} – {{endDate}}{{/if}}{{else}}{{#if endDate}} #h(1fr) {{endDate}}{{/if}}{{/if}}

{{#if description}}
{{description}}
{{/if}}

#v(0.5em);
{{/each}}

{{!-- ================= Projects ================= --}}
{{#each projects}}
{{#if @first}}
// Projects Section
#text(size: 14pt, weight: "bold", fill: accent)[Projects];
#line(length: 100%, stroke: (paint: accent, thickness: 0.5pt));

#v(0.5em);
{{/if}}

#text(weight: "bold")[{{projectName}}{{#if builtAt}} | {{builtAt}}{{/if}}]{{#if startDate}} #h(1fr) From {{startDate}}{{#if endDate}} - {{endDate}}{{/if}}{{else}}{{#if endDate}} #h(1fr) {{endDate}}{{/if}}{{/if}}

{{#if description}}
{{description}}
{{/if}}

#v(0.5em);
{{/each}}

{{!-- ================= Custom Sections ================= --}}
{{#each customSections}}
{{#if sectionTitle}}
#text(size: 14pt, weight: "bold", fill: accent)[{{sectionTitle}}];
#line(length: 100%, stroke: (paint: accent, thickness: 0.5pt));

#v(0.5em);
{{/if}}

{{#if sectionContent}}
{{sectionContent}}

#v(0.5em);
{{/if}}
{{/each}}
