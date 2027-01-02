package expo.modules.liveaudio

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat

/** The notifications the app itself shows. */
object Notices {
  private const val MESSAGES = "messages"
  /** The same name is in the manifest, for what Google shows by itself. */
  const val SHOWS = "shows"
  /** In the intent of a notification that plays the radio when pressed. */
  const val LISTEN = "listen"

  /** The listener can turn off each of the two in the phone's settings. */
  fun open(context: Context, channel: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val name = if (channel == SHOWS) "Shows and RJs" else "Your messages"
    context.getSystemService(NotificationManager::class.java).createNotificationChannel(
      NotificationChannel(channel, name, NotificationManager.IMPORTANCE_DEFAULT)
    )
  }

  fun show(context: Context, title: String, body: String, channel: String = MESSAGES) {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled()) return
    open(context, channel)
    val listen = channel == SHOWS
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      if (listen) it.putExtra(LISTEN, true)
      PendingIntent.getActivity(
        context, if (listen) 1 else 0, it,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }
    manager.notify(
      body.hashCode(),
      NotificationCompat.Builder(context, channel)
        .setSmallIcon(R.drawable.live_audio_icon)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(NotificationCompat.BigTextStyle().bigText(body))
        .setContentIntent(open)
        .setAutoCancel(true)
        .build()
    )
  }
}
