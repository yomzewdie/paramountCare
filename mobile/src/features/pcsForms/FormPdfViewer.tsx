import { useEffect, useState } from 'react';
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
  /** Fill the space the parent gives it (the read-only handbook) instead of the fixed in-form height. */
  fill?: boolean;
}

/**
 * The original PCS form, shown in-app: the Worker's viewer page for this
 * applicant's assigned form (the PDF rendered by self-hosted pdf.js), loaded
 * with the applicant's own token — no public URL, no third-party viewer.
 * The WebView stays on that one page: links and new windows are refused.
 * Height is fixed so the page scrolls inside it, under the screen's own
 * scroll, on both platforms. Any failure — an error from the page, an HTTP
 * error (e.g. an expired sign-in), the WebView's content process ending, or
 * no report at all within VIEWER_REPORT_TIMEOUT_MS — shows an error with Try
 * again; signing is only offered once the page reports "loaded".
 */
/** How long the viewer may take to report the form displayed (or failed)
 * before the app shows an error itself. Longer than the page's own 60-second
 * open guard (worker/src/services/formViewer.ts), so this only catches a page
 * that can't report at all — e.g. a script that never ran. */
export const VIEWER_REPORT_TIMEOUT_MS = 90_000;

export function FormPdfViewer({ sessionId, formId, title, onLoaded, onRetry, fill = false }: FormPdfViewerProps) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [reported, setReported] = useState(false);
  const url = pcsFormViewerUrl(sessionId, formId);
  const token = getAccessToken();

  // Never leave the applicant on a blank viewer: if the page hasn't said
  // "loaded" or "error" in time, show the error with Try again.
  useEffect(() => {
    if (failed || reported) return;
    const timer = setTimeout(() => setFailed(true), VIEWER_REPORT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [failed, reported, attempt]);

  if (failed) {
    return (
      <View testID="form-viewer-error" style={{ padding: theme.spacing.md, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radii.sm, backgroundColor: theme.colors.surface, gap: theme.spacing.sm }}>
        <Text style={[theme.typography.body, { color: theme.colors.text }]}>The form couldn&apos;t be displayed. Check your connection and try again.</Text>
        <Button label="Try again" variant="secondary" onPress={() => { setFailed(false); setReported(false); setAttempt((n) => n + 1); onRetry(); }} />
      </View>
    );
  }

  return (
    <View testID="form-viewer-frame" style={{ ...(fill ? { flex: 1, minHeight: 360 } : { height: 520 }), borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radii.sm, overflow: 'hidden', backgroundColor: theme.colors.surface }}>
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
          setReported(true);
          if (message.type === 'loaded') onLoaded(message.sourceVersion);
          else setFailed(true);
        }}
        onHttpError={() => setFailed(true)}
        onError={() => setFailed(true)}
        // The page's content process was ended by the system (on iOS, typically
        // for memory): the view would otherwise stay blank white with no error.
        onContentProcessDidTerminate={() => setFailed(true)}
        onRenderProcessGone={() => setFailed(true)}
      />
    </View>
  );
}
