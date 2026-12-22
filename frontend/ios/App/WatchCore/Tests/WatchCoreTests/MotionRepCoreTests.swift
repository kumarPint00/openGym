import XCTest
@testable import WatchCore

final class MotionRepCoreTests: XCTestCase {
    private func trace(_ periods:[Int64], axis:Int=1, start:Int64=0, diagonal:Bool=false, jitter:Bool=false) -> [WristSample] {
        let total=periods.reduce(0,+)
        var t:Int64=0
        var out=[WristSample]()
        while t<=total+450 {
            var local=min(total,t),wave=0.0
            for p in periods {
                if local<=p { wave=3.5*(1-cos(2*Double.pi*Double(local)/Double(p)))/2; break }
                local -= p
            }
            let noise=sin(Double(t)*0.077)*0.06
            var v=[0.0,0.0,0.0]
            v[axis]=9.2+wave*(axis==2 ? -1:1)
            v[(axis+1)%3]=noise
            if diagonal { v=[5+wave*0.58+noise,6-wave*0.58-noise,4+wave*0.58+noise] }
            out.append(WristSample(ms:start+t,x:v[0],y:v[1],z:v[2]))
            t += jitter ? 18+(t%17):25
        }
        return out
    }
    func testAllAxesAndDirectionalCalibration() throws {
        for axis in 0...2 {
            let cal=try XCTUnwrap(WristRepFit.fit(trace([1600,1600,1600],axis:axis)))
            var machine=WristRepCounter(cal)
            trace(Array(repeating:1600,count:9),axis:axis).forEach { machine.sample($0) }
            XCTAssertEqual(machine.count,9)
        }
    }
    func testRotatedWristAndIrregularSamples() throws {
        let cal=try XCTUnwrap(WristRepFit.fit(trace([1800,1700,1900],diagonal:true,jitter:true)))
        var m=WristRepCounter(cal)
        trace([1100,2400,1500,3200,2000,1300],diagonal:true,jitter:true).forEach { m.sample($0) }
        XCTAssertEqual(m.count,6)
    }
    func testNoMeaningfulCalibrationsOrPartialSet() throws {
        XCTAssertNil(WristRepFit.fit(trace([1200])))
        XCTAssertNil(WristRepFit.fit(trace([1200,1200,1200,1200,1200])))
        XCTAssertNil(WristRepFit.fit((0...200).map { WristSample(ms:Int64($0)*25,x:0,y:9.8,z:0) }))
        let calibration=trace([1600,1600,1600])
        XCTAssertNil(WristRepFit.fit(Array(calibration.dropLast(40))))
        XCTAssertNil(WristRepFit.fit(calibration.filter { $0.ms<1200 || $0.ms>2000 }))
        let cal=try XCTUnwrap(WristRepFit.fit(calibration))
        var m=WristRepCounter(cal)
        trace([1600]).prefix(35).forEach { m.sample($0) }
        XCTAssertEqual(m.count,0)
        m.resetMotion()
        trace([150,150],start:4000).forEach { m.sample($0) }
        XCTAssertEqual(m.count,0)
    }
    func testPauseAndMissingDataDiscardOnlyPartialExcursions() throws {
        let cal=try XCTUnwrap(WristRepFit.fit(trace([1600,1600,1600])))
        var m=WristRepCounter(cal)
        trace([1600,1600]).forEach { m.sample($0) }
        XCTAssertEqual(m.count,2)
        trace([1600],start:4000).prefix(45).forEach { m.sample($0) }
        m.resetMotion()
        m.sample(WristSample(ms:9999,x:.nan,y:0,z:0))
        trace([1600],start:8000).dropFirst(30).forEach { m.sample($0) }
        XCTAssertEqual(m.count,2)
        trace([1600,1600],start:11000).forEach { m.sample($0) }
        XCTAssertEqual(m.count,4)
    }
    func testReviewBoundToOpenOrdinarySet() throws {
        var row=SetRow(w:60,r:8,sec:nil,done:false,warmup:false)
        row.sid="unique"
        var entry=Entry(id:"bench",name:"Bench",mode:"reps",restSec:nil,last:nil,sets:[row,row])
        var workout=ActiveWorkout(id:"session",name:"Session",unit:"kg",cur:0,restSec:90,rest:nil,entries:[entry])
        let ref=SetRef(entry:0,set:0)
        func get(_ blocked:Bool=false, reps:Double=8)->AppleRepOwner? {
            AppleRepOwner.capture(workout,ref:ref,weight:60,reps:reps,blocked:blocked)
        }
        let owner=try XCTUnwrap(get())
        XCTAssertEqual(owner.reviewedCount(5,current:get()),5)
        XCTAssertNil(owner.reviewedCount(201,current:get()))
        XCTAssertNil(owner.reviewedCount(5,current:get(true)))
        XCTAssertNil(owner.reviewedCount(5,current:get(reps:7)))
        workout.entries[0].sets[0].done=true
        XCTAssertNil(get())
        workout.entries[0].sets[0]=row
        workout.entries[0].sets[0].sid="replacement"
        XCTAssertNil(owner.reviewedCount(5,current:get()))
        entry.perSide=true; workout.entries=[entry]
        XCTAssertNil(get())
        entry.perSide=false; entry.group="circuit";workout.entries=[entry]
        XCTAssertNil(get())
        entry.group=nil;entry.mode="time";workout.entries=[entry]
        XCTAssertNil(get())
    }
}
