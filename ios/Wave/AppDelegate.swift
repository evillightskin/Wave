// Wave for iPhone and iPad — a real app around Wave's own page.
// The page is Wave's website; inside this app it is allowed to keep an offline copy and its storage (see WKAppBoundDomains in project.yml),
// to start music without a tap, and to keep playing with the screen off.
import UIKit
import AVFoundation

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        Sound.shared.start()
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.backgroundColor = .black
        w.rootViewController = WaveViewController()
        w.makeKeyAndVisible()
        window = w
        return true
    }
}

/// Tells the phone that Wave plays music: it carries on with the screen off and with the silent switch on.
final class Sound: NSObject {
    static let shared = Sound()

    func start() {
        let s = AVAudioSession.sharedInstance()
        try? s.setCategory(.playback, mode: .default, options: [])
        NotificationCenter.default.addObserver(self, selector: #selector(interrupted(_:)), name: AVAudioSession.interruptionNotification, object: s)
    }

    // A call or another app's sound is over: the sound is Wave's again (the page decides whether the music carries on).
    @objc private func interrupted(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              let kind = AVAudioSession.InterruptionType(rawValue: raw), kind == .ended else { return }
        try? AVAudioSession.sharedInstance().setActive(true)
    }
}
