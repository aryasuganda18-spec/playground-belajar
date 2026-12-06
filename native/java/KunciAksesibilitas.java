package __PAKET__;

import android.accessibilityservice.AccessibilityService;
import android.content.Context;
import android.content.Intent;
import android.view.accessibility.AccessibilityEvent;
import android.view.inputmethod.InputMethodInfo;
import android.view.inputmethod.InputMethodManager;
import java.util.List;

public class KunciAksesibilitas extends AccessibilityService {

    private long terakhir = 0;

    static boolean kunciAktif(Context c) {
        return c.getSharedPreferences("kunci", Context.MODE_PRIVATE).getBoolean("aktif", false);
    }

    static void setKunciAktif(Context c, boolean aktif) {
        c.getSharedPreferences("kunci", Context.MODE_PRIVATE).edit().putBoolean("aktif", aktif).apply();
    }

    private boolean paketKeyboard(String paket) {
        try {
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            List<InputMethodInfo> daftar = imm.getEnabledInputMethodList();
            for (InputMethodInfo info : daftar) {
                if (paket.equals(info.getPackageName())) return true;
            }
        } catch (Exception ignored) {
        }
        return false;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        if (!kunciAktif(this)) return;
        CharSequence p = event.getPackageName();
        if (p == null) return;
        String paket = p.toString();
        if (paket.equals(getPackageName()) || paketKeyboard(paket)) return;
        long sekarang = System.currentTimeMillis();
        if (sekarang - terakhir < 400) return;
        terakhir = sekarang;
        boolean sistem = paket.equals("com.android.systemui");
        if (sistem) {
            performGlobalAction(GLOBAL_ACTION_BACK);
        }
        Intent kembali = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (kembali != null) {
            kembali.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(kembali);
        }
        if (!sistem) KunciBelajarPlugin.lapor("keluar");
    }

    @Override
    public void onInterrupt() {
    }
}
