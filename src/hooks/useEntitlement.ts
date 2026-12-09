// Bir aboneliğin açık olup olmadığını izler (satın alma, geri yükleme, iade ve
// iptallerde kendiliğinden güncellenir). null = henüz bilinmiyor.
import { useEffect, useState } from 'react';
import { EntitlementId, hasEntitlement, onEntitlementsChange } from '../services/subscriptions';

export function useEntitlement(id: EntitlementId): boolean | null {
  const [active, setActive] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    const refresh = () => { hasEntitlement(id).then(v => { if (alive) setActive(v); }); };
    refresh();
    const off = onEntitlementsChange(refresh);
    return () => { alive = false; off(); };
  }, [id]);
  return active;
}
