import ExpoModulesCore
import UIKit

/// Where Apple brings the station's notifications, also with the app closed.
enum Push {
  private static var waiting: [UUID: (String) -> Void] = [:]

  /// "" when Apple does not answer: there is no connection, or the app was
  /// signed without notifications. Only on the main thread.
  static func address(_ answer: @escaping (String) -> Void) {
    let id = UUID()
    Push.waiting[id] = answer
    UIApplication.shared.registerForRemoteNotifications()
    DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
      Push.waiting.removeValue(forKey: id)?("")
    }
  }

  static func found(_ address: String) {
    let answers = Push.waiting.values
    Push.waiting = [:]
    answers.forEach { $0(address) }
  }
}

/// iOS tells these things only to the app itself; Expo passes them on.
public class PushDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Later than this, iOS would not say that a notification opened the app.
    _ = Notices.shared
    return true
  }

  public func application(
    _ application: UIApplication,
    didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
  ) {
    Push.found(deviceToken.map { String(format: "%02x", $0) }.joined())
  }

  public func application(
    _ application: UIApplication,
    didFailToRegisterForRemoteNotificationsWithError error: Error
  ) {
    Push.found("")
  }
}
