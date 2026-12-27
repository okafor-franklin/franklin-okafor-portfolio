// What each simple content list looks like in the admin. One entry per database table.
// A field is { key, label, type, max?, required?, hint?, options? }.
// Types: text, url, textarea, date, select, lines (one item per line, saved as a list), file (certificates).

const KINDS = [["work", "Work"], ["internship", "Internship"], ["training", "Training"]];
const LEVELS = [["core_coursework", "Core coursework"], ["actively_practicing", "Actively practicing"], ["exploring", "Exploring"]];

export const TYPES = {
  skills: {
    table: "skills", nav: "skills", heading: "Skills", noun: "skill",
    intro: "Technologies and abilities. Only published skills appear on the Skills page, grouped by category.",
    titleKey: "name",
    subtitle: (r) => [r.category, (LEVELS.find((l) => l[0] === r.level_label) || [])[1]],
    fields: [
      { key: "name", label: "Name", type: "text", max: 80, required: true },
      { key: "category", label: "Category", type: "text", max: 60, required: true, suggest: true, hint: "Skills with the same category are grouped together, for example Languages or Tools." },
      { key: "level_label", label: "Level", type: "select", options: LEVELS, hint: "Shown as a small label. Leave empty for none." },
      { key: "description", label: "Description", type: "textarea", max: 300, rows: 3 },
    ],
  },
  experience: {
    table: "experience", nav: "experience", heading: "Experience", noun: "entry",
    intro: "Work, internships and training. Only published entries appear on the Experience page.",
    titleKey: "role",
    subtitle: (r) => [r.organisation, (KINDS.find((k) => k[0] === r.kind) || [])[1]],
    dates: ["start_date", "end_date"],
    fields: [
      { key: "kind", label: "Type", type: "select", options: KINDS, required: true, defaultValue: "work" },
      { key: "role", label: "Role", type: "text", max: 150, required: true },
      { key: "organisation", label: "Organisation", type: "text", max: 150 },
      { key: "start_date", label: "Start date", type: "date" },
      { key: "end_date", label: "End date", type: "date", hint: "Leave empty if it is still going." },
      { key: "ongoing", label: "This is still going on", type: "check" },
      { key: "description", label: "Description", type: "textarea", max: 2000, rows: 5 },
    ],
  },
  education: {
    table: "education", nav: "education", heading: "Education", noun: "entry",
    intro: "Degrees and courses. Only published entries appear on the Experience page.",
    titleKey: "degree",
    subtitle: (r) => [r.institution],
    dates: ["start_date", "end_date"],
    fields: [
      { key: "degree", label: "Degree or course", type: "text", max: 150, required: true },
      { key: "institution", label: "Institution", type: "text", max: 150 },
      { key: "start_date", label: "Start date", type: "date" },
      { key: "end_date", label: "End date", type: "date", hint: "Leave empty if it is still going." },
      { key: "ongoing", label: "I am still studying here", type: "check" },
      { key: "description", label: "Description", type: "textarea", max: 2000, rows: 4 },
      { key: "highlights", label: "Highlights", type: "lines", hint: "One per line, for example a course or an award." },
    ],
  },
  certifications: {
    table: "certifications", nav: "certifications", heading: "Certifications", noun: "certification",
    intro: "Courses and certificates you have completed. Only published ones appear on the Certifications page.",
    titleKey: "title",
    subtitle: (r) => [r.issuer, r.issued_on ? r.issued_on.slice(0, 4) : null],
    fields: [
      { key: "title", label: "Title", type: "text", max: 150, required: true },
      { key: "issuer", label: "Issued by", type: "text", max: 150 },
      { key: "issued_on", label: "Date issued", type: "date" },
      { key: "credential_url", label: "Verification link", type: "url", hint: "A web address where someone can verify it." },
      { key: "file_path", label: "Certificate file", type: "file", hint: "PNG, JPG, WebP or PDF, up to 5 MB. Public once uploaded." },
      { key: "description", label: "Description", type: "textarea", max: 1000, rows: 3 },
    ],
  },
  achievements: {
    table: "achievements", nav: "achievements", heading: "Achievements", noun: "achievement",
    intro: "Awards and milestones. Only published ones appear on the Certifications page.",
    titleKey: "title",
    subtitle: (r) => [r.issuer, r.achieved_on ? r.achieved_on.slice(0, 4) : null],
    fields: [
      { key: "title", label: "Title", type: "text", max: 150, required: true },
      { key: "issuer", label: "Awarded by", type: "text", max: 150 },
      { key: "achieved_on", label: "Date", type: "date" },
      { key: "link_url", label: "Link", type: "url" },
      { key: "description", label: "Description", type: "textarea", max: 2000, rows: 4 },
    ],
  },
};
