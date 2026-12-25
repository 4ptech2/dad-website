// Proves that a deleted list can be brought back. It makes a database just for this, adds made-up people, deletes
// everything, goes back to the moment before, and compares. It never touches the real list.
import { deepStrictEqual } from 'node:assert';
import { readFileSync } from 'node:fs';
import { annotate } from './annotate.mjs';
import { create, d1, find, people, query } from './d1.mjs';

const name = 'meridian-nine-restore-test';

const cutShort = find(name);
if (cutShort) d1('delete', cutShort, '--force');
const id = create(name);
try {
  d1('migrations', 'apply', id, '--dir', 'migrations');
  query(id, readFileSync(people, 'utf8'));
  const before = everything();
  const { bookmark } = d1('time-travel', 'get-bookmark', id);

  query(id, Object.keys(before).map((table) => `DROP TABLE "${table}";`).join(' '));
  deepStrictEqual(everything(), {}, 'Deleting the made-up list did not work.');

  d1('time-travel', 'restore', id, '--bookmark', bookmark, '--force');
  deepStrictEqual(everything(), before, 'The list did not come back as it was.');

  const message = `All ${before.applications.length} made-up people are back, exactly as they were before the list was deleted.`;
  annotate(message, { level: 'notice', title: 'The restore test passed' });
  console.log(message);
} catch (error) {
  annotate(error.message, { title: 'The restore test failed' });
  console.error(error);
  process.exitCode = 1;
} finally {
  d1('delete', id, '--force');
}

/** Every row of every table, by the table's name. */
function everything() {
  // SQLite and Cloudflare keep a few tables of their own.
  const [tables] = query(id, "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' ORDER BY name");
  if (tables.length === 0) return {};
  const rows = query(id, tables.map(({ name }) => `SELECT * FROM "${name}" ORDER BY rowid;`).join(' '));
  return Object.fromEntries(tables.map(({ name }, i) => [name, rows[i]]));
}
