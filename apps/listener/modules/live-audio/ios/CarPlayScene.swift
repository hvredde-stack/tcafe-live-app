import CarPlay
import UIKit

/// The car's screen: the station with its song, and Apple's own player with the
/// play button. iOS only opens it when Apple has allowed CarPlay for the app;
/// plugins/iphone.cjs says how to switch it on.
@objc(CarPlayScene)
public class CarPlayScene: UIResponder, CPTemplateApplicationSceneDelegate {
  private var car: CPInterfaceController?
  private let station = CPListItem(text: "TCafe Live", detailText: "Telugu Radio")

  public func templateApplicationScene(
    _ scene: CPTemplateApplicationScene,
    didConnect car: CPInterfaceController
  ) {
    self.car = car
    // Started from the car, the app has no screen yet, but the shared code that
    // finds the stream and reconnects lives there.
    let start = NSSelectorFromString("startWithoutScreen")
    if let app = UIApplication.shared.delegate as? NSObject, app.responds(to: start) {
      app.perform(start)
    }
    station.handler = { [weak self] _, done in
      LivePlayer.shared.start()
      self?.showPlayer()
      done()
    }
    station.setImage(LivePlayer.artwork())
    LivePlayer.shared.songChanged = { [weak self] in self?.showSong() }
    showSong()
    let list = CPListTemplate(
      title: "TCafe Live", sections: [CPListSection(items: [station])])
    car.setRootTemplate(list, animated: false) { [weak self] _, _ in
      if LivePlayer.shared.isWanted { self?.showPlayer() }
    }
  }

  public func templateApplicationScene(
    _ scene: CPTemplateApplicationScene,
    didDisconnectInterfaceController car: CPInterfaceController
  ) {
    self.car = nil
    LivePlayer.shared.songChanged = nil
  }

  private func showPlayer() {
    guard let car, !(car.topTemplate is CPNowPlayingTemplate) else { return }
    car.pushTemplate(CPNowPlayingTemplate.shared, animated: true, completion: nil)
  }

  private func showSong() {
    // Called every second while the radio plays.
    let song = LivePlayer.shared.song
    let playing = LivePlayer.shared.isWanted
    if station.isPlaying != playing { station.isPlaying = playing }
    if station.text == song.title, station.detailText == song.artist { return }
    station.setText(song.title)
    station.setDetailText(song.artist)
  }
}
