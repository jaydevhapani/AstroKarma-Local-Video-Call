package com.localcall.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import com.localcall.MainActivity
import com.localcall.R
import com.localcall.call.Phase
import com.localcall.call.Role
import com.localcall.call.Session

class CallNotifications(private val context: Context) {
  private val manager = context.getSystemService(NotificationManager::class.java)

  init {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(STATUS_CHANNEL, context.getString(R.string.channel_status), NotificationManager.IMPORTANCE_LOW)
      )
      manager.createNotificationChannel(
        NotificationChannel(CALL_CHANNEL, context.getString(R.string.channel_incoming), NotificationManager.IMPORTANCE_HIGH)
          .apply { setSound(null, null) } // AudioController plays the ringtone.
      )
    }
  }

  /** The ongoing notification behind the foreground service. */
  fun status(session: Session): Notification {
    val inCall = session.mediaActive
    val title = when {
      inCall -> context.getString(R.string.notif_in_call, session.peerName)
      session.role == Role.HOST -> context.getString(R.string.notif_hosting)
      else -> context.getString(R.string.notif_in_room, session.peerName)
    }
    val text = when {
      session.phase == Phase.RECONNECTING -> context.getString(R.string.notif_reconnecting)
      inCall -> context.getString(R.string.notif_return)
      session.phase == Phase.HOST_WAITING -> context.getString(R.string.notif_waiting)
      else -> context.getString(R.string.notif_ready)
    }
    val (label, action) = when {
      inCall -> R.string.action_end_call to CallService.ACTION_END
      session.role == Role.HOST -> R.string.action_stop_hosting to CallService.ACTION_CLOSE
      else -> R.string.action_leave to CallService.ACTION_CLOSE
    }
    return NotificationCompat.Builder(context, STATUS_CHANNEL)
      .setSmallIcon(R.drawable.ic_notification)
      .setColor(ACCENT)
      .setContentTitle(title)
      .setContentText(text)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(if (inCall) NotificationCompat.CATEGORY_CALL else NotificationCompat.CATEGORY_SERVICE)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .setContentIntent(openApp(answer = false))
      .addAction(0, context.getString(label), serviceAction(action))
      .build()
  }

  fun showIncoming(callerName: String) {
    val caller = Person.Builder().setName(callerName).setImportant(true).build()
    val notification = NotificationCompat.Builder(context, CALL_CHANNEL)
      .setSmallIcon(R.drawable.ic_notification)
      .setColor(ACCENT)
      .setContentText(context.getString(R.string.notif_incoming))
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setOngoing(true)
      .setFullScreenIntent(openApp(answer = false), true)
      .setStyle(
        NotificationCompat.CallStyle.forIncomingCall(
          caller, serviceAction(CallService.ACTION_DECLINE), openApp(answer = true))
          .setIsVideo(true)
      )
      .build()
    // Without the notification permission this is dropped silently; the ringtone still plays.
    runCatching { manager.notify(INCOMING_ID, notification) }
  }

  fun hideIncoming() = manager.cancel(INCOMING_ID)

  private fun openApp(answer: Boolean): PendingIntent =
    PendingIntent.getActivity(
      context, if (answer) 1 else 0,
      Intent(context, MainActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        .putExtra(MainActivity.EXTRA_ANSWER, answer),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

  private fun serviceAction(action: String): PendingIntent =
    PendingIntent.getService(
      context, 0, Intent(context, CallService::class.java).setAction(action),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

  companion object {
    const val STATUS_ID = 1
    private const val INCOMING_ID = 2
    private const val STATUS_CHANNEL = "status"
    private const val CALL_CHANNEL = "incoming"
    private const val ACCENT = 0xFF0F777B.toInt()
  }
}
