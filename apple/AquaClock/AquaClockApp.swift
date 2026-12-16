import SwiftUI
import WebKit
#if os(iOS)
import AVFoundation
import UIKit
#elseif os(macOS)
import AppKit
#endif

/// Aqua Clock: a planted aquarium whose fish gather every minute to tell the time.
/// Version 2 opens on the 3D tank, and keeps the original 2D tank as an option in its settings.
/// Both tanks are web apps bundled in `Web/` (so they work offline), shown full screen in a WKWebView.
@main
struct AquaClockApp: App {
    #if os(macOS)
    @StateObject private var macState = MacBridge.shared
    #endif

    init() {
        #if os(iOS)
        // Ambient: the water sound respects the silent switch and mixes with music and podcasts.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, options: [.mixWithOthers])
        // A clock is made to be left running: keep the screen on.
        UIApplication.shared.isIdleTimerDisabled = true
        #elseif os(macOS)
        MacBridge.shared.setKeepAwake(true)
        #endif
    }

    var body: some Scene {
        WindowGroup {
            TankView()
                .ignoresSafeArea()
                #if os(iOS)
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)
                #endif
                .background(Color(red: 0.04, green: 0.16, blue: 0.26))
                #if os(macOS)
                .frame(minWidth: 720, minHeight: 460)
                .onAppear { MacWindow.configure() }
                #endif
        }
        #if os(macOS)
        .defaultSize(width: 1280, height: 760)
        .windowStyle(.hiddenTitleBar)
        .commands {
            CommandGroup(replacing: .appSettings) {
                Button("Tank Settings…") { macState.run("toggleSettings") }
                    .keyboardShortcut(",", modifiers: .command)
            }
            CommandMenu("Aquarium") {
                Button("Show Time Now") { macState.run("showTime") }
                    .keyboardShortcut("t", modifiers: .command)
                Button("Feed the Fish") { macState.run("feed") }
                    .keyboardShortcut("f", modifiers: .command)
                Divider()
                Button("Toggle Rimless 3D Glass Tank") { macState.run("toggleRimless") }
                    .keyboardShortcut("r", modifiers: .command)
                Button("Switch Freshwater / Coral Reef") { macState.run("toggleBiome") }
                    .keyboardShortcut("b", modifiers: .command)
                Button("Toggle Clock Mode") { macState.run("toggleClock") }
                    .keyboardShortcut("k", modifiers: .command)
                Divider()
                Button("Follow Tank Mate / Next") { macState.run("cycleFollow") }
                    .keyboardShortcut("g", modifiers: .command)
                Button("Front Clock View") { macState.run("resetView") }
                    .keyboardShortcut("0", modifiers: .command)
                Divider()
                Button("Cycle Lighting (Day / Dusk / Night / Dawn)") { macState.run("cycleLight") }
                    .keyboardShortcut("l", modifiers: .command)
                Button("Toggle Calm Bubble Sound") { macState.run("toggleSound") }
                    .keyboardShortcut("m", modifiers: .command)
            }
            CommandGroup(after: .windowSize) {
                Divider()
                Button("Compact Desk (880 × 540)") { MacWindow.resize(width: 880, height: 540) }
                    .keyboardShortcut("1", modifiers: .command)
                Button("Widescreen (1280 × 760)") { MacWindow.resize(width: 1280, height: 760) }
                    .keyboardShortcut("2", modifiers: .command)
                Button("Studio (1600 × 960)") { MacWindow.resize(width: 1600, height: 960) }
                    .keyboardShortcut("3", modifiers: .command)
                Divider()
                Toggle("Keep Display Awake", isOn: Binding(
                    get: { macState.keepAwake },
                    set: { macState.setKeepAwake($0) }
                ))
            }
        }
        #endif
    }
}

#if os(macOS)
@MainActor
final class MacBridge: ObservableObject {
    static let shared = MacBridge()
    weak var web: WKWebView?
    @Published private(set) var keepAwake: Bool = true
    private var sleepActivity: NSObjectProtocol?

    func run(_ action: String) {
        web?.evaluateJavaScript("window.__aquaMac && window.__aquaMac.\(action) && window.__aquaMac.\(action)();", completionHandler: nil)
    }

    func setKeepAwake(_ on: Bool) {
        keepAwake = on
        if on {
            if sleepActivity == nil {
                sleepActivity = ProcessInfo.processInfo.beginActivity(
                    options: [.idleDisplaySleepDisabled, .userInitiatedAllowingIdleSystemSleep],
                    reason: "Aqua Clock keeps the living 3D aquarium visible"
                )
            }
        } else if let act = sleepActivity {
            ProcessInfo.processInfo.endActivity(act)
            sleepActivity = nil
        }
    }
}

enum MacWindow {
    /// Full-bleed native macOS window with transparent title bar.
    static func configure() {
        DispatchQueue.main.async {
            for win in NSApp.windows {
                win.titleVisibility = .hidden
                win.titlebarAppearsTransparent = true
                win.styleMask.insert(.fullSizeContentView)
                win.backgroundColor = NSColor(red: 0.04, green: 0.16, blue: 0.26, alpha: 1)
                win.isMovableByWindowBackground = false
            }
        }
    }

    /// Resize the active Mac window to a clean desk/studio preset.
    static func resize(width: CGFloat, height: CGFloat) {
        guard let win = NSApp.keyWindow ?? NSApp.windows.first else { return }
        var frame = win.frame
        let centerX = frame.midX
        let topY = frame.maxY
        frame.size = CGSize(width: width, height: height)
        frame.origin = CGPoint(x: centerX - width / 2, y: topY - height)
        win.setFrame(frame, display: true, animate: true)
    }
}
#endif
