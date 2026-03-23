---
title: 用 Cloudflare Pages 搭一个纯 Markdown 笔记站
date: 2026-03-20
summary: 纯静态、低维护、部署快，适合个人博客和长期笔记。
tags: cloudflare, markdown, 部署
---

如果目标是写个人笔记，而不是做一个复杂 CMS，那么纯静态博客通常是更好的起点。

## 为什么这样搭

1. 所有文章就是普通的 `.md` 文件。
2. 构建结果是静态 HTML，天然适合缓存。
3. Cloudflare Pages 部署成本低，而且全球访问延迟表现很好。

## 我自己的最小工作流

- 在 `content/posts/` 新建一篇 Markdown。
- 写上标题、日期、摘要和标签。
- 执行一次 `bun run build`。
- 推到 Git 仓库，让 Pages 自动发布。

## 适合什么内容

- 学习笔记
- 开发踩坑记录
- 命令备忘
- 读书摘录
