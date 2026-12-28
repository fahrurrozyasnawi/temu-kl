// Mengubah baris Excel menjadi jawaban penilaian, dengan bentuk yang sama
// seperti hasil form online.

const NAME_COLUMN = 'VARIABEL/KOMPONEN';

const cleanName = (name) => String(name ?? '').trim();

// TFU, Rumah dan Air: kolom NILAI diisi tanda apa saja untuk "Ya"
export const markAnswer = (nilai) => {
  const text = String(nilai ?? '')
    .trim()
    .toLowerCase();

  return ['', '0', 'tidak'].includes(text) ? 'Tidak' : 'Ya';
};

// TPP: kolom NILAI diisi "Ya" atau "Tidak", selain itu dianggap belum dijawab
export const choiceAnswer = (nilai) => {
  const text = String(nilai ?? '')
    .trim()
    .toLowerCase();

  if (text === 'ya') return 'Ya';
  if (text === 'tidak') return 'Tidak';
  return '';
};

const countNames = (items, total, leaves) => {
  items.forEach((item) => {
    const name = cleanName(item.name);
    total[name] = (total[name] || 0) + 1;

    if (item.children) {
      countNames(item.children, total, leaves);
    } else {
      leaves[name] = (leaves[name] || 0) + 1;
    }
  });
};

// Template tidak diubah, hasilnya selalu salinan baru.
// Banyak pertanyaan bernama sama (mis. "Ada", "Bersih"), sehingga baris
// dicocokkan berdasarkan urutan kemunculan namanya.
export const generateAssesments = (
  template,
  rows,
  { toAnswer = markAnswer, typeCatering } = {}
) => {
  const total = {};
  const leaves = {};
  countNames(template, total, leaves);

  const rowsByName = {};
  rows.forEach((row) => {
    const name = cleanName(row[NAME_COLUMN]);
    rowsByName[name] = [...(rowsByName[name] || []), row];
  });

  const seenTotal = {};
  const seenLeaves = {};

  const findRow = (name) => {
    const matches = rowsByName[name];

    if (!matches) return undefined;
    if (matches.length === total[name]) return matches[seenTotal[name] || 0];
    if (matches.length === leaves[name]) return matches[seenLeaves[name] || 0];

    throw new Error(
      `Baris "${name}" di file tidak lengkap atau berlebih, gunakan template lengkap`
    );
  };

  const build = (items, parentExcluded) =>
    items.map((item) => {
      const name = cleanName(item.name);
      const excluded = parentExcluded || !!item.exclude?.includes(typeCatering);
      const result = { ...item };

      if (item.children) {
        seenTotal[name] = (seenTotal[name] || 0) + 1;
        result.children = build(item.children, excluded);
        return result;
      }

      const row = findRow(name);
      seenTotal[name] = (seenTotal[name] || 0) + 1;
      seenLeaves[name] = (seenLeaves[name] || 0) + 1;

      // item yang tidak berlaku tidak tampil di form online, jadi tidak diisi
      if (row && !excluded) {
        result.value = toAnswer(row.NILAI);
      }

      return result;
    });

  return build(template, false);
};
