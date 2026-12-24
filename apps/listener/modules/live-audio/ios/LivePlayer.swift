import AVFoundation
import MediaPlayer
import Network
import UIKit

/// One live stream. Pausing drops the connection and playing opens a new one,
/// so the listener always hears the station as it is now. The lock screen,
/// headset buttons and the app all end up in `play` and `pause` here.
///
/// It reports what happens but does not decide when to retry: that is the
/// shared policy in src/radio.ts. While sound is wanted it reports at least
/// once a second, also with the screen locked.
///
/// Use on the main thread only. The Android twin is LivePlayer.kt.
final class LivePlayer {
  static let shared = LivePlayer()

  enum PausedBy: String {
    case listener
    case headphones
    case otherApp = "other-app"
  }

  private var watcher: ObjectIdentifier?
  private var changed: (([String: Any?]) -> Void)?
  private var online: (() -> Void)?
  private var asked: (() -> Void)?

  /// The car's screen follows the song and the play button.
  var songChanged: (() -> Void)?

  private var url: String?
  private var wanted = false
  /// Play was pressed outside the app before it knew the stream.
  private var requested = false
  private var interrupted = false
  private var failed = false
  private var pausedBy: PausedBy?
  private var connection = 0

  private var player = AVPlayer()
  private var watches: [NSKeyValueObservation] = []
  private var itemWatch: NSKeyValueObservation?
  private var report: DispatchWorkItem?
  private var awake = UIBackgroundTaskIdentifier.invalid

  private var info: [String: Any] = [:]
  private var shownRate: Double?
  private let network = NWPathMonitor()
  private var lastPath: String?

  private var session: AVAudioSession { .sharedInstance() }

  private init() {
    prepareSession()
    preparePlayer()
    watchPhone()
    prepareLockScreen()
    describe(title: "TCafe Live", artist: "", show: "Telugu Radio")
  }

  // MARK: What the app asks for

  func watch(
    _ owner: AnyObject,
    changed: @escaping ([String: Any?]) -> Void,
    online: @escaping () -> Void,
    asked: @escaping () -> Void
  ) {
    watcher = ObjectIdentifier(owner)
    self.changed = changed
    self.online = online
    self.asked = asked
  }

  func unwatch(_ owner: ObjectIdentifier) {
    // A reloaded app has already put itself in this place.
    guard watcher == owner else { return }
    watcher = nil
    changed = nil
    online = nil
    asked = nil
  }

  var isWanted: Bool { wanted || requested }

  var song: (title: String, artist: String) {
    (
      info[MPMediaItemPropertyTitle] as? String ?? "",
      info[MPMediaItemPropertyArtist] as? String ?? ""
    )
  }

  /// Play, pressed on the lock screen or in the car.
  func start() {
    if wanted && !interrupted { return }
    if let url { return play(url) }
    requested = true
    pausedBy = nil
    asked?()
    publish()
  }

  /// The app has just started and may have missed the request.
  func repeatRequest() {
    if requested { DispatchQueue.main.async { self.asked?() } }
  }

  func play(_ streamUrl: String) {
    url = streamUrl
    wanted = true
    requested = false
    interrupted = false
    pausedBy = nil
    // Refused while a phone call has the speaker.
    if activate() { open() } else { pause(.otherApp) }
  }

  func pause(_ by: PausedBy) {
    if !wanted && !requested && pausedBy != nil { return }
    wanted = false
    requested = false
    interrupted = false
    pausedBy = by
    close()
    publish()
  }

  func reconnect(_ streamUrl: String, from: Int) {
    guard wanted, !interrupted, from == connection else { return }
    url = streamUrl
    if activate() { open() } else { lost() }
  }

  func describe(title: String, artist: String, show: String) {
    info[MPMediaItemPropertyTitle] = title
    info[MPMediaItemPropertyArtist] = artist.isEmpty ? show : artist
    info[MPMediaItemPropertyAlbumTitle] = show
    info[MPNowPlayingInfoPropertyIsLiveStream] = true
    info[MPNowPlayingInfoPropertyMediaType] = MPNowPlayingInfoMediaType.audio.rawValue
    if info[MPMediaItemPropertyArtwork] == nil, let image = Self.artwork() {
      info[MPMediaItemPropertyArtwork] =
        MPMediaItemArtwork(boundsSize: image.size) { _ in image }
    }
    shownRate = nil
    showOnLockScreen()
    songChanged?()
  }

  func snapshot() -> [String: Any] {
    let seconds = player.currentTime().seconds
    return [
      "wanted": wanted,
      "interrupted": interrupted,
      "connection": connection,
      "phase": phase,
      "positionMs": seconds.isFinite ? max(0, seconds * 1000) : 0,
      "pausedBy": pausedBy.map { $0.rawValue as Any } ?? NSNull(),
    ]
  }

  private var phase: String {
    if failed { return "failed" }
    if player.currentItem == nil { return "idle" }
    return player.timeControlStatus == .playing ? "playing" : "buffering"
  }

  // MARK: The connection

  private func open() {
    connection += 1
    failed = false
    stayAwake()
    guard let url, var parts = URLComponents(string: url) else { return lost() }
    let join = URLQueryItem(
      name: "join", value: String(Int(Date().timeIntervalSince1970 * 1000)))
    parts.queryItems = (parts.queryItems ?? []) + [join]
    guard let address = parts.url else { return lost() }
    var options: [String: Any] = [:]
    if #available(iOS 16.0, *) { options[AVURLAssetHTTPUserAgentKey] = "TCafeLive-iPhone" }
    let item = AVPlayerItem(asset: AVURLAsset(url: address, options: options))
    itemWatch = item.observe(\.status) { [weak self] item, _ in
      DispatchQueue.main.async {
        guard let self, item === self.player.currentItem else { return }
        if item.status == .failed { self.lost() } else { self.publish() }
      }
    }
    player.replaceCurrentItem(with: item)
    player.play()
    publish()
  }

  private func close() {
    failed = false
    itemWatch = nil
    player.pause()
    player.replaceCurrentItem(with: nil)
  }

  private func lost() {
    guard wanted, !interrupted else { return }
    failed = true
    stayAwake()
    publish()
  }

  private func publish() {
    report?.cancel()
    report = nil
    showOnLockScreen()
    let now = snapshot()
    changed?(now.mapValues { Optional($0) })
    songChanged?()
    let sounding = phase == "playing"
    if sounding || !wanted { mayRest() }
    guard requested || (wanted && !interrupted) else { return }
    let next = DispatchWorkItem { [weak self] in self?.publish() }
    report = next
    let early = (now["positionMs"] as? Double ?? 0) < 1000
    DispatchQueue.main.asyncAfter(deadline: .now() + (early ? 0.25 : 1), execute: next)
  }

  // Without sound, iOS stops an app in the background within seconds. This
  // asks for the time it gives, about half a minute, to connect again.
  private func stayAwake() {
    guard awake == .invalid else { return }
    awake = UIApplication.shared.beginBackgroundTask(withName: "Reconnect") { [weak self] in
      self?.mayRest()
    }
  }

  private func mayRest() {
    guard awake != .invalid else { return }
    let task = awake
    awake = .invalid
    UIApplication.shared.endBackgroundTask(task)
  }

  // MARK: The phone

  private func prepareSession() {
    try? session.setCategory(.playback, mode: .default)
  }

  private func activate() -> Bool {
    (try? session.setActive(true)) != nil
  }

  private func preparePlayer() {
    player = AVPlayer()
    player.allowsExternalPlayback = false
    watches = [
      player.observe(\.timeControlStatus) { [weak self] _, _ in
        DispatchQueue.main.async { self?.publish() }
      }
    ]
  }

  private func watchPhone() {
    func on(_ name: Notification.Name, _ act: @escaping (LivePlayer, Notification) -> Void) {
      NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) {
        [weak self] note in
        if let self { act(self, note) }
      }
    }
    on(AVAudioSession.interruptionNotification) { $0.interruption($1) }
    on(AVAudioSession.routeChangeNotification) { player, note in
      let reason = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt
      if reason == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue,
        player.wanted {
        player.pause(.headphones)
      }
    }
    // A live stream has no end: the server closed the connection.
    for name in [
      Notification.Name.AVPlayerItemDidPlayToEndTime,
      Notification.Name.AVPlayerItemFailedToPlayToEndTime,
    ] {
      on(name) { player, note in
        if note.object as? AVPlayerItem === player.player.currentItem { player.lost() }
      }
    }
    // iOS restarted its sound system; everything made before is dead.
    on(AVAudioSession.mediaServicesWereResetNotification) { player, _ in
      player.prepareSession()
      player.preparePlayer()
      if player.wanted { player.lost() }
    }
    on(UIApplication.didBecomeActiveNotification) { player, _ in player.returned() }

    network.pathUpdateHandler = { [weak self] path in
      guard let self else { return }
      let kinds: [NWInterface.InterfaceType] = [.wifi, .cellular, .wiredEthernet, .other]
      let now =
        path.status == .satisfied
        ? kinds.filter { path.usesInterfaceType($0) }.map { "\($0)" }.joined(separator: ",")
        : nil
      defer { self.lastPath = now }
      if now != nil, now != self.lastPath { self.online?() }
    }
    network.start(queue: .main)
  }

  private func interruption(_ note: Notification) {
    guard wanted,
      let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
      let type = AVAudioSession.InterruptionType(rawValue: raw)
    else { return }
    switch type {
    case .began:
      if interrupted { return }
      interrupted = true
      close()
      publish()
    case .ended:
      let raw = note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
      let resume = AVAudioSession.InterruptionOptions(rawValue: raw).contains(.shouldResume)
      if interrupted, resume { takeBack() } else if interrupted { pause(.otherApp) }
    @unknown default:
      break
    }
  }

  /// iOS does not say when another music app has taken over for good. When the
  /// listener comes back to the app, it is settled one way or the other.
  private func returned() {
    guard wanted, interrupted else { return }
    if session.isOtherAudioPlaying { pause(.otherApp) } else { takeBack() }
  }

  private func takeBack() {
    // Still in a call: the end of it brings the sound back.
    guard activate() else { return }
    interrupted = false
    open()
  }

  // MARK: The lock screen

  private func prepareLockScreen() {
    let remote = MPRemoteCommandCenter.shared()
    let start: (MPRemoteCommandEvent) -> MPRemoteCommandHandlerStatus = { [weak self] _ in
      self?.start()
      return .success
    }
    let stop: (MPRemoteCommandEvent) -> MPRemoteCommandHandlerStatus = { [weak self] _ in
      self?.pause(.listener)
      return .success
    }
    remote.playCommand.addTarget(handler: start)
    remote.pauseCommand.addTarget(handler: stop)
    remote.stopCommand.addTarget(handler: stop)
    remote.togglePlayPauseCommand.addTarget { [weak self] event in
      self?.isWanted == true ? stop(event) : start(event)
    }
    // Live radio has no other songs to jump to and no place to wind back to.
    for command in [
      remote.nextTrackCommand, remote.previousTrackCommand,
      remote.skipForwardCommand, remote.skipBackwardCommand,
      remote.seekForwardCommand, remote.seekBackwardCommand,
      remote.changePlaybackPositionCommand,
    ] {
      command.isEnabled = false
    }
  }

  private func showOnLockScreen() {
    // It stays "playing" between connections, so the button keeps its meaning.
    let rate: Double = wanted && !interrupted ? 1 : 0
    // Nothing was played yet: do not push another app off the lock screen.
    guard url != nil, rate != shownRate else { return }
    shownRate = rate
    var shown = info
    shown[MPNowPlayingInfoPropertyPlaybackRate] = rate
    MPNowPlayingInfoCenter.default().nowPlayingInfo = shown
  }

  static func artwork() -> UIImage? {
    let home = Bundle(for: LivePlayer.self)
    guard let url = home.url(forResource: "LiveAudioAssets", withExtension: "bundle"),
      let assets = Bundle(url: url)
    else { return nil }
    return UIImage(named: "live_audio_artwork", in: assets, compatibleWith: nil)
  }
}
