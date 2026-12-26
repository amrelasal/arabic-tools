# AGENTS.md

## Project
"أدوات عربية" (Arabic Tools) — an Arabic RTL utility-tools website, live at `arabtoolbox.co.uk` (`www` primary). Built with Next.js 15.5.28 (App Router) + TypeScript, deployed on Vercel from GitHub `main`. **Do not downgrade Next.js** (older 15.x versions are flagged vulnerable).

## Layout
- `src/app` — pages, sitemap, robots, static routes
- `src/components` and `src/components/tools` — shared UI and client tool components
- `src/lib` — tool registry, guides, helpers
- `src/content/articles/*.md` and `src/content/tools/<slug>.md` — blog and long tool explanations
- `public` — static files (`public/tashkeel` holds a WASM model; keep the Google verification HTML file)

## Conventions
- Tool registry: `src/lib/tools.ts` (`categories`, tools, `relatedMap`). Home, category pages, search, navigation, and sitemap are generated from it.
- A tool needs:
  1. client component `src/components/tools/XxxTool.tsx`
  2. page `src/app/<slug>/page.tsx` using `<ToolShell slug title intro faq>` with metadata (title, description, canonical)
  3. steps in `src/lib/guides.ts`
  4. original Arabic explanation in `src/content/tools/<slug>.md` (what it is / how it works / when it helps / notes)
  5. entry + `relatedMap` links in `src/lib/tools.ts`
- Components that depend on today's date or the browser should wrap with `<ClientOnly>`.
- Blog: markdown in `src/content/articles` with frontmatter (`title, slug, description, date, updated, order, tools`). No author name.
- Printing helpers: `src/lib/print.ts` (`printPage`, `printFlow`).
- Reuse existing CSS classes in `src/app/globals.css` (`.card`, `.row`, `.btn`, `.tabs`, `.note`, `.result`, `.opts`, `.err`, `.ptable`, ...).
- Env vars are set in Vercel, never committed: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_ADSENSE_CLIENT`.

## Non-negotiables
1. **Privacy:** all tools run 100% in the browser. No server routes that process user input, no sending user data to third parties. The promise: "your text never leaves your browser".
2. All visible content is Arabic, RTL, mobile-first, original (no copied text). Do not invent facts. Religious, medical, legal, and tax topics need clear disclaimers. Mark facts you cannot verify with `[تحقق]` in comments/notes to the user.
3. Accessibility basics: labels, alt text, keyboard usable.
4. Keep dependencies minimal; each new library must be MIT/Apache-compatible and listed in `src/app/credits/page.tsx`.
5. Always run `npm run build` and fix errors before finishing. Never commit secrets. Do not push; the user reviews and pushes.
