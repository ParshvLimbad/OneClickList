// The product profile: one form you fill once, reused for every directory.
// Shared by the dashboard (to render the form) and the engine (to fill forms).

export const PROFILE_SECTIONS = [
  {
    title: 'Basics',
    fields: [
      { key: 'name', label: 'Product name', required: true, placeholder: 'Acme Notes' },
      { key: 'url', label: 'Website URL', required: true, placeholder: 'https://acmenotes.com' },
      { key: 'tagline', label: 'Tagline', hint: 'Under 60 characters', max: 60, placeholder: 'Download any video as MP4 in one click' },
      { key: 'description_short', label: 'Short description', type: 'textarea', rows: 2, hint: 'About 120–160 characters', max: 200 },
      { key: 'description_long', label: 'Long description', type: 'textarea', rows: 6, hint: '2–4 paragraphs. Used where a form asks for "description" or "about".' },
      { key: 'features', label: 'Key features', type: 'textarea', rows: 4, hint: 'One per line' },
      { key: 'use_cases', label: 'Use cases', type: 'textarea', rows: 3, hint: 'One per line' },
    ],
  },
  {
    title: 'Classification',
    fields: [
      { key: 'category', label: 'Main category', placeholder: 'Video tools' },
      { key: 'tags', label: 'Tags / keywords', hint: 'Comma separated', placeholder: 'video downloader, mp4, converter' },
      { key: 'pricing', label: 'Pricing model', type: 'select', options: ['Free', 'Freemium', 'Paid', 'Free trial', 'Open source'] },
      { key: 'price_from', label: 'Starting price', placeholder: '$0' },
      { key: 'alternatives', label: 'Competitors / alternatives', hint: 'Comma separated', placeholder: 'SaveFrom, Y2Mate' },
      { key: 'platforms', label: 'Platforms', placeholder: 'Web, Chrome extension' },
      { key: 'launch_date', label: 'Launch date', type: 'date' },
    ],
  },
  {
    title: 'Maker & company',
    fields: [
      { key: 'founder_first', label: 'First name' },
      { key: 'founder_last', label: 'Last name' },
      { key: 'founder_role', label: 'Role', placeholder: 'Founder' },
      { key: 'contact_email', label: 'Contact email', required: true, hint: 'Directories send confirmations here. A catch-all inbox works best.' },
      { key: 'company_name', label: 'Company name' },
      { key: 'country', label: 'Country' },
      { key: 'city', label: 'City' },
      { key: 'phone', label: 'Phone', hint: 'Only used if a form requires it' },
    ],
  },
  {
    title: 'Links',
    fields: [
      { key: 'twitter', label: 'X / Twitter URL' },
      { key: 'linkedin', label: 'LinkedIn URL' },
      { key: 'github', label: 'GitHub URL' },
      { key: 'youtube', label: 'YouTube URL' },
      { key: 'facebook', label: 'Facebook URL' },
      { key: 'instagram', label: 'Instagram URL' },
      { key: 'video_url', label: 'Demo video URL' },
      { key: 'affiliate_url', label: 'Affiliate program URL' },
    ],
  },
];

export const PROFILE_KEYS = PROFILE_SECTIONS.flatMap(s => s.fields.map(f => f.key));

export function founderName(p) {
  return [p.founder_first, p.founder_last].filter(Boolean).join(' ');
}

export function profileCompleteness(p) {
  const important = ['name', 'url', 'tagline', 'description_short', 'description_long', 'category', 'tags', 'pricing', 'contact_email', 'founder_first'];
  const have = important.filter(k => p[k] && String(p[k]).trim()).length + (p.logo ? 1 : 0) + (p.screenshots?.length ? 1 : 0);
  return Math.round((have / (important.length + 2)) * 100);
}
