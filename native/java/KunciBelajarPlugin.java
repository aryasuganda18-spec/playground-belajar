package __PAKET__;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.view.View;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "KunciBelajar")
public class KunciBelajarPlugin extends Plugin {

    private boolean lockTask = false;

    private static final int BENDERA_IMERSIF = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;

    private DevicePolicyManager kebijakan() {
        return (DevicePolicyManager) getContext().getSystemService(Context.DEVICE_POLICY_SERVICE);
    }

    private boolean pemilikPerangkat() {
        return kebijakan().isDeviceOwnerApp(getContext().getPackageName());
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
                    kebijakan().setUninstallBlocked(admin, getContext().getPackageName(), true);
                }
                activity.startLockTask();
                lockTask = true;
                JSObject hasil = new JSObject();
                hasil.put("mode", pemilikPerangkat() ? "penuh" : "sematan");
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
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SECURE);
                View dekor = activity.getWindow().getDecorView();
                dekor.setOnSystemUiVisibilityChangeListener(null);
                dekor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
                if (pemilikPerangkat()) {
                    ComponentName admin = new ComponentName(getContext(), AdminPerangkat.class);
                    kebijakan().setUninstallBlocked(admin, getContext().getPackageName(), false);
                }
                if (lockTask) activity.stopLockTask();
            } catch (Exception ignored) {
            }
            lockTask = false;
            call.resolve();
        });
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject hasil = new JSObject();
        hasil.put("pemilikPerangkat", pemilikPerangkat());
        hasil.put("terkunci", lockTaskNyata());
        call.resolve(hasil);
    }
}
