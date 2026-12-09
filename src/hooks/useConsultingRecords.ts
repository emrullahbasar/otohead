import { useState, useCallback, useRef } from 'react';
import { fetchConsultingRecords, ConsultingRecord } from '../services/suggestionApi';

export const useConsultingRecords = () => {
  const [records, setRecords] = useState<ConsultingRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded,  setLoaded]  = useState(false);
  const [error,   setError]   = useState('');
  // Modal açılışı ve takip mesajı gönderimi aynı anda yükleme başlatabilir;
  // yavaş kalan ESKİ yanıt yenisinin (yeni mesaj balonunun) üzerine yazmasın.
  const seqRef = useRef(0);

  const load = useCallback(async () => {
    const seq = ++seqRef.current;
    setLoading(true);
    setError('');
    try {
      const items = await fetchConsultingRecords();
      if (seq !== seqRef.current) return;
      setRecords(items);
      setLoaded(true);
    } catch (err) {
      if (seq !== seqRef.current) return;
      setError(err instanceof Error ? err.message : 'Kayıtlar yüklenemedi.');
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, []);

  return { records, loading, loaded, error, load };
};
