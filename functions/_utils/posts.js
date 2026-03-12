import { excerptFromMarkdown, renderMarkdown } from "./markdown.js";

export function normalizeTags(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  return String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function slugify(input) {
  return String(input || "")
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-") || "post";
}

export function buildPostPayload(input) {
  const title = String(input.title || "").trim();
  const contentMd = String(input.content_md || input.contentMd || "").trim();
  if (!title || !contentMd) {
    return { error: "标题和正文不能为空。" };
  }

  const summary = String(input.summary || "").trim() || excerptFromMarkdown(contentMd);
  const tags = normalizeTags(input.tags);
  const status = input.status === "published" ? "published" : "draft";

  return {
    title,
    summary,
    tags,
    status,
    content_md: contentMd,
    content_html: renderMarkdown(contentMd),
  };
}
