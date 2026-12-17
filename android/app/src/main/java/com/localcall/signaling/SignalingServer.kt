package com.localcall.signaling

import com.localcall.call.HostSignaling
import com.localcall.call.LinkListener
import com.localcall.call.PeerLink
import com.localcall.call.Scheduler
import java.net.InetSocketAddress
import java.util.concurrent.ConcurrentHashMap
import kotlin.concurrent.thread
import org.java_websocket.WebSocket
import org.java_websocket.handshake.ClientHandshake
import org.java_websocket.server.WebSocketServer

/** The host's signaling server: a WebSocket server running inside the app. */
class SignalingServer(
  private val scheduler: Scheduler,
  private val preferredPort: Int = DEFAULT_PORT,
) : HostSignaling {
  private var server: Server? = null

  override fun start(listener: LinkListener, onReady: (Int?) -> Unit) {
    stop()
    // If the usual port is taken, let the system choose one. Discovery announces the real port.
    open(preferredPort, listener) { port ->
      if (port != null) onReady(port) else open(0, listener, onReady)
    }
  }

  private fun open(port: Int, listener: LinkListener, onReady: (Int?) -> Unit) {
    server = Server(port, listener, onReady).also { it.start() }
  }

  override fun stop() {
    val old = server ?: return
    server = null
    old.retired = true
    // stop() blocks until sockets flush, so keep it off the scheduler thread.
    thread(name = "signaling-stop") { runCatching { old.stop(500) } }
  }

  private inner class Server(
    port: Int,
    private val listener: LinkListener,
    private val onReady: (Int?) -> Unit,
  ) : WebSocketServer(InetSocketAddress(port), 1) {
    @Volatile var retired = false
    private var reported = false
    private val links = ConcurrentHashMap<WebSocket, SocketLink>()

    init {
      isReuseAddr = true
      connectionLostTimeout = 0 // CallManager has its own, faster heartbeat.
    }

    private fun deliver(block: () -> Unit) = scheduler.post { if (!retired) block() }

    private fun report(port: Int?) = deliver {
      if (!reported) {
        reported = true
        onReady(port)
      }
    }

    override fun onStart() = report(port)

    override fun onOpen(conn: WebSocket, handshake: ClientHandshake) {
      val link = SocketLink(conn)
      links[conn] = link
      deliver { listener.onOpen(link) }
    }

    override fun onMessage(conn: WebSocket, text: String) {
      val link = links[conn] ?: return
      val message = SignalMessage.decode(text) ?: return
      deliver { listener.onMessage(link, message) }
    }

    override fun onClose(conn: WebSocket, code: Int, reason: String?, remote: Boolean) {
      val link = links.remove(conn) ?: return
      deliver { listener.onClosed(link) }
    }

    override fun onError(conn: WebSocket?, ex: Exception) {
      // conn == null means the server itself failed, typically "address already in use".
      if (conn == null) report(null)
    }
  }

  companion object {
    const val DEFAULT_PORT = 8787
  }
}

/** Adapts a WebSocket to [PeerLink]. Sending on a dead socket is a no-op; onClosed follows. */
internal class SocketLink(private val socket: WebSocket) : PeerLink {
  override fun send(message: SignalMessage) {
    if (socket.isOpen) runCatching { socket.send(message.encode()) }
  }

  override fun close() = socket.close()
}
