import { useEffect, useRef, useState } from 'react';
import { AppState, Image, Share, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { setAudioModeAsync } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import { WebView as RNWebView, type WebViewMessageEvent } from 'react-native-webview';

import PadMidi from './modules/pad-midi';
import { GTR_HTML, WEB_HTML } from './src/webHtml';

// Тот же адрес, что у сайта: сохраняет одно и то же «происхождение» для localStorage.
// В типах пакета параметр по умолчанию `undefined` превращает пропсы в never; явно задаём {}.
const WebView = RNWebView<{}>;
type WebViewRef = RNWebView<{}>;

// Ловит ошибки страницы и сообщает, что её скрипт запустился.
const BOOT_JS = `
  window.onerror = function (m, src, line) {
    try { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'jserror', data: String(m) + ' @' + line })); } catch (e) {}
  };
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () {
      try { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready', data: String(!!document.getElementById('today')) })); } catch (e) {}
    }, 300);
  });
  true;
`;

const BASE_URL = 'https://reutovaspeaker.github.io/drums/';
// Гитара открывается отдельным экраном прямо с сайта: у страницы с настоящего https-адреса
// WKWebView даёт доступ к микрофону. Без интернета — встроенная копия (уроки и «Послушать»).
const GUITAR_URL = BASE_URL + 'guitar/';

export default function App() {
  useKeepAwake();
  const web = useRef<WebViewRef>(null);
  const [ready, setReady] = useState(false);
  const [diag, setDiag] = useState<string[]>([]);
  const gtrWeb = useRef<WebViewRef>(null);
  const [gtr, setGtr] = useState<null | 'web' | 'local'>(null);
  const note = (m: string) => setDiag((d) => [...d.slice(-5), m]);

  useEffect(() => {
    const t = setTimeout(() => setDiag((d) => (d.length ? d : ['Страница не ответила за 8 секунд'])), 8000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    // Звук даже при включённом беззвучном режиме; приложение не делит звук с другими.
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }).catch(() => {});
  }, []);

  useEffect(() => {
    // Свёрнуто или экран заблокирован: страница глушит звук и убирает тихую дорожку
    // с экрана блокировки. WebView не всегда сам сообщает странице, что она скрыта.
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') {
        web.current?.injectJavaScript('window.appBackground&&window.appBackground();true;');
        gtrWeb.current?.injectJavaScript('window.gtrStop&&window.gtrStop();true;');
      }
      else PadMidi?.lockZoom?.()?.catch(() => {});
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!PadMidi) return;
    const noteSub = PadMidi.addListener('onNote', ({ note, velocity }) => {
      web.current?.injectJavaScript(`window.padNote&&window.padNote(${note | 0},${velocity | 0});true;`);
    });
    const devSub = PadMidi.addListener('onDevices', ({ names }) => sendDevices(names));
    return () => {
      noteSub.remove();
      devSub.remove();
    };
  }, []);

  function sendDevices(names: string[]) {
    web.current?.injectJavaScript(`window.padDevices&&window.padDevices(${JSON.stringify(names)});true;`);
  }

  async function setReminders(on: boolean, time: string, skipToday: boolean) {
    if (!PadMidi) return;
    if (!on) {
      PadMidi.cancelReminders();
      return;
    }
    const granted = await PadMidi.requestNotifications().catch(() => false);
    if (granted) {
      const [h, m] = time.split(':').map((x) => parseInt(x, 10));
      PadMidi.scheduleReminders(h || 0, m || 0, 'Музыка каждый день', 'Может, потренируемся?', skipToday);
    }
    web.current?.injectJavaScript(`window.remindStatus&&window.remindStatus(${granted ? 'true' : 'false'});true;`);
  }

  function onMessage(e: WebViewMessageEvent) {
    let msg: { type?: string; data?: string; on?: boolean; time?: string; skipToday?: boolean };
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === 'ready') {
      setReady(true);
      // Старая сборка модуля без lockZoom не ломается: вызов просто пропускается.
      PadMidi?.lockZoom?.()?.catch(() => {});
    } else if (msg.type === 'jserror') {
      note('Ошибка страницы: ' + msg.data);
    } else if (msg.type === 'guitar') {
      setGtr('web');
    } else if (msg.type === 'close-guitar') {
      setGtr(null);
      setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix', allowsRecording: false }).catch(() => {});
    } else if (msg.type === 'mic') {
      // Гитара слушает микрофон: запись разрешаем только пока он включён, звук остаётся в динамике.
      setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix', allowsRecording: msg.on === true }).catch(() => {});
    } else if (msg.type === 'midi-start') {
      sendDevices(PadMidi ? PadMidi.start() : []);
    } else if (msg.type === 'remind') {
      setReminders(msg.on === true, msg.time ?? '19:00', msg.skipToday === true);
    } else if (msg.type === 'midi-bt') {
      PadMidi?.showBluetooth().catch(() => {});
    } else if (msg.type === 'export' && typeof msg.data === 'string') {
      Share.share({ message: msg.data, title: 'Прогресс по барабанам' }).catch(() => {});
    }
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <WebView
        ref={web}
        source={{ html: WEB_HTML, baseUrl: BASE_URL }}
        originWhitelist={['*']}
        onMessage={onMessage}
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        mediaCapturePermissionGrantType="grant"
        bounces={false}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        webviewDebuggingEnabled
        injectedJavaScriptBeforeContentLoaded={BOOT_JS}
        onError={(e) => note('Не загрузилось: ' + e.nativeEvent.description + ' (' + e.nativeEvent.code + ')')}
        onContentProcessDidTerminate={() => {
          note('Страница перезапущена');
          web.current?.reload();
        }}
        style={styles.web}
      />
      {gtr && (
        <View style={styles.gtr}>
          <WebView
            ref={gtrWeb}
            source={gtr === 'web' ? { uri: GUITAR_URL } : { html: GTR_HTML, baseUrl: GUITAR_URL }}
            originWhitelist={['*']}
            onMessage={onMessage}
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback
            mediaCapturePermissionGrantType="grant"
            bounces={false}
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustContentInsets={false}
            webviewDebuggingEnabled
            onError={() => setGtr((g) => (g === 'web' ? 'local' : g))}
            onHttpError={() => setGtr((g) => (g === 'web' ? 'local' : g))}
            style={styles.web}
          />
        </View>
      )}
      {!ready && (
        <View style={styles.overlay} pointerEvents="none">
          <Image source={require('./assets/splash-icon.png')} style={styles.logo} />
          <Text style={styles.title}>Музыка каждый день</Text>
          {diag.map((d, i) => (
            <Text key={i} style={styles.diag}>
              {d}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1d1a1f' },
  web: { flex: 1, backgroundColor: '#faf8f5' },
  gtr: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0e6b58' },
  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: '#1d1a1f',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logo: { width: 200, height: 200, marginBottom: 8 },
  title: { color: '#fff', fontSize: 28, fontWeight: '800', marginBottom: 16, textAlign: 'center' },
  diag: { color: '#fff', fontSize: 15, textAlign: 'center', marginTop: 6 },
});
