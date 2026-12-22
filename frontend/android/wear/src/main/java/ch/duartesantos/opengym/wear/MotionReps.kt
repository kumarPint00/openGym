package ch.duartesantos.opengym.wear

import kotlin.math.max
import kotlin.math.min
import kotlin.math.exp
import kotlin.math.sqrt
import kotlin.math.abs

/** Local wrist movement estimate. Calibration uses 3 unloaded, deliberate full motion cycles.
 * An accelerometer is not a universal rep sensor: orientation, exercise and technique matter.
 * The result is always a suggestion, never a completed set. Raw samples are RAM-only. */
data class MotionSample(val ms: Long, val x: Float, val y: Float, val z: Float) {
    fun axis(i: Int): Double = when(i) { 0 -> x.toDouble(); 1 -> y.toDouble(); else -> z.toDouble() }
    val valid get() = x.isFinite() && y.isFinite() && z.isFinite()
}
data class RepCalibration(val axis: Int, val direction: Int, val low: Double, val high: Double,
                          val minCycleMs: Long, val maxCycleMs: Long,
                          val vector: List<Double>? = null) {
    fun project(sample: MotionSample): Double =
        vector?.let { it.indices.sumOf { i -> it[i]*sample.axis(i) } } ?: sample.axis(axis)*direction
}
data class RepOwner(val workoutId: String, val entry: Int, val set: Int, val exerciseId: String, val row: SetRow, val draft: Draft)

/** RAM-only cache, scoped to one workout, exercise and side. Never auto-reuses a calibration.
 * A deliberate reuse is offered to let repeated sets avoid unnecessary unloaded cycles. */
class RepCalibrationCache(private val ttlMs: Long=20*60_000L) {
    private data class Key(val workout:String,val exercise:String,val side:String?)
    private data class Saved(val calibration:RepCalibration,val at:Long)
    private var workout:String?=null
    private val entries=linkedMapOf<Key,Saved>()
    private fun key(owner:RepOwner)=Key(owner.workoutId,owner.exerciseId,owner.row.sideUp)
    fun get(owner:RepOwner, now:Long):RepCalibration? {
        if (workout!=owner.workoutId) { entries.clear(); workout=owner.workoutId }
        val entry=entries[key(owner)]?:return null
        if (now-entry.at !in 0..ttlMs) { entries.remove(key(owner)); return null }
        return entry.calibration
    }
    fun put(owner:RepOwner,calibration:RepCalibration,now:Long) {
        if (workout!=owner.workoutId) { entries.clear(); workout=owner.workoutId }
        entries[key(owner)]=Saved(calibration,now)
        while(entries.size>32) entries.remove(entries.keys.first())
    }
    fun discard(owner:RepOwner) { entries.remove(key(owner)) }
}

/** Hysteretic full excursion: start in low band, cross high, return low. Require time range.
 * Smoothing and dead band reject noise; one crossing, partial motions and long gaps do not count. */
class MotionRepCounter(private val cal: RepCalibration) {
    private var smoothed: Double? = null
    private var previousMs: Long? = null
    private var lowSince: Long? = null
    private var started: Long? = null
    private var highSince: Long? = null
    private var highAt: Long? = null
    var reps: Int = 0
        private set
    private val _cycles = mutableListOf<Long>()
    val cycles: List<Long> get() = _cycles.toList()
    var interruptedExcursions: Int = 0
        private set

    /** Drop any unfinished excursion when paused, a sensor gap occurs, or rearming is needed.
     * Completed reps survive a deliberate pause. No motion during that pause is sampled. */
    fun resetMotion() {
        if (started!=null && lowSince==null && highAt!=null) interruptedExcursions++
        smoothed=null; previousMs=null; lowSince=null; started=null; highSince=null; highAt=null
    }

    fun sample(s: MotionSample): Int {
        if (!s.valid || s.ms<0) return reps
        val prev=previousMs
        if (prev!=null && s.ms<=prev) return reps
        if (prev!=null && s.ms-prev>500L) resetMotion()
        val dt=previousMs?.let { s.ms-it } ?: 25L
        previousMs=s.ms
        val value=cal.project(s)
        // Timestamp-based low pass: behaves consistently with jittered sample arrivals.
        val alpha=1.0-exp(-dt/70.0)
        val v=smoothed?.let { it+(value-it)*alpha } ?: value
        smoothed=v
        // A single spike cannot qualify a transition. Low and high dwell independently.
        if (v<=cal.low) {
            if (lowSince==null) lowSince=s.ms
            highSince=null
            if (s.ms-lowSince!!>=50) {
                val start=started
                val high=highAt
                if (start!=null && high!=null) {
                    val elapsed=s.ms-start
                    if (elapsed in cal.minCycleMs..cal.maxCycleMs &&
                        high-start>=100 && s.ms-high>=100 && reps<200) {
                        reps++; _cycles.add(elapsed)
                    } else interruptedExcursions++
                }
                highAt=null
                // Waiting in the starting pose never lengthens the next rep.
                started=s.ms
            }
            return reps
        }
        lowSince=null
        val start=started ?: return reps
        if (s.ms-start>cal.maxCycleMs) {
            if (highAt!=null) interruptedExcursions++
            started=null; highAt=null; highSince=null
            return reps
        }
        if (v>=cal.high) {
            if (highSince==null) highSince=s.ms
            if (s.ms-highSince!!>=50 && highAt==null) highAt=highSince
        } else highSince=null
        return reps
    }
}
object MotionRepCalibration {
    const val MAX_CALIBRATION_MS=30_000L
    const val MAX_COUNT_MS=10*60_000L
    /** Find a wrist axis with repeated high-low bands and precisely three complete cycles.
     * Reject weak/noisy or excessively variable motion rather than invent calibration. */
    fun fit(input: List<MotionSample>): RepCalibration? {
        val samples=input.filter { it.valid }.distinctBy { it.ms }.sortedBy { it.ms }
        if (samples.size<40 || samples.last().ms-samples.first().ms !in 1200L..MAX_CALIBRATION_MS ||
            samples.zipWithNext().any { (a,b) -> b.ms-a.ms>500L }) return null
        data class Candidate(val cal: RepCalibration,val score: Double)
        val candidates=mutableListOf<Candidate>()
        // Include axis candidates and a learned projection across all axes. This is useful
        // when a wrist strap is rotated diagonally and no individual axis spans the cycle.
        val projections=mutableListOf<List<Double>>()
        for (axis in 0..2) for (dir in listOf(1,-1)) {
            projections.add(List(3) { if (it==axis) dir.toDouble() else 0.0 })
            val ordered=samples.sortedBy { it.axis(axis)*dir }
            val n=max(3,ordered.size/8)
            val vector=(0..2).map { i ->
                ordered.takeLast(n).map { it.axis(i) }.average()-ordered.take(n).map { it.axis(i) }.average()
            }
            val norm=sqrt(vector.sumOf { it*it })
            if (norm>=.75) projections.add(vector.map { it/norm })
        }
        for (vector in projections) {
            fun project(sample:MotionSample)=vector.indices.sumOf { vector[it]*sample.axis(it) }
            val values=samples.map(::project).sorted()
            val minimum=values[(values.size*.08).toInt()]
            val maximum=values[min(values.lastIndex,(values.size*.92).toInt())]
            val span=maximum-minimum
            if (span<0.75) continue
            val axis=vector.indices.maxBy { abs(vector[it]) }
            val initial=RepCalibration(axis,if(vector[axis]>=0)1 else -1,minimum+span*.28,minimum+span*.72,350,8000,vector)
            if (project(samples.first()) > initial.low || project(samples.last())>initial.low) continue
            val trace=MotionRepCounter(initial)
            samples.forEach(trace::sample)
            if (trace.reps!=3 || trace.interruptedExcursions!=0) continue
            val times=trace.cycles.sorted()
            val median=times[1]
            if (median<400 || times.last()>times.first()*2.0) continue
            // Permit substantially faster/slower working sets than unloaded calibration.
            val cal=initial.copy(minCycleMs=max(350L,(median*.38).toLong()),maxCycleMs=min(8000L,(median*3.0).toLong()))
            candidates.add(Candidate(cal,span/(1+(times.last()-times.first()).toDouble()/median)))
        }
        return candidates.maxByOrNull { it.score }?.cal
    }
}
