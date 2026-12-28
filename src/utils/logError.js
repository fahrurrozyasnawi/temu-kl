// Objek error axios memuat token dan isi request, jadi hanya ringkasannya
// yang dicetak.
export const logError = (context, error) => {
  const { method, url } = error?.config || {};

  console.error(context, {
    message: error?.message,
    code: error?.code,
    status: error?.response?.status,
    method,
    url
  });
};
