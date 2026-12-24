package expo.modules.liveaudio

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import androidx.core.content.ContextCompat
import kotlin.math.roundToInt

/** The phone's media volume, from 0 to 1, and every change to it. */
class PhoneVolume(private val context: Context, private val changed: () -> Unit) {
  private val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  private val receiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = changed()
  }

  init {
    // Side buttons, muting from the volume panel, and headphones or a car,
    // which each have a level of their own.
    val changes = IntentFilter().apply {
      addAction("android.media.VOLUME_CHANGED_ACTION")
      addAction("android.media.STREAM_MUTE_CHANGED_ACTION")
      addAction("android.media.STREAM_DEVICES_CHANGED_ACTION")
    }
    ContextCompat.registerReceiver(
      context, receiver, changes, ContextCompat.RECEIVER_NOT_EXPORTED
    )
  }

  var level: Double
    get() = audio.getStreamVolume(STREAM).toDouble() / audio.getStreamMaxVolume(STREAM)
    set(value) {
      val top = audio.getStreamMaxVolume(STREAM)
      // The quietest the slider can ask for is still sound, unless it is zero.
      val step = if (value <= 0) 0 else (value * top).roundToInt().coerceIn(1, top)
      try {
        audio.setStreamVolume(STREAM, step, 0)
      } catch (_: SecurityException) {
        // Do Not Disturb can forbid it; the slider then goes back.
      }
      changed()
    }

  fun release() = context.unregisterReceiver(receiver)

  private companion object {
    const val STREAM = AudioManager.STREAM_MUSIC
  }
}
