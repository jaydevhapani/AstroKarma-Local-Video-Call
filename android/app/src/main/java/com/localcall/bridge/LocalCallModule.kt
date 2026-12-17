package com.localcall.bridge

import android.content.ClipData
import android.content.ClipboardManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.localcall.AppContainer
import com.localcall.call.CallManager
import com.localcall.call.Cancelable
import com.localcall.call.ErrorCode
import com.localcall.call.Session
import com.localcall.call.SessionObserver
import com.localcall.discovery.DiscoveredRoom
import com.localcall.specs.NativeLocalCallSpec

/**
 * The bridge to TypeScript. Commands go in as methods and state comes out as events; nothing is
 * decided here. Methods arrive on React's native-modules thread and hop to the call thread.
 */
class LocalCallModule(context: ReactApplicationContext) : NativeLocalCallSpec(context), SessionObserver {
  private val container = AppContainer.get(context)
  private var browsing: Cancelable? = null
  private var attached = false
  private val networkListener: () -> Unit = { onCallThread { sendNetwork() } }

  private fun onCallThread(block: () -> Unit) = container.scheduler.post(block)

  private fun command(block: CallManager.() -> Unit) = onCallThread { container.calls.block() }

  override fun attach() = onCallThread {
    if (attached) return@onCallThread
    attached = true
    container.calls.addObserver(this)
    container.network.addListener(networkListener)
    sendNetwork()
  }

  /** React is going away (reload or activity destroyed). The call itself carries on. */
  override fun invalidate() {
    onCallThread {
      attached = false
      container.calls.removeObserver(this)
      container.network.removeListener(networkListener)
      browsing?.cancel()
      browsing = null
    }
    super.invalidate()
  }

  override fun startLocalServer(hostName: String) = command { startHosting(hostName) }
  override fun stopLocalServer() = command { stopHosting() }
  override fun acceptCall() = command { this.acceptCall() }
  override fun rejectCall() = command { this.rejectCall() }

  override fun startDiscovery() = onCallThread {
    browsing?.cancel()
    emitOnRooms(Arguments.createArray())
    browsing = container.discovery.browse(::sendRooms)
  }

  override fun stopDiscovery() = onCallThread {
    browsing?.cancel()
    browsing = null
  }

  override fun connectToHost(ip: String, port: Double, roomId: String, name: String) =
    command { connectToHost(ip, port.toInt(), roomId, name) }

  override fun leaveRoom() = command { this.leaveRoom() }
  override fun startVideoCall() = command { this.startVideoCall() }
  override fun endCall() = command { this.endCall() }
  override fun switchCamera() = command { this.switchCamera() }
  override fun toggleMicrophone() = command { this.toggleMicrophone() }
  override fun toggleCamera() = command { this.toggleCamera() }
  override fun toggleSpeaker() = command { this.toggleSpeaker() }
  override fun setDefaultSpeaker(enabled: Boolean) = command { this.setDefaultSpeaker(enabled) }
  override fun clearLastCall() = command { this.clearLastCall() }

  override fun copyToClipboard(text: String) {
    reactApplicationContext.getSystemService(ClipboardManager::class.java)
      .setPrimaryClip(ClipData.newPlainText("LocalCall", text))
  }

  // region Events

  override fun onSession(session: Session) {
    if (attached) emitOnSession(session.toMap())
  }

  override fun onError(code: ErrorCode, peerName: String) {
    if (!attached) return
    emitOnCallError(Arguments.createMap().apply {
      putString("code", code.name)
      putString("peerName", peerName)
    })
  }

  private fun sendRooms(rooms: List<DiscoveredRoom>) {
    val array = Arguments.createArray()
    rooms.forEach { room ->
      array.pushMap(Arguments.createMap().apply {
        putString("name", room.name)
        putString("roomId", room.roomId)
        putString("host", room.host)
        putInt("port", room.port)
      })
    }
    emitOnRooms(array)
  }

  private fun sendNetwork() {
    if (!attached) return
    val address = container.network.address()
    emitOnNetwork(Arguments.createMap().apply {
      putBoolean("connected", address != null)
      putString("address", address ?: "")
    })
  }

  private fun Session.toMap(): WritableMap = Arguments.createMap().also {
    it.putString("role", role.name)
    it.putString("phase", phase.name)
    it.putString("roomId", roomId)
    it.putString("address", address)
    it.putInt("port", port)
    it.putString("peerName", peerName)
    it.putString("departedPeer", departedPeer)
    it.putString("callId", callId)
    it.putDouble("callStartedAt", callStartedAt.toDouble())
    it.putDouble("reconnectDeadline", reconnectDeadline.toDouble())
    it.putBoolean("micOn", micOn)
    it.putBoolean("cameraOn", cameraOn)
    it.putBoolean("frontCamera", frontCamera)
    it.putBoolean("speakerOn", speakerOn)
    it.putBoolean("peerMicOn", peerMicOn)
    it.putBoolean("peerCameraOn", peerCameraOn)
    it.putBoolean("peerPaused", peerPaused)
    it.putBoolean("audioHeld", audioHeld)
    it.putBoolean("weakNetwork", weakNetwork)
    it.putString("lastCallPeer", lastCall?.peerName ?: "")
    it.putDouble("lastCallDurationMs", (lastCall?.durationMs ?: 0L).toDouble())
    it.putString("lastCallReason", lastCall?.reason?.name ?: "")
  }

  // endregion

  companion object {
    const val NAME = NativeLocalCallSpec.NAME
  }
}
