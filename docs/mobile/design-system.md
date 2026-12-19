# Native design mapping

Use Frontend/src/index.css and pages/preferences.css as the reference. Ocean Calm uses primary #427E87, canvas #F5F9FA, border #D0E0E3 and ink #243B40. Dark canvas #0D0D0D uses #292929 borders and #F0F0F0 ink. Keep onboarding light including picker overlays. Retain the paths from Frontend/public/orbito-icon.svg.

Keep Inter and Outfit weights from 300 through 700. Use scalable text, Lucide outlines and separate accessible labels for icon buttons. Match the 13px column headings, 12px metadata, 8px control gaps, 12–14px card padding, 16px column gaps, 1px strokes, 9px skill corners and subtle shadow. Increase touch targets to at least 48 logical units. Stack columns on narrow screens.

Map hover to pressed feedback, focus rings to keyboard focus and the short 150ms transitions to native animation with reduced motion support. Preserve the gradient progress track, blue thumb, striped separators and colored activity markers. Replace CSS masks with native SVG paths and HTML dialogs with accessible native sheets. Check contrast, dynamic type and safe areas on both platforms.

## Implementation

The generated @orbito/design-tokens package exposes portable JSON for all clients. The native snapshot allows Expo builds from apps/mobile alone. Run npm run sync-brand there to update both. The web and desktop CSS remains the palette source. The generator reads the first two literal declarations of each selected color in light and dark order. Review those selectors if reorganizing index.css.

Native primitives live in apps/mobile/src/ui.tsx. Screen follows system appearance unless light is specified for onboarding. Use Field and Action for labelled inputs and pending actions, Feedback for loading, empty and error states, and Wordmark for the vector mark. Inter and Outfit ship inside the bundle. Run node --test scripts/theme.test.mjs to check foreground contrast. Screen-specific illustrations and motion remain part of migrating their owning features. Native visual QA is pending.
