import { certificationLine } from '../domain/EntryLines.js';

/**
 * LinkedIn's own limits, in characters. A text over its limit is cut by the form it is pasted into, so it is refused
 * here first.
 */
export const LIMITS = Object.freeze({ headline: 220, about: 2600, description: 2000 });

const lines = (...parts) => parts.filter(Boolean).join('\n');
const bullets = (items) => (items ?? []).map((item) => `• ${item}`).join('\n');

/**
 * The CV as LinkedIn asks for it: one text for each field of its forms, all of them read from the profile.
 *
 * LinkedIn forbids tools that write to it, so its copy of the CV is pasted by hand. What a tool can do is write the
 * texts, and say which of them changed since they were last pasted. Framework-free, no DOM.
 *
 * LinkedIn has room the printed CV does not. `longer` holds the texts written for it, by field; `null` keeps a field
 * off LinkedIn. A longer text cannot follow the CV by itself, so a change under it is reported for a person to read.
 */
export class LinkedInCopy {
  /**
   * Every field, by the name of the form that holds it, in the order LinkedIn shows them: `head` is what its small
   * boxes take, always the CV's; `body` is the text a longer one may stand in for.
   */
  static boxes(profile) {
    const roles = (profile.relevant_experience ?? []).map((role) => ({
      name: `Experience: ${role.company}`,
      head: lines(
        `Title: ${role.title}`,
        `Dates: ${role.period}`,
        `Location: ${role.location ?? ''}`
      ),
      body: LinkedInCopy.description(role),
      limit: LIMITS.description
    }));
    const projects = (profile.projects ?? []).map((project) => ({
      name: `Project: ${project.name}`,
      head: project.url && `Address: ${project.url}`,
      body: lines(project.note, bullets(project.highlights)),
      limit: LIMITS.description
    }));
    const education = (profile.education ?? []).map((degree) => ({
      name: `Education: ${degree.school}`,
      body: lines(
        `Degree: ${degree.degree}`,
        `Dates: ${degree.period ?? ''}`,
        degree.credits && `${degree.credits} ECTS`
      )
    }));
    const certifications = (profile.certifications ?? []).map(
      (item) => `${item.name}${certificationLine(item).join('')}`
    );
    const skills = (profile.skills ?? []).flatMap((group) => group.items.map(({ name }) => name));
    const languages = (profile.languages ?? []).map(({ name, level }) => `${name}: ${level}`);
    return [
      { name: 'Headline', body: LinkedInCopy.headline(profile), limit: LIMITS.headline },
      { name: 'About', body: LinkedInCopy.about(profile), limit: LIMITS.about },
      ...roles,
      ...projects,
      ...education,
      { name: 'Certifications', body: certifications.join('\n') },
      { name: 'Skills', body: skills.join('\n') },
      { name: 'Languages', body: languages.join('\n') }
    ].filter(({ head, body }) => head || body);
  }

  /**
   * @param {object} profile - The profile, as `profiles/general/en.json` holds it
   * @param {Record<string, string|null>} [longer] - The texts written for LinkedIn alone, by field
   * @returns {Record<string, { cv: string, text: string }>} What the CV says in each field, and what LinkedIn should
   */
  static fields(profile, longer = {}) {
    return Object.fromEntries(
      LinkedInCopy.boxes(profile)
        .filter(({ name }) => longer[name] !== null)
        .map(({ name, head, body }) => [
          name,
          { cv: lines(head, body), text: lines(head, longer[name] ?? body) }
        ])
    );
  }

  /** The longer texts that stand for no field of the CV: a name misspelt, or an entry the CV dropped. */
  static strays(profile, longer) {
    const names = new Set(LinkedInCopy.boxes(profile).map(({ name }) => name));
    return Object.keys(longer).filter((name) => !names.has(name));
  }

  static headline({ title, subtitle }) {
    return [title, subtitle].filter(Boolean).join(' · ');
  }

  static about({ profile, career_highlights: highlights }) {
    return [profile, bullets(highlights)].filter(Boolean).join('\n\n');
  }

  /** A role's description box: its summary, then its achievements. */
  static description({ summary, highlights }) {
    return [summary, bullets(highlights)].filter(Boolean).join('\n\n');
  }

  /**
   * The texts LinkedIn would cut.
   * @param {object} profile - The profile
   * @param {Record<string, string|null>} [longer] - The texts written for LinkedIn alone, by field
   * @returns {string[]} Each one, with its length and its limit
   */
  static overLimit(profile, longer = {}) {
    return LinkedInCopy.boxes(profile)
      .map(({ name, body, limit }) => ({ name, text: longer[name] ?? body, limit }))
      .filter(({ text, limit }) => limit && text.length > limit)
      .map(
        ({ name, text, limit }) => `${name}: ${text.length} characters, and LinkedIn takes ${limit}`
      );
  }

  /**
   * What to do on LinkedIn so that it says what the CV says.
   * @param {Record<string, { cv: string, text: string }>} fields - What the CV and LinkedIn should say now
   * @param {Record<string, { cv: string, text: string }>} pasted - The same, when each field was last pasted
   * @returns {{ name: string, action: 'add'|'update'|'review'|'remove', text: string, cv: string }[]} One step for
   *   each field that differs, and none when nothing does. `review` is a field whose longer text was left as it was
   *   while the CV changed under it: only a person can say whether it still holds.
   */
  static changes(fields, pasted) {
    const action = (name, { cv, text }) => {
      if (!(name in pasted)) return 'add';
      if (pasted[name].text !== text) return 'update';
      return pasted[name].cv === cv ? null : 'review';
    };
    const written = Object.entries(fields)
      .map(([name, field]) => ({ name, action: action(name, field), ...field }))
      .filter((step) => step.action);
    const gone = Object.keys(pasted)
      .filter((name) => !(name in fields))
      .map((name) => ({ name, action: 'remove', text: '', cv: '' }));
    return [...written, ...gone];
  }
}
