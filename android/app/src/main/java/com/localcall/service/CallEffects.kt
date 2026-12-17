package com.localcall.service

import android.content.Context
import com.localcall.audio.AudioController
import com.localcall.call.CallManager
import com.localcall.call.Phase
import com.localcall.call.Session
import com.localcall.call.SessionObserver

/** Turns session changes into Android side effects: service, ringtone, audio and notifications. */
class CallEffects(
  private val context: Context,
  private val calls: CallManager,
) : SessionObserver {
  private val audio = AudioController(context, calls::setAudioHeld)
  private val notifications = CallNotifications(context)
  private var previous = Session()
  private var appVisible = false

  override fun onSession(session: Session) {
    val before = previous
    previous = session

    if (session.phase != before.phase || session.role != before.role || session.peerName != before.peerName) {
      CallService.sync(context, session)
    }

    if (session.phase == Phase.INCOMING && before.phase != Phase.INCOMING) audio.startRinging()
    if (session.phase != Phase.INCOMING && before.phase == Phase.INCOMING) audio.stopRinging()
    if (session.phase != before.phase) syncIncoming()

    if (session.mediaActive && !before.mediaActive) {
      audio.startCall(session.speakerOn)
      // Someone wearing headphones does not want the speaker.
      if (session.speakerOn && audio.hasHeadset()) calls.toggleSpeaker()
    } else if (!session.mediaActive && before.mediaActive) {
      audio.stopCall()
    } else if (session.mediaActive && session.speakerOn != before.speakerOn) {
      audio.route(session.speakerOn)
    }
  }

  fun onAppVisible(visible: Boolean) {
    appVisible = visible
    calls.setAppVisible(visible)
    if (visible) audio.reclaimFocus()
    syncIncoming()
  }

  private fun syncIncoming() {
    if (previous.phase == Phase.INCOMING && !appVisible) notifications.showIncoming(previous.peerName)
    else notifications.hideIncoming()
  }
}
