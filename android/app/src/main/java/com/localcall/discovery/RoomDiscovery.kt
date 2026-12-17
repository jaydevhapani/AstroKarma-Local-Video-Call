package com.localcall.discovery

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import com.localcall.call.Cancelable
import com.localcall.call.Scheduler
import java.net.Inet4Address

data class DiscoveredRoom(val name: String, val roomId: String, val host: String, val port: Int)

/**
 * Finds rooms with Android NSD (mDNS). The room code travels in the service name, next to the
 * host's name, so the list can show both before connecting.
 */
class RoomDiscovery(context: Context, private val scheduler: Scheduler) {
  private val nsd = context.getSystemService(NsdManager::class.java)
  /** Many phones drop multicast, and with it mDNS, unless an app holds this lock. */
  private val multicastLock =
    context.getSystemService(WifiManager::class.java).createMulticastLock("localcall-nsd").apply {
      setReferenceCounted(true)
    }

  private var registration: NsdManager.RegistrationListener? = null

  // region Advertising (host)

  fun advertise(hostName: String, roomId: String, port: Int) {
    stopAdvertising()
    val info = NsdServiceInfo().apply {
      serviceName = encodeName(hostName, roomId)
      serviceType = SERVICE_TYPE
      setPort(port)
    }
    val listener = object : NsdManager.RegistrationListener {
      override fun onServiceRegistered(info: NsdServiceInfo) = Unit
      // Not fatal: the guest can still type the address shown on screen.
      override fun onRegistrationFailed(info: NsdServiceInfo, error: Int) = Unit
      override fun onServiceUnregistered(info: NsdServiceInfo) = Unit
      override fun onUnregistrationFailed(info: NsdServiceInfo, error: Int) = Unit
    }
    registration = listener
    multicastLock.acquire()
    runCatching { nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, listener) }
  }

  fun stopAdvertising() {
    val listener = registration ?: return
    registration = null
    // Throws if registration never completed; there is nothing to undo in that case.
    runCatching { nsd.unregisterService(listener) }
    releaseMulticast()
  }

  // endregion
  // region Browsing (client)

  /** Calls [onRooms] with the full list on every change, until cancelled. */
  fun browse(onRooms: (List<DiscoveredRoom>) -> Unit): Cancelable = Browser(onRooms).also { it.start() }

  private inner class Browser(private val onRooms: (List<DiscoveredRoom>) -> Unit) :
    Cancelable, NsdManager.DiscoveryListener {
    private val rooms = LinkedHashMap<String, DiscoveredRoom>()
    /** NsdManager resolves one service at a time on older Android versions. */
    private val queue = ArrayDeque<NsdServiceInfo>()
    private var resolving = false
    private var active = true

    fun start() {
      multicastLock.acquire()
      runCatching { nsd.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, this) }
    }

    override fun cancel() {
      if (!active) return
      active = false
      runCatching { nsd.stopServiceDiscovery(this) }
      releaseMulticast()
    }

    override fun onServiceFound(info: NsdServiceInfo) = onScheduler {
      if (decodeName(info.serviceName) != null) {
        queue.addLast(info)
        resolveNext()
      }
    }

    override fun onServiceLost(info: NsdServiceInfo) = onScheduler {
      queue.removeAll { it.serviceName == info.serviceName }
      if (rooms.remove(info.serviceName) != null) publish()
    }

    private fun resolveNext() {
      if (resolving) return
      val next = queue.removeFirstOrNull() ?: return
      resolving = true
      @Suppress("DEPRECATION") // The replacement needs API 34.
      nsd.resolveService(next, object : NsdManager.ResolveListener {
        override fun onServiceResolved(info: NsdServiceInfo) = onScheduler {
          resolving = false
          val address = (info.host as? Inet4Address)?.hostAddress
          val (name, roomId) = decodeName(info.serviceName) ?: ("" to "")
          if (address != null && roomId.isNotEmpty()) {
            rooms[info.serviceName] = DiscoveredRoom(name, roomId, address, info.port)
            publish()
          }
          resolveNext()
        }

        override fun onResolveFailed(info: NsdServiceInfo, error: Int) = onScheduler {
          resolving = false
          resolveNext()
        }
      })
    }

    private fun publish() = onRooms(rooms.values.toList())

    private fun onScheduler(block: () -> Unit) = scheduler.post { if (active) block() }

    override fun onDiscoveryStarted(type: String) = Unit
    override fun onDiscoveryStopped(type: String) = Unit
    override fun onStartDiscoveryFailed(type: String, error: Int) = Unit
    override fun onStopDiscoveryFailed(type: String, error: Int) = Unit
  }

  // endregion

  private fun releaseMulticast() {
    if (multicastLock.isHeld) runCatching { multicastLock.release() }
  }

  companion object {
    const val SERVICE_TYPE = "_localcall._tcp."
    private const val SEPARATOR = "|"

    /** mDNS limits a service name to 63 bytes, and names can be multi-byte (Gujarati, emoji). */
    fun encodeName(hostName: String, roomId: String): String {
      var name = hostName.replace(SEPARATOR, " ").trim()
      while (name.toByteArray().size > 40) name = name.substring(0, name.offsetByCodePoints(name.length, -1))
      return "$roomId$SEPARATOR$name"
    }

    /** Also strips the " (2)" that Android appends when two services share a name. */
    fun decodeName(serviceName: String): Pair<String, String>? {
      val parts = serviceName.split(SEPARATOR, limit = 2)
      if (parts.size != 2 || !parts[0].matches(Regex("[A-Z0-9]{3}-[A-Z0-9]{3}"))) return null
      return parts[1].replace(Regex(" \\(\\d+\\)$"), "") to parts[0]
    }
  }
}
