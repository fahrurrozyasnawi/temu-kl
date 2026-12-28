import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import { toast } from 'react-hot-toast';

import { AuthContext } from 'contexts/AuthContext';
import { MasterDataContext } from 'contexts/MasterData';
import Documents from './index';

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
jest.mock('contexts/AuthContext', () => ({
  AuthContext: require('react').createContext({})
}));
jest.mock('contexts/MasterData', () => ({
  MasterDataContext: require('react').createContext({})
}));
jest.mock('react-router', () => ({ useNavigate: () => () => {} }));
jest.mock('ui-component/components/deleteDialog', () => () => null);
jest.mock('ui-component/master-data/documents/formAdd', () => () => null);
jest.mock('ui-component/sections/AddSections', () => () => null);

global.IS_REACT_ACT_ENVIRONMENT = true;

const filename = 'Laporan (akhir) #1 100% é.pdf';
const blob = new Blob(['isi file']);

let root;
let container;
let clicked;

const mount = (name = filename) =>
  act(async () => {
    container = document.createElement('div');
    root = createRoot(container);
    root.render(
      <AuthContext.Provider value={{ dataUser: { permissions: [] } }}>
        <MasterDataContext.Provider
          value={{
            documents: [{ name: 'Dok', filename: name, type: 'water' }],
            getDocuments: jest.fn()
          }}
        >
          <Documents />
        </MasterDataContext.Provider>
      </AuthContext.Provider>
    );
  });

const clickDownload = () =>
  act(async () => {
    container.querySelector('[aria-label="Download File"]').click();
  });

const succeed = async (config) => ({ data: blob, status: 200, config });
const fail = (error) => async (config) => {
  throw Object.assign(new Error('gagal'), { config }, error);
};

beforeEach(() => {
  localStorage.setItem('token', 'token-rahasia');
  global.mockAdapter = jest.fn(succeed);
  URL.createObjectURL = jest.fn(() => 'blob:uji');
  URL.revokeObjectURL = jest.fn();
  clicked = [];
  jest
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function () {
      clicked.push({ href: this.href, download: this.download });
    });
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  act(() => root.unmount());
  localStorage.clear();
  jest.useRealTimers();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('mengunduh dengan token di header dan nama file asli', async () => {
  await mount();
  jest.useFakeTimers();
  await clickDownload();

  const config = global.mockAdapter.mock.calls[0][0];
  expect(config.url).toBe(`/document/download/${encodeURIComponent(filename)}`);
  expect(config.url).not.toContain('token-rahasia');
  expect(config.responseType).toBe('blob');
  expect(config.headers.Authorization).toBe('Bearer token-rahasia');
  expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
  expect(clicked).toEqual([{ href: 'blob:uji', download: filename }]);
  expect(document.querySelector('a[download]')).toBeNull();

  jest.runAllTimers();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:uji');
  expect(toast.error).not.toHaveBeenCalled();
});

test.each([
  [{ response: { status: 404 } }, 'File tidak ditemukan di server'],
  [
    { response: { status: 403 } },
    'Anda tidak memiliki izin untuk mengunduh file ini'
  ],
  [{ response: { status: 500 } }, 'Gagal mengunduh file, silakan coba lagi'],
  [
    { code: 'ERR_NETWORK' },
    'Gagal mengunduh file, periksa koneksi internet Anda'
  ]
])('gagal %o: tampil pesan, tidak ada file', async (error, message) => {
  global.mockAdapter.mockImplementation(fail(error));
  await mount();
  await clickDownload();

  expect(toast.error).toHaveBeenCalledWith(message);
  expect(clicked).toEqual([]);
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});

test('401: interceptor tidak memberi respons, tidak ada file', async () => {
  global.mockAdapter.mockImplementation(fail({ response: { status: 401 } }));
  await mount();
  await clickDownload();

  expect(localStorage.getItem('token')).toBeNull();
  expect(clicked).toEqual([]);
  expect(URL.createObjectURL).not.toHaveBeenCalled();
  expect(toast.error).not.toHaveBeenCalled();
});

test('dokumen tanpa file tidak memanggil API', async () => {
  await mount('');
  await clickDownload();

  expect(global.mockAdapter).not.toHaveBeenCalled();
  expect(toast.error).toHaveBeenCalledWith('Dokumen ini belum memiliki file');
});

test('klik berulang tidak mengunduh dua kali', async () => {
  let finish;
  global.mockAdapter.mockImplementation(
    (config) =>
      new Promise((resolve) => {
        finish = () => resolve(succeed(config));
      })
  );
  await mount();
  await clickDownload();
  await clickDownload();
  expect(global.mockAdapter).toHaveBeenCalledTimes(1);

  await act(async () => finish());
  await clickDownload();
  expect(global.mockAdapter).toHaveBeenCalledTimes(2);
  await act(async () => finish());
  expect(clicked).toHaveLength(2);
});
