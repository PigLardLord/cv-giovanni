import StoreKit

struct DiagnosticsGate {
    func isOpen() async -> Bool {
        guard case .verified(let app)? =
            try? await AppTransaction.shared
        else { return false }
        return app.environment == .sandbox
    }
}
