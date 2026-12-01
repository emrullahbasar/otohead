// Rapordaki fotoğraflar için tam ekran görüntüleyici: kaydırarak fotoğraflar
// arasında gezinme, iki parmakla yakınlaştırma, çift dokunuşla 2,5x büyütme,
// büyütülmüşken sürükleyerek detaya bakma.
import React, { useMemo, useRef, useState } from 'react';
import {
  Animated, FlatList, Image, Modal, Pressable, StatusBar, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

interface Props {
  photos: string[];
  index: number | null;          // null → kapalı
  onClose: () => void;
}

export default function PhotoViewer({ photos, index, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  return (
    <Modal visible={index !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}
      onShow={() => setCurrent(index ?? 0)}>
      {/* Modal Android'de ayrı bir pencere; jestler için kendi kök görünümü gerekir. */}
      <GestureHandlerRootView style={st.root}>
        <StatusBar barStyle="light-content" />
        {index !== null && (
          <FlatList
            data={photos}
            keyExtractor={p => p}
            horizontal
            pagingEnabled
            scrollEnabled={!zoomed}
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={e => setCurrent(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => (
              <ZoomableImage uri={item} width={width} height={height} onZoomChange={setZoomed} />
            )}
          />
        )}
        <View style={[st.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
          <Text style={st.counter}>{photos.length > 1 ? `${current + 1} / ${photos.length}` : ''}</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Kapat" style={st.close}>
            <Text style={st.closeText}>Kapat</Text>
          </Pressable>
        </View>
        {!zoomed && (
          <Text style={[st.hint, { bottom: insets.bottom + 20 }]}>Yakınlaştırmak için iki parmakla açın ya da çift dokunun</Text>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

function ZoomableImage({ uri, width, height, onZoomChange }: {
  uri: string; width: number; height: number; onZoomChange: (z: boolean) => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const st8 = useRef({ scale: 1, x: 0, y: 0, startX: 0, startY: 0, startScale: 1 }).current;
  const [isZoomed, setIsZoomed] = useState(false);

  const clampPan = (x: number, y: number, s: number) => {
    const maxX = (width * (s - 1)) / 2;
    const maxY = (height * (s - 1)) / 2;
    return { x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) };
  };

  const apply = (s: number, x: number, y: number, animate = false) => {
    st8.scale = s; st8.x = x; st8.y = y;
    if (animate) {
      Animated.parallel([
        Animated.spring(scale, { toValue: s, useNativeDriver: true, bounciness: 0 }),
        Animated.spring(tx, { toValue: x, useNativeDriver: true, bounciness: 0 }),
        Animated.spring(ty, { toValue: y, useNativeDriver: true, bounciness: 0 }),
      ]).start();
    } else {
      scale.setValue(s); tx.setValue(x); ty.setValue(y);
    }
    const z = s > 1.01;
    if (z !== isZoomed) { setIsZoomed(z); onZoomChange(z); }
  };

  const gesture = useMemo(() => {
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onStart(() => { st8.startScale = st8.scale; })
      .onUpdate(e => {
        const s = Math.max(1, Math.min(MAX_SCALE, st8.startScale * e.scale));
        const p = clampPan(st8.x, st8.y, s);
        apply(s, p.x, p.y);
      })
      .onEnd(() => { if (st8.scale < 1.05) apply(1, 0, 0, true); });

    const pan = Gesture.Pan()
      .runOnJS(true)
      .enabled(isZoomed)
      .onStart(() => { st8.startX = st8.x; st8.startY = st8.y; })
      .onUpdate(e => {
        const p = clampPan(st8.startX + e.translationX, st8.startY + e.translationY, st8.scale);
        apply(st8.scale, p.x, p.y);
      });

    const doubleTap = Gesture.Tap()
      .runOnJS(true)
      .numberOfTaps(2)
      .onEnd(() => {
        if (st8.scale > 1.01) apply(1, 0, 0, true);
        else apply(DOUBLE_TAP_SCALE, 0, 0, true);
      });

    return Gesture.Exclusive(doubleTap, Gesture.Simultaneous(pinch, pan));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isZoomed, width, height]);

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height, justifyContent: 'center', overflow: 'hidden' }}>
        <Animated.View style={{ transform: [{ translateX: tx }, { translateY: ty }, { scale }] }}>
          <Image source={{ uri }} style={{ width, height }} resizeMode="contain" accessibilityLabel="Servis fotoğrafı" />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  top: {
    position: 'absolute', left: 0, right: 0, top: 0,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16,
  },
  counter: { color: '#fff', fontSize: 15, fontWeight: '600' },
  close: { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 18, paddingHorizontal: 14, height: 36, justifyContent: 'center' },
  closeText: { color: '#fff', fontWeight: '700' },
  hint: { position: 'absolute', alignSelf: 'center', color: 'rgba(255,255,255,0.7)', fontSize: 12 },
});
