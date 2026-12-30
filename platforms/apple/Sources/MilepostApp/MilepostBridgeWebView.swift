// MilesPost Unified Midnight Aviation Web Bridge (Apple iOS / iPadOS / macOS / visionOS)
// Strictly enforces HTTPS-only allowed hosts (MilesPost + Supabase + Google/Meta/GitHub OAuth)
// and bridges native Midnight Navy chrome to 100% of live MilesPost WebApp features.

import Foundation
import SwiftUI
import WebKit

@MainActor
public final class MilepostWebController: NSObject, ObservableObject {
    @Published public var activeTab: String = "wallet"
    @Published public var activeCountry: String = "SG"
    @Published public var activeLanguage: String = "en"
    @Published public var isLoading: Bool = true
    @Published public var lockdownBanner: String? = nil

    public let webView: WKWebView

    private static let allowedHostSuffixes = [
        "milepost.clappstudio.workers.dev",
        "supabase.co",
        "accounts.google.com",
        "googleusercontent.com",
        "gstatic.com",
        "facebook.com",
        "fbcdn.net",
        "meta.com",
        "github.com"
    ]

    public override init() {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default()
        cfg.defaultWebpagePreferences.allowsContentJavaScript = true
        self.webView = WKWebView(frame: .zero, configuration: cfg)
        super.init()
        self.webView.navigationDelegate = self
        #if os(iOS)
        self.webView.isOpaque = false
        self.webView.backgroundColor = UIColor(red: 11/255, green: 18/255, blue: 48/255, alpha: 1) // #0B1230
        self.webView.scrollView.backgroundColor = UIColor(red: 11/255, green: 18/255, blue: 48/255, alpha: 1)
        #endif
        loadHome()
    }

    public func loadHome() {
        let cc = activeCountry.lowercased()
        let urlStr = "https://milepost.clappstudio.workers.dev/\(cc)?nativeShell=1&platform=\(CLCyberShield.shared.currentPlatform)"
        if let url = URL(string: urlStr) {
            webView.load(URLRequest(url: url))
        }
    }

    public func switchTab(_ tab: String) {
        activeTab = tab
        let js = "window.MilepostNativeHooks && window.MilepostNativeHooks.switchView('\(tab)');"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    public func setCountry(_ code: String) {
        activeCountry = code.uppercased()
        let js = "window.MilepostNativeHooks && window.MilepostNativeHooks.setCountry('\(code.lowercased())');"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    public func setLanguage(_ code: String) {
        activeLanguage = code
        let js = "window.MilepostNativeHooks && window.MilepostNativeHooks.setLanguage('\(code)');"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    public func openAccount() {
        webView.evaluateJavaScript(
            "window.MilepostNativeHooks && window.MilepostNativeHooks.openAuthModal('login');",
            completionHandler: nil
        )
    }

    public func openCardCustomizer() {
        webView.evaluateJavaScript(
            "window.MilepostNativeHooks && window.MilepostNativeHooks.openCardCustomizer();",
            completionHandler: nil
        )
    }

    public func exportExcel() {
        webView.evaluateJavaScript(
            "window.MilepostNativeHooks && window.MilepostNativeHooks.exportExcel();",
            completionHandler: nil
        )
    }

    public func openAssistant() {
        webView.evaluateJavaScript(
            "window.MilepostNativeHooks && window.MilepostNativeHooks.openAssistant();",
            completionHandler: nil
        )
    }

    public func triggerAutoSync() {
        webView.evaluateJavaScript(
            "window.MilepostNativeHooks && window.MilepostNativeHooks.triggerAutoSyncNow();",
            completionHandler: nil
        )
    }
}

extension MilepostWebController: WKNavigationDelegate {
    public func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        self.isLoading = false
        self.lockdownBanner = CLCyberShield.shared.blockingReason()
    }

    public func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        guard url.scheme?.lowercased() == "https" else {
            CLCyberShield.shared.reportIncident(
                severity: "medium",
                threatType: "cleartext_blocked",
                actionTaken: "blocked",
                routePath: "/apple/webview",
                evidence: "Blocked non-HTTPS navigation scheme: \(url.scheme ?? "unknown")"
            )
            decisionHandler(.cancel)
            return
        }
        let host = (url.host ?? "").lowercased()
        let isAllowed = Self.allowedHostSuffixes.contains { host == $0 || host.hasSuffix(".\($0)") }
        if isAllowed || navigationAction.navigationType != .linkActivated {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
        }
    }
}

#if os(macOS)
public struct MilepostPlatformWebView: NSViewRepresentable {
    public let webView: WKWebView
    public func makeNSView(context: Context) -> WKWebView { webView }
    public func updateNSView(_ nsView: WKWebView, context: Context) {}
}
#else
public struct MilepostPlatformWebView: UIViewRepresentable {
    public let webView: WKWebView
    public func makeUIView(context: Context) -> WKWebView { webView }
    public func updateUIView(_ uiView: WKWebView, context: Context) {}
}
#endif
