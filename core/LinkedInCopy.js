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
 */
export class LinkedInCopy {
  /**
   * Every field, by the name of the form that holds it, in the order LinkedIn shows them.
   * @param {object} profile - The profile, as `profiles/general/en.json` holds it
   * @returns {Record<string, string>} Each field's text
   */
  static fields(profile) {
    const roles = (profile.relevant_experience ?? []).map((role) => [
      `Experience: ${role.company}`,
      lines(
        `Title: ${role.title}`,
        `Dates: ${role.period}`,
        `Location: ${role.location ?? ''}`,
        '',
        LinkedInCopy.description(role)
      )
    ]);
    const projects = (profile.projects ?? []).map((project) => [
      `Project: ${project.name}`,
      lines(project.url && `Address: ${project.url}`, project.note, bullets(project.highlights))
    ]);
    const education = (profile.education ?? []).map((degree) => [
      `Education: ${degree.school}`,
      lines(
        `Degree: ${degree.degree}`,
        `Dates: ${degree.period ?? ''}`,
        degree.credits && `${degree.credits} ECTS`
      )
    ]);
    const certifications = (profile.certifications ?? []).map(
      (item) => `${item.name}${certificationLine(item).join('')}`
    );
    return Object.fromEntries(
      [
        ['Headline', LinkedInCopy.headline(profile)],
        ['About', LinkedInCopy.about(profile)],
        ...roles,
        ...projects,
        ...education,
        ['Certifications', certifications.join('\n')],
        [
          'Skills',
          (profile.skills ?? []).flatMap((group) => group.items.map(({ name }) => name)).join('\n')
        ],
        [
          'Languages',
          (profile.languages ?? []).map(({ name, level }) => `${name}: ${level}`).join('\n')
        ]
      ].filter(([, text]) => text)
    );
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
   * @returns {string[]} Each one, with its length and its limit
   */
  static overLimit(profile) {
    const measured = [
      ['Headline', LinkedInCopy.headline(profile), LIMITS.headline],
      ['About', LinkedInCopy.about(profile), LIMITS.about],
      ...(profile.relevant_experience ?? []).map((role) => [
        `Experience: ${role.company}`,
        LinkedInCopy.description(role),
        LIMITS.description
      ])
    ];
    return measured
      .filter(([, text, limit]) => text.length > limit)
      .map(
        ([name, text, limit]) => `${name}: ${text.length} characters, and LinkedIn takes ${limit}`
      );
  }

  /**
   * What to do on LinkedIn so that it says what the CV says.
   * @param {Record<string, string>} fields - What the CV says now
   * @param {Record<string, string>} pasted - What was last pasted into LinkedIn
   * @returns {{ name: string, action: 'add'|'update'|'remove', text: string, before: string }[]} One step for each
   *   field that differs, and none when nothing does
   */
  static changes(fields, pasted) {
    const written = Object.entries(fields)
      .filter(([name, text]) => pasted[name] !== text)
      .map(([name, text]) => ({
        name,
        action: name in pasted ? 'update' : 'add',
        text,
        before: pasted[name] ?? ''
      }));
    const gone = Object.keys(pasted)
      .filter((name) => !(name in fields))
      .map((name) => ({ name, action: 'remove', text: '', before: pasted[name] }));
    return [...written, ...gone];
  }
}
