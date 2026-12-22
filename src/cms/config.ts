import { SITE } from '../site.config';

export type CmsField = { name: string; label: string; widget: string; required?: boolean; [key: string]: unknown };

const opt = (f: CmsField): CmsField => ({ ...f, required: false });
const str = (name: string, label: string, extra: Partial<CmsField> = {}): CmsField => ({ name, label, widget: 'string', ...extra });
const text = (name: string, label: string, extra: Partial<CmsField> = {}): CmsField => ({ name, label, widget: 'text', ...extra });
const date = (name: string, label: string): CmsField => ({ name, label, widget: 'datetime', format: 'YYYY-MM-DD', time_format: false });
const image = (name: string, label: string): CmsField => opt({ name, label, widget: 'image' });
const list = (name: string, label: string, hint: string): CmsField => ({ name, label, widget: 'list', min: 1, hint });

const title = str('title', 'Title');
const tags = list('tags', 'Tags', 'Comma-separated, e.g. architecture, python');
const featured = opt({ name: 'featured', label: 'Featured on the home page', widget: 'boolean', default: false });
const draft = opt({ name: 'draft', label: 'Draft (untick to publish)', widget: 'boolean', default: true });
// Raw first: the rich-text editor cannot make tables and splits each row into its own paragraph.
const body = (label = 'Body'): CmsField => ({ name: 'body', label, widget: 'markdown', modes: ['raw', 'rich_text'] });
// Raw mode has no upload box, so body images are uploaded here and linked by file name.
const bodyImages = opt({
  name: 'bodyImages',
  label: 'Body images',
  widget: 'image',
  multiple: true,
  hint: 'Upload here, then write `![alt text](file-name.png "Optional caption")` in the body.',
});
const httpUrl = ['^https?://\\S+$', 'Must be a full URL starting with https://'];
const url = (name: string, label: string): CmsField => str(name, label, { pattern: httpUrl });

/** Uploaded media sits beside the entry file, referenced by a relative path Astro can optimise. */
const besideEntry = { media_folder: '', public_folder: '' };

/** You type the slug when creating an entry (it becomes the URL) and can rename it later. */
const editableSlug = { editable: true };

/** One folder per entry (<slug>/index.md); uploaded images are stored beside it. */
const folder = (name: string, label: string, label_singular: string, fields: CmsField[], slug: string | typeof editableSlug = '{{slug}}') => ({
  name,
  label,
  label_singular,
  folder: `src/content/${name}`,
  path: '{{slug}}/index',
  extension: 'md',
  format: 'frontmatter',
  create: true,
  slug,
  ...besideEntry,
  fields,
});

/** One file per series (<slug>.md). Its slug is the series part of each post's URL. */
const series = {
  name: 'series',
  label: 'Series',
  label_singular: 'Series',
  folder: 'src/content/series',
  path: '{{slug}}',
  extension: 'md',
  format: 'frontmatter',
  create: true,
  slug: editableSlug,
  ...besideEntry,
  fields: [title, text('description', 'Description', { hint: 'Shown at the top of the series page.' })],
};

type FolderCollection = ReturnType<typeof folder> | typeof series;
type FileCollection = {
  name: string;
  label: string;
  files: { name: string; label: string; file: string; media_folder: string; public_folder: string; fields: CmsField[] }[];
};

export const cmsConfig: {
  backend: { name: string; repo: string; branch: string; auth_methods: string[] };
  site_url: string;
  media_folder: string;
  public_folder: string;
  output: { omit_empty_optional_fields: boolean };
  collections: (FolderCollection | FileCollection)[];
} = {
  backend: { name: 'github', repo: `${SITE.owner}/${SITE.repo}`, branch: SITE.branch, auth_methods: ['token'] },
  site_url: `${SITE.url}${SITE.base.replace(/\/$/, '')}/`,
  media_folder: 'public/uploads',
  public_folder: `${SITE.base.replace(/\/$/, '')}/uploads`,
  output: { omit_empty_optional_fields: true },
  collections: [
    folder('writing', 'Writing', 'Post', [
      title,
      opt(str('subheading', 'Subheading', { hint: 'Optional line shown under the title.' })),
      text('description', 'Description', { hint: 'One or two sentences; shown on cards and in search previews.' }),
      date('date', 'Date'),
      opt(date('updated', 'Updated')),
      tags,
      image('cover', 'Cover image'),
      opt({ name: 'series', label: 'Series', widget: 'relation', collection: 'series', hint: 'Optional. Puts the post at /writing/<series>/<slug>/.' }),
      opt({ name: 'part', label: 'Part in series', widget: 'number', value_type: 'int', min: 1, hint: 'Required when a series is picked: 1, 2, 3...' }),
      featured,
      draft,
      bodyImages,
      body(),
    ], editableSlug),
    series,
    folder('notes', 'Notes', 'Note', [
      title,
      date('date', 'Date'),
      tags,
      opt(text('description', 'Description')),
      draft,
      bodyImages,
      body(),
    ]),
    folder('projects', 'Projects', 'Project', [
      title,
      text('summary', 'Summary'),
      list('stack', 'Stack', 'Comma-separated, e.g. Python, FastAPI'),
      date('date', 'Date'),
      opt({ name: 'links', label: 'Links', widget: 'object', fields: [opt(url('repo', 'Repository URL')), opt(url('demo', 'Live demo URL'))] }),
      opt(str('role', 'Role', { hint: 'Case study only' })),
      opt(str('timeline', 'Timeline', { hint: 'Case study only, e.g. Jan – May 2026' })),
      opt(text('problem', 'Problem', { hint: 'Filling Problem or Outcome turns this into a full case study. Markdown allowed.' })),
      opt(text('constraints', 'Constraints')),
      opt(text('outcome', 'Outcome / Impact')),
      opt(text('lessons', 'Lessons')),
      image('cover', 'Cover image (shown in the projects stage)'),
      featured,
      draft,
      bodyImages,
      body('Approach / Architecture'),
    ]),
    {
      name: 'site',
      label: 'Site',
      files: [
        {
          name: 'about',
          label: 'About',
          file: 'src/content/pages/about.md',
          ...besideEntry,
          fields: [
            title,
            text('intro', 'Search and link preview description'),
            opt(str('tagline', 'Line below your name (separate parts with |)')),
            opt(image('photo', 'Profile photo above your name (pixelated until hovered)')),
            image('welcomeImage', 'Pico image (hidden until "Meet Pico" is clicked)'),
            opt(text('welcomeNote', 'Pico handwritten note')),
            { name: 'summary', label: 'Facts under the intro (label and value pairs)', widget: 'list', required: false, fields: [str('label', 'Label'), str('value', 'Value')] },
            opt(text('writeAbout', 'What I write about')),
            opt(text('outside', 'Outside work, the sentence before the salt link')),
            opt(str('saltLabel', 'Salt link text (a click shows 31,459, a click on the number shows pi)')),
            opt(text('saltLine', 'Pi line (shown while the number reads as pi)')),
            opt(text('contact', 'Get in touch text (the email, LinkedIn and GitHub icons follow it)')),
            opt(str('disclaimer', 'Small print under the icons')),
            body('About me (use ## for each heading, > for the big quote)'),
          ],
        },
        {
          name: 'settings',
          label: 'Site settings',
          file: 'src/content/settings/site.json',
          ...besideEntry,
          fields: [
            str('heroLead', 'Hero title, first line (set in grey)'),
            str('heroHeadline', 'Hero title, second line (an orange period is added after it)'),
            str('heroSub', 'Hero subtitle'),
            opt(text('heroBio', 'Hero bio (two or three sentences under the subtitle)')),
            image('heroImage', 'Hero image (not shown in the current design)'),
            str('footerStatement', 'Footer heading, the grey start (a topic and an orange period are added after it)'),
            list('footerTopics', 'Footer topics (the heading shows each one once, then rests on "anything")', 'What you are building now, e.g. AI agents, evals'),
            text('footerSub', 'Footer sentence (under the heading)'),
            image('footerImage', 'Footer image (right of the statement)'),
            opt(str('email', 'Contact email (the "Say hello" button)')),
            {
              name: 'socials', label: 'Social links', widget: 'list',
              fields: [
                str('label', 'Label'),
                str('url', 'URL', { pattern: ['^(https?://|mailto:)\\S+$', 'Must start with https:// or mailto:'] }),
                opt(str('meta', 'Popover meta')),
                opt(text('note', 'Popover note')),
              ],
            },
          ],
        },
      ],
    },
  ],
};
