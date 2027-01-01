plugins {
    alias(libs.plugins.android.application)
}

// versionName comes from the VERSION file. CI overrides both values from the tag and the run
// number (-PversionName, -PversionCode), so the versionCode only ever goes up.
val appVersionName: String = providers.gradleProperty("versionName")
    .orElse(providers.fileContents(rootProject.layout.projectDirectory.file("VERSION")).asText.map { it.trim() })
    .get()
val appVersionCode: Int = providers.gradleProperty("versionCode").map { it.toInt() }.getOrElse(1)

android {
    namespace = "io.github.carlok.twoaday"
    compileSdk {
        version = release(37)
    }

    defaultConfig {
        applicationId = "io.github.carlok.twoaday"
        minSdk = 26
        targetSdk = 37
        versionCode = appVersionCode
        versionName = appVersionName
    }

    // The release key lives only in GitHub secrets. Without KEYSTORE_FILE release builds stay unsigned.
    val keystoreFile: String? = System.getenv("KEYSTORE_FILE")
    if (keystoreFile != null) {
        signingConfigs {
            create("release") {
                storeFile = file(keystoreFile)
                storeType = "pkcs12"
                storePassword = System.getenv("KEYSTORE_PASSWORD")
                keyAlias = "twoaday"
                keyPassword = System.getenv("KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("release")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
            enableUnitTestCoverage = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    lint {
        abortOnError = true
        disable += setOf("GradleDependency", "AndroidGradlePluginVersion", "NewerVersionAvailable")
    }
}

dependencies {
    testImplementation(libs.junit) // for the tests only: the app itself has no library dependencies
}
