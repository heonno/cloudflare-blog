# Cloudflare Markdown Notes

一个适合个人博客和长期笔记的纯静态 Markdown 站点，默认部署目标是 Cloudflare Pages。

## 这个模板适合什么

- 你想把文章和笔记直接保存在仓库里
- 你不想维护数据库或后台系统
- 你希望部署简单、访问快、成本低

站点构建后会自动生成：

- 首页
- 文章页
- RSS
- sitemap
- robots.txt

## 本地使用

先修改站点信息：

- `content/site.json`: 标题、描述、域名、作者
- `content/home.md`: 首页介绍
- `content/posts/*.md`: 你的笔记正文

构建站点：

```bash
bun run build
```

本地预览：

```bash
bun run dev
```

生成结果会写入 `dist/`。

## 文章格式

每篇文章都是一个 Markdown 文件，支持简单 front matter：

```md
---
title: 一篇新笔记
date: 2026-03-23
summary: 首页卡片和 SEO 描述会使用这段摘要。
tags: cloudflare, markdown, 笔记
---

# 正文标题

这里写正文。
```

当前支持的常用语法包括：

- 标题
- 无序列表和有序列表
- 引用
- 代码块和行内代码
- 图片
- 链接
- 粗体和斜体

## 部署到 Cloudflare Pages

### 方式一：接 Git 仓库自动部署

1. 把仓库推到 GitHub 或 GitLab。
2. 在 Cloudflare 后台创建一个新的 Pages 项目。
3. 选择这个仓库。
4. 构建命令填写 `bun run build`。
5. 输出目录填写 `dist`。
6. 如果你想固定 Bun 版本，可以在 Pages 环境变量里设置 `BUN_VERSION=1.2.15`。

### 方式二：本地构建后再上传

1. 在本地执行 `bun run build`。
2. 将 `dist/` 目录部署到你的 Pages 项目。

## 目录说明

- `content/`: Markdown 内容和站点元信息
- `public/`: 会原样复制到最终产物的静态资源
- `scripts/build.mjs`: 静态站点生成器
- `dist/`: 构建输出

## 说明

- `public/_headers` 里已经放了基础缓存策略。
- `content/site.json` 里的 `url` 用于生成 RSS、sitemap 和 canonical。
- 这是纯静态方案，默认不依赖 D1、R2 或 Pages Functions。
