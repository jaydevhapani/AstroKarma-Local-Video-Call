package com.localcall.bridge

import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.viewmanagers.LocalCallVideoViewManagerDelegate
import com.facebook.react.viewmanagers.LocalCallVideoViewManagerInterface
import com.localcall.webrtc.VideoSource
import com.localcall.webrtc.VideoView

/** `<LocalCallVideoView source="local" mirror />` */
@ReactModule(name = VideoViewManager.NAME)
class VideoViewManager : SimpleViewManager<VideoView>(), LocalCallVideoViewManagerInterface<VideoView> {
  private val delegate = LocalCallVideoViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<VideoView> = delegate
  override fun getName() = NAME
  override fun createViewInstance(context: ThemedReactContext) = VideoView(context)

  @ReactProp(name = "source")
  override fun setSource(view: VideoView, value: String?) {
    view.source = if (value == "local") VideoSource.LOCAL else VideoSource.REMOTE
  }

  @ReactProp(name = "mirror")
  override fun setMirror(view: VideoView, value: Boolean) {
    view.mirror = value
  }

  companion object {
    const val NAME = "LocalCallVideoView"
  }
}
