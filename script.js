import { CVApplication } from './core/CVApplication.js';
import { DataLoader } from './core/DataLoader.js';
import { RendererContainer } from './core/RendererContainer.js';
import { LocaleResolver } from './core/LocaleResolver.js';
import { I18nService } from './core/I18nService.js';
import { DocumentLocalizer } from './core/DocumentLocalizer.js';
import { ProfileResolver, printedLayout } from './core/ProfileResolver.js';
import { LayoutResolver } from './core/LayoutResolver.js';
import { CvFiles } from './core/CvFiles.js';
import { HeaderRenderer } from './renderers/HeaderRenderer.js';
import { ProfileRenderer } from './renderers/ProfileRenderer.js';
import { CareerHighlightsRenderer } from './renderers/CareerHighlightsRenderer.js';
import { ExperienceRenderer } from './renderers/ExperienceRenderer.js';
import { ProjectsRenderer } from './renderers/ProjectsRenderer.js';
import { EducationRenderer } from './renderers/EducationRenderer.js';
import { SkillsRenderer } from './renderers/SkillsRenderer.js';
import { LanguagesRenderer } from './renderers/LanguagesRenderer.js';
import { CertificationsRenderer } from './renderers/CertificationsRenderer.js';
import { SocialLinksRenderer } from './renderers/SocialLinksRenderer.js';
import { InterestsRenderer } from './renderers/InterestsRenderer.js';
import { SourceRenderer } from './renderers/SourceRenderer.js';
import { offerDownload } from './renderers/downloadLinks.js';

/**
 * Lets the page paint. style.css holds the first paint until the CV is in the page, because what the
 * browser would paint sooner — a layout not yet chosen, containers not yet filled or hidden — then
 * jumps (#74). Reading a size forces layout, so every face the page uses has started loading before
 * the wait for fonts begins, and a face swapped in afterwards moves nothing either.
 */
const reveal = async () => {
  void document.body.offsetHeight;
  await document.fonts.ready;
  document.body.dataset.rendered = '';
};

// The manifest first: a language nobody put in the address is taken only from those the profile is published
// in, so a German browser opening an English-only CV sees the CV, not an error (#103). A manifest that cannot
// be read is reported below, once the page has a language to report it in.
const profiles = new ProfileResolver();
const manifest = await profiles.loadManifest().catch((error) => error);
const resolver = new LocaleResolver();
const locale = resolver.resolve({
  search: location.search,
  stored: localStorage.getItem('cv-locale'),
  browserLanguages: navigator.languages,
  published: manifest instanceof Error ? null : profiles.publishedLocales(manifest, location.search)
});
const i18n = await new I18nService().initialize(locale);
const localizer = new DocumentLocalizer(i18n);
const layout = new LayoutResolver().resolve(location.search);
document.body.dataset.layout = layout;
document.querySelectorAll('[data-layout-link]').forEach((link) => {
  const targetLayout = link.dataset.layoutLink;
  const labelKey = `layouts.${targetLayout}`;
  const translatedLabel = i18n.t(labelKey);
  if (translatedLabel !== labelKey) link.textContent = translatedLabel;
  link.removeAttribute('data-i18n');
  const url = new URL(location.href);
  url.searchParams.set('layout', targetLayout);
  link.href = url.href;
  if (targetLayout === layout) {
    link.setAttribute('aria-current', 'page');
  }
});
document.querySelectorAll('[data-i18n^="actions."]').forEach((element) => {
  const key = element.dataset.i18n;
  const translatedLabel = i18n.t(key);
  if (translatedLabel !== key) element.textContent = translatedLabel;
  element.removeAttribute('data-i18n');
});
let profileSelection;
try {
  if (manifest instanceof Error) throw manifest;
  profileSelection = profiles.resolve(manifest, { search: location.search, locale });
} catch (error) {
  localizer.apply(document);
  new CVApplication(undefined, undefined, localizer, i18n).handleError(document, error);
  await reveal();
  throw error;
}
const app = new CVApplication(
  new DataLoader(profileSelection.dataUrl),
  new RendererContainer(),
  localizer,
  i18n
);

// Register all renderers
app.registerRenderer('header', new HeaderRenderer(i18n));
app.registerRenderer('socialLinks', new SocialLinksRenderer());
app.registerRenderer('profile', new ProfileRenderer());
app.registerRenderer('careerHighlights', new CareerHighlightsRenderer());
app.registerRenderer('experience', new ExperienceRenderer(i18n));
app.registerRenderer('projects', new ProjectsRenderer());
app.registerRenderer('education', new EducationRenderer(i18n));
app.registerRenderer('certifications', new CertificationsRenderer());
app.registerRenderer('skills', new SkillsRenderer());
app.registerRenderer('languages', new LanguagesRenderer());
app.registerRenderer('interests', new InterestsRenderer());
app.registerRenderer('source', new SourceRenderer(i18n));

// Start application
const currentData = await app.initialize(document);
const cvFiles = new CvFiles();
// Every layout offers the one PDF, Technical Profile's (#231, #361): Nerd Mode is a view of the same CV, and prints
// nothing of its own. A manifest that names no printed layout offers no download rather than a wrong one.
const printed = (() => {
  try {
    return manifest instanceof Error ? null : printedLayout(manifest);
  } catch {
    return null;
  }
})();
const pdfOptions = { profile: profileSelection.profile, locale, layout: printed };
if (document.querySelector('[data-download-pdf]') && printed) {
  const released = await fetch('generated/manifest.json')
    .then((response) => (response.ok ? response.json() : null))
    .then((manifest) => manifest?.released)
    .catch(() => null);
  // No file for this profile, locale and layout: a hidden button beats one that 404s.
  offerDownload(
    document,
    cvFiles.isAvailable(released, currentData, pdfOptions)
      ? {
          href: cvFiles.filePath(currentData, pdfOptions),
          filename: cvFiles.downloadName(currentData)
        }
      : null
  );
}
await reveal();

window.cvApp = app;
window.cvI18n = i18n;
window.cvSelection = profileSelection;
window.cvLayout = layout;
window.cvFiles = cvFiles;
