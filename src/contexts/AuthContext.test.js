import { useContext } from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import { decodeToken, isExpired } from 'react-jwt';

import API from 'api';
import AuthProvider, { AuthContext } from './AuthContext';

jest.mock('axios', () => jest.fn());
jest.mock('api', () => ({ getUsers: jest.fn() }));
jest.mock('react-jwt', () => ({
  decodeToken: jest.fn(),
  isExpired: jest.fn()
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

let auth;
let root;

const Probe = () => {
  auth = useContext(AuthContext);
  return null;
};

const mount = () =>
  act(async () => {
    root = createRoot(document.createElement('div'));
    root.render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
  });

beforeEach(() => {
  localStorage.setItem('token', 'token-a');
  isExpired.mockReturnValue(false);
  decodeToken.mockReturnValue({ username: 'kader' });
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  act(() => root.unmount());
  localStorage.clear();
});

test('data user siap setelah dimuat', async () => {
  API.getUsers.mockResolvedValue({ data: { data: [{ username: 'kader' }] } });
  await mount();

  expect(auth.userStatus).toBe('ready');
  expect(auth.dataUser.username).toBe('kader');
});

test.each([
  ['API gagal', () => Promise.reject(new Error('Network Error'))],
  ['user tidak ditemukan', () => Promise.resolve({ data: { data: [] } })]
])('status error bila %s', async (_, response) => {
  API.getUsers.mockImplementation(response);
  await mount();

  expect(auth.userStatus).toBe('error');
});

test('token kedaluwarsa mengeluarkan user', async () => {
  isExpired.mockReturnValue(true);
  await mount();

  expect(auth.isAuth).toBe(false);
  expect(API.getUsers).not.toHaveBeenCalled();
});

test('logout menghapus data user sebelumnya', async () => {
  API.getUsers.mockResolvedValue({ data: { data: [{ username: 'kader' }] } });
  await mount();
  await act(async () => auth.logout());

  expect(auth.dataUser).toEqual({});
  expect(auth.userStatus).toBe('loading');
});
