/* Loads every lazy page, so a test that renders the app draws a page at once. */
import { loadPages } from '../components/pages.js';

await loadPages();
