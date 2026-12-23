/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    text: '#132f69',
    tint: '#1554df',
    background: '#f5f8ff',
    foreground: '#132f69',
    card: '#ffffff',
    cardForeground: '#132f69',
    primary: '#1554df',
    primaryForeground: '#ffffff',
    secondary: '#eaf1ff',
    secondaryForeground: '#123eaa',
    muted: '#edf3ff',
    mutedForeground: '#607497',
    accent: '#eaf1ff',
    accentForeground: '#123eaa',
    destructive: '#ef4444',
    destructiveForeground: '#ffffff',
    border: '#d9e5f8',
    input: '#c7d5e9',
  },

  radius: 8,
};

export default colors;
