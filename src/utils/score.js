// Aturan skor tiap modul, dipakai bersama oleh penilaian online dan offline.

const sumItems = (items, getPoint) =>
  (items || []).reduce((total, item) => {
    if (!item || typeof item !== 'object') return total;

    return total + getPoint(item) + sumItems(item.children, getPoint);
  }, 0);

// TFU: jumlah bobot jawaban "Ya". Template Gereja & Masjid tidak punya bobot,
// sehingga tiap jawaban dihitung 1 seperti bobot modul TFU lainnya.
export const calculateTFUScore = (assesments) =>
  sumItems(assesments, (item) =>
    item.value === 'Ya' ? Number(item.weight) || 1 : 0
  );

// TPP: jumlah nilai ketidaksesuaian (jawaban "Tidak")
export const calculateTPPScore = (assesments) =>
  sumItems(assesments, (item) =>
    item.value === 'Tidak' ? Number(item.score) || 0 : 0
  );

export const calculateHealthyHouseScore = (assesments, type) => {
  if (type === 'Jamban Keluarga') {
    // hanya bagian diagnosa risiko yang dihitung
    return sumItems(assesments?.[1]?.children, (item) =>
      item.value === 'Ya' ? 1 : 0
    );
  }

  if (type === 'Sanitasi Rumah Sehat') {
    return sumItems(assesments, (item) => (item.value === 'Ya' ? 10 : 0));
  }

  return undefined;
};

export const calculateWaterScore = (assesments) =>
  sumItems(assesments, (item) => (item.value === 'Ya' ? 1 : 0));
