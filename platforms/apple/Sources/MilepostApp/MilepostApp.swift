// Milepost Universal Apple Entrypoint (iOS / iPadOS / macOS / visionOS)
// Powered by Chee Loong App Studios · Aegis Command (CLCyberShield)

import SwiftUI

@main
struct MilepostAppleApp: App {
    @StateObject private var controller = MilepostWebController()
    @StateObject private var biometricGate = MilepostBiometricGate()

    init() {
        CLCyberShield.shared.configure(
            appKey: "milepost",
            ingestKey: "mrd_0PsqCbhPPT_jXMasSXmFrWSG",
            appVersion: "2.0.0"
        )
    }

    var body: some Scene {
        WindowGroup("Milepost") {
            MilepostNativeShellView(controller: controller, biometricGate: biometricGate)
                #if os(macOS)
                .frame(minWidth: 400, minHeight: 620)
                #endif
        }
        #if os(macOS)
        .defaultSize(width: 440, height: 820)
        #endif
    }
}
