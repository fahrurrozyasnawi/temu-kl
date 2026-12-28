import { useCallback, useRef, useState } from 'react';

// Mencegah pengiriman ganda. Panggil unlock() hanya jika pengiriman gagal.
const useSubmitLock = () => {
  const locked = useRef(false);
  const [isSubmit, setIsSubmit] = useState(false);

  const lock = useCallback(() => {
    if (locked.current) return false;

    locked.current = true;
    setIsSubmit(true);
    return true;
  }, []);

  const unlock = useCallback(() => {
    locked.current = false;
    setIsSubmit(false);
  }, []);

  return { isSubmit, lock, unlock };
};

export default useSubmitLock;
