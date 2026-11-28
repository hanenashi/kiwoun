"""Isolated Chromium extension tests against self-authored classic DOM fixtures.

No live account, browser profile, gateway service, or private HTML is used.
Browser plugin not available; Playwright is the validation runtime.
"""
import json
import os
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile
import subprocess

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
        self.assertEqual(scripts[0]["js"], ["okounguts.js", "content.js"])
        self.assertTrue(scripts[0]["css"])
        for name in scripts[0]["js"] + scripts[0]["css"]:
            self.assertTrue((ROOT / name).is_file(), name)

    def test_archive_contains_only_extension_assets(self):
        subprocess.run(["python3", "scripts/package.py"], cwd=ROOT, check=True,
                       capture_output=True, text=True)
        version = json.loads((ROOT / "manifest.json").read_text())["version"]
        with ZipFile(ROOT / "dist" / f"kiwoun-{version}.zip") as archive:
            names = set(archive.namelist())
        self.assertIn("manifest.json", names)
        self.assertIn("content.js", names)
        self.assertIn("okounguts.js", names)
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
        self.page.goto(TARGET)
        self.page.locator("#kiwoun-toggle").wait_for()
        self.page.locator("#kiwoun-toggle").click()
        self.page.locator("#kiwoun-reset").click()
        self.page.locator("#kiwoun-close").click()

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

    def test_preferences_survive_page_reload_and_reset(self):
        self.page.locator("#kiwoun-toggle").click()
        self.page.locator("#kiwoun-font-size").select_option("22")
        self.page.locator("#kiwoun-theme").select_option("dark")
        self.page.wait_for_function("document.documentElement.dataset.kiwounTheme === 'dark'")
        self.page.reload()
        self.page.locator("#kiwoun-toggle").click()
        self.assertEqual(self.page.locator("#kiwoun-font-size").input_value(), "22")
        self.assertEqual(self.page.locator("#kiwoun-theme").input_value(), "dark")
        self.assertEqual(self.page.locator("html").get_attribute("data-kiwoun-theme"), "dark")
        self.page.locator("#kiwoun-reset").click()
        self.assertEqual(self.page.locator("#kiwoun-font-size").input_value(), "18")
        self.assertEqual(self.page.locator("#kiwoun-theme").input_value(), "light")
        self.page.keyboard.press("Escape")
        self.assertTrue(self.page.locator("#kiwoun-settings").is_hidden())
        self.assertEqual(self.page.locator("#kiwoun-toggle").get_attribute("aria-expanded"), "false")

    def test_native_links_forms_and_incremental_content_preserved(self):
        self.assertEqual(self.page.locator("#article-form-main").get_attribute("action"), "/postArticle.do")
        self.assertEqual(self.page.locator("#article-form-main").get_attribute("method"), "post")
        self.assertEqual(self.page.locator("#logout-form").get_attribute("action"), "/logout.do")
        self.assertEqual(self.page.locator("a.reply").first.get_attribute("href"), "?replyTo=100")
        self.open_disclosures_for("#article-form-main")
        if not self.page.locator("textarea[name=body]").is_visible():
            self.page.locator(".expbutton .hd a").click()
        self.page.locator("textarea[name=body]").fill("Unsubmitted local draft")
        self.page.evaluate("""() => {
            const post = document.createElement('div');
            post.className = 'item new';
            post.innerHTML = '<div class="meta">Fixture</div><div class="content">Late arriving post</div><div class="actions"><a class="reply" href="?replyTo=102">Reply</a></div>';
            document.querySelector('.articles').append(post);
        }""")
        self.assertEqual(self.page.locator("textarea[name=body]").input_value(), "Unsubmitted local draft")
        self.assertEqual(self.page.locator("a.reply").count(), 3)
        self.assertEqual(self.page.locator("#kiwoun-root").count(), 1)

    def open_disclosures_for(self, selector):
        self.page.locator(selector).first.evaluate("""node => {
            for (let parent = node.parentElement; parent; parent = parent.parentElement) {
                if (parent.tagName === 'DETAILS') parent.open = true;
            }
        }""")

    def test_board_reading_starts_in_first_portrait_screen(self):
        self.page.set_viewport_size({"width": 390, "height": 844})
        self.assertLessEqual(self.page.locator("#article-100").bounding_box()["y"], 400)
        self.assertEqual(self.page.locator("form form").count(), 0)
        self.assertEqual(self.page.locator("input[name=articleId]").evaluate("node => node.form.name"), "markArticlesForm")
        self.assertEqual(self.page.locator("form[name=markArticlesForm] .delete button").first.evaluate("node => node.form.name"), "markArticlesForm")
        for selector in (".head a[href='/favourites.jsp']", ".head a[href='/favourites.jsp?new=1']", "#kiwoun-toggle", ".expbutton .hd a", ".pager a"):
            control = self.page.locator(selector).first
            self.assertTrue(control.is_visible(), f"Essential navigation should be visible: {selector}")
            self.assertGreaterEqual(control.bounding_box()["height"], 24, selector)
        # Native actions remain discoverable through local disclosures. Opening
        # a disclosure must not submit logout, moderation, or posting forms.
        for selector in (
            ".head h1 a", ".head a[href='/favourites.jsp']",
            ".head a[href='/favourites.jsp?new=1']", ".head a[href='/messages.jsp']", ".head form.search button",
            "#logout-form button", ".expbutton .hd a",
            ".settings a", ".pager a",
        ):
            with self.subTest(selector=selector):
                self.open_disclosures_for(selector)
                control = self.page.locator(selector).first
                self.assertTrue(control.is_visible(), selector)
                self.assertGreaterEqual(control.bounding_box()["height"], 24, selector)
        self.assertEqual(self.page.locator("form form").count(), 0)
        self.assertEqual(self.page.url, TARGET)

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
            page.locator("#kiwoun-toggle").wait_for()
            self.assertNotEqual(page.evaluate("document.readyState"), "complete")
            self.assertGreaterEqual(page.locator(".item .content").first.evaluate(
                "el => parseFloat(getComputedStyle(el).fontSize)"), 18)
            for route in pending:
                route.abort()
        finally:
            page.close()

    def test_favorites_layout_retains_native_account_controls(self):
        fixture = (ROOT / "tests/fixtures/favorites.html").read_text()
        self.page.route("https://www.okoun.cz/favourites.jsp", lambda route: route.fulfill(
            status=200, content_type="text/html", body=fixture))
        self.page.goto("https://www.okoun.cz/favourites.jsp")
        self.page.locator("#kiwoun-toggle").wait_for()
        for width in (320, 390, 412):
            self.page.set_viewport_size({"width": width, "height": 844})
            self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), width + 1)
        self.assertEqual(self.page.locator("form[action='/markFavouriteBoards.do']").count(), 1)
        self.assertEqual(self.page.locator("input[type=checkbox]").count(), 1)
        self.assertEqual(self.page.locator("a.name").get_attribute("href"), "/boards/synthetic")
        self.assertFalse(self.page.locator("input[type=checkbox]").is_checked())


if __name__ == "__main__":
    unittest.main()
