import os
import unittest

from app import create_app


class ModelsEndpointTest(unittest.TestCase):
    def setUp(self):
        # preserve and clear AVAILABLE_MODELS for predictable behavior
        self._orig_available = os.environ.pop('AVAILABLE_MODELS', None)
        self.app = create_app()
        self.client = self.app.test_client()

    def tearDown(self):
        # restore environment
        if self._orig_available is not None:
            os.environ['AVAILABLE_MODELS'] = self._orig_available
        else:
            os.environ.pop('AVAILABLE_MODELS', None)

    def test_default_includes_claude(self):
        resp = self.client.get('/api/models')
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        ids = [m.get('id') for m in data]
        self.assertIn('claude-sonnet-3.5', ids)

    def test_env_merges_with_config(self):
        # Set AVAILABLE_MODELS to a value that would otherwise exclude configured models
        os.environ['AVAILABLE_MODELS'] = 'models/gemini-2.5-flash'
        app2 = create_app()
        client2 = app2.test_client()
        resp = client2.get('/api/models')
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        ids = [m.get('id') for m in data]
        # Both the env model and the configured Claude model should be present due to merge behavior
        self.assertIn('models/gemini-2.5-flash', ids)
        self.assertIn('claude-sonnet-3.5', ids)


if __name__ == '__main__':
    unittest.main()
