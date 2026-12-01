import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { Screen } from '../Screen';
import { NativeHeaderContext } from '../NativeHeaderContext';

// Real-device UAT (Build 9): under the onboarding stack's native header every
// step showed ~59pt of blank space above its title — the header already covers
// the top safe area, and Screen added it again.
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 59, left: 0, right: 0, bottom: 34 } };
const show = (underHeader: boolean) => render(
  <SafeAreaProvider initialMetrics={METRICS}><ThemeProvider>
    <NativeHeaderContext.Provider value={underHeader}><Screen><Text>Body</Text></Screen></NativeHeaderContext.Provider>
  </ThemeProvider></SafeAreaProvider>,
);

describe('Screen safe area', () => {
  it('a headerless screen keeps the top and bottom safe areas', () => {
    show(false);
    expect(screen.UNSAFE_getByType(SafeAreaView).props.edges).toEqual(['top', 'bottom']);
  });

  it('under a native header the top safe area is left to the header (no double gap); the bottom is kept', () => {
    show(true);
    expect(screen.UNSAFE_getByType(SafeAreaView).props.edges).toEqual(['bottom']);
  });
});
