import SwiftUI

@main
struct CASTRecorderApp: App {
  var body: some Scene {
    WindowGroup {
      RecorderView()
        .preferredColorScheme(.dark)
    }
  }
}
