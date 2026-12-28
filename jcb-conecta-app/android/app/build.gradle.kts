import java.util.Properties

plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// E88: la llave de publicación vive fuera del repositorio; key.properties dice dónde está. Sin él, la versión de publicación sale sin firmar.
val llave = Properties().apply {
    rootProject.file("key.properties").takeIf { it.exists() }?.reader(Charsets.UTF_8)?.use { load(it) }
}

android {
    namespace = "pe.jcbconecta.jcb_conecta"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "pe.jcbconecta.app" // P-64: no se puede cambiar después de publicar
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        if (!llave.isEmpty) create("publicacion") {
            storeFile = file(llave.getProperty("storeFile"))
            storePassword = llave.getProperty("storePassword")
            keyAlias = llave.getProperty("keyAlias")
            keyPassword = llave.getProperty("keyPassword")
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("publicacion")
        }
    }
}

flutter {
    source = "../.."
}

// APP-7: sin el archivo de Firebase la app compila igual, sin notificaciones push.
if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}
