/* Kiwoun's read-only dictionary for the classic Okoun DOM. */
(() => {
  "use strict";

  const selectors = Object.freeze({
    header: ".head",
    navigation: ".head .nav",
    logo: ".head h1 a",
    menu: ".head .menu",
    user: ".head .user",
    search: ".head .menu form.search",
    searchInput: ".head .menu form.search input[name='keyword']",
    outerMain: "#hasad-sb > .main, #body > .main",
    main: ".main .main",
    context: ".main .ctx",
    boardTitle: "body.board .main h2",
    boardSettings: "body.board .main .settings",
    welcome: "body.board .welcome",
    welcomeContent: "body.board .welcome .content",
    welcomeToggleForm: "form.expcol",
    welcomeWrapper: ".elipsisWrapper",
    boardSearch: ".main .col > .search > form",
    boardSearchWords: "input[name='searchedStrings']",
    boardSearchAuthors: "input[name='searchedUsers']",
    listing: ".listing",
    posts: "div.item[id^='article-']",
    unreadPosts: "div.item.new[id^='article-']",
    postAvatar: ".ico.user",
    postMeta: ".meta",
    postAuthor: ".meta span.user",
    postDate: ".meta a.date.link",
    postBody: ".content",
    postTitle: ":scope > .title",
    postIgnoredBody: ".ignored-body",
    postActions: ".actions",
    postReply: ".actions a.reply",
    postParent: ":scope > .actions a.prev[href]",
    pager: ".pager",
    pagerLinks: ".pager a[href]",
    boardLinks: "a[href^='/boards/']",
    favoritesForm: "body.myboards form[action='/markFavouriteBoards.do']",
    favoriteMarkForm: "form[action='/markFavouriteBoards.do']",
    favoriteRows: "div.item",
    favoriteBoard: "a.name[href^='/boards/']",
    favoriteUnread: "b a[href^='/boards/']",
    favoriteDate: ".date",
    favoriteDescription: ".descr",
    favoriteSelection: "input[type='checkbox']",
    composer: "#article-form-main",
    composerSection: ".expbutton",
    composerToggle: ".hd a, .hd button",
    composerDisclosure: ".col, .exp",
    composerBody: "textarea[name='body']",
    composerTitle: "input[name='title']",
    composerFormat: "select[name='bodyType']",
    composerSubmit: "button[type='submit']:not([name='previewFlag'])",
    composerPreview: "button[name='previewFlag']",
    loginForm: "form.login",
    loginUsername: "input[name='login']",
    loginPassword: "input[name='password']",
    loginSubmit: "button.submit",
    messages: "body.msgbox div.item[id^='message-']",
    messageComposer: "form[name='privateMessageForm']",
    messageRecipient: "input[name='rcpt']",
    messageSearch: "form[action='/msgbox.do']",
    messageMarks: "form[name='markMessagesForm']",
    searchResults: "body.search.boardlist .main .item",
    resultBoardLinks: "a.name[href^='/boards/'], a[href^='/boards/']",
  });

  const one = (selector, scope = document) => scope?.querySelector(selector) || null;
  const all = (selector, scope = document) => Array.from(scope?.querySelectorAll(selector) || []);

  function route(location = globalThis.location) {
    const path = location?.pathname || "/";
    const query = new URLSearchParams(location?.search || "");
    let type = "other";
    let boardId = null;
    if (path === "/" || path === "/index.jsp") type = "home";
    else if (/^\/boards\/[^/]+\/?$/.test(path)) {
      type = "board";
      try { boardId = decodeURIComponent(path.split("/")[2]); }
      catch { boardId = path.split("/")[2]; }
    } else if (path === "/favourites.jsp" || /^\/fav(?:\/|$)/.test(path)) type = "favorites";
    else if (path === "/messages" || path === "/msgbox.do") type = "messages";
    else if (/^\/my\/boards(?:\/|$)/.test(path)) type = "my-boards";
    else if (path === "/active-users") type = "active-users";
    else if (path === "/searchBoards.do" || path === "/search.jsp") type = "search";
    else if (path === "/topic.jsp") type = "topic";
    // Native actions can render a complete board while retaining their .do URL.
    // Keep that response in place, including any validation/confirmation messages.
    else if (document.body?.classList.contains("board") &&
      (one(selectors.composer) || one(selectors.posts))) type = "board";
    // Body classes distinguish some older endpoints; names are fallbacks only.
    else if (document.body?.classList.contains("myboards")) type = "favorites";
    else if (document.body?.classList.contains("msgbox")) type = "messages";
    return { type, boardId, unreadOnly: query.get("new") === "1" || query.has("unread") };
  }

  function allPosts(scope = document) { return all(selectors.posts, scope); }
  function unreadPosts(scope = document) { return all(selectors.unreadPosts, scope); }

  function postParts(post) {
    if (!post?.matches(selectors.posts)) return null;
    return {
      element: post,
      id: /^article-(\d+)$/.exec(post.id)?.[1] || null,
      unread: post.classList.contains("new"),
      highlighted: post.classList.contains("hilited"),
      ignored: post.classList.contains("ignored"),
      avatar: one(selectors.postAvatar, post),
      meta: one(selectors.postMeta, post),
      author: one(selectors.postAuthor, post),
      date: one(selectors.postDate, post),
      body: one(selectors.postBody, post),
      title: one(selectors.postTitle, post),
      ignoredBody: one(selectors.postIgnoredBody, post),
      actions: one(selectors.postActions, post),
      reply: one(selectors.postReply, post),
      parent: one(selectors.postParent, post),
    };
  }

  function composerParts(scope = document) {
    const form = scope?.matches?.(selectors.composer) ? scope : one(selectors.composer, scope);
    const section = form?.closest?.(selectors.composerSection) || null;
    return {
      form,
      section,
      toggle: section ? one(selectors.composerToggle, section) : null,
      disclosure: section?.parentElement?.matches(selectors.composerDisclosure) ? section.parentElement : null,
      body: form ? one(selectors.composerBody, form) : null,
      title: form ? one(selectors.composerTitle, form) : null,
      format: form ? one(selectors.composerFormat, form) : null,
      submit: form ? one(selectors.composerSubmit, form) : null,
      preview: form ? one(selectors.composerPreview, form) : null,
      ready: Boolean(form && one(selectors.composerBody, form)),
    };
  }

  function loginParts(scope = document) {
    const form = scope?.matches?.(selectors.loginForm) ? scope : one(selectors.loginForm, scope);
    return {
      form,
      username: form ? one(selectors.loginUsername, form) : null,
      password: form ? one(selectors.loginPassword, form) : null,
      submit: form ? one(selectors.loginSubmit, form) : null,
      ready: Boolean(form),
    };
  }

  function messagesParts(scope = document) {
    const form = one(selectors.messageComposer, scope);
    return {
      messages: all(selectors.messages, scope),
      form,
      recipient: form ? one(selectors.messageRecipient, form) : null,
      body: form ? one(selectors.composerBody, form) : null,
      search: one(selectors.messageSearch, scope),
      marks: one(selectors.messageMarks, scope),
    };
  }

  function searchParts(scope = document) {
    const results = all(selectors.searchResults, scope);
    return {
      results,
      boardLinks: results.flatMap(result => all(selectors.resultBoardLinks, result)),
    };
  }

  function boardToolsParts(scope = document) {
    const welcome = one(selectors.welcome, scope);
    const search = one(selectors.boardSearch, scope);
    return {
      welcome,
      welcomeToggleForm: welcome ? one(selectors.welcomeToggleForm, welcome) : null,
      search,
      words: search ? one(selectors.boardSearchWords, search) : null,
      authors: search ? one(selectors.boardSearchAuthors, search) : null,
    };
  }

  function favoriteParts(row) {
    if (!row?.matches(selectors.favoriteRows)) return null;
    const board = one(selectors.favoriteBoard, row);
    if (!board) return null;
    return {
      element: row, board,
      unread: one(selectors.favoriteUnread, row),
      date: one(selectors.favoriteDate, row),
      description: one(selectors.favoriteDescription, row),
      selection: one(selectors.favoriteSelection, row),
    };
  }

  function favoritesParts(scope = document) {
    const form = scope?.matches?.(selectors.favoriteMarkForm) ? scope : one(selectors.favoritesForm, scope);
    return {
      form,
      groups: form ? all("h3", form) : [],
      rows: form ? all(selectors.favoriteRows, form).map(favoriteParts).filter(Boolean) : [],
    };
  }

  function pageParts(scope = document) {
    return {
      header: one(selectors.header, scope),
      navigation: one(selectors.navigation, scope),
      logo: one(selectors.logo, scope),
      menu: one(selectors.menu, scope),
      user: one(selectors.user, scope),
      search: one(selectors.search, scope),
      main: one(selectors.main, scope) || one(selectors.outerMain, scope),
      context: one(selectors.context, scope),
      boardTitle: one(selectors.boardTitle, scope),
      boardSettings: one(selectors.boardSettings, scope),
      welcome: one(selectors.welcome, scope),
      welcomeContent: one(selectors.welcomeContent, scope),
      pagers: all(selectors.pager, scope),
      posts: allPosts(scope),
      unreadPosts: unreadPosts(scope),
      boardLinks: all(selectors.boardLinks, scope),
      favoritesForm: one(selectors.favoritesForm, scope),
      composer: composerParts(scope),
      login: loginParts(scope),
      messages: messagesParts(scope),
      searchResults: searchParts(scope),
    };
  }

  function inspect(scope = document) {
    const parts = pageParts(scope);
    // Deliberately return only structure, never page text, form values or URLs.
    return {
      version: "0.2.1",
      route: route().type,
      readyState: document.readyState,
      present: Object.fromEntries([
        "header", "menu", "user", "main", "context", "boardTitle", "welcome", "favoritesForm",
      ].map(key => [key, Boolean(parts[key])])),
      counts: {
        posts: parts.posts.length,
        unreadPosts: parts.unreadPosts.length,
        pagers: parts.pagers.length,
        boardLinks: parts.boardLinks.length,
        messages: parts.messages.messages.length,
        searchResults: parts.searchResults.results.length,
      },
      composerReady: parts.composer.ready,
      loginAvailable: parts.login.ready,
    };
  }

  globalThis.Okounguts = Object.freeze({
    version: "0.2.1", selectors, route, pageParts, allPosts, unreadPosts,
    postParts, composerParts, loginParts, messagesParts, searchParts, inspect,
    boardToolsParts, favoritesParts, favoriteParts,
  });
})();
