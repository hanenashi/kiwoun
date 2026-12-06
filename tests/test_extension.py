"""Isolated Chromium extension tests against self-authored classic DOM fixtures.

No live account, browser profile, gateway service, or private HTML is used.
Browser plugin not available; Playwright is the validation runtime.
"""
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile
import subprocess
import sys
from zoneinfo import ZoneInfo

try:
    from playwright.sync_api import sync_playwright
except ImportError as exc:
    raise RuntimeError(
        "Install Playwright and Chromium in a test virtualenv, then set "
        "KIWOUN_TEST_PYTHON=/path/to/venv/bin/python. See README."
    ) from exc

ROOT = Path(__file__).resolve().parents[1]
TARGET = "https://www.okoun.cz/boards/nepotrebny_pokus"
FIXTURE = (ROOT / "tests/fixtures/board.html").read_text()
NATIVE_LOGIN_FORM = ('<form class="login" action="/login.do" method="post">'
                     '<input name="login" aria-label="Login">'
                     '<input name="password" type="password" aria-label="Password">'
                     '<button class="submit" type="submit">Login</button></form>')


def anonymous_board():
    start = FIXTURE.index('<div class="user">')
    end = FIXTURE.index('</div>', start) + len('</div>')
    return FIXTURE[:start] + '<div class="user">' + NATIVE_LOGIN_FORM + '</div>' + FIXTURE[end:]


class ManifestTests(unittest.TestCase):
    def test_only_classic_hosts_and_bundled_assets(self):
        manifest = json.loads((ROOT / "manifest.json").read_text())
        self.assertEqual(manifest["manifest_version"], 3)
        self.assertEqual(manifest.get("permissions"), ["storage"])
        self.assertFalse(manifest.get("host_permissions"))
        scripts = manifest["content_scripts"]
        self.assertEqual(len(scripts), 1)
        self.assertEqual(set(scripts[0]["matches"]), {
            "https://www.okoun.cz/*", "https://okoun.cz/*"})
        self.assertEqual(scripts[0]["run_at"], "document_start")
        self.assertEqual(scripts[0]["js"], [
            "okounguts.js", "reading-navigation.js", "reading-bookmark.js", "recent-clubs.js", "club-directory.js", "sliding-navigation.js", "favorites.js",
            "image-viewer.js", "toolbar.js", "drafts.js", "content.js",
        ])
        self.assertTrue(scripts[0]["css"])
        for name in scripts[0]["js"] + scripts[0]["css"]:
            self.assertTrue((ROOT / name).is_file(), name)

    def test_archive_contains_only_extension_assets(self):
        subprocess.run([sys.executable, "scripts/package.py"], cwd=ROOT, check=True,
                       capture_output=True, text=True)
        version = json.loads((ROOT / "manifest.json").read_text())["version"]
        with ZipFile(ROOT / "dist" / f"kiwoun-{version}.zip") as archive:
            names = set(archive.namelist())
        self.assertIn("manifest.json", names)
        self.assertIn("content.js", names)
        self.assertIn("okounguts.js", names)
        self.assertIn("favorites.js", names)
        self.assertIn("reading-navigation.js", names)
        self.assertIn("reading-bookmark.js", names)
        self.assertIn("recent-clubs.js", names)
        self.assertIn("image-viewer.js", names)
        self.assertIn("toolbar.js", names)
        self.assertFalse(any(name.startswith(("tests/", "docs/", ".")) for name in names))


class ExtensionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(prefix="kiwoun-extension-test-")
        cls.playwright = sync_playwright().start()
        cls.context = cls.playwright.chromium.launch_persistent_context(
            cls.temp.name,
            channel="chromium",
            headless=os.environ.get("KIWOUN_TEST_HEADED") != "1",
            args=[f"--disable-extensions-except={ROOT}", f"--load-extension={ROOT}"],
            viewport={"width": 390, "height": 844},
        )
        cls.context.route("https://www.okoun.cz/**", lambda route: route.fulfill(
            status=200, content_type="text/html; charset=utf-8", body=FIXTURE))
        cls.context.route("https://example.com/**", lambda route: route.abort())

    @classmethod
    def tearDownClass(cls):
        cls.context.close()
        cls.playwright.stop()
        cls.temp.cleanup()

    def setUp(self):
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.on("console", lambda message: self.errors.append(message.text) if message.type == "error" else None)
        self.page.goto(TARGET)
        self.page.locator("#kiwoun-toggle").wait_for(state="attached")
        self.open_settings()
        # Drafts survive navigation and tests reuse the same browser profile and club URL.
        autosave = self.page.locator("#kiwoun-save-drafts")
        autosave.uncheck()
        self.page.locator("#post-body").evaluate("field => field.value = ''")
        self.page.locator("#kiwoun-reset").click()
        self.page.locator("#kiwoun-menu-close").click()
        self.page.evaluate("document.querySelectorAll('details').forEach(node => node.open = false)")

    def open_settings(self):
        self.open_disclosures_for("#kiwoun-toggle")
        self.page.locator("#kiwoun-toggle").click()

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [], "Uncaught page/extension errors")

    def test_portrait_layout_and_typography(self):
        for width in (320, 390, 412, 1280):
            with self.subTest(width=width):
                self.page.set_viewport_size({"width": width, "height": 844})
                metrics = self.page.evaluate("""() => ({
                    viewport: innerWidth,
                    document: document.documentElement.scrollWidth,
                    font: parseFloat(getComputedStyle(document.querySelector('.item .content')).fontSize),
                    image: document.querySelector('img[alt="Wide sample"]').getBoundingClientRect().width,
                    post: document.querySelector('.item .content').getBoundingClientRect().width,
                    horizontalOverflowHidden: ['hidden', 'clip'].includes(getComputedStyle(document.documentElement).overflowX)
                  })""")
                self.assertLessEqual(metrics["document"], metrics["viewport"] + 1, metrics)
                self.assertGreaterEqual(metrics["font"], 18, metrics)
                self.assertLessEqual(metrics["image"], metrics["post"] + 1, metrics)
                self.assertFalse(metrics["horizontalOverflowHidden"], metrics)
        self.page.set_viewport_size({"width": 390, "height": 844})
        self.page.screenshot(path="/tmp/kiwoun-fixture-390.png", full_page=True)
        self.page.screenshot(path="/tmp/kiwoun-preview.png", full_page=False)

    def test_welcome_expands_locally_and_preserves_native_content_actions(self):
        self.open_disclosures_for('#welcome-last')
        self.assertTrue(self.page.locator('#welcome-last').is_visible())
        geometry = self.page.locator('.welcome > .content').evaluate("""node => ({
            height: node.clientHeight, full: node.scrollHeight,
            whitespace: getComputedStyle(node).whiteSpace
        })""")
        self.assertGreater(geometry['height'], 22)
        self.assertGreaterEqual(geometry['height'], geometry['full'] - 1)
        self.assertEqual(geometry['whitespace'], 'normal')
        self.page.locator('#welcome-last').click(position={"x": 3, "y": 3})
        self.page.locator('#welcome-button').click()
        self.assertEqual(self.page.evaluate('window.fixtureWelcomeActions'), 1)
        self.page.locator('#welcome-link').click()
        self.assertTrue(self.page.url.endswith('#welcome-last'))
        self.assertEqual(self.page.evaluate('window.fixtureWelcomeClicks'), 0)
        self.assertEqual(self.page.evaluate('window.fixtureSubmits'), 0)
        self.assertTrue(self.page.locator('.welcome').evaluate("node => node.classList.contains('exp') && !node.classList.contains('col')"))
        self.assertTrue(self.page.locator('img[alt="Welcome sample"]').is_visible())
        self.assertEqual(self.page.locator('.welcome p').first.evaluate('node => getComputedStyle(node).display'), 'block')
        self.assertTrue(self.page.locator('.welcome form.expcol input[type=submit]').is_hidden())
        self.page.locator('#kiwoun-menu-back').click()
        self.assertTrue(self.page.locator('#welcome-last').is_hidden())
        self.page.locator('#kiwoun-board-tools-toggle').click()
        self.page.locator('.kiwoun-fold-welcome-native > summary').click()
        self.assertEqual(self.page.evaluate('window.fixtureWelcomeClicks'), 0)
        self.page.locator('.welcome form.expcol input[type=submit]').click()
        self.assertEqual(self.page.evaluate('window.fixtureSubmits'), 1,
                         'Native state control remains available only after explicit disclosure/action')
        self.assertEqual(self.page.locator('form form').count(), 0)
        self.page.locator('.kiwoun-fold-welcome-native > summary').click()
        self.page.locator('#welcome-last').scroll_into_view_if_needed()
        self.page.screenshot(path='/tmp/kiwoun-welcome-390.png', full_page=False)

    def test_native_highlight_and_ignored_reveal_survive_both_themes(self):
        self.page.locator('#article-101').evaluate("""post => {
            post.classList.add('hilited', 'ignored');
            const content = post.querySelector('.content');
            content.innerHTML = '<div class="ignored-body">' + 'Synthetic clamped paragraph. '.repeat(50) + '</div><div class="ignored-expand"><a href="#">Reveal</a></div>';
            content.querySelector('.ignored-expand a').addEventListener('click', event => {
                event.preventDefault(); post.classList.add('expanded');
            });
        }""")
        for theme in ('light', 'dark'):
            self.open_settings()
            self.page.locator('#kiwoun-theme').select_option(theme)
            self.page.locator('#kiwoun-menu-close').click()
            metrics = self.page.locator('#article-101').evaluate("""post => ({
                outline: getComputedStyle(post).outlineStyle,
                outlineWidth: getComputedStyle(post).outlineWidth,
                clamp: getComputedStyle(post.querySelector('.ignored-body')).maxHeight,
                gradient: getComputedStyle(post.querySelector('.ignored-body'), '::after').backgroundImage,
                background: getComputedStyle(document.body).backgroundColor,
                unreadBackground: getComputedStyle(document.querySelector('#article-100')).backgroundColor,
                unreadStripe: getComputedStyle(document.querySelector('#article-100 .kiwoun-post-header')).borderLeftWidth,
                gutter: getComputedStyle(post.querySelector('.ignored-expand')).paddingLeft
            })""")
            self.assertEqual(metrics['outline'], 'solid')
            self.assertEqual(metrics['outlineWidth'], '2px')
            self.assertEqual(metrics['clamp'], '66px', 'Do not reveal ignored posts automatically')
            self.assertIn(metrics['background'], metrics['gradient'])
            self.assertNotIn(metrics['unreadBackground'], (metrics['background'], 'rgba(0, 0, 0, 0)'))
            self.assertEqual(metrics['unreadStripe'], '0px')
            self.assertEqual(metrics['gutter'], '0px')
            code = self.page.locator('#article-100 pre').evaluate("""pre => ({
                text: getComputedStyle(pre.querySelector('code')).color,
                token: getComputedStyle(pre.querySelector('.token')).color,
                expected: getComputedStyle(document.body).color,
                background: getComputedStyle(pre).backgroundColor,
                gutter: getComputedStyle(pre, '::before').backgroundColor,
                shadow: getComputedStyle(pre.querySelector('code')).textShadow
            })""")
            self.assertEqual(code['text'], code['expected'])
            self.assertEqual(code['token'], code['expected'])
            self.assertEqual(code['background'], code['gutter'])
            self.assertEqual(code['shadow'], 'none')
        self.page.locator('#article-101 .ignored-expand a').click()
        self.assertTrue(self.page.locator('#article-101').evaluate("post => post.classList.contains('expanded')"))
        self.assertEqual(self.page.locator('#article-101 .ignored-body').evaluate('node => getComputedStyle(node).maxHeight'), 'none')
        self.assertEqual(self.page.evaluate('window.fixtureSubmits'), 0)

    def test_unread_background_is_lighter_in_every_appearance(self):
        def luminance(color):
            red, green, blue = (int(channel) / 255 for channel in color[4:-1].split(", "))
            linear = [value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4
                      for value in (red, green, blue)]
            return sum(weight * value for weight, value in zip((0.2126, 0.7152, 0.0722), linear))

        self.page.set_viewport_size({"width": 390, "height": 844})
        for theme, system in (
            ("light", "light"), ("dark", "light"), ("system", "light"),
            ("system", "dark"), ("classic", "dark"),
        ):
            with self.subTest(theme=theme, system=system):
                self.page.emulate_media(color_scheme=system)
                self.open_settings()
                picker = self.page.locator("#kiwoun-theme")
                if theme == "classic":
                    picker.select_option(label="Klasický Okoun")
                else:
                    picker.select_option(theme)
                self.page.locator("#kiwoun-menu-close").click()
                colors = self.page.evaluate("""() => {
                    const effectiveBackground = node => {
                        for (let current = node; current; current = current.parentElement) {
                            const color = getComputedStyle(current).backgroundColor;
                            if (color !== 'rgba(0, 0, 0, 0)') return color;
                        }
                    };
                    const unread = document.querySelector('#article-100');
                    return {
                        page: effectiveBackground(document.body),
                        read: effectiveBackground(document.querySelector('#article-101')),
                        unread: effectiveBackground(unread),
                        toolbar: effectiveBackground(document.querySelector('#kiwoun-toolbar')),
                        text: getComputedStyle(unread).color,
                        link: getComputedStyle(unread.querySelector('.content a')).color,
                    };
                }""")

                unread = luminance(colors["unread"])
                for surface in ("page", "read", "toolbar"):
                    self.assertGreater(unread, luminance(colors[surface]), colors)
                for foreground in ("text", "link"):
                    lighter, darker = sorted((unread, luminance(colors[foreground])), reverse=True)
                    self.assertGreaterEqual((lighter + 0.05) / (darker + 0.05), 4.5, colors)
                self.assertEqual(self.page.url, TARGET)
                self.assertEqual(self.page.title(), "Kiwoun fixture — Test board")
                if theme != "system":
                    self.page.screenshot(path=f"/tmp/kiwoun-palette-{theme}-390.png")
        self.page.set_viewport_size({"width": 1280, "height": 844})
        self.page.reload()
        self.page.wait_for_function("document.documentElement.dataset.kiwounTheme === 'classic'")
        self.page.locator("#kiwoun-toolbar").wait_for()
        self.page.screenshot(path="/tmp/kiwoun-palette-classic-1280.png")

    def test_wide_math_code_and_tables_scroll_inside_the_column(self):
        for width in (320, 390, 412, 1280):
            self.page.set_viewport_size({"width": width, "height": 844})
            for selector in ('.kiwoun-math-scroll-region', '.kiwoun-table-scroll', '#article-100 pre'):
                metrics = self.page.locator(selector).first.evaluate("""node => {
                    node.scrollLeft = 80;
                    return {width: node.clientWidth, full: node.scrollWidth, left: node.scrollLeft};
                }""")
                self.assertGreater(metrics['full'], metrics['width'], (width, selector, metrics))
                self.assertGreater(metrics['left'], 0, (width, selector, metrics))
            self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), width + 1)
        self.page.set_viewport_size({"width": 390, "height": 844})
        region = self.page.locator('.kiwoun-math-scroll-region')
        region.evaluate('node => node.scrollLeft = 0')
        region.focus()
        self.page.keyboard.press('ArrowRight')
        self.page.wait_for_function("document.querySelector('.kiwoun-math-scroll-region').scrollLeft > 0")
        self.assertEqual(region.get_attribute('role'), 'region')
        self.assertEqual(self.page.locator('.kiwoun-math-scroll-region .kiwoun-math-scroll-region').count(), 0)
        self.page.screenshot(path='/tmp/kiwoun-wide-content-390.png', full_page=False)
        self.page.locator('#article-101 > .content').evaluate("""node => {
            const formula = document.createElement('div');
            formula.className = 'katex-display';
            formula.innerHTML = '<span style="display:inline-block;width:1400px">Later formula</span>';
            node.append(formula);
        }""")
        self.page.locator('#article-101 .kiwoun-math-scroll-region').wait_for()
        self.assertEqual(self.page.locator('.kiwoun-math-scroll-region').count(), 2)
        self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), 391)

    def test_preferences_survive_page_reload_and_reset(self):
        self.open_settings()
        slider = self.page.locator("#kiwoun-font-size")
        self.assertTrue(slider.evaluate("node => node === document.activeElement"))
        slider.press("ArrowRight")
        self.assertEqual(self.page.locator("#kiwoun-font-exact").input_value(), "19")
        exact = self.page.locator("#kiwoun-font-exact")
        exact.fill("23")
        exact.press("Enter")
        self.assertEqual(slider.input_value(), "23")
        self.page.locator("#kiwoun-jump-unread").uncheck()
        self.page.locator("#kiwoun-theme").select_option("dark")
        self.page.wait_for_function("document.documentElement.dataset.kiwounTheme === 'dark'")
        self.page.reload()
        self.open_settings()
        self.assertEqual(self.page.locator("#kiwoun-font-size").input_value(), "23")
        self.assertFalse(self.page.locator("#kiwoun-jump-unread").is_checked())
        self.assertEqual(self.page.locator("#kiwoun-theme").input_value(), "dark")
        self.assertEqual(self.page.locator("html").get_attribute("data-kiwoun-theme"), "dark")
        self.page.locator("#kiwoun-reset").click()
        self.assertEqual(self.page.locator("#kiwoun-font-size").input_value(), "18")
        self.assertTrue(self.page.locator("#kiwoun-jump-unread").is_checked())
        self.assertEqual(self.page.locator("#kiwoun-theme").input_value(), "light")
        self.page.keyboard.press("Escape")
        self.assertTrue(self.page.locator("#kiwoun-settings").is_hidden())
        self.assertEqual(self.page.locator("#kiwoun-toggle").get_attribute("aria-expanded"), "false")
        self.assertTrue(self.page.locator("#kiwoun-toggle").evaluate("node => node === document.activeElement"))
        self.page.keyboard.press("Escape")
        self.assertTrue(self.page.locator("#kiwoun-overflow > summary").evaluate("node => node === document.activeElement"))

    def test_board_entry_focuses_oldest_unread_and_respects_reading_preference(self):
        fixture = FIXTURE.replace('class="item old" id="article-101"', 'class="item new" id="article-99"')
        destination = "https://www.okoun.cz/boards/synthetic_unread"
        for url in (destination, destination + "?page=2", destination + "?unread"):
            self.page.route(url, lambda route: route.fulfill(status=200, content_type="text/html", body=fixture))
        self.page.goto(destination + "?unread")
        self.page.wait_for_function("document.activeElement.id === 'article-99'")
        focused = self.page.locator("#article-99")
        self.assertEqual(focused.evaluate("node => getComputedStyle(node).outlineStyle"), "none")
        self.page.keyboard.press("Tab")
        self.assertTrue(focused.evaluate("""node => node.contains(document.activeElement)
            && document.activeElement.matches('a:focus-visible, button:focus-visible, summary:focus-visible')
            && getComputedStyle(document.activeElement).outlineStyle === 'solid'"""))
        self.page.goto(destination + "#article-100")
        self.page.locator("#kiwoun-toolbar").wait_for()
        self.assertEqual(self.page.evaluate("location.hash"), "#article-100")
        self.assertNotEqual(self.page.evaluate("document.activeElement.id"), "article-99")
        self.page.goto(destination + "?page=2")
        self.page.locator("#kiwoun-toolbar").wait_for()
        self.assertNotEqual(self.page.evaluate("document.activeElement.id"), "article-99")
        self.open_settings()
        self.page.locator("#kiwoun-jump-unread").uncheck()
        self.page.get_by_text("Uloženo v tomto prohlížeči.", exact=True).wait_for()
        self.page.goto(destination)
        self.page.locator("#kiwoun-toolbar").wait_for()
        self.assertNotEqual(self.page.evaluate("document.activeElement.id"), "article-99")

    def test_favorites_preserve_native_destinations_if_the_unread_page_is_unavailable(self):
        favorites = (ROOT / "tests/fixtures/favorites.html").read_text().replace(
            '</a></div></div><button', '</a><b><a href="/boards/synthetic?unread">2 nové</a></b></div></div><button')
        favorites = favorites.replace('<div class="listing">', '<div class="listing">'
            '<div class="item"><a class="name" href="/boards/unknown">Unknown club</a></div>')
        requests = []
        def serve(route):
            requests.append(route.request.method)
            route.fulfill(status=200, content_type="text/html", body=favorites)
        self.page.route("**/favourites.jsp", serve)
        self.page.route("**/fav/topics?unread", lambda route: route.fulfill(status=200, body="Unavailable"))
        self.assertEqual(requests, [])
        self.page.locator("#kiwoun-back").click()
        panel = self.page.locator("#kiwoun-favorites-panel")
        title = panel.locator("li > a:first-child").filter(has_text="A deliberately long synthetic club name")
        title.wait_for()
        self.assertTrue(panel.locator('li a[href$="/boards/synthetic?unread"]').last.is_visible())
        self.assertTrue(panel.get_by_text("Všechny oblíbené kluby").is_visible())
        self.assertTrue(panel.get_by_text("Aktuální počty nových příspěvků se nepodařilo načíst.").is_visible())
        unknown = panel.get_by_role("img", name="Počet nepřečtených neznámý")
        self.assertEqual(unknown.inner_text(), "?")
        order = panel.get_by_role("combobox", name="Řazení oblíbených klubů")
        self.assertEqual(panel.locator("li:first-child a").get_attribute("href"), "https://www.okoun.cz/boards/unknown")
        order.select_option("unread-count")
        self.assertEqual(panel.locator("li:first-child a").first.get_attribute("href"), "https://www.okoun.cz/boards/synthetic?unread")
        self.page.screenshot(path="/tmp/kiwoun-unread-unknown-390.png")
        self.assertEqual(requests, ["GET"])
        self.page.keyboard.press("Escape")
        self.assertTrue(panel.is_hidden())
        self.assertEqual(self.page.url, TARGET)
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "kiwoun-back")

    def test_favorites_title_and_counter_use_native_boundaries_with_both_preferences(self):
        board = "https://www.okoun.cz/boards/date_jump"
        cursor = "?f=20060329-220336"
        favorites = (ROOT / "tests/fixtures/favorites.html").read_text().replace(
            '/boards/synthetic', '/boards/date_jump').replace(
            '</a></div></div><button', f'</a><b><a href="/boards/date_jump{cursor}">32 nové</a></b></div></div><button')
        archived = FIXTURE.replace("article-100", "article-61").replace("article-101", "article-60")
        archived = archived.replace('class="item old" id="article-60"', 'class="item new" id="article-60"')
        strip_query = "<script>history.replaceState(null, '', location.pathname + location.hash)</script>"
        requests = []

        def serve_board(route):
            requests.append(route.request.url)
            body = archived.replace('<head>', '<head>' + strip_query) if route.request.url.endswith(cursor) else FIXTURE
            route.fulfill(status=200, content_type="text/html; charset=utf-8", body=body)

        for endpoint in ("**/favourites.jsp", "**/fav/topics", "**/fav/topics?unread"):
            self.page.route(endpoint, lambda route: route.fulfill(
                status=200, content_type="text/html; charset=utf-8", body=favorites))
        self.page.route(lambda url: url in (board, board + cursor), serve_board)

        self.page.locator("#kiwoun-back").click()
        panel = self.page.locator("#kiwoun-favorites-panel")
        panel.locator("li > a:first-child").click()
        self.page.wait_for_function("document.activeElement.id === 'article-60'")
        self.assertEqual(self.page.url, board + cursor + "#kiwoun-unread-20060329-220336")
        self.assertEqual(requests, [board + cursor])
        self.assertEqual(self.page.locator("#article-100").count(), 0)

        self.open_settings()
        self.page.get_by_role("checkbox", name="Vždy přeskočit na první nepřečtený příspěvek").uncheck()
        self.page.get_by_text("Uloženo v tomto prohlížeči.").wait_for()

        self.page.goto("https://www.okoun.cz/fav/topics")
        title = self.page.locator("a.name")
        title.click()
        self.page.wait_for_function("document.activeElement.id === 'article-100'")
        self.assertEqual(self.page.url, board + "#kiwoun-newest")
        self.page.go_back()
        self.page.get_by_role("link", name="32 nové").click()
        self.page.wait_for_function("document.activeElement.id === 'article-60'")
        self.assertEqual(self.page.url, board + cursor + "#kiwoun-unread-20060329-220336")
        self.assertEqual(requests, [board + cursor, board, board + cursor])
        self.page.reload()
        self.assertEqual(self.page.url, board + cursor + "#kiwoun-unread-20060329-220336")
        self.assertEqual(self.page.locator("#article-60").count(), 1)
        self.assertEqual(requests, [board + cursor, board, board + cursor, board + cursor])

        self.page.goto(TARGET)
        self.page.locator("#kiwoun-back").click()
        self.assertEqual(panel.locator("li a:first-child").get_attribute("href"), board + "#kiwoun-newest")
        self.assertEqual(panel.locator("li a:last-child").get_attribute("href"), board + cursor + "#kiwoun-unread-20060329-220336")

    def test_recent_clubs_share_native_unread_links_and_restore_the_drawer_on_back(self):
        origin = "https://www.okoun.cz"
        north = origin + "/boards/recent_north"
        south = origin + "/boards/recent_south"
        names = {north: "Severní klub", south: "Jižní klub"}
        def serve_board(route):
            url = route.request.url.split("?")[0]
            fixture = FIXTURE.replace(TARGET.removeprefix(origin), url.removeprefix(origin)).replace(
                "Test board</a>", f"{names[url]}</a>")
            route.fulfill(status=200, content_type="text/html; charset=utf-8", body=fixture)

        for path in names:
            self.page.route(path + "*", serve_board)
        requests = []
        favorites = ('<form action="/markFavouriteBoards.do"><div class="item">'
                     '<a class="name" href="/boards/recent_south">Jižní klub</a>'
                     '<b><a href="/boards/recent_south?unread">2 nové</a></b></div></form>')

        def serve(route):
            requests.append(route.request.url)
            route.fulfill(status=200, content_type="text/html; charset=utf-8", body=favorites)

        self.page.route("**/favourites.jsp", serve)
        self.page.route("**/fav/topics?unread", serve)
        for url in (north, south, north):
            self.page.goto(url)
            self.page.locator("#kiwoun-toolbar").wait_for()

        self.assertEqual(requests, [])
        self.page.locator("#kiwoun-back").click()
        panel = self.page.locator("#kiwoun-favorites-panel")
        panel.get_by_role("button", name="Nedávné").click()
        north_link = panel.get_by_role("link", name="Severní klub", exact=True)
        north_link.wait_for()
        south_link = panel.get_by_role("link", name="Nepřečtené v klubu Jižní klub: 2 nové")
        south_link.wait_for()
        self.assertEqual(panel.locator("li a:first-child").all_text_contents()[:2], ["Severní klub", "Jižní klub"])
        self.assertEqual(north_link.count(), 1)
        self.assertTrue(panel.get_by_role("combobox").is_hidden())
        self.assertCountEqual(requests, [origin + "/favourites.jsp", origin + "/fav/topics?unread"])
        self.page.screenshot(path="/tmp/kiwoun-recent-clubs-390.png")

        panel.get_by_role("searchbox").fill("jizni")
        south_link.click()
        self.page.wait_for_url(south + "?unread")
        self.page.go_back()
        south_link.wait_for()
        self.assertEqual(panel.get_by_role("button", name="Nedávné").get_attribute("aria-pressed"), "true")
        self.assertEqual(panel.get_by_role("searchbox").input_value(), "jizni")
        self.assertTrue(south_link.evaluate("node => node === document.activeElement"))
        self.assertTrue(north_link.is_hidden())

    def test_vzkaznik_opens_as_native_document_and_keeps_reply_search_and_send(self):
        origin = "https://www.okoun.cz"
        favorites = origin + "/fav/topics"
        messages = origin + "/messages"
        home = origin + "/"
        home_fixture = FIXTURE.replace('class="board"', '', 1)
        favorites_fixture = (ROOT / "tests/fixtures/favorites.html").read_text().replace(
            '<div class="menu">', '<div class="menu"><span class="new"><a href="/messages">Vzkazník</a></span>')
        message_fixture = (ROOT / "tests/fixtures/messages.html").read_text()
        seen = []

        def serve(route):
            request = route.request
            seen.append((request.method, request.url, request.post_data))
            if request.url == home:
                html = home_fixture
            elif request.url == favorites:
                html = favorites_fixture
            elif request.method == "POST":
                html = message_fixture.replace('<div class="main">', '<p id="sysmsgBox">Vzkaz odeslán</p><div class="main">')
            else:
                html = message_fixture
            route.fulfill(content_type="text/html; charset=utf-8", body=html)

        self.page.route(lambda url: url in (home, favorites)
                        or url.startswith((messages, origin + "/msgbox.do", origin + "/postMessage.do", origin + "/markMessages.do")), serve)
        cdp = self.context.new_cdp_session(self.page)
        cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True})
        self.page.goto(favorites)
        clubs = self.page.locator('[data-pane="favorites"][data-active]')
        envelope = clubs.get_by_role("link", name="Vzkazník · nové vzkazy")
        self.assertTrue(envelope.is_visible())
        self.assertEqual(envelope.get_attribute("data-unread"), "")
        self.assertEqual([url for _, url, _ in seen if url == messages], [])
        envelope.click()
        self.page.wait_for_url(messages)
        toolbar = self.page.get_by_role("navigation", name="Vzkazník", exact=True)
        toolbar.get_by_role("heading", name="Vzkazník").wait_for()
        self.page.go_back()
        self.page.wait_for_url(favorites)
        clubs.get_by_role("link", name="Vzkazník", exact=False).click()
        self.page.wait_for_url(messages)
        toolbar.get_by_role("heading", name="Vzkazník").wait_for()
        self.assertEqual(self.page.locator("#kiwoun-track").count(), 0)
        self.assertEqual(self.page.locator(".item .kiwoun-message-menu").count(), 2)
        self.assertTrue(self.page.locator("#message-11 .kiwoun-message-timestamp").is_visible())
        self.assertTrue(self.page.locator("#message-10 .date").is_visible())
        older = self.page.get_by_role("link", name="Starší", exact=True)
        self.assertEqual(older.count(), 1)
        self.assertEqual(older.get_attribute("href"), "/messages?page=2&searchedUsers=Fixture")
        check = self.page.get_by_role("checkbox", name="Vybrat vzkaz", include_hidden=True)
        self.assertTrue(check.is_hidden())
        self.assertTrue(self.page.locator('form[name=markMessagesForm] button[type=submit]').is_hidden())
        self.assertEqual(check.evaluate("input => input.form.name"), "markMessagesForm")
        self.assertEqual(self.page.evaluate("document.documentElement.scrollWidth"), 390)
        self.page.screenshot(path="/tmp/kiwoun-vzkaznik-390.png")
        toolbar.locator("#kiwoun-overflow > summary").click()
        toolbar.get_by_role("button", name="Vybírat vzkazy").click()
        check.check()
        self.assertTrue(self.page.get_by_role("button", name="Smazat").is_visible())
        toolbar.locator("#kiwoun-overflow > summary").click()
        toolbar.get_by_role("button", name="Ukončit výběr vzkazů").click()
        self.assertTrue(check.is_hidden())
        self.assertTrue(check.evaluate("input => input.checked"))
        compose = toolbar.get_by_role("button", name="Napsat vzkaz")
        self.assertTrue(self.page.locator("#toggle-write").is_hidden())
        compose.click()
        recipient = self.page.locator('input[name=rcpt]')
        self.assertTrue(recipient.evaluate("input => input === document.activeElement"))
        recipient.fill("unsent synthetic draft")
        compose.click()
        self.assertTrue(recipient.is_hidden())
        compose.click()
        self.assertEqual(recipient.input_value(), "unsent synthetic draft")
        self.page.locator("#message-11 .kiwoun-message-menu > summary").click()
        self.assertEqual(self.page.locator("#message-11 .actions").evaluate("actions => actions.parentElement.id"), "message-11")
        self.page.get_by_role("link", name="Odpovědět").click()
        self.assertEqual(recipient.input_value(), "Fixture sender")
        self.assertEqual(self.page.locator('input[name=title]').input_value(), "Re: Synthetic question")
        body = self.page.locator('textarea[name=body]')
        body.fill("KIWOUN-QA fixture reply")
        self.assertEqual(body.evaluate("textarea => textarea.form.name"), "privateMessageForm")
        self.assertEqual([method for method, _, _ in seen if method == "POST"], [])
        self.page.get_by_role("button", name="Odeslat").click()
        self.page.wait_for_url(origin + "/postMessage.do")
        self.page.get_by_text("Vzkaz odeslán", exact=True).wait_for()
        self.assertEqual(self.page.get_by_role("navigation", name="Vzkazník").count(), 1)
        toolbar.locator("#kiwoun-overflow > summary").click()
        toolbar.get_by_role("button", name="Hledat ve vzkazech").click()
        self.page.get_by_role("textbox", name="Hledat vzkazy").fill("KIWOUN-QA")
        self.page.get_by_role("textbox", name="Uživatel").fill("Fixture")
        self.page.get_by_role("button", name="Hledat", exact=True).click()
        self.page.wait_for_url(origin + "/msgbox.do?searchedStrings=KIWOUN-QA&searchedUsers=Fixture")
        self.page.get_by_role("link", name="‹ Kluby").click()
        self.page.wait_for_url(favorites)
        self.assertEqual([(url, data) for method, url, data in seen if method == "POST"], [
            (origin + "/postMessage.do", "rcpt=Fixture+sender&title=Re%3A+Synthetic+question&body=KIWOUN-QA+fixture+reply"),
        ])
        self.assertEqual(self.errors, [])
        cdp.detach()

    def test_vzkaznik_legacy_gutters_are_removed_across_viewports_and_palettes(self):
        messages = "https://www.okoun.cz/messages"
        fixture = (ROOT / "tests/fixtures/messages.html").read_text()
        self.page.route(messages, lambda route: route.fulfill(
            content_type="text/html; charset=utf-8", body=fixture))
        self.page.goto(messages)
        self.page.locator("#message-11 .kiwoun-message-header").wait_for()
        self.open_settings()
        expected = {"light": "rgb(253, 252, 249)", "dark": "rgb(42, 46, 48)", "classic": "rgb(255, 255, 255)"}
        for theme, background in expected.items():
            self.page.locator("#kiwoun-theme").select_option(theme)
            self.assertEqual(self.page.locator("#message-11").evaluate("row => getComputedStyle(row).backgroundColor"),
                             background)
            self.assertNotEqual(self.page.locator("#message-10").evaluate("row => getComputedStyle(row).backgroundColor"),
                                background)
        self.page.locator("#kiwoun-menu-close").click()
        timestamp = self.page.locator("#message-11 .kiwoun-message-timestamp")
        timestamp.click()
        self.assertEqual(timestamp.inner_text(), "6.12.2026 10:00")
        for width in (320, 374, 390, 1280):
            with self.subTest(width=width):
                self.page.set_viewport_size({"width": width, "height": 844})
                self.assertEqual(self.page.evaluate("document.documentElement.scrollWidth"), width)
                for message in self.page.locator(".item[id^=message-]").all():
                    header = message.locator(".kiwoun-message-header").bounding_box()
                    self.assertLessEqual(header["height"], 34)
                    for selector in (".title", ".content"):
                        box = message.locator(":scope > " + selector).bounding_box()
                        self.assertAlmostEqual(box["width"], header["width"], delta=1)
                        self.assertAlmostEqual(box["x"], header["x"], delta=1)
                avatar = self.page.locator("#message-11 img").bounding_box()
                self.assertAlmostEqual(avatar["width"], 28, delta=1)
        self.assertEqual(self.page.locator("#message-10 .user").get_attribute("title"),
                         "Pro: VerylongsyntheticcorrespondentWithoutBreaks")
        self.assertEqual(self.page.locator("#message-10 .date").inner_text(), "Unknown native date retained")
        self.page.set_viewport_size({"width": 320, "height": 844})
        self.page.locator("#message-10 .kiwoun-message-menu > summary").click()
        details = self.page.locator("#message-10 .kiwoun-message-details")
        self.assertTrue(details.is_visible())
        self.assertIn("Pro: VerylongsyntheticcorrespondentWithoutBreaks\nUnknown native date retained",
                      details.inner_text())
        self.page.keyboard.press("Escape")
        self.assertTrue(details.is_hidden())

    def test_vzkaznik_conversation_uses_native_correspondent_get_and_own_avatar(self):
        origin = "https://www.okoun.cz"
        messages = origin + "/messages?searchedStrings=Synthetic"
        fixture = (ROOT / "tests/fixtures/messages.html").read_text().replace(
            '<b>Fixture reader</b>', '<img src="/images/self-fixture.png" alt=""><b>Fixture reader</b>')
        requests = []
        def serve(route):
            requests.append((route.request.method, route.request.url))
            route.fulfill(content_type="text/html; charset=utf-8", body=fixture)
        self.page.route(lambda url: url == messages or url.startswith(origin + "/msgbox.do"), serve)
        self.page.route(origin + "/images/self-fixture.png", lambda route: route.fulfill(status=204))
        self.page.goto(messages)
        incoming = self.page.locator("#message-11 .kiwoun-message-header")
        outgoing = self.page.locator("#message-10 .kiwoun-message-header")
        incoming.wait_for()
        self.assertTrue(incoming.locator(":scope > .kiwoun-message-avatar:last-child").is_visible())
        self.assertEqual(outgoing.locator(":scope > .kiwoun-message-self:first-child img").get_attribute("src"),
                         "/images/self-fixture.png")
        selected = origin + "/msgbox.do?searchedStrings=Synthetic&searchedUsers=Fixture+sender"
        incoming.get_by_role("link", name="Od: Fixture sender").click()
        self.page.wait_for_url(selected)
        self.page.get_by_text("Komunikace: Fixture sender", exact=True).first.wait_for()
        self.page.get_by_role("link", name="Zrušit filtr").click()
        self.page.wait_for_url(origin + "/msgbox.do?searchedStrings=Synthetic")
        self.assertEqual(requests, [("GET", messages), ("GET", selected),
                                    ("GET", origin + "/msgbox.do?searchedStrings=Synthetic")])

    def test_vzkaznik_clear_filter_keeps_native_search_and_pager_compact(self):
        origin = "https://www.okoun.cz"
        path = origin + "/msgbox.do"
        filtered = path + "?searchedUsers=Fixture+sender"
        fixture = (ROOT / "tests/fixtures/messages.html").read_text()
        legacy = fixture.replace('<form action="/msgbox.do" method="get">', '<div class="search"><form action="msgbox.do" method="get">')
        legacy = legacy.replace('</form>\n    <div class="col"', '</form><br class="clr-b"></div>\n    <div class="col"', 1)
        legacy = legacy.replace('</style>', '.pager-top,.pager { width: 18px; } .pager a { word-break: break-all; width: 10px; } </style>')
        self.page.route(lambda url: url.startswith(path), lambda route: route.fulfill(
            content_type="text/html; charset=utf-8", body=fixture if route.request.url == filtered else legacy))
        self.page.goto(filtered)
        self.page.get_by_role("link", name="Zrušit filtr").click()
        self.page.wait_for_url(path)
        pager = self.page.get_by_role("link", name="Starší", exact=True)
        field = self.page.locator('input[name="searchedUsers"]')
        pager.wait_for()
        self.assertTrue(field.is_hidden())
        for width in (320, 374, 390, 1280):
            self.page.set_viewport_size({"width": width, "height": 844})
            box = pager.bounding_box()
            self.assertGreater(box["width"], 40)
            self.assertLess(box["height"], 72)
            self.assertEqual(self.page.evaluate("document.documentElement.scrollWidth"), width)
        self.page.locator("#kiwoun-overflow > summary").click()
        self.page.get_by_role("button", name="Hledat ve vzkazech").click()
        self.assertTrue(field.is_visible())
        self.assertEqual(field.evaluate("input => new URL(input.form.action).pathname"), "/msgbox.do")
        self.assertEqual(field.evaluate("input => input.form.method"), "get")

    def test_vzkaznik_keeps_native_login_and_server_returned_draft_on_expiry(self):
        url = "https://www.okoun.cz/postMessage.do"
        fixture = (ROOT / "tests/fixtures/messages.html").read_text().replace(
            '<div class="user"><b>Fixture reader</b></div>', '<div class="user">' + NATIVE_LOGIN_FORM + '</div>')
        fixture = fixture.replace('<textarea name="body"></textarea>', '<textarea name="body">Unsent fixture draft</textarea>')
        fixture = fixture.replace('<div class="main">', '<p id="sysmsgBox">Přihlaste se</p><div class="main">')
        self.page.route(url, lambda route: route.fulfill(content_type="text/html; charset=utf-8", body=fixture))
        self.page.goto(url)
        login = self.page.locator('form.login')
        self.assertTrue(login.is_visible())
        self.assertEqual(login.get_attribute("action"), "/login.do")
        sign_in = self.page.get_by_role("link", name="Přihlásit se v nové kartě")
        self.assertEqual(sign_in.get_attribute("target"), "_blank")
        self.assertEqual(sign_in.get_attribute("href"), "https://www.okoun.cz/myBoards.jsp#kiwoun-login")
        self.assertEqual(self.page.locator(".kiwoun-messages").count(), 0)
        self.assertEqual(self.page.locator("#kiwoun-compose").count(), 0)
        self.assertEqual(self.page.locator('textarea[name=body]').input_value(), "Unsent fixture draft")
        self.assertEqual(self.page.locator("#sysmsgBox").inner_text(), "Přihlaste se")
        self.assertEqual(self.page.url, url)

    def test_managed_board_gates_each_native_post_response(self):
        origin = "https://okoun.cz"
        favorites = origin + "/fav/topics"
        club = origin + "/boards/synthetic"
        action = origin + "/postArticle.do"
        gate = origin + "/hold-post.js"
        fixture = FIXTURE.replace("event.preventDefault(); window.fixtureSubmits++;", "window.fixtureSubmits++;")
        result = fixture.replace("</head>", '<script src="/hold-post.js"></script></head>')
        held, requests = [], []
        clubs = (ROOT / "tests/fixtures/favorites.html").read_text().replace("Fixture reader", "Post fixture reader")
        self.page.route(favorites, lambda route: route.fulfill(content_type="text/html", body=clubs))
        self.page.route(club, lambda route: route.fulfill(content_type="text/html", body=fixture))
        self.page.route(gate, lambda route: held.append(route))

        def respond(route):
            requests.append(route.request.method)
            status = "Accepted fixture" if len(requests) == 1 else "Rejected fixture"
            html = result.replace('<div class="main">', f'<p id="native-status">{status}</p><div class="main">', 1)
            route.fulfill(content_type="text/html", body=html)

        self.page.route(action, respond)
        cdp = self.context.new_cdp_session(self.page)
        cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True})
        self.page.goto(favorites)
        self.page.locator('a[data-club="/boards/synthetic"]').click()
        iframe = self.page.locator('iframe[name="kiwoun-track-club"]')
        child = self.page.frame_locator('iframe[name="kiwoun-track-club"]')
        for n, status in enumerate(("Accepted fixture", "Rejected fixture"), 1):
            self.page.locator('[data-pane=club][data-active] iframe:not([data-kiwoun-preparing])').wait_for()
            previous = iframe.evaluate("f => f.contentDocument.documentElement.dataset.kiwounTrackDocument")
            child.locator("#kiwoun-compose").click()
            child.locator("#post-body").fill("Synthetic draft")
            child.locator('#article-form-main button.submit:not([name="previewFlag"])').evaluate("button => button.click()")
            self.page.wait_for_function("""() => {
              const frame = document.querySelector('iframe[name=kiwoun-track-club]');
              return frame.hasAttribute('data-kiwoun-replacing') && getComputedStyle(frame).visibility === 'hidden';
            }""", timeout=4000)
            self.page.evaluate("""value => {
              const f = document.querySelector('iframe[name=kiwoun-track-club]');
              window.dispatchEvent(new MessageEvent('message', {
                origin: location.origin, source: f.contentWindow, data: {signal: 'kiwoun-track', type: 'paneReady', value},
              }));
            }""", previous)
            self.assertTrue(iframe.is_hidden())
            self.assertEqual(len(held), n)
            held[n - 1].fulfill(content_type="application/javascript", body="")
            child.locator("#native-status").wait_for()
            self.assertEqual(child.locator("#native-status").inner_text(), status)
            self.assertEqual(iframe.evaluate("f => f.contentDocument.location.pathname"), "/postArticle.do")
            self.assertEqual(self.page.url, favorites)
            self.assertEqual(requests, ["POST"] * n)
        cdp.detach()

    def test_moderation_preserves_native_selected_fields_and_blocks_empty_submit(self):
        action = "https://www.okoun.cz/markArticles.do"
        fixture = FIXTURE.replace('name="articleId" value="100"', 'name="deletedArticleId(100)" value="on"')
        fixture = fixture.replace('<a class="date link" href="?p=101">Yesterday</a>', '<a class="date link" href="?p=101">Yesterday</a>'
            '<span class="delete"><input type="checkbox" name="deletedArticleId(101)" value="on" aria-label="Vybrat příspěvek"></span>')
        fixture = fixture.replace("event.preventDefault(); window.fixtureSubmits++;", "window.fixtureSubmits++;")
        posted = []
        self.page.route(TARGET, lambda route: route.fulfill(content_type="text/html", body=fixture))
        def receive(route):
            posted.append(route.request.post_data)
            html = fixture.replace('<div class="main">', '<p id="mark-status">Fixture selection received</p><div class="main">', 1)
            route.fulfill(content_type="text/html", body=html)
        self.page.route(action, receive)
        self.page.set_viewport_size({"width": 320, "height": 750})
        self.page.goto(TARGET)
        def select():
            self.open_disclosures_for("#kiwoun-moderation-toggle")
            self.page.locator("#kiwoun-moderation-toggle").click()
        select()
        menu = self.page.locator("#article-100 .kiwoun-post-menu")
        self.assertTrue(menu.is_hidden())
        boxes = self.page.locator('form[name=markArticlesForm] input[type=checkbox]')
        submit = self.page.get_by_role("button", name="Smazat vybrané").first
        submit.click()
        self.assertEqual(posted, [])
        boxes.first.check()
        boxes.last.check()
        select()
        self.assertTrue(menu.is_visible())
        select()
        self.assertTrue(boxes.first.is_checked())
        self.assertTrue(boxes.last.is_checked())
        submit.click()
        self.page.locator("#mark-status").wait_for()
        self.assertEqual(self.page.url, action)
        self.assertEqual(posted, ["deletedArticleId%28100%29=on&deletedArticleId%28101%29=on"])

    def test_directory_scans_only_on_request_and_resumes_with_account_scoped_results(self):
        origin = "https://okoun.cz"
        favorites = origin + "/fav/topics"
        home = origin + "/"
        account = "Directory fixture reader"
        directory = ("<h3>Témata</h3><div><a href='/topics/1'>První téma</a>"
                     "<a href='/topics/2'>Druhé téma</a><a href='/topics/4'>Prázdné téma</a>"
                     "<a href='/topics/3'>Další téma</a></div>")
        fav_fixture = (ROOT / "tests/fixtures/favorites.html").read_text()
        home_fixture = FIXTURE.replace('class="board"', '', 1).replace('<div class="main">', '<div class="main">' + directory)
        held = []
        visits = []
        pages = {
            1: [("shared", "Český klub"), ("retired", "Původní klub")],
            2: [("shared", "Český klub"), ("other", "Příliš Žluťoučký kůň")],
            3: [("partial", "Klub na neúplné stránce")],
            4: [],
        }
        pause_second = True
        home_account = account

        def serve(route):
            url = route.request.url
            if url == home:
                html = home_fixture.replace("Fixture reader", home_account)
            elif url == favorites:
                html = fav_fixture.replace("Fixture reader", account)
            else:
                category = int(url.rsplit("/", 1)[-1])
                visits.append(category)
                if category == 2 and pause_second:
                    held.append(route)
                    return
                links = "".join(f'<a class="name" href="/boards/{path}">{title}</a>' for path, title in pages[category])
                pager = '<div class="pager"><a rel="next" href="?page=2">Další</a></div>' if category == 3 else ''
                html = (f'<div class="head"><div class="user"><b>{account}</b></div></div>'
                        f'<div class="main"><h2>Téma</h2><div class="list">'
                        f'<form action="/markFavouriteBoards.do" method="post">{links}</form></div>{pager}</div>')
            route.fulfill(content_type="text/html; charset=utf-8", body=html)

        self.page.route(lambda url: url in (home, favorites) or url.startswith(origin + "/topics/"), serve)
        cdp = self.context.new_cdp_session(self.page)
        cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True})
        self.page.goto(favorites)

        def all_clubs():
            self.page.get_by_role("button", name="Témata", exact=True).click()
            self.page.get_by_role("button", name="Všechny kluby").click()
        all_clubs()
        query = self.page.get_by_role("searchbox", name="Filtrovat kluby")
        query.fill("cESky klub")
        self.assertEqual(visits, [])
        self.assertEqual(self.page.get_by_role("link", name="Hledat na Okounu").get_attribute("href"),
                         "/searchBoards.do?keyword=cESky+klub")
        self.page.get_by_role("button", name="Vytvořit index klubů").click()
        shared = self.page.get_by_role("link", name="Český klub", exact=True)
        shared.wait_for()
        self.page.get_by_role("button", name="Pozastavit indexaci").click()
        self.page.get_by_text("Indexace pozastavena.", exact=False).wait_for()
        self.assertTrue(visits in ([1], [1, 2]))
        if held:
            held[0].abort()
        pause_second = False
        previous = len(visits)
        self.page.reload()
        all_clubs()
        shared.wait_for()
        query.fill("zlutoucky kun")
        self.assertEqual(len(visits), previous)
        self.page.get_by_role("button", name="Pokračovat v indexaci").click()
        self.page.get_by_role("link", name="Příliš Žluťoučký kůň").wait_for()
        self.page.get_by_text("témata s dalšími stránkami: 1", exact=False).wait_for()
        self.assertEqual(visits[previous:], [2, 4, 3])
        self.page.get_by_text("3 z 4 témat v indexu", exact=False).wait_for()
        query.fill("")
        self.assertEqual(shared.count(), 1)
        self.assertTrue(self.page.get_by_text("První téma, Druhé téma", exact=True).is_visible())
        self.assertEqual(self.page.get_by_role("link", name="Klub na neúplné stránce").count(), 0)
        pages[1] = [("shared", "Přejmenovaný český klub")]
        self.page.get_by_role("button", name="Kategorie").click()
        self.page.get_by_role("link", name="První téma", exact=True).click()
        renamed = self.page.get_by_role("link", name="Přejmenovaný český klub")
        renamed.wait_for()
        self.page.get_by_role("button", name="Všechny kluby").click()
        renamed.wait_for()
        self.assertEqual(self.page.get_by_role("link", name="Původní klub").count(), 0)
        self.page.get_by_role("button", name="Vymazat index").click()
        self.page.get_by_text("Index klubů zatím není vytvořen.", exact=True).wait_for()
        self.assertEqual(renamed.count(), 0)
        cdp.detach()

    def test_sliding_replaces_wrong_destination_before_animation_and_waits_for_readiness(self):
        origin = "https://www.okoun.cz"
        favorites = origin + "/fav/topics"
        old = origin + "/boards/old_fixture"
        new = origin + "/boards/new_fixture"
        favorite_fixture = (ROOT / "tests/fixtures/favorites.html").read_text()
        favorite_fixture = favorite_fixture.replace('<div class="listing">', '<div class="listing">'
            '<div class="item board"><a class="name" href="/boards/old_fixture">Old fixture</a></div>'
            '<div class="item board"><a class="name" href="/boards/new_fixture">New fixture</a></div>')
        requests = []

        def serve(route):
            url = route.request.url
            requests.append(url)
            html = favorite_fixture if url == favorites else FIXTURE
            if url == new:
                # A parser-blocking fixture resource holds preparation past the snap.
                html = html.replace("</head>", '<script src="/hold-preview.js"></script></head>')
            route.fulfill(content_type="text/html; charset=utf-8", body=html)

        self.page.route(lambda url: url in (favorites, old, new), serve)
        held = []
        self.page.route(origin + "/hold-preview.js", lambda route: held.append(route))
        cdp = self.context.new_cdp_session(self.page)
        cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True})
        self.page.goto(favorites)
        pane = self.page.locator('[data-pane="club"]')
        self.page.get_by_role("link", name="Old fixture").click()
        self.page.locator('[data-pane="club"][data-active]').wait_for()
        pane.locator("iframe:not([data-kiwoun-preparing])").wait_for(state="attached")
        self.page.go_back()
        self.page.locator('[data-pane="favorites"][data-active]').wait_for()
        self.page.get_by_role("link", name="New fixture").evaluate("""link => {
            link.click();
            const pane = document.querySelector('[data-pane=club]');
            const frame = pane.querySelector('iframe');
            window.kiwounDuringSnap = {
              path: new URL(frame.src).pathname,
              opacity: getComputedStyle(frame).opacity,
              background: getComputedStyle(pane).backgroundColor,
              inert: pane.inert
            };
        }""")
        self.assertEqual(self.page.evaluate("kiwounDuringSnap"), {
            "path": "/boards/new_fixture", "opacity": "0", "background": "rgb(234, 232, 227)", "inert": True,
        })
        pane.locator(".kiwoun-track-loading").wait_for()
        self.assertEqual(pane.locator("iframe").evaluate("frame => getComputedStyle(frame).opacity"), "0")
        self.page.screenshot(path="/tmp/kiwoun-sliding-themed-loading.png")
        self.assertEqual(len(held), 1)
        held[0].fulfill(content_type="application/javascript", body="")
        pane.locator("iframe:not([data-kiwoun-preparing])").wait_for(state="attached")
        self.assertEqual(pane.locator(".kiwoun-track-loading").count(), 0)
        self.assertEqual(requests.count(old), 1)
        self.assertEqual(requests.count(new), 1)
        self.assertEqual(self.errors, [])
        cdp.detach()

    def test_sliding_back_during_load_preserves_native_failure_fallback(self):
        # Keep the per-origin favourites cache separate from the full-track fixture.
        origin = "https://okoun.cz"
        favorites = origin + "/fav/topics"
        club = origin + "/boards/synthetic"
        favorite_fixture = (ROOT / "tests/fixtures/favorites.html").read_text()
        self.page.route(favorites, lambda route: route.fulfill(
            content_type="text/html; charset=utf-8", body=favorite_fixture))
        held = []
        self.page.route(club, lambda route: held.append(route))
        self.page.emulate_media(reduced_motion="reduce")
        self.open_settings()
        self.page.locator("#kiwoun-theme").select_option("dark")
        cdp = self.context.new_cdp_session(self.page)
        cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True})
        self.page.goto(favorites)
        track = self.page.locator("#kiwoun-track")
        favorite = track.locator('[data-pane="favorites"] a[data-club="/boards/synthetic"]')
        favorite.click()
        pane = track.locator('[data-pane="club"][data-active]')
        frame = pane.locator("iframe")
        frame.wait_for()
        self.assertEqual(frame.evaluate("f => [getComputedStyle(f).opacity, getComputedStyle(f).transitionDuration]"), ["0", "0s"])
        self.assertEqual(pane.evaluate("p => getComputedStyle(p).backgroundColor"), "rgb(27, 29, 30)")
        self.page.go_back(wait_until="commit")
        track.locator('[data-pane="favorites"][data-active]').wait_for()
        self.assertEqual(len(held), 1)
        held[0].abort()
        self.assertEqual(track.get_attribute("data-active"), "favorites")
        favorite.click()
        fallback = pane.get_by_role("link", name="Otevřít na Okounu")
        fallback.wait_for()
        self.assertEqual(fallback.get_attribute("href"), club)
        self.assertEqual(len(held), 1)
        self.assertTrue(frame.is_hidden())
        cdp.detach()

    def test_sliding_navigation_keeps_five_slots_and_loads_native_pages_after_snap(self):
        home = "https://www.okoun.cz/"
        favorites = home + "fav/topics"
        club = home + "boards/sliding_fixture?unread"
        thread = home + "boards/sliding_fixture?rootId=100"
        favorite_fixture = (ROOT / "tests/fixtures/favorites.html").read_text().replace(
            '/boards/synthetic', '/boards/sliding_fixture').replace(
            '</a></div></div><button', '</a><b><a href="/boards/sliding_fixture?unread">2 nové</a></b></div></div><button')
        favorite_fixture = favorite_fixture.replace('<div class="listing">', '<div class="listing"><div class="item board">'
            '<a class="name" href="/boards/zzz">Zebra</a></div>')
        club_fixture = FIXTURE.replace('class="item old" id="article-101"', 'class="item new" id="article-99"').replace(
            '<div class="actions"><a class="reply" href="?replyTo=100">',
            '<div class="actions"><a class="thread" href="?rootId=100">Vlákno</a><a class="reply" href="?replyTo=100">')
        club_fixture = club_fixture.replace('<a class="reply" href="?replyTo=101">',
            '<a class="thread" href="?rootId=100">Vlákno</a><a class="reply" href="?replyTo=101">')
        club_fixture = club_fixture.replace('<a class="reply" href="?replyTo=101">',
            '<a class="prev" href="#article-100">Parent</a><a class="reply" href="?replyTo=101">')
        directory = ('<section><h3>Aktuální diskuse</h3><ul><li><a href="/boards/active">Active club</a></li></ul></section>'
                     '<section><h3>Nové kluby</h3><ul><li><a href="/boards/new">New club</a></li></ul></section>'
                     '<section><h3>Témata</h3><div><a href="/topics/test">Test topic</a></div></section>')
        extra = ''.join(f'<li><a href="/boards/test{i}">Test club {i}</a></li>' for i in range(80))
        directory = directory.replace('</li></ul>', '</li>' + extra + '</ul>')
        home_fixture = FIXTURE.replace('class="board"', '', 1).replace('<div class="main">', '<div class="main">' + directory, 1)
        requests = []
        responses = {home: home_fixture, favorites: favorite_fixture, club: club_fixture, thread: club_fixture}

        def serve(route):
            url = route.request.url
            requests.append(url)
            html = responses[url]
            if url == favorites and requests.count(favorites) > 2:
                html = html.replace("2 nové", "1 nový")
            route.fulfill(status=200, content_type="text/html; charset=utf-8", body=html)

        self.page.route(lambda url: url in responses, serve)
        self.page.add_init_script("window.trackDocumentMarker = Math.random()")
        cdp = self.context.new_cdp_session(self.page)
        cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 2})
        self.page.goto(home)
        track = self.page.locator("#kiwoun-track")
        track.wait_for()
        marker = self.page.evaluate("trackDocumentMarker")
        panes = track.locator(":scope > section")
        self.assertEqual(panes.evaluate_all("panes => panes.map(pane => pane.dataset.pane)"),
                         ["settings", "home", "favorites", "club", "thread"])
        self.assertEqual(track.get_attribute("data-active"), "home")
        settings = panes.nth(0)
        self.assertEqual(settings.locator("#kiwoun-font-size").count(), 0)
        home_header = panes.nth(1).locator(".kiwoun-home-header")
        self.assertTrue(home_header.get_by_role("button", name="Kluby ›").is_visible())
        self.assertTrue(home_header.locator("#kiwoun-overflow input[name=keyword]").is_hidden())
        self.assertTrue(panes.nth(1).get_by_text("Aktuální diskuse", exact=True).is_hidden())

        def wait_active(name):
            self.page.wait_for_function("name => document.getElementById('kiwoun-track').dataset.active === name", arg=name, timeout=6000)

        self.assertEqual(panes.locator(":scope > header").count(), 0)
        home_header.get_by_role("button", name="‹ Nastavení").click()
        wait_active("settings")
        self.assertTrue(settings.locator("#kiwoun-font-size").is_visible())
        lightbox = settings.locator("#kiwoun-lightbox")
        self.assertFalse(lightbox.is_checked())
        lightbox.check()
        settings.focus()
        self.page.keyboard.press("ArrowRight")
        wait_active("home")

        def touch(kind, x=None, y=240):
            cdp.send("Input.dispatchTouchEvent", {
                "type": kind, "touchPoints": [] if x is None else [{"x": x, "y": y}],
            })

        touch("touchStart", 290)
        touch("touchMove", 240)
        touch("touchMove", 140)
        self.page.wait_for_function("""() => {
          const pane=document.querySelector('[data-pane=favorites]');
          const x=pane.getBoundingClientRect().left;
          return x > 110 && x < 300;
        }""")
        self.assertEqual(requests, [home])
        self.assertEqual(panes.nth(2).locator(".kiwoun-pane-list").count(), 0)
        touch("touchEnd")
        wait_active("favorites")
        count = panes.nth(2).get_by_role("link", name="Nepřečtené", exact=False)
        count.wait_for()
        self.assertEqual(requests, [home, favorites])
        self.page.screenshot(path="/tmp/kiwoun-track-favorites-390.png")
        for label, title in [("Aktuální", "Active club"), ("Nové", "New club"), ("Témata", "Test topic")]:
            tab = panes.nth(2).get_by_role("button", name=label, exact=True)
            tab.click()
            self.assertEqual(tab.get_attribute("aria-pressed"), "true")
            colors = tab.evaluate("b => [getComputedStyle(b).backgroundColor, getComputedStyle(b).color]")
            self.assertEqual(colors, ["rgb(18, 94, 112)", "rgb(250, 248, 244)"])
            self.assertTrue(panes.nth(2).get_by_role("link", name=title, exact=True).is_visible())
        pane = panes.nth(2)
        scroller = pane.locator(".kiwoun-track-content")
        search = pane.get_by_role("searchbox")
        for label, query, top in [("Aktuální", "Test", 650), ("Nové", "club", 287)]:
            pane.get_by_role("button", name=label, exact=True).click()
            search.fill(query)
            scroller.evaluate("(node, top) => node.scrollTop = top", top)
        for label, query, top in [("Aktuální", "Test", 650), ("Nové", "club", 287)]:
            pane.get_by_role("button", name=label, exact=True).click()
            self.assertEqual(search.input_value(), query)
            self.assertEqual(scroller.evaluate("node => node.scrollTop"), top)
        self.assertEqual(requests, [home, favorites])
        panes.nth(2).get_by_role("button", name="Oblíbené", exact=True).click()
        order = panes.nth(2).get_by_role("combobox")
        titles = panes.nth(2).locator(".kiwoun-pane-list li a:first-child")
        for value, first in [("alphabetical", "/boards/sliding_fixture"), ("native", "/boards/zzz"),
                             ("unread-native", "/boards/sliding_fixture"), ("unread-alphabetical", "/boards/sliding_fixture"),
                             ("unread-count", "/boards/sliding_fixture")]:
            order.select_option(value)
            self.assertEqual(titles.first.get_attribute("data-club"), first)
        panes.nth(2).get_by_role("button", name="Nedávné").click()
        self.assertTrue(order.is_hidden())
        panes.nth(2).get_by_role("button", name="Oblíbené", exact=True).click()
        self.assertEqual(order.input_value(), "unread-count")

        count.click()
        wait_active("club")
        club_frame = panes.nth(3).frame_locator("iframe")
        club_frame.locator("#article-99").wait_for()
        self.page.wait_for_function("""() => document.querySelector('iframe[name="kiwoun-track-club"]')
          .contentDocument.activeElement?.id === 'article-99'""")
        self.assertEqual(requests, [home, favorites, club])
        body = club_frame.locator("#post-body")
        body.evaluate("element => element.value = 'Unsent draft'")
        cue = club_frame.locator("#article-100").get_by_role("link", name="Zobrazit vlákno")
        reply_cue = club_frame.locator("#article-99 .kiwoun-track-thread")

        def hold(control):
            control.scroll_into_view_if_needed()
            bounds = control.bounding_box()
            x = bounds["x"] + bounds["width"] / 2
            y = bounds["y"] + bounds["height"] / 2
            touch("touchStart", x, y)
            self.page.wait_for_timeout(510)
            touch("touchEnd")

        hold(reply_cue)
        self.assertEqual(club_frame.locator(".kiwoun-track-thread[data-kiwoun-inline]").count(), 2)
        self.assertEqual(reply_cue.get_attribute("aria-expanded"), "false")
        reply_cue.click()
        club_frame.locator("#article-99 .kiwoun-parent[open] .kiwoun-parent-card").first.wait_for()
        self.assertEqual(track.get_attribute("data-active"), "club")
        hold(reply_cue)
        self.assertEqual(club_frame.locator(".kiwoun-track-thread[data-kiwoun-inline]").count(), 0)
        self.assertEqual(track.get_attribute("data-active"), "club")
        cue.click()
        wait_active("thread")
        panes.nth(4).frame_locator("iframe").locator("#article-100").wait_for()
        thread_frame = panes.nth(4).frame_locator("iframe")
        header_cue = thread_frame.locator("#kiwoun-toolbar .kiwoun-thread-header-cue .kiwoun-parent-icon")
        self.assertEqual(header_cue.first.inner_text(), cue.locator(".kiwoun-parent-icon").first.inner_text())
        self.assertTrue(thread_frame.locator("#kiwoun-toolbar .kiwoun-favorites").is_hidden())
        self.assertTrue(club_frame.locator("#kiwoun-toolbar .kiwoun-favorites").is_hidden())
        # Change the selected theme while both embedded reading panes are mounted.
        self.page.go_back()
        wait_active("club")
        with self.page.expect_response(favorites):
            track.locator("section[data-active]").focus()
            self.page.keyboard.press("ArrowLeft")
            wait_active("favorites")
        for pane_name in ("home", "settings"):
            track.locator("section[data-active]").focus()
            self.page.keyboard.press("ArrowLeft")
            wait_active(pane_name)
        settings.locator("#kiwoun-theme").select_option("dark")
        for frame_name in ("club", "thread"):
            theme = self.page.locator(f"iframe[name=kiwoun-track-{frame_name}]").evaluate(
                "frame => frame.contentDocument.documentElement.dataset.kiwounTheme")
            self.assertEqual(theme, "dark")
        for pane_name in ("home", "favorites", "club"):
            track.locator("section[data-active]").focus()
            self.page.keyboard.press("ArrowRight")
            wait_active(pane_name)
        cue.click()
        wait_active("thread")
        self.assertEqual(requests, [home, favorites, club, thread, favorites])
        self.page.go_back()
        wait_active("club")
        for post_id in ("article-99", "article-100"):
            club_frame.locator("#" + post_id).get_by_role("link", name="Zobrazit vlákno").click()
            wait_active("thread")
            thread_frame.get_by_role("button", name="Zpět na původní příspěvek").click()
            wait_active("club")
            self.page.wait_for_function("""id => document.querySelector('iframe[name="kiwoun-track-club"]')
                .contentDocument.activeElement?.id === id""", arg=post_id)
        self.assertEqual(requests, [home, favorites, club, thread, favorites])
        self.assertEqual(body.input_value(), "Unsent draft")
        # Drag on an inline picture inside the already-loaded, moving club frame.
        surface = club_frame.locator("#article-99")
        surface.evaluate("""el => {
            const p = document.createElement('img');
            p.id = 'drag-surface';
            p.style = 'position:fixed;inset:80px 0 auto;height:60px;z-index:99999';
            p.style.width = '100%';
            p.src = '/fixture-photo.jpg';
            el.querySelector('.content').append(p);
        }""")
        photo = club_frame.locator("#drag-surface")
        photo.click()
        club_frame.locator("#kiwoun-image-viewer[open]").wait_for()
        club_frame.locator("#kiwoun-image-viewer").evaluate("dialog => dialog.close()")
        bounds = photo.bounding_box()
        y = bounds["y"] + 20
        touch("touchStart", 80, y)
        for x in range(110, 191, 10):
            touch("touchMove", x, y)
            self.page.wait_for_function("""expected => Math.abs(
                document.querySelector('[data-pane=club]').getBoundingClientRect().left - expected) < 2""",
                arg=x - 80, timeout=1500)
        with self.page.expect_response(favorites):
            touch("touchEnd")
            wait_active("favorites")
        panes.nth(2).get_by_text("1 nový", exact=True).wait_for()
        self.assertEqual(club_frame.locator("#kiwoun-image-viewer[open]").count(), 0)
        self.assertEqual(self.page.url, home)
        self.assertEqual(self.page.evaluate("trackDocumentMarker"), marker)
        self.assertEqual(panes.count(), 5)
        self.assertEqual(body.input_value(), "Unsent draft")
        def pull(distance):
            touch("touchStart", 180, 280)
            touch("touchMove", 180, 305)
            touch("touchMove", 180, 280 + distance)
            indicator = self.page.locator(".kiwoun-pull-hint")
            self.assertEqual(indicator.inner_text(), "↻")
            self.assertEqual(indicator.get_attribute("data-ready") is not None, distance >= 80)
            touch("touchEnd")

        self.assertEqual(panes.nth(2).locator(".kiwoun-pane-reload").count(), 0)
        pull(42)
        self.assertEqual(requests.count(favorites), 3)
        with self.page.expect_response(favorites):
            pull(110)
        self.assertEqual(requests.count(favorites), 4)
        self.assertEqual(track.get_attribute("data-active"), "favorites")
        panes.nth(2).focus()
        self.page.keyboard.press("ArrowLeft")
        wait_active("home")
        home_header.get_by_role("button", name="‹ Nastavení").click()
        wait_active("settings")
        settings.locator("#kiwoun-hide-home").check()
        settings.focus()
        self.page.keyboard.press("ArrowRight")
        wait_active("favorites")
        self.assertTrue(panes.nth(1).is_hidden())
        self.page.reload()
        wait_active("favorites")
        self.assertTrue(panes.nth(1).is_hidden())
        cdp.detach()

    def test_sliding_expiry_login_link_fetches_fresh_native_page(self):
        origin = "https://okoun.cz"
        favorites = origin + "/fav/topics"
        fallback = origin + "/myBoards.jsp"
        fixture = (ROOT / "tests/fixtures/favorites.html").read_text()
        signed_out = fixture.replace('<b>Fixture reader</b>', NATIVE_LOGIN_FORM)
        signed_out = signed_out[:signed_out.index('<form action="/markFavouriteBoards.do"')] + '</div></div></div></body></html>'
        rejected = signed_out.replace('<div class="main">', '<p id="login-status">Přihlášení selhalo</p><div class="main">', 1)
        reads = []
        attempts = []

        def serve(route):
            url = route.request.url
            reads.append(url)
            html = fixture if reads == [favorites] else signed_out
            route.fulfill(content_type="text/html", body=html)

        def submit(route):
            attempts.append(route.request.method)
            html = rejected if len(attempts) == 1 else fixture.replace('Fixture reader', 'Second fixture reader')
            route.fulfill(content_type="text/html", body=html)

        self.page.route(favorites, serve)
        self.page.route(fallback, serve)
        self.page.route(origin + "/login.do", submit)
        cdp = self.context.new_cdp_session(self.page)
        cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True})
        self.page.goto(favorites + "#kiwoun-login")
        self.page.locator("#kiwoun-track[data-active=favorites]").wait_for()
        self.page.locator(".kiwoun-pane-list a").wait_for()

        def touch(event, y=None):
            cdp.send("Input.dispatchTouchEvent", {"type": event,
                "touchPoints": [] if y is None else [{"x": 180, "y": y}]})

        touch("touchStart", 205)
        touch("touchMove", 240)
        touch("touchMove", 335)
        touch("touchEnd")
        link = self.page.get_by_role("link", name="Přihlásit se na Okounu")
        link.wait_for()
        self.assertEqual(self.page.locator(".kiwoun-pane-list li").count(), 0)
        self.assertEqual(link.get_attribute("href"), fallback + "#kiwoun-login")
        link.click()
        self.page.wait_for_url(fallback + "#kiwoun-login")
        login = self.page.locator(".head form.login")
        login.wait_for()
        self.assertEqual(reads, [favorites, favorites, fallback])
        self.assertTrue(login.locator("input[name=login]").evaluate("field => field === document.activeElement"))
        login.get_by_role("button", name="Login").click()
        self.page.locator("#login-status").wait_for()
        # The failed native response stays in place. Retrying is explicit.
        self.assertEqual(attempts, ["POST"])
        login.wait_for()
        login.get_by_role("button", name="Login").click()
        self.page.locator("#kiwoun-track[data-active=favorites]").wait_for()
        self.page.locator(".kiwoun-pane-list a").wait_for()
        self.assertEqual(attempts, ["POST", "POST"])
        self.assertEqual(reads, [favorites, favorites, fallback])
        cdp.detach()

    def test_mobile_signed_in_favorites_lands_in_kluby_with_native_management_available(self):
        url = "https://okoun.cz/fav/topics"
        fixture = (ROOT / "tests/fixtures/favorites.html").read_text()
        requests = []

        def serve(route):
            requests.append(route.request.url)
            route.fulfill(status=200, content_type="text/html", body=fixture)

        self.page.route(lambda href: href.startswith(url), serve)
        cdp = self.context.new_cdp_session(self.page)
        cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 2})
        self.page.goto(url + "#kiwoun-login")
        track = self.page.locator('#kiwoun-track[data-active="favorites"]')
        track.wait_for()
        track.locator('.kiwoun-pane-list a[data-club="/boards/synthetic"]').wait_for()
        self.assertEqual(requests, [url], "Use the already loaded signed-in list")
        self.assertTrue(self.page.locator("form[action='/markFavouriteBoards.do']").is_hidden())
        track.get_by_role("link", name="Správa oblíbených").click()
        self.page.wait_for_url(url + "?kiwoun=manage")
        self.page.locator("form[action='/markFavouriteBoards.do']").wait_for()
        self.page.get_by_role("link", name="‹ Kluby").click()
        track.wait_for()
        cdp.detach()

    def test_browser_back_restores_same_post_after_club_layout_changes(self):
        self.page.set_viewport_size({"width": 390, "height": 560})
        board = "https://www.okoun.cz/boards/reading_return"
        target = "https://www.okoun.cz/boards/reading_return?contextId=101"
        before = '<div class="content"><div class="markdown"><p>Another self-authored test paragraph.'
        fixture = FIXTURE.replace(before, f'<div class="content"><a id="context-link" href="{target}#article-101">Post context</a>'
                                  '<div class="markdown"><p>Another self-authored test paragraph.')
        fixture = fixture.replace('<div class="footer">', '<div style="height:800px"></div><div class="footer">')
        return_fixture = fixture.replace('class="content">A readable', 'class="content"><div style="height:420px"></div>A readable')
        visits = []

        def serve(route):
            visits.append(route.request.url)
            route.fulfill(status=200, content_type="text/html; charset=utf-8", body=return_fixture if len(visits) > 1 else fixture)

        self.page.route(board, serve)
        self.page.goto(board)
        self.page.locator("#kiwoun-toolbar").wait_for()
        self.page.evaluate("""() => {
            history.replaceState({nativeMarker: 7}, '');
            scrollBy(0, document.getElementById('article-101').getBoundingClientRect().top - 120);
        }""")
        self.page.locator("#context-link").click()
        self.page.wait_for_url(target + "#article-101")
        self.page.go_back()
        self.page.wait_for_function(
            "Math.abs(document.getElementById('article-101').getBoundingClientRect().top - 120) < 2", timeout=4000)
        self.assertEqual(visits, [board, board])
        self.assertEqual(self.page.evaluate("history.state.nativeMarker"), 7)
        self.assertNotEqual(self.page.evaluate("document.activeElement.id"), "article-100")

    def test_reading_bookmark_persists_and_opens_loaded_or_archived_post(self):
        board = "https://www.okoun.cz/boards/reading_bookmark"
        old_post = board + "?contextId=101#article-101"
        requests = []
        latest = FIXTURE.replace('id="article-101"', 'id="article-201"')
        archived = latest.replace('id="article-201"', 'id="article-101"')

        def serve(route):
            requests.append((route.request.method, route.request.url))
            body = archived if route.request.url.endswith("?contextId=101") else latest
            route.fulfill(status=200, content_type="text/html; charset=utf-8", body=body)

        self.page.route(lambda url: url in (board, board + "?contextId=101"), serve)
        self.page.goto(old_post)

        def post_actions(post_id):
            menu = self.page.locator(f"#article-{post_id} .kiwoun-post-menu")
            menu.locator("summary").click()
            return menu

        post = post_actions(101)
        post.get_by_role("button", name="Uložit záložku").click()
        post.get_by_role("button", name="Odebrat záložku").wait_for()
        self.page.locator("#post-body").evaluate("node => node.value = 'Unsent draft'")
        self.open_settings()
        resume = self.page.get_by_role("link", name="Pokračovat ve čtení")
        self.assertEqual(resume.get_attribute("href"), "/boards/reading_bookmark?contextId=101#article-101")
        resume.click()
        self.assertTrue(self.page.locator("#article-101").evaluate("node => node === document.activeElement"))
        self.assertEqual(self.page.locator("#post-body").input_value(), "Unsent draft")
        self.assertEqual(len(requests), 1)

        self.page.goto(TARGET)
        self.open_settings()
        self.assertTrue(resume.is_hidden())
        self.page.goto(board)
        self.page.locator("#kiwoun-toolbar").wait_for()
        self.assertEqual(self.page.locator("#article-101").count(), 0)
        self.open_settings()
        self.page.screenshot(path="/tmp/kiwoun-reading-bookmark-390.png")
        resume.click()
        self.page.wait_for_url(old_post)
        self.assertTrue(self.page.locator("#article-101").is_visible())
        self.assertEqual(requests, [("GET", board + "?contextId=101"), ("GET", board), ("GET", board + "?contextId=101")])

        post = post_actions(100)
        post.get_by_role("button", name="Uložit záložku").click()
        post.get_by_role("button", name="Odebrat záložku").wait_for()
        self.open_settings()
        self.assertTrue(resume.get_attribute("href").endswith("?contextId=100#article-100"))
        self.page.locator("#kiwoun-reading-bookmark").get_by_role("button", name="Odebrat záložku").click()
        self.page.get_by_text("Záložka odebrána.").wait_for()
        self.page.reload()
        self.open_settings()
        self.assertTrue(resume.is_hidden())

    def test_favorites_load_when_url_can_parse_is_unavailable(self):
        cdp = self.context.new_cdp_session(self.page)
        try:
            contexts = []
            cdp.on("Runtime.executionContextCreated", lambda event: contexts.append(event["context"]))
            cdp.send("Runtime.enable")
            name = json.loads((ROOT / "manifest.json").read_text())["name"]
            world = next(context for context in contexts if context["name"] == name)
            result = cdp.send("Runtime.evaluate", {
                "contextId": world["id"],
                "expression": "delete URL.canParse; typeof URL.canParse",
            })
            self.assertEqual(result["result"]["value"], "undefined")
        finally:
            cdp.detach()

        fixture = """<form action="/markFavouriteBoards.do">
          <div class="item"><a class="name" href="/boards/synthetic">Synthetic club</a>
            <a href="http://[">Malformed link</a>
            <a href="https://other.example/boards/synthetic">External link</a>
            <b><a href="/boards/synthetic?unread">2 nové</a></b>
          </div></form>"""
        for endpoint in ("**/favourites.jsp", "**/fav/topics?unread"):
            self.page.route(endpoint, lambda route: route.fulfill(
                status=200, content_type="text/html; charset=utf-8", body=fixture))
        self.page.locator("#kiwoun-back").click()
        panel = self.page.locator("#kiwoun-favorites-panel")
        club = panel.get_by_role("link", name="Synthetic club", exact=True)
        club.wait_for(timeout=3000)
        self.assertEqual(club.get_attribute("href"), "https://www.okoun.cz/boards/synthetic?unread")
        unread = panel.get_by_role("link", name="Nepřečtené v klubu Synthetic club: 2 nové")
        self.assertEqual(unread.get_attribute("href"), "https://www.okoun.cz/boards/synthetic?unread")
        self.assertEqual(panel.locator("li a").count(), 2)
        self.assertEqual(self.page.url, TARGET)

    def test_favorites_filter_and_all_sort_orders_use_the_loaded_list(self):
        clubs = [
            ("chimera", "Chiméra", "2 nové"), ("caj", "Čaj", "1 nový"), ("jaro", "Jaro", ""),
            ("cesta", "Cesta", "1&#8239;234 nových"), ("hrad", "Hrad", "2 nové"),
            ("breza", "Bříza", ""), ("les", "Les", "Nové"),
        ]
        rows = []
        unread_rows = []
        for slug, name, unread in clubs:
            board = f'<a class="name" href="/boards/{slug}">{name}</a>'
            stale = f'<b><a href="/boards/{slug}?unread">9 nových</a></b>' if slug in ("caj", "jaro") else ''
            rows.append(f'<div class="item board">{board}{stale}</div>')
            if unread:
                destination = "" if slug == "caj" else "?unread"
                shortcut = f'<strong><a href="/boards/{slug}{destination}">{unread}</a></strong>'
                unread_rows.append(f'<div class="item board">{board}{shortcut}</div>')
        fixture = '<body class="myboards"><form action="/markFavouriteBoards.do">{}</form>'
        requests = []

        def serve(route, source, source_rows):
            requests.append((source, route.request.method))
            route.fulfill(status=200, content_type="text/html; charset=utf-8", body=fixture.format("".join(source_rows)))

        self.page.route("**/favourites.jsp", lambda route: serve(route, "all", rows))
        self.page.route("**/fav/topics?unread", lambda route: serve(route, "unread", reversed(unread_rows)))
        self.page.set_viewport_size({"width": 320, "height": 700})
        panel = self.page.locator("#kiwoun-favorites-panel")
        names = panel.locator("li a:first-child")
        order = panel.get_by_role("combobox", name="Řazení oblíbených klubů")
        query = panel.get_by_role("searchbox", name="Filtrovat oblíbené kluby")
        self.page.locator("#kiwoun-back").click()
        order.wait_for()
        native = [name for _, name, _ in clubs]
        by_count = ["Cesta", "Chiméra", "Hrad", "Čaj", "Les", "Jaro", "Bříza"]
        self.assertEqual(names.all_text_contents(), native)
        one_new = panel.get_by_role("link", name="Nepřečtené v klubu Čaj: 1 nový")
        self.assertEqual(one_new.get_attribute("href"), "https://www.okoun.cz/boards/caj#kiwoun-unread")
        self.assertEqual(panel.locator('a[href$="/boards/jaro?unread"]').count(), 0)
        self.assertEqual(panel.get_by_role("img", name="Počet nepřečtených neznámý").count(), 0)
        for mode, expected in (
            ("alphabetical", ["Bříza", "Cesta", "Čaj", "Hrad", "Chiméra", "Jaro", "Les"]),
            ("unread-native", ["Chiméra", "Čaj", "Cesta", "Hrad", "Les", "Jaro", "Bříza"]),
            ("unread-alphabetical", ["Cesta", "Čaj", "Hrad", "Chiméra", "Les", "Bříza", "Jaro"]),
            ("native", native),
            ("unread-count", by_count),
        ):
            with self.subTest(mode=mode):
                order.select_option(mode)
                self.assertEqual(names.all_text_contents(), expected)
        self.assertEqual(panel.evaluate("node => node.scrollWidth"), panel.evaluate("node => node.clientWidth"))
        self.page.screenshot(path="/tmp/kiwoun-favourites-320.png")
        query.fill("CAJ")
        self.assertEqual(names.all_text_contents(), ["Čaj"])
        self.assertTrue(one_new.is_visible())
        query.fill("zzzzz")
        self.assertEqual(panel.get_by_role("status").inner_text(), "Žádné odpovídající kluby.")
        self.assertEqual(names.count(), 0)
        self.assertCountEqual(requests, [("all", "GET"), ("unread", "GET")])
        self.page.keyboard.press("Escape")
        self.assertTrue(panel.is_hidden())
        self.page.reload()
        self.page.locator("#kiwoun-back").click()
        order.wait_for()
        self.assertEqual(query.input_value(), "")
        self.assertEqual(order.input_value(), "unread-count")
        self.assertEqual(names.all_text_contents(), by_count)
        self.assertCountEqual(requests, [("all", "GET"), ("unread", "GET")] * 2)

    def test_browser_back_restores_favorites_context_after_club_navigation(self):
        self.page.set_viewport_size({"width": 390, "height": 620})
        board = "https://www.okoun.cz/boards/roundtrip_15"
        rows = "".join(
            f'<div class="item"><a class="name" href="/boards/roundtrip_{index:02}">Roundtrip {index:02}</a>'
            f'<b><a href="/boards/roundtrip_{index:02}?unread">2 nové</a></b></div>'
            for index in reversed(range(24))
        )
        fixture = f'<form action="/markFavouriteBoards.do">{rows}<div class="item"><a class="name" href="/boards/other">Other club</a></div></form>'
        for endpoint in ("**/favourites.jsp", "**/fav/topics?unread"):
            self.page.route(endpoint, lambda route: route.fulfill(
                status=200, content_type="text/html; charset=utf-8", body=fixture))
        self.page.evaluate("history.replaceState({nativeMarker: 7}, '')")
        initial_history = self.page.evaluate("history.length")
        star = self.page.locator("#kiwoun-back")
        panel = self.page.locator("#kiwoun-favorites-panel")
        query = panel.get_by_role("searchbox")
        order = panel.get_by_role("combobox")
        star.click()
        query.fill("roundtrip")
        order.select_option("alphabetical")
        selected = panel.get_by_role("link", name="Nepřečtené v klubu Roundtrip 15: 2 nové")
        selected.evaluate("node => node.scrollIntoView({block:'center'})")
        scroll = panel.evaluate("node => node.scrollTop")
        self.assertGreater(scroll, 100)
        self.assertTrue(panel.get_by_role("link", name="Other club").is_hidden())
        selected.click()
        self.page.wait_for_url(board + "?unread")
        self.assertTrue(panel.is_hidden())
        self.assertEqual(self.page.evaluate("history.length"), initial_history + 1)

        self.page.go_back()
        self.assertEqual(self.page.url, TARGET)
        selected.wait_for()
        self.assertEqual(query.input_value(), "roundtrip")
        self.assertEqual(order.input_value(), "alphabetical")
        self.assertAlmostEqual(panel.evaluate("node => node.scrollTop"), scroll, delta=1)
        self.assertTrue(selected.evaluate("node => node === document.activeElement"))
        self.assertEqual(self.page.evaluate("history.state.nativeMarker"), 7)
        self.page.screenshot(path="/tmp/kiwoun-favourites-return-390.png")

        panel.get_by_role("button", name="Zavřít").click()
        self.assertTrue(panel.is_hidden())
        self.assertEqual(self.page.evaluate("history.state.nativeMarker"), 7)
        self.assertIsNone(self.page.evaluate("history.state.kiwounFavoritesReturn"))
        self.page.go_forward()
        self.page.wait_for_url(board + "?unread")
        self.page.go_back()
        self.page.wait_for_url(TARGET)
        star.wait_for()
        panel.wait_for(state="hidden")

    def test_desktop_favorites_dock_centers_the_board_and_stays_open_across_clubs(self):
        favorite = 'https://www.okoun.cz/boards/another_club'
        requests = []

        def serve(route, kind, body):
            requests.append((kind, route.request.method))
            route.fulfill(status=200, content_type='text/html', body=body)

        self.page.route('**/favourites.jsp', lambda route: serve(route, 'all', '''
            <form action="/markFavouriteBoards.do"><div class="item">
            <a class="name" href="/boards/another_club">Another club</a></div></form>'''))
        self.page.route('**/fav/topics?unread', lambda route: serve(
            route, 'unread', '<form action="/markFavouriteBoards.do"></form>'))
        self.page.set_viewport_size({'width': 1280, 'height': 800})
        star = self.page.locator('#kiwoun-back')
        panel = self.page.locator('#kiwoun-favorites-panel')
        star.click()
        club = panel.get_by_role('link', name='Another club')
        club.wait_for()
        self.assertAlmostEqual(panel.bounding_box()['x'], 8, delta=2)
        centers = self.page.evaluate('''() => {
            const post = document.querySelector('#article-100').getBoundingClientRect();
            const dock = document.querySelector('#kiwoun-favorites-panel').getBoundingClientRect();
            return [post.left + post.width / 2, (dock.right + 8 + document.documentElement.clientWidth) / 2];
        }''')
        self.assertAlmostEqual(*centers, delta=2)
        self.page.locator('#article-100 > .content').click(position={'x': 4, 'y': 4})
        self.assertTrue(panel.is_visible())
        self.assertCountEqual(requests, [('all', 'GET'), ('unread', 'GET')])
        self.page.screenshot(path='/tmp/kiwoun-favourites-docked-1280.png')
        club.click()
        self.page.wait_for_url(favorite)
        club.wait_for()
        self.assertEqual(star.get_attribute('aria-expanded'), 'true')
        self.assertCountEqual(requests, [('all', 'GET'), ('unread', 'GET')] * 2)
        star.click()
        self.assertTrue(panel.is_hidden())
        self.page.reload()
        star.wait_for()
        self.assertTrue(panel.is_hidden())
        self.assertCountEqual(requests, [('all', 'GET'), ('unread', 'GET')] * 2)
        self.page.set_viewport_size({'width': 390, 'height': 844})
        star.click()
        club.wait_for()
        self.assertEqual(panel.evaluate('node => getComputedStyle(node).position'), 'absolute')
        self.page.locator('#kiwoun-overflow > summary').click()
        self.assertTrue(panel.is_hidden())

    def test_reply_parent_expands_in_place_and_preserves_native_actions(self):
        fixture = FIXTURE.replace(
            '<a class="reply" href="?replyTo=101">',
            '<a class="prev" href="/boards/nepotrebny_pokus?f=2#article-100">Parent</a>'
            '<a class="reply" href="?replyTo=101">')
        fixture = fixture.replace(
            '<a class="reply" href="?replyTo=100">',
            '<a class="prev" href="#article-999">Missing parent</a>'
            '<a class="reply" href="?replyTo=100">')
        self.page.route(TARGET, lambda route: route.fulfill(status=200, content_type="text/html", body=fixture))
        self.page.set_viewport_size({"width": 320, "height": 700})
        self.page.goto(TARGET)
        self.page.locator("#article-101 > .kiwoun-parent > summary").wait_for()
        requests = []
        self.page.on("request", lambda request: requests.append(request.url))
        post = self.page.locator("#article-101")
        preview = post.locator(".kiwoun-parent-preview")
        self.assertTrue(preview.is_hidden())
        context = post.locator(".kiwoun-parent > summary")
        self.assertEqual(context.get_attribute("aria-label"), "Kontext odpovědi na: Fixture writer")
        context.click()
        preview.get_by_text("Synthetic post subject").wait_for()
        self.assertIn("A readable post", preview.inner_text())
        self.assertEqual(preview.locator('.kiwoun-parent-heading a .kiwoun-parent-icon').count(), 2)
        self.assertEqual(preview.get_by_text('Otevřít původní příspěvek', exact=True).count(), 0)
        preview.get_by_role("img", name="Wide sample").wait_for()
        self.assertEqual(preview.locator("a").first.get_attribute("href"), TARGET + "?f=2#article-100")
        self.assertEqual(preview.locator("a").nth(1).get_attribute("href"), TARGET + "#article-999")
        self.assertEqual(post.locator("summary .kiwoun-parent-icon").count(), 2)
        self.assertEqual(post.locator(":scope > .actions a.prev").get_attribute("href"),
                         "/boards/nepotrebny_pokus?f=2#article-100")
        self.assertEqual(preview.locator("img, form, [id]").count(), 0)
        self.assertAlmostEqual(preview.bounding_box()["width"],
                               post.locator(':scope > .content').bounding_box()["width"], delta=1)
        self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), 321)
        context.click()
        self.assertTrue(preview.is_hidden())
        self.page.locator("#article-100 > .kiwoun-parent > summary").click()
        missing = self.page.locator("#article-100 > .kiwoun-parent > .kiwoun-parent-preview")
        missing.get_by_text("Textový náhled není k dispozici.").wait_for()
        self.assertEqual(missing.locator("a").get_attribute("href"), TARGET + "#article-999")
        self.assertEqual(requests, [])
        self.assertEqual(self.page.url, TARGET)

    def test_older_reply_preview_loads_in_confirmed_batches_until_the_root(self):
        fixture = FIXTURE.replace(
            '<a class="reply" href="?replyTo=101">',
            '<a class="prev" href="?contextId=99#article-99">Older parent</a>'
            '<a class="reply" href="?replyTo=101">')
        self.page.route(TARGET, lambda route: route.fulfill(status=200, content_type="text/html", body=fixture))
        requests = []

        def older_post(route):
            post_id = int(route.request.url.rsplit("=", 1)[-1])
            requests.append((route.request.method, post_id))
            parent = (f'<a class="prev" href="?contextId={post_id - 1}#article-{post_id - 1}">Older</a>'
                      if post_id > 85 else '')
            body = f'''
                <div class="item old" id="article-{post_id}">
                  <div class="meta"><span class="user">Earlier fixture writer</span></div>
                  <div class="content">Older text {post_id}<span hidden>Hidden fixture text</span></div>
                  <div class="actions">{parent}</div>
                </div>'''
            route.fulfill(status=200, content_type="text/html", body=body)

        self.page.route(f"{TARGET}?contextId=*", older_post)
        self.page.goto(TARGET)
        context = self.page.locator("#article-101 > .kiwoun-parent > summary")
        context.wait_for()
        self.assertEqual(requests, [])
        context.click()
        preview = self.page.locator("#article-101 .kiwoun-parent-preview")
        more = preview.get_by_role("button", name="Načíst další")
        for count in (3, 6, 9, 12):
            more.wait_for()
            self.assertEqual(requests, [("GET", post_id) for post_id in range(99, 99 - count, -1)])
            more.click()
        preview.get_by_text("Older text 85", exact=True).wait_for()
        self.assertEqual(requests, [("GET", post_id) for post_id in range(99, 84, -1)])
        self.assertEqual(preview.get_by_text("Older text 99", exact=True).count(), 1)
        self.assertNotIn("Hidden fixture text", preview.inner_text())
        self.assertEqual(preview.get_by_role("link").last.get_attribute("href"), TARGET + "?contextId=85#article-85")
        self.assertEqual(more.count(), 0)
        self.assertEqual(self.page.url, TARGET)

    def test_reply_preview_opens_all_ancestors_available_on_the_page(self):
        self.page.locator("#article-100 .actions").evaluate("""node => {
            node.insertAdjacentHTML('afterbegin', '<a class="prev" href="#article-90">Parent</a>');
            const ancestors = Array.from({length: 10}, (_, index) => {
                const id = 90 - index;
                const parent = index < 9 ? `<a class="prev" href="#article-${id - 1}">Parent</a>` : '';
                return `<div class="item old" id="article-${id}"><div class="content">Ancestor ${id}</div>
                    <div class="actions">${parent}</div></div>`;
            });
            node.closest('.articles').insertAdjacentHTML('beforeend', ancestors.join(''));
        }""")
        self.page.locator("#article-100 .kiwoun-parent > summary").click()
        preview = self.page.locator("#article-100 .kiwoun-parent-preview")
        preview.get_by_text("Ancestor 81", exact=True).wait_for()
        self.assertEqual(preview.locator(".kiwoun-parent-excerpt").all_text_contents(),
                         [f"Ancestor {id}" for id in range(90, 80, -1)])
        self.assertEqual(preview.get_by_role("button", name="Načíst další").count(), 0)

    def test_older_reply_preview_reuses_the_avatar_and_stops_at_a_cycle(self):
        fixture = FIXTURE.replace(
            '<a class="reply" href="?replyTo=101">',
            '<a class="prev" href="?contextId=99#article-99">Older parent</a>'
            '<a class="reply" href="?replyTo=101">')
        self.page.route(TARGET, lambda route: route.fulfill(status=200, content_type="text/html", body=fixture))
        older_requests = []

        def older_post(route):
            older_requests.append(route.request.method)
            route.fulfill(status=200, content_type="text/html", body='''
                <div class="item old" id="article-99">
                <div class="ico user"><img src="/older-avatar.svg" alt=""></div>
                <div class="meta"><span class="user">Older author</span></div>
                <div class="content">Older fixture text</div>
                <div class="actions"><a class="prev" href="?contextId=101#article-101">Cycle</a></div></div>''')

        self.page.route(f"{TARGET}?contextId=99", older_post)
        self.page.route("**/older-avatar.svg", lambda route: route.fulfill(
            status=200, content_type="image/svg+xml",
            body='<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="teal"/></svg>'))
        self.page.goto(TARGET)
        context = self.page.locator("#article-101 > .kiwoun-parent > summary")
        context.click()
        preview = self.page.locator("#article-101 .kiwoun-parent-preview")
        preview.get_by_text("Older fixture text").wait_for()
        preview.locator(".kiwoun-parent-heading img").wait_for()
        context.locator("img").wait_for()
        self.assertEqual(preview.locator(".kiwoun-parent-card").count(), 1)
        self.assertEqual(preview.get_by_role("button").count(), 0)
        context.click()
        self.assertTrue(preview.is_hidden())
        context.click()
        preview.locator(".kiwoun-parent-heading img").wait_for()
        self.assertEqual(older_requests, ["GET"])
        self.assertEqual(preview.locator("a.kiwoun-parent-original").get_attribute("href"), TARGET + "?contextId=99#article-99")

    def test_image_only_parent_shows_a_thumbnail_instead_of_the_text_fallback(self):
        fixture = FIXTURE.replace(
            '<a class="reply" href="?replyTo=101">',
            '<a class="prev" href="#article-100">Parent</a>'
            '<a class="reply" href="?replyTo=101">')
        self.page.route(TARGET, lambda route: route.fulfill(status=200, content_type="text/html", body=fixture))
        self.page.goto(TARGET)
        self.page.locator("#article-100 > .content").evaluate("body => body.replaceChildren(body.querySelector('img'))")
        self.page.locator("#article-101 > .kiwoun-parent > summary").click()
        preview = self.page.locator("#article-101 .kiwoun-parent-preview")
        preview.get_by_role("img", name="Wide sample").wait_for()
        self.assertEqual(preview.locator(".kiwoun-parent-excerpt").count(), 0)

    def test_avatar_strip_opens_inline_and_native_thread_stays_in_post_menu(self):
        parent = ('<a class="prev" href="#article-101">Parent</a>'
                  '<a class="thread" href="?rootId=101#article-100">Vlákno</a>')
        fixture = FIXTURE.replace('<a class="reply" href="?replyTo=100">', parent + '<a class="reply" href="?replyTo=100">')
        unrelated = '<div class="item old" id="article-201"><div class="meta"><span class="user">Other</span></div><div class="content">Unrelated text</div></div>'
        fixture = fixture.replace('</div></div></div><span class="yui-button yui-submit-button delete">',
                                  unrelated + '</div></div></div><span class="yui-button yui-submit-button delete">', 1)
        self.page.route(TARGET, lambda route: route.fulfill(status=200, content_type="text/html", body=fixture))
        self.page.goto(TARGET)
        post = self.page.locator("#article-100")
        summary = post.locator(".kiwoun-parent > summary")
        summary.wait_for()
        self.assertEqual(post.evaluate("node => getComputedStyle(node).borderBottomStyle"), "dotted")
        self.page.evaluate("""() => {
            window.unrelatedPost = document.querySelector('#article-201');
            window.threadDraft = document.querySelector('#post-body');
            window.threadDraft.value = 'Unsent draft while reading replies';
        }""")
        requests = []
        self.page.on("request", lambda request: requests.append(request.url))
        summary.click()
        preview = post.locator(".kiwoun-parent-preview")
        preview.get_by_text("Another self-authored test paragraph.").wait_for()
        self.assertEqual(preview.locator(".kiwoun-parent-card").count(), 1)
        self.assertEqual(preview.get_by_role("button", name="Načíst další").count(), 0)
        self.assertEqual(self.page.get_by_role("button", name="Zobrazit načtené vlákno").count(), 0)
        self.assertTrue(self.page.locator("#article-201").is_visible())
        self.assertTrue(self.page.evaluate("window.unrelatedPost === document.querySelector('#article-201')"))
        menu = post.locator(".kiwoun-post-menu")
        self.assertTrue(menu.get_by_text("Vlákno na Okounu").is_hidden())
        menu.locator("summary").click()
        link = menu.get_by_role("link", name="Vlákno na Okounu")
        self.assertTrue(link.is_visible())
        self.assertEqual(link.get_attribute("href"), TARGET + "?rootId=101#article-100")
        self.assertEqual(post.locator(":scope > .actions a.thread").count(), 1)
        self.assertTrue(self.page.evaluate("""window.threadDraft === document.querySelector('#post-body')
            && window.threadDraft.value === 'Unsent draft while reading replies'"""))
        self.assertEqual(requests, [])
        self.assertEqual(self.page.url, TARGET)

    def test_compact_pager_hides_only_an_equivalent_top_copy(self):
        native = ('<div class="pager"><ul class="nav"><li><a href="?f=0">Nejnovější</a></li><li>Novější</li></ul>'
                  '<ul class="nav"><li><b>1</b></li><li><a href="?f=20">2</a></li></ul>'
                  '<ul class="nav"><li><a href="?f=20">Starší</a></li><li><a href="?f=90">Nejstarší</a></li></ul></div>')
        old = '<div class="pager"><ul><li><a href="?f=20">Starší</a></li><li><a href="?f=0">Nejnovější</a></li></ul></div>'
        fixture = FIXTURE.replace(old, native).replace('<div class="footer">', native + '<div class="footer">', 1)
        # The native bottom pager is inside the main layout, alongside its list.
        fixture = fixture.replace('</form>\n</div></div></div>\n' + native, '</form>' + native + '\n</div></div></div>\n')
        self.page.route(TARGET, lambda route: route.fulfill(status=200, content_type="text/html", body=fixture))
        self.page.set_viewport_size({"width": 320, "height": 700})
        self.page.goto(TARGET)
        self.page.locator(".kiwoun-pager-duplicate").wait_for(state="attached")
        self.assertTrue(self.page.locator(".pager-top").is_hidden())
        pager = self.page.locator(".pager").filter(visible=True)
        self.assertEqual(pager.count(), 1)
        choice = pager.get_by_role("button", name="Strana 1", exact=False)
        oldest = pager.get_by_role("link", name="Nejstarší")
        self.assertTrue(oldest.is_hidden())
        self.assertTrue(pager.get_by_role("link", name="Starší", exact=True).is_visible())
        choice.click()
        self.assertEqual(oldest.get_attribute("href"), "?f=90")
        self.assertTrue(oldest.is_visible())
        oldest.focus()
        self.page.keyboard.press("Escape")
        self.assertTrue(choice.evaluate("node => node === document.activeElement"))
        self.assertTrue(oldest.is_hidden())
        self.page.set_viewport_size({"width": 1280, "height": 800})
        self.assertTrue(choice.is_hidden())
        self.assertTrue(oldest.is_visible())

        self.page.evaluate("""() => {
            const top = document.querySelector('.pager-top');
            top.querySelector('a[href="?f=90"]').href = '?f=99';
            top.append(document.createElement('span'));
        }""")
        self.page.locator(".pager-top").wait_for(state="visible")
        self.assertEqual(self.page.locator(".pager").filter(visible=True).count(), 2)

    def test_early_compose_works_before_native_binding_and_keeps_later_toggle(self):
        self.page.goto(TARGET + '?fixtureDelayComposer=1#article-100')
        self.page.locator('#kiwoun-compose').wait_for()
        self.page.evaluate("window.originalComposer = document.querySelector('#article-form-main')")
        self.page.locator('#kiwoun-compose').click()
        editor = self.page.locator('#article-form-main textarea')
        editor.fill('Draft started before native handlers attach')
        self.assertEqual(self.page.evaluate('window.fixtureComposeClicks'), 0)
        self.assertTrue(self.page.url.endswith('#article-100'), 'Unbound toggle must not jump to #')
        self.page.wait_for_function("document.activeElement === document.querySelector('#article-form-main textarea')")
        self.page.evaluate("window.fixtureBindComposer(); document.querySelector('.expbutton .hd a').click()")
        self.assertTrue(editor.is_hidden(), 'Later native close must still work')
        self.page.locator('#kiwoun-compose').click()
        self.assertTrue(editor.is_visible())
        self.assertEqual(editor.input_value(), 'Draft started before native handlers attach')
        self.assertEqual(self.page.evaluate('window.fixtureComposeClicks'), 2)
        self.assertTrue(self.page.evaluate("window.originalComposer === document.querySelector('#article-form-main')"))
        self.assertEqual(self.page.evaluate('window.fixtureSubmits'), 0)

    def test_local_search_has_labels_focus_and_preserves_native_form_and_query(self):
        self.assertTrue(self.page.locator('#kiwoun-board-search').is_hidden())
        self.page.locator('#kiwoun-overflow > summary').click()
        search = self.page.locator('#kiwoun-board-search')
        self.assertTrue(search.is_hidden())
        self.page.locator('#kiwoun-board-search-toggle').click()
        words = search.locator('input[name=searchedStrings]')
        authors = search.locator('input[name=searchedUsers]')
        self.assertEqual(words.evaluate("node => node.labels[0].textContent"), 'Hledaný text')
        self.assertEqual(authors.evaluate("node => node.labels[0].textContent"), 'Autor (volitelné)')
        self.assertEqual(words.get_attribute('aria-label'), 'Hledat v klubu', 'Keep native accessible names')
        self.page.wait_for_function("document.activeElement === document.querySelector('#kiwoun-board-search input[name=searchedStrings]')")
        words.fill('synthetic phrase')
        authors.fill('SyntheticAuthor')
        self.assertEqual(words.evaluate("node => node.form.getAttribute('action')"), '/boards/nepotrebny_pokus')
        self.assertEqual(words.evaluate("node => node.form.method"), 'get')
        self.assertTrue(authors.evaluate("node => node.form === document.querySelector('#kiwoun-board-search form')"))
        self.assertEqual(self.page.locator('#kiwoun-board-tools input[name=searchedStrings]').count(), 0)
        self.page.keyboard.press('Escape')
        self.assertTrue(search.is_hidden())
        self.page.locator('#kiwoun-board-search-toggle').click()
        self.assertEqual(words.input_value(), 'synthetic phrase')
        self.assertEqual(authors.input_value(), 'SyntheticAuthor')
        for width in (320, 390, 412):
            self.page.set_viewport_size({'width': width, 'height': 844})
            self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), width + 1)
        self.assertEqual(self.page.locator('form form').count(), 0)
        self.assertEqual(self.page.evaluate('window.fixtureSubmits'), 0)
        self.page.screenshot(path='/tmp/kiwoun-local-search-412.png', full_page=False)

    def test_native_links_forms_and_incremental_content_preserved(self):
        self.assertEqual(self.page.locator("#article-form-main").get_attribute("action"), "/postArticle.do")
        self.assertEqual(self.page.locator("#article-form-main").get_attribute("method"), "post")
        self.assertEqual(self.page.locator("#logout-form").get_attribute("action"), "/logout.do")
        self.assertEqual(self.page.locator("a.reply").first.get_attribute("href"), "?replyTo=100")
        self.page.locator("#kiwoun-compose").click()
        self.assertEqual(self.page.evaluate("window.fixtureComposeClicks"), 1)
        self.page.locator("textarea[name=body]").fill("Unsubmitted local draft")
        self.page.locator("#kiwoun-compose").click()
        self.assertEqual(self.page.evaluate("window.fixtureComposeClicks"), 1,
                         "Opening an already visible composer must not toggle or recreate it")
        self.page.evaluate("""() => {
            const post = document.createElement('div');
            post.id = 'article-102';
            post.className = 'item new';
            post.innerHTML = '<div class="meta">Fixture</div><div class="content">Late arriving post</div><div class="actions"><a class="reply" href="?replyTo=102">Reply</a></div>';
            document.querySelector('.articles').append(post);
        }""")
        self.assertEqual(self.page.locator("textarea[name=body]").input_value(), "Unsubmitted local draft")
        self.assertEqual(self.page.locator("a.reply").count(), 3)
        self.assertEqual(self.page.locator("#kiwoun-root").count(), 1)
        self.page.locator("#article-102 .kiwoun-post-menu").wait_for()
        self.assertEqual(self.page.locator("#article-102 .kiwoun-post-header").count(), 1)
        self.assertEqual(self.page.evaluate("window.fixtureSubmits"), 0)

    def open_disclosures_for(self, selector):
        if self.page.locator(selector).first.locator("xpath=ancestor::*[@id='kiwoun-board-tools']").count():
            self.open_menu_row("O klubu")
        self.page.locator(selector).first.evaluate("""node => {
            for (let parent = node.parentElement; parent; parent = parent.parentElement) {
                if (parent.tagName === 'DETAILS') parent.open = true;
            }
        }""")

    def open_menu_row(self, label):
        rows = self.page.locator("#kiwoun-menu-rows")
        if not rows.is_visible():
            back = self.page.locator("#kiwoun-menu-back")
            if back.is_visible():
                back.click()
            else:
                self.page.locator("#kiwoun-overflow > summary").click()
        rows.get_by_role("button", name=label, exact=True).click()

    def test_board_reading_starts_directly_under_single_toolbar(self):
        self.page.set_viewport_size({"width": 390, "height": 844})
        self.assertLessEqual(self.page.locator("#article-100").bounding_box()["y"], 140)
        toolbar = self.page.locator("#kiwoun-toolbar").bounding_box()
        self.assertGreaterEqual(toolbar["height"], 48)
        self.assertLessEqual(toolbar["height"], 50)
        self.assertTrue(self.page.locator("#kiwoun-back").is_visible())
        self.assertTrue(self.page.locator("#kiwoun-compose").is_visible())
        self.assertTrue(self.page.locator("#kiwoun-overflow > summary").is_visible())
        self.assertEqual(self.page.locator("form form").count(), 0)
        avatar = self.page.locator("#article-100 .ico img").bounding_box()
        self.assertAlmostEqual(avatar["width"], 28, delta=1)
        self.assertAlmostEqual(avatar["height"], 28, delta=1)
        post = self.page.locator("#article-100").bounding_box()
        body = self.page.locator("#article-100 .content").bounding_box()
        self.assertLessEqual(body["x"] - post["x"], 16)
        self.assertGreaterEqual(body["width"], post["width"] - 32)
        subject = self.page.locator("#article-100 > .title")
        self.assertTrue(subject.is_visible())
        self.assertLessEqual(abs(subject.bounding_box()["x"] - body["x"]), 1)
        self.assertGreaterEqual(subject.evaluate("node => parseFloat(getComputedStyle(node).fontSize)"), 18)
        self.assertTrue(self.page.locator("#article-100 .actions").is_hidden())
        self.assertTrue(self.page.locator("input[name=articleId]").is_hidden())
        self.page.locator("#kiwoun-overflow > summary").click()
        favorite = self.page.locator("#kiwoun-menu-rows").get_by_role("button", name="Vyřadit klub z oblíbených")
        star = self.page.locator("#kiwoun-menu-rows .kiwoun-club-bookmark-star")
        self.assertEqual(star.evaluate("node => getComputedStyle(node).fill"), "rgb(245, 188, 53)")
        self.assertEqual(favorite.evaluate("node => node.form.getAttribute('action')"), "/markFavouriteBoards.do")
        self.assertEqual(self.page.evaluate("window.fixtureSubmits"), 0)
        favorite.click(position={"x": 14, "y": 22})
        self.assertEqual(self.page.evaluate("window.fixtureSubmits"), 1)

    def test_overflow_preserves_navigation_account_tools_and_moderation(self):
        self.page.locator("#kiwoun-overflow > summary").click()
        for selector in ("a[href='/favourites.jsp']", ".pager a", "#kiwoun-toggle"):
            self.assertTrue(self.page.locator(selector).first.is_visible(), selector)
        for label, selectors in (
            ("Hledat kluby", ("a[href='/favourites.jsp?new=1']", ".head form.search button")),
            ("Účet a zprávy", ("a[href='/messages.jsp']", "#logout-form button")),
            ("O klubu", (".settings a",)),
        ):
            self.open_menu_row(label)
            for selector in selectors:
                self.assertTrue(self.page.locator(selector).first.is_visible(), selector)
        self.page.locator('#kiwoun-menu-back').click()
        self.open_disclosures_for("#kiwoun-moderation-toggle")
        self.page.locator("#kiwoun-moderation-toggle").click()
        self.assertTrue(self.page.locator("input[name=articleId]").is_visible())
        self.assertEqual(self.page.locator("input[name=articleId]").evaluate("node => node.form.name"), "markArticlesForm")
        self.assertEqual(self.page.locator("form[name=markArticlesForm] .delete button").first.evaluate("node => node.form.name"), "markArticlesForm")
        self.assertEqual(self.page.locator("form form").count(), 0)
        self.assertEqual(self.page.evaluate("window.fixtureSubmits"), 0)
        self.assertEqual(self.page.url, TARGET)

    def test_compact_overflow_keeps_native_forms_reachable_without_initial_clutter(self):
        self.page.set_viewport_size({'width': 320, 'height': 640})
        self.page.evaluate("window.originalDirectorySearch = document.querySelector('.head input[name=keyword]'); window.originalLogout = document.querySelector('#logout-form')")
        self.page.locator('#kiwoun-overflow > summary').click()
        self.assertTrue(self.page.locator('#kiwoun-toggle').is_visible())
        self.assertTrue(self.page.locator('#kiwoun-board-search-toggle').is_visible())
        self.assertTrue(self.page.locator('#kiwoun-board-tools-toggle').is_visible())
        self.assertTrue(self.page.locator('.head input[name=keyword]').is_hidden())
        self.assertTrue(self.page.locator('#logout-form button').is_hidden())
        metrics = self.page.locator('#kiwoun-overflow-panel').evaluate("node => ({height:node.clientHeight, full:node.scrollHeight})")
        self.assertGreaterEqual(metrics['height'], metrics['full'] - 1, 'Closed menu should fit without scrolling')
        self.page.screenshot(path='/tmp/kiwoun-compact-overflow-320.png', full_page=False)
        self.open_menu_row('Hledat kluby')
        directory = self.page.locator('.head input[name=keyword]')
        directory.fill('Synthetic directory query')
        self.page.locator('#kiwoun-menu-back').click()
        self.open_menu_row('Hledat kluby')
        self.assertEqual(directory.input_value(), 'Synthetic directory query')
        self.open_menu_row('Účet a zprávy')
        self.assertTrue(self.page.locator('#logout-form button').is_visible())
        self.assertEqual(self.page.locator('#logout-form button').evaluate('node => node.form.id'), 'logout-form')
        self.assertTrue(self.page.evaluate("window.originalDirectorySearch === document.querySelector('.head input[name=keyword]') && window.originalLogout === document.querySelector('#logout-form')"))
        self.page.locator('#kiwoun-menu-back').click()
        self.page.locator('#kiwoun-toggle').click()
        self.assertTrue(self.page.locator('#kiwoun-settings').is_visible())
        self.page.locator('#kiwoun-menu-close').click()
        self.assertEqual(self.page.locator('form form').count(), 0)
        self.assertEqual(self.page.evaluate('window.fixtureSubmits'), 0)

    def test_anonymous_login_stays_visible_in_overflow_with_native_form_owner(self):
        self.page.route(TARGET, lambda route: route.fulfill(status=200, content_type='text/html', body=anonymous_board()))
        self.page.goto(TARGET)
        self.open_menu_row('Přihlásit se')
        self.assertTrue(self.page.locator('.head input[name=password]').is_visible())
        self.assertTrue(self.page.locator('.head input[name=login]').is_visible())
        self.assertEqual(self.page.locator('.head input[name=password]').evaluate('node => node.form.getAttribute("action")'), '/login.do')
        self.assertTrue(self.page.locator('.head form.search').is_hidden())
        self.assertEqual(self.page.locator('form form').count(), 0)
        self.assertEqual(self.page.evaluate('window.fixtureSubmits'), 0)

        self.page.locator("#kiwoun-menu-close").click()
        requests = []
        self.page.on("request", lambda request: requests.append(request.url))
        self.page.locator("#kiwoun-back").click()
        self.page.wait_for_function("document.activeElement.name === 'login'")
        self.assertTrue(self.page.locator(".head form.login").is_visible())
        self.assertTrue(self.page.locator("#kiwoun-favorites-panel").is_hidden())
        self.assertEqual(self.page.url, TARGET)
        self.assertEqual(requests, [])

    def test_expired_favorites_opens_okoun_login_from_stale_signed_in_page(self):
        login = "https://www.okoun.cz/myBoards.jsp"
        # The toolbar DOM still has the old signed-in account controls.
        self.assertEqual(self.page.locator("#logout-form").count(), 1)
        self.page.route("**/favourites.jsp", lambda route: route.fulfill(
            status=401, body="Sign in required"))
        self.page.route("**/fav/topics?unread", lambda route: route.fulfill(
            status=200, content_type='text/html', body="Unavailable"))
        self.page.route(login, lambda route: route.fulfill(
            status=200, content_type='text/html', body=anonymous_board()))
        self.page.locator("#kiwoun-back").click()
        self.page.wait_for_url(login + "#kiwoun-login")
        self.page.wait_for_function("document.activeElement.name === 'login'")
        self.assertTrue(self.page.locator(".head form.login").is_visible())
        self.assertEqual(self.page.locator(".head form.login").get_attribute("action"), "/login.do")
        self.assertEqual(self.page.evaluate("window.fixtureSubmits"), 0)
        self.page.screenshot(path="/tmp/kiwoun-expired-login-390.png")
        self.page.go_back()
        self.page.locator("#post-body").evaluate("node => node.value = 'Unsent draft'")
        self.page.locator("#kiwoun-back").click()
        link = self.page.get_by_role("link", name="Přihlásit se na Okounu")
        self.assertEqual(link.get_attribute("target"), "_blank")
        self.assertEqual(self.page.url, TARGET)
        self.assertEqual(self.page.locator("#post-body").input_value(), "Unsent draft")
        self.errors[:] = [error for error in self.errors
                          if not error.startswith("Failed to load resource: the server responded with a status of 401 (")]

    def test_favorites_distinguishes_returned_login_form_from_plain_error(self):
        favorites = "https://www.okoun.cz/favourites.jsp"
        self.page.route("**/fav/topics?unread", lambda route: route.fulfill(
            status=200, content_type='text/html', body="Unavailable"))
        self.page.route(favorites, lambda route: route.fulfill(
            status=200, content_type='text/html', body="Unavailable"))
        star = self.page.locator("#kiwoun-back")
        star.click()
        self.page.get_by_text("Seznam nelze načíst. Otevřete stránku oblíbených klubů.").wait_for()
        self.assertEqual(self.page.url, TARGET)
        star.click()
        self.page.route(favorites, lambda route: route.fulfill(
            status=200, content_type='text/html', body=anonymous_board()))
        star.click()
        self.page.wait_for_url(favorites + "#kiwoun-login")
        self.assertTrue(self.page.locator(".head form.login").is_visible())

        # A stale favourites page at the exact requested URL must navigate
        # to a fresh document instead of just changing its fragment.
        self.page.route(favorites, lambda route: route.fulfill(
            status=200, content_type="text/html",
            body=FIXTURE if route.request.is_navigation_request() else anonymous_board()))
        login = "https://www.okoun.cz/myBoards.jsp"
        self.page.route(login, lambda route: route.fulfill(
            status=200, content_type="text/html", body=anonymous_board()))
        self.page.goto(favorites)
        star.click()
        self.page.wait_for_url(login + "#kiwoun-login")
        self.assertTrue(self.page.locator(".head form.login").is_visible())

    def test_post_actions_are_discoverable_and_close_with_escape_or_outside(self):
        menu = self.page.locator("#article-100 .kiwoun-post-menu")
        menu.locator("summary").click()
        self.assertTrue(menu.get_by_role("button", name="Uložit záložku").is_visible())
        reply = menu.get_by_role("button", name="Odpovědět")
        self.assertTrue(reply.is_visible())
        self.assertGreater(reply.bounding_box()['width'], 80)
        self.assertLess(reply.bounding_box()['height'], 65)
        self.assertTrue(self.page.locator("#article-100 a.reply").is_hidden())
        self.page.keyboard.press("Escape")
        self.assertFalse(menu.evaluate("node => node.open"))
        menu.locator("summary").click()
        self.page.locator("#article-100 .content").click(position={"x": 5, "y": 5})
        self.assertFalse(menu.evaluate("node => node.open"))
        menu.locator("summary").click()
        menu.get_by_role("button", name="Odpovědět").click()
        self.assertEqual(self.page.evaluate("window.fixtureReplyClicks"), 1)
        self.assertEqual(self.page.evaluate("window.fixtureSubmits"), 0)

    def test_native_inline_reply_stays_full_width_and_keeps_draft_outside_menu(self):
        self.page.locator("#article-100 .kiwoun-post-menu > summary").click()
        self.page.locator("#article-100 .kiwoun-post-menu").get_by_role("button", name="Odpovědět").click()
        editor = self.page.locator("#article-100 .actions.replyForm .post.content textarea")
        editor.wait_for()
        self.assertTrue(self.page.locator('#article-100 a.reply').evaluate('''link => {
            const actual = getComputedStyle(link);
            const other = getComputedStyle(document.querySelector('#kiwoun-compose'));
            return actual.backgroundImage === 'none' && Number.parseFloat(actual.borderRadius) > 0
                && actual.color === other.color;
        }'''))
        editor.fill("An unsent native inline reply")
        post = self.page.locator("#article-100").bounding_box()
        self.assertGreaterEqual(editor.bounding_box()["width"], post["width"] - 40)
        # The title contains a native navigation link. Click toolbar padding
        # so the hit target stays outside both the link and the reply editor.
        self.page.locator("#kiwoun-toolbar").click(position={"x": 2, "y": 2})
        self.assertTrue(editor.is_visible(), "Outside clicks must not hide an active native reply")
        self.assertEqual(editor.input_value(), "An unsent native inline reply")
        self.assertEqual(self.page.evaluate("window.fixtureSubmits"), 0)
        self.assertEqual(self.page.locator("form form").count(), 0)
        # The original handler still owns its native open/cancel lifecycle.
        self.page.locator("#article-100 a.reply").click()
        self.assertEqual(editor.count(), 0)
        self.assertEqual(self.page.evaluate("window.fixtureReplyClicks"), 2)

    def test_post_navigation_keeps_compact_board_at_native_action_url(self):
        action = "https://www.okoun.cz/postArticle.do"
        submitted = []
        # Both the form and its POST destination are fulfilled from authored HTML.
        # No live network request or real account write can leave this context.
        posting_fixture = FIXTURE.replace(
            "event.preventDefault(); window.fixtureSubmits++;",
            "window.fixtureSubmits++;")
        result_fixture = FIXTURE.replace(
            '<div class="main"><div class="yui-g">',
            '<div id="fixture-post-status" role="status">Fictional post accepted.</div>'
            '<div class="main"><div class="yui-g">', 1)
        self.page.route(TARGET, lambda route: route.fulfill(
            status=200, content_type="text/html; charset=utf-8", body=posting_fixture))
        def result(route):
            submitted.append(route.request.method)
            route.fulfill(status=200, content_type="text/html; charset=utf-8", body=result_fixture)
        self.page.route(action, result)
        self.page.goto(TARGET)
        self.page.locator("#kiwoun-compose").click()
        self.page.locator("#article-form-main textarea").fill("A fictional post for an isolated fixture")
        with self.page.expect_navigation(url=action):
            self.page.locator('#article-form-main button.submit:not([name="previewFlag"])').click()
        self.page.locator("#kiwoun-toolbar").wait_for()
        self.assertEqual(submitted, ["POST"])
        self.assertEqual(self.page.url, action, "Do not redirect or repeat the native result")
        self.assertTrue(self.page.locator("#fixture-post-status").is_visible())
        self.assertTrue(self.page.locator("#kiwoun-compose").is_visible())
        self.assertEqual(self.page.locator("#article-100 .kiwoun-post-header").count(), 1)
        self.assertAlmostEqual(self.page.locator("#article-100 .ico img").bounding_box()["width"], 28, delta=1)
        self.assertTrue(self.page.locator("#article-100 .actions").is_hidden())
        self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), 391)
        self.assertEqual(self.page.locator("form form").count(), 0)
        self.page.screenshot(path="/tmp/kiwoun-post-result-fixture.png", full_page=False)

    def test_drafts_restore_per_club_and_can_be_disabled(self):
        first = self.page.locator("#article-form-main textarea")
        title = self.page.locator("#article-form-main input[name=title]")
        self.page.locator("#kiwoun-compose").click()
        title.fill("Fixture draft title")
        first.fill("Fixture draft text")
        self.page.goto("https://www.okoun.cz/boards/other_fixture")
        self.page.locator("#kiwoun-compose").click()
        self.assertEqual(first.input_value(), "")
        first.fill("Draft from another club")
        self.page.goto(TARGET)
        self.page.wait_for_function("document.querySelector('#post-body')?.value === 'Fixture draft text'")
        self.assertEqual(title.input_value(), "Fixture draft title")
        def open_reply():
            self.page.locator("#article-100 .kiwoun-post-menu > summary").click()
            self.page.locator("#article-100 .kiwoun-post-menu").get_by_role("button", name="Odpovědět").click()

        open_reply()
        reply = self.page.locator("#article-100 .replyForm textarea")
        reply.fill("Fixture reply draft")
        self.page.reload()
        open_reply()
        self.page.wait_for_function("document.querySelector('#article-100 .replyForm textarea')?.value === 'Fixture reply draft'")
        self.page.locator("#kiwoun-compose").click()
        first.fill("Fixture draft text")
        self.open_settings()
        self.page.locator("#kiwoun-save-drafts").uncheck()
        self.page.get_by_text("Uloženo v tomto prohlížeči.").wait_for()
        self.assertEqual(first.input_value(), "Fixture draft text")
        self.page.reload()
        self.page.locator("#kiwoun-compose").click()
        self.assertEqual(first.input_value(), "")
        first.fill("Discard this draft")
        self.page.reload()
        self.page.locator("#kiwoun-compose").click()
        self.assertEqual(first.input_value(), "")

    def test_native_composer_has_no_avatar_gutter_and_wraps_tools(self):
        self.page.locator("#kiwoun-compose").click()
        editor = self.page.locator("#article-form-main textarea")
        editor.fill("A draft preserved while resizing the native composer")
        for width in (320, 390, 412):
            with self.subTest(width=width):
                self.page.set_viewport_size({"width": width, "height": 844})
                form = self.page.locator("#article-form-main").bounding_box()
                field = editor.bounding_box()
                self.assertAlmostEqual(field["x"], form["x"], delta=1)
                self.assertGreaterEqual(field["width"], form["width"] - 1)
                self.assertTrue(self.page.locator(".kiwoun-native-composer .post.content > .ico.user").is_hidden())
                self.assertNotEqual(self.page.locator(".kiwoun-native-composer .post.content").evaluate(
                    "node => getComputedStyle(node).backgroundColor"), "rgb(255, 193, 128)")
                self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), width + 1)
                for button in self.page.locator("#article-form-main button").all():
                    rect = button.bounding_box()
                    self.assertGreaterEqual(rect["x"], 0)
                    self.assertLessEqual(rect["x"] + rect["width"], width + 1)
        self.assertEqual(editor.input_value(), "A draft preserved while resizing the native composer")
        self.assertEqual(self.page.evaluate("window.fixtureSubmits"), 0)

    def test_native_markdown_edges_do_not_add_blank_space(self):
        content = self.page.locator("#article-101 > .content").bounding_box()
        paragraph = self.page.locator("#article-101 .markdown > p").bounding_box()
        self.assertAlmostEqual(content["y"], paragraph["y"], delta=1)
        self.assertAlmostEqual(content["height"], paragraph["height"], delta=1)

    def test_long_title_author_and_missing_avatar_at_narrow_width(self):
        self.page.set_viewport_size({"width": 320, "height": 844})
        self.page.locator("#kiwoun-club-title").evaluate("node => node.textContent = 'A very long synthetic club title '.repeat(6)")
        self.page.locator("#article-100 .meta .user").evaluate("node => node.textContent = 'LongSyntheticAuthorName'.repeat(8)")
        status = self.page.locator("#article-100 .meta > .descr")
        self.assertEqual(status.text_content(), "Fictional status phrase")
        self.assertTrue(status.is_hidden())
        self.assertTrue(self.page.locator("#article-100 .meta a.date").is_visible())
        self.page.locator("#article-100 > .content").evaluate("""node => {
            node.insertAdjacentHTML('beforeend', '<span class="descr">Post body description</span>');
        }""")
        self.assertTrue(self.page.get_by_text("Post body description", exact=True).is_visible())
        self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), 321)
        self.assertLessEqual(self.page.locator("#kiwoun-toolbar").bounding_box()["height"], 50)
        self.assertLessEqual(self.page.locator("#article-100 .kiwoun-post-header").bounding_box()["height"], 48)
        self.assertEqual(self.page.locator("#article-101 .kiwoun-post-header").count(), 1)
        self.assertEqual(self.page.locator("#article-101 .ico img").count(), 0)
        self.assertTrue(self.page.locator("#article-101 .content").is_visible())

    def test_native_inline_reply_quote_uses_compact_avatar_and_full_width(self):
        self.page.set_viewport_size({"width": 320, "height": 760})
        post = self.page.locator("#article-100")
        post.locator(":scope > .content").evaluate("""node => {
            node.insertAdjacentHTML('beforeend', `
              <style>
                .confirm.reply > .item > .ico.user { float:left; width:50px; height:50px; }
                .confirm.reply > .item > .meta { margin-left:64px; padding-right:229px; }
                .confirm.reply > .item > .content { padding-left:64px; }
              </style>
              <div class="confirm reply"><div class="item reset-f new">
                <div class="ico user"><img width="50" height="50" alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E"></div>
                <div class="meta"><span class="user">Synthetic reply author</span></div>
                <div class="content"><div class="markdown">Synthetic quoted reply</div></div>
              </div></div>`);
        }""")
        quote = post.locator(":scope > .content > .confirm.reply > .item")
        metrics = quote.evaluate("""node => {
            const rect = selector => node.querySelector(selector).getBoundingClientRect();
            const avatar = rect('.ico.user img'), meta = rect('.meta'), author = rect('.meta .user');
            const body = rect(':scope > .content');
            return {avatar: avatar.width, meta: meta.width, authorHeight: author.height,
                aligned: Math.abs(avatar.top + avatar.height / 2 - (meta.top + meta.height / 2)) < 1,
                body: body.width, quote: node.getBoundingClientRect().width,
                padding: getComputedStyle(node.querySelector(':scope > .content')).paddingLeft};
        }""")
        self.assertEqual(metrics["avatar"], 22)
        self.assertGreater(metrics["meta"], 120)
        self.assertLess(metrics["authorHeight"], 30)
        self.assertTrue(metrics["aligned"])
        self.assertAlmostEqual(metrics["body"], metrics["quote"], delta=1)
        self.assertEqual(metrics["padding"], "0px")
        self.assertEqual(post.locator(".kiwoun-post-header img").bounding_box()["width"], 28)
        self.assertTrue(quote.get_by_text("Synthetic quoted reply").is_visible())
        self.page.screenshot(path="/tmp/kiwoun-native-reply-320.png")

    def test_timestamp_toggle_updates_all_posts_and_preserves_permalinks(self):
        prague = ZoneInfo("Europe/Prague")
        now = datetime.now(timezone.utc)
        dates = [(now - age).astimezone(prague) for age in
                 (timedelta(minutes=7, seconds=15), timedelta(hours=8, minutes=15))]
        months = "ledna února března dubna května června července srpna září října listopadu prosince".split()
        raw = [f"{date.day}.{months[date.month - 1]} {date.year} {date:%H:%M:%S}" for date in dates]
        exact = [f"{date.day}.{date.month}.{date.year} {date:%H:%M}" for date in dates]
        fixture = FIXTURE.replace('>Today</a>', f'>{raw[0]}</a>').replace('>Yesterday</a>', f'>{raw[1]}</a>')
        fixture = fixture.replace('</head>', '''<style>.meta .permalink {max-width:106px !important}
            .meta button {width:82px !important}</style></head>''')
        fixture = fixture.replace('<span class="permalink">', '<a class="hpdescr" href="/appeal">Custom appeal</a><span class="permalink">')
        fixture = fixture.replace('A readable post', '<a class="hpdescr" href="/body-link">Regular post link</a> A readable post')
        fixture = fixture.replace('<a class="reply" href="?replyTo=100">',
            '<a class="prev" href="#article-101">Parent</a><a class="reply" href="?replyTo=100">')
        self.page.route(TARGET, lambda route: route.fulfill(
            status=200, content_type="text/html; charset=utf-8", body=fixture))
        self.page.set_viewport_size({"width": 320, "height": 760})
        self.page.goto(TARGET)
        first = self.page.locator("#article-100 .kiwoun-post-header .kiwoun-timestamp")
        second = self.page.locator("#article-101 .kiwoun-post-header .kiwoun-timestamp")
        first.wait_for()
        self.assertIn("před 7 min", first.inner_text().replace("\xa0", " "))
        self.assertRegex(second.inner_text().replace("\xa0", " "), r"^před 8 h")
        permalink = self.page.locator("#article-100 .meta a.date")
        self.assertEqual(permalink.text_content(), raw[0])
        self.assertEqual(permalink.get_attribute("href"), "?p=100")
        self.assertEqual(first.get_attribute("title"), raw[0])
        self.assertTrue(self.page.locator("#article-100 .meta a.hpdescr").is_hidden())
        self.assertTrue(self.page.locator("#article-100 .meta .user a").is_visible())
        self.assertTrue(self.page.get_by_role("link", name="Regular post link").is_visible())
        self.page.locator("#article-100 .kiwoun-parent > summary").click()
        preview = self.page.locator("#article-100 .kiwoun-parent-heading .kiwoun-timestamp")
        preview.click()
        self.assertEqual([first.inner_text(), second.inner_text(), preview.inner_text()], [*exact, exact[1]])
        for label in (first, second, preview):
            width, available = label.evaluate("node => [node.scrollWidth, node.clientWidth]")
            self.assertLessEqual(width, available + 1, label.inner_text())
        self.assertEqual(self.page.url, TARGET)
        self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), 320)
        self.page.screenshot(path="/tmp/kiwoun-timestamps-320.png")
        self.page.reload()
        first.wait_for()
        self.page.wait_for_function("(text) => document.querySelector('.kiwoun-timestamp')?.textContent === text", arg=exact[0])
        self.assertEqual(second.inner_text(), exact[1])
        first.click()
        self.assertTrue(second.inner_text().startswith("před"))
        permalink.click()
        self.assertEqual(self.page.url, TARGET + "?p=100")

    def test_image_viewer_fits_zooms_pans_and_returns_to_original_post(self):
        thumbnail = "/viewer-thumbnail.svg"
        original = "/viewer-original.svg"
        fixture = FIXTURE.replace(
            'A readable post with a deliberately very long link:',
            f'<a href="{original}"><img src="{thumbnail}" alt="Linked landscape"></a>'
            f'<a href="/viewer-web-page"><img src="{thumbnail}" alt="Image linked to a web page"></a>'
            f'<img src="{original}" alt="Unlinked landscape">')
        self.page.route(TARGET, lambda route: route.fulfill(status=200, content_type="text/html", body=fixture))

        def serve_image(markup):
            return lambda route: route.fulfill(status=200, content_type="image/svg+xml", body=markup)

        for url, size in ((original, (1200, 900)), (thumbnail, (160, 120))):
            width, height = size
            svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}">'
                   '<rect width="100%" height="100%" fill="#568798"/><circle cx="50%" cy="50%" r="28%" fill="#dac989"/>'
                   '<path d="M0 0L1200 900" stroke="#132b30" stroke-width="18"/></svg>')
            self.page.route("**" + url, serve_image(svg))
        self.page.set_viewport_size({"width": 390, "height": 620})
        self.page.emulate_media(reduced_motion="reduce")
        self.page.goto(TARGET)
        self.open_settings()
        self.page.locator("#kiwoun-lightbox").check()
        self.page.locator("#kiwoun-menu-close").click()
        pic = self.page.get_by_role("img", name="Linked landscape", exact=True)
        pic.scroll_into_view_if_needed()
        location = self.page.evaluate("({url: location.href, scroll: scrollY, history: history.length})")
        pic.click()
        viewer = self.page.get_by_role("dialog", name="Prohlížeč obrázku")
        image = viewer.get_by_role("img", name="Linked landscape")
        image.wait_for()
        self.page.wait_for_function("Math.abs(document.querySelector('.kiwoun-image-stage img').getBoundingClientRect().width - 390) < 1")
        self.assertEqual(viewer.get_by_role("link", name="Otevřít původní obrázek").get_attribute("href"),
                         "https://www.okoun.cz" + original)
        self.page.screenshot(path="/tmp/kiwoun-viewer-fit-390.png")
        cdp = self.context.new_cdp_session(self.page)

        def touch(kind, *points):
            cdp.send("Input.dispatchTouchEvent", {
                "type": kind, "touchPoints": [
                    {"x": x, "y": y, "id": index} for index, (x, y) in enumerate(points)],
            })

        def double_tap():
            for _ in range(2):
                touch("touchStart", (195, 310))
                touch("touchEnd")

        try:
            cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 2})
            double_tap()
            self.page.wait_for_function("document.querySelector('.kiwoun-image-stage img').getBoundingClientRect().width > 1199")
            left = image.bounding_box()["x"]
            touch("touchStart", (195, 310))
            touch("touchMove", (135, 310))
            touch("touchEnd")
            self.page.wait_for_function("(start) => document.querySelector('.kiwoun-image-stage img').getBoundingClientRect().left < start - 40", arg=left)
            self.page.screenshot(path="/tmp/kiwoun-viewer-native-390.png")
            double_tap()
            self.page.wait_for_function("document.querySelector('.kiwoun-image-stage img').getBoundingClientRect().width < 391")
            touch("touchStart", (145, 310), (245, 310))
            touch("touchMove", (95, 310), (295, 310))
            touch("touchEnd")
            self.page.wait_for_function("document.querySelector('.kiwoun-image-stage img').getBoundingClientRect().width > 700")
        finally:
            cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": False})
            cdp.detach()
        self.page.keyboard.press("Escape")
        viewer.wait_for(state="detached")
        self.assertEqual(self.page.evaluate("({url: location.href, scroll: scrollY, history: history.length})"), location)
        self.assertTrue(pic.evaluate("node => document.activeElement === node.closest('a')"))
        unlinked = self.page.get_by_role("img", name="Unlinked landscape")
        self.assertEqual(unlinked.get_attribute("tabindex"), "0")
        unlinked.press("Enter")
        viewer.get_by_role("img", name="Unlinked landscape").wait_for()
        viewer.get_by_role("button", name="Zavřít obrázek").click()
        viewer.wait_for(state="detached")
        self.assertTrue(unlinked.evaluate("node => node === document.activeElement"))
        self.page.get_by_role("img", name="Image linked to a web page").click()
        self.assertEqual(self.page.url, "https://www.okoun.cz/viewer-web-page")
        self.assertEqual(viewer.count(), 0)

    def test_dictionary_recognizes_structure_without_exposing_private_content(self):
        # Content scripts run in an isolated world. Evaluate the same read-only
        # dictionary in this synthetic page solely to check its public helpers.
        self.page.add_script_tag(path=str(ROOT / "okounguts.js"))
        result = self.page.evaluate("""() => {
            const guts = window.Okounguts;
            const posts = guts.allPosts();
            const first = guts.postParts(posts[0]);
            const second = guts.postParts(posts[1]);
            return {
                route: guts.route(), inspection: guts.inspect(),
                unread: guts.unreadPosts().length,
                first: {id: first.id, unread: first.unread, body: !!first.body, author: !!first.author, reply: !!first.reply},
                second: {id: second.id, unread: second.unread},
                invalid: guts.postParts(document.querySelector('.head')),
                composer: guts.composerParts().ready
            };
        }""")
        self.assertEqual(result["route"]["type"], "board")
        self.assertEqual(result["route"]["boardId"], "nepotrebny_pokus")
        self.assertEqual(result["first"], {"id": "100", "unread": True, "body": True, "author": True, "reply": True})
        self.assertEqual(result["second"], {"id": "101", "unread": False})
        self.assertEqual(result["unread"], 1)
        self.assertTrue(result["composer"])
        self.assertIsNone(result["invalid"])
        inspection = json.dumps(result["inspection"])
        self.assertNotIn("Fixture writer", inspection)
        self.assertNotIn("Test board", inspection)

    def test_dictionary_maps_native_tools_and_favorites_without_mutating_them(self):
        self.page.add_script_tag(path=str(ROOT / "okounguts.js"))
        result = self.page.evaluate("""() => {
            const guts = window.Okounguts;
            const doc = new DOMParser().parseFromString(`
              <body class="board myboards">
              <div class="head"><form class="search"><input name="keyword"></form></div>
              <div class="main"><div class="col"><div class="search"><form id="local">
                <input name="searchedStrings"><input name="searchedUsers"></form></div></div></div>
              <div class="welcome expcol col"><form class="expcol"><button>Toggle</button></form></div>
              <div class="item" id="article-42"><h3 class="title">Subject</h3>
                <div class="content"><span class="title">Unrelated nested title</span></div>
                <div class="ignored-body"></div><div class="actions"><a class="reply">Reply</a></div></div>
              <div class="item"><a class="name" href="/boards/outside">Outside</a></div>
              <form action="/markFavouriteBoards.do"><h3>Group</h3>
                <div class="item"><a class="name" href="/boards/fixture">Club</a>
                  <b><a href="/boards/fixture?unread">3</a></b><span class="date">Date</span>
                  <p class="descr">Description</p><input type="checkbox" name="boardId"></div>
                <div class="item">Not a club row</div></form></body>`, 'text/html');
            doc.querySelector('#article-42').classList.add('hilited', 'ignored');
            for (const input of doc.querySelectorAll('input')) {
                Object.defineProperty(input, 'value', {get() {throw Error('Must not read values');}});
            }
            const before = doc.documentElement.outerHTML;
            const tools = guts.boardToolsParts(doc);
            const favs = guts.favoritesParts(doc);
            const row = favs.rows[0];
            const post = guts.postParts(doc.querySelector('#article-42'));
            return {
                localSearch: tools.search.id === 'local' && !!tools.words && !!tools.authors,
                nativeWelcomeForm: tools.welcomeToggleForm === doc.querySelector('.welcome form'),
                rowCount: favs.rows.length, groupCount: favs.groups.length,
                distinctUnread: row.board !== row.unread && row.unread.parentElement.tagName === 'B',
                rowFields: !!row.date && !!row.description && !!row.selection,
                formScope: guts.favoritesParts(favs.form).rows.length,
                invalidRow: guts.favoriteParts(doc.querySelector('#article-42')),
                state: [post.unread, post.highlighted, post.ignored],
                directTitle: post.title === doc.querySelector('#article-42 > .title'),
                ignoredBody: !!post.ignoredBody,
                unchanged: before === doc.documentElement.outerHTML,
                empty: guts.favoritesParts(new DOMParser().parseFromString('', 'text/html')).rows.length
            };
        }""")
        self.assertEqual(result, {
            "localSearch": True, "nativeWelcomeForm": True,
            "rowCount": 1, "groupCount": 1, "distinctUnread": True,
            "rowFields": True, "formScope": 1, "invalidRow": None,
            "state": [False, True, True], "directTitle": True,
            "ignoredBody": True, "unchanged": True, "empty": 0,
        })

    def test_early_styling_does_not_wait_for_slow_resources(self):
        page = self.context.new_page()
        try:
            slow_fixture = FIXTURE.replace("</body>", '<img src="https://slow.example.test/image.png"></body>')
            page.route(TARGET, lambda route: route.fulfill(
                status=200, content_type="text/html", body=slow_fixture))
            # An image request left unanswered keeps document.readyState at interactive.
            pending = []
            page.route("https://slow.example.test/**", lambda route: pending.append(route))
            page.goto(TARGET, wait_until="domcontentloaded")
            page.locator("#kiwoun-toolbar").wait_for()
            self.assertNotEqual(page.evaluate("document.readyState"), "complete")
            self.assertGreaterEqual(page.locator(".item .content").first.evaluate(
                "el => parseFloat(getComputedStyle(el).fontSize)"), 18)
            for route in pending:
                route.abort()
        finally:
            page.close()

    def test_startup_holds_only_the_header_and_reveals_one_layout(self):
        for timeout in (False, True):
            with self.subTest(timeout=timeout):
                page = self.context.new_page()
                try:
                    script_url = "https://slow.example.test/end.js"
                    fixture = FIXTURE.replace("</body>", f'<script src="{script_url}"></script></body>')
                    fixture = fixture.replace('<div class="head">', '<div id="masthead-wrapper"><div class="head">', 1).replace(
                        '<div class="main">', '</div><div class="main">', 1)
                    page.route(TARGET, lambda route: route.fulfill(status=200, content_type="text/html", body=fixture))
                    scripts = []
                    page.route(script_url, lambda route: scripts.append(route))
                    page.goto(TARGET, wait_until="commit")
                    page.wait_for_function("document.querySelector('#article-101 > .content') !== null")
                    header = page.locator("#masthead-wrapper > .head")
                    self.assertEqual(page.evaluate("document.readyState"), "loading")
                    self.assertTrue(header.is_hidden())
                    for selector in (".main h2", ".main .ctx", ".main .settings", ".main .welcome"):
                        self.assertTrue(page.locator(selector).first.is_hidden())
                    self.assertEqual(header.evaluate("node => node.getBoundingClientRect().height"), 48)
                    self.assertTrue(page.locator("#article-101 > .content").is_visible())
                    self.assertEqual(page.locator("#kiwoun-toolbar").count(), 0)
                    if timeout:
                        page.wait_for_timeout(1700)
                        self.assertTrue(header.is_hidden())
                    scripts[0].fulfill(status=200, content_type="text/javascript", body="")
                    page.wait_for_load_state("domcontentloaded")
                    page.locator("#kiwoun-toolbar").wait_for()
                    self.assertEqual(header.count(), 0)
                finally:
                    page.close()

    def test_favorites_layout_retains_native_account_controls(self):
        fixture = (ROOT / "tests/fixtures/favorites.html").read_text()
        for path in ("/favourites.jsp", "/fav/topics", "/site-section"):
            url = "https://www.okoun.cz" + path
            self.page.route(url, lambda route: route.fulfill(
                status=200, content_type="text/html", body=fixture.replace('class="myboards"', '')))
            self.page.goto(url)
            self.page.locator("#kiwoun-toolbar[data-page=site]").wait_for()
            self.assertEqual(self.page.locator("#kiwoun-toolbar h1 a").get_attribute("href"), "/")
        for width in (320, 390, 412):
            self.page.set_viewport_size({"width": width, "height": 844})
            self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), width + 1)
        self.assertEqual(self.page.locator("form[action='/markFavouriteBoards.do']").count(), 1)
        self.assertEqual(self.page.locator("form[action='/markFavouriteBoards.do'] input[type=checkbox]").count(), 1)
        self.assertEqual(self.page.locator("a.name").get_attribute("href"), "/boards/synthetic")
        self.assertFalse(self.page.locator("form[action='/markFavouriteBoards.do'] input[type=checkbox]").is_checked())
        fallback = "https://www.okoun.cz/site-section-without-logo"
        self.page.route(fallback, lambda route: route.fulfill(
            status=200, content_type="text/html", body=fixture.replace('<h1><a href="/">Okoun</a></h1>', '')))
        self.page.goto(fallback)
        self.page.locator("#kiwoun-toggle").wait_for()
        self.assertEqual(self.page.locator("#kiwoun-toolbar").count(), 0)
        self.assertTrue(self.page.locator(".head .menu form").is_visible())

    def test_plain_home_opens_without_extension_assets(self):
        self.open_settings()
        self.assertEqual(self.page.locator("#kiwoun-compact-header").count(), 0)
        with self.page.expect_popup() as popup:
            self.page.get_by_role("link", name="Otevřít původní Okoun v nové kartě").click()
        plain = popup.value
        try:
            plain.wait_for_load_state("domcontentloaded")
            self.assertTrue(plain.url.endswith("/?kiwoun=off"))
            self.assertEqual(plain.locator("#kiwoun-toolbar").count(), 0)
            self.assertEqual(plain.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--kiwoun-header-height')"), "")
            self.assertTrue(plain.locator("#body > .head").is_visible())
        finally:
            plain.close()

    def test_home_toolbar_and_directory_reflow_with_one_search_form(self):
        home = "https://www.okoun.cz/"
        header = FIXTURE.split('<div class="head">', 1)[1].split('<div class="main">', 1)[0]
        fixture = f"""<!doctype html><meta charset="utf-8"><title>Okoun homepage fixture</title>
        <div id="body"><div class="head">{header}<main class="main">
          <p id="welcome">Vítejte</p>
          <section id="active"><h3>Aktuální diskuse</h3><a href="/boards/synthetic">Synthetic club</a></section>
          <section id="recent"><h3>Nové kluby</h3><a href="/boards/new">New club</a></section>
          <section id="topics"><h3>Témata</h3><a href="/topics">Topics</a></section>
        </main></div>"""
        self.page.route(home, lambda route: route.fulfill(status=200, content_type="text/html", body=fixture))
        self.page.goto(home)
        self.page.locator('#kiwoun-toolbar').wait_for()
        self.open_settings()
        font = self.page.locator("#kiwoun-font-exact")
        font.fill("13")
        font.press("Enter")
        self.page.locator("#kiwoun-menu-close").click()
        self.assertTrue(self.page.locator('#welcome').is_visible())
        self.assertEqual(self.page.locator('#kiwoun-toolbar h1 a').get_attribute('href'), '/')
        self.assertEqual(self.page.locator('#kiwoun-compose').count(), 0)
        active = self.page.locator('#active')
        recent = self.page.locator('#recent')
        search = self.page.locator('.head form.search input')
        desktop = self.page.locator('#kiwoun-desktop-search')
        for width in (374, 768, 1280):
            self.page.set_viewport_size({"width": width, "height": 800})
            self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), width)
            self.assertLessEqual(self.page.locator('#kiwoun-toolbar').bounding_box()['height'], 50)
            if width == 1280:
                self.assertGreater(recent.bounding_box()['x'], active.bounding_box()['x'])
            else:
                self.assertGreater(recent.bounding_box()['y'], active.bounding_box()['y'])
            self.assertEqual(desktop.is_visible(), width >= 700)
        desktop.click()
        self.assertTrue(search.evaluate('node => node === document.activeElement'))
        search.fill('Synthetic club')
        panel = self.page.locator('#kiwoun-overflow-panel').bounding_box()
        button = desktop.bounding_box()
        self.assertAlmostEqual(panel['x'] + panel['width'], button['x'] + button['width'], delta=2)
        self.page.keyboard.press('Escape')
        self.assertTrue(desktop.evaluate('node => node === document.activeElement'))
        self.page.set_viewport_size({"width": 374, "height": 800})
        self.open_menu_row("Hledat kluby")
        self.assertEqual(search.input_value(), 'Synthetic club')
        self.assertEqual(search.evaluate("node => node.form.getAttribute('action')"), "/search.jsp")
        self.assertEqual(self.page.locator('.head form.search').count(), 1)


if __name__ == "__main__":
    unittest.main()
