import UIKit
import WidgetKit
import notify

/// The button of the home screen widget, from iOS 17 on. iOS runs it here in
/// the app, without opening it: see PressRadio in plugins/iphone.cjs.
public enum RadioButton {
  /// The widget reads it under the same name: see widget/TCafeWidget.swift.
  private static let name = "org.liveradio.listener.playing"
  private static var token: Int32?
  private static var shown: Bool?

  /// Plays or pauses. A closed app first has to start the shared code, which
  /// finds the stream; iOS gives the sound only to a press still going on.
  @MainActor
  public static func press(startApp: () -> Void) async {
    let player = LivePlayer.shared
    player.toggle()
    guard player.isAsking else { return }
    startApp()
    for _ in 0..<80 where player.isAsking {
      try? await Task.sleep(nanoseconds: 250_000_000)
    }
    if player.isAsking { player.pause(.listener) }
  }

  /// The widget is a program of its own. This number is all it needs to know,
  /// it takes no permission from Apple, and it is gone when the app is.
  static func show(_ on: Bool) {
    guard on != shown else { return }
    shown = on
    if token == nil {
      var new: Int32 = 0
      if notify_register_check(name, &new) == 0 { token = new }
    }
    if let token { notify_set_state(token, on ? 1 : 0) }
    WidgetCenter.shared.reloadTimelines(ofKind: "TCafeWidget")
  }
}
