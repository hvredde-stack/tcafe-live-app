package expo.modules.liveaudio

import android.content.Context
import android.content.Intent
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/** What the station sends through Google, also while the app is closed. */
object Push {
  /** In the intent of a notification from Google, which shows it by itself. */
  private const val FROM_GOOGLE = "google.message_id"

  /** Where Google brings a notification to this phone; "" without one. */
  fun address(context: Context, answer: (String) -> Unit) {
    // An app built without plugins/android-push.cjs's file has no such place.
    if (FirebaseApp.getApps(context).isEmpty()) return answer("")
    // Google shows nothing of its own without this.
    Notices.open(context, Notices.SHOWS)
    FirebaseMessaging.getInstance().token.addOnCompleteListener {
      answer(if (it.isSuccessful) it.result.orEmpty() else "")
    }
  }

  /** Whether a pressed notification opened the app; each counts once. */
  fun pressed(intent: Intent?): Boolean {
    if (intent == null) return false
    // Opened again from the list of apps, Android repeats the old intent.
    val old = intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
    val told = intent.hasExtra(FROM_GOOGLE) || intent.hasExtra(Notices.LISTEN)
    intent.removeExtra(FROM_GOOGLE)
    intent.removeExtra(Notices.LISTEN)
    return told && !old
  }
}

/** While the app is open Google leaves the showing to the app. */
class PushService : FirebaseMessagingService() {
  override fun onMessageReceived(message: RemoteMessage) {
    val note = message.notification ?: return
    Notices.show(this, note.title.orEmpty(), note.body.orEmpty(), Notices.SHOWS)
  }
}
