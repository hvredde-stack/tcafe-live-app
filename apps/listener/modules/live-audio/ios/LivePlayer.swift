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
  private var voted: ((String) -> Void)?
  private var told: (([String: Any?]) -> Void)?

  /// A talk of the RJs, heard again while the radio waits.
  private struct Talk {
    let id: String
    let info: [String: Any]
    var playing = true
    /// A call has the speaker; the talk goes on after it.
    var held = false
  }
  private var talk: Talk?
  /// Plays the talks; the radio's own player keeps to the live stream.
  private var teller = AVPlayer()
  private var tellerWatches: [NSKeyValueObservation] = []
  private var talkReport: DispatchWorkItem?

  /// The car's screen follows the song and the play button.
  var songChanged: (() -> Void)?
  private(set) var details = CarDetails()
  private(set) var picture: UIImage?
  private(set) var hosts: UIImage?
  private let painter = DispatchQueue(label: "org.liveradio.picture", qos: .utility)

  private var url: String?
  private var wanted = false
  /// Play was pressed outside the app before it knew the stream.
  private var requested = false
  private var interrupted = false
  /// The sound was in the car or on headphones, not on the phone's speaker.
  private var outside = false
  private var comingBack: DispatchWorkItem?
  /// Silent because the way to the car changed: only the car brings it back.
  private var waitingForCar: PausedBy?
  private var movedToCar = Date.distantPast
  private var failed = false
  private var pausedBy: PausedBy?
  private var connection = 0

  private var player = AVPlayer()
  /// How far the sound has come in: 0 is silent, 1 the phone's own volume.
  /// Ears hear steps of loudness, not of strength.
  private var share: Float = 1 {
    didSet { player.volume = share * share }
  }
  private var fading: Timer?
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
    RadioButton.show(false)
  }

  // MARK: What the app asks for

  func watch(
    _ owner: AnyObject,
    changed: @escaping ([String: Any?]) -> Void,
    online: @escaping () -> Void,
    asked: @escaping () -> Void,
    voted: @escaping (String) -> Void,
    told: @escaping ([String: Any?]) -> Void
  ) {
    watcher = ObjectIdentifier(owner)
    self.changed = changed
    self.online = online
    self.asked = asked
    self.voted = voted
    self.told = told
  }

  func unwatch(_ owner: ObjectIdentifier) {
    // A reloaded app has already put itself in this place.
    guard watcher == owner else { return }
    watcher = nil
    changed = nil
    online = nil
    asked = nil
    voted = nil
    told = nil
  }

  var isWanted: Bool { wanted || requested }

  /// Play was pressed and the app's shared code has not answered yet.
  var isAsking: Bool { requested }

  /// What the widget's button shows: silent for a call, it means "play".
  private var isOn: Bool { talk?.playing ?? (isWanted && !interrupted) }

  /// The widget's button.
  func toggle() {
    if let talk {
      if talk.playing { pauseTalk() } else { resumeTalk() }
    } else if isOn {
      pause(.listener)
    } else {
      start()
    }
  }

  var song: (title: String, artist: String) {
    (
      info[MPMediaItemPropertyTitle] as? String ?? "",
      info[MPMediaItemPropertyArtist] as? String ?? ""
    )
  }

  /// Play, pressed on the lock screen or in the car.
  func start() {
    if wanted && !interrupted { return }
    if waitingForCar != nil {
      waitingForCar = nil
      comingBack?.cancel()
    }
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

  // MARK: A talk, heard again

  func playTalk(_ id: String, url address: String, title: String, hosts: String) {
    guard let address = URL(string: address) else { return }
    var words = info
    words[MPMediaItemPropertyTitle] = title
    words[MPMediaItemPropertyArtist] = hosts.isEmpty ? "TCafe Live" : hosts
    words[MPMediaItemPropertyAlbumTitle] = "TCafe Live"
    words[MPNowPlayingInfoPropertyIsLiveStream] = false
    talk = Talk(id: id, info: words)
    if wanted, !interrupted {
      // As in a call: the radio comes back by itself when the talk is over.
      interrupted = true
      close()
    }
    guard activate() else { return finishTalk("failed") }
    let item = AVPlayerItem(url: address)
    tellerWatches = [
      item.observe(\.status) { [weak self] item, _ in
        DispatchQueue.main.async {
          guard let self, item === self.teller.currentItem else { return }
          if item.status == .failed { self.finishTalk("failed") } else { self.tell() }
        }
      },
      teller.observe(\.timeControlStatus) { [weak self] _, _ in
        DispatchQueue.main.async { self?.tell() }
      },
    ]
    teller.replaceCurrentItem(with: item)
    teller.play()
    publish()
    tell()
  }

  func pauseTalk() {
    guard talk != nil else { return }
    talk?.playing = false
    talk?.held = false
    teller.pause()
    tell()
  }

  func resumeTalk() {
    guard talk != nil, activate() else { return }
    talk?.playing = true
    talk?.held = false
    teller.play()
    tell()
  }

  /// Back to the radio, or to silence if that is where it began.
  func endTalk() {
    if talk != nil { finishTalk("ended") }
  }

  private func finishTalk(_ phase: String) {
    // The radio needs a moment to connect, also behind the lock screen.
    if wanted { stayAwake() }
    dropTalk(phase)
    if wanted, interrupted {
      if activate() {
        interrupted = false
        return open()
      }
      return pause(.otherApp)
    }
    publish()
  }

  private func dropTalk(_ phase: String) {
    guard let last = talk else { return }
    let seconds = teller.currentTime().seconds
    talkReport?.cancel()
    talkReport = nil
    talk = nil
    tellerWatches = []
    teller.pause()
    teller.replaceCurrentItem(with: nil)
    shownRate = nil
    told?([
      "id": last.id,
      "phase": phase,
      "positionMs": seconds.isFinite ? seconds * 1000 : 0,
      "durationMs": 0,
    ])
  }

  private func tell() {
    talkReport?.cancel()
    talkReport = nil
    guard let talk else { return }
    RadioButton.show(isOn)
    let at = teller.currentTime().seconds
    let long = teller.currentItem?.duration.seconds ?? 0
    let sounding = teller.timeControlStatus == .playing
    told?([
      "id": talk.id,
      "phase": !talk.playing ? "paused" : sounding ? "playing" : "loading",
      "positionMs": at.isFinite ? at * 1000 : 0,
      "durationMs": long.isFinite ? long * 1000 : 0,
    ])
    var shown = talk.info
    shown[MPNowPlayingInfoPropertyPlaybackRate] = talk.playing ? 1.0 : 0.0
    if at.isFinite { shown[MPNowPlayingInfoPropertyElapsedPlaybackTime] = at }
    if long.isFinite, long > 0 { shown[MPMediaItemPropertyPlaybackDuration] = long }
    MPNowPlayingInfoCenter.default().nowPlayingInfo = shown
    guard sounding else { return }
    let next = DispatchWorkItem { [weak self] in self?.tell() }
    talkReport = next
    DispatchQueue.main.asyncAfter(deadline: .now() + 1, execute: next)
  }

  /// A call or another app takes the speaker, or gives it back.
  private func interruptTalk(_ type: AVAudioSession.InterruptionType, resume: Bool) {
    switch type {
    case .began:
      guard talk?.playing == true else { return }
      pauseTalk()
      talk?.held = true
    case .ended:
      if talk?.held == true, resume { resumeTalk() }
    @unknown default:
      break
    }
  }

  func play(_ streamUrl: String) {
    dropTalk("ended")
    url = streamUrl
    wanted = true
    requested = false
    pausedBy = nil
    // Refused while a phone call has the speaker.
    if activate() {
      interrupted = false
      open()
    } else if interrupted {
      // Play pressed during the call: the end of it still brings the sound back.
      publish()
    } else {
      pause(.otherApp)
    }
  }

  func pause(_ by: PausedBy) {
    let talked = talk != nil
    dropTalk("ended")
    if !wanted && !requested && pausedBy != nil {
      if talked { publish() }
      return
    }
    wanted = false
    requested = false
    interrupted = false
    comingBack?.cancel()
    waitingForCar = nil
    pausedBy = by
    // Only a pause the listener asked for goes out softly.
    if by == .listener, player.timeControlStatus == .playing {
      fade(to: 0, seconds: 0.22) { [weak self] in self?.close() }
    } else {
      close()
    }
    publish()
  }

  private func fade(to target: Float, seconds: TimeInterval, done: (() -> Void)? = nil) {
    stopFade()
    let from = share
    let began = Date()
    let timer = Timer(timeInterval: 0.016, repeats: true) { [weak self] timer in
      guard let self else { return timer.invalidate() }
      let part = Float(min(1, Date().timeIntervalSince(began) / seconds))
      self.share = from + (target - from) * part
      guard part >= 1 else { return }
      self.stopFade()
      done?()
    }
    fading = timer
    // Also while the listener scrolls.
    RunLoop.main.add(timer, forMode: .common)
  }

  private func stopFade() {
    fading?.invalidate()
    fading = nil
  }

  func reconnect(_ streamUrl: String, from: Int) {
    guard wanted, !interrupted, from == connection else { return }
    url = streamUrl
    if activate() { return open() }
    // Refused for now. It counts as a try of its own, so the shared policy
    // asks again; with the old number it would wait for this one for ever.
    connection += 1
    close()
    lost()
  }

  func describe(title: String, artist: String, show: String) {
    info[MPMediaItemPropertyTitle] = title
    info[MPMediaItemPropertyArtist] = artist.isEmpty ? show : artist
    // Without a singer the show already has the second line.
    info[MPMediaItemPropertyAlbumTitle] = artist.isEmpty ? "TCafe Live" : show
    info[MPNowPlayingInfoPropertyIsLiveStream] = true
    info[MPNowPlayingInfoPropertyMediaType] = MPNowPlayingInfoMediaType.audio.rawValue
    if info[MPMediaItemPropertyArtwork] == nil, let image = Self.artwork() {
      info[MPMediaItemPropertyArtwork] = Self.cover(image)
    }
    shownRate = nil
    showOnLockScreen()
    songChanged?()
  }

  /// A thumb, pressed in the car.
  func vote(_ vote: String) { voted?(vote) }

  func dress(_ next: CarDetails) {
    let painted = details.pictureKey
    details = next
    songChanged?()
    guard next.pictureKey != painted else { return }
    painter.async { [weak self] in
      let picture = CarPicture.draw(next)
      let hosts = CarPicture.hosts(next)
      DispatchQueue.main.async {
        // The show may have changed again meanwhile.
        guard let self, self.details.pictureKey == next.pictureKey else { return }
        self.hosts = hosts
        if let picture {
          self.picture = picture
          self.info[MPMediaItemPropertyArtwork] = Self.cover(picture)
          self.shownRate = nil
          self.showOnLockScreen()
        }
        self.songChanged?()
      }
    }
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
    stopFade()
    share = 0
    player.replaceCurrentItem(with: item)
    player.play()
    publish()
  }

  private func close() {
    stopFade()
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
    RadioButton.show(isOn)
    showOnLockScreen()
    let now = snapshot()
    changed?(now.mapValues { Optional($0) })
    songChanged?()
    let sounding = phase == "playing"
    if sounding, wanted, share < 1, fading == nil { fade(to: 1, seconds: 0.45) }
    if sounding { outside = !onPhoneSpeaker }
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

  private var onPhoneSpeaker: Bool {
    session.currentRoute.outputs.allSatisfy {
      $0.portType == .builtInSpeaker || $0.portType == .builtInReceiver
    }
  }

  private var inCar: Bool {
    session.currentRoute.outputs.contains { $0.portType == .carAudio }
  }

  private func preparePlayer() {
    player = AVPlayer()
    player.allowsExternalPlayback = false
    player.volume = share * share
    watches = [
      player.observe(\.timeControlStatus) { [weak self] _, _ in
        DispatchQueue.main.async {
          guard let self else { return }
          // The sound ran dry, often between two networks. Ask for time now:
          // a locked phone may stop the app before the connection fails.
          if self.wanted, !self.interrupted,
            self.player.timeControlStatus == .waitingToPlayAtSpecifiedRate {
            self.stayAwake()
          }
          self.publish()
        }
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
    on(AVAudioSession.routeChangeNotification) { $0.routeChanged($1) }
    // A live stream has no end: the server closed the connection.
    for name in [
      Notification.Name.AVPlayerItemDidPlayToEndTime,
      Notification.Name.AVPlayerItemFailedToPlayToEndTime,
    ] {
      on(name) { player, note in
        guard let item = note.object as? AVPlayerItem else { return }
        if item === player.player.currentItem { player.lost() }
        if item === player.teller.currentItem {
          player.finishTalk(name == .AVPlayerItemDidPlayToEndTime ? "ended" : "failed")
        }
      }
    }
    // iOS restarted its sound system; everything made before is dead.
    on(AVAudioSession.mediaServicesWereResetNotification) { player, _ in
      player.dropTalk("failed")
      player.teller = AVPlayer()
      player.prepareSession()
      player.preparePlayer()
      if player.wanted { player.lost() }
    }
    on(UIApplication.didBecomeActiveNotification) { player, _ in player.returned() }
    // Closed by hand while it plays: the widget must not go on saying "pause".
    on(UIApplication.willTerminateNotification) { _, _ in RadioButton.show(false) }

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
    guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
      let type = AVAudioSession.InterruptionType(rawValue: raw)
    else { return }
    if talk != nil {
      let raw = note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
      return interruptTalk(
        type, resume: AVAudioSession.InterruptionOptions(rawValue: raw).contains(.shouldResume))
    }
    guard wanted else { return }
    switch type {
    case .began:
      // Already silent, and asking every second by itself.
      if waitingForCar != nil { return }
      comingBack?.cancel()
      if #available(iOS 17.0, *),
        let raw = note.userInfo?[AVAudioSessionInterruptionReasonKey] as? UInt,
        raw == AVAudioSession.InterruptionReason.routeDisconnected.rawValue {
        return unplugged(from: nil)
      }
      if interrupted { return }
      interrupted = true
      close()
      publish()
    case .ended:
      let raw = note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
      let resume = AVAudioSession.InterruptionOptions(rawValue: raw).contains(.shouldResume)
      guard interrupted, waitingForCar == nil else { return }
      if resume { comeBack(tries: 15) } else { waitForCar(orPause: .otherApp, seconds: 10) }
    @unknown default:
      break
    }
  }

  /// Plugging the cable into the car moves the sound: from the phone, from
  /// Bluetooth or from wireless CarPlay. iOS may stop it on the way, and for a
  /// moment there may be no car at all.
  private func routeChanged(_ note: Notification) {
    let raw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt
    if talk != nil {
      // The headphones are gone: never go on aloud on the phone.
      if raw == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue { pauseTalk() }
      return
    }
    guard wanted else { return }
    if inCar {
      let before =
        note.userInfo?[AVAudioSessionRouteChangePreviousRouteKey] as? AVAudioSessionRouteDescription
      let outputs = session.currentRoute.outputs.map { $0.uid }
      if before?.outputs.map({ $0.uid }) != outputs { movedToCar = Date() }
      if waitingForCar != nil { return waitForCar(orPause: .otherApp, seconds: 10) }
      // A call keeps the speaker: then its end brings the sound back.
      if interrupted { return comeBack(tries: 15, unlessOthersPlay: true) }
    } else if raw == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue,
      // A call moves the sound around as well; comeBack looks after that.
      !interrupted {
      return unplugged(
        from: note.userInfo?[AVAudioSessionRouteChangePreviousRouteKey]
          as? AVAudioSessionRouteDescription)
    }
    // The player may stop by itself when its output changes. Look twice, and
    // join the live stream again, but only if it really stands still.
    for seconds in [1.0, 3.0] {
      DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { [weak self] in
        guard let self, self.wanted, !self.interrupted, !self.failed,
          self.player.currentItem != nil, self.player.timeControlStatus == .paused,
          self.activate()
        else { return }
        self.open()
      }
    }
  }

  /// The headphones or the car are gone. Never go on aloud on the phone: stay
  /// silent. After Bluetooth or CarPlay the cable may follow within seconds.
  private func unplugged(from route: AVAudioSessionRouteDescription?) {
    let wired: [AVAudioSession.Port] = [.headphones, .lineOut]
    if let route, route.outputs.contains(where: { wired.contains($0.portType) }) {
      return pause(.headphones)
    }
    waitForCar(orPause: .headphones, seconds: 20)
  }

  private func waitForCar(orPause by: PausedBy, seconds: Int) {
    guard wanted else { return }
    let reason = waitingForCar ?? by
    waitingForCar = reason
    if !interrupted {
      interrupted = true
      close()
      publish()
    }
    comingBack?.cancel()
    stayAwake()
    if inCar, !session.isOtherAudioPlaying, activate() {
      waitingForCar = nil
      interrupted = false
      return open()
    }
    guard seconds > 0 else { return pause(reason) }
    let next = DispatchWorkItem { [weak self] in
      self?.waitForCar(orPause: reason, seconds: seconds - 1)
    }
    comingBack = next
    DispatchQueue.main.asyncAfter(deadline: .now() + 1, execute: next)
  }

  /// iOS does not say when another music app has taken over for good. When the
  /// listener comes back to the app, it is settled one way or the other.
  private func returned() {
    guard talk == nil, wanted, interrupted, waitingForCar == nil else { return }
    if session.isOtherAudioPlaying { pause(.otherApp) } else { comeBack(tries: 5) }
  }

  /// Right after a call the phone may still refuse, and the car or the
  /// headphones need a moment to take the sound again. So it asks every second.
  private func comeBack(tries: Int, unlessOthersPlay: Bool = false) {
    comingBack?.cancel()
    guard wanted, interrupted else { return }
    // Another music app has the car: leave it alone.
    if unlessOthersPlay, session.isOtherAudioPlaying { return }
    stayAwake()
    let allowed = activate()
    let deviceMissing = outside && onPhoneSpeaker
    if allowed, !deviceMissing {
      interrupted = false
      return open()
    }
    if tries > 0 {
      let next = DispatchWorkItem { [weak self] in
        self?.comeBack(tries: tries - 1, unlessOthersPlay: unlessOthersPlay)
      }
      comingBack = next
      return DispatchQueue.main.asyncAfter(deadline: .now() + 1, execute: next)
    }
    // Unplugged during the call: do not start aloud on the phone. Still in a
    // call: the end of it, or opening the app, tries again.
    if allowed { pause(.headphones) } else { mayRest() }
  }

  // MARK: The lock screen

  private func prepareLockScreen() {
    let remote = MPRemoteCommandCenter.shared()
    let start: (MPRemoteCommandEvent) -> MPRemoteCommandHandlerStatus = { [weak self] _ in
      guard let self else { return .commandFailed }
      if self.talk != nil { self.resumeTalk() } else { self.start() }
      return .success
    }
    let stop: (MPRemoteCommandEvent) -> MPRemoteCommandHandlerStatus = { [weak self] _ in
      // Many cars send "pause" as they connect. Nobody presses it that fast.
      guard let self else { return .commandFailed }
      if self.talk != nil {
        self.pauseTalk()
      } else if Date().timeIntervalSince(self.movedToCar) > 2 {
        self.pause(.listener)
      }
      return .success
    }
    remote.playCommand.addTarget(handler: start)
    remote.pauseCommand.addTarget(handler: stop)
    remote.stopCommand.addTarget(handler: stop)
    remote.togglePlayPauseCommand.addTarget { [weak self] event in
      // Silent for a call or a cable, the button means "play".
      guard let self else { return .commandFailed }
      if let talk = self.talk { return talk.playing ? stop(event) : start(event) }
      return self.isWanted && !self.interrupted ? stop(event) : start(event)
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
    // The talk has the lock screen; see `tell`.
    if talk != nil { return }
    // It stays "playing" between connections, so the button keeps its meaning.
    let rate: Double = wanted && !interrupted ? 1 : 0
    // Nothing was played yet: do not push another app off the lock screen.
    guard url != nil, rate != shownRate else { return }
    shownRate = rate
    var shown = info
    shown[MPNowPlayingInfoPropertyPlaybackRate] = rate
    MPNowPlayingInfoCenter.default().nowPlayingInfo = shown
  }

  private static func cover(_ image: UIImage) -> MPMediaItemArtwork {
    MPMediaItemArtwork(boundsSize: image.size) { fit(image, $0) }
  }

  /// iOS expects the size it asked for: the car's small card needs a small one.
  /// Called on a background thread.
  private static func fit(_ image: UIImage, _ size: CGSize) -> UIImage {
    guard size.width > 0, size.height > 0, size != image.size else { return image }
    return UIGraphicsImageRenderer(size: size).image { _ in
      image.draw(in: CGRect(origin: .zero, size: size))
    }
  }

  static func artwork() -> UIImage? {
    let home = Bundle(for: LivePlayer.self)
    guard let url = home.url(forResource: "LiveAudioAssets", withExtension: "bundle"),
      let assets = Bundle(url: url)
    else { return nil }
    return UIImage(named: "live_audio_artwork", in: assets, compatibleWith: nil)
  }
}
