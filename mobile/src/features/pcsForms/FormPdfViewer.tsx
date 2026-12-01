import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import WebView from 'react-native-webview';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { getAccessToken } from '../../services/tokenStore';
import { pcsFormViewerUrl } from './pcsFormsApi';
import { parseViewerMessage } from './pcsFormsLogic';

interface FormPdfViewerProps {
  sessionId: string;
  formId: string;
  title: string;
  /** Called once the whole original PDF is available (every page read and checked), with the source version shown. */
  onLoaded: (sourceVersion: number) => void;
  /** Retry after a failure: reloads the form list first, which also renews
   * an expired sign-in, so the viewer then loads with a fresh token. */
  onRetry: () => void;
}

/**
 * The original PCS form, shown in-app: the Worker's viewer page for this
 * applicant's assigned form (the PDF rendered by self-hosted pdf.js), loaded
 * with the applicant's own token — no public URL, no third-party viewer.
 * The WebView stays on that one page: links and new windows are refused.
 * Height is fixed so the page scrolls inside it, under the screen's own
 * scroll, on both platforms.
 */
export function FormPdfViewer({ sessionId, formId, title, onLoaded, onRetry }: FormPdfViewerProps) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const url = pcsFormViewerUrl(sessionId, formId);
  const token = getAccessToken();

  if (failed) {
    return (
      <View testID="form-viewer-error" style={{ padding: theme.spacing.md, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radii.sm, backgroundColor: theme.colors.surface, gap: theme.spacing.sm }}>
        <Text style={[theme.typography.body, { color: theme.colors.text }]}>The form couldn&apos;t be displayed. Check your connection and try again.</Text>
        <Button label="Try again" variant="secondary" onPress={() => { setFailed(false); setAttempt((n) => n + 1); onRetry(); }} />
      </View>
    );
  }

  return (
    <View style={{ height: 520, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radii.sm, overflow: 'hidden', backgroundColor: theme.colors.surface }}>
      <WebView
        key={attempt}
        testID="form-viewer"
        accessibilityLabel={`${title} — original form`}
        source={{ uri: url, headers: token ? { Authorization: `Bearer ${token}` } : {} }}
        originWhitelist={['https://*', 'http://*']}
        onShouldStartLoadWithRequest={(request) => request.url === url}
        setSupportMultipleWindows={false}
        nestedScrollEnabled
        startInLoadingState
        renderLoading={() => (
          <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator accessibilityLabel={`Loading ${title}`} />
          </View>
        )}
        cacheEnabled={false}
        incognito
        onMessage={(event) => {
          const message = parseViewerMessage(event.nativeEvent.data);
          if (!message || message.formId !== formId) return;
          if (message.type === 'loaded') onLoaded(message.sourceVersion);
          else setFailed(true);
        }}
        onHttpError={() => setFailed(true)}
        onError={() => setFailed(true)}
      />
    </View>
  );
}
