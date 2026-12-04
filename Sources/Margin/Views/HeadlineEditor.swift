import AppKit
import SwiftUI

/// Rewriting a timeline headline: laid over the headline's own `Text`
/// (hidden while you type), so every word stays exactly where it was.
///
/// A plain text view, not a text field: AppKit sets a field's words a few
/// points higher than SwiftUI sets the same face, and slides a headline
/// wider than the field to the left as editing starts. This view lays the
/// line out the way `Text` does (no inset or padding, the face's own line
/// height, so the baseline lands on Text's) and scrolls itself only when the
/// caret would leave the line.
@MainActor
struct HeadlineEditor: NSViewRepresentable {
    let text: String
    let font: NSFont
    let color: NSColor
    /// Where the click that started editing landed, in the headline's own
    /// coordinates: the caret goes there, as in an artifact's title.
    var caretAt: CGPoint? = nil
    /// Return or a click elsewhere: what was typed, and the window's undo
    /// manager for Cmd-Z.
    let commit: @MainActor (String, UndoManager?) -> Void
    /// Esc: leave the headline as it was.
    let cancel: @MainActor () -> Void

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeNSView(context: Context) -> Line {
        let line = Line(text: text, font: font, color: color)
        let coordinator = context.coordinator
        coordinator.line = line
        coordinator.commit = commit
        coordinator.cancel = cancel
        coordinator.caretAt = caretAt
        line.textView.delegate = coordinator
        line.onEnd = { [weak coordinator] keep in coordinator?.finish(keep: keep) }
        // In once it's in its window: the caret where you clicked, the line at its start.
        line.onWindow = { [weak coordinator] in coordinator?.begin() }
        return line
    }

    func updateNSView(_ line: Line, context: Context) {
        context.coordinator.commit = commit
        context.coordinator.cancel = cancel
    }

    /// Zoomed or scrolled away mid-edit: keep what was typed.
    static func dismantleNSView(_ line: Line, coordinator: Coordinator) {
        coordinator.finish(keep: true)
    }

    /// The editing line: a text view in a clipping box, moved sideways only
    /// to keep the caret in sight.
    final class Line: NSView {
        let textView: Words
        /// Called once, when the text view gives up focus: `false` after Esc.
        var onEnd: ((Bool) -> Void)?
        /// Called the first time the line is in a window.
        var onWindow: (() -> Void)?
        private var scroll: CGFloat = 0

        override func viewDidMoveToWindow() {
            super.viewDidMoveToWindow()
            guard window != nil, let onWindow else { return }
            self.onWindow = nil
            onWindow()
        }

        init(text: String, font: NSFont, color: NSColor) {
            let storage = NSTextStorage()
            let layout = NSLayoutManager()
            storage.addLayoutManager(layout)
            let container = NSTextContainer(size: NSSize(width: CGFloat.greatestFiniteMagnitude, height: CGFloat.greatestFiniteMagnitude))
            container.lineFragmentPadding = 0
            container.widthTracksTextView = false
            container.heightTracksTextView = false
            container.maximumNumberOfLines = 1
            layout.addTextContainer(container)
            textView = Words(frame: .zero, textContainer: container)
            super.init(frame: .zero)
            wantsLayer = true
            layer?.masksToBounds = true
            textView.textContainerInset = .zero
            textView.isRichText = false
            textView.importsGraphics = false
            textView.allowsUndo = true
            textView.drawsBackground = false
            textView.isHorizontallyResizable = true
            textView.isVerticallyResizable = false
            textView.maxSize = NSSize(width: CGFloat.greatestFiniteMagnitude, height: CGFloat.greatestFiniteMagnitude)
            textView.isAutomaticQuoteSubstitutionEnabled = false
            textView.isAutomaticDashSubstitutionEnabled = false
            textView.isAutomaticTextReplacementEnabled = false
            textView.isAutomaticSpellingCorrectionEnabled = false
            textView.font = font
            textView.textColor = color
            textView.insertionPointColor = color
            textView.typingAttributes = [.font: font, .foregroundColor: color]
            textView.string = text
            textView.line = self
            addSubview(textView)
        }

        required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

        override var isFlipped: Bool { true }

        override func layout() {
            super.layout()
            place()
        }

        /// The text view at the top of the box, as wide as its words, shifted
        /// left by the scroll.
        func place() {
            guard let layout = textView.layoutManager, let container = textView.textContainer else { return }
            layout.ensureLayout(for: container)
            let used = layout.usedRect(for: container)
            let width = max(bounds.width, ceil(used.width) + 2)
            textView.frame = NSRect(x: -scroll, y: 0, width: width, height: max(bounds.height, ceil(used.height)))
        }

        /// Keeps the caret in the box: the line stays at its start until you
        /// type or move past the right edge.
        func keepCaretInSight() {
            guard let layout = textView.layoutManager, let container = textView.textContainer else { return }
            let selection = textView.selectedRange()
            let length = (textView.string as NSString).length
            // Everything selected (as editing starts): stay at the start.
            if selection.location == 0, selection.length == length {
                scroll = 0
                place()
                return
            }
            let index = selection.length == 0 ? selection.location : NSMaxRange(selection)
            var caret: CGFloat = 0
            if index > 0 {
                let glyphs = layout.glyphRange(forCharacterRange: NSRange(location: 0, length: index), actualCharacterRange: nil)
                caret = layout.boundingRect(forGlyphRange: glyphs, in: container).maxX
            }
            if caret - scroll > bounds.width - 1 { scroll = caret - bounds.width + 1 }
            if caret < scroll { scroll = caret }
            scroll = max(0, scroll)
            place()
        }
    }

    final class Words: NSTextView {
        weak var line: Line?
        fileprivate var cancelled = false

        override func insertNewline(_ sender: Any?) { window?.makeFirstResponder(nil) }
        override func insertTab(_ sender: Any?) { window?.makeFirstResponder(nil) }
        override func cancelOperation(_ sender: Any?) {
            cancelled = true
            window?.makeFirstResponder(nil)
        }

        override func resignFirstResponder() -> Bool {
            let resigned = super.resignFirstResponder()
            if resigned { line?.onEnd?(!cancelled) }
            return resigned
        }
    }

    @MainActor
    final class Coordinator: NSObject, NSTextViewDelegate {
        weak var line: Line?
        var commit: @MainActor (String, UndoManager?) -> Void = { _, _ in }
        var cancel: @MainActor () -> Void = {}
        var caretAt: CGPoint?
        private var editing = false
        private var clicks: Any?

        func begin() {
            guard let line, !editing, let window = line.window else { return }
            editing = true
            let words = line.textView
            window.makeFirstResponder(words)
            // The caret where you clicked; nothing selected, so you can just type.
            let length = (words.string as NSString).length
            var index = length
            if let point = caretAt {
                line.layoutSubtreeIfNeeded()
                index = min(max(0, words.characterIndexForInsertion(at: words.convert(point, from: line))), length)
            }
            words.setSelectedRange(NSRange(location: index, length: 0))
            line.keepCaretInSight()
            // Clicks on the line go straight to the words (placing the caret,
            // drag-selecting, double-click for a word), whatever sits over or
            // under it; a click anywhere but a text field ends it, as on an
            // artifact's page.
            clicks = NSEvent.addLocalMonitorForEvents(matching: .leftMouseDown) { [weak self] event in
                MainActor.assumeIsolated { () -> NSEvent? in
                    guard let self, let line = self.line, event.window == line.window,
                          let content = event.window?.contentView else { return event }
                    let point = line.convert(event.locationInWindow, from: nil)
                    if line.bounds.contains(point) {
                        let words = line.textView
                        if line.window?.firstResponder !== words { line.window?.makeFirstResponder(words) }
                        words.mouseDown(with: event)
                        return nil
                    }
                    let hit = content.hitTest(content.convert(event.locationInWindow, from: nil))
                    if !(hit is NSText || hit is NSTextField) { line.window?.makeFirstResponder(nil) }
                    return event
                }
            }
        }

        func finish(keep: Bool) {
            guard editing else { return }
            editing = false
            if let clicks { NSEvent.removeMonitor(clicks) }
            clicks = nil
            guard let line else { return }
            let words = line.textView
            let undo = words.undoManager ?? line.window?.undoManager
            // The typing stays with the editor: from here Cmd-Z steps back
            // through headlines as a whole.
            undo?.removeAllActions(withTarget: words)
            if let storage = words.textStorage { undo?.removeAllActions(withTarget: storage) }
            if words.window?.firstResponder === words { words.window?.makeFirstResponder(nil) }
            if keep { commit(words.string, undo) } else { cancel() }
        }

        // One line: a paste or a dictated return becomes spaces.
        func textView(_ textView: NSTextView, shouldChangeTextIn range: NSRange, replacementString: String?) -> Bool {
            guard let replacementString, replacementString.rangeOfCharacter(from: .newlines) != nil else { return true }
            let flat = replacementString.components(separatedBy: .newlines).joined(separator: " ")
            textView.insertText(flat, replacementRange: range)
            return false
        }

        func textDidChange(_ notification: Notification) { line?.keepCaretInSight() }
        func textViewDidChangeSelection(_ notification: Notification) { line?.keepCaretInSight() }
    }
}
