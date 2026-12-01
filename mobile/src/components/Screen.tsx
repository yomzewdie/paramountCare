import { forwardRef, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ViewProps } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { useKeyboardOverlap } from './keyboard/useKeyboardOverlap';
import { KeyboardScrollContext } from './keyboard/KeyboardScrollContext';
import { computeScrollDelta } from './keyboard/keyboardMath';
import { NativeHeaderContext } from './NativeHeaderContext';

/** What `measureLayout` measures against: a host view (or a legacy node handle). */
type MeasureAncestor = Parameters<View['measureLayout']>[0];
const isMeasureAncestor = (v: unknown): v is MeasureAncestor =>
  typeof v === 'object' && v !== null && 'measureLayout' in v && typeof v.measureLayout === 'function';

/** The ScrollView's content container — React Native's `getInnerViewRef`, present at runtime but missing from its legacy typings. */
function contentContainerOf(node: ScrollView): MeasureAncestor | null {
  const get: unknown = Reflect.get(node, 'getInnerViewRef');
  if (typeof get !== 'function') return null;
  const inner: unknown = Reflect.apply(get, node, []);
  return isMeasureAncestor(inner) ? inner : null;
}

interface ScreenProps extends ViewProps {
  scroll?: boolean;
  /** A screen's primary action(s) (StepActionBar, a lone Submit button, the
   * save-error banner and offline notice). Two modes, switched here for
   * every screen with no per-screen code:
   *  - keyboard CLOSED: pinned to the bottom, outside the scroll area (the
   *    app's deliberate shared design — always reachable on a long form).
   *  - keyboard OPEN: NOT pinned. It moves to the end of the scrollable
   *    content, so the form gets essentially all of the space above the
   *    keyboard (a pinned footer lifted above the keyboard was measured on
   *    a real iPhone to take over half the screen together with the
   *    keyboard) while Continue/Save remain reachable by scrolling.
   * Exactly one copy is ever rendered. */
  footer?: ReactNode;
}

/**
 * Base layout for every screen: safe-area aware, keyboard-safe, theme
 * background. Ref-forwarded (to the underlying ScrollView when `scroll` is
 * true, a plain View otherwise) so form screens can scroll to an invalid
 * field on failed validation without duplicating this layout.
 *
 * Keyboard behavior (the single place it lives):
 *  - The footer is pinned while the keyboard is closed and becomes part of
 *    the scrollable content while it is open (see `footer`).
 *  - The keyboard's overlap is MEASURED in window coordinates
 *    (useKeyboardOverlap) rather than using KeyboardAvoidingView, which
 *    mixes a parent-relative frame with a window-relative keyboard position
 *    and so under-pads any screen under a native header or above a tab bar,
 *    and which does nothing on Android under mandatory edge-to-edge.
 *  - A focused input is scrolled fully into view (inputs opt in through
 *    KeyboardScrollContext: TextField, SensitiveField, CodeInput, …).
 *  - Dragging the form dismisses the keyboard (interactive on iOS, on-drag
 *    on Android); tapping empty space dismisses it, while taps on buttons,
 *    checkboxes, and pickers still reach them on the FIRST tap
 *    (`keyboardShouldPersistTaps="handled"`).
 */
export const Screen = forwardRef<ScrollView | View, ScreenProps>(function Screen(
  { children, style, scroll = true, footer, onLayout, ...rest },
  ref,
) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // Under a native header the top safe area is already the header's.
  const underNativeHeader = useContext(NativeHeaderContext);
  const containerRef = useRef<View>(null);
  const contentRef = useRef<ScrollView | View | null>(null);
  const scrollY = useRef(0);

  const { overlap, keyboardVisible } = useKeyboardOverlap(containerRef, insets.bottom);
  const keyboardVisibleRef = useRef(keyboardVisible);
  keyboardVisibleRef.current = keyboardVisible;

  // Footer mode: pinned unless the keyboard is up AND there is a scroll
  // area to hold it (a non-scrolling screen has nowhere to put it inline).
  const footerInline = !!footer && scroll && keyboardVisible;

  const setContentRef = useCallback(
    (node: ScrollView | View | null) => {
      contentRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) (ref as { current: ScrollView | View | null }).current = node;
    },
    [ref],
  );

  const margin = theme.spacing.lg;

  const ensureFocusedInputVisible = useCallback(() => {
    if (!scroll) return;
    const input = TextInput.State.currentlyFocusedInput?.();
    const scrollNode = contentRef.current as ScrollView | null;
    const viewport = scrollNode?.getNativeScrollRef?.();
    if (!input || !scrollNode || !viewport) return;
    input.measureInWindow((_ix, iy, _iw, ih) => {
      viewport.measureInWindow((_sx, sy, _sw, sh) => {
        const delta = computeScrollDelta({ inputTop: iy, inputBottom: iy + ih, viewportTop: sy, viewportBottom: sy + sh, margin });
        if (delta !== 0) scrollNode.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
      });
    });
  }, [scroll, margin]);

  const ensureViewVisible = useCallback(
    (view: View) => {
      if (!scroll) return;
      const scrollNode = contentRef.current as ScrollView | null;
      const viewport = scrollNode?.getNativeScrollRef?.();
      if (!scrollNode || !viewport) return;
      view.measureInWindow((_vx, vy, _vw, vh) => {
        viewport.measureInWindow((_sx, sy, _sw, sh) => {
          const delta = computeScrollDelta({ inputTop: vy, inputBottom: vy + vh, viewportTop: sy, viewportBottom: sy + sh, margin });
          if (delta !== 0) scrollNode.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
        });
      });
    },
    [scroll, margin],
  );

  const scrollViewToTop = useCallback(
    (view: View) => {
      if (!scroll) return;
      const scrollNode = contentRef.current as ScrollView | null;
      if (!scrollNode) return;
      const gap = theme.spacing.sm;
      const container = contentContainerOf(scrollNode);
      if (container) {
        // Measured within the scroll content, so the target does not depend on the current
        // scroll offset (which the content above may just have invalidated by collapsing).
        view.measureLayout(container, (_x, y) => scrollNode.scrollTo({ y: Math.max(0, y - gap), animated: true }));
        return;
      }
      const viewport = scrollNode.getNativeScrollRef?.();
      if (!viewport) return;
      view.measureInWindow((_vx, vy) => {
        viewport.measureInWindow((_sx, sy) => scrollNode.scrollTo({ y: Math.max(0, scrollY.current + vy - sy - gap), animated: true }));
      });
    },
    [scroll, theme.spacing.sm],
  );

  // A signature stroke in progress must not become a scroll gesture.
  const [scrollLocked, setScrollLocked] = useState(false);

  // The keyboard just appeared/changed: once the padded layout has settled,
  // make sure the field being edited is still visible.
  useEffect(() => {
    if (!keyboardVisible) return;
    const id = requestAnimationFrame(ensureFocusedInputVisible);
    return () => cancelAnimationFrame(id);
  }, [keyboardVisible, overlap, ensureFocusedInputVisible]);

  const keyboardScroll = useMemo(
    () => ({ ensureFocusedInputVisible, ensureViewVisible, scrollViewToTop, setScrollLocked }),
    [ensureFocusedInputVisible, ensureViewVisible, scrollViewToTop],
  );

  const handleContentLayout = useCallback(
    (e: LayoutChangeEvent) => {
      onLayout?.(e);
      // The scroll viewport just resized (keyboard opened/closed).
      if (keyboardVisibleRef.current) ensureFocusedInputVisible();
    },
    [onLayout, ensureFocusedInputVisible],
  );

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
  }, []);

  const scrollProps = scroll
    ? {
        contentContainerStyle: [styles.content, { padding: theme.spacing.lg }],
        keyboardShouldPersistTaps: 'handled' as const,
        keyboardDismissMode: Platform.OS === 'ios' ? ('interactive' as const) : ('on-drag' as const),
        onScroll: handleScroll,
        scrollEventThrottle: 16,
        scrollEnabled: !scrollLocked,
      }
    : { style: [styles.content, { padding: theme.spacing.lg }] };
  const Content = scroll ? ScrollView : View;

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.colors.background }]} edges={underNativeHeader ? ['bottom'] : ['top', 'bottom']}>
      <KeyboardScrollContext.Provider value={keyboardScroll}>
        <View ref={containerRef} testID="screen-keyboard-container" style={[styles.flex, { paddingBottom: overlap }]}>
          <Content ref={setContentRef as never} {...scrollProps} {...rest} onLayout={handleContentLayout} style={[!scroll && scrollProps.style, style]}>
            {children}
            {footerInline ? (
              <View
                testID="screen-footer-inline"
                style={{ marginTop: theme.spacing.lg, paddingTop: theme.spacing.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border }}
              >
                {footer}
              </View>
            ) : null}
          </Content>
          {footer && !footerInline ? (
            <View
              testID="screen-footer-pinned"
              style={[styles.footer, { backgroundColor: theme.colors.background, borderTopColor: theme.colors.border, padding: theme.spacing.lg }]}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardScrollContext.Provider>
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
});
