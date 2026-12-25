package expo.modules.liveaudio

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.ByteArrayOutputStream
import java.net.URL

/** What the shared code knows about the programme; src/car.ts fills it in. */
class CarDetails : Record {
  @Field var show: String = ""
  @Field var host: String = ""
  /** "up", "down" or empty. */
  @Field var vote: String = ""
  @Field var canVote: Boolean = false
  @Field var talking: Boolean = false
  /** Two colours, from top to hills. */
  @Field var sky: List<String> = emptyList()
  /** The app's own pictures. */
  @Field var sun: String = ""
  @Field var ground: String = ""
  @Field var chai: String = ""
  @Field var faces: List<String> = emptyList()

  val pictureKey get() = listOf(sun, ground, chai) + faces
}

/**
 * Draws Singing chai with the hosts of the show in front of the listener's
 * sky. Sizes are parts of the square. The iPhone twin is CarPicture.swift.
 */
class CarPicture(private val context: Context) {
  private val smooth = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

  fun draw(car: CarDetails): ByteArray? {
    val sun = load(car.sun) ?: return null
    val ground = load(car.ground) ?: return null
    val chai = load(car.chai) ?: return null
    val faces = car.faces.mapNotNull(::load)
    return picture {
      if (car.sky.size == 2) {
        val sky = Paint()
        sky.shader = LinearGradient(
          0f, 0f, 0f, SIDE * 0.7f,
          Color.parseColor(car.sky[0]), Color.parseColor(car.sky[1]), Shader.TileMode.CLAMP
        )
        drawRect(0f, 0f, SIDE, SIDE, sky)
      }
      put(sun, 0.5f, 0.3f, if (faces.isEmpty()) 0.5f else 0.42f)
      put(ground, 0.5f, 0.684f, 1.25f)
      when (faces.size) {
        0 -> put(chai, 0.5f, 0.55f, 0.68f)
        1 -> {
          round(faces[0], 0.36f, 0.36f, 0.54f)
          put(chai, 0.72f, 0.7f, 0.42f)
        }
        else -> {
          round(faces[0], 0.27f, 0.31f, 0.4f)
          round(faces[1], 0.73f, 0.31f, 0.4f)
          put(chai, 0.5f, 0.7f, 0.44f)
        }
      }
    }
  }

  private fun picture(draw: Canvas.() -> Unit): ByteArray {
    val bitmap = Bitmap.createBitmap(SIDE.toInt(), SIDE.toInt(), Bitmap.Config.ARGB_8888)
    Canvas(bitmap).draw()
    return ByteArrayOutputStream().use {
      bitmap.compress(Bitmap.CompressFormat.JPEG, 88, it)
      bitmap.recycle()
      it.toByteArray()
    }
  }

  /** In the finished app a picture is a resource; Metro has it at an address. */
  private fun load(name: String): Bitmap? = runCatching {
    if (name.startsWith("http")) {
      URL(name).openStream().use { BitmapFactory.decodeStream(it) }
    } else {
      val id = context.resources.getIdentifier(name, "drawable", context.packageName)
      val asIs = BitmapFactory.Options().apply { inScaled = false }
      if (id == 0) null else BitmapFactory.decodeResource(context.resources, id, asIs)
    }
  }.getOrNull()

  private fun Canvas.put(image: Bitmap, x: Float, y: Float, width: Float) {
    val wide = width * SIDE
    val high = wide * image.height / image.width
    val left = x * SIDE - wide / 2
    val top = y * SIDE - high / 2
    drawBitmap(image, null, RectF(left, top, left + wide, top + high), smooth)
  }

  private fun Canvas.round(image: Bitmap, x: Float, y: Float, width: Float) {
    val radius = width * SIDE / 2
    val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#fffaf4") }
    drawCircle(x * SIDE, y * SIDE, radius + SIDE * 0.015f, ring)
    save()
    clipPath(Path().apply { addCircle(x * SIDE, y * SIDE, radius, Path.Direction.CW) })
    put(image, x, y, width)
    restore()
  }

  private companion object {
    const val SIDE = 512f
  }
}
