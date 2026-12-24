import AVKit
import ExpoModulesCore
import MediaPlayer

/// Apple's own volume slider: the only one that may move an iPhone's volume.
/// A simulator shows nothing here.
class SystemVolume: ExpoView {
  private let volume = MPVolumeView(frame: .zero)
  var fill: UIColor? { didSet { paint() } }
  var empty: UIColor? { didSet { paint() } }

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    volume.showsRouteButton = false
    addSubview(volume)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let height = volume.sizeThatFits(bounds.size).height
    volume.frame = CGRect(
      x: 0, y: (bounds.height - height) / 2, width: bounds.width, height: height)
    // Apple does not put the slider in the middle of its own view.
    volume.layoutIfNeeded()
    if let slider = volume.subviews.first(where: { $0 is UISlider }) {
      volume.frame.origin.y = bounds.midY - slider.frame.midY
    }
    paint()
  }

  private func paint() {
    for case let slider as UISlider in volume.subviews {
      slider.minimumTrackTintColor = fill
      slider.maximumTrackTintColor = empty
    }
  }
}

/// Apple's button for AirPlay speakers, headphones and the car.
class SpeakerButton: ExpoView {
  private let button = AVRoutePickerView()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    addSubview(button)
  }

  func paint(_ color: UIColor, active: UIColor?) {
    button.tintColor = color
    if let active { button.activeTintColor = active }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    button.frame = bounds
  }
}
