package expo.modules.liveaudio

import android.content.Context
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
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
    .setAudioAttributes(
      AudioAttributes.Builder()
        .setUsage(C.USAGE_MEDIA)
        .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
        .build(),
      false
    )
    .setHandleAudioBecomingNoisy(true)
    .setWakeMode(C.WAKE_MODE_NETWORK)
    .build()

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
        if (isPlaying) wakeLock.release()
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

  /** Play, pressed on the lock screen or in the car. */
  private fun start() {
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

  fun play(streamUrl: String) {
    url = streamUrl
    wanted = true
    requested = false
    interrupted = false
    dismissed = false
    pausedBy = null
    when (AudioManagerCompat.requestAudioFocus(audioManager, focusRequest)) {
      AudioManager.AUDIOFOCUS_REQUEST_GRANTED -> open()
      else -> pause("other-app")
    }
  }

  fun pause(by: String) {
    if (!wanted && !requested && pausedBy != null) return
    wanted = false
    requested = false
    interrupted = false
    pausedBy = by
    close()
    wakeLock.release()
    AudioManagerCompat.abandonAudioFocusRequest(audioManager, focusRequest)
    publish()
  }

  fun reconnect(streamUrl: String, fromConnection: Int) {
    if (!wanted || interrupted || fromConnection != connection) return
    url = streamUrl
    open()
  }

  fun describe(title: String, artist: String, show: String) {
    metadata = describing(title, artist, show)
    invalidateState()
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
    exo.setMediaSource(streams.createMediaSource(MediaItem.fromUri(join)))
    exo.prepare()
    exo.playWhenReady = true
    publish()
  }

  private fun close() {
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

  private fun publish() {
    handler.removeCallbacks(report)
    invalidateState()
    watcher?.changed(snapshot())
    if (requested || (wanted && !interrupted)) {
      handler.postDelayed(report, if (exo.currentPosition < 1000) 250 else 1000)
    }
  }

  // What the lock screen and notification see. It stays "buffering" between
  // connections, so Android keeps the service alive while we reconnect.
  override fun getState(): State {
    val state = State.Builder()
      .setAvailableCommands(COMMANDS)
      .setPlayWhenReady(wanted || requested, Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST)
    if (dismissed) return state.setPlaybackState(Player.STATE_IDLE).build()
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

  override fun handleSetPlayWhenReady(playWhenReady: Boolean): ListenableFuture<*> {
    if (playWhenReady) start() else pause("listener")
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

    private var instance: LivePlayer? = null

    /** The app and the background service share one player. */
    fun get(context: Context): LivePlayer =
      instance ?: LivePlayer(context.applicationContext).also { instance = it }
  }
}
