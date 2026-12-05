package __PAKET__;

import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "KunciBelajar")
public class KunciBelajarPlugin extends Plugin {

    private boolean terkunci = false;

    private DevicePolicyManager kebijakan() {
        return (DevicePolicyManager) getContext().getSystemService(Context.DEVICE_POLICY_SERVICE);
    }

    private boolean pemilikPerangkat() {
        return kebijakan().isDeviceOwnerApp(getContext().getPackageName());
    }

    @PluginMethod
    public void mulai(final PluginCall call) {
        final Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            try {
                String paket = getContext().getPackageName();
                if (pemilikPerangkat()) {
                    ComponentName admin = new ComponentName(getContext(), AdminPerangkat.class);
                    kebijakan().setLockTaskPackages(admin, new String[] {paket});
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        kebijakan().setLockTaskFeatures(admin, DevicePolicyManager.LOCK_TASK_FEATURE_NONE);
                    }
                }
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SECURE);
                activity.startLockTask();
                terkunci = true;
                JSObject hasil = new JSObject();
                hasil.put("mode", pemilikPerangkat() ? "penuh" : "sematan");
                call.resolve(hasil);
            } catch (Exception e) {
                call.reject("Gagal mengunci layar: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void selesai(final PluginCall call) {
        final Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            try {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SECURE);
                if (terkunci) activity.stopLockTask();
            } catch (Exception ignored) {
            }
            terkunci = false;
            call.resolve();
        });
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject hasil = new JSObject();
        hasil.put("pemilikPerangkat", pemilikPerangkat());
        boolean nyata = terkunci;
        try {
            android.app.ActivityManager am = (android.app.ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
            nyata = am.getLockTaskModeState() != android.app.ActivityManager.LOCK_TASK_MODE_NONE;
        } catch (Exception ignored) {
        }
        hasil.put("terkunci", nyata);
        call.resolve(hasil);
    }
}
