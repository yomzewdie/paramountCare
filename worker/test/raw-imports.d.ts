// Vite's `?raw` imports (a file's text), used by tests that need a
// dependency's exact published bytes — e.g. the pinned pdf.js build.
declare module '*?raw' {
  const content: string;
  export default content;
}
