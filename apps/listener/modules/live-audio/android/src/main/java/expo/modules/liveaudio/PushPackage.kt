package expo.modules.liveaudio

import android.app.Activity
import android.content.Context
import android.content.Intent
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/**
 * When Android has closed the app behind the listener's back, it opens the old
 * screen again and tells it about the pressed notification before the radio's
 * code runs. Kept in the activity, [LiveAudioModule] finds it there.
 */
class PushPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context) =
    listOf(object : ReactActivityLifecycleListener {
      override fun onNewIntent(intent: Intent?): Boolean {
        (activityContext as? Activity)?.intent = intent
        return false
      }
    })
}
