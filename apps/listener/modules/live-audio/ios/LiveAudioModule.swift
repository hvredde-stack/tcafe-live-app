import AVFAudio
import ExpoModulesCore

public class LiveAudioModule: Module {
  private var volumeWatch: NSKeyValueObservation?

  private func onMain(_ block: @escaping () -> Void) {
    DispatchQueue.main.async(execute: block)
  }

  public func definition() -> ModuleDefinition {
    Name("LiveAudio")
    Events("onChange", "onOnline", "onVolume")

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
          online: { [weak self] in self?.sendEvent("onOnline") }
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
    // An iPhone only lets its owner set the volume, so the app has no slider.
    Function("setVolume") { (_: Double) -> Void in }

    Function("savedTheme") { () -> String? in
      UserDefaults.standard.string(forKey: "theme")
    }
    Function("saveTheme") { (id: String) in
      UserDefaults.standard.set(id, forKey: "theme")
    }

    AsyncFunction("current") { () -> [String: Any] in
      LivePlayer.shared.snapshot()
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
    Function("setNowPlaying") { (title: String, artist: String, show: String) in
      self.onMain { LivePlayer.shared.describe(title: title, artist: artist, show: show) }
    }
  }
}
