import AppIntents
import SwiftUI
import WidgetKit
import notify

/// The radio on the home screen: Singing chai, the show and its hosts. iOS
/// draws it about once an hour and not with every song, so it never names one.
/// From iOS 17 on its button plays and pauses by itself; before, pressing the
/// widget opens the app, which plays. plugins/iphone.cjs puts it in the app.
@main
struct TCafeWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "TCafeWidget", provider: Station()) { RadioView(show: $0) }
      .configurationDisplayName("TCafe Live")
      .description("Play the radio from your home screen")
      .supportedFamilies([.systemSmall, .systemMedium])
      .contentMarginsDisabled()
  }
}

/// Only the button's name: iOS runs the one in the app, from plugins/iphone.cjs.
@available(iOS 17.0, *)
struct PressRadio: AudioPlaybackIntent {
  static let title: LocalizedStringResource = "Play or pause TCafe Live"
  static let isDiscoverable = false

  func perform() async throws -> some IntentResult { .result() }
}

/// What the app says in modules/live-audio/ios/RadioButton.swift. Without the
/// app it is 0.
private func radioPlays() -> Bool {
  var token: Int32 = 0
  var state: UInt64 = 0
  guard notify_register_check("org.liveradio.listener.playing", &token) == 0 else { return false }
  defer { notify_cancel(token) }
  return notify_get_state(token, &state) == 0 && state == 1
}

/// Without a title it says only the station's name.
struct Show: TimelineEntry {
  let date: Date
  var title: String?
  var hosts: String?
  var on = false
}

/// The show on air, until the next one. iOS draws the widget again after every
/// press, and the button must not wait for the station then.
private struct Kept: Codable {
  let until: Date
  let title: String?
  let hosts: String?

  private static let file = FileManager.default
    .urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("show.json")

  static func read() -> Kept? {
    guard let data = try? Data(contentsOf: file),
      let kept = try? JSONDecoder().decode(Kept.self, from: data), kept.until > Date()
    else { return nil }
    return kept
  }

  func write() { try? JSONEncoder().encode(self).write(to: Self.file) }
}

struct Station: TimelineProvider {
  private struct Status: Decodable {
    struct Block: Decodable {
      let title: String
      let hostName: String
    }
    let live: Bool
    let currentShow: Block?
  }

  func placeholder(in context: Context) -> Show { Show(date: Date()) }

  func getSnapshot(in context: Context, completion: @escaping (Show) -> Void) {
    read { completion(now($0)) }
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Show>) -> Void) {
    if let kept = Kept.read() {
      let show = Show(date: Date(), title: kept.title, hosts: kept.hosts)
      return completion(Timeline(entries: [now(show)], policy: .after(kept.until)))
    }
    read { show in
      let time = Date()
      // Shows change on the hour. Not all phones ask in the same minute.
      let change = Calendar.current.nextDate(
        after: time, matching: DateComponents(minute: Int.random(in: 1...5)),
        matchingPolicy: .nextTime)
      let soon = time.addingTimeInterval(15 * 60)
      let next = show == nil ? soon : change ?? soon
      if let show { Kept(until: next, title: show.title, hosts: show.hosts).write() }
      completion(Timeline(entries: [now(show)], policy: .after(next)))
    }
  }

  private func now(_ show: Show?) -> Show {
    Show(date: Date(), title: show?.title, hosts: show?.hosts, on: radioPlays())
  }

  private func read(_ answer: @escaping (Show?) -> Void) {
    let address = URL(string: "https://telugu-live-radio-api.fly.dev/api/station")!
    let request = URLRequest(
      url: address, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
    URLSession.shared.dataTask(with: request) { data, _, _ in
      guard let data, let status = try? JSONDecoder().decode(Status.self, from: data) else {
        return answer(nil)
      }
      let show = status.live ? status.currentShow : nil
      answer(Show(date: Date(), title: show?.title, hosts: show?.hostName))
    }.resume()
  }
}

struct RadioView: View {
  @Environment(\.widgetFamily) private var family
  let show: Show

  var body: some View {
    if #available(iOS 17.0, *) {
      // Anywhere else it opens the app, as on Android.
      drawn
    } else {
      drawn
        .widgetURL(URL(string: "live-radio://listen"))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Play TCafe Live")
    }
  }

  private var drawn: some View {
    let small = family == .systemSmall
    return Group {
      if small { smallOne } else { wideOne }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .modifier(Backdrop(small: small))
  }

  private var smallOne: some View {
    picture("live_audio_chai")
      .resizable()
      .accessibilityHidden(true)
      .scaledToFit()
      .padding(10)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .overlay(alignment: .bottomTrailing) { button(40).padding(12) }
  }

  private var wideOne: some View {
    HStack(spacing: 10) {
      picture("live_audio_chai").resizable().accessibilityHidden(true)
        .scaledToFit().padding(.vertical, 10)
      VStack(alignment: .leading, spacing: 2) {
        Text(show.title ?? "TCafe Live")
          .font(.headline)
          .foregroundColor(.white)
          .lineLimit(2)
        Text(show.hosts.flatMap { $0.isEmpty ? nil : $0 } ?? "Telugu Radio")
          .font(.subheadline)
          .foregroundColor(Color(red: 1, green: 0.85, blue: 0.57))
          .lineLimit(2)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      button(52)
    }
    .padding(.leading, 8)
    .padding(.trailing, 16)
  }

  @ViewBuilder
  private func button(_ size: CGFloat) -> some View {
    if #available(iOS 17.0, *) {
      Button(intent: PressRadio()) { face(size, on: show.on) }
        .buttonStyle(.plain)
        .accessibilityLabel(show.on ? "Pause TCafe Live" : "Play TCafe Live")
    } else {
      face(size, on: false)
    }
  }

  private func face(_ size: CGFloat, on: Bool) -> some View {
    Image(systemName: on ? "pause.fill" : "play.fill")
      .font(.system(size: size * 0.42))
      .foregroundColor(Color(red: 0.1, green: 0.06, blue: 0.13))
      .offset(x: on ? 0 : size * 0.04)
      .frame(width: size, height: size)
      .background(Circle().fill(Color(red: 1, green: 0.85, blue: 0.57)))
  }
}

/// The same pictures as the Android widget's.
private func picture(_ name: String) -> Image {
  let path = Bundle.main.path(forResource: name, ofType: "webp")
  return Image(uiImage: path.flatMap { UIImage(contentsOfFile: $0) } ?? UIImage())
}

private struct Backdrop: ViewModifier {
  let small: Bool

  private var scene: some View {
    picture(small ? "live_audio_scene_small" : "live_audio_scene_wide")
      .resizable()
      .scaledToFill()
      .overlay { if !small { shade } }
  }

  /// Keeps the words readable on the bright sky, and only there: it is
  /// Android's live_audio_shade.xml. The small one has no words.
  private var shade: some View {
    let dark = Color(red: 0.1, green: 0.06, blue: 0.13)
    return LinearGradient(
      colors: [dark.opacity(0), dark.opacity(0.6), dark.opacity(0.45)],
      startPoint: .leading, endPoint: .trailing)
  }

  func body(content: Content) -> some View {
    if #available(iOS 17.0, *) {
      content.containerBackground(for: .widget) { scene }
    } else {
      content.background(scene).clipped()
    }
  }
}
