import SwiftUI
import WidgetKit

/// The radio on the home screen: Singing chai, the show and its hosts. iOS
/// draws it about once an hour and not with every song, so it never names one.
/// Pressing it opens the app, which plays. plugins/iphone.cjs puts it in the app.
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

/// Without a title it says only the station's name.
struct Show: TimelineEntry {
  let date: Date
  var title: String?
  var hosts: String?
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
    read { completion($0 ?? Show(date: Date())) }
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Show>) -> Void) {
    read { show in
      let now = Date()
      // Shows change on the hour. Not all phones ask in the same minute.
      let change = Calendar.current.nextDate(
        after: now, matching: DateComponents(minute: Int.random(in: 1...5)),
        matchingPolicy: .nextTime)
      let soon = now.addingTimeInterval(15 * 60)
      completion(
        Timeline(
          entries: [show ?? Show(date: now)],
          policy: .after(show == nil ? soon : change ?? soon)))
    }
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
    let small = family == .systemSmall
    Group {
      if small { smallOne } else { wideOne }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .modifier(Backdrop(name: small ? "live_audio_scene_small" : "live_audio_scene_wide"))
    .widgetURL(URL(string: "live-radio://listen"))
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("Play TCafe Live")
  }

  private var smallOne: some View {
    picture("live_audio_chai")
      .resizable()
      .scaledToFit()
      .padding(10)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .overlay(alignment: .bottomTrailing) { play(40).padding(12) }
  }

  private var wideOne: some View {
    HStack(spacing: 10) {
      picture("live_audio_chai").resizable().scaledToFit().padding(.vertical, 10)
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
      play(52)
    }
    .padding(.leading, 8)
    .padding(.trailing, 16)
  }

  private func play(_ size: CGFloat) -> some View {
    Image(systemName: "play.fill")
      .font(.system(size: size * 0.42))
      .foregroundColor(Color(red: 0.1, green: 0.06, blue: 0.13))
      .offset(x: size * 0.04)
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
  let name: String

  private var scene: some View {
    picture(name)
      .resizable()
      .scaledToFill()
      .overlay(Color.black.opacity(0.28))
  }

  func body(content: Content) -> some View {
    if #available(iOS 17.0, *) {
      content.containerBackground(for: .widget) { scene }
    } else {
      content.background(scene).clipped()
    }
  }
}
