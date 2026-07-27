// Wraps an approved draft the same way Senior Justice's existing pages are
// authored: an HTML-comment header with Meta Title/Description/Keywords,
// then the body, then a JSON-LD schema block. This is hand-off output for
// whoever publishes it — this app does not push to WordPress or any CMS.

import type { DraftResult, Facility } from "./types";

export function buildExportHtml(facility: Facility, draft: DraftResult): string {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: draft.metaTitle,
    description: draft.metaDescription,
    about: {
      "@type": "MedicalOrganization",
      name: facility.name,
      address: {
        "@type": "PostalAddress",
        streetAddress: facility.address,
        addressLocality: facility.city,
        addressRegion: facility.state,
        postalCode: facility.zip,
      },
    },
    publisher: {
      "@type": "LegalService",
      name: "Senior Justice Law Firm",
    },
  };

  return `<!--
Meta Title: ${draft.metaTitle}
Meta Description: ${draft.metaDescription}
Primary Keyword: ${facility.name}
Word Count: ${draft.wordCount}
Reviewer Notes (do not publish these — resolve or discard first):
${draft.reviewerNotes.length ? draft.reviewerNotes.map((n) => `  - ${n}`).join("\n") : "  (none)"}
-->

${draft.bodyHtml}

<script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
</script>
`;
}
