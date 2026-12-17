package com.localcall.network

import android.content.Context
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import java.net.Inet4Address
import java.net.InetAddress
import java.net.NetworkInterface
import javax.net.SocketFactory

/**
 * Answers "what is my address on the local network?" and reports changes.
 *
 * ConnectivityManager knows about Wi-Fi this phone has joined, but not about a hotspot this phone
 * is providing, so hotspot addresses come from the raw interface list.
 */
class LocalNetwork(context: Context) {
  private val connectivity = context.getSystemService(ConnectivityManager::class.java)
  private val listeners = LinkedHashSet<() -> Unit>()
  @Volatile private var wifi: Network? = null

  private val callback = object : ConnectivityManager.NetworkCallback() {
    override fun onAvailable(network: Network) {
      wifi = network
    }

    override fun onLinkPropertiesChanged(network: Network, properties: LinkProperties) {
      wifi = network
      notifyListeners()
    }

    override fun onLost(network: Network) {
      if (wifi == network) wifi = null
      notifyListeners()
    }
  }

  fun start() {
    // No INTERNET capability: a router without internet is a perfectly good LAN.
    val request = NetworkRequest.Builder()
      .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
      .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
      .build()
    connectivity.registerNetworkCallback(request, callback)
  }

  fun addListener(listener: () -> Unit) = synchronized(listeners) { listeners.add(listener) }

  fun removeListener(listener: () -> Unit) = synchronized(listeners) { listeners.remove(listener) }

  private fun notifyListeners() = synchronized(listeners) { listeners.toList() }.forEach { it() }

  /** Null when Wi-Fi is not joined, e.g. on the hotspot phone, where default routing is right. */
  fun wifiSocketFactory(): SocketFactory? = wifi?.socketFactory

  fun address(): String? = wifiAddress() ?: hotspotAddress()

  private fun wifiAddress(): String? =
    wifi?.let(connectivity::getLinkProperties)?.linkAddresses
      ?.map { it.address }?.filterIsInstance<Inet4Address>()
      ?.firstOrNull { !it.isLoopbackAddress }?.hostAddress

  /** This phone's own addresses while it provides the hotspot; null when it uses a joined Wi-Fi. */
  fun hotspotAddresses(): Set<InetAddress>? =
    if (wifiAddress() != null || hotspotAddress() == null) null else lanAddresses().toSet()

  private fun hotspotAddress(): String? =
    lanAddresses().filterIsInstance<Inet4Address>().firstOrNull { it.isSiteLocalAddress }?.hostAddress

  private fun lanAddresses(): List<InetAddress> = runCatching {
    NetworkInterface.getNetworkInterfaces().asSequence()
      .filter { it.isUp && !it.isLoopback && LAN_INTERFACE.containsMatchIn(it.name) }
      .flatMap { it.inetAddresses.asSequence() }
      .toList()
  }.getOrDefault(emptyList())

  private companion object {
    /** Wi-Fi, hotspot (names vary by vendor), USB tethering and Ethernet. Never mobile data/VPN. */
    val LAN_INTERFACE = Regex("^(wlan|ap|swlan|softap|wifi|rndis|eth|br)")
  }
}
