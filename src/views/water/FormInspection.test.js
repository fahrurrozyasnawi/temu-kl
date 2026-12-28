import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';

import { WaterContext } from 'contexts/WaterContext';
import WaterAssesments, { waterTypes } from 'utils/assesments/water';
import FormInspection from './FormInspection';

jest.mock('api', () => ({}));
jest.mock('contexts/WaterContext', () => ({
  WaterContext: require('react').createContext({})
}));
jest.mock('react-router-dom', () => ({
  useNavigate: () => () => {},
  useSearchParams: () => [new URLSearchParams()]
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
