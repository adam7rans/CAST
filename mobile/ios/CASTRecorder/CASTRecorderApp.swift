import SwiftUI
import UIKit

/// Lets iOS hand back finished background uploads after relaunching the app.
final class AppDelegate: NSObject, UIApplicationDelegate {
  func application(_ application: UIApplication, handleEventsForBackgroundURLSession identifier: String,
                   completionHandler: @escaping () -> Void) {
    BackgroundUploads.shared.finishEvents = completionHandler
    _ = BackgroundUploads.shared.session
  }
}

@main
struct CASTRecorderApp: App {
  @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

  var body: some Scene {
    WindowGroup {
      RecorderView()
        .preferredColorScheme(.dark)
    }
  }
}
