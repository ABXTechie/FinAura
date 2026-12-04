// The public demo never touches the database. The dataset is generated deterministically
// in memory, and visitor edits live only in the visitor's browser.
import { generateDemoData } from '../../../shared/seed/demo.js';
import { today } from '../utils/today.js';

let cache = { day: null, data: null };

export function getDemoData() {
  const d = today();
  if (cache.day !== d) cache = { day: d, data: generateDemoData(d) };
  return structuredClone(cache.data);
}
