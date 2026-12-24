import ExpoModulesCore
import UIKit

/// What the shared code knows about the programme, for the car and the lock
/// screen. src/car.ts fills it in.
struct CarDetails: Record {
  @Field var show = ""
  @Field var host = ""
  /// "up", "down" or empty.
  @Field var vote = ""
  @Field var canVote = false
  @Field var talking = false
  /// Colours from top to hills.
  @Field var sky: [UIColor] = []
  /// Addresses of the app's own pictures.
  @Field var sun = ""
  @Field var ground = ""
  @Field var chai = ""
  @Field var faces: [String] = []

  var pictureKey: String {
    ([sun, ground, chai] + faces).joined(separator: "\n")
  }
}

/// Draws Singing chai with the hosts of the show in front of the listener's
/// sky. Sizes are parts of the square, measured from its top left.
enum CarPicture {
  private static let side: CGFloat = 600

  static func draw(_ car: CarDetails) -> UIImage? {
    guard let ground = load(car.ground), let sun = load(car.sun), let chai = load(car.chai)
    else { return nil }
    let faces = car.faces.compactMap(load)
    return canvas { context in
      let colors = car.sky.map(\.cgColor) as CFArray
      if let sky = CGGradient(colorsSpace: nil, colors: colors, locations: nil) {
        context.drawLinearGradient(
          sky, start: .zero, end: CGPoint(x: 0, y: side * 0.7),
          options: .drawsAfterEndLocation)
      }
      put(sun, x: 0.5, y: 0.3, width: faces.isEmpty ? 0.5 : 0.42)
      put(ground, x: 0.5, y: 0.684, width: 1.25)
      if faces.count > 1 {
        round(faces[0], x: 0.27, y: 0.31, width: 0.4, in: context)
        round(faces[1], x: 0.73, y: 0.31, width: 0.4, in: context)
        put(chai, x: 0.5, y: 0.7, width: 0.44)
      } else if let face = faces.first {
        round(face, x: 0.36, y: 0.36, width: 0.54, in: context)
        put(chai, x: 0.72, y: 0.7, width: 0.42)
      } else {
        put(chai, x: 0.5, y: 0.55, width: 0.68)
      }
    }
  }

  /// The hosts alone, for a small row in the car's list.
  static func hosts(_ car: CarDetails) -> UIImage? {
    let faces = car.faces.compactMap(load)
    guard let first = faces.first else { return nil }
    return canvas { context in
      if faces.count > 1 {
        round(faces[1], x: 0.67, y: 0.64, width: 0.6, in: context)
        round(first, x: 0.33, y: 0.36, width: 0.6, in: context)
      } else {
        round(first, x: 0.5, y: 0.5, width: 0.94, in: context)
      }
    }
  }

  private static func canvas(_ draw: (CGContext) -> Void) -> UIImage {
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    return UIGraphicsImageRenderer(size: CGSize(width: side, height: side), format: format)
      .image { draw($0.cgContext) }
  }

  private static func load(_ address: String) -> UIImage? {
    guard let url = URL(string: address), let data = try? Data(contentsOf: url)
    else { return nil }
    return UIImage(data: data)
  }

  private static func put(_ image: UIImage, x: CGFloat, y: CGFloat, width: CGFloat) {
    let width = width * side
    let height = width * image.size.height / image.size.width
    image.draw(
      in: CGRect(
        x: x * side - width / 2, y: y * side - height / 2, width: width, height: height))
  }

  private static func round(
    _ image: UIImage, x: CGFloat, y: CGFloat, width: CGFloat, in context: CGContext
  ) {
    let width = width * side
    let circle = CGRect(
      x: x * side - width / 2, y: y * side - width / 2, width: width, height: width)
    context.saveGState()
    UIColor(red: 1, green: 0.98, blue: 0.96, alpha: 1).setFill()
    context.fillEllipse(in: circle.insetBy(dx: -side * 0.015, dy: -side * 0.015))
    context.addEllipse(in: circle)
    context.clip()
    image.draw(in: circle)
    context.restoreGState()
  }
}
