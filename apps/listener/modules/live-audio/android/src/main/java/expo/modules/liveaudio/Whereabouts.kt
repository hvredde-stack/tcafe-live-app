package expo.modules.liveaudio

import android.annotation.SuppressLint
import android.content.Context
import android.location.Address
import android.location.Geocoder
import android.location.Location
import android.location.LocationManager
import android.os.Build
import java.io.IOException
import java.util.Locale
import kotlin.concurrent.thread

/** Roughly where the phone is, once, and the name of the city. */
object Whereabouts {
  // The app asks for the permission first; without it Android throws.
  @SuppressLint("MissingPermission")
  fun find(context: Context, answer: (Map<String, Any?>?) -> Unit) {
    val found = { at: Location? -> if (at == null) answer(null) else name(context, at, answer) }
    try {
      val manager = context.getSystemService(LocationManager::class.java)
      val provider = LocationManager.NETWORK_PROVIDER
      if (provider !in manager.getProviders(true)) return answer(null)
      // Android gives up by itself after about half a minute.
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
        manager.getCurrentLocation(provider, null, context.mainExecutor) { found(it) }
      else found(manager.getLastKnownLocation(provider))
    } catch (_: SecurityException) {
      answer(null)
    }
  }

  private fun name(context: Context, at: Location, answer: (Map<String, Any?>?) -> Unit) {
    val say = { found: Address? ->
      answer(
        mapOf(
          "lat" to at.latitude,
          "lon" to at.longitude,
          "city" to (found?.locality ?: found?.subAdminArea ?: found?.adminArea),
          "region" to found?.adminArea,
          "country" to found?.countryCode
        )
      )
    }
    if (!Geocoder.isPresent()) return say(null)
    val geocoder = Geocoder(context, Locale.ENGLISH)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU)
      geocoder.getFromLocation(at.latitude, at.longitude, 1, object : Geocoder.GeocodeListener {
        override fun onGeocode(addresses: MutableList<Address>) = say(addresses.firstOrNull())

        override fun onError(errorMessage: String?) = say(null)
      })
    // Before Android 13 it asks the internet and waits, so not on this thread.
    else thread {
      val found = try {
        @Suppress("DEPRECATION")
        geocoder.getFromLocation(at.latitude, at.longitude, 1)?.firstOrNull()
      } catch (_: IOException) {
        null
      }
      say(found)
    }
  }
}
