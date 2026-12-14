import { useEffect, useRef } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { setAudioModeAsync } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import { WebView as RNWebView, type WebViewMessageEvent } from 'react-native-webview';

import PadMidi from './modules/pad-midi';
import { WEB_HTML } from './src/webHtml';

// Тот же адрес, что у сайта: сохраняет одно и то же «происхождение» для localStorage.
// В типах пакета параметр по умолчанию `undefined` превращает пропсы в never; явно задаём {}.
const WebView = RNWebView<{}>;
type WebViewRef = RNWebView<{}>;

const BASE_URL = 'https://reutovaspeaker.github.io/drums/';

export default function App() {
  useKeepAwake();
  const web = useRef<WebViewRef>(null);

  useEffect(() => {
    // Звук даже при включённом беззвучном режиме; приложение не делит звук с другими.
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }).catch(() => {});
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

  function onMessage(e: WebViewMessageEvent) {
    let msg: { type?: string; data?: string };
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === 'midi-start') {
      sendDevices(PadMidi ? PadMidi.start() : []);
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
        bounces={false}
        setSupportMultipleWindows={false}
        style={styles.web}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#c8102e' },
  web: { flex: 1, backgroundColor: '#faf8f5' },
});
