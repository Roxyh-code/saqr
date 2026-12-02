# Component preview (1.07)

Run npm run dev from web/ and open /dev/components. The route calls notFound in production. This is a visual fixture for the real shared components; buttons are examples, not business actions. It includes English/Arabic regions, risk and processing badges, normal/disabled/error controls, surfaces and loading examples.

Dependencies: merge PRs #18, #19, #20, #21, #22 and #23 before validating/building this branch against updated main. Merge #24 before final mobile visual review. This PR intentionally does not duplicate component code.

Check 320px, 390px, tablet and desktop widths; keyboard focus, skip link, RTL, zoom, reduced motion, touch targets and absence of horizontal overflow. Confirm production route returns 404. This checklist is not evidence of a completed visual audit.
