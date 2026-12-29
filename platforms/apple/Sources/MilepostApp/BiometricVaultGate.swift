// Milepost Native Apple App — Biometric Vault Lock & Keychain Helper (Face ID / Touch ID / Optic ID)
import Foundation
import LocalAuthentication

@MainActor
public final class MilepostBiometricGate: ObservableObject {
    @Published public var isLocked: Bool = false
    @Published public var biometricEnabled: Bool {
        didSet {
            UserDefaults.standard.set(biometricEnabled, forKey: "mp_native_biometric_lock")
        }
    }
    @Published public var statusNote: String = ""

    public init() {
        let saved = UserDefaults.standard.bool(forKey: "mp_native_biometric_lock")
        self.biometricEnabled = saved
        self.isLocked = saved
    }

    public func authenticate() {
        let ctx = LAContext()
        var err: NSError?
        guard ctx.canEvaluatePolicy(.deviceOwnerAuthentication, error: &err) else {
            isLocked = false
            statusNote = "Device biometrics unavailable — unlocked safely."
            return
        }
        ctx.evaluatePolicy(
            .deviceOwnerAuthentication,
            localizedReason: "Unlock your encrypted Milepost rewards vault"
        ) { [weak self] success, evalErr in
            Task { @MainActor in
                if success {
                    self?.isLocked = false
                    self?.statusNote = ""
                } else {
                    self?.statusNote = evalErr?.localizedDescription ?? "Authentication cancelled."
                }
            }
        }
    }
}
