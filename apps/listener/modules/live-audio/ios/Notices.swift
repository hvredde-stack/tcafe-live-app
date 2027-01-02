import UserNotifications

/// Notifications on this phone: those the app shows by itself while it runs, and
/// what iOS says about those that came from the station.
final class Notices: NSObject, UNUserNotificationCenterDelegate {
  static let shared = Notices()

  private override init() {
    super.init()
    UNUserNotificationCenter.current().delegate = self
  }

  func allow(_ answer: @escaping (Bool) -> Void) {
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) {
      allowed, _ in answer(allowed)
    }
  }

  func show(title: String, body: String) {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    UNUserNotificationCenter.current().add(
      UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil))
  }

  // Without this, iOS hides them while the app is open.
  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    willPresent notification: UNNotification,
    withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    done([.banner, .list])
  }

  // One from the station says "tap to listen".
  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse,
    withCompletionHandler done: @escaping () -> Void
  ) {
    let pressed = response.actionIdentifier == UNNotificationDefaultActionIdentifier
    if pressed, response.notification.request.trigger is UNPushNotificationTrigger {
      DispatchQueue.main.async { LivePlayer.shared.start() }
    }
    done()
  }
}
