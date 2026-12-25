package expo.modules.liveaudio

import android.app.PendingIntent
import android.os.Bundle
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.CommandButton
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.LibraryResult
import androidx.media3.session.MediaConstants
import androidx.media3.session.MediaLibraryService
import androidx.media3.session.MediaSession
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionError
import androidx.media3.session.SessionResult
import com.facebook.react.ReactApplication
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture

/**
 * Keeps the sound and its lock screen controls alive outside the app, and is
 * what Android Auto shows in the car: one page with the song and the show.
 */
@OptIn(UnstableApi::class)
class LiveAudioService : MediaLibraryService() {
  private var session: MediaLibrarySession? = null
  private val player get() = LivePlayer.get(this)

  /** What the car's page and the thumbs show now. */
  private var page = emptyList<Any>()
  private var thumbs = emptyList<Any>()

  override fun onCreate() {
    super.onCreate()
    setMediaNotificationProvider(
      DefaultMediaNotificationProvider.Builder(this).build().apply {
        setSmallIcon(R.drawable.live_audio_icon)
      }
    )
    val builder = MediaLibrarySession.Builder(this, player, Library())
      .setMediaButtonPreferences(buttons())
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      builder.setSessionActivity(
        PendingIntent.getActivity(
          this, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
      )
    }
    session = builder.build()
    player.songChanged = ::refresh
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo) = session

  override fun onDestroy() {
    player.songChanged = null
    // The player outlives the service: the app may start it again.
    player.pause("listener")
    session?.release()
    session = null
    super.onDestroy()
  }

  private fun refresh() {
    val session = session ?: return
    val car = player.details
    val newThumbs = listOf(car.canVote, car.vote)
    if (newThumbs != thumbs) {
      thumbs = newThumbs
      session.setMediaButtonPreferences(buttons())
    }
    val newPage = listOf(player.metadata, car.show, car.host)
    if (newPage != page) {
      page = newPage
      session.notifyChildrenChanged(PAGE, pageItems().size, null)
    }
  }

  private fun buttons(): ImmutableList<CommandButton> {
    val car = player.details
    if (!car.canVote) return ImmutableList.of()
    fun button(icon: Int, vote: SessionCommand, name: String) =
      CommandButton.Builder(icon).setSessionCommand(vote).setDisplayName(name).build()
    return ImmutableList.of(
      button(
        if (car.vote == "down") CommandButton.ICON_THUMB_DOWN_FILLED
        else CommandButton.ICON_THUMB_DOWN_UNFILLED,
        DOWN, "Not for me"
      ),
      button(
        if (car.vote == "up") CommandButton.ICON_THUMB_UP_FILLED
        else CommandButton.ICON_THUMB_UP_UNFILLED,
        UP, "I like this"
      )
    )
  }

  private fun folder(id: String) = MediaItem.Builder()
    .setMediaId(id)
    .setMediaMetadata(
      MediaMetadata.Builder()
        .setTitle("TCafe Live")
        .setIsBrowsable(true)
        .setIsPlayable(false)
        .setMediaType(MediaMetadata.MEDIA_TYPE_FOLDER_RADIO_STATIONS)
        .setExtras(largePictures)
        .build()
    )
    .build()

  private val largePictures = Bundle().apply {
    putInt(
      MediaConstants.EXTRAS_KEY_CONTENT_STYLE_PLAYABLE,
      MediaConstants.EXTRAS_VALUE_CONTENT_STYLE_GRID_ITEM
    )
  }

  private fun pageItems(): List<MediaItem> {
    val song = player.metadata.buildUpon().setIsBrowsable(false).setIsPlayable(true).build()
    return listOf(MediaItem.Builder().setMediaId(STATION).setMediaMetadata(song).build())
  }

  /** The car can start the radio without the app ever being opened. */
  private fun startApp() {
    (application as? ReactApplication)?.reactHost?.start()
  }

  private inner class Library : MediaLibrarySession.Callback {
    override fun onConnect(
      session: MediaSession,
      controller: MediaSession.ControllerInfo
    ): MediaSession.ConnectionResult {
      if (controller.packageName != packageName) startApp()
      val commands = MediaSession.ConnectionResult.DEFAULT_SESSION_AND_LIBRARY_COMMANDS
        .buildUpon().add(UP).add(DOWN).build()
      return MediaSession.ConnectionResult.AcceptedResultBuilder(session)
        .setAvailableSessionCommands(commands)
        .setMediaButtonPreferences(buttons())
        .build()
    }

    override fun onCustomCommand(
      session: MediaSession,
      controller: MediaSession.ControllerInfo,
      customCommand: SessionCommand,
      args: Bundle
    ): ListenableFuture<SessionResult> {
      player.vote(if (customCommand == UP) "up" else "down")
      return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
    }

    override fun onGetLibraryRoot(
      session: MediaLibrarySession,
      browser: MediaSession.ControllerInfo,
      params: LibraryParams?
    ): ListenableFuture<LibraryResult<MediaItem>> = Futures.immediateFuture(
      LibraryResult.ofItem(
        folder(ROOT), LibraryParams.Builder().setExtras(largePictures).build()
      )
    )

    override fun onGetChildren(
      session: MediaLibrarySession,
      browser: MediaSession.ControllerInfo,
      parentId: String,
      page: Int,
      pageSize: Int,
      params: LibraryParams?
    ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> = Futures.immediateFuture(
      when (parentId) {
        // Android Auto makes a tab of every folder here and drops the rest.
        ROOT -> LibraryResult.ofItemList(listOf(folder(PAGE)), params)
        PAGE -> LibraryResult.ofItemList(pageItems(), params)
        else -> LibraryResult.ofError(SessionError.ERROR_BAD_VALUE)
      }
    )

    override fun onGetItem(
      session: MediaLibrarySession,
      browser: MediaSession.ControllerInfo,
      mediaId: String
    ): ListenableFuture<LibraryResult<MediaItem>> = Futures.immediateFuture(
      when (mediaId) {
        ROOT, PAGE -> LibraryResult.ofItem(folder(mediaId), null)
        STATION -> LibraryResult.ofItem(pageItems().first(), null)
        else -> LibraryResult.ofError(SessionError.ERROR_BAD_VALUE)
      }
    )

    // Whatever is asked for, also by voice, there is one station to play.
    override fun onSetMediaItems(
      mediaSession: MediaSession,
      controller: MediaSession.ControllerInfo,
      mediaItems: List<MediaItem>,
      startIndex: Int,
      startPositionMs: Long
    ) = station()

    override fun onPlaybackResumption(
      mediaSession: MediaSession,
      controller: MediaSession.ControllerInfo
    ) = station()

    private fun station(): ListenableFuture<MediaSession.MediaItemsWithStartPosition> =
      Futures.immediateFuture(
        MediaSession.MediaItemsWithStartPosition(pageItems(), 0, C.TIME_UNSET)
      )
  }

  private companion object {
    const val ROOT = "root"
    const val PAGE = "on-air"
    const val STATION = "live"
    val UP = SessionCommand("org.liveradio.listener.UP", Bundle.EMPTY)
    val DOWN = SessionCommand("org.liveradio.listener.DOWN", Bundle.EMPTY)
  }
}
