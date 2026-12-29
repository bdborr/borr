import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class SearchFormTests(unittest.TestCase):
    def test_home_and_results_use_one_keyword_and_filter_form(self):
        results = (ROOT / 'app/search/page.tsx').read_text()
        home = (ROOT / 'components/HomeSearch.tsx').read_text()
        for page in (results, home):
            self.assertEqual(page.count('<PaperSearchForm'), 1)
            self.assertNotIn('<form ', page)
        form = (ROOT / 'components/PaperSearchForm.tsx').read_text()
        self.assertEqual(form.count('<form '), 1)
        for key in ['q','field','institution','yearFrom','yearTo','type','access','sort']:
            self.assertEqual(form.count(f'name="{key}"'), 1, key)
        self.assertNotIn('type="hidden" name="q"', form)
        self.assertNotIn('name="page"', form)

if __name__ == '__main__':
    unittest.main()
