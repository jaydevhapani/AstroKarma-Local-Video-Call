package com.localcall.service

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.localcall.AppContainer
import com.localcall.call.Role
import com.localcall.call.Session

/**
 * Keeps the process alive while a room is open, so the host can be called and audio continues in
 * the background. It holds no logic: CallManager owns the session.
 */
class CallService : Service() {
  private val notifications by lazy { CallNotifications(this) }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val calls = AppContainer.get(this).calls
    // Android requires startForeground after every startForegroundService, even to stop again.
    render(calls.session)
    when (intent?.action) {
      ACTION_DECLINE -> calls.rejectCall()
      ACTION_END -> calls.endCall()
      ACTION_CLOSE -> closeRoom()
    }
    return START_NOT_STICKY
  }

  /** The user swiped the app away: say goodbye properly instead of timing out the other phone. */
  override fun onTaskRemoved(rootIntent: Intent?) {
    closeRoom()
    super.onTaskRemoved(rootIntent)
  }

  override fun onDestroy() {
    instance = null
    super.onDestroy()
  }

  private fun closeRoom() = AppContainer.get(this).calls.run {
    if (session.role == Role.HOST) stopHosting() else leaveRoom()
  }

  private fun render(session: Session) {
    try {
      ServiceCompat.startForeground(
        this, CallNotifications.STATUS_ID, notifications.status(session), typeFor(session))
    } catch (e: RuntimeException) {
      // E.g. microphone type refused because the app is not visible. The call itself continues.
      Log.w(TAG, "startForeground: ${e.message}")
    }
    if (session.role == Role.NONE) {
      ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
      stopSelf()
    }
  }

  private fun typeFor(session: Session): Int {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return 0
    val room = ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE
    return if (session.mediaActive) room or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE else room
  }

  companion object {
    const val ACTION_DECLINE = "com.localcall.DECLINE"
    const val ACTION_END = "com.localcall.END"
    const val ACTION_CLOSE = "com.localcall.CLOSE"
    private const val TAG = "CallService"

    /** Touched on the main thread only; cleared in onDestroy. */
    private var instance: CallService? = null

    fun sync(context: Context, session: Session) {
      val running = instance
      if (running != null) return running.render(session)
      if (session.role == Role.NONE) return
      try {
        ContextCompat.startForegroundService(context, Intent(context, CallService::class.java))
      } catch (e: IllegalStateException) {
        Log.w(TAG, "Could not start: ${e.message}") // Started from the background.
      }
    }
  }
}
