package com.localcall.webrtc

import android.content.Context
import android.graphics.SurfaceTexture
import android.view.TextureView
import org.webrtc.EglBase
import org.webrtc.EglRenderer
import org.webrtc.GlRectDrawer

/**
 * Draws one side of the call, cropped to fill.
 *
 * A TextureView rather than WebRTC's SurfaceViewRenderer: it lives in the normal view hierarchy,
 * so the small preview can have rounded corners and the controls can overlap it.
 */
class VideoView(context: Context) : TextureView(context), TextureView.SurfaceTextureListener {
  private val renderer = EglRenderer("VideoView")
  private var attachedTo: VideoSource? = null
  private var initialized = false

  var source: VideoSource = VideoSource.REMOTE
    set(value) {
      if (field == value) return
      field = value
      if (initialized) subscribe()
    }

  var mirror: Boolean = false
    set(value) {
      field = value
      renderer.setMirror(value)
    }

  init {
    surfaceTextureListener = this
    isOpaque = false
  }

  private fun subscribe() {
    unsubscribe()
    renderer.clearImage()
    VideoHub.attach(source, renderer)
    attachedTo = source
  }

  private fun unsubscribe() {
    attachedTo?.let { VideoHub.detach(it, renderer) }
    attachedTo = null
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    renderer.init(WebRtcEngine.egl.eglBaseContext, EglBase.CONFIG_RGBA, GlRectDrawer())
    renderer.setMirror(mirror)
    initialized = true
    surfaceTexture?.let(renderer::createEglSurface)
    subscribe()
  }

  override fun onDetachedFromWindow() {
    unsubscribe()
    if (initialized) {
      initialized = false
      renderer.release()
    }
    super.onDetachedFromWindow()
  }

  override fun onSurfaceTextureAvailable(surface: SurfaceTexture, width: Int, height: Int) {
    onSurfaceTextureSizeChanged(surface, width, height)
    if (initialized) renderer.createEglSurface(surface)
  }

  override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, width: Int, height: Int) {
    if (width > 0 && height > 0) renderer.setLayoutAspectRatio(width.toFloat() / height)
  }

  override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean {
    if (!initialized) return true
    // Release the texture only after the render thread has let go of it.
    renderer.releaseEglSurface { surface.release() }
    return false
  }

  override fun onSurfaceTextureUpdated(surface: SurfaceTexture) = Unit
}
