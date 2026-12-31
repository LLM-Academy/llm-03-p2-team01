package kr.ttobom.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.browser.customtabs.CustomTabsIntent
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.fitness.FitnessLocal
import com.google.android.gms.fitness.data.LocalDataType
import com.google.android.gms.fitness.data.LocalField
import com.google.android.gms.fitness.request.LocalDataReadRequest
import java.time.LocalDate
import java.time.ZoneId
import java.util.concurrent.TimeUnit

/**
 * 휴대전화가 센 걸음을 읽고 또봄을 Chrome 화면으로 연다.
 * 앱 안 화면(WebView)은 글을 소리로 읽지 못해 쓰지 않는다.
 * 걸음은 주소의 # 뒤에 붙인다. # 뒤는 서버로 가지 않아 걸음이 휴대전화 밖으로 나가지 않는다.
 */
class MainActivity : Activity() {
    private val seoul = ZoneId.of("Asia/Seoul")
    private val prefs by lazy { getSharedPreferences("steps", MODE_PRIVATE) }
    private var opened = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        start()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        start()
    }

    private fun start() {
        opened = false
        when {
            allowed() -> count()
            // 처음 한 번, 또는 '걸음 다시 보기'를 직접 누르셨을 때만 여쭌다
            !prefs.getBoolean("asked", false) || again() -> ask()
            else -> open(null)
        }
    }

    private fun again() = intent.data?.scheme == "ttobom"
    private fun allowed() = Build.VERSION.SDK_INT < 29 ||
        checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED

    private fun ask() {
        val dp = resources.displayMetrics.density
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding((24 * dp).toInt(), (48 * dp).toInt(), (24 * dp).toInt(), (48 * dp).toInt())
        }
        fun add(view: TextView, size: Float) {
            view.textSize = size
            view.setTextColor(Color.BLACK)
            view.minHeight = (64 * dp).toInt()
            box.addView(view, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = (20 * dp).toInt() })
        }
        add(TextView(this).apply { text = "오늘 몇 걸음 걸으셨는지 보여 드릴까요?" }, 28f)
        add(TextView(this).apply { text = "다음 화면에서 ‘허용’을 눌러 주세요. 화면을 꺼 두고 걸으셔도 세어 드려요. 걸음 수는 이 휴대전화에만 둬요." }, 22f)
        add(Button(this).apply {
            text = "네, 보여 주세요"
            setOnClickListener { requestPermissions(arrayOf(Manifest.permission.ACTIVITY_RECOGNITION), 1) }
        }, 24f)
        add(Button(this).apply {
            text = "다음에 할게요"
            setOnClickListener { answered(); open(null) }
        }, 24f)
        setContentView(ScrollView(this).apply { setBackgroundColor(Color.WHITE); fitsSystemWindows = true; isFillViewport = true; addView(box) })
    }

    private fun answered() = prefs.edit().putBoolean("asked", true).apply()

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, permissions, results)
        if (results.isEmpty()) return // 고르기 전에 닫힌 경우
        answered()
        if (allowed()) return count()
        if (again()) Toast.makeText(this, "휴대전화 설정에서 또봄의 ‘신체 활동’을 허용해 주세요.", Toast.LENGTH_LONG).show()
        open(null)
    }

    // 권한은 부르는 곳(start, onRequestPermissionsResult)에서 allowed()로 확인한다
    @SuppressLint("MissingPermission")
    private fun count() {
        // 걸음만 셀 때 필요한 Google Play 서비스 버전(LocalRecordingClient 문서). 21.2.0 라이브러리에는 이 상수가 없다.
        val min = 241_500_000
        if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(this, min) != ConnectionResult.SUCCESS) return open(null)
        // 걸음을 읽다가 멎어도 또봄은 열린다
        window.decorView.postDelayed({ open(null) }, 4000)
        val client = FitnessLocal.getLocalRecordingClient(this)
        // 이미 세고 있으면 아무 일도 하지 않는다. 앱이 꺼져 있어도 세고, 다시 켜도 이어진다.
        client.subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA).addOnSuccessListener {
            val today = LocalDate.now(seoul)
            val since = prefs.getString("since", null) ?: today.toString().also { prefs.edit().putString("since", it).apply() }
            val yesterday = today.minusDays(1)
            val request = LocalDataReadRequest.Builder()
                .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
                .bucketByTime(1, TimeUnit.DAYS)
                .setTimeRange(yesterday.atStartOfDay(seoul).toEpochSecond(), System.currentTimeMillis() / 1000, TimeUnit.SECONDS)
                .build()
            client.readData(request).addOnSuccessListener { response ->
                val days = response.buckets.mapNotNull { bucket ->
                    val points = bucket.dataSets.flatMap { it.dataPoints }
                    val day = java.time.Instant.ofEpochSecond(bucket.getStartTime(TimeUnit.SECONDS)).atZone(seoul).toLocalDate().toString()
                    // 기록이 없으면 0걸음이 아니라 아예 보내지 않는다
                    if (points.isEmpty()) null else "$day=${points.sumOf { it.getValue(LocalField.FIELD_STEPS).asInt() }}"
                }
                open((days + "at=${System.currentTimeMillis()}" + "since=$since").joinToString("&"))
            }.addOnFailureListener { open(null) }
        }.addOnFailureListener { open(null) }
    }

    private fun open(steps: String?) {
        if (opened || isFinishing) return
        opened = true
        val hash = listOfNotNull(steps, if (again()) "to=inbox" else null).joinToString("&")
        val url = Uri.parse("${BuildConfig.SITE}/steps.html#$hash")
        val tab = CustomTabsIntent.Builder().setShowTitle(true).build()
        // 말로 쓰기가 되는 Chrome을 먼저 쓰고, 없으면 기본 브라우저로 연다
        try {
            tab.intent.setPackage("com.android.chrome")
            tab.launchUrl(this, url)
        } catch (e: ActivityNotFoundException) {
            startActivity(Intent(Intent.ACTION_VIEW, url))
        }
        finish()
    }
}
