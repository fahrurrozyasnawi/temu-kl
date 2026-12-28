import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation, useRoutes } from 'react-router-dom';

import { AuthContext } from 'contexts/AuthContext';
import { filterMenuItems, guardRoutes, isForbidden } from 'utils/permissions';
import menuItems from 'menu-items';
import MainRoutes from './MainRoutes';
import PermissionRoute from './PermissionRoute';

jest.mock('contexts/AuthContext', () => ({
  AuthContext: require('react').createContext({})
}));
jest.mock('layout/MainLayout', () => () => null);

global.IS_REACT_ACT_ENVIRONMENT = true;

// salinan dari ui-component/master-data/users/formAdd.js
const cadre = [
  'user:all',
  'user:add',
  'puskesmas:add',
  'document:add',
  'tfu:all',
  'tpp:all',
  'water:all',
  'hh:all',
  'sanitary:all',
  'report:delete'
];

const pages = (routes, prefix = '') =>
  routes.flatMap((route) => {
    const path = [prefix, route.path].filter(Boolean).join('/');
    return [
      ...(route.element ? [[path, route.element.props.permissions || []]] : []),
      ...(route.children ? pages(route.children, path) : [])
    ];
  });

const allowed = (excluded) =>
  pages(MainRoutes(true).children)
    .filter(([, perms]) => !perms.some((p) => isForbidden(p, excluded)))
    .map(([path]) => path);

test('kader hanya dapat membuka halaman yang tidak dilarang', () => {
  expect(allowed(cadre)).toEqual([
    '/',
    '/dashboard',
    'dashboard/default',
    'master-data/puskesmas',
    'master-data/document',
    'master-data/residents'
  ]);
});

test('admin dapat membuka semua halaman', () => {
  expect(allowed([])).toHaveLength(pages(MainRoutes(true).children).length);
});

test('larangan satu aksi hanya menutup halaman aksi itu', () => {
  const result = allowed(['tfu:assesment']);
  expect(result).toContain('tfu');
  expect(result).toContain('tfu/report');
  expect(result).not.toContain('tfu/assesment/online/:type/:_id');
});

test('menu User disembunyikan untuk kader', () => {
  const ids = JSON.stringify(
    filterMenuItems(menuItems.items, cadre).map((i) =>
      i.children?.map((c) => c.id)
    )
  );
  expect(ids).not.toContain('list-master-data-user');
});

describe('PermissionRoute', () => {
  let container;
  let root;
  let location;

  const Location = () => {
    location = useLocation().pathname;
    return null;
  };

  const Pages = () =>
    useRoutes(
      guardRoutes(
        [
          { path: '/dashboard/default', element: <p>dashboard</p> },
          {
            path: '/tfu',
            permission: 'tfu:all',
            children: [{ path: 'report', element: <p>laporan tfu</p> }]
          }
        ],
        (permissions, element) => (
          <PermissionRoute permissions={permissions}>{element}</PermissionRoute>
        )
      )
    );

  const render = (auth) =>
    act(() => {
      root.render(
        <AuthContext.Provider value={auth}>
          <MemoryRouter initialEntries={['/tfu/report']}>
            <Pages />
            <Location />
          </MemoryRouter>
        </AuthContext.Provider>
      );
    });

  beforeEach(() => {
    container = document.createElement('div');
    root = createRoot(container);
  });
  afterEach(() => act(() => root.unmount()));

  test('tidak menampilkan atau mengalihkan sebelum data user ada', () => {
    render({ userStatus: 'loading', dataUser: {} });
    expect(container.textContent).not.toContain('laporan tfu');
    expect(location).toBe('/tfu/report');

    // setelah refresh, user yang berhak tetap di halamannya
    render({ userStatus: 'ready', dataUser: { permissions: [] } });
    expect(container.textContent).toBe('laporan tfu');
    expect(location).toBe('/tfu/report');
  });

  test('mengalihkan user yang dilarang', () => {
    render({ userStatus: 'ready', dataUser: { permissions: ['tfu:all'] } });
    expect(container.textContent).toBe('dashboard');
    expect(location).toBe('/dashboard/default');
  });

  test('menampilkan pesan gagal, bukan loading tanpa akhir', () => {
    const getDataUser = jest.fn();
    render({ userStatus: 'error', dataUser: {}, getDataUser });
    expect(container.textContent).toContain('Gagal memuat data pengguna');
    expect(container.textContent).not.toContain('laporan tfu');

    act(() => container.querySelector('button').click());
    expect(getDataUser).toHaveBeenCalled();
  });
});
