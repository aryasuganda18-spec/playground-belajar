package __PAKET__;

import android.content.Intent;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SafeBrowser")
public class SafeBrowserPlugin extends Plugin {

    @PluginMethod
    public void buka(PluginCall call) {
        Intent intent = new Intent(getContext(), SafeBrowserActivity.class);
        intent.putExtra("konfig", call.getData().toString());
        getActivity().startActivity(intent);
        call.resolve();
    }
}
