package com.localcall

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.localcall.call.Phase
import com.localcall.call.Session
import com.localcall.call.SessionObserver

class MainActivity : ReactActivity(), SessionObserver {
  private val calls get() = AppContainer.get(this).calls

  override fun getMainComponentName(): String = "LocalCall"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    DefaultReactActivityDelegate(this, mainComponentName)

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null) // react-native-screens cannot restore its fragments.
    calls.addObserver(this)
    answerIfAsked(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    answerIfAsked(intent)
  }

  override fun onDestroy() {
    calls.removeObserver(this)
    super.onDestroy()
  }

  /** "Accept" was tapped on the notification. Without permission, the app shows why instead. */
  private fun answerIfAsked(intent: Intent?) {
    if (intent?.getBooleanExtra(EXTRA_ANSWER, false) != true) return
    intent.removeExtra(EXTRA_ANSWER)
    // Wait until the activity is visible: Android only grants the microphone to visible apps.
    window.decorView.post { calls.acceptCall() }
  }

  override fun onSession(session: Session) {
    val ringing = session.phase == Phase.INCOMING
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(ringing || session.mediaActive)
      setTurnScreenOn(ringing)
    }
    val keepOn = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
    if (ringing || session.mediaActive) window.addFlags(keepOn) else window.clearFlags(keepOn)
  }

  companion object {
    const val EXTRA_ANSWER = "answer"
  }
}
