import AVFAudio
import ExpoModulesCore
import UIKit

public class LiveAudioModule: Module {
  private var volumeWatch: NSKeyValueObservation?

  private func onMain(_ block: @escaping () -> Void) {
    DispatchQueue.main.async(execute: block)
  }

  public func definition() -> ModuleDefinition {
    Name("LiveAudio")
    Events("onChange", "onOnline", "onPlay", "onVote", "onVolume", "onTalk")

    OnCreate {
      let session = AVAudioSession.sharedInstance()
      self.volumeWatch = session.observe(\.outputVolume) { [weak self] session, _ in
        self?.sendEvent("onVolume", ["level": Double(session.outputVolume)])
      }
      self.onMain { [weak self] in
        guard let self else { return }
        LivePlayer.shared.watch(
          self,
          changed: { [weak self] in self?.sendEvent("onChange", $0) },
          online: { [weak self] in self?.sendEvent("onOnline") },
          asked: { [weak self] in self?.sendEvent("onPlay") },
          voted: { [weak self] in self?.sendEvent("onVote", ["vote": $0]) },
          told: { [weak self] in self?.sendEvent("onTalk", $0) }
        )
      }
    }

    OnDestroy {
      self.volumeWatch = nil
      let gone = ObjectIdentifier(self)
      self.onMain { LivePlayer.shared.unwatch(gone) }
    }

    Function("volume") { () -> Double in
      Double(AVAudioSession.sharedInstance().outputVolume)
    }
    // Only Apple's own slider, in SoundViews.swift, may move it.
    Function("setVolume") { (_: Double) -> Void in }
    Function("tap") {
      self.onMain { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    }

    View(SystemVolume.self) {
      Prop("fill") { (view: SystemVolume, color: UIColor) in view.fill = color }
      Prop("empty") { (view: SystemVolume, color: UIColor) in view.empty = color }
    }
    View(SpeakerButton.self) {
      Prop("colors") { (view: SpeakerButton, colors: [UIColor]) in
        if let color = colors.first { view.paint(color, active: colors.last) }
      }
    }

    Function("saved") { (key: String) -> String? in
      UserDefaults.standard.string(forKey: key)
    }
    Function("save") { (key: String, value: String) in
      UserDefaults.standard.set(value, forKey: key)
    }

    AsyncFunction("allowNotices") { (promise: Promise) in
      Notices.shared.allow { promise.resolve($0) }
    }
    Function("notify") { (title: String, body: String) in
      Notices.shared.show(title: title, body: body)
    }

    AsyncFunction("pushAddress") { (promise: Promise) in
      Push.address { promise.resolve($0) }
    }.runOnQueue(.main)

    Function("alarmState") { () -> String in WakeUp.state }
    Function("allowAlarms") { self.onMain { WakeUp.openSettings() } }
    AsyncFunction("setAlarm") { () async -> Bool in
      await WakeUp.follow()
    }

    AsyncFunction("place") { (ask: Bool, promise: Promise) in
      Whereabouts.shared.find(asking: ask) { promise.resolve($0) }
    }.runOnQueue(.main)

    AsyncFunction("current") { () -> [String: Any] in
      LivePlayer.shared.repeatRequest()
      return LivePlayer.shared.snapshot()
    }.runOnQueue(.main)

    Function("play") { (url: String) in
      self.onMain { LivePlayer.shared.play(url) }
    }
    Function("pause") {
      self.onMain { LivePlayer.shared.pause(.listener) }
    }
    Function("reconnect") { (url: String, connection: Int) in
      self.onMain { LivePlayer.shared.reconnect(url, from: connection) }
    }
    Function("playTalk") { (id: String, url: String, title: String, hosts: String) in
      self.onMain { LivePlayer.shared.playTalk(id, url: url, title: title, hosts: hosts) }
    }
    Function("pauseTalk") { self.onMain { LivePlayer.shared.pauseTalk() } }
    Function("resumeTalk") { self.onMain { LivePlayer.shared.resumeTalk() } }
    Function("endTalk") { self.onMain { LivePlayer.shared.endTalk() } }
    Function("setNowPlaying") { (title: String, artist: String, show: String) in
      self.onMain { LivePlayer.shared.describe(title: title, artist: artist, show: show) }
    }
    Function("setDetails") { (details: CarDetails) in
      self.onMain { LivePlayer.shared.dress(details) }
    }
  }
}
