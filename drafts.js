/* One local draft per club. Native forms still own previews and posting. */
(() => {
  'use strict';

  const storage = globalThis.chrome?.storage?.local;
  const prefix = 'kiwounDraft:';
  const editorFields = 'textarea, input[name="title"], select[name="bodyType"]';
  const replySelector = '.actions.replyForm';
  let enabled = false;
  let key;
  let saved;
  let revision = 0;
  let read = false;

  function editorFor(field) {
    const main = globalThis.Okounguts.composerParts();
    if (main.form?.contains(field)) return { body: main.body, title: main.title, format: main.format, reply: null };
    const actions = field.closest(replySelector);
    const post = actions?.closest(globalThis.Okounguts.selectors.posts);
    if (!post) return null;
    return {
      body: actions.querySelector('textarea'),
      title: actions.querySelector('input[name="title"]'),
      format: actions.querySelector('select[name="bodyType"]'),
      reply: post.id,
    };
  }

  function persist(value) {
    saved = value;
    revision++;
    if (value) storage?.set({ [key]: value }, () => { void chrome.runtime.lastError; });
    else storage?.remove(key, () => { void chrome.runtime.lastError; });
  }

  function capture(event) {
    const field = event.target;
    if (!enabled || !key || !field.matches(editorFields)) return;
    const editor = editorFor(field);
    if (!editor?.body) return;
    const draft = { body: editor.body.value, title: editor.title?.value ?? '', format: editor.format?.value, reply: editor.reply };
    if (draft.body || draft.title) persist(draft);
    else if (saved?.reply === editor.reply) persist(null);
  }

  function restore() {
    if (!enabled || !saved) return;
    const scope = saved.reply ? document.getElementById(saved.reply)?.querySelector(replySelector) : document;
    const field = saved.reply ? scope?.querySelector('textarea') : globalThis.Okounguts.composerParts().body;
    if (!field) return;
    const { body, title, format } = editorFor(field);
    if (body.value || title?.value) return;
    body.value = saved.body;
    if (title) title.value = saved.title;
    if (format && [...format.options].some(option => option.value === saved.format)) format.value = saved.format;
  }

  function prepare(saveDrafts) {
    if (enabled !== saveDrafts) {
      enabled = saveDrafts;
      read = false;
      saved = null;
      revision++;
    }
    if (!enabled || !storage) return;
    if (!read) {
      const titleLink = document.querySelector('#kiwoun-club-title a, body.board .main h2 a');
      const guts = globalThis.Okounguts;
      const id = guts.route().boardId ?? (titleLink?.origin === location.origin ? guts.route(new URL(titleLink.href)).boardId : null);
      if (!id) return;
      key = prefix + location.origin + '/' + id;
      read = true;
      const version = revision;
      storage.get(key, result => {
        if (chrome.runtime.lastError || version !== revision) return;
        saved = result[key];
        restore();
      });
    }
    restore();
  }

  function discard(root) {
    root?.querySelectorAll('#article-form-main, .actions.replyForm').forEach(editor => {
      for (const field of editor.querySelectorAll(editorFields)) {
        if (field instanceof field.ownerDocument.defaultView.HTMLSelectElement) {
          field.selectedIndex = [...field.options].findIndex(option => option.defaultSelected);
          if (field.selectedIndex < 0) field.selectedIndex = 0;
        } else field.value = '';
      }
    });
  }

  function clearSaved() {
    storage?.get(null, entries => {
      if (chrome.runtime.lastError) return;
      const keys = Object.keys(entries).filter(name => name.startsWith(prefix));
      if (keys.length) storage.remove(keys, () => { void chrome.runtime.lastError; });
    });
  }

  window.addEventListener('pagehide', () => { if (!enabled) discard(document); });
  document.addEventListener('input', capture);
  document.addEventListener('change', capture);
  document.addEventListener('submit', event => {
    if (!enabled || !key || event.submitter?.name === 'previewFlag') return;
    const field = event.target.querySelector('textarea');
    const editor = field && editorFor(field);
    if (!editor?.body || saved?.reply !== editor.reply) return;
    const version = revision;
    queueMicrotask(() => {
      if (!event.defaultPrevented && version === revision) persist(null);
    });
  });

  globalThis.KiwounDrafts = Object.freeze({ prepare, discard, clearSaved });
})();
