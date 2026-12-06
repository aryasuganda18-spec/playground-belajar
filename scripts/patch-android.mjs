import fs from 'node:fs';
import path from 'node:path';

const akar = path.resolve(import.meta.dirname, '..');
const konfig = JSON.parse(fs.readFileSync(path.join(akar, 'capacitor.config.json'), 'utf8'));
const paket = konfig.appId;
const android = path.join(akar, 'android');
const utama = path.join(android, 'app/src/main');
if (!fs.existsSync(utama)) throw new Error('Folder android belum ada. Jalankan: npx cap add android');

const folderJava = path.join(utama, 'java', ...paket.split('.'));
fs.mkdirSync(folderJava, { recursive: true });
const sumber = path.join(akar, 'native/java');
for (const f of fs.readdirSync(sumber)) {
  fs.writeFileSync(path.join(folderJava, f), fs.readFileSync(path.join(sumber, f), 'utf8').replaceAll('__PAKET__', paket));
}

const folderXml = path.join(utama, 'res/xml');
fs.mkdirSync(folderXml, { recursive: true });
for (const f of ['device_admin.xml', 'kunci_aksesibilitas.xml']) fs.copyFileSync(path.join(akar, 'native/res/xml', f), path.join(folderXml, f));
const folderNilai = path.join(utama, 'res/values');
fs.mkdirSync(folderNilai, { recursive: true });
fs.copyFileSync(path.join(akar, 'native/res/values/kunci_strings.xml'), path.join(folderNilai, 'kunci_strings.xml'));

const mainActivity = path.join(folderJava, 'MainActivity.java');
let kode = fs.readFileSync(mainActivity, 'utf8');
if (!kode.includes('registerPlugin(KunciBelajarPlugin.class)')) {
  if (kode.includes('super.onCreate(savedInstanceState);')) {
    kode = kode.replace('super.onCreate(savedInstanceState);', 'registerPlugin(KunciBelajarPlugin.class);\n        registerPlugin(SafeBrowserPlugin.class);\n        super.onCreate(savedInstanceState);');
  } else {
    if (!kode.includes('import android.os.Bundle;')) kode = kode.replace(/(package [^;]+;)/, '$1\n\nimport android.os.Bundle;');
    const akhir = kode.lastIndexOf('}');
    kode = `${kode.slice(0, akhir)}
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KunciBelajarPlugin.class);
        registerPlugin(SafeBrowserPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`;
  }
}
if (!kode.includes('onUserLeaveHint')) {
  const akhir = kode.lastIndexOf('}');
  kode = `${kode.slice(0, akhir)}
    @Override
    public void onUserLeaveHint() {
        super.onUserLeaveHint();
        KunciBelajarPlugin.lapor("home");
    }
}
`;
}
fs.writeFileSync(mainActivity, kode);

const manifestFile = path.join(utama, 'AndroidManifest.xml');
let manifest = fs.readFileSync(manifestFile, 'utf8');
if (!manifest.includes('SafeBrowserActivity')) {
  const tambahan = `
        <activity
            android:name=".SafeBrowserActivity"
            android:exported="false"
            android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout"
            android:theme="@android:style/Theme.DeviceDefault.NoActionBar" />

        <receiver
            android:name=".AdminPerangkat"
            android:exported="true"
            android:permission="android.permission.BIND_DEVICE_ADMIN">
            <meta-data android:name="android.app.device_admin" android:resource="@xml/device_admin" />
            <intent-filter>
                <action android:name="android.app.action.DEVICE_ADMIN_ENABLED" />
            </intent-filter>
        </receiver>
`;
  manifest = manifest.replace('</application>', `${tambahan}    </application>`);
  fs.writeFileSync(manifestFile, manifest);
}

manifest = fs.readFileSync(manifestFile, 'utf8');
if (!manifest.includes('KunciAksesibilitas')) {
  const layanan = `
        <service
            android:name=".KunciAksesibilitas"
            android:exported="true"
            android:label="Playground Belajar - Kunci"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data android:name="android.accessibilityservice" android:resource="@xml/kunci_aksesibilitas" />
        </service>
`;
  manifest = manifest.replace('</application>', `${layanan}    </application>`);
  fs.writeFileSync(manifestFile, manifest);
}

const gradleFile = path.join(android, 'app/build.gradle');
let gradle = fs.readFileSync(gradleFile, 'utf8');
gradle = gradle.replace('minifyEnabled true', 'minifyEnabled false');
if (process.env.KEYSTORE_FILE && !gradle.includes('signingConfigs')) {
  gradle = gradle.replace('    buildTypes {', `    signingConfigs {
        release {
            storeFile file(System.getenv("KEYSTORE_FILE"))
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEY_PASSWORD")
        }
    }
    buildTypes {`).replace('proguardFiles getDefaultProguardFile', 'signingConfig signingConfigs.release\n            proguardFiles getDefaultProguardFile');
}
const versi = process.env.VERSI_APK || '1.0';
const kode_versi = process.env.KODE_VERSI || '1';
gradle = gradle.replace(/versionCode \d+/, `versionCode ${kode_versi}`).replace(/versionName "[^"]*"/, `versionName "${versi}"`);
fs.writeFileSync(gradleFile, gradle);

console.log(`Plugin native dipasang ke ${paket}`);
