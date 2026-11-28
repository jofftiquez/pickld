// Markdown imported with { type: 'text' } (LegalPage) is bundled as a string.
declare module '*.md' {
  const text: string;
  export default text;
}
