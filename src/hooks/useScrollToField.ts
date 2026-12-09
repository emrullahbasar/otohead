import { useCallback, useRef, RefObject } from 'react';
import { LayoutChangeEvent, ScrollView } from 'react-native';

// Form doğrulama hatasında ekranı HATALI ALANA kaydırmak için (Baymard/NN/g'nin
// form önerisi: hatayı alanın yanında göster ve kullanıcıyı ona götür — eskiden
// ekran hep en üste, isim alanına kayıyordu ve isteğe bağlı isim alanı zorunlu
// sanılıyordu).
//
// Kullanım: form kökü `onFormLayout`'u, her alanın hemen üstüne konan sıfır
// boyutlu işaret View'ı `anchor('alanAdı')`'nı onLayout olarak alır. Alan
// konumu form içine görelidir; formun kaydırma içeriğindeki konumu ile toplanır.
export function useScrollToField(scrollRef: RefObject<ScrollView | null>) {
  const formY = useRef(0);
  const fieldY = useRef<Record<string, number>>({});

  const onFormLayout = useCallback((e: LayoutChangeEvent) => {
    formY.current = e.nativeEvent.layout.y;
  }, []);

  const anchor = useCallback((key: string) => (e: LayoutChangeEvent) => {
    fieldY.current[key] = e.nativeEvent.layout.y;
  }, []);

  const scrollToField = useCallback((key: string | null | undefined) => {
    if (!key) return;
    const y = fieldY.current[key];
    if (y == null) return;
    scrollRef.current?.scrollTo({ y: Math.max(0, formY.current + y - 16), animated: true });
  }, [scrollRef]);

  return { onFormLayout, anchor, scrollToField };
}

export type FieldAnchor = (key: string) => (e: LayoutChangeEvent) => void;
