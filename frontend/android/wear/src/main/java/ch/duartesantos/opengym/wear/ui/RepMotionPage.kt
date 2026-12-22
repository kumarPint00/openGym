package ch.duartesantos.opengym.wear.ui

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.SystemClock
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.Text
import ch.duartesantos.opengym.wear.*
import ch.duartesantos.opengym.wear.R

import kotlinx.coroutines.delay

private val sessionCalibrationCache=RepCalibrationCache()
private enum class Capture { IDLE, CALIBRATE, READY, COUNT, PAUSED, REVIEW }

@Composable
fun RepMotionPage(onScreen: Boolean) {
    // Collect all state that can move a set or make counting ineligible.
    val session by WearStore.state.collectAsState()
    val rest by WearStore.rest.collectAsState()
    val hold by WearStore.hold.collectAsState()
    val fixing by WearStore.fix.collectAsState()
    val draft by WearStore.draft.collectAsState()
    val holdCount by WearStore.holdCountIn.collectAsState()
    val ambient=LocalAmbient.current
    val owner=remember(session,rest,hold,fixing,draft,holdCount,ambient) { WearStore.motionRepOwner() }
    val ctx=LocalContext.current
    val manager=remember { ctx.getSystemService(Context.SENSOR_SERVICE) as SensorManager }
    val sensor=remember { manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) }
    val lifecycle=LocalLifecycleOwner.current.lifecycle
    var foreground by remember { mutableStateOf(lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) }
    var phase by remember(owner) { mutableStateOf(Capture.IDLE) }
    val samples=remember(owner) { mutableListOf<MotionSample>() }
    var calibration by remember(owner) { mutableStateOf<RepCalibration?>(null) }
    var counter by remember(owner) { mutableStateOf<MotionRepCounter?>(null) }
    var estimate by remember(owner) { mutableIntStateOf(0) }
    var review by remember(owner) { mutableIntStateOf(0) }
    var notice by remember(owner) { mutableIntStateOf(0) }
    fun cancelCapture(reason:Int=0) {
        samples.clear(); calibration=null; counter=null; estimate=0; review=0
        phase=Capture.IDLE; notice=reason
    }
    DisposableEffect(lifecycle) {
        val observer=LifecycleEventObserver { _, event ->
            if(event==Lifecycle.Event.ON_RESUME) foreground=true
            if(event==Lifecycle.Event.ON_PAUSE || event==Lifecycle.Event.ON_STOP) foreground=false
        }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer) }
    }
    val allowed=onScreen && foreground && !ambient && owner!=null && sensor!=null
    val recording=phase==Capture.CALIBRATE || phase==Capture.COUNT
    fun finishCalibration() {
        calibration=MotionRepCalibration.fit(samples); samples.clear()
        calibration?.let { cal -> owner?.let { sessionCalibrationCache.put(it,cal,SystemClock.elapsedRealtime()) } }
        phase=if(calibration!=null)Capture.READY else Capture.IDLE
        notice=if(calibration==null)R.string.motion_calibration_error else 0
    }
    fun finishCount() { counter?.resetMotion(); review=estimate.coerceIn(0,200); phase=Capture.REVIEW }
    fun pauseCount() { counter?.resetMotion(); phase=Capture.PAUSED }
    // Bound the whole capture session across pauses, not a fresh ten minutes on each resume.
    val captureStarted=phase==Capture.COUNT || phase==Capture.PAUSED
    LaunchedEffect(captureStarted,allowed,owner) {
        if(allowed && captureStarted) { delay(MotionRepCalibration.MAX_COUNT_MS); finishCount() }
    }
    // Explicit capture only, stopped with page change, background, ambient, rest, owner or timeout.
    DisposableEffect(allowed, phase, owner, sensor) {
        if(!allowed || !recording || sensor==null) {
            if(!allowed && phase!=Capture.IDLE)cancelCapture(R.string.motion_interrupted)
            onDispose {}
        } else {
            var last=Long.MIN_VALUE
            val listener=object:SensorEventListener {
                override fun onAccuracyChanged(s:Sensor?, accuracy:Int) {}
                override fun onSensorChanged(event:SensorEvent) {
                    // Limit collection to ~40 Hz; do not retain raw count samples.
                    if (WearStore.motionRepOwner()!=owner) return
                    val ms=event.timestamp/1_000_000L
                    if (last!=Long.MIN_VALUE && ms-last<24L) return
                    last=ms
                    val v=event.values
                    if(v.size<3)return
                    val sample=MotionSample(ms,v[0],v[1],v[2])
                    if(phase==Capture.CALIBRATE && samples.size<1300) samples.add(sample)
                    if(phase==Capture.COUNT) counter?.sample(sample)?.let{ if(it!=estimate)estimate=it }
                }
            }
            if(!manager.registerListener(listener,sensor,25_000)) cancelCapture(R.string.motion_no_sensor)
            onDispose { manager.unregisterListener(listener) }
        }
    }
    LaunchedEffect(phase,allowed,owner) {
        if(allowed && phase==Capture.CALIBRATE) { delay(MotionRepCalibration.MAX_CALIBRATION_MS); finishCalibration() }
    }
    val list=rememberTransformingLazyColumnState()
    OgList(state=list, modifier=Modifier.fillMaxSize(), contentPadding=PaddingValues(horizontal=12.dp,vertical=28.dp),
        horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(5.dp)) {
        item { Text(stringResource(R.string.motion_count_title),fontWeight=FontWeight.SemiBold,textAlign=TextAlign.Center,fontSize=15.sp) }
        if(sensor==null) item { Quiet(stringResource(R.string.motion_no_sensor),12.sp,lines=4) }
        else if(owner==null) item { Quiet(stringResource(R.string.motion_count_unavailable),12.sp,lines=4) }
        else {
            item { Quiet(session.workout?.entries?.getOrNull(owner.entry)?.name.orEmpty()+" · "+stringResource(R.string.sets_of,owner.set+1,session.workout?.entries?.getOrNull(owner.entry)?.sets?.size?:1),12.sp,lines=2) }
            owner.row.sideUp?.let { side -> item { Quiet(stringResource(if(side=="L")R.string.motion_left else R.string.motion_right),12.sp) } }
            if(notice!=0) item { Quiet(stringResource(notice),12.sp,lines=4) }
            when(phase) {
                Capture.IDLE -> {
                    item { Quiet(stringResource(R.string.motion_calibrate_hint),12.sp,lines=6) }
                    val cached=sessionCalibrationCache.get(owner,SystemClock.elapsedRealtime())
                    if(cached!=null) item {
                        Quiet(stringResource(R.string.motion_reuse_hint),12.sp,lines=4)
                        RowButton(stringResource(R.string.motion_reuse),Modifier.fillMaxWidth(),enabled=allowed) {
                            // Check again at the moment of use because the calibration may have expired.
                            calibration=sessionCalibrationCache.get(owner,SystemClock.elapsedRealtime())
                            if(calibration!=null) { notice=0; phase=Capture.READY }
                        }
                    }
                    item { PrimaryButton(stringResource(R.string.motion_calibrate),Modifier.fillMaxWidth(), enabled=allowed) { sessionCalibrationCache.discard(owner); samples.clear(); notice=0; phase=Capture.CALIBRATE } }
                }
                Capture.CALIBRATE -> {
                    item { Quiet(stringResource(R.string.motion_calibrating),12.sp,lines=4) }
                    item { PrimaryButton(stringResource(R.string.motion_finish_calibration),Modifier.fillMaxWidth()) { finishCalibration() } }
                }
                Capture.READY -> {
                    item { Quiet(stringResource(R.string.motion_ready_hint),12.sp,lines=4) }
                    item { PrimaryButton(stringResource(R.string.motion_start),Modifier.fillMaxWidth(),enabled=allowed) { counter=calibration?.let{ MotionRepCounter(it) };estimate=0; phase=Capture.COUNT } }
                    item { RowButton(stringResource(R.string.motion_recalibrate),Modifier.fillMaxWidth()) { sessionCalibrationCache.discard(owner); cancelCapture() } }
                }
                Capture.COUNT -> {
                    item { Quiet(stringResource(R.string.motion_counting),12.sp) }
                    item { Text(estimate.toString(),fontSize=34.sp,style=Og.Number) }
                    item { RowButton(stringResource(R.string.motion_pause),Modifier.fillMaxWidth()) { pauseCount() } }
                    item { PrimaryButton(stringResource(R.string.motion_review),Modifier.fillMaxWidth()) { finishCount() } }
                }
                Capture.PAUSED -> {
                    item { Quiet(stringResource(R.string.motion_paused_hint),12.sp,lines=4) }
                    item { Text(estimate.toString(),fontSize=34.sp,style=Og.Number) }
                    item { PrimaryButton(stringResource(R.string.motion_resume),Modifier.fillMaxWidth(),enabled=allowed) { phase=Capture.COUNT } }
                    item { RowButton(stringResource(R.string.motion_review),Modifier.fillMaxWidth()) { finishCount() } }
                }
                Capture.REVIEW -> {
                    item { Quiet(stringResource(R.string.motion_review_hint),12.sp,lines=6) }
                    val interrupted=counter?.interruptedExcursions?:0
                    if(interrupted>0) item { Quiet(stringResource(R.string.motion_discarded,interrupted),12.sp,lines=3) }
                    item {
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(4.dp),verticalAlignment=Alignment.CenterVertically) {
                            RowButton("−",Modifier.weight(1f)) { review=(review-1).coerceAtLeast(0) }
                            Text(review.toString(),fontSize=22.sp,style=Og.Number,textAlign=TextAlign.Center,modifier=Modifier.weight(1f))
                            RowButton("+",Modifier.weight(1f)) { review=(review+1).coerceAtMost(200) }
                        }
                    }
                    item { PrimaryButton(stringResource(R.string.motion_use),Modifier.fillMaxWidth(),enabled=review>0 && allowed) {
                        if(WearStore.applyMotionEstimate(owner,review)) { cancelCapture(); WearStore.page.value=Page.SET }
                        else cancelCapture(R.string.motion_changed)
                    } }
                }
            }
            if(phase!=Capture.IDLE) item { RowButton(stringResource(R.string.cancel),Modifier.fillMaxWidth()) { cancelCapture() } }
        }
        item { RowButton(stringResource(R.string.cancel),Modifier.fillMaxWidth()) { cancelCapture();WearStore.page.value=Page.SET } }
    }
}
