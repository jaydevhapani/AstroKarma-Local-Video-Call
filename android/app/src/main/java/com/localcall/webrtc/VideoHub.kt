package com.localcall.webrtc

import java.util.concurrent.CopyOnWriteArraySet
import org.webrtc.VideoFrame
import org.webrtc.VideoSink

enum class VideoSource { LOCAL, REMOTE }

/**
 * Connects video tracks to whichever views are on screen.
 *
 * Tracks come and go with each call and views with each screen, in no fixed order. Tracks feed a
 * permanent fan-out and views subscribe to it, so neither holds a reference to the other.
 */
object VideoHub {
  private class FanOut : VideoSink {
    val sinks = CopyOnWriteArraySet<VideoSink>()
    override fun onFrame(frame: VideoFrame) = sinks.forEach { it.onFrame(frame) }
  }

  private val outputs = VideoSource.entries.associateWith { FanOut() }

  fun input(source: VideoSource): VideoSink = outputs.getValue(source)

  fun attach(source: VideoSource, sink: VideoSink) {
    outputs.getValue(source).sinks.add(sink)
  }

  fun detach(source: VideoSource, sink: VideoSink) {
    outputs.getValue(source).sinks.remove(sink)
  }
}
