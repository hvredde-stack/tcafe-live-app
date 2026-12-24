package expo.modules.liveaudio

import android.app.PendingIntent
import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

/** Keeps the sound and its lock screen controls alive outside the app. */
@OptIn(UnstableApi::class)
class LiveAudioService : MediaSessionService() {
  private var session: MediaSession? = null

  override fun onCreate() {
    super.onCreate()
    setMediaNotificationProvider(
      DefaultMediaNotificationProvider.Builder(this).build().apply {
        setSmallIcon(R.drawable.live_audio_icon)
      }
    )
    val builder = MediaSession.Builder(this, LivePlayer.get(this))
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      builder.setSessionActivity(
        PendingIntent.getActivity(
          this, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
      )
    }
    session = builder.build()
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo) = session

  override fun onDestroy() {
    // The player outlives the service: the app may start it again.
    LivePlayer.get(this).pause("listener")
    session?.release()
    session = null
    super.onDestroy()
  }
}
