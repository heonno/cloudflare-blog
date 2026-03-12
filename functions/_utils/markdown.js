export function renderMarkdown(md) {
  const lines = (md || "").split(/\r?\n/);
  const blocks = [];
  let inCode = false;
  let inList = false;
  let codeLang = "";

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (line.startsWith("```")) {
      if (!inCode) {
        inCode = true;
        codeLang = line.slice(3).trim();
        if (inList) {
          blocks.push("</ul>");
          inList = false;
        }
        const className = codeLang ? ` class="language-${escapeAttr(codeLang)}"` : "";
        blocks.push(`<pre><code${className}>`);
      } else {
        inCode = false;
        blocks.push("</code></pre>");
      }
      continue;
    }

    if (inCode) {
      blocks.push(`${escapeHtml(rawLine)}\n`);
      continue;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      if (!inList) {
        blocks.push("<ul>");
        inList = true;
      }
      blocks.push(`<li>${renderInline(line.slice(2))}</li>`);
      continue;
    }

    if (inList && !line) {
      blocks.push("</ul>");
      inList = false;
      continue;
    }

    if (!line) {
      continue;
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
      continue;
    }

    if (line.startsWith(">")) {
      blocks.push(`<blockquote>${renderInline(line.replace(/^>\s?/, ""))}</blockquote>`);
      continue;
    }

    blocks.push(`<p>${renderInline(line)}</p>`);
  }

  if (inList) {
    blocks.push("</ul>");
  }

  return blocks.join("\n");
}

export function excerptFromMarkdown(md, length = 160) {
  const text = (md || "")
    .replace(/`{3}[\s\S]*?`{3}/g, "")
    .replace(/[#>*_\-\[\]()`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > length ? `${text.slice(0, length - 3)}...` : text;
}

export function renderInline(text) {
  let escaped = escapeHtml(text);
  escaped = escaped.replace(/`([^`]+)`/g, "<code>$1</code>");
  escaped = escaped.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  escaped = escaped.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  escaped = escaped.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  return escaped;
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeAttr(value) {
  return escapeHtml(value);
}
