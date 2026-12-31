plugins { id("com.android.application") }

android {
    namespace = "kr.ttobom.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "kr.ttobom.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1"
        // 다른 서버로 시험할 때: gradlew assembleDebug -PttobomUrl=https://주소
        val site = providers.gradleProperty("ttobomUrl").getOrElse("https://busan-ttobom.vercel.app")
        buildConfigField("String", "SITE", "\"$site\"")
    }
    buildFeatures { buildConfig = true }
}

dependencies {
    implementation("androidx.browser:browser:1.10.0")
    implementation("com.google.android.gms:play-services-fitness:21.2.0")
}
