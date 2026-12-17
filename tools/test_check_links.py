"""Checks for the site page set of the link checker."""

import contextlib
import io
import tempfile
import unittest
from pathlib import Path

from check_links import Checker


def page(title, *body):
    return "\n".join(["---", f'description: "{title}"', "---", "", f"# {title}", "", *body]) + "\n"


class PageSetTests(unittest.TestCase):
    def run_checker(self, extra=None):
        """Run the checker on a small book and return its failures."""
        files = {
            "SUMMARY.md": "# Summary\n\n* [Home](README.md)\n* [Page](page.md)\n",
            "README.md": page("Home"),
            "page.md": page("Page"),
            "CONTRIBUTING.md": "# Contributing\n\nSee the [home page](README.md).\n",
        }
        files.update(extra or {})
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for rel, text in files.items():
                (root / rel).parent.mkdir(parents=True, exist_ok=True)
                (root / rel).write_text(text, encoding="utf-8")
            checker = Checker(root)
            with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                checker.run()
            return checker.failures

    def test_clean_book_passes(self):
        self.assertEqual(self.run_checker(), [])

    def test_starter_is_not_a_page_but_its_links_are_checked(self):
        failures = self.run_checker({"examples/framework/README.md": "[Missing](missing.yml)"})
        self.assertEqual(failures, ["examples/framework/README.md:1: link target does not exist: missing.yml"])

    def test_unlisted_site_page_is_an_orphan(self):
        failures = self.run_checker({"extra.md": page("Extra")})
        self.assertEqual(failures, ["extra.md: page is not listed in SUMMARY.md (orphan)"])

    def test_contributing_is_not_a_site_page(self):
        failures = self.run_checker()
        self.assertFalse([f for f in failures if f.startswith("CONTRIBUTING.md")])

    def test_contributing_links_are_still_checked(self):
        failures = self.run_checker({"CONTRIBUTING.md": "# Contributing\n\n[Gone](gone.md)\n"})
        self.assertEqual(failures, ["CONTRIBUTING.md:3: link target does not exist: gone.md"])

    def test_site_page_must_not_link_to_contributing(self):
        failures = self.run_checker({"page.md": page("Page", "Read [CONTRIBUTING](CONTRIBUTING.md).")})
        self.assertEqual(len(failures), 1)
        self.assertTrue(failures[0].startswith("page.md:7: "), failures[0])
        self.assertIn("CONTRIBUTING.md", failures[0])
        self.assertIn("not published", failures[0])


if __name__ == "__main__":
    unittest.main()
