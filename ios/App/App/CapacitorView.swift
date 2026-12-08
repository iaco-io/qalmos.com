import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        BridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

class BridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        // hides the system blur iOS 26 draws over content scrolling under the status bar
        if #available(iOS 26.0, *) {
            webView?.scrollView.topEdgeEffect.isHidden = true
            webView?.scrollView.bottomEdgeEffect.isHidden = true
        }
        hideAccessoryBar()
    }

    // hides the bar above the keyboard (previous / next / done):
    // the web view's content view gets a subclass whose inputAccessoryView is nil
    private func hideAccessoryBar() {
        guard let content = webView?.scrollView.subviews.first(where: {
            String(describing: type(of: $0)).hasPrefix("WKContent")
        }), let base = object_getClass(content) else { return }

        let name = "\(base)_NoAccessoryBar"
        let selector = #selector(getter: UIResponder.inputAccessoryView)
        var subclass: AnyClass? = NSClassFromString(name)

        if subclass == nil, let created = objc_allocateClassPair(base, name, 0) {
            let none: @convention(block) (AnyObject) -> UIView? = { _ in nil }
            let method = class_getInstanceMethod(UIResponder.self, selector)!
            class_addMethod(created, selector, imp_implementationWithBlock(none), method_getTypeEncoding(method))
            objc_registerClassPair(created)
            subclass = created
        }

        if let subclass { object_setClass(content, subclass) }
    }
}
