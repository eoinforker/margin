import AppKit
import AVFoundation
import MarginKit

/// Everything the export studio does to one capture, to tell whether it
/// changed while the studio was open.
struct EditLook: Equatable {
    var style: ExportStyle
    var crop: CGRect
    var edit: ClipEdit
}

/// Each edited capture's own style, so it opens again as it was left. Others
/// start from the last style used.
enum ExportLooks {
    private static let key = "exportLooks"

    static func style(for id: UUID) -> ExportStyle? {
        guard let all = UserDefaults.standard.dictionary(forKey: key) as? [String: Data],
              let data = all[id.uuidString] else { return nil }
        return try? JSONDecoder().decode(ExportStyle.self, from: data)
    }

    static func set(_ style: ExportStyle?, for id: UUID) {
        var all = (UserDefaults.standard.dictionary(forKey: key) as? [String: Data]) ?? [:]
        all[id.uuidString] = style.flatMap { try? JSONEncoder().encode($0) }
        UserDefaults.standard.set(all, forKey: key)
    }

    // What the archive shows for each capture, to know when it's behind.
    private static let shownKey = "exportLooksShown"

    static func shown(for id: UUID) -> String? {
        (UserDefaults.standard.dictionary(forKey: shownKey) as? [String: String])?[id.uuidString]
    }

    static func setShown(_ signature: String?, for id: UUID) {
        var all = (UserDefaults.standard.dictionary(forKey: shownKey) as? [String: String]) ?? [:]
        all[id.uuidString] = signature
        UserDefaults.standard.set(all, forKey: shownKey)
    }
}

extension EditLook {
    /// A short fingerprint, to compare with what the archive shows.
    var signature: String {
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        let parts = [try? encoder.encode(style), try? encoder.encode(edit)].map { $0.map { String(decoding: $0, as: UTF8.self) } ?? "" }
        return parts.joined(separator: "|") + "|\(crop.minX),\(crop.minY),\(crop.width),\(crop.height)"
    }
}

/// Makes an edit what the archive shows: the styled picture, or for a
/// recording the edited video and a still from it. Runs after the studio
/// closes; a recording takes a moment, and says when it's done.
@MainActor
enum AppliedEdits {
    static func apply(entryID: UUID, store: EntryStore, source: URL, videoSource: URL, isVideo: Bool,
                      style: ExportStyle, crop: CGRect, setup: ExportRenderer.VideoSetup, signature: String) {
        ExportLooks.setShown(signature, for: entryID)
        Task {
            if isVideo {
                note("Applying your edit…")
                let url = store.newImageURL(ext: "mp4")
                do {
                    try await ExportRenderer.exportVideo(from: videoSource, style: style, setup: setup, to: url) { _ in }
                } catch {
                    MarginLog.info("Couldn't apply the edit: \(error)")
                    try? FileManager.default.removeItem(at: url)
                    ExportLooks.setShown(nil, for: entryID)
                    note("Couldn't apply the edit")
                    return
                }
                let poster = await VideoTools.poster(for: url)
                let still = poster.flatMap(png).flatMap { store.saveFile($0, ext: "png") }
                let length = await VideoTools.duration(of: url)
                store.applyEdit(entryID, image: still, media: url.lastPathComponent, duration: length)
                note("Edit applied")
            } else {
                let data = await Task.detached(priority: .userInitiated) {
                    ExportRenderer.picture(at: source).flatMap { ExportRenderer.png(ExportRenderer.cropped($0, to: crop), style: style) }
                }.value
                guard let data, let file = store.saveFile(data, ext: "png") else {
                    ExportLooks.setShown(nil, for: entryID)
                    note("Couldn't apply the edit")
                    return
                }
                store.applyEdit(entryID, image: file, media: nil, duration: nil)
            }
        }
    }

    private static func png(_ image: CGImage) -> Data? {
        NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])
    }

    /// Said at the bottom of the archive and of the open capture.
    static let said = Notification.Name("AppliedEdits.said")

    private static func note(_ line: String) {
        NotificationCenter.default.post(name: CaptureDrag.moved, object: line)
        NotificationCenter.default.post(name: said, object: line)
    }
}
