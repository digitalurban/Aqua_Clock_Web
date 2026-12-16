import SwiftUI
import WebKit

/// Which tank the app shows. 3D is the default; the original 2D tank is one tap away in each tank's settings.
enum Tank: String {
    case threeD = "3d", classic = "classic"

    static let key = "tank"
    static var saved: Tank { Tank(rawValue: UserDefaults.standard.string(forKey: key) ?? "") ?? .threeD }

    var url: URL {
        switch self {
        case .threeD:  return URL(string: "\(BundleSchemeHandler.scheme)://app/index.html")!
        case .classic: return URL(string: "\(BundleSchemeHandler.scheme)://app/classic/index.html")!
        }
    }
    var background: UIColor {
        switch self {
        case .threeD:  return UIColor(red: 0.04, green: 0.16, blue: 0.26, alpha: 1)   // the 3D page's #0a2a42
        case .classic: return .black
        }
    }
}

/// Hosts the aquarium WKWebView beneath a brief native launch screen while WebGL2 shaders compile.
struct TankView: View {
    @State private var isReady = false

    var body: some View {
        ZStack {
            TankWebView(isReady: $isReady)
                .ignoresSafeArea()

            if !isReady {
                LaunchOverlay()
                    .transition(.opacity.animation(.easeOut(duration: 0.45)))
                    .allowsHitTesting(false)
            }
        }
        .animation(.easeOut(duration: 0.45), value: isReady)
    }
}

private struct LaunchOverlay: View {
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [
                    Color(red: 0.02, green: 0.10, blue: 0.17),
                    Color(red: 0.04, green: 0.18, blue: 0.29),
                    Color(red: 0.02, green: 0.08, blue: 0.14),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            .ignoresSafeArea()

            VStack(spacing: 16) {
                if let icon = UIImage(named: "AppIcon") ?? UIImage(named: "AppIcon-1024") {
                    Image(uiImage: icon)
                        .resizable()
                        .aspectRatio(contentMode: .fit)
                        .frame(width: 88, height: 88)
                        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                        .shadow(color: .black.opacity(0.45), radius: 18, y: 8)
                }

                HStack(spacing: 6) {
                    Text("Aqua Clock")
                        .font(.system(size: 28, weight: .bold, design: .rounded))
                        .foregroundColor(.white)
                    Text("Vr2")
                        .font(.system(size: 28, weight: .bold, design: .rounded))
                        .foregroundColor(Color(red: 0.48, green: 0.88, blue: 0.97))
                }

                ProgressView()
                    .progressViewStyle(CircularProgressViewStyle(tint: Color(red: 0.48, green: 0.88, blue: 0.97)))
                    .scaleEffect(1.05)
                    .padding(.top, 4)

                Text("Preparing your 3D aquarium…")
                    .font(.system(size: 13, weight: .medium))
                    .foregroundColor(Color.white.opacity(0.68))
            }
        }
    }
}

/// Hosts the tank in a WKWebView. Pages load from the custom `aquaclock://` scheme rather than `file://`,
/// so ES modules and localStorage behave exactly as they do on the web. Each page asks to switch tanks
/// with `webkit.messageHandlers.aquaclock.postMessage({ tank: '3d' | 'classic' })`.
private struct TankWebView: UIViewRepresentable {
    @Binding var isReady: Bool

    func makeCoordinator() -> Coordinator { Coordinator(isReady: $isReady) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: BundleSchemeHandler.scheme)
        config.userContentController.add(WeakMessageHandler(context.coordinator), name: "aquaclock")
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsInlineMediaPlayback = true
        config.websiteDataStore = .default()
        config.preferences.isElementFullscreenEnabled = false

        let web = WKWebView(frame: .zero, configuration: config)
        let tank = Tank.saved
        web.isOpaque = false
        web.backgroundColor = tank.background
        web.scrollView.backgroundColor = tank.background
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        #if DEBUG
        if #available(iOS 16.4, macCatalyst 16.4, *) { web.isInspectable = true }   // Safari > Develop
        #endif
        context.coordinator.web = web
        #if targetEnvironment(macCatalyst)
        Task { @MainActor in MacBridge.shared.web = web }
        #endif
        var url = tank.url
        #if targetEnvironment(macCatalyst)
        if tank == .threeD, let macUrl = URL(string: url.absoluteString + "?mac=1&quality=rich") { url = macUrl }
        #endif
        #if DEBUG
        // For screenshots: launch with `-query "?light=dusk"` to open the tank at one look.
        if let q = UserDefaults.standard.string(forKey: "query"), let u = URL(string: tank.url.absoluteString + q) { url = u }
        #endif
        web.load(URLRequest(url: url))
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        weak var web: WKWebView?
        private var isReady: Binding<Bool>

        init(isReady: Binding<Bool>) {
            self.isReady = isReady
        }

        private func markReady() {
            DispatchQueue.main.async {
                if !self.isReady.wrappedValue { self.isReady.wrappedValue = true }
            }
        }

        /// Handles ready notifications and tank switches from the web app.
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let body = message.body as? [String: Any] else { return }
            if body["ready"] as? Bool == true {
                markReady()
                return
            }
            guard let name = body["tank"] as? String, let tank = Tank(rawValue: name), let web else { return }
            UserDefaults.standard.set(tank.rawValue, forKey: Tank.key)
            web.backgroundColor = tank.background
            web.scrollView.backgroundColor = tank.background
            var url = tank.url
            #if targetEnvironment(macCatalyst)
            if tank == .threeD, let macUrl = URL(string: url.absoluteString + "?mac=1&quality=rich") { url = macUrl }
            #endif
            web.load(URLRequest(url: url))
        }

        /// Fallback so the loading overlay always clears cleanly (including for the 2D Classic tank).
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { self.markReady() }
        }

        /// Links to the outside world (credits, GitHub) open in the browser, not inside the app.
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if let url = action.request.url, url.scheme != BundleSchemeHandler.scheme, action.navigationType == .linkActivated {
                UIApplication.shared.open(url); decisionHandler(.cancel); return
            }
            decisionHandler(.allow)
        }
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = action.request.url { UIApplication.shared.open(url) }
            return nil
        }
        /// If the web content process is ever killed (memory pressure), just reload the tank.
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
    }
}

/// WKUserContentController holds its handlers strongly; this keeps it from holding the coordinator in a cycle.
final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}

/// Serves files from the app bundle's `Web` folder for `aquaclock://app/<path>`.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "aquaclock"
    private let root = Bundle.main.resourceURL!.appendingPathComponent("Web", isDirectory: true)

    private static let types: [String: String] = [
        "html": "text/html", "js": "text/javascript", "mjs": "text/javascript", "css": "text/css", "json": "application/json",
        "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "svg": "image/svg+xml", "webp": "image/webp",
        "mp3": "audio/mpeg", "m4a": "audio/mp4", "wav": "audio/wav", "mp4": "video/mp4", "woff2": "font/woff2",
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path.removingPercentEncoding ?? url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        if path.hasSuffix("/") { path += "index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.standardizedFileURL.path), let data = try? Data(contentsOf: file) else {
            let resp = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!
            task.didReceive(resp); task.didFinish(); return
        }
        let type = Self.types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let headers = ["Content-Type": type, "Content-Length": String(data.count), "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache"]
        let resp = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!
        task.didReceive(resp); task.didReceive(data); task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
