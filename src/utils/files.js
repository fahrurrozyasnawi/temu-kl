// Harus sama dengan DOCUMENT_EXTENSIONS di backend (utils/files.js).
export const DOCUMENT_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.odt',
  '.ods',
  '.odp',
  '.rtf',
  '.csv',
  '.txt',
  '.zip',
  '.rar'
];

// sama dengan path.extname di backend: nama seperti ".pdf" tidak punya ekstensi
export const hasExtension = (name, extensions) => {
  const dot = name.lastIndexOf('.');
  return dot > 0 && extensions.includes(name.slice(dot).toLowerCase());
};
