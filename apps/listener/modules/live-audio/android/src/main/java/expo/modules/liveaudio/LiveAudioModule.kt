package expo.modules.liveaudio

import android.content.ComponentName
import android.content.Context
import android.view.HapticFeedbackConstants
import androidx.core.os.bundleOf
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.launch

class LiveAudioModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  /** Being connected is what makes Android start [LiveAudioService]. */
  private var controller: ListenableFuture<MediaController>? = null

  private var volume: PhoneVolume? = null

  private val watcher = object : LivePlayer.Watcher {
    override fun changed(snapshot: Map<String, Any?>) =
      sendEvent("onChange", bundleOf(*snapshot.toList().toTypedArray()))

    override fun online() = sendEvent("onOnline", bundleOf())

    override fun asked() = sendEvent("onPlay", bundleOf())

    override fun voted(vote: String) = sendEvent("onVote", bundleOf("vote" to vote))

    override fun told(talk: Map<String, Any?>) =
      sendEvent("onTalk", bundleOf(*talk.toList().toTypedArray()))
  }

  private fun settings() = context.getSharedPreferences("live-audio", Context.MODE_PRIVATE)

  private fun player() = LivePlayer.get(context)

  private fun onMain(block: () -> Unit) {
    appContext.mainQueue.launch { block() }
  }

  override fun definition() = ModuleDefinition {
    Name("LiveAudio")
    Events("onChange", "onOnline", "onPlay", "onVote", "onVolume", "onTalk")

    OnCreate {
      volume = PhoneVolume(context.applicationContext) {
        volume?.let { sendEvent("onVolume", bundleOf("level" to it.level)) }
      }
      onMain {
        player().watcher = watcher
        controller = MediaController.Builder(
          context, SessionToken(context, ComponentName(context, LiveAudioService::class.java))
        ).buildAsync()
      }
    }

    OnDestroy {
      volume?.release()
      volume = null
      onMain {
        val player = LivePlayer.get(context)
        if (player.watcher === watcher) player.watcher = null
        controller?.let { MediaController.releaseFuture(it) }
        controller = null
      }
    }

    // Woken by the alarm and now looking at the app.
    OnActivityEntersForeground {
      val told = Push.pressed(appContext.currentActivity?.intent)
      onMain {
        player().looking = true
        if (told) player().start()
      }
    }
    OnNewIntent { intent -> if (Push.pressed(intent)) onMain { player().start() } }
    OnActivityEntersBackground { onMain { player().looking = false } }

    Function("alarmState") { if (Alarm.allowed(context)) "yes" else "no" }
    Function("allowAlarms") { Alarm.ask(context) }
    AsyncFunction("setAlarm") {
      Alarm.schedule(context)
      Alarm.allowed(context)
    }

    Function("playTalk") { id: String, url: String, title: String, hosts: String ->
      onMain { player().playTalk(id, url, title, hosts) }
    }
    Function("pauseTalk") { onMain { player().pauseTalk() } }
    Function("resumeTalk") { onMain { player().resumeTalk() } }
    Function("endTalk") { onMain { player().endTalk() } }

    Function("volume") { volume?.level ?: 0.0 }
    Function("setVolume") { level: Double -> volume?.level = level }
    Function("tap") {
      onMain {
        appContext.currentActivity?.window?.decorView
          ?.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
      }
    }

    Function("saved") { key: String -> settings().getString(key, null) }
    Function("save") { key: String, value: String ->
      settings().edit().putString(key, value).apply()
      if (key == "language") RadioWidget.refresh(context, LivePlayer.words)
    }

    Function("notify") { title: String, body: String -> Notices.show(context, title, body) }

    AsyncFunction("pushAddress") { promise: Promise ->
      Push.address(context) { promise.resolve(it) }
    }

    AsyncFunction("place") { _: Boolean, promise: Promise ->
      Whereabouts.find(context) { promise.resolve(it) }
    }

    AsyncFunction("current") {
      player().repeatRequest()
      player().snapshot()
    }.runOnQueue(Queues.MAIN)

    Function("play") { url: String -> onMain { player().play(url) } }
    Function("pause") { onMain { player().pause("listener") } }
    Function("reconnect") { url: String, connection: Int ->
      onMain { player().reconnect(url, connection) }
    }
    Function("setNowPlaying") { title: String, artist: String, show: String ->
      onMain { player().describe(title, artist, show) }
    }
    Function("setDetails") { details: CarDetails -> onMain { player().dress(details) } }
  }
}
