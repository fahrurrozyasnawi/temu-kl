import { logError } from './logError';

test('tidak mencetak token maupun isi request', () => {
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

  logError('err', {
    message: 'gagal',
    config: {
      method: 'post',
      url: '/resident',
      headers: { Authorization: 'Bearer rahasia' },
      data: '{"nik":"123"}'
    },
    response: { status: 500, data: { nik: '123' } }
  });

  const printed = JSON.stringify(spy.mock.calls);
  expect(printed).toContain('/resident');
  expect(printed).not.toContain('rahasia');
  expect(printed).not.toContain('123');
});
