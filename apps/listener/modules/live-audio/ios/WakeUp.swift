import Foundation
import UIKit

#if canImport(AlarmKit)
  import ActivityKit
  import AlarmKit
  import AppIntents
  import SwiftUI
#endif

/// The app's own target makes the button that plays the radio: iOS looks for
/// such buttons there and not in a module. See plugins/iphone.cjs.
@objc public protocol ListenButton {
  /// A LiveActivityIntent.
  @objc func intent() -> Any
}

/// The alarm. Apple lets apps ring from iOS 26 on: the iPhone plays its own
/// alarm sound, also in silent mode and with the app closed, and offers a
/// button that opens the radio. What was chosen lies in UserDefaults, written
/// by src/alarm.ts.
public enum WakeUp {
  /// The app has one alarm, so it always has the same name.
  private static let id = UUID(uuidString: "7C4F3E0A-5B1D-4E57-9A35-1D0C5A2F6B11")!
  private static var last: Task<Bool, Never>?

  private struct Chosen: Decodable {
    let hour: Int
    let minute: Int
    let days: String
    /// The next time it rings, in milliseconds.
    let at: Double
    let title: String
    let listen: String
    let stop: String
  }

  /// "yes", "no", "unasked" or, before iOS 26, "too-old".
  static var state: String {
    #if canImport(AlarmKit)
      if #available(iOS 26.0, *) {
        switch AlarmManager.shared.authorizationState {
        case .authorized: return "yes"
        case .notDetermined: return "unasked"
        default: return "no"
        }
      }
    #endif
    return "too-old"
  }

  static func openSettings() {
    guard let settings = URL(string: UIApplication.openSettingsURLString) else { return }
    UIApplication.shared.open(settings)
  }

  /// Makes the phone follow what was chosen; asks the listener the first time.
  /// Quick changes wait for each other, so that the last one stays.
  @MainActor
  static func follow() async -> Bool {
    let before = last
    let now = Task { () -> Bool in
      _ = await before?.value
      return await schedule()
    }
    last = now
    return await now.value
  }

  /// The button on the alarm: silence it and play the radio.
  @MainActor
  public static func listen() {
    #if canImport(AlarmKit)
      if #available(iOS 26.0, *) { try? AlarmManager.shared.stop(id: id) }
    #endif
    LivePlayer.shared.start()
  }

  private static func schedule() async -> Bool {
    #if canImport(AlarmKit)
      guard #available(iOS 26.0, *) else { return false }
      let alarms = AlarmManager.shared
      // Fails when there is none, which is fine.
      try? alarms.cancel(id: id)
      guard
        let saved = UserDefaults.standard.string(forKey: "alarm"), !saved.isEmpty,
        let chosen = try? JSONDecoder().decode(Chosen.self, from: Data(saved.utf8))
      else { return true }
      do {
        if alarms.authorizationState == .notDetermined {
          _ = try await alarms.requestAuthorization()
        }
        guard alarms.authorizationState == .authorized else { return false }
        _ = try await alarms.schedule(id: id, configuration: configuration(chosen))
        return true
      } catch {
        return false
      }
    #else
      return false
    #endif
  }

  #if canImport(AlarmKit)
    @available(iOS 26.0, *)
    private struct Nothing: AlarmMetadata {}

    @available(iOS 26.0, *)
    private static func configuration(
      _ chosen: Chosen
    ) -> AlarmManager.AlarmConfiguration<Nothing> {
      let maker = (NSClassFromString("TCafeListenButton") as? NSObject.Type)?.init()
      let intent = (maker as? ListenButton)?.intent() as? any LiveActivityIntent
      let alert = AlarmPresentation.Alert(
        title: LocalizedStringResource(stringLiteral: chosen.title),
        stopButton: AlarmButton(
          text: LocalizedStringResource(stringLiteral: chosen.stop),
          textColor: .white, systemImageName: "stop.fill"),
        secondaryButton: intent == nil
          ? nil
          : AlarmButton(
            text: LocalizedStringResource(stringLiteral: chosen.listen),
            textColor: .white, systemImageName: "play.fill"),
        secondaryButtonBehavior: intent == nil ? nil : .custom)
      return .alarm(
        schedule: schedule(chosen),
        attributes: AlarmAttributes(
          presentation: AlarmPresentation(alert: alert),
          metadata: Nothing(),
          tintColor: Color(red: 0.92, green: 0.35, blue: 0.21)),
        secondaryIntent: intent)
    }

    @available(iOS 26.0, *)
    private static func schedule(_ chosen: Chosen) -> Alarm.Schedule {
      if chosen.days == "once" {
        return .fixed(Date(timeIntervalSince1970: chosen.at / 1000))
      }
      let weekdays: [Locale.Weekday] = [.monday, .tuesday, .wednesday, .thursday, .friday]
      return .relative(
        .init(
          time: .init(hour: chosen.hour, minute: chosen.minute),
          repeats: .weekly(
            chosen.days == "weekdays" ? weekdays : weekdays + [.saturday, .sunday])))
    }
  #endif
}
