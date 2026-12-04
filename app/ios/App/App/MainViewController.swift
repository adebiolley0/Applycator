import Capacitor
import UIKit

/// The app's web view, with the app's own plugins registered.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(FormFillerPlugin())
    }
}
