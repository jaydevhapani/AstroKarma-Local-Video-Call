package com.localcall.signaling

import com.localcall.call.ClientSignaling
import com.localcall.call.LinkListener
import com.localcall.call.PeerLink
import com.localcall.call.Scheduler
import java.net.Socket
import java.net.URI
import javax.net.SocketFactory
import org.java_websocket.client.WebSocketClient
import org.java_websocket.handshake.ServerHandshake

/**
 * The client's connection to the host.
 *
 * [socketFactory] returns the Wi-Fi network's factory. Without it Android may route the socket
 * over mobile data when the Wi-Fi has no internet, and a LAN address is unreachable from there.
 */
class SignalingClient(
  private val scheduler: Scheduler,
  private val connectTimeoutMs: Int = 5_000,
  private val socketFactory: () -> SocketFactory? = { null },
) : ClientSignaling {

  override fun connect(host: String, port: Int, listener: LinkListener): PeerLink {
    val client = Client(URI("ws://$host:$port"), listener)
    socketFactory()?.let(client::setSocketFactory)
    client.connect()
    return client.link
  }

  private inner class Client(uri: URI, private val listener: LinkListener) :
    WebSocketClient(uri, org.java_websocket.drafts.Draft_6455(), emptyMap(), connectTimeoutMs) {
    val link = object : PeerLink {
      override fun send(message: SignalMessage) {
        if (isOpen) runCatching { this@Client.send(message.encode()) }
      }

      override fun close() = this@Client.close()
    }
    private var closed = false

    init {
      connectionLostTimeout = 0
      isTcpNoDelay = true
    }

    override fun onOpen(handshake: ServerHandshake) = scheduler.post { listener.onOpen(link) }

    override fun onMessage(text: String) {
      val message = SignalMessage.decode(text) ?: return
      scheduler.post { listener.onMessage(link, message) }
    }

    override fun onClose(code: Int, reason: String?, remote: Boolean) = scheduler.post {
      if (!closed) {
        closed = true
        listener.onClosed(link)
      }
    }

    // A connect error is always followed by onClose, which is where it is handled.
    override fun onError(ex: Exception) = Unit
  }
}
