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
}
