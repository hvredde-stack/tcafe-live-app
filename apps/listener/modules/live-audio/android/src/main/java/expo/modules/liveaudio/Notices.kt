package expo.modules.liveaudio

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat

/** Notifications the app shows by itself, without a push server. */
object Notices {
  private const val CHANNEL = "messages"

  fun show(context: Context, title: String, body: String) {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled()) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL, "Your messages", NotificationManager.IMPORTANCE_DEFAULT)
      )
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE)
    }
    manager.notify(
      body.hashCode(),
      NotificationCompat.Builder(context, CHANNEL)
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
