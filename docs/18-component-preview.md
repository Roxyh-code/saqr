# Component preview (1.07)

Run npm run dev from web/ and open /dev/components. The route calls notFound in production. This is a visual fixture for the real shared components; buttons are examples, not business actions. It includes English/Arabic regions, risk and processing badges, normal/disabled/error controls, surfaces and loading examples.

Dependencies: this preview depends on source-fork PRs #18–24 in `Roxyh-code/saqr`; their implementation is included in this PR branch. These IDs do not refer to PRs in the target repository, `ibrahimMohamed124/saqr`. This PR intentionally does not duplicate component code.

Check 320px, 390px, tablet and desktop widths; keyboard focus, skip link, RTL, zoom, reduced motion, touch targets and absence of horizontal overflow. Confirm production route returns 404. This checklist is not evidence of a completed visual audit.
