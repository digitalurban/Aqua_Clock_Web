import SwiftUI
import AVFoundation

/// Aqua Clock: a planted aquarium whose fish gather every minute to tell the time.
/// Version 2 opens on the 3D tank, and keeps the original 2D tank as an option in its settings.
/// Both tanks are web apps bundled in `Web/` (so they work offline), shown full screen in a WKWebView.
@main
struct AquaClockApp: App {
    init() {
        // Ambient: the 2D tank's water sound respects the silent switch and mixes with music and podcasts.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, options: [.mixWithOthers])
        // A clock is made to be left running: keep the screen on.
        UIApplication.shared.isIdleTimerDisabled = true
    }

    var body: some Scene {
        WindowGroup {
            TankView()
                .ignoresSafeArea()
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)
                .background(Color(red: 0.04, green: 0.16, blue: 0.26))
                #if targetEnvironment(macCatalyst)
                .onAppear { MacWindow.configure() }
                #endif
        }
    }
}

#if targetEnvironment(macCatalyst)
import UIKit
enum MacWindow {
    /// A roomy default window with a plain title bar on the Mac.
    static func configure() {
        for scene in UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }) {
            scene.sizeRestrictions?.minimumSize = CGSize(width: 720, height: 480)
            scene.titlebar?.titleVisibility = .hidden
            scene.titlebar?.toolbar = nil
        }
    }
}
#endif
