import TFUAssesments from './assesments/tfu';
import TPPAssesments from './assesments/tpp';
import HealthyHouseAssesments from './assesments/healthyHouse';
import WaterAssesments from './assesments/water';
import {
  calculateHealthyHouseScore,
  calculateTFUScore,
  calculateTPPScore,
  calculateWaterScore
} from './score';
import {
  choiceAnswer,
  generateAssesments,
  markAnswer
} from './offlineAssesment';

const PATTERN = ['Ya', 'Tidak', '', 'Ya', 'Ya', 'Tidak', 'Tidak'];

// Bentuk data yang dikirim form online
const onlineValues = (template, pick, typeCatering) => {
  let index = 0;
  const walk = (items) => {
    const result = [];
    items.forEach((item, i) => {
      if (item.exclude?.includes(typeCatering)) return;
      if (item.children) {
        result[i] = { name: item.name, children: walk(item.children) };
      } else {
        const { exclude, ...rest } = item;
        result[i] = { ...rest, value: pick(index++) };
      }
    });
    return result;
  };
  return walk(template);
};

// Baris Excel template lengkap (termasuk judul) dengan jawaban yang sama
const excelRows = (template, pick, toCell, typeCatering) => {
  let index = 0;
  const rows = [];
  const walk = (items, excluded) =>
    items.forEach((item) => {
      const skip = excluded || !!item.exclude?.includes(typeCatering);
      const row = { 'VARIABEL/KOMPONEN': item.name };
      if (!item.children) {
        // item yang tidak berlaku tetap diisi di file
        const cell = toCell(skip ? 'Tidak' : pick(index++));
        if (cell !== undefined) row.NILAI = cell;
      }
      rows.push(row);
      if (item.children) walk(item.children, skip);
    });
  walk(template, false);
  return rows;
};

// sheet_to_json tidak menyertakan sel kosong
const markCell = (answer) => (answer === 'Ya' ? 'v' : undefined);
const choiceCell = (answer) => answer || undefined;

const patterns = {
  semuaYa: () => 'Ya',
  semuaTidak: () => 'Tidak',
  kosong: () => '',
  campuran: (i) => PATTERN[i % PATTERN.length]
};

const modules = [
  ...TFUAssesments.map((t) => ({
    label: `TFU ${t.name}`,
    template: t.assesment,
    score: calculateTFUScore,
    toCell: markCell,
    toAnswer: markAnswer
  })),
  ...TPPAssesments.map((t) => ({
    label: `TPP ${t.name} ${t.type || ''}`,
    template: t.assesment,
    score: calculateTPPScore,
    toCell: choiceCell,
    toAnswer: choiceAnswer
  })),
  ...HealthyHouseAssesments.map((t) => ({
    label: `Rumah ${t.name}`,
    template: t.assesment,
    score: (a) => calculateHealthyHouseScore(a, t.name),
    toCell: markCell,
    toAnswer: markAnswer
  })),
  ...WaterAssesments.map((t) => ({
    label: `Air ${t.name}`,
    template: t.assesment,
    score: calculateWaterScore,
    toCell: markCell,
    toAnswer: markAnswer
  }))
];

describe.each(modules)('$label', ({ template, score, toCell, toAnswer }) => {
  test.each(Object.keys(patterns))(
    'skor offline sama dengan online: %s',
    (name) => {
      const pick = patterns[name];
      const online = score(onlineValues(template, pick));
      const offline = score(
        generateAssesments(template, excelRows(template, pick, toCell), {
          toAnswer
        })
      );

      expect(Number.isFinite(online)).toBe(true);
      expect(offline).toBe(online);
    }
  );

  test('template bersama tidak berubah', () => {
    const before = JSON.stringify(template);
    generateAssesments(
      template,
      excelRows(template, patterns.semuaYa, toCell),
      { toAnswer }
    );
    expect(JSON.stringify(template)).toBe(before);
  });
});

describe('nilai maksimum', () => {
  const max = (label, answer) => {
    const m = modules.find((i) => i.label === label);
    return m.score(onlineValues(m.template, () => answer));
  };

  // total item yang bisa dijawab di form. Untuk Sentra dan Jasa Boga, skor
  // pada judul grup tidak punya input sehingga lebih kecil dari pembagi backend
  test.each([
    ['TPP Depot ', 'Tidak', 165],
    ['TPP Gerai Pangan Jajanan ', 'Tidak', 83],
    ['TPP Sentra Pangan Jajanan owner', 'Tidak', 47],
    ['TPP Sentra Pangan Jajanan booth', 'Tidak', 167],
    ['TPP Jasa Boga ', 'Tidak', 413],
    ['Rumah Sanitasi Rumah Sehat', 'Ya', 440],
    ['Rumah Jamban Keluarga', 'Ya', 7],
    ['TFU Pasar', 'Ya', 134],
    ['TFU Gereja', 'Ya', 12],
    ['TFU Masjid', 'Ya', 16],
    ['Air PPSR', 'Ya', 11],
    ['Air PPKU', 'Ya', 17],
    ['Air SGL', 'Ya', 8],
    ['Air PMA', 'Ya', 16]
  ])('%s', (label, answer, expected) => {
    expect(max(label, answer)).toBe(expected);
  });
});

test('TFU menjumlahkan bobot, bukan menghasilkan NaN', () => {
  expect(
    calculateTFUScore([
      {
        children: [
          { weight: 2, value: 'Ya' },
          { weight: 5, value: 'Tidak' }
        ]
      },
      { value: 'Ya' }
    ])
  ).toBe(3);
});

test('TPP mengabaikan item yang tidak berlaku untuk typeCatering', () => {
  const { assesment } = TPPAssesments.find((i) => i.name === 'Jasa Boga');
  const types = new Set();
  const collect = (items) =>
    items.forEach((i) => {
      (i.exclude || []).forEach((t) => types.add(t));
      if (i.children) collect(i.children);
    });
  collect(assesment);
  expect(types.size).toBeGreaterThan(0);

  types.forEach((typeCatering) => {
    const rows = excelRows(
      assesment,
      patterns.semuaTidak,
      choiceCell,
      typeCatering
    );
    const offline = generateAssesments(assesment, rows, {
      toAnswer: choiceAnswer,
      typeCatering
    });
    const online = onlineValues(assesment, patterns.semuaTidak, typeCatering);

    expect(calculateTPPScore(offline)).toBe(calculateTPPScore(online));
  });
});

test('pertanyaan bernama sama mendapat jawabannya masing-masing', () => {
  const template = [
    { name: 'Lantai', children: [{ name: 'Bersih', value: '' }] },
    { name: 'Dinding', children: [{ name: 'Bersih', value: '' }] }
  ];
  const rows = [
    { 'VARIABEL/KOMPONEN': 'Lantai' },
    { 'VARIABEL/KOMPONEN': 'Bersih' },
    { 'VARIABEL/KOMPONEN': 'Dinding' },
    { 'VARIABEL/KOMPONEN': 'Bersih', NILAI: 'v' }
  ];
  const result = generateAssesments(template, rows);

  expect(result[0].children[0].value).toBe('Tidak');
  expect(result[1].children[0].value).toBe('Ya');
});

test('file dengan baris bernama ganda yang tidak lengkap ditolak', () => {
  const template = [
    { name: 'Bersih', value: '' },
    { name: 'Bersih', value: '' }
  ];
  expect(() =>
    generateAssesments(template, [{ 'VARIABEL/KOMPONEN': 'Bersih' }])
  ).toThrow('Bersih');
});

test('pembacaan kolom NILAI', () => {
  expect(['v', 1, 'Ya', 'x'].map(markAnswer)).toEqual(Array(4).fill('Ya'));
  expect([undefined, '', ' Tidak ', 0].map(markAnswer)).toEqual(
    Array(4).fill('Tidak')
  );
  expect(['ya', ' TIDAK', 'x', undefined].map(choiceAnswer)).toEqual([
    'Ya',
    'Tidak',
    '',
    ''
  ]);
});
