import UIKit
import WebKit

final class WaveViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private static let home = URL(string: "https://evillightskin.github.io/Wave/")!
    private static let ownHosts: Set<String> = ["evillightskin.github.io", "localhost"]

    private var web: WKWebView!
    private var startURL = WaveViewController.home
    private var selfTest = false
    private var loadedOnce = false
    private let offline = UIView()

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black

        // (only for GitHub's automatic check of the app: -WaveSelfTest YES [-WaveURL <address>])
        let d = UserDefaults.standard
        selfTest = d.bool(forKey: "WaveSelfTest")
        if selfTest, let s = d.string(forKey: "WaveURL"), let u = URL(string: s) { startURL = u }

        let cfg = WKWebViewConfiguration()
        cfg.limitsNavigationsToAppBoundDomains = true
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.allowsAirPlayForMediaPlayback = true
        cfg.allowsPictureInPictureMediaPlayback = true
        let uc = cfg.userContentController
        uc.addUserScript(WKUserScript(source: "window.WaveIOSApp = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        uc.add(self, name: "wave")
        if selfTest {
            // -WaveFit og,cosmic…: also check that every screen fits this phone, in those themes (tools/phone-fit.js, served next to the page)
            if let f = d.string(forKey: "WaveFit"), !f.isEmpty, let data = try? JSONSerialization.data(withJSONObject: f.split(separator: ",").map(String.init), options: []), let list = String(data: data, encoding: .utf8) {
                uc.addUserScript(WKUserScript(source: "window.__waveFitThemes = \(list);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
            }
            uc.addUserScript(WKUserScript(source: SelfTest.script, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }

        web = WKWebView(frame: view.bounds, configuration: cfg)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.backgroundColor = .black
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.scrollView.showsVerticalScrollIndicator = false     // the page itself never scrolls (only the lists inside it), so no scroll bar at the side
        web.scrollView.showsHorizontalScrollIndicator = false
        web.allowsBackForwardNavigationGestures = false
        web.allowsLinkPreview = false
        view.addSubview(web)

        buildOffline()
        load()
    }

    // (only for the automatic check: -WaveSide YES turns the phone on its side first)
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if selfTest, UserDefaults.standard.bool(forKey: "WaveSide"), #available(iOS 16.0, *) {
            view.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight)) { _ in }
            setNeedsUpdateOfSupportedInterfaceOrientations()
        }
    }

    private func load() {
        offline.isHidden = true
        web.load(URLRequest(url: startURL, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 30))
    }

    // MARK: - no internet the very first time

    private func buildOffline() {
        offline.frame = view.bounds
        offline.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        offline.backgroundColor = .black
        offline.isHidden = true

        let label = UILabel()
        label.text = "Wave needs the internet the first time it opens.\nAfter that it works without it."
        label.textColor = .white
        label.numberOfLines = 0
        label.textAlignment = .center
        label.font = .systemFont(ofSize: 17, weight: .medium)

        let again = UIButton(type: .system)
        again.setTitle("Try again", for: .normal)
        again.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        again.addTarget(self, action: #selector(tryAgain), for: .touchUpInside)

        let stack = UIStackView(arrangedSubviews: [label, again])
        stack.axis = .vertical
        stack.spacing = 18
        stack.alignment = .center
        stack.translatesAutoresizingMaskIntoConstraints = false
        offline.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerXAnchor.constraint(equalTo: offline.centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: offline.centerYAnchor),
            stack.leadingAnchor.constraint(greaterThanOrEqualTo: offline.leadingAnchor, constant: 28),
            stack.trailingAnchor.constraint(lessThanOrEqualTo: offline.trailingAnchor, constant: -28)
        ])
        view.addSubview(offline)
    }

    @objc private func tryAgain() { load() }

    private func failed(_ error: Error) {
        let e = error as NSError
        if e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled { return }
        if e.domain == "WebKitErrorDomain" && e.code == 102 { return }   // (a link handed to Safari)
        if !loadedOnce { offline.isHidden = false; view.bringSubviewToFront(offline) }
        report(["failed": e.localizedDescription, "code": e.code, "domain": e.domain])
    }

    // MARK: - WKNavigationDelegate

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { loadedOnce = true; offline.isHidden = true }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    // Wave's own pages stay in the app; every other link (Discord, GitHub, Cash App…) opens in the browser.
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        let scheme = (url.scheme ?? "").lowercased()
        if scheme == "about" || scheme == "blob" || scheme == "data" { decisionHandler(.allow); return }
        if let host = url.host, WaveViewController.ownHosts.contains(host) { decisionHandler(.allow); return }
        if navigationAction.targetFrame?.isMainFrame ?? true {
            UIApplication.shared.open(url, options: [:], completionHandler: nil)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    // MARK: - WKUIDelegate

    // links that ask for a new window
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url {
            if let host = url.host, WaveViewController.ownHosts.contains(host) { webView.load(navigationAction.request) }
            else { UIApplication.shared.open(url, options: [:], completionHandler: nil) }
        }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(a, animated: true, completion: nil)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(a, animated: true, completion: nil)
    }

    // MARK: - messages from the page

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "wave", let body = message.body as? [String: Any] else { return }
        if let r = body["selftest"] as? String { save(r, as: "selftest.json") }
    }

    private func report(_ what: [String: Any]) {
        guard selfTest, let data = try? JSONSerialization.data(withJSONObject: what, options: []), let s = String(data: data, encoding: .utf8) else { return }
        save(s, as: "selftest-load.json")
    }

    private func save(_ text: String, as name: String) {
        guard selfTest, let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return }
        try? text.write(to: dir.appendingPathComponent(name), atomically: true, encoding: .utf8)
        NSLog("WaveSelfTest %@ %@", name, text)
    }
}
