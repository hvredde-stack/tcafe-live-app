import UserNotifications

/// Notifications the app shows by itself, so they need no push server. The app
/// has to be running: open, or playing in the background.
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
}
