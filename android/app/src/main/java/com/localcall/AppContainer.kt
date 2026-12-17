package com.localcall

import android.Manifest
import android.app.Activity
import android.app.Application
import android.content.Context
import android.content.pm.PackageManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import com.localcall.call.CallManager
import com.localcall.call.Cancelable
import com.localcall.call.Platform
import com.localcall.call.Scheduler
import com.localcall.discovery.RoomDiscovery
import com.localcall.network.LocalNetwork
import com.localcall.service.CallEffects
import com.localcall.signaling.SignalingClient
import com.localcall.signaling.SignalingServer
import com.localcall.webrtc.WebRtcEngine
import java.util.UUID

/** Builds the object graph. It belongs to the process, not to React, so calls survive reloads. */
class AppContainer private constructor(private val app: Application) {
  val scheduler: Scheduler = MainScheduler()
  val network = LocalNetwork(app)
  val discovery = RoomDiscovery(app, scheduler)

  val calls = CallManager(
    scheduler = scheduler,
    hostSignaling = SignalingServer(scheduler),
    clientSignaling = SignalingClient(scheduler, socketFactory = network::wifiSocketFactory),
    media = WebRtcEngine(app, hotspotAddresses = network::hotspotAddresses),
    platform = AndroidPlatform(),
    clientId = installId(),
  )

  private fun start() {
    val effects = CallEffects(app, calls)
    calls.addObserver(effects)
    network.addListener { scheduler.post(calls::onNetworkChanged) }
    network.start()
    app.registerActivityLifecycleCallbacks(VisibilityTracker(effects::onAppVisible))
  }

  private fun installId(): String {
    val prefs = app.getSharedPreferences("localcall", Context.MODE_PRIVATE)
    return prefs.getString("install_id", null)
      ?: UUID.randomUUID().toString().also { prefs.edit().putString("install_id", it).apply() }
  }

  private inner class AndroidPlatform : Platform {
    override fun hasCallPermissions() =
      listOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO).all {
        ContextCompat.checkSelfPermission(app, it) == PackageManager.PERMISSION_GRANTED
      }

    override fun localAddress() = network.address()

    override fun advertise(hostName: String, roomId: String, port: Int) =
      discovery.advertise(hostName, roomId, port)

    override fun stopAdvertising() = discovery.stopAdvertising()

    override fun locateRoom(roomId: String, onFound: (String, Int) -> Unit): Cancelable =
      discovery.browse { rooms -> rooms.find { it.roomId == roomId }?.let { onFound(it.host, it.port) } }
  }

  companion object {
    private lateinit var instance: AppContainer

    fun init(app: Application) {
      instance = AppContainer(app)
      instance.start()
    }

    fun get(@Suppress("UNUSED_PARAMETER") context: Context): AppContainer = instance
  }
}

private class MainScheduler : Scheduler {
  private val handler = Handler(Looper.getMainLooper())

  override fun post(block: () -> Unit) {
    handler.post(block)
  }

  override fun postDelayed(delayMs: Long, block: () -> Unit): Cancelable {
    val task = Runnable(block)
    handler.postDelayed(task, delayMs)
    return Cancelable { handler.removeCallbacks(task) }
  }

  override fun now() = System.currentTimeMillis()
}

/** Started/stopped, not resumed/paused: a permission dialog on top is not "in the background". */
private class VisibilityTracker(private val onChange: (Boolean) -> Unit) :
  Application.ActivityLifecycleCallbacks {
  private var started = 0

  override fun onActivityStarted(activity: Activity) {
    if (++started == 1) onChange(true)
  }

  override fun onActivityStopped(activity: Activity) {
    // A rotation stops and restarts the activity; that is not leaving the app.
    if (--started == 0 && !activity.isChangingConfigurations) onChange(false)
  }

  override fun onActivityCreated(activity: Activity, state: Bundle?) = Unit
  override fun onActivityResumed(activity: Activity) = Unit
  override fun onActivityPaused(activity: Activity) = Unit
  override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) = Unit
  override fun onActivityDestroyed(activity: Activity) = Unit
}
