package __PAKET__;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "KunciBelajar")
public class KunciBelajarPlugin extends Plugin {

    private static KunciBelajarPlugin ini;
    private boolean lockTask = false;

    private static final int BENDERA_IMERSIF = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;

    @Override
    public void load() {
        ini = this;
    }

    static void lapor(String jenis) {
        if (ini == null) return;
        if (!KunciAksesibilitas.kunciAktif(ini.getContext())) return;
        JSObject data = new JSObject();
        data.put("jenis", jenis);
        ini.notifyListeners("tombolDitekan", data);
    }

    private DevicePolicyManager kebijakan() {
        return (DevicePolicyManager) getContext().getSystemService(Context.DEVICE_POLICY_SERVICE);
    }

    private boolean pemilikPerangkat() {
        return kebijakan().isDeviceOwnerApp(getContext().getPackageName());
    }

    private boolean aksesibilitasAktif() {
        try {
            String daftar = Settings.Secure.getString(getContext().getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            if (daftar == null) return false;
            ComponentName saya = new ComponentName(getContext(), KunciAksesibilitas.class);
            for (String bagian : daftar.split(":")) {
                ComponentName c = ComponentName.unflattenFromString(bagian);
                if (c != null && c.equals(saya)) return true;
            }
        } catch (Exception ignored) {
        }
        return false;
    }

    private boolean lockTaskNyata() {
        try {
            ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
            return am.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
        } catch (Exception e) {
            return false;
        }
    }

    @PluginMethod
    public void mulai(final PluginCall call) {
        final Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            try {
                KunciAksesibilitas.setKunciAktif(getContext(), true);
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SECURE);
                final View dekor = activity.getWindow().getDecorView();
                dekor.setSystemUiVisibility(BENDERA_IMERSIF);
                dekor.setOnSystemUiVisibilityChangeListener(v -> dekor.setSystemUiVisibility(BENDERA_IMERSIF));
                if (pemilikPerangkat()) {
                    ComponentName admin = new ComponentName(getContext(), AdminPerangkat.class);
                    kebijakan().setLockTaskPackages(admin, new String[] {getContext().getPackageName()});
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        kebijakan().setLockTaskFeatures(admin, DevicePolicyManager.LOCK_TASK_FEATURE_NONE);
                    }
                    activity.startLockTask();
                    lockTask = true;
                }
                JSObject hasil = new JSObject();
                hasil.put("aksesibilitas", aksesibilitasAktif());
                hasil.put("mode", pemilikPerangkat() ? "penuh" : "aksesibilitas");
                call.resolve(hasil);
            } catch (Exception e) {
                call.reject("Gagal mengunci: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void selesai(final PluginCall call) {
        final Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            try {
                KunciAksesibilitas.setKunciAktif(getContext(), false);
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SECURE);
                View dekor = activity.getWindow().getDecorView();
                dekor.setOnSystemUiVisibilityChangeListener(null);
                dekor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
                if (lockTask) activity.stopLockTask();
            } catch (Exception ignored) {
            }
            lockTask = false;
            call.resolve();
        });
    }

    @PluginMethod
    public void bukaPengaturanAksesibilitas(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void bukaInfoAplikasi(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        boolean aksesibilitas = aksesibilitasAktif();
        boolean penuh = pemilikPerangkat() && lockTaskNyata();
        boolean aktif = KunciAksesibilitas.kunciAktif(getContext());
        JSObject hasil = new JSObject();
        hasil.put("pemilikPerangkat", pemilikPerangkat());
        hasil.put("aksesibilitas", aksesibilitas);
        hasil.put("terkunci", aktif && (aksesibilitas || penuh));
        call.resolve(hasil);
    }
}
