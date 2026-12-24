import CarPlay
import UIKit

/// The car's screen: the song, the show with its hosts and the listener's
/// opinion in a list, and Apple's own player with the same two thumbs. iOS only
/// opens it when Apple has allowed CarPlay for the app; plugins/iphone.cjs says
/// how to switch it on.
@objc(CarPlayScene)
public class CarPlayScene: UIResponder, CPTemplateApplicationSceneDelegate {
  private var car: CPInterfaceController?
  private let station = CPListItem(text: "TCafe Live", detailText: "Telugu Radio")
  private let show = CPListItem(text: "Telugu Radio", detailText: nil)
  private let like = CPListItem(text: "I like this song", detailText: nil)
  private let dislike = CPListItem(text: "Not for me", detailText: nil)
  private let list = CPListTemplate(title: "TCafe Live", sections: [])

  private var picture: UIImage?
  private var hosts: UIImage?
  /// What the thumbs show now.
  private var opinion: String?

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
    for item in [station, show] {
      item.handler = { [weak self] _, done in
        LivePlayer.shared.start()
        self?.showPlayer()
        done()
      }
    }
    like.handler = { _, done in
      LivePlayer.shared.vote("up")
      done()
    }
    dislike.handler = { _, done in
      LivePlayer.shared.vote("down")
      done()
    }
    station.setImage(LivePlayer.artwork())
    picture = nil
    hosts = nil
    opinion = nil
    LivePlayer.shared.songChanged = { [weak self] in self?.refresh() }
    refresh()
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

  /// Called every second while the radio plays, so it only changes what differs.
  private func refresh() {
    let player = LivePlayer.shared
    let details = player.details
    let playing = player.isWanted
    if station.isPlaying != playing { station.isPlaying = playing }

    let song = player.song
    // Without a singer the song carries the show's name, which has its own row.
    let noSinger = song.artist.isEmpty || song.artist == details.show
    write(station, song.title, noSinger ? (playing ? "Playing now" : "Tap to listen") : song.artist)
    write(show, details.show.isEmpty ? "Telugu Radio" : details.show, details.host)
    if let next = player.picture, next !== picture {
      picture = next
      station.setImage(next)
    }
    if player.hosts !== hosts || show.image == nil {
      hosts = player.hosts
      show.setImage(hosts ?? LivePlayer.artwork())
    }
    showOpinion(details)
  }

  private func write(_ item: CPListItem, _ text: String, _ detail: String) {
    if item.text != text { item.setText(text) }
    if item.detailText ?? "" != detail { item.setDetailText(detail) }
  }

  private func showOpinion(_ details: CarDetails) {
    let now = "\(details.canVote) \(details.vote) \(details.talking)"
    guard now != opinion else { return }
    opinion = now
    let liked = details.vote == "up"
    let disliked = details.vote == "down"
    let up = UIImage(systemName: liked ? "hand.thumbsup.fill" : "hand.thumbsup")
    let down = UIImage(systemName: disliked ? "hand.thumbsdown.fill" : "hand.thumbsdown")
    let what = details.talking ? "talk" : "song"
    write(like, liked ? "You like this \(what)" : "I like this \(what)", "")
    write(dislike, disliked ? "You don’t like this \(what)" : "Not for me", "")
    like.setImage(up)
    dislike.setImage(down)

    let onAir = CPListSection(
      items: [station, show], header: "On air", sectionIndexTitle: nil)
    let say = CPListSection(
      items: [like, dislike], header: "Help choose the music", sectionIndexTitle: nil)
    list.updateSections(details.canVote ? [onAir, say] : [onAir])

    guard details.canVote, let up, let down else {
      return CPNowPlayingTemplate.shared.updateNowPlayingButtons([])
    }
    let thumbsUp = CPNowPlayingImageButton(image: up) { _ in LivePlayer.shared.vote("up") }
    let thumbsDown = CPNowPlayingImageButton(image: down) { _ in
      LivePlayer.shared.vote("down")
    }
    thumbsUp.isSelected = liked
    thumbsDown.isSelected = disliked
    CPNowPlayingTemplate.shared.updateNowPlayingButtons([thumbsDown, thumbsUp])
  }
}
