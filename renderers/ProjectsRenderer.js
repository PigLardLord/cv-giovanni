import { BaseRenderer } from './BaseRenderer.js';
import { holdSeparators } from './inlineSeparator.js';

/** The projects the candidate runs outside a role. Hidden when the profile has none. */
export class ProjectsRenderer extends BaseRenderer {
  render(root, data) {
    const container = this.getElement(root, 'projects');
    if (!container) return;

    const projects = Array.isArray(data?.projects) ? data.projects.filter(Boolean) : [];
    this.setSectionVisibility(container, projects.length > 0);
    if (projects.length === 0) return;

    this.renderItems(container, projects, (project) => this.createProject(root, project));
  }

  createProject(root, project) {
    const entry = this.createElement(root, 'div', 'job-entry');
    const header = this.createElement(root, 'h4', 'job-header');
    const name = this.createElement(root, 'span', 'job-title', String(project.name ?? ''));
    const link = project.url ? this.createLink(root, project.url, '') : null;
    if (link) link.appendChild(name);
    header.appendChild(link || name);
    entry.appendChild(header);
    if (project.note)
      entry.appendChild(
        this.appendPieces(
          root,
          this.createElement(root, 'div', 'project-note'),
          holdSeparators(root, project.note)
        )
      );
    const list = this.createElement(root, 'ul', 'job-highlights');
    (project.highlights ?? []).forEach((highlight) =>
      list.appendChild(this.setProse(root, this.createElement(root, 'li'), highlight))
    );
    if (list.childNodes.length > 0) entry.appendChild(list);
    return entry;
  }
}
