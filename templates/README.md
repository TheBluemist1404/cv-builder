# CV template catalog

All templates in this directory use the same Handlebars data fields as
`mock-template.typ`, so they can be passed directly to `fillCvTemplate`.

| File | Template name | Category | Landing-page tags | Best suited for |
| --- | --- | --- | --- | --- |
| `technical-precision.typ` | Technical Precision | Tech / ATS-friendly | `ats`, `simple` | Software engineering, data, DevOps, cybersecurity, and other technical roles |
| `modern-professional.typ` | Modern Professional | Modern / General professional | `modern` | Product, operations, marketing, consulting, and cross-functional roles |
| `creative-sidebar.typ` | Creative Sidebar | Designer / Creative | `creative` | UI/UX, graphic design, brand, content, and creative portfolios |
| `executive-classic.typ` | Executive Classic | Executive / Corporate | `simple` | Leadership, finance, legal, sales leadership, and senior management |
| `academic-research.typ` | Academic Research | Academic / Research | `ats`, `simple` | Research, teaching, science, graduate applications, and technical academia |
| `harvard-resume.typ` | Harvard Resume | Classic / ATS-friendly | `ats`, `simple` | Classic single-column ATS-readable resumes across engineering, business, and general roles |

The designs intentionally rely only on `New Computer Modern`, which is already
used by the current CV renderer. Optional sections and empty item descriptions
are guarded with Handlebars conditions. Every template renders the ordered
`customSections` collection using each design's existing section-heading style.

## MongoDB-ready payloads

The `mongodb` directory contains one minified JSON document per template. Each
document occupies exactly one line, and its `template` value uses JSON escaping
such as `\n` and `\"`. `all-templates.jsonl` contains the same five documents in
JSON Lines format for bulk import. Each document contains `name`,
`description`, `tags`, and `template`. The tag values match the landing-page
tab IDs exactly: `modern`, `simple`, `ats`, and `creative`. `all-templates` is
not stored because it is the unfiltered view. Because the current API schema has
no `category` field, the category is prefixed to `description`.

Regenerate the payloads after editing a readable `.typ` source:

```sh
node scripts/build-cv-template-payloads.mjs
```
