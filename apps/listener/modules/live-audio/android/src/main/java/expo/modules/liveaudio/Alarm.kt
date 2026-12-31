package expo.modules.liveaudio

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.ReactApplication
import java.util.Calendar
import org.json.JSONObject

/**
 * Wakes the listener with the radio. What was chosen lies in the phone's small
 * store, written by src/alarm.ts, so the alarm works without the app running.
 */
object Alarm {
  const val RING = "org.liveradio.listener.RING"

  private fun store(context: Context) =
    context.getSharedPreferences("live-audio", Context.MODE_PRIVATE)

  fun chosen(context: Context): JSONObject? =
    store(context).getString("alarm", null)?.takeIf { it.isNotEmpty() }
      ?.let { runCatching { JSONObject(it) }.getOrNull() }

  /** Android 14 and later let the listener decide in the phone's settings. */
  fun allowed(context: Context) = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
    context.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

  fun ask(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
    val settings = Intent(
      Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
      Uri.fromParts("package", context.packageName, null)
    ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    runCatching { context.startActivity(settings) }
  }

  /** Sets the next one, or none when nothing is chosen. */
  fun schedule(context: Context) {
    val manager = context.getSystemService(AlarmManager::class.java)
    val ring = PendingIntent.getBroadcast(
      context, 0, Intent(context, AlarmReceiver::class.java).setAction(RING),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    manager.cancel(ring)
    val alarm = chosen(context) ?: return
    if (!allowed(context)) return
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE)
    }
    manager.setAlarmClock(AlarmManager.AlarmClockInfo(next(alarm), open), ring)
  }

  /** The same rule as `nextRing` in src/alarm.ts. */
  private fun next(alarm: JSONObject): Long {
    val now = System.currentTimeMillis()
    val at = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, alarm.optInt("hour"))
      set(Calendar.MINUTE, alarm.optInt("minute"))
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    val weekend = listOf(Calendar.SATURDAY, Calendar.SUNDAY)
    val weekdays = alarm.optString("days") == "weekdays"
    while (at.timeInMillis <= now || (weekdays && at.get(Calendar.DAY_OF_WEEK) in weekend)) {
      at.add(Calendar.DAY_OF_MONTH, 1)
    }
    return at.timeInMillis
  }

  fun ring(context: Context) {
    val alarm = chosen(context) ?: return
    if (alarm.optString("days") == "once") store(context).edit().remove("alarm").apply()
    schedule(context)
    LivePlayer.get(context).wake(store(context).getString("stream", null))
    // The app itself, without its screen, looks after a lost connection.
    (context.applicationContext as? ReactApplication)?.reactHost?.start()
  }
}

/** Rings, and sets the alarm again when the phone has forgotten or moved it. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Alarm.RING) Alarm.ring(context) else Alarm.schedule(context)
  }
}
