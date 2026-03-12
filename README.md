# Cloudflare High-Performance Blog

This project is a minimal, dependency-free static blog generator designed for Cloudflare Pages.

## Requirements

- Bun 1.0+ (recommended)
- Node.js 18+ (optional fallback)

## Quick Start

1. Update site metadata in `content/site.json`.
2. Add posts in `content/posts/*.md`.
3. Build the site:

```bash
npm run build
```

4. Preview locally:

```bash
npm run dev
```

The output is written to `dist/`. Deploy `dist/` to Cloudflare Pages.

## Cloudflare Pages Settings

- Build command: `npm run build`
- Output directory: `dist`

## Dynamic Admin Mode (Pages Functions + D1 + R2)

This project includes a simple admin UI for creating Markdown posts online.
Open `/admin/` after deployment to write posts.

### Required bindings

- D1 binding name: `DB`
- R2 binding name: `BLOG_MEDIA`

### Required environment variables

- `ADMIN_PASSWORD` (required)
- `ADMIN_SECRET` (optional, stronger cookie signing)

### Optional site metadata

- `SITE_TITLE`
- `SITE_DESCRIPTION`
- `SITE_URL`
- `SITE_AUTHOR`
- `SITE_LANGUAGE`
- `R2_PUBLIC_URL` (optional; if not set, uploads are served from `/media/*`)

### Database schema

Use the schema in `d1/schema.sql` to initialize the D1 database.

### Routing

`public/_routes.json` forces dynamic routes (`/`, `/posts/*`, `/api/*`, `/media/*`) to use Functions.

## Content Format

Each post is a Markdown file with optional front matter:

```md
---
title: My First Post
date: 2026-03-12
summary: Short description for cards and meta tags.
tags: perf, cloudflare
---

Content goes here.
```

## Notes

- Static assets in `public/` are copied to `dist/`.
- Cache headers are defined in `public/_headers`.
- `robots.txt` is generated during build from `content/site.json`.
