package expo.modules.liveaudio

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.facebook.react.ReactApplication

/** What the home screen says. Without a song it asks to play. */
data class WidgetWords(val on: Boolean, val title: String?, val line: String?)

/** The radio on the home screen: Singing chai and one button. */
abstract class RadioWidget(private val layout: Int) : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) =
    manager.updateAppWidget(ids, draw(context, LivePlayer.words))

  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == PRESS) press(context) else super.onReceive(context, intent)
  }

  private fun draw(context: Context, now: WidgetWords) =
    RemoteViews(context.packageName, layout).apply {
      setImageViewResource(
        R.id.live_audio_button,
        if (now.on) R.drawable.live_audio_pause else R.drawable.live_audio_play
      )
      setContentDescription(
        R.id.live_audio_button,
        context.getString(if (now.on) R.string.live_audio_pause else R.string.live_audio_play)
      )
      if (layout == R.layout.live_audio_widget_wide) {
        setTextViewText(
          R.id.live_audio_title, now.title ?: context.getString(R.string.live_audio_station)
        )
        setTextViewText(
          R.id.live_audio_line,
          now.line ?: context.getString(
            when {
              english(context) ->
                if (now.on) R.string.live_audio_connecting else R.string.live_audio_idle
              now.on -> R.string.live_audio_connecting_telugu
              else -> R.string.live_audio_idle_telugu
            }
          )
        )
      }
      setOnClickPendingIntent(
        R.id.live_audio_button,
        PendingIntent.getBroadcast(
          context, 0, Intent(PRESS)
            .setClass(context, this@RadioWidget.javaClass)
            .addFlags(Intent.FLAG_RECEIVER_FOREGROUND),
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
      )
      context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
        setOnClickPendingIntent(
          android.R.id.background,
          PendingIntent.getActivity(
            context, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
          )
        )
      }
    }

  /**
   * The app may not be running. Being connected starts [LiveAudioService], and
   * the shared code, once started, answers the request to play.
   */
  private fun press(context: Context) {
    val app = context.applicationContext
    if (LivePlayer.words.on) return LivePlayer.get(app).pause("listener")
    (app as? ReactApplication)?.reactHost?.start()
    val waiting = goAsync()
    val service = SessionToken(app, ComponentName(app, LiveAudioService::class.java))
    val controller = MediaController.Builder(app, service).buildAsync()
    controller.addListener(
      { runCatching { controller.get().play() } }, ContextCompat.getMainExecutor(app)
    )
    // Long enough for the service to stand on its own.
    Handler(Looper.getMainLooper()).postDelayed({
      MediaController.releaseFuture(controller)
      waiting.finish()
    }, START_MS)
  }

  companion object {
    private const val PRESS = "org.liveradio.listener.PRESS"
    private const val START_MS = 8000L

    /** The app's language, chosen in the app: Telugu unless it says English. */
    private fun english(context: Context) =
      context.getSharedPreferences("live-audio", Context.MODE_PRIVATE)
        .getString("language", null) == "en"

    fun refresh(context: Context, now: WidgetWords) {
      val manager = AppWidgetManager.getInstance(context) ?: return
      for (widget in listOf(SmallRadioWidget(), WideRadioWidget())) {
        val ids = manager.getAppWidgetIds(ComponentName(context, widget.javaClass))
        if (ids.isNotEmpty()) manager.updateAppWidget(ids, widget.draw(context, now))
      }
    }
  }
}

class SmallRadioWidget : RadioWidget(R.layout.live_audio_widget_small)

class WideRadioWidget : RadioWidget(R.layout.live_audio_widget_wide)
