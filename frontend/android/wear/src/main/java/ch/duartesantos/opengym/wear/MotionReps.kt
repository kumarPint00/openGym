package ch.duartesantos.opengym.wear

import kotlin.math.max
import kotlin.math.min

/** Local wrist movement estimate. Calibration uses 3 unloaded, deliberate full motion cycles.
 * An accelerometer is not a universal rep sensor: orientation, exercise and technique matter.
 * The result is always a suggestion, never a completed set. Raw samples are RAM-only. */
data class MotionSample(val ms: Long, val x: Float, val y: Float, val z: Float) {
    fun axis(i: Int): Double = when(i) { 0 -> x.toDouble(); 1 -> y.toDouble(); else -> z.toDouble() }
    val valid get() = x.isFinite() && y.isFinite() && z.isFinite()
}
data class RepCalibration(val axis: Int, val direction: Int, val low: Double, val high: Double,
                          val minCycleMs: Long, val maxCycleMs: Long)
data class RepOwner(val workoutId: String, val entry: Int, val set: Int, val exerciseId: String, val row: SetRow, val draft: Draft)

/** Hysteretic full excursion: start in low band, cross high, return low. Require time range.
 * Smoothing and dead band reject noise; one crossing, partial motions and long gaps do not count. */
class MotionRepCounter(private val cal: RepCalibration) {
    private var smoothed: Double? = null
    private var previousMs: Long? = null
    private var started: Long? = null
    private var highAt: Long? = null
    var reps: Int = 0
        private set
    val cycles = mutableListOf<Long>()
    fun sample(s: MotionSample): Int {
        if (!s.valid) return reps
        val prev=previousMs
        if (prev!=null && s.ms<=prev) return reps
        if (prev!=null && s.ms-prev>1000L) { started=null; highAt=null; smoothed=null }
        previousMs=s.ms
        val value=s.axis(cal.axis)*cal.direction
        val v=smoothed?.let { it*.75+value*.25 } ?: value
        smoothed=v
        if (started==null) {
            if (v<=cal.low) started=s.ms
            return reps
        }
        val elapsed=s.ms-started!!
        if (v>=cal.high && highAt==null) highAt=s.ms
        if (elapsed>cal.maxCycleMs) {
            started=if(v<=cal.low)s.ms else null; highAt=null
            return reps
        }
        if (v<=cal.low) {
            val high=highAt
            if (high!=null) {
                if (elapsed>=cal.minCycleMs && high-started!!>=100 && s.ms-high>=100 && reps<200) {
                    reps++; cycles.add(elapsed)
                }
                highAt=null
            }
            // Remains armed near the starting position; long waiting does not count as motion.
            started=s.ms
        }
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
        if (samples.size<40 || samples.last().ms-samples.first().ms !in 1200L..MAX_CALIBRATION_MS) return null
        data class Candidate(val cal: RepCalibration,val score: Double)
        val candidates=mutableListOf<Candidate>()
        for (axis in 0..2) for (dir in listOf(1,-1)) {
            val values=samples.map { it.axis(axis)*dir }.sorted()
            val minimum=values[(values.size*.08).toInt()]
            val maximum=values[min(values.lastIndex,(values.size*.92).toInt())]
            val span=maximum-minimum
            if (span<0.75) continue
            val initial=RepCalibration(axis,dir,minimum+span*.28,minimum+span*.72,350,8000)
            if (samples.first().axis(axis)*dir > initial.low) continue
            val trace=MotionRepCounter(initial)
            samples.forEach(trace::sample)
            if (trace.reps!=3) continue
            val times=trace.cycles.sorted()
            val median=times[1]
            if (median<400 || times.last()>times.first()*2.0) continue
            val cal=initial.copy(minCycleMs=max(350L,(median*.48).toLong()),maxCycleMs=min(8000L,(median*2.2).toLong()))
            candidates.add(Candidate(cal,span/(1+(times.last()-times.first()).toDouble()/median)))
        }
        return candidates.maxByOrNull { it.score }?.cal
    }
}
