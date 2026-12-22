package ch.duartesantos.opengym.wear

import org.junit.Assert.*
import org.junit.Test
import kotlin.math.cos
import kotlin.math.PI

class MotionRepsTest {
    private fun cycles(n:Int, period:Long=1600L, start:Long=0L, axis:Int=1): List<MotionSample> =
        (0..((n*period+250)/25).toInt()).map { i ->
            val ms=i*25L
            val wave=(3.5*(1-cos(2*PI*ms.coerceAtMost(n*period)/period))/2).toFloat()
            val jitter=if(i%2==0).04f else -.04f
            when(axis) {
                0 -> MotionSample(start+ms,9.2f+wave,jitter,0f)
                2 -> MotionSample(start+ms,jitter,0f,9.2f-wave)
                else -> MotionSample(start+ms,jitter,9.2f+wave,0f)
            }
        }
    @Test fun calibrateThenCountFullExcursions() {
        for(axis in listOf(0,1,2)) {
            val cal=MotionRepCalibration.fit(cycles(3,axis=axis))
            assertNotNull(cal)
            val machine=MotionRepCounter(cal!!)
            cycles(9,axis=axis).forEach(machine::sample)
            assertEquals(9,machine.reps)
        }
    }
    @Test fun flatNoiseIncompleteAndTooFastSignalsNotCredited() {
        assertNull(MotionRepCalibration.fit((0..160).map{ MotionSample(it*25L,.01f,9.8f,0f) }))
        assertNull(MotionRepCalibration.fit(cycles(1)))
        assertNull(MotionRepCalibration.fit(cycles(5)))
        val cal=MotionRepCalibration.fit(cycles(3))!!
        val machine=MotionRepCounter(cal)
        cycles(2,period=150).forEach(machine::sample)
        assertEquals(0,machine.reps)
        val incomplete=MotionRepCounter(cal)
        cycles(1).take(35).forEach(incomplete::sample)
        assertEquals(0,incomplete.reps)
    }
    @Test fun missingSamplesResetUnfinishedExcursionAndIgnoreInvalid() {
        val cal=MotionRepCalibration.fit(cycles(3))!!
        val machine=MotionRepCounter(cal)
        cycles(1).take(35).forEach(machine::sample)
        machine.sample(MotionSample(9999L,Float.NaN,1f,1f))
        cycles(1,start=20_000L).forEach(machine::sample)
        assertEquals(1,machine.reps)
    }

    /** Diagonal wrist orientation, irregular sampling, bounded pseudo-random sensor noise.
     * This is a deterministic software trace, not a claim of anatomical or hardware accuracy. */
    private fun diagonal(periods:List<Long>, start:Long=0, seed:Int=42):List<MotionSample> {
        val random=java.util.Random(seed.toLong())
        val end=periods.sum()
        var t=0L
        val result=mutableListOf<MotionSample>()
        while(t<=end+450) {
            var local=t.coerceAtMost(end)
            var wave=0.0
            for (period in periods) {
                if(local<=period) { wave=2.0*(1-cos(2*PI*local/period))/2;break }
                local-=period
            }
            fun noise()=(random.nextDouble()-.5)*.2
            result.add(MotionSample(start+t,(5.0+wave*.58+noise()).toFloat(),(6.0-wave*.58+noise()).toFloat(),(4.0+wave*.58+noise()).toFloat()))
            t+=18+random.nextInt(18)
        }
        return result
    }
    @Test fun diagonalProjectionRetainsNoisyVariableCadenceCycles() {
        val cal=MotionRepCalibration.fit(diagonal(listOf(1800,1700,1900)))!!
        assertNotNull(cal.vector)
        val trace=MotionRepCounter(cal)
        diagonal(listOf(1100,2400,1500,3200,2000,1300),seed=99).forEach(trace::sample)
        assertEquals(6,trace.reps)
        assertEquals(6,trace.cycles.size)
    }
    @Test fun pauseKeepsCompletedRepsButRequiresFreshStart() {
        val cal=MotionRepCalibration.fit(cycles(3))!!
        val trace=MotionRepCounter(cal)
        cycles(2).forEach(trace::sample)
        assertEquals(2,trace.reps)
        cycles(1,start=4000).take(45).forEach(trace::sample)
        trace.resetMotion()
        // Resume in the middle of a high excursion; it must not become a rep.
        cycles(1,start=8000).drop(30).forEach(trace::sample)
        assertEquals(2,trace.reps)
        cycles(2,start=11_000).forEach(trace::sample)
        assertEquals(4,trace.reps)
    }
    @Test fun impulsiveSpikesAndUnrelatedAxisMotionDoNotCount() {
        val cal=MotionRepCalibration.fit(cycles(3))!!
        val trace=MotionRepCounter(cal)
        (0..800).forEach { i ->
            val spike=if(i%80==40) 8f else 0f
            trace.sample(MotionSample(i*25L,(4*cos(i/5.0)).toFloat(),9.2f+spike,0f))
        }
        assertEquals(0,trace.reps)
    }
    @Test fun irregularCalibrationAndHighEndingCalibrationRefused() {
        assertNull(MotionRepCalibration.fit(cycles(3).dropLast(35)))
        val random=java.util.Random(82)
        val noise=(0..1000).map { i -> MotionSample(i*25L,random.nextFloat()*.3f,9.8f+random.nextFloat()*.3f,random.nextFloat()*.3f) }
        assertNull(MotionRepCalibration.fit(noise))
    }

    @Test fun calibrationRejectsDiscontinuousSamplesEvenWhenThreeCyclesOtherwiseFit() {
        val captured=cycles(3)
        val gap=captured.map { if(it.ms>=1650) it.copy(ms=it.ms+700L) else it }
        assertNull(MotionRepCalibration.fit(gap))
    }

    @Test fun reuseIsExerciseAndWorkoutScopedAndExpires() {
        val cache=RepCalibrationCache(ttlMs=2000)
        val cal=MotionRepCalibration.fit(cycles(3))!!
        val owner=RepOwner("workout",0,0,"curl",SetRow(),Draft())
        cache.put(owner,cal,100)
        assertEquals(cal,cache.get(owner.copy(set=1),200))
        assertNull(cache.get(owner.copy(exerciseId="press"),300))
        assertNull(cache.get(owner,2101))
        cache.put(owner,cal,3000)
        assertNull(cache.get(owner.copy(workoutId="another"),3001))
        assertNull(cache.get(owner,3002))
        cache.put(owner,cal,4000)
        cache.discard(owner)
        assertNull(cache.get(owner,4001))
    }
}
