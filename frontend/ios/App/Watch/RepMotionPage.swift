import SwiftUI
import CoreMotion

/// The user starts motion capture only in this sheet; samples are never written to disk or sent
/// to the phone. The regular set Done action remains the only action that logs the set.
final class AppleMotionRecorder: ObservableObject {
    enum Stage: Equatable { case idle, calibrating, ready, counting, paused, review, failed }
    @Published private(set) var stage: Stage = .idle
    @Published private(set) var estimated = 0
    @Published private(set) var message: String?
    private let manager = CMMotionManager()
    private var samples=[WristSample]()
    private var calibration: WristCalibration?
    private var counter: WristRepCounter?
    private var timeout: DispatchWorkItem?
    private var generation=0
    private var countStart: TimeInterval?
    private var now: TimeInterval { ProcessInfo.processInfo.systemUptime }

    func calibrate() {
        stop()
        samples=[]; calibration=nil; counter=nil; countStart=nil; estimated=0; message=nil
        guard manager.isAccelerometerAvailable else { fail("Accelerometer unavailable. Enter reps manually."); return }
        stage = .calibrating
        collect(limit:WristRepFit.calibrationLimit) { [weak self] s in
            guard let self, self.stage == .calibrating else { return }
            if self.samples.count>=1250 { self.finishCalibration(); return }
            self.samples.append(s)
        } expired: { [weak self] in self?.finishCalibration() }
    }

    func finishCalibration() {
        guard stage == .calibrating else { return }
        stop()
        let fitted=WristRepFit.fit(samples)
        samples=[]
        guard let fitted else { fail("Could not calibrate three consistent cycles. Try again or log manually.");return }
        calibration=fitted; stage = .ready
    }

    func beginCount() {
        guard stage == .ready, let calibration else { return }
        countStart=now; counter=WristRepCounter(calibration); estimated=0
        captureCount()
    }

    private func captureCount() {
        guard let start=countStart else { return }
        let remaining=WristRepFit.countLimit-(now-start)
        guard remaining>0 else { finishCount();return }
        stage = .counting
        collect(limit:remaining) { [weak self] s in
            guard let self, self.stage == .counting else { return }
            self.counter?.sample(s)
            let count=self.counter?.count ?? 0
            if self.estimated != count { self.estimated=count }
            if count>=200 { self.finishCount() }
        } expired: { [weak self] in self?.finishCount() }
    }

    func pause() {
        guard stage == .counting else { return }
        stop();counter?.resetMotion();stage = .paused
        let remaining=WristRepFit.countLimit-(now-(countStart ?? now))
        schedule(limit:max(0,remaining)) { [weak self] in self?.finishCount() }
    }
    func resume() {
        guard stage == .paused else { return }
        stop();captureCount()
    }
    func finishCount() {
        guard stage == .counting || stage == .paused else { return }
        stop();calibration=nil;counter=nil;samples=[];countStart=nil
        if estimated>0 { stage = .review }
        else { fail("No full repetitions detected. Enter reps manually.") }
    }
    func fail(_ text: String) {
        stop();samples=[];calibration=nil;counter=nil;countStart=nil;estimated=0
        stage = .failed;message=text
    }
    func clear() {
        stop();samples=[];calibration=nil;counter=nil;countStart=nil;estimated=0
        stage = .idle;message=nil
    }

    private func collect(limit:TimeInterval, receive:@escaping(WristSample)->Void, expired:@escaping()->Void) {
        stop()
        let token=generation
        manager.accelerometerUpdateInterval=0.025
        manager.startAccelerometerUpdates(to:.main) { [weak self] data,error in
            guard let self, self.generation==token else { return }
            guard limit>0,error==nil,let data else { self.fail("Motion capture stopped. Enter reps manually.");return }
            let a=data.acceleration
            let tick=data.timestamp*1000
            guard tick.isFinite,tick>=0,tick<Double(Int64.max) else { self.fail("Motion capture stopped. Enter reps manually.");return }
            receive(WristSample(ms:Int64(tick),x:a.x*9.80665,y:a.y*9.80665,z:a.z*9.80665))
        }
        schedule(limit:limit,action:expired)
    }

    private func schedule(limit: TimeInterval, action:@escaping()->Void) {
        timeout?.cancel()
        let token=generation
        let work=DispatchWorkItem { [weak self] in
            guard self?.generation==token else { return }
            action()
        }
        timeout=work
        DispatchQueue.main.asyncAfter(deadline:.now()+limit,execute:work)
    }
    private func stop() { generation += 1;timeout?.cancel();timeout=nil;manager.stopAccelerometerUpdates() }
    deinit { timeout?.cancel();manager.stopAccelerometerUpdates() }
}

extension SessionStore {
    var motionRepOwner: AppleRepOwner? {
        AppleRepOwner.capture(workout,ref:shownRef,weight:weight,reps:reps,
                              blocked:viewing != nil || holdCountFrom != nil || holdEndsAt != nil || restPanel || workoutPausedAt != nil)
    }
    func useMotionReps(_ count:Int,owner:AppleRepOwner) -> Bool {
        guard let draft=owner.reviewedCount(count,current:motionRepOwner) else { return false }
        // A draft change only. Don't call done() or emit a phone event.
        reps=draft
        tab = .set
        return true
    }
}

struct AppleRepMotionPage: View {
    @EnvironmentObject private var store: SessionStore
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scene
    @StateObject private var motion=AppleMotionRecorder()
    @State private var reviewed=0
    @State private var stale=false
    let owner:AppleRepOwner

    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:8) {
                Text("Motion rep count").font(.headline)
                Text(verbatim:owner.name).font(.footnote)
                Text("Set \(Int64(owner.ref.set+1))").font(.caption2)
                if stale {
                    Text("Workout or set changed. Nothing was filled.").font(.caption2)
                } else {
                    switch motion.stage {
                    case .idle,.failed:
                        Text("Wrist-motion estimate only. Move without load for calibration. Nothing is logged until Done.").font(.caption2)
                        if let text=motion.message { Text(LocalizedStringKey(text)).font(.caption2) }
                        Button("Calibrate three reps") { motion.calibrate() }
                    case .calibrating:
                        Text("Perform exactly three unloaded cycles, finishing at the starting wrist position.").font(.caption2)
                        Button("Finish calibration") { motion.finishCalibration() }
                    case .ready:
                        Text("Return to the same position and wrist orientation.").font(.caption2)
                        Button("Start counting") { motion.beginCount() }
                    case .counting,.paused:
                        Text(verbatim:String(motion.estimated)).font(.system(size:40,weight:.bold,design:.rounded)).monospacedDigit()
                            .accessibilityLabel(Text("Estimated repetitions"))
                        if motion.stage == .counting { Button("Pause") { motion.pause() } }
                        else { Button("Resume") { motion.resume() }.disabled(scene != .active) }
                        Button("Review estimate") { motion.finishCount() }
                    case .review:
                        Text("Review the estimate. Change it if needed; then log the set normally.").font(.caption2)
                        Stepper(value:$reviewed,in:1...200) {
                            Text(verbatim:String(reviewed)).font(.title3.monospacedDigit())
                        }
                        Button("Use reviewed reps") {
                            if store.useMotionReps(reviewed,owner:owner) {
                                motion.clear();dismiss()
                            } else { invalidate() }
                        }
                    }
                }
                Button("Cancel",role:.cancel) { motion.clear();dismiss() }
            }
        }
        .onAppear { if store.motionRepOwner != owner { invalidate() } }
        .onChange(of:store.motionRepOwner) { if $0 != owner { invalidate() } }
        .onChange(of:motion.stage) { if $0 == .review { reviewed=max(1,motion.estimated) } }
        // Hardware/OS may pause an inactive scene. Never pretend unseen samples are reps.
        .onChange(of:scene) { if $0 != .active { if motion.stage == .counting { motion.pause() } else if motion.stage == .calibrating { motion.clear() } } }
        .onDisappear { motion.clear() }
    }
    private func invalidate() { stale=true;motion.clear() }
}
