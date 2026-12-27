import { ProjectsRenderer } from '../renderers/ProjectsRenderer.js';

const page = () => {
  document.body.innerHTML = '<section class="projects-section"><div id="projects"></div></section>';
  return document.getElementById('projects');
};

describe('ProjectsRenderer', () => {
  test('writes each project as its linked name, its note and what it says', () => {
    const container = page();
    new ProjectsRenderer().render(document, {
      projects: [
        { name: 'Ada', note: 'open source', url: 'https://example.com/', highlights: ['One <b>.'] }
      ]
    });

    const link = container.querySelector('h4 a');
    expect(link.textContent).toBe('Ada');
    expect(link.href).toBe('https://example.com/');
    expect(container.querySelector('.project-note').textContent).toBe('open source');
    expect([...container.querySelectorAll('li')].map((item) => item.textContent)).toEqual([
      'One <b>.'
    ]);
  });

  test('a project with only a name prints no empty note or list', () => {
    const container = page();
    new ProjectsRenderer().render(document, { projects: [{ name: 'Ada' }] });

    expect(container.querySelector('a')).toBeNull();
    expect(container.querySelector('.project-note')).toBeNull();
    expect(container.querySelector('ul')).toBeNull();
  });

  test('hides its section when the profile has none', () => {
    const container = page();
    new ProjectsRenderer().render(document, { projects: [] });

    expect(container.closest('section').hidden).toBe(true);
  });
});
