'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'okounguts.js'), 'utf8');

function scope({ one = {}, many = {}, classes = [], id = '', matches = [] } = {}) {
  return {
    id,
    classList: { contains: value => classes.includes(value) },
    querySelector: selector => one[selector] || null,
    querySelectorAll: selector => many[selector] || [],
    matches: selector => matches.includes(selector),
  };
}

function load(document = scope(), location = { pathname: '/', search: '' }) {
  document.body ||= scope();
  document.readyState ||= 'complete';
  const context = { document, location, URLSearchParams };
  vm.runInNewContext(source, context);
  return context.Okounguts;
}

function plain(value) { return JSON.parse(JSON.stringify(value)); }

test('route recognizes classic board and current/legacy favorites routes', () => {
  const guts = load();
  assert.deepEqual(plain(guts.route({ pathname: '/boards/test%20board', search: '?page=2' })), {
    type: 'board', boardId: 'test board', unreadOnly: false,
  });
  for (const [pathname, search] of [['/fav/topics', '?unread'], ['/favourites.jsp', '?new=1']]) {
    assert.equal(guts.route({ pathname, search }).type, 'favorites');
    assert.equal(guts.route({ pathname, search }).unreadOnly, true);
  }
  assert.equal(guts.route({ pathname: '/boards/bad%escape', search: '' }).boardId, 'bad%escape');
});

test('route separates messages/search/my-boards from ordinary favorites', () => {
  const guts = load();
  for (const [pathname, type] of [
    ['/messages', 'messages'], ['/msgbox.do', 'messages'],
    ['/searchBoards.do', 'search'], ['/topic.jsp', 'topic'],
    ['/my/boards/topics', 'my-boards'], ['/active-users', 'active-users'],
    ['/', 'home'], ['/something-unknown', 'other'],
  ]) assert.equal(guts.route({ pathname, search: '' }).type, type);
});

test('native action responses are recognized by board structure without rewriting their URL', () => {
  const document = scope({ one: { '#article-form-main': scope() } });
  document.body = scope({ classes: ['board'] });
  const location = { pathname: '/postArticle.do', search: '' };
  const guts = load(document, location);
  assert.equal(guts.route().type, 'board');
  assert.equal(guts.route().boardId, null, 'Do not invent a board id from an action URL');
  assert.equal(location.pathname, '/postArticle.do');
  assert.equal(load().route(location).type, 'other', 'The action URL alone is insufficient');
  const noBoardContent = scope();
  noBoardContent.body = scope({ classes: ['board'] });
  assert.equal(load(noBoardContent, location).route().type, 'other');
});

test('post helpers stay within the supplied scope and exclude non-post items', () => {
  const guts = load();
  const body = scope();
  const author = scope();
  const post = scope({
    id: 'article-100', classes: ['item', 'new'], matches: [guts.selectors.posts],
    one: { '.content': body, '.meta span.user': author },
  });
  const selected = scope({ many: {
    [guts.selectors.posts]: [post], [guts.selectors.unreadPosts]: [post],
  } });
  assert.deepEqual(Array.from(guts.allPosts(selected)), [post]);
  assert.deepEqual(Array.from(guts.unreadPosts(selected)), [post]);
  assert.equal(guts.postParts(post).body, body);
  assert.equal(guts.postParts(post).author, author);
  assert.equal(guts.postParts(post).id, '100');
  assert.equal(guts.postParts(post).unread, true);
  assert.equal(guts.postParts(scope({ id: 'message-100', classes: ['item'] })), null);
  assert.equal(guts.postParts(null), null);
});

test('board composer and private message composer cannot be confused', () => {
  const guts = load();
  const body = scope();
  const submit = scope();
  const form = scope({
    matches: [guts.selectors.composer],
    one: { [guts.selectors.composerBody]: body, [guts.selectors.composerSubmit]: submit },
  });
  const result = guts.composerParts(form);
  assert.equal(result.form, form);
  assert.equal(result.body, body);
  assert.equal(result.submit, submit);
  assert.equal(result.preview, null);
  assert.equal(result.ready, true);
  const privateScope = scope({ one: { [guts.selectors.messageComposer]: scope() } });
  assert.equal(guts.composerParts(privateScope).ready, false);
  assert.ok(guts.messagesParts(privateScope).form);
});

test('login helper returns field references without reading credential values', () => {
  const guts = load();
  const field = Object.defineProperty(scope(), 'value', {
    get() { throw new Error('Credential values must never be read'); },
  });
  const form = scope({ one: {
    [guts.selectors.loginUsername]: field, [guts.selectors.loginPassword]: field,
  } });
  const result = guts.loginParts(scope({ one: { [guts.selectors.loginForm]: form } }));
  assert.equal(result.ready, true);
  assert.equal(result.username, field);
  assert.equal(result.password, field);
});

test('inspection reports only structural counts and does not serialize native content', () => {
  const guts = load();
  const privateNode = scope();
  Object.defineProperty(privateNode, 'textContent', {
    get() { throw new Error('Private content must never be read'); },
  });
  const selected = scope({
    one: { [guts.selectors.header]: privateNode },
    many: { [guts.selectors.posts]: [privateNode], [guts.selectors.messages]: [privateNode] },
  });
  const report = guts.inspect(selected);
  assert.equal(report.present.header, true);
  assert.equal(report.counts.posts, 1);
  assert.equal(report.counts.messages, 1);
  assert.equal(report.composerReady, false);
  assert.equal(report.loginAvailable, false);
  assert.doesNotThrow(() => JSON.stringify(report));
  assert.equal(Object.isFrozen(guts), true);
  assert.equal(Object.isFrozen(guts.selectors), true);
});
