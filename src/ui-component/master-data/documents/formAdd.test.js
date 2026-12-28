import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import { toast } from 'react-hot-toast';

import FormAdd from './formAdd';
import { DOCUMENT_EXTENSIONS } from 'utils/files';

// axios asli (build CJS agar terbaca Jest), hanya adapternya yang diganti,
// sehingga interceptor di src/api ikut teruji
jest.mock('axios', () => {
  const axios = jest.requireActual('axios/dist/node/axios.cjs');
  axios.defaults.adapter = (config) => global.mockAdapter(config);
  return axios;
});
jest.mock('react-hot-toast', () => ({
  toast: { error: jest.fn(), success: jest.fn() }
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

const row = { _id: 'id-1', name: 'Lama', type: 'water', filename: 'lama.pdf' };
const partial =
  'Data tersimpan, tetapi file belum terunggah. Unggah ulang lewat Edit.';

let root;
let calls;
let onClose;
let updateState;
let props;

// jawaban per permintaan, dikenali dari "METHOD url"
let replies;
const ok = async (config) => ({ data: {}, status: 200, config });
const fail = (status, msg) => async (config) => {
  throw Object.assign(new Error('gagal'), {
    config,
    response: { status, data: msg ? { msg } : {} }
  });
};

const tick = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

const render = async (next = {}) => {
  props = { ...props, ...next };
  await act(async () =>
    root.render(
      <FormAdd {...props} onClose={onClose} updateState={updateState} />
    )
  );
};

const field = (name) => document.querySelector(`[name="${name}"]`);
const button = (text) =>
  [...document.querySelectorAll('button')].find(
    (el) => el.textContent === text
  );
const dropzone = () => document.querySelector('input[type="file"]');

const fill = async (name = 'Dok', type = 'water') => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    ).set.call(field('name'), name);
    field('name').dispatchEvent(new Event('input', { bubbles: true }));
    field('type').value = type;
    field('type').dispatchEvent(new Event('change', { bubbles: true }));
  });
};

const makeFile = (filename, type = 'application/pdf', size = 3) =>
  new File(['a'.repeat(size)], filename, { type });

const pickFiles = async (files) => {
  const input = dropzone();
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await tick();
};

const pick = (filename, type, size) =>
  pickFiles([makeFile(filename, type, size)]);

const removeFile = () =>
  act(async () => {
    document
      .querySelector('[data-testid="DeleteIcon"]')
      .closest('button')
      .click();
  });

const save = async () => {
  await act(async () => button('Simpan').click());
  await tick();
};

const sent = () => calls.map((c) => `${c.method.toUpperCase()} ${c.url}`);
const body = (i) => JSON.parse(calls[i].data);

beforeEach(async () => {
  calls = [];
  replies = {};
  global.mockAdapter = (config) => {
    calls.push(config);
    const key = `${config.method.toUpperCase()} ${config.url}`;
    return (replies[key] || ok)(config);
  };
  onClose = jest.fn();
  updateState = jest.fn();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  root = createRoot(document.body.appendChild(document.createElement('div')));
  props = { open: true, edit: false, data: null };
  await render();
});

afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('dokumen baru tanpa file: tidak memanggil API, form tetap terbuka', async () => {
  await fill();
  await save();

  expect(toast.error).toHaveBeenCalledWith(
    'Harap memilih file terlebih dahulu'
  );
  expect(calls).toHaveLength(0);
  expect(onClose).not.toHaveBeenCalled();
  expect(toast.success).not.toHaveBeenCalled();
  expect(field('name').value).toBe('Dok');
});

test('menyimpan data dulu, mengunggah, baru tampil Berhasil', async () => {
  let finish;
  replies['POST /document/upload'] = (config) =>
    new Promise((resolve) => {
      finish = () => resolve(ok(config));
    });
  await fill();
  await pick('baru.pdf');
  await save();

  expect(sent()).toEqual(['POST /document', 'POST /document/upload']);
  expect(body(0)).toEqual({ name: 'Dok', type: 'water', filename: 'baru.pdf' });
  expect(calls[1].data.get('doc').name).toBe('baru.pdf');
  expect(toast.success).not.toHaveBeenCalled();
  expect(button('Simpan').disabled).toBe(true);
  expect(button('Batal').disabled).toBe(true);

  await act(async () => finish());
  await tick();

  expect(toast.success).toHaveBeenCalledWith('Berhasil menambah data');
  expect(toast.error).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
  expect(updateState).toHaveBeenCalled();
});

test('kirim ganda hanya sekali, dan kunci dibuka setelah berhasil', async () => {
  await fill();
  await pick('a.pdf');
  await act(async () => {
    button('Simpan').click();
    button('Simpan').click();
  });
  await tick();
  expect(sent()).toEqual(['POST /document', 'POST /document/upload']);

  // form yang sama dipakai untuk dokumen berikutnya
  expect(button('Simpan').disabled).toBe(false);
  expect(field('name').value).toBe('');
  expect(document.body.textContent).not.toContain('a.pdf');
  await fill();
  await pick('b.pdf');
  await save();
  expect(sent()).toHaveLength(4);
});

test.each([
  [fail(500), partial],
  [
    fail(400, 'File name or type is not allowed'),
    'Data tersimpan, tetapi file belum terunggah (File name or type is not allowed). Unggah ulang lewat Edit.'
  ],
  [fail(401), partial]
])('unggahan gagal: pesan jelas, form ditutup', async (reply, message) => {
  replies['POST /document/upload'] = reply;
  await fill();
  await pick('a.pdf');
  await save();

  expect(toast.error).toHaveBeenCalledWith(message);
  expect(toast.success).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
  expect(updateState).toHaveBeenCalled();
  // data tidak dihapus otomatis
  expect(sent()).toEqual(['POST /document', 'POST /document/upload']);
});

test.each([
  [
    fail(409, 'File name already used, please rename the file'),
    'File name already used, please rename the file'
  ],
  [fail(500), 'Terjadi kesalahan, silahkan coba kembali']
])('gagal menyimpan: tidak diunggah, isian tetap', async (reply, message) => {
  replies['POST /document'] = reply;
  await fill();
  await pick('a.pdf');
  await save();

  expect(toast.error).toHaveBeenCalledWith(message);
  expect(toast.success).not.toHaveBeenCalled();
  expect(sent()).toEqual(['POST /document']);
  expect(onClose).not.toHaveBeenCalled();
  expect(field('name').value).toBe('Dok');
  expect(document.body.textContent).toContain('a.pdf');
  expect(button('Simpan').disabled).toBe(false);

  delete replies['POST /document'];
  await save();
  expect(toast.success).toHaveBeenCalledWith('Berhasil menambah data');
});

test('401 saat menyimpan tidak dianggap berhasil', async () => {
  replies['POST /document'] = fail(401);
  await fill();
  await pick('a.pdf');
  await save();

  expect(sent()).toEqual(['POST /document']);
  expect(toast.success).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

test('edit tanpa mengganti file tidak mengunggah', async () => {
  await render({ edit: true, data: row });
  await save();

  expect(sent()).toEqual(['PUT /document/id-1']);
  expect(body(0).filename).toBe('lama.pdf');
  expect(toast.success).toHaveBeenCalledWith('Berhasil mengubah data');
});

test('edit dengan file baru menyimpan lalu mengunggah', async () => {
  await render({ edit: true, data: row });
  await removeFile();
  await pick('ganti.pdf');
  await save();

  expect(sent()).toEqual(['PUT /document/id-1', 'POST /document/upload']);
  expect(body(0).filename).toBe('ganti.pdf');
});

test('file yang dihapus dari dropzone tidak diunggah', async () => {
  await fill();
  await pick('a.pdf');
  await removeFile();
  await save();
  expect(calls).toHaveLength(0);

  await render({ edit: true, data: row });
  await removeFile();
  await pick('ganti.pdf');
  await removeFile();
  await save();
  expect(sent()).toEqual(['PUT /document/id-1']);
  expect(body(0).filename).toBe('lama.pdf');
});

test('batal tidak membawa file ke dokumen berikutnya', async () => {
  await fill();
  await pick('a.pdf');
  await act(async () => button('Batal').click());
  expect(document.body.textContent).not.toContain('a.pdf');

  await fill();
  await save();
  expect(calls).toHaveLength(0);
});

test('menutup form edit tidak membawa file ke dokumen baru', async () => {
  await render({ edit: true, data: row });
  await removeFile();
  await pick('ganti.pdf');
  await act(async () => button('Batal').click());
  await render({ edit: false, data: null });

  expect(document.body.textContent).not.toContain('ganti.pdf');
  await fill();
  await save();
  expect(calls).toHaveLength(0);
});

const wrongType = `Jenis file tidak diizinkan. Gunakan: ${DOCUMENT_EXTENSIONS.join(
  ', '
)}`;

test('dialog file dan teks bantuan memakai daftar yang sama', () => {
  expect(dropzone().accept).toBe(DOCUMENT_EXTENSIONS.join(','));
  expect(dropzone().multiple).toBe(false);
  expect(document.body.textContent).toContain(
    `Jenis file yang boleh: ${DOCUMENT_EXTENSIONS.join(', ')}`
  );
});

test.each(
  DOCUMENT_EXTENSIONS.flatMap((ext) => [
    [`berkas${ext}`, ''],
    [`BERKAS${ext.toUpperCase()}`, 'application/octet-stream']
  ])
)('%s (MIME "%s") diterima', async (filename, type) => {
  await pick(filename, type);

  expect(document.body.textContent).toContain(filename);
  expect(toast.error).not.toHaveBeenCalled();
});

test.each([
  ['foto.png', 'image/png'],
  ['program.exe', 'application/x-msdownload'],
  ['program.exe', 'application/pdf'],
  ['laporan.pdf.exe', ''],
  ['tanpa-ekstensi', 'application/pdf'],
  ['pdf', ''],
  ['.pdf', 'application/pdf']
])(
  '%s (MIME "%s") ditolak, file sebelumnya tetap ada',
  async (filename, type) => {
    await fill();
    await pick('lama.csv', '');
    await pick(filename, type);

    expect(toast.error).toHaveBeenCalledWith(wrongType);
    await save();
    expect(body(0).filename).toBe('lama.csv');
    expect(calls[1].data.get('doc').name).toBe('lama.csv');
  }
);

test.each([[['a.pdf', 'b.pdf']], [['a.pdf', 'b.exe']], [['a.exe', 'b.exe']]])(
  '%s sekaligus ditolak dengan pesan',
  async (names) => {
    await fill();
    await pick('lama.pdf');
    await pickFiles(names.map((name) => makeFile(name)));

    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Hanya boleh memilih satu file');
    await save();
    expect(body(0).filename).toBe('lama.pdf');
  }
);

test('file di atas 2 MB ditolak, file sebelumnya tetap ada', async () => {
  await fill();
  await pick('lama.pdf');
  await pick('besar.pdf', 'application/pdf', 2 * 1024 * 1024 + 1);

  expect(toast.error).toHaveBeenCalledWith(
    'Ukuran file terlalu besar. Pastikan ukuran file tidak lebih dari 2 MB'
  );
  await save();
  expect(body(0).filename).toBe('lama.pdf');
});
