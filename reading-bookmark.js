/* One explicitly saved reading post per club, stored in this browser. */
(() => {
  'use strict';

  function create({ element, closeMenus }) {
    const storage = globalThis.chrome?.storage;
    if (!storage?.local || !/^\/boards\/[^/]+\/?$/.test(location.pathname)) return null;
    const path = location.pathname.replace(/\/$/, '');
    const key = `kiwounBookmark:${location.origin}${path}`;
    let savedId = null;
    let ready = false;
    let pending = false;
    let revision = 0;
    let section;
    let resume;
    let remove;
    let status;

    function updateButton(button) {
      const saved = button.dataset.postId === savedId;
      button.disabled = !ready || pending;
      button.textContent = saved ? 'Odebrat záložku' : 'Uložit záložku';
    }

    function render() {
      if (section) {
        resume.hidden = remove.hidden = !savedId;
        section.hidden = !savedId && !status.textContent;
        if (savedId) resume.href = `${path}?contextId=${savedId}#article-${savedId}`;
        else resume.removeAttribute('href');
        remove.disabled = pending;
      }
      document.querySelectorAll('button.kiwoun-save-reading-post').forEach(updateButton);
    }

    function showSaved(value) {
      savedId = typeof value === 'string' && /^\d+$/.test(value) ? value : null;
      ready = true;
      render();
    }

    storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !Object.hasOwn(changes, key)) return;
      revision += 1;
      showSaved(changes[key].newValue);
    });
    storage.local.get(key, values => {
      if (!ready && !chrome.runtime.lastError) showSaved(values[key]);
    });

    function write(id, button) {
      if (!ready || pending) return;
      pending = true;
      const started = revision;
      if (status) status.textContent = '';
      render();
      const done = () => {
        const failed = Boolean(chrome.runtime.lastError);
        pending = false;
        if (button === remove && status) {
          status.textContent = failed ? 'Záložku se nepodařilo odebrat.' : 'Záložka odebrána.';
        }
        if (failed) {
          render();
          if (button !== remove) button.textContent = 'Zkusit znovu';
        } else if (revision === started) showSaved(id);
        else render();
      };
      if (id) storage.local.set({ [key]: id }, done);
      else storage.local.remove(key, done);
    }

    return {
      mountSettings(panel) {
        section = element('div', { id: 'kiwoun-reading-bookmark', hidden: true });
        resume = element('a', {}, 'Pokračovat ve čtení');
        remove = element('button', { type: 'button' }, 'Odebrat záložku');
        status = element('div');
        status.setAttribute('role', 'status');
        resume.addEventListener('click', event => {
          if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          const post = document.getElementById(`article-${savedId}`);
          if (!post?.matches(globalThis.Okounguts.selectors.posts)) return;
          event.preventDefault();
          closeMenus();
          globalThis.KiwounReadingNavigation.focusPost(post);
        });
        remove.addEventListener('click', () => write(null, remove));
        section.append(resume, remove, status);
        panel.append(section);
        render();
      },
      mountPost(panel, postId) {
        if (!/^\d+$/.test(postId) || panel.querySelector('.kiwoun-save-reading-post')) return;
        const button = element('button', { className: 'kiwoun-save-reading-post', type: 'button' });
        button.dataset.postId = postId;
        button.addEventListener('click', () => write(savedId === postId ? null : postId, button));
        updateButton(button);
        panel.append(button);
      },
    };
  }

  globalThis.KiwounReadingBookmark = Object.freeze({ create });
})();
