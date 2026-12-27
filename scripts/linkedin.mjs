import { readFile, writeFile } from 'node:fs/promises';
import { LinkedInCopy } from '../core/LinkedInCopy.js';

/**
 * Says what to paste into LinkedIn so that it says what the CV says, and nothing else.
 *
 *   npm run linkedin                    the fields that changed since they were last pasted, as Markdown
 *   npm run linkedin -- --done          every field is pasted: remember it
 *   npm run linkedin -- --done "About"  this field is pasted: remember it alone
 *
 * It never opens LinkedIn: its terms forbid tools that write to it. What was pasted is remembered in
 * copies/linkedin.json, which is committed, so any machine and CI's summary agree on what is left.
 */
const root = new URL('../', import.meta.url);
const memory = new URL('copies/linkedin.json', root);
const profile = JSON.parse(await readFile(new URL('profiles/general/en.json', root)));
const pasted = JSON.parse(await readFile(memory));
const fields = LinkedInCopy.fields(profile);

const [flag, name, ...rest] = process.argv.slice(2);
if ((flag && flag !== '--done') || rest.length) {
  console.error('linkedin: use it alone, with --done, or with --done "<field>".');
  process.exit(2);
}

if (flag === '--done') {
  if (name && !(name in fields) && !(name in pasted)) {
    console.error(
      `linkedin: no field is named "${name}". The fields: ${Object.keys(fields).join(', ')}.`
    );
    process.exit(2);
  }
  const next = name ? { ...pasted, [name]: fields[name] } : fields;
  await writeFile(memory, `${JSON.stringify(next, null, 2)}\n`);
  console.log(name ? `Remembered: ${name}.` : 'Remembered: every field.');
} else {
  const changes = LinkedInCopy.changes(fields, pasted);
  if (changes.length === 0) {
    console.log('LinkedIn says what the CV says: nothing to paste.');
  } else {
    console.log(`# LinkedIn: ${changes.length} to paste\n`);
    for (const { name: field, action, text } of changes) {
      console.log(`## ${field} (${action})\n`);
      if (text) console.log(`\`\`\`text\n${text}\n\`\`\`\n`);
    }
  }
}
