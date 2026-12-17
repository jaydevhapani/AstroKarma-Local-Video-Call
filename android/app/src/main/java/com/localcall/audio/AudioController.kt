package com.localcall.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.Looper

/** Audio mode, focus and routing during a call, plus the incoming-call ringtone. */
class AudioController(
  private val context: Context,
  /** True when another app took the audio, e.g. a phone call; false when it comes back. */
  private val onHeld: (Boolean) -> Unit,
) {
  private val manager = context.getSystemService(AudioManager::class.java)
  private val mainHandler = Handler(Looper.getMainLooper())
  private var ringtone: Ringtone? = null
  private var active = false
  private var previousMode = AudioManager.MODE_NORMAL
  private var focusRequest: AudioFocusRequest? = null

  private val focusListener = AudioManager.OnAudioFocusChangeListener { change ->
    if (!active) return@OnAudioFocusChangeListener
    when (change) {
      AudioManager.AUDIOFOCUS_GAIN -> {
        // A phone call leaves the mode and route changed behind it.
        manager.mode = AudioManager.MODE_IN_COMMUNICATION
        route(speaker)
        onHeld(false)
      }
      AudioManager.AUDIOFOCUS_LOSS, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> onHeld(true)
      // CAN_DUCK is a notification sound; keep talking.
    }
  }
  private var speaker = true

  fun startCall(speaker: Boolean) {
    if (active) return
    active = true
    previousMode = manager.mode
    requestFocus()
    manager.mode = AudioManager.MODE_IN_COMMUNICATION
    route(speaker)
  }

  fun stopCall() {
    if (!active) return
    active = false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) manager.clearCommunicationDevice()
    else @Suppress("DEPRECATION") { manager.isSpeakerphoneOn = false }
    manager.mode = previousMode
    abandonFocus()
    onHeld(false)
  }

  /** A permanent focus loss never reports a gain, so ask again when the user returns. */
  fun reclaimFocus() {
    if (active && requestFocus()) onHeld(false)
  }

  fun route(speaker: Boolean) {
    this.speaker = speaker
    if (!active) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val devices = manager.availableCommunicationDevices
      val target =
        if (speaker) devices.find { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
        else devices.find { it.type in HEADSETS }
          ?: devices.find { it.type == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE }
      if (target != null) manager.setCommunicationDevice(target) else manager.clearCommunicationDevice()
    } else {
      @Suppress("DEPRECATION")
      manager.isSpeakerphoneOn = speaker
    }
  }

  fun hasHeadset(): Boolean =
    manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any { it.type in HEADSETS }

  // region Ringtone

  fun startRinging() {
    if (ringtone != null) return
    val uri = RingtoneManager.getActualDefaultRingtoneUri(context, RingtoneManager.TYPE_RINGTONE) ?: return
    ringtone = runCatching { RingtoneManager.getRingtone(context, uri) }.getOrNull()?.apply {
      audioAttributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE) // Respects silent mode.
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) isLooping = true
      play()
    }
  }

  fun stopRinging() {
    ringtone?.stop()
    ringtone = null
  }

  // endregion

  private fun requestFocus(): Boolean {
    val result =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val request = focusRequest ?: AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
          .setAudioAttributes(
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
              .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
              .build()
          )
          .setOnAudioFocusChangeListener(focusListener, mainHandler)
          .build()
          .also { focusRequest = it }
        manager.requestAudioFocus(request)
      } else {
        @Suppress("DEPRECATION")
        manager.requestAudioFocus(focusListener, AudioManager.STREAM_VOICE_CALL, AudioManager.AUDIOFOCUS_GAIN)
      }
    return result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
  }

  private fun abandonFocus() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focusRequest?.let(manager::abandonAudioFocusRequest)
      focusRequest = null
    } else {
      @Suppress("DEPRECATION")
      manager.abandonAudioFocus(focusListener)
    }
  }

  private companion object {
    val HEADSETS = setOf(
      AudioDeviceInfo.TYPE_WIRED_HEADSET,
      AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
      AudioDeviceInfo.TYPE_USB_HEADSET,
      AudioDeviceInfo.TYPE_BLUETOOTH_SCO,
      AudioDeviceInfo.TYPE_BLE_HEADSET,
    )
  }
}
