# Accessibility and RTL foundation (1.08)

Use native controls and landmarks, visible focus, meaningful accessible names, visible status text, and 44px target size. Use logical start/end alignment and spacing, not left/right. Use LocaleBoundary for localized regions and set document lang/dir when actual locale routing is implemented. For identifiers and amounts with mixed direction use bdi or dir=ltr as appropriate; never reverse stored values. Arabic uses system font fallback until real device typography is evaluated.

SkipLink targets the focusable main-content landmark in AppShell (1.02); used by the Welcome and client screens; reuse it in each new route. Loading animation respects prefers-reduced-motion; never require animation to convey status. Check keyboard, zoom, screen reader and Arabic layout in real browsers. This task does not implement language switching or certify WCAG compliance.
