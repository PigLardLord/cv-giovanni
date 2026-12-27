/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import { LIMITS, LinkedInCopy } from '../core/LinkedInCopy.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const published = read('profiles/general/en.json');
const longer = read('copies/linkedin-longer.json');
const same = (text) => ({ cv: text, text });

const cv = {
  title: 'Engineer',
  subtitle: 'Swift',
  profile: 'Builds apps.',
  career_highlights: ['One app'],
  relevant_experience: [
    {
      title: 'Engineer',
      company: 'Acme',
      location: 'Pisa',
      period: 'May 2015 – August 2015',
      summary: 'Apps.',
      highlights: ['Built one.']
    }
  ],
  skills: [{ category: 'iOS', items: [{ name: 'Swift' }, { name: 'UIKit' }] }]
};

describe('the CV, as LinkedIn asks for it', () => {
  test('each field is written from the profile', () => {
    expect(LinkedInCopy.fields(cv)).toEqual({
      Headline: same('Engineer · Swift'),
      About: same('Builds apps.\n\n• One app'),
      'Experience: Acme': same(
        'Title: Engineer\nDates: May 2015 – August 2015\nLocation: Pisa\nApps.\n\n• Built one.'
      ),
      Skills: same('Swift\nUIKit')
    });
  });

  test('only what changed is left to paste', () => {
    const pasted = LinkedInCopy.fields(cv);
    expect(LinkedInCopy.changes(pasted, pasted)).toEqual([]);

    const edited = LinkedInCopy.fields({ ...cv, profile: 'Leads teams.' });
    expect(LinkedInCopy.changes(edited, pasted)).toEqual([
      { name: 'About', action: 'update', ...same('Leads teams.\n\n• One app') }
    ]);
  });

  test('a field never pasted is added, and one the CV dropped is removed', () => {
    const changes = LinkedInCopy.changes({ About: same('New') }, { 'Project: Old': same('Gone') });
    expect(changes.map(({ name, action }) => [name, action])).toEqual([
      ['About', 'add'],
      ['Project: Old', 'remove']
    ]);
  });

  test('a text LinkedIn would cut is named, with its length', () => {
    const long = { ...cv, title: 'x'.repeat(LIMITS.headline) };
    expect(LinkedInCopy.overLimit(cv)).toEqual([]);
    expect(LinkedInCopy.overLimit(long)).toEqual([
      'Headline: 228 characters, and LinkedIn takes 220'
    ]);
  });

  test("a longer text stands in for the CV's, under the CV's own title, dates and place", () => {
    const fields = LinkedInCopy.fields(cv, { 'Experience: Acme': 'Longer.', Skills: null });

    expect(fields['Experience: Acme'].text).toBe(
      'Title: Engineer\nDates: May 2015 – August 2015\nLocation: Pisa\nLonger.'
    );
    expect(fields).not.toHaveProperty('Skills');
  });

  test('a change to the CV under a longer text is listed for review, not lost', () => {
    const texts = { About: 'Longer.' };
    const pasted = LinkedInCopy.fields(cv, texts);
    const edited = LinkedInCopy.fields({ ...cv, profile: 'Leads teams.' }, texts);

    expect(LinkedInCopy.changes(edited, pasted)).toEqual([
      { name: 'About', action: 'review', cv: 'Leads teams.\n\n• One app', text: 'Longer.' }
    ]);
  });

  test('a longer text over the limit, or for no field of the CV, is named', () => {
    const texts = { About: 'x'.repeat(LIMITS.about + 1), 'Experience: Acmee': 'Longer.' };

    expect(LinkedInCopy.overLimit(cv, texts)).toEqual([
      'About: 2601 characters, and LinkedIn takes 2600'
    ]);
    expect(LinkedInCopy.strays(cv, texts)).toEqual(['Experience: Acmee']);
  });

  test('the published CV fits, and so do its longer texts, each of a field it has', () => {
    expect(LinkedInCopy.overLimit(published)).toEqual([]);
    expect(LinkedInCopy.overLimit(published, longer)).toEqual([]);
    expect(LinkedInCopy.strays(published, longer)).toEqual([]);
  });

  test('two entries never share a field, so none hides another', () => {
    const { relevant_experience: roles, projects, education } = published;
    const named = Object.keys(LinkedInCopy.fields(published)).filter((name) => name.includes(': '));
    expect(named).toHaveLength(roles.length + projects.length + education.length);
  });
});
