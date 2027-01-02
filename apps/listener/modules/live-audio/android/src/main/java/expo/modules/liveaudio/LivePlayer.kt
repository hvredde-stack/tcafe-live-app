package expo.modules.liveaudio

import android.content.ComponentName
import android.content.Context
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.Uri
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import androidx.annotation.OptIn
import androidx.media.AudioAttributesCompat
import androidx.media.AudioFocusRequestCompat
import androidx.media.AudioManagerCompat
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.SimpleBasePlayer
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.ProgressiveMediaSource
import androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import java.util.concurrent.Executors

/**
 * One live stream. Pausing drops the connection and playing opens a new one,
 * so the listener always hears the station as it is now. The lock screen,
 * headset buttons and the app all end up in [play] and [pause] here.
 *
 * It reports what happens but does not decide when to retry: that is the
 * shared policy in src/radio.ts. While sound is wanted it reports at least
 * once a second, also with the screen locked.
 *
 * Use on the main thread only.
 */
@OptIn(UnstableApi::class)
class LivePlayer private constructor(private val context: Context) :
  SimpleBasePlayer(Looper.getMainLooper()) {

  interface Watcher {
    fun changed(snapshot: Map<String, Any?>)
    fun online()
    /** Play was pressed in the car before the app knew the stream. */
    fun asked()
    /** A thumb, pressed in the car or on the lock screen. */
    fun voted(vote: String)
    /** How far a talk is that the listener hears again. */
    fun told(talk: Map<String, Any?>)
  }

  /** A talk of the RJs, heard again while the radio waits. */
  private class Talk(val id: String, val metadata: MediaMetadata) {
    /** A call has the speaker; the talk goes on after it. */
    var held = false
  }

  var watcher: Watcher? = null

  /** The car's page follows the song and the thumbs. */
  var songChanged: (() -> Unit)? = null
  var details = CarDetails()
    private set

  private var url: String? = null
  private var wanted = false
  /** Play was pressed outside the app before it knew the stream. */
  private var requested = false
  private var interrupted = false
  private var failed = false
  private var dismissed = false
  private var pausedBy: String? = null
  private var connection = 0
  private var artwork: ByteArray =
    context.resources.openRawResource(R.raw.live_audio_artwork).use { it.readBytes() }
  var metadata: MediaMetadata = describing("TCafe Live", "", "Telugu Radio")
    private set
  private val painter = Executors.newSingleThreadExecutor()

  private val handler = Handler(Looper.getMainLooper())
  private val report = Runnable { publish() }

  /** How far the sound has come in: 0 is silent, 1 the phone's own volume. */
  private var share = 1f
  private var fading: Runnable? = null

  private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  private val focusRequest = AudioFocusRequestCompat.Builder(AudioManagerCompat.AUDIOFOCUS_GAIN)
    .setAudioAttributes(
      AudioAttributesCompat.Builder()
        .setUsage(AudioAttributesCompat.USAGE_MEDIA)
        .setContentType(AudioAttributesCompat.CONTENT_TYPE_MUSIC)
        .build()
    )
    .setOnAudioFocusChangeListener({ focusChanged(it) }, handler)
    .build()

  // ExoPlayer lets the phone sleep between connections; a locked phone must
  // stay awake long enough to reconnect.
  private val wakeLock = (context.getSystemService(Context.POWER_SERVICE) as PowerManager)
    .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "TCafeLive:reconnect")
    .apply { setReferenceCounted(false) }

  private val exo = ExoPlayer.Builder(context)
    .setAudioAttributes(RADIO_SOUND, false)
    .setHandleAudioBecomingNoisy(true)
    .setWakeMode(C.WAKE_MODE_NETWORK)
    .build()

  private var talk: Talk? = null
  /** Plays the talks; the radio's own player keeps to the live stream. */
  private val teller by lazy {
    ExoPlayer.Builder(context)
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(C.USAGE_MEDIA)
          .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH)
          .build(),
        false
      )
      .setHandleAudioBecomingNoisy(true)
      .setWakeMode(C.WAKE_MODE_NETWORK)
      .build()
      .apply { addListener(TalkListener()) }
  }
  private val reportTalk = Runnable { tell() }

  /** From the alarm until the listener looks at the app or pauses. */
  private var waking = false
  /** The phone's own alarm sound, for a morning without internet. */
  private var ringtone: Ringtone? = null
  private val ringInstead = Runnable { ringWithoutRadio() }
  private val ringNoMore = Runnable { stopRinging() }
  /** Being connected makes Android start the service, with the app closed. */
  private var controller: ListenableFuture<MediaController>? = null

  private val streams = ProgressiveMediaSource.Factory(
    DefaultHttpDataSource.Factory()
      .setUserAgent("TCafeLive-Android")
      .setConnectTimeoutMs(8000)
      .setReadTimeoutMs(8000)
  ).setLoadErrorHandlingPolicy(DefaultLoadErrorHandlingPolicy(0))

  init {
    exo.addListener(object : Player.Listener {
      override fun onPlayerError(error: PlaybackException) = lost()

      override fun onPlaybackStateChanged(playbackState: Int) {
        // A live stream has no end: the server closed the connection.
        if (playbackState == Player.STATE_ENDED) lost() else publish()
      }

      override fun onIsPlayingChanged(isPlaying: Boolean) {
        if (isPlaying) {
          wakeLock.release()
          stopRinging()
        }
        publish()
      }

      override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
        if (reason == Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_BECOMING_NOISY) {
          pause("headphones")
        }
      }
    })
    (context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager)
      .registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
          handler.post { watcher?.online() }
        }
      })
  }

  /** Play, pressed on the lock screen, in the car or on a notification. */
  fun start() {
    if (wanted) return
    url?.let { return play(it) }
    requested = true
    dismissed = false
    pausedBy = null
    watcher?.asked()
    publish()
  }

  /** The app has just started and may have missed the request. */
  fun repeatRequest() {
    if (requested) handler.post { watcher?.asked() }
  }

  fun vote(vote: String) {
    watcher?.voted(vote)
  }

  /** The alarm rings: the radio comes in slowly, as loud as alarms are. */
  fun wake(kept: String?) {
    // Whoever is on the phone is awake.
    if (audioManager.mode != AudioManager.MODE_NORMAL) return
    val stream = url ?: kept
    if (looking && stream != null) {
      if (!wanted) play(stream)
      return makeHeard()
    }
    waking = true
    if (stream == null) return ringWithoutRadio()
    exo.setAudioAttributes(ALARM_SOUND, false)
    if (controller == null) {
      val service = SessionToken(context, ComponentName(context, LiveAudioService::class.java))
      controller = MediaController.Builder(context, service).buildAsync()
    }
    handler.postDelayed(ringInstead, RING_INSTEAD_MS)
    if (wanted && exo.isPlaying) return
    begin(stream)
    open()
    askForSpeaker(SPEAKER_TRIES)
  }

  /**
   * Android gives the speaker to a closed app only once its service runs, and
   * the service starts because the radio plays. So an alarm plays first and
   * asks afterwards; it rings also when another app does not let go.
   */
  private fun askForSpeaker(tries: Int) {
    if (!waking || !wanted || tries == 0 || hasSpeaker()) return
    handler.postDelayed({ askForSpeaker(tries - 1) }, 500)
  }

  private fun ringWithoutRadio() {
    if (!waking || exo.isPlaying) return
    val sound = RingtoneManager.getActualDefaultRingtoneUri(context, RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
    ringtone = RingtoneManager.getRingtone(context, sound)?.apply {
      audioAttributes = android.media.AudioAttributes.Builder()
        .setUsage(android.media.AudioAttributes.USAGE_ALARM)
        .build()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) isLooping = true
      play()
    }
    handler.postDelayed(ringNoMore, RING_MS)
  }

  private fun stopRinging() {
    handler.removeCallbacks(ringInstead)
    handler.removeCallbacks(ringNoMore)
    ringtone?.stop()
    ringtone = null
  }

  /** The app is on the screen. */
  var looking = false
    set(value) {
      field = value
      if (!value || !waking) return
      // From here on it is the radio as always.
      stopRinging()
      ordinary()
      makeHeard()
    }

  private fun makeHeard() {
    // At night the volume for music may be all the way down.
    val most = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
    if (wanted && audioManager.getStreamVolume(AudioManager.STREAM_MUSIC) < most * 0.3) {
      // Do Not Disturb can forbid it.
      runCatching {
        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, (most * 0.3).toInt(), 0)
      }
    }
  }

  private fun ordinary() {
    waking = false
    exo.setAudioAttributes(RADIO_SOUND, false)
    controller?.let { MediaController.releaseFuture(it) }
    controller = null
  }

  fun playTalk(id: String, address: String, title: String, hosts: String) {
    talk = Talk(id, describing(title, hosts, "Telugu Radio"))
    if (wanted && !interrupted) {
      // As in a call: the radio comes back by itself when the talk is over.
      interrupted = true
      close()
    }
    dismissed = false
    if (!hasSpeaker()) return finishTalk("failed")
    teller.setMediaItem(MediaItem.fromUri(address))
    teller.prepare()
    teller.playWhenReady = true
    publish()
    tell()
  }

  fun pauseTalk() {
    talk?.held = false
    teller.playWhenReady = false
  }

  fun resumeTalk() {
    if (talk != null && hasSpeaker()) teller.playWhenReady = true
  }

  /** Back to the radio, or to silence if that is where it began. */
  fun endTalk() {
    if (talk != null) finishTalk("ended")
  }

  private fun hasSpeaker() =
    AudioManagerCompat.requestAudioFocus(audioManager, focusRequest) ==
      AudioManager.AUDIOFOCUS_REQUEST_GRANTED

  private fun finishTalk(phase: String) {
    dropTalk(phase)
    if (wanted && interrupted) {
      if (hasSpeaker()) {
        interrupted = false
        open()
      } else {
        pause("other-app")
      }
    } else if (!wanted) {
      AudioManagerCompat.abandonAudioFocusRequest(audioManager, focusRequest)
    }
    publish()
  }

  private fun finishSilently() {
    AudioManagerCompat.abandonAudioFocusRequest(audioManager, focusRequest)
    publish()
  }

  private fun dropTalk(phase: String) {
    val last = talk ?: return
    val at = teller.currentPosition
    handler.removeCallbacks(reportTalk)
    talk = null
    teller.stop()
    teller.clearMediaItems()
    watcher?.told(
      mapOf(
        "id" to last.id, "phase" to phase,
        "positionMs" to at.toDouble(), "durationMs" to 0.0
      )
    )
  }

  private fun tell() {
    handler.removeCallbacks(reportTalk)
    val now = talk ?: return
    watcher?.told(
      mapOf(
        "id" to now.id,
        "phase" to when {
          !teller.playWhenReady -> "paused"
          teller.isPlaying -> "playing"
          else -> "loading"
        },
        "positionMs" to teller.currentPosition.toDouble(),
        "durationMs" to maxOf(0L, teller.duration).toDouble()
      )
    )
    if (teller.isPlaying) handler.postDelayed(reportTalk, 1000)
  }

  private inner class TalkListener : Player.Listener {
    override fun onPlayerError(error: PlaybackException) {
      if (talk != null) finishTalk("failed")
    }

    override fun onPlaybackStateChanged(playbackState: Int) {
      if (talk == null) return
      if (playbackState == Player.STATE_ENDED) return finishTalk("ended")
      invalidateState()
      tell()
    }

    override fun onIsPlayingChanged(isPlaying: Boolean) {
      invalidateState()
      tell()
    }

    override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
      invalidateState()
      tell()
    }
  }

  fun play(streamUrl: String) {
    begin(streamUrl)
    if (hasSpeaker()) open() else pause("other-app")
  }

  private fun begin(streamUrl: String) {
    dropTalk("ended")
    url = streamUrl
    wanted = true
    requested = false
    interrupted = false
    dismissed = false
    pausedBy = null
  }

  fun pause(by: String) {
    val talked = talk != null
    dropTalk("ended")
    stopRinging()
    if (!wanted && !requested && pausedBy != null) {
      if (talked) finishSilently()
      return
    }
    wanted = false
    requested = false
    interrupted = false
    pausedBy = by
    // Only a pause the listener asked for goes out softly.
    if (by == "listener" && exo.isPlaying) fadeTo(0f, FADE_OUT_MS) { quiet() } else quiet()
    publish()
  }

  private fun quiet() {
    close()
    wakeLock.release()
    AudioManagerCompat.abandonAudioFocusRequest(audioManager, focusRequest)
    if (waking) ordinary()
  }

  private fun fadeTo(target: Float, lasts: Long, done: () -> Unit = {}) {
    stopFade()
    val from = share
    val began = SystemClock.uptimeMillis()
    val step = object : Runnable {
      override fun run() {
        val part = minOf(1f, (SystemClock.uptimeMillis() - began) / lasts.toFloat())
        soundAt(from + (target - from) * part)
        if (part < 1f) {
          handler.postDelayed(this, FADE_STEP_MS)
        } else {
          fading = null
          done()
        }
      }
    }
    fading = step
    step.run()
  }

  private fun stopFade() {
    fading?.let { handler.removeCallbacks(it) }
    fading = null
  }

  private fun soundAt(next: Float) {
    share = next
    // Ears hear steps of loudness, not of strength.
    exo.volume = next * next
  }

  fun reconnect(streamUrl: String, fromConnection: Int) {
    if (!wanted || interrupted || fromConnection != connection) return
    url = streamUrl
    open()
  }

  fun describe(title: String, artist: String, show: String) {
    metadata = describing(title, artist, show)
    invalidateState()
    tellWidgets()
    songChanged?.invoke()
  }

  private fun describing(title: String, artist: String, show: String): MediaMetadata =
    MediaMetadata.Builder()
      .setTitle(title)
      .setArtist(artist.ifEmpty { show })
      // Without a singer the show already has the second line.
      .setAlbumTitle(if (artist.isEmpty()) "TCafe Live" else show)
      .setStation("TCafe Live")
      .setMediaType(MediaMetadata.MEDIA_TYPE_RADIO_STATION)
      .setArtworkData(artwork, MediaMetadata.PICTURE_TYPE_FRONT_COVER)
      .build()

  fun dress(next: CarDetails) {
    val repaint = next.pictureKey != details.pictureKey
    details = next
    tellWidgets()
    songChanged?.invoke()
    if (!repaint) return
    painter.execute {
      val picture = CarPicture(context).draw(next) ?: return@execute
      handler.post {
        // The show may have changed again meanwhile.
        if (details.pictureKey != next.pictureKey) return@post
        artwork = picture
        metadata = metadata.buildUpon()
          .setArtworkData(picture, MediaMetadata.PICTURE_TYPE_FRONT_COVER)
          .build()
        invalidateState()
        songChanged?.invoke()
      }
    }
  }

  fun snapshot(): Map<String, Any?> = mapOf(
    "wanted" to wanted,
    "interrupted" to interrupted,
    "connection" to connection,
    "phase" to when {
      failed -> "failed"
      exo.isPlaying -> "playing"
      exo.playbackState == Player.STATE_IDLE -> "idle"
      else -> "buffering"
    },
    "positionMs" to exo.currentPosition.toDouble(),
    "pausedBy" to pausedBy
  )

  private fun open() {
    connection++
    failed = false
    wakeLock.acquire(RECONNECT_AWAKE_MS)
    val join = Uri.parse(url).buildUpon()
      .appendQueryParameter("join", System.currentTimeMillis().toString())
      .build()
    stopFade()
    soundAt(0f)
    exo.setMediaSource(streams.createMediaSource(MediaItem.fromUri(join)))
    exo.prepare()
    exo.playWhenReady = true
    publish()
  }

  private fun close() {
    stopFade()
    failed = false
    exo.playWhenReady = false
    exo.stop()
    exo.clearMediaItems()
  }

  private fun lost() {
    if (!wanted || interrupted) return
    failed = true
    wakeLock.acquire(RECONNECT_AWAKE_MS)
    publish()
  }

  private fun focusChanged(change: Int) {
    if (talk != null && talkFocusChanged(change)) return
    when (change) {
      AudioManager.AUDIOFOCUS_LOSS -> if (wanted) pause("other-app")
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT,
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> if (wanted && !interrupted) {
        interrupted = true
        close()
        publish()
      }
      AudioManager.AUDIOFOCUS_GAIN -> if (wanted && interrupted) {
        interrupted = false
        open()
      }
    }
  }

  /** True when the radio has nothing to do with it. */
  private fun talkFocusChanged(change: Int): Boolean {
    val now = talk ?: return false
    when (change) {
      // Another app plays now: the talk waits for the listener, the radio ends.
      AudioManager.AUDIOFOCUS_LOSS -> {
        pauseTalk()
        if (wanted) {
          wanted = false
          interrupted = false
          pausedBy = "other-app"
          publish()
        }
      }
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT,
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> if (teller.playWhenReady) {
        pauseTalk()
        now.held = true
      }
      AudioManager.AUDIOFOCUS_GAIN -> if (now.held) {
        now.held = false
        teller.playWhenReady = true
      }
    }
    return true
  }

  private fun publish() {
    handler.removeCallbacks(report)
    if (wanted && exo.isPlaying && share < 1f && fading == null)
      fadeTo(1f, if (waking) WAKE_MS else FADE_IN_MS)
    invalidateState()
    tellWidgets()
    watcher?.changed(snapshot())
    if (requested || (wanted && !interrupted)) {
      handler.postDelayed(report, if (exo.currentPosition < 1000) 250 else 1000)
    }
  }

  /** Only when the words change: this is called every second. */
  private fun tellWidgets() {
    val on = wanted || requested
    // The first name is only the station's, until the app has read the song.
    val known = on && url != null
    val now = WidgetWords(
      on,
      if (known) metadata.title?.toString() else null,
      if (known) details.show.ifEmpty { metadata.artist?.toString() } else null
    )
    if (now == words) return
    words = now
    RadioWidget.refresh(context, now)
  }

  // What the lock screen and notification see. It stays "buffering" between
  // connections, so Android keeps the service alive while we reconnect.
  override fun getState(): State {
    val state = State.Builder()
      .setAvailableCommands(COMMANDS)
      .setPlayWhenReady(wanted || requested, Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST)
    if (dismissed) return state.setPlaybackState(Player.STATE_IDLE).build()
    talk?.let { return talkState(state, it) }
    return state
      .setPlaylist(
        listOf(
          MediaItemData.Builder("live")
            .setMediaItem(MediaItem.Builder().setMediaId("live").setMediaMetadata(metadata).build())
            .setMediaMetadata(metadata)
            .setIsDynamic(true)
            .setLiveConfiguration(MediaItem.LiveConfiguration.UNSET)
            .build()
        )
      )
      .setPlaybackState(
        when {
          requested -> Player.STATE_BUFFERING
          // Nothing was played yet: no notification either.
          url == null -> Player.STATE_IDLE
          !wanted || interrupted || exo.isPlaying -> Player.STATE_READY
          else -> Player.STATE_BUFFERING
        }
      )
      .setPlaybackSuppressionReason(
        if (interrupted) Player.PLAYBACK_SUPPRESSION_REASON_TRANSIENT_AUDIO_FOCUS_LOSS
        else Player.PLAYBACK_SUPPRESSION_REASON_NONE
      )
      .build()
  }

  private fun talkState(state: State.Builder, talk: Talk): State {
    val at = teller.currentPosition
    return state
      .setPlayWhenReady(teller.playWhenReady, Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST)
      .setPlaylist(
        listOf(
          MediaItemData.Builder(talk.id)
            .setMediaItem(
              MediaItem.Builder().setMediaId(talk.id).setMediaMetadata(talk.metadata).build()
            )
            .setMediaMetadata(talk.metadata)
            .setDurationUs(if (teller.duration > 0) teller.duration * 1000 else C.TIME_UNSET)
            .build()
        )
      )
      .setContentPositionMs(
        if (teller.isPlaying) PositionSupplier.getExtrapolating(at, 1f)
        else PositionSupplier.getConstant(at)
      )
      .setPlaybackState(
        if (teller.isPlaying || !teller.playWhenReady) Player.STATE_READY
        else Player.STATE_BUFFERING
      )
      .build()
  }

  override fun handleSetPlayWhenReady(playWhenReady: Boolean): ListenableFuture<*> {
    if (talk != null) {
      if (playWhenReady) resumeTalk() else pauseTalk()
    } else if (playWhenReady) start() else pause("listener")
    return Futures.immediateVoidFuture()
  }

  // A tap in the car chooses the station, prepares and plays. There is only one
  // station, so playing is all that matters.
  override fun handleSetMediaItems(
    mediaItems: List<MediaItem>, startIndex: Int, startPositionMs: Long
  ): ListenableFuture<*> {
    dismissed = false
    return Futures.immediateVoidFuture()
  }

  override fun handlePrepare(): ListenableFuture<*> = Futures.immediateVoidFuture()

  override fun handleStop(): ListenableFuture<*> {
    pause("listener")
    dismissed = true
    return Futures.immediateVoidFuture()
  }

  companion object {
    private const val RECONNECT_AWAKE_MS = 10 * 60 * 1000L
    private const val FADE_IN_MS = 450L
    private const val FADE_OUT_MS = 220L
    private const val FADE_STEP_MS = 16L
    private const val WAKE_MS = 15_000L
    private const val RING_INSTEAD_MS = 40_000L
    private const val RING_MS = 10 * 60 * 1000L
    private const val SPEAKER_TRIES = 20
    private val RADIO_SOUND = AudioAttributes.Builder()
      .setUsage(C.USAGE_MEDIA)
      .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
      .build()
    /** Heard in silent mode too, as loud as the phone's alarms. */
    private val ALARM_SOUND = AudioAttributes.Builder()
      .setUsage(C.USAGE_ALARM)
      .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
      .build()
    private val COMMANDS = Player.Commands.Builder()
      .addAll(
        Player.COMMAND_PLAY_PAUSE,
        Player.COMMAND_PREPARE,
        Player.COMMAND_SET_MEDIA_ITEM,
        Player.COMMAND_STOP,
        Player.COMMAND_GET_CURRENT_MEDIA_ITEM,
        Player.COMMAND_GET_TIMELINE,
        Player.COMMAND_GET_METADATA
      )
      .build()

    /** What the home screen shows. A new process has not played anything. */
    var words = WidgetWords(false, null, null)
      private set

    private var instance: LivePlayer? = null

    /** The app and the background service share one player. */
    fun get(context: Context): LivePlayer =
      instance ?: LivePlayer(context.applicationContext).also { instance = it }
  }
}
