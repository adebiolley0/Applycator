import Capacitor
import UIKit
import WebKit

/// Opens a company's application form in a full-screen browser inside the app and runs Applycator's
/// fill-in script on each page it loads (core/autofill.ts). It never submits: the person checks the
/// form and presses the site's own Submit button. Resolves when the browser is closed.
@objc(FormFillerPlugin)
public class FormFillerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FormFillerPlugin"
    public let jsName = "FormFiller"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise)
    ]

    @objc func open(_ call: CAPPluginCall) {
        guard let address = call.getString("url"), let url = URL(string: address), url.scheme == "https" else {
            call.reject("An https address is needed.")
            return
        }
        let script = call.getString("script") ?? ""
        let title = call.getString("title") ?? ""
        let doneLabel = call.getString("doneLabel") ?? "Done"
        DispatchQueue.main.async { [weak self] in
            let form = FormFillerViewController(url: url, script: script, doneLabel: doneLabel) {
                call.resolve(["closed": true])
            }
            form.title = title
            let navigation = UINavigationController(rootViewController: form)
            navigation.modalPresentationStyle = .fullScreen
            self?.bridge?.viewController?.present(navigation, animated: true)
        }
    }
}

final class FormFillerViewController: UIViewController, WKNavigationDelegate {
    private let url: URL
    private let script: String
    private let doneLabel: String
    private let onClose: () -> Void
    private var webView: WKWebView!

    init(url: URL, script: String, doneLabel: String, onClose: @escaping () -> Void) {
        self.url = url
        self.script = script
        self.doneLabel = doneLabel
        self.onClose = onClose
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("Not used")
    }

    override func loadView() {
        webView = WKWebView(frame: .zero, configuration: WKWebViewConfiguration())
        webView.navigationDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        navigationItem.rightBarButtonItem = UIBarButtonItem(title: doneLabel, style: .done, target: self, action: #selector(close))
        webView.load(URLRequest(url: url))
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Forms are often drawn after the page loads; the script itself waits and retries.
        webView.evaluateJavaScript(script, completionHandler: nil)
    }

    @objc private func close() {
        dismiss(animated: true) { [onClose] in onClose() }
    }
}
