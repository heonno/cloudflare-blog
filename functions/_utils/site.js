const DEFAULT_SITE = {
  title: "Cloudflare 博客",
  description: "一个部署在 Cloudflare Pages 上的高性能静态博客。",
  url: "",
  author: "",
  language: "zh-CN",
};

export function resolveSite(env) {
  return {
    title: env.SITE_TITLE || DEFAULT_SITE.title,
    description: env.SITE_DESCRIPTION || DEFAULT_SITE.description,
    url: env.SITE_URL || DEFAULT_SITE.url,
    author: env.SITE_AUTHOR || DEFAULT_SITE.author,
    language: env.SITE_LANGUAGE || DEFAULT_SITE.language,
  };
}
