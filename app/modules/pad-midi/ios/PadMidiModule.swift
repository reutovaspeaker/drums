import ExpoModulesCore
import CoreMIDI
import CoreAudioKit
import UIKit
import UserNotifications
import WebKit

// Принимает MIDI с любого подключённого контроллера (USB‑C или Bluetooth MIDI)
// и отправляет в JS события onNote { note, velocity } и onDevices { names }.
public class PadMidiModule: Module {
  private var client = MIDIClientRef()
  private var inputPort = MIDIPortRef()
  private var started = false
  private var btCloser: BluetoothCloser?
  private var zoomWatch: [ObjectIdentifier: NSKeyValueObservation] = [:]

  public func definition() -> ModuleDefinition {
    Name("PadMidi")

    Events("onNote", "onDevices")

    Function("start") { () -> [String] in
      self.startIfNeeded()
      return self.connectAllSources()
    }

    Function("devices") { () -> [String] in
      return self.sourceNames()
    }

    // Стандартный экран iOS для поиска и подключения Bluetooth MIDI-устройств.
    AsyncFunction("showBluetooth") { (promise: Promise) in
      self.startIfNeeded()
      guard let top = self.appContext?.utilities?.currentViewController() else {
        promise.reject("NO_VC", "Не найден экран для показа окна Bluetooth")
        return
      }
      let bt = CABTMIDICentralViewController()
      bt.title = "Пэд по Bluetooth"
      let nav = UINavigationController(rootViewController: bt)
      let closer = BluetoothCloser { [weak self, weak nav] in
        nav?.dismiss(animated: true) {
          guard let self = self else { return }
          let names = self.connectAllSources()
          self.sendEvent("onDevices", ["names": names])
        }
      }
      self.btCloser = closer
      bt.navigationItem.rightBarButtonItem = UIBarButtonItem(
        barButtonSystemItem: .done, target: closer, action: #selector(BluetoothCloser.close)
      )
      top.present(nav, animated: true)
      promise.resolve(nil)
    }.runOnQueue(.main)

    // Локальные напоминания: сервер и push-сертификаты не нужны, работает с бесплатной подписью.
    AsyncFunction("requestNotifications") { (promise: Promise) in
      UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
        promise.resolve(granted)
      }
    }

    // Ставит напоминания на ближайшие 14 дней в hour:minute. skipToday — сегодня уже позанимались.
    Function("scheduleReminders") { (hour: Int, minute: Int, title: String, body: String, skipToday: Bool) in
      let center = UNUserNotificationCenter.current()
      center.removePendingNotificationRequests(withIdentifiers: (0..<14).map { "practice-\($0)" })
      let cal = Calendar.current
      let now = Date()
      for day in 0..<14 {
        if day == 0 && skipToday { continue }
        guard let date = cal.date(byAdding: .day, value: day, to: now),
              let fire = cal.date(bySettingHour: hour, minute: minute, second: 0, of: date),
              fire > now else { continue }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        let comps = cal.dateComponents([.year, .month, .day, .hour, .minute], from: fire)
        let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: false)
        center.add(UNNotificationRequest(identifier: "practice-\(day)", content: content, trigger: trigger))
      }
    }

    // Страница не должна увеличиваться: двойной тап и щипок выключены прямо в WKWebView,
    // а если масштаб всё же сбился, он сразу возвращается к обычному.
    // Асинхронная: только у AsyncFunction есть runOnQueue, а UIKit трогаем лишь на главном потоке.
    AsyncFunction("lockZoom") {
      self.lockZoomEverywhere()
    }.runOnQueue(.main)

    Function("cancelReminders") {
      UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: (0..<14).map { "practice-\($0)" })
    }

    OnDestroy {
      self.zoomWatch.values.forEach { $0.invalidate() }
      if self.started {
        MIDIPortDispose(self.inputPort)
        MIDIClientDispose(self.client)
      }
    }
  }

  private func lockZoomEverywhere() {
    for scene in UIApplication.shared.connectedScenes {
      guard let ws = scene as? UIWindowScene else { continue }
      for w in ws.windows {
        for wv in webViews(in: w) { lockZoom(wv) }
      }
    }
  }

  private func webViews(in v: UIView) -> [WKWebView] {
    if let wv = v as? WKWebView { return [wv] }
    return v.subviews.flatMap { webViews(in: $0) }
  }

  private func lockZoom(_ wv: WKWebView) {
    let sv = wv.scrollView
    sv.pinchGestureRecognizer?.isEnabled = false
    sv.bouncesZoom = false
    // Двойной тап одним пальцем: этим жестом WebKit увеличивает страницу.
    for v in [sv] + sv.subviews {
      for g in v.gestureRecognizers ?? [] {
        if let t = g as? UITapGestureRecognizer, t.numberOfTapsRequired == 2, t.numberOfTouchesRequired == 1 {
          t.isEnabled = false
        }
      }
    }
    if sv.zoomScale > 1.01 { sv.setZoomScale(1, animated: true) }
    let key = ObjectIdentifier(sv)
    if zoomWatch[key] == nil {
      zoomWatch[key] = sv.observe(\.zoomScale, options: [.new]) { sv, _ in
        if sv.zoomScale > 1.01 {
          DispatchQueue.main.async { sv.setZoomScale(1, animated: true) }
        }
      }
    }
  }

  private func startIfNeeded() {
    if started { return }
    let status = MIDIClientCreateWithBlock("DrumsPadClient" as CFString, &client) { [weak self] notification in
      let id = notification.pointee.messageID
      if id == .msgSetupChanged || id == .msgObjectAdded || id == .msgObjectRemoved {
        DispatchQueue.main.async {
          guard let self = self else { return }
          let names = self.connectAllSources()
          self.sendEvent("onDevices", ["names": names])
        }
      }
    }
    guard status == noErr else { return }

    let portStatus = MIDIInputPortCreateWithProtocol(
      client, "DrumsPadInput" as CFString, ._1_0, &inputPort
    ) { [weak self] eventList, _ in
      self?.handle(eventList)
    }
    guard portStatus == noErr else { return }
    started = true
  }

  @discardableResult
  private func connectAllSources() -> [String] {
    guard started else { return [] }
    let count = MIDIGetNumberOfSources()
    for i in 0..<count {
      let src = MIDIGetSource(i)
      if isNetworkSession(src) { continue }
      // Повторное подключение того же источника безвредно.
      MIDIPortConnectSource(inputPort, src, nil)
    }
    return sourceNames()
  }

  private func sourceNames() -> [String] {
    var names: [String] = []
    let count = MIDIGetNumberOfSources()
    for i in 0..<count {
      let src = MIDIGetSource(i)
      if isNetworkSession(src) { continue }
      var name: Unmanaged<CFString>?
      if MIDIObjectGetStringProperty(src, kMIDIPropertyDisplayName, &name) == noErr, let n = name {
        names.append(n.takeRetainedValue() as String)
      }
    }
    return names
  }

  // Встроенный в iOS сетевой MIDI («Network Session 1») — это не пэд, пропускаем.
  private func isNetworkSession(_ src: MIDIEndpointRef) -> Bool {
    var owner: Unmanaged<CFString>?
    var entity = MIDIEntityRef()
    var device = MIDIDeviceRef()
    if MIDIEndpointGetEntity(src, &entity) == noErr, MIDIEntityGetDevice(entity, &device) == noErr,
       MIDIObjectGetStringProperty(device, kMIDIPropertyDriverOwner, &owner) == noErr,
       let o = owner?.takeRetainedValue() as String?, o.contains("AppleMIDIRTPDriver") {
      return true
    }
    var name: Unmanaged<CFString>?
    if MIDIObjectGetStringProperty(src, kMIDIPropertyDisplayName, &name) == noErr,
       let n = name?.takeRetainedValue() as String? {
      return n.hasPrefix("Network Session") || n.hasPrefix("Сетевой сеанс")
    }
    return false
  }

  // Universal MIDI Packet, MIDI 1.0 channel voice (message type 0x2):
  // [type:4][group:4][status:8][note:8][velocity:8]
  private func handle(_ list: UnsafePointer<MIDIEventList>) {
    for packet in list.unsafeSequence() {
      let count = Int(packet.pointee.wordCount)
      withUnsafeBytes(of: packet.pointee.words) { raw in
        let words = raw.bindMemory(to: UInt32.self)
        var i = 0
        while i < count && i < words.count {
          let w = words[i]
          let type = (w >> 28) & 0xF
          if type == 0x2 {
            let status = (w >> 16) & 0xF0
            let note = Int((w >> 8) & 0x7F)
            let velocity = Int(w & 0x7F)
            if status == 0x90 && velocity > 0 {
              self.sendEvent("onNote", ["note": note, "velocity": velocity])
            }
            i += 1
          } else {
            // Остальные типы пакетов пропускаем по их длине.
            switch type {
            case 0x0, 0x1, 0x2, 0x6, 0x7: i += 1
            case 0x3, 0x4, 0x8, 0x9, 0xA: i += 2
            case 0xB, 0xC: i += 3
            default: i += 4
            }
          }
        }
      }
    }
  }
}

final class BluetoothCloser: NSObject {
  private let onClose: () -> Void
  init(_ onClose: @escaping () -> Void) { self.onClose = onClose }
  @objc func close() { onClose() }
}
