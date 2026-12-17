package com.localcall

import android.Manifest
import android.hardware.camera2.CameraManager
import android.os.Handler
import android.os.HandlerThread
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.rule.GrantPermissionRule
import com.localcall.call.IceState
import com.localcall.call.MediaListener
import com.localcall.webrtc.WebRtcEngine
import java.util.Collections
import java.util.concurrent.atomic.AtomicInteger
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.webrtc.VideoSink

/** Two real WebRTC engines in one process, with the real camera, codecs and ICE. */
@RunWith(AndroidJUnit4::class)
class WebRtcEngineTest {
  @get:Rule val permissions: GrantPermissionRule =
    GrantPermissionRule.grant(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO)

  private val context = InstrumentationRegistry.getInstrumentation().targetContext

  private class Side(context: android.content.Context) : MediaListener {
    lateinit var other: Side
    val framesReceived = AtomicInteger()
    val candidates = Collections.synchronizedList(mutableListOf<String>())
    val states = Collections.synchronizedList(mutableListOf<IceState>())
    val engine = WebRtcEngine(
      context, remoteOutput = { framesReceived.incrementAndGet() }, localOutput = VideoSink {})

    override fun onLocalDescription(isOffer: Boolean, sdp: String) =
      other.engine.applyRemoteDescription(isOffer, sdp)

    override fun onIceCandidate(mid: String, index: Int, candidate: String) {
      candidates.add(candidate)
      other.engine.addIceCandidate(mid, index, candidate)
    }

    override fun onIceState(state: IceState) { states.add(state) }
    override fun onCameraUnavailable() = Unit // One process cannot open the same camera twice.
    override fun onCameraSwitched(front: Boolean) = Unit
    override fun onNetworkQuality(weak: Boolean) = Unit
  }

  private val a = Side(context)
  private val b = Side(context).also { it.other = a; a.other = it }

  @After fun tearDown() {
    a.engine.stop()
    b.engine.stop()
  }

  private fun await(what: String, timeoutMs: Long = 20_000, condition: () -> Boolean) {
    val end = System.currentTimeMillis() + timeoutMs
    while (!condition()) {
      assertTrue("Timed out: $what", System.currentTimeMillis() < end)
      Thread.sleep(50)
    }
  }

  private fun connect() {
    // One camera, two engines: let B give it up before A asks, or Android evicts A.
    b.engine.start(b)
    b.engine.setCameraEnabled(false)
    Thread.sleep(1_000)
    a.engine.start(a)
    a.engine.openPeerConnection()
    b.engine.openPeerConnection()
    a.engine.createOffer(iceRestart = false)
    await("both connected") { IceState.CONNECTED in a.states && IceState.CONNECTED in b.states }
  }

  @Test fun videoArrivesUsingHostCandidatesOnly() {
    connect()
    await("video frames") { b.framesReceived.get() > 30 }
    val all = a.candidates + b.candidates
    assertTrue(all.isNotEmpty())
    assertTrue("only local candidates: $all", all.all { "typ host" in it })
  }

  @Test fun iceRestartKeepsVideoFlowing() {
    connect()
    await("video frames") { b.framesReceived.get() > 10 }
    a.engine.createOffer(iceRestart = true)
    Thread.sleep(2_000)
    val before = b.framesReceived.get()
    await("frames after restart") { b.framesReceived.get() > before + 30 }
  }

  @Test fun cameraToggleStopsAndResumesVideo() {
    connect()
    await("video frames") { b.framesReceived.get() > 10 }
    a.engine.setCameraEnabled(false)
    Thread.sleep(1_500)
    val stopped = b.framesReceived.get()
    Thread.sleep(1_500)
    assertEquals(stopped, b.framesReceived.get())
    a.engine.setCameraEnabled(true)
    await("video again") { b.framesReceived.get() > stopped + 10 }
  }

  @Test fun repeatedCallsReleaseTheCamera() {
    val manager = context.getSystemService(CameraManager::class.java)
    val inUse = Collections.synchronizedSet(mutableSetOf<String>())
    val handler = Handler(HandlerThread("camera-watch").apply { start() }.looper)
    manager.registerAvailabilityCallback(object : CameraManager.AvailabilityCallback() {
      override fun onCameraAvailable(id: String) { inUse.remove(id) }
      override fun onCameraUnavailable(id: String) { inUse.add(id) }
    }, handler)

    repeat(5) {
      a.states.clear()
      b.states.clear()
      val before = b.framesReceived.get()
      connect()
      await("camera opened, call $it") { inUse.isNotEmpty() }
      await("frames, call $it") { b.framesReceived.get() > before + 5 }
      a.engine.stop()
      b.engine.stop()
      await("camera released, call $it") { inUse.isEmpty() }
    }
  }
}
