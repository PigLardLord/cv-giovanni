protocol DistributionReading: Sendable {
    func answer() async throws -> DistributionAnswer
}

struct DiagnosticsGate {
    let distribution: any DistributionReading

    func isOpen() async -> Bool {
        let answer = try? await distribution.answer()
        return answer == .sandbox
    }
}

enum DistributionAnswer: String, Sendable, CaseIterable {
    /// TestFlight, verified.
    case sandbox
    /// The App Store, verified.
    case production
    /// Run from Xcode, verified.
    case xcode
    /// A record that did not verify.
    case unverified
    /// The record could not be read, such as on an offline first launch.
    case failed
    /// An environment this app does not know.
    case unknown

    /// Whether the trace may record: for a verified TestFlight install only. Everything else fails closed.
    var allowsTrace: Bool { self == .sandbox }
}
