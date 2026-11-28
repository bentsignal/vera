import QuickLook
import UIKit

/// One file for Quick Look. Its URL is nil while the file downloads, which
/// Quick Look shows as loading.
private final class PreviewItem: NSObject, QLPreviewItem {
  var previewItemURL: URL?
  var previewItemTitle: String?

  init(url: URL?, title: String?) {
    previewItemURL = url
    previewItemTitle = title
  }
}

/// Shows one file in Quick Look, the system's viewer. `begin` opens it at
/// once, loading, so a tap answers before the file has downloaded; `show`
/// then fills it in (or opens it, when nothing is waiting).
final class FilePreview: NSObject, QLPreviewControllerDataSource, QLPreviewControllerDelegate,
  UIAdaptivePresentationControllerDelegate
{
  private var item: PreviewItem?
  private weak var controller: QLPreviewController?

  func begin(title: String, from presenter: UIViewController) {
    present(PreviewItem(url: nil, title: title), from: presenter)
  }

  func show(_ url: URL, from presenter: UIViewController) {
    if let item, item.previewItemURL == nil, let controller, controller.presentingViewController != nil {
      item.previewItemURL = url
      controller.reloadData()
      return
    }
    present(PreviewItem(url: url, title: nil), from: presenter)
  }

  /// Closes a viewer still waiting for its file, when the download failed.
  func cancel() {
    guard let item, item.previewItemURL == nil else { return }
    controller?.dismiss(animated: true)
  }

  private func present(_ item: PreviewItem, from presenter: UIViewController) {
    self.item = item
    let controller = QLPreviewController()
    controller.dataSource = self
    controller.delegate = self
    self.controller = controller
    presenter.present(controller, animated: true)
    controller.presentationController?.delegate = self
  }

  // Quick Look's glass toolbar fades out on its own after the viewer has
  // gone, left over the app's composer for a moment, so it goes first.
  func previewControllerWillDismiss(_ controller: QLPreviewController) {
    hideToolbars(of: controller)
  }

  func presentationControllerWillDismiss(_ presentationController: UIPresentationController) {
    if let controller { hideToolbars(of: controller) }
  }

  private func hideToolbars(of controller: UIViewController) {
    var roots: [UIView] = []
    if let view = controller.viewIfLoaded { roots.append(view) }
    if let container = controller.presentationController?.containerView {
      roots.append(container)
    }
    for root in roots {
      // On iOS 26 and later the bottom bar is a floating glass bar.
      for view in descendants(of: root) {
        let name = String(describing: type(of: view))
        if name.contains("FloatingBar") || name.contains("Toolbar") {
          view.alpha = 0
        }
      }
    }
  }

  private func descendants(of view: UIView) -> [UIView] {
    view.subviews + view.subviews.flatMap(descendants(of:))
  }

  func numberOfPreviewItems(in controller: QLPreviewController) -> Int {
    item == nil ? 0 : 1
  }

  func previewController(_ controller: QLPreviewController, previewItemAt index: Int)
    -> QLPreviewItem
  {
    item ?? PreviewItem(url: nil, title: nil)
  }
}
