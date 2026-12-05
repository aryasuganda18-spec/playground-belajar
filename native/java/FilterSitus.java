package __PAKET__;

import android.net.Uri;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class FilterSitus {

    private final String mode;
    private final List<String> blok;
    private final List<String> kataBlok;
    private final List<String> izin;

    public FilterSitus(JSONObject konfig) {
        mode = konfig.optString("mode", "terfilter");
        blok = daftar(konfig.optJSONArray("blok"));
        kataBlok = daftar(konfig.optJSONArray("kataBlok"));
        izin = daftar(konfig.optJSONArray("izin"));
    }

    private static List<String> daftar(JSONArray arr) {
        List<String> hasil = new ArrayList<>();
        if (arr == null) return hasil;
        for (int i = 0; i < arr.length(); i++) {
            String s = arr.optString(i, "").trim().toLowerCase(Locale.ROOT);
            if (!s.isEmpty()) hasil.add(s);
        }
        return hasil;
    }

    private static boolean cocokDomain(String host, String domain) {
        return host.equals(domain) || host.endsWith("." + domain);
    }

    public boolean bebas() {
        return "bebas".equals(mode);
    }

    public boolean boleh(String url) {
        if (url == null) return false;
        if (url.equals("about:blank")) return true;
        Uri uri = Uri.parse(url);
        String skema = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!skema.equals("http") && !skema.equals("https")) return false;
        if (bebas()) return true;
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        if (host.isEmpty()) return false;
        for (String d : blok) if (cocokDomain(host, d)) return false;
        String lengkap = (host + (uri.getPath() == null ? "" : uri.getPath()) + (uri.getQuery() == null ? "" : "?" + uri.getQuery())).toLowerCase(Locale.ROOT);
        for (String k : kataBlok) if (lengkap.contains(k)) return false;
        if (mode.equals("allowlist")) {
            for (String d : izin) if (cocokDomain(host, d)) return true;
            return false;
        }
        return true;
    }

    public String amankanPencarian(String url) {
        if (bebas()) return url;
        Uri uri = Uri.parse(url);
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        String path = uri.getPath() == null ? "" : uri.getPath();
        String kunci = null;
        String nilai = null;
        if (host.contains("google.") && path.startsWith("/search")) { kunci = "safe"; nilai = "active"; }
        else if (host.endsWith("bing.com") && path.startsWith("/search")) { kunci = "adlt"; nilai = "strict"; }
        else if (host.endsWith("duckduckgo.com")) { kunci = "kp"; nilai = "1"; }
        if (kunci == null || nilai.equals(uri.getQueryParameter(kunci))) return url;
        Uri.Builder b = uri.buildUpon().clearQuery();
        for (String nama : uri.getQueryParameterNames()) {
            if (!nama.equals(kunci)) b.appendQueryParameter(nama, uri.getQueryParameter(nama));
        }
        b.appendQueryParameter(kunci, nilai);
        return b.build().toString();
    }
}
