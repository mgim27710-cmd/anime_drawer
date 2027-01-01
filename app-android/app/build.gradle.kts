plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.mgim27710cmd.anime_drawer"
    compileSdk {
        version = release(37) { minorApiLevel = 2 }
    }

    defaultConfig {
        applicationId = "com.mgim27710cmd.anime_drawer"
        minSdk = 26
        // 37 부터는 같은 Wi-Fi 의 PC 서버에 접속할 때 별도 권한이 필요해서 36 으로 둔다.
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    buildTypes {
        debug {
            // 무선 디버깅으로 `adb reverse tcp:3000 tcp:3000` 을 하면 폰의 localhost 가 PC 서버로 이어진다.
            buildConfigField("String", "SERVER_URL", "\"http://localhost:3000\"")
        }
        release {
            // 배포할 때: ./gradlew assembleRelease -PserverUrl=https://...
            val url = providers.gradleProperty("serverUrl").getOrElse("")
            buildConfigField("String", "SERVER_URL", "\"$url\"")
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    testOptions.unitTests.isIncludeAndroidResources = true
}

// 앱에는 구글 공식 라이브러리(Compose, ViewModel)만 쓴다. 통신·JSON·암호화는 안드로이드 기본 기능을 쓴다.
dependencies {
    implementation(platform("androidx.compose:compose-bom:2026.12.00"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.13.1")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.11.1")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.11.1")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20261213")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.11.0")
    testImplementation(platform("androidx.compose:compose-bom:2026.12.00"))
    testImplementation("androidx.compose.ui:ui-test-junit4")
    testImplementation("org.robolectric:robolectric:4.18.1")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}

tasks.withType<Test>().configureEach {
    // 값이 있으면 실제 서버에 붙는 테스트도 돌린다. 없으면 건너뛴 것으로 표시된다.
    inputs.property("animeServerUrl", providers.environmentVariable("ANIME_SERVER_URL").orElse(""))
}
