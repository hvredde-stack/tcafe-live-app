import CoreLocation

/// Roughly where the phone is, once, and the name of the city. Use it on the
/// main thread.
final class Whereabouts: NSObject, CLLocationManagerDelegate {
  typealias Answer = (Any?) -> Void

  static let shared = Whereabouts()
  private let manager = CLLocationManager()
  private let names = CLGeocoder()
  private var waiting: [Answer] = []
  private var mayAsk = false

  private override init() {
    super.init()
    manager.desiredAccuracy = kCLLocationAccuracyKilometer
    manager.delegate = self
  }

  /// Without `asking` it never shows the phone's question.
  func find(asking: Bool, _ answer: @escaping Answer) {
    waiting.append(answer)
    mayAsk = asking
    if waiting.count == 1 || asking { ask() }
  }

  private func ask() {
    switch manager.authorizationStatus {
    case .notDetermined where mayAsk: manager.requestWhenInUseAuthorization()
    case .authorizedAlways, .authorizedWhenInUse: manager.requestLocation()
    default: finish("refused")
    }
  }

  private func finish(_ place: Any?) {
    let answers = waiting
    waiting = []
    answers.forEach { $0(place) }
  }

  // iOS also calls this at the start, before the listener has answered.
  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    if !waiting.isEmpty, manager.authorizationStatus != .notDetermined { ask() }
  }

  func locationManager(
    _ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]
  ) {
    guard let at = locations.last else { return finish(nil) }
    var place: [String: Any] = [
      "lat": at.coordinate.latitude, "lon": at.coordinate.longitude,
    ]
    names.reverseGeocodeLocation(at, preferredLocale: Locale(identifier: "en")) {
      [weak self] found, _ in
      let name = found?.first
      if let city = name?.locality ?? name?.subAdministrativeArea
        ?? name?.administrativeArea
      {
        place["city"] = city
      }
      if let region = name?.administrativeArea { place["region"] = region }
      if let country = name?.isoCountryCode { place["country"] = country }
      self?.finish(place)
    }
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    finish(nil)
  }
}
