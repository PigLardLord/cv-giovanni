/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import { LIMITS, LinkedInCopy } from '../core/LinkedInCopy.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const published = read('profiles/general/en.json');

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
      Headline: 'Engineer · Swift',
      About: 'Builds apps.\n\n• One app',
      'Experience: Acme':
        'Title: Engineer\nDates: May 2015 – August 2015\nLocation: Pisa\nApps.\n\n• Built one.',
      Skills: 'Swift\nUIKit'
    });
  });

  test('only what changed is left to paste', () => {
    const pasted = LinkedInCopy.fields(cv);
    expect(LinkedInCopy.changes(pasted, pasted)).toEqual([]);

    const edited = LinkedInCopy.fields({ ...cv, profile: 'Leads teams.' });
    expect(LinkedInCopy.changes(edited, pasted)).toEqual([
      { name: 'About', action: 'update', text: 'Leads teams.\n\n• One app', before: pasted.About }
    ]);
  });

  test('a field never pasted is added, and one the CV dropped is removed', () => {
    const changes = LinkedInCopy.changes({ About: 'New' }, { 'Project: Old': 'Gone' });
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

  test('the published CV fits', () => {
    expect(LinkedInCopy.overLimit(published)).toEqual([]);
  });

  test('two entries never share a field, so none hides another', () => {
    const { relevant_experience: roles, projects, education } = published;
    const named = Object.keys(LinkedInCopy.fields(published)).filter((name) => name.includes(': '));
    expect(named).toHaveLength(roles.length + projects.length + education.length);
  });
});
