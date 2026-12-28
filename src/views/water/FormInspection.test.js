import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';

import API from 'api';
import { WaterContext } from 'contexts/WaterContext';
import WaterAssesments, { waterTypes } from 'utils/assesments/water';
import FormInspection from './FormInspection';

jest.mock('api', () => ({ postWater: jest.fn(), putWater: jest.fn() }));
jest.mock('react-hot-toast', () => ({
  toast: { error: jest.fn(), success: jest.fn() }
}));
jest.mock('contexts/WaterContext', () => ({
  WaterContext: require('react').createContext({})
}));
jest.mock('react-router-dom', () => ({
  useNavigate: () => () => {},
  useSearchParams: () => [new URLSearchParams(global.mockSearch)]
}));
jest.mock('ui-component/components/forms/CustomDatePicker', () => () => null);

global.IS_REACT_ACT_ENVIRONMENT = true;

test('nilai jenis sarana sama dengan daftar form penilaian', async () => {
  localStorage.setItem('water_form_info', '{}');
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () =>
    root.render(
      <WaterContext.Provider value={{ dataWater: {} }}>
        <FormInspection />
      </WaterContext.Provider>
    )
  );

  const options = [...container.querySelector('[name="type"]').options]
    .filter((option) => option.value)
    .map((option) => ({ value: option.value, name: option.text.trim() }));
  expect(options).toEqual(waterTypes);
  expect(options.map((o) => o.value)).toEqual(
    WaterAssesments.map((a) => a.name)
  );

  act(() => root.unmount());
  localStorage.clear();
});

describe('titik GPS', () => {
  const saved = {
    _id: 'id-1',
    type: 'SGL',
    year: 2020,
    loc: { lu: '-1.25', ls: '116.8' }
  };
  const general = { name: 'Sumur A', address: 'Jalan 1', scope: { ward: 2 } };

  let container;
  let root;

  const render = (search = '', dataWater = {}) => {
    global.mockSearch = search;
    return act(async () =>
      root.render(
        <WaterContext.Provider
          value={{ dataWater, getDataWater: () => {}, setDataWater: () => {} }}
        >
          <FormInspection />
        </WaterContext.Provider>
      )
    );
  };

  const input = (name) => container.querySelector(`[name="${name}"]`);
  const type = (name, value) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      ).set.call(input(name), value);
      input(name).dispatchEvent(new Event('input', { bubbles: true }));
    });
  const save = async () => {
    await act(async () => container.querySelector('[type="submit"]').click());
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  };

  beforeEach(() => {
    localStorage.setItem('water_form_info', JSON.stringify(general));
    API.postWater.mockResolvedValue({});
    API.putWater.mockResolvedValue({});
    // klik submit hanya diteruskan bila form menempel di document
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    localStorage.clear();
    global.mockSearch = '';
    jest.clearAllMocks();
  });

  test('tambah: LU dan LS terkirim sebagai loc', async () => {
    await render();
    await act(async () => {
      input('type').value = 'SGL';
      input('type').dispatchEvent(new Event('change', { bubbles: true }));
    });
    await type('loc.lu', '-0.5');
    await type('loc.ls', '117.1');
    await save();

    const sent = API.postWater.mock.calls[0][0];
    expect(sent).toMatchObject({ ...general, type: 'SGL' });
    expect(sent.loc).toEqual({ lu: '-0.5', ls: '117.1' });
    expect(sent).not.toHaveProperty('geoLocation');
  });

  test.each(['view', 'edit'])('%s: nilai tersimpan tampil', async (mode) => {
    // data datang setelah form tampil, seperti saat diambil dari API
    await render(`m=${mode}&id=id-1`);
    await render(`m=${mode}&id=id-1`, saved);

    expect(input('loc.lu').value).toBe('-1.25');
    expect(input('loc.ls').value).toBe('116.8');
    expect(input('loc.lu').disabled).toBe(mode === 'view');
  });

  test('edit: perubahan tidak tertimpa localStorage', async () => {
    localStorage.setItem(
      'water_form_info',
      JSON.stringify({ ...general, type: 'PMA', loc: saved.loc })
    );
    await render('m=edit&id=id-1', saved);
    await type('loc.lu', '-2');
    await type('loc.ls', '118');
    await save();

    const [id, sent] = API.putWater.mock.calls[0];
    expect(id).toBe('id-1');
    expect(sent).toMatchObject({ ...general, type: 'SGL', year: 2020 });
    expect(sent.loc).toEqual({ lu: '-2', ls: '118' });
  });
});
