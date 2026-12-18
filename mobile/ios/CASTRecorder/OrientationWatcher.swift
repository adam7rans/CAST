import CoreMotion
import SwiftUI

/// Follows how the phone is physically held, even with Portrait Orientation
/// Lock on, so the controls turn with it the way the Camera app's do.
final class OrientationWatcher: ObservableObject {
  /// Clockwise degrees to turn the controls: 0 upright, 90 or -90 on its side.
  @Published private(set) var turn: Double = 0
  /// While recording, the layout keeps the orientation the video is being recorded in.
  var frozen = false
  private let motion = CMMotionManager()

  func start() {
    guard motion.isAccelerometerAvailable, !motion.isAccelerometerActive else { return }
    motion.accelerometerUpdateInterval = 0.2
    motion.startAccelerometerUpdates(to: .main) { [weak self] data, _ in
      guard let self, !self.frozen, let a = data?.acceleration else { return }
      // Gravity reads -1 along the axis pointing up: y when upright, x when the
      // phone's right side is up (turned counterclockwise).
      let next: Double
      if abs(a.x) > 0.7, abs(a.x) > abs(a.y) + 0.2 { next = a.x < 0 ? 90 : -90 }
      else if a.y < -0.7, abs(a.y) > abs(a.x) + 0.2 { next = 0 }
      else { return }  // Flat or in between: keep the current layout.
      if next != self.turn { withAnimation(.easeInOut(duration: 0.25)) { self.turn = next } }
    }
  }

  func stop() { motion.stopAccelerometerUpdates() }
}
