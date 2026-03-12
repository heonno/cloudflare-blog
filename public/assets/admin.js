const state = {
  postId: null,
  loggedIn: false,
};

const elements = {
  loginCard: document.getElementById("loginCard"),
  editorCard: document.getElementById("editorCard"),
  listCard: document.getElementById("listCard"),
  loginPassword: document.getElementById("loginPassword"),
  loginButton: document.getElementById("loginButton"),
  adminStatus: document.getElementById("adminStatus"),
  editorTitle: document.getElementById("editorTitle"),
  postTitle: document.getElementById("postTitle"),
  postSummary: document.getElementById("postSummary"),
  postTags: document.getElementById("postTags"),
  postStatus: document.getElementById("postStatus"),
  postContent: document.getElementById("postContent"),
  saveButton: document.getElementById("saveButton"),
  publishButton: document.getElementById("publishButton"),
  resetButton: document.getElementById("resetButton"),
  deleteButton: document.getElementById("deleteButton"),
  postList: document.getElementById("postList"),
  searchInput: document.getElementById("searchInput"),
  uploadInput: document.getElementById("uploadInput"),
  uploadHint: document.getElementById("uploadHint"),
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

async function checkLogin() {
  const { ok } = await api("/api/me");
  state.loggedIn = ok;
  updateUI();
  if (ok) {
    await loadPosts();
  }
}

function updateUI() {
  elements.adminStatus.textContent = state.loggedIn ? "已登录" : "未登录";
  elements.loginCard.classList.toggle("hidden", state.loggedIn);
  elements.editorCard.classList.toggle("hidden", !state.loggedIn);
  elements.listCard.classList.toggle("hidden", !state.loggedIn);
}

async function login() {
  const password = elements.loginPassword.value.trim();
  if (!password) return;
  const { ok, data } = await api("/api/login", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
  if (!ok) {
    alert(data.message || "登录失败");
    return;
  }
  elements.loginPassword.value = "";
  state.loggedIn = true;
  updateUI();
  await loadPosts();
}

async function loadPosts() {
  const query = elements.searchInput.value.trim();
  const { ok, data } = await api(`/api/posts?status=all&q=${encodeURIComponent(query)}`);
  if (!ok) return;
  renderPostList(data.posts || []);
}

function renderPostList(posts) {
  if (!posts.length) {
    elements.postList.innerHTML = `<div class="empty">暂无文章。</div>`;
    return;
  }
  elements.postList.innerHTML = posts
    .map(
      (post) => `
        <div class="post-item">
          <div>
            <div class="post-title">${escapeHtml(post.title)}</div>
            <div class="meta">${post.status === "published" ? "已发布" : "草稿"} · ${post.updated_at}</div>
          </div>
          <div class="post-actions">
            <button data-id="${post.id}" class="ghost select-post">编辑</button>
          </div>
        </div>
      `
    )
    .join("");

  document.querySelectorAll(".select-post").forEach((btn) => {
    btn.addEventListener("click", () => loadPost(btn.dataset.id));
  });
}

async function loadPost(id) {
  const { ok, data } = await api(`/api/posts/${id}`);
  if (!ok) return;
  const post = data.post;
  state.postId = post.id;
  elements.editorTitle.textContent = "编辑文章";
  elements.postTitle.value = post.title || "";
  elements.postSummary.value = post.summary || "";
  elements.postTags.value = post.tags || "";
  elements.postStatus.value = post.status || "draft";
  elements.postContent.value = post.content_md || "";
  elements.deleteButton.classList.remove("hidden");
}

async function savePost(publish = false) {
  const payload = {
    title: elements.postTitle.value.trim(),
    summary: elements.postSummary.value.trim(),
    tags: elements.postTags.value.trim(),
    status: publish ? "published" : elements.postStatus.value,
    content_md: elements.postContent.value,
  };

  const path = state.postId ? `/api/posts/${state.postId}` : "/api/posts";
  const method = state.postId ? "PUT" : "POST";
  const { ok, data } = await api(path, {
    method,
    body: JSON.stringify(payload),
  });
  if (!ok) {
    alert(data.message || "保存失败");
    return;
  }
  if (!state.postId) {
    state.postId = data.id;
  }
  elements.editorTitle.textContent = "编辑文章";
  elements.deleteButton.classList.remove("hidden");
  await loadPosts();
}

function resetEditor() {
  state.postId = null;
  elements.editorTitle.textContent = "新建文章";
  elements.postTitle.value = "";
  elements.postSummary.value = "";
  elements.postTags.value = "";
  elements.postStatus.value = "draft";
  elements.postContent.value = "";
  elements.deleteButton.classList.add("hidden");
}

async function deletePost() {
  if (!state.postId) return;
  if (!confirm("确认删除这篇文章吗？")) return;
  const { ok } = await api(`/api/posts/${state.postId}`, { method: "DELETE" });
  if (!ok) {
    alert("删除失败");
    return;
  }
  resetEditor();
  await loadPosts();
}

async function uploadImage() {
  const file = elements.uploadInput.files[0];
  if (!file) return;
  elements.uploadHint.textContent = "上传中...";

  const dataUrl = await readFileAsDataUrl(file);
  const base64 = dataUrl.split(",")[1];
  const { ok, data } = await api("/api/upload", {
    method: "POST",
    body: JSON.stringify({
      filename: file.name,
      contentType: file.type,
      data: base64,
    }),
  });

  if (!ok) {
    elements.uploadHint.textContent = data.message || "上传失败";
    return;
  }

  const markdown = `![${file.name}](${data.url})`;
  insertAtCursor(elements.postContent, markdown);
  elements.uploadHint.textContent = "上传成功，链接已插入。";
  elements.uploadInput.value = "";
}

function insertAtCursor(textarea, text) {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const value = textarea.value;
  textarea.value = value.slice(0, start) + text + value.slice(end);
  textarea.selectionStart = textarea.selectionEnd = start + text.length;
  textarea.focus();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

elements.loginButton.addEventListener("click", login);
elements.saveButton.addEventListener("click", () => savePost(false));
elements.publishButton.addEventListener("click", () => savePost(true));
elements.resetButton.addEventListener("click", resetEditor);
elements.deleteButton.addEventListener("click", deletePost);
elements.searchInput.addEventListener("input", () => {
  clearTimeout(window.__searchTimer);
  window.__searchTimer = setTimeout(loadPosts, 300);
});
elements.uploadInput.addEventListener("change", uploadImage);

checkLogin();
