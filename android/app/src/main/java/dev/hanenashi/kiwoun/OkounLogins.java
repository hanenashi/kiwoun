package dev.hanenashi.kiwoun;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.widget.Toast;

import org.json.JSONObject;
import org.mozilla.geckoview.Autocomplete;
import org.mozilla.geckoview.GeckoResult;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Locale;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class OkounLogins implements Autocomplete.StorageDelegate {
    private static final String KEY_ALIAS = "kiwoun-okoun-login-v1";
    private static final Autocomplete.LoginEntry[] EMPTY = new Autocomplete.LoginEntry[0];

    private final Context context;
    private final SharedPreferences records;

    OkounLogins(Context context) {
        this.context = context.getApplicationContext();
        records = this.context.getSharedPreferences("okoun_logins", Context.MODE_PRIVATE);
    }

    static boolean accepts(Autocomplete.LoginEntry login) {
        String host = originHost(login.origin);
        if (host == null || (login.httpRealm != null && !login.httpRealm.isEmpty()) || login.username == null
                || login.username.isEmpty() || login.password == null || login.password.isEmpty()) return false;
        String action = login.formActionOrigin;
        return action == null || action.isEmpty() || host.equals(originHost(action));
    }

    static String originHost(String value) {
        if (value == null) return null;
        try {
            URI uri = URI.create(value);
            String host = uri.getHost();
            if (!"https".equalsIgnoreCase(uri.getScheme()) || !isOkounHost(host)
                    || uri.getRawUserInfo() != null || uri.getRawQuery() != null
                    || uri.getRawFragment() != null || (uri.getPort() != -1 && uri.getPort() != 443)
                    || !(uri.getPath().isEmpty() || "/".equals(uri.getPath()))) return null;
            return host.toLowerCase(Locale.ROOT);
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private static boolean isOkounHost(String host) {
        return "www.okoun.cz".equalsIgnoreCase(host) || "okoun.cz".equalsIgnoreCase(host);
    }

    @Override
    public GeckoResult<Autocomplete.LoginEntry[]> onLoginFetch(String domain) {
        Autocomplete.LoginEntry login = read(domain);
        return GeckoResult.fromValue(login == null ? EMPTY : new Autocomplete.LoginEntry[]{login});
    }

    boolean hasSavedLogin(String host) {
        return isOkounHost(host) && records.contains(host.toLowerCase(Locale.ROOT));
    }

    Autocomplete.LoginEntry read(String domain) {
        if (!isOkounHost(domain)) return null;
        String host = domain.toLowerCase(Locale.ROOT);
        String encrypted = records.getString(host, null);
        if (encrypted == null) return null;
        try {
            JSONObject stored = new JSONObject(encrypted);
            SecretKey key = loadKey();
            if (key == null) return null;
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, decode(stored.getString("iv"))));
            cipher.updateAAD(host.getBytes(StandardCharsets.UTF_8));
            JSONObject clear = new JSONObject(new String(cipher.doFinal(decode(stored.getString("data"))),
                    StandardCharsets.UTF_8));
            Autocomplete.LoginEntry login = new Autocomplete.LoginEntry.Builder()
                    .guid(host)
                    .origin(clear.getString("origin"))
                    .formActionOrigin(clear.optString("action", ""))
                    .username(clear.getString("username"))
                    .password(clear.getString("password"))
                    .build();
            if (accepts(login) && host.equals(originHost(login.origin))) {
                return login;
            }
        } catch (Exception ignored) {
            // Leave an unreadable entry in place until the user replaces it.
        }
        return null;
    }

    @Override
    public void onLoginSave(Autocomplete.LoginEntry login) {
        if (!shouldOfferToSave(login)) return;
        String host = originHost(login.origin);
        try {
            JSONObject clear = new JSONObject()
                    .put("origin", login.origin)
                    .put("action", login.formActionOrigin)
                    .put("username", login.username)
                    .put("password", login.password);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
            cipher.updateAAD(host.getBytes(StandardCharsets.UTF_8));
            JSONObject stored = new JSONObject()
                    .put("iv", encode(cipher.getIV()))
                    .put("data", encode(cipher.doFinal(clear.toString().getBytes(StandardCharsets.UTF_8))));
            if (!records.edit().putString(host, stored.toString()).commit()) throw new IllegalStateException();
            showStatus(R.string.login_saved);
        } catch (Exception ignored) {
            showStatus(R.string.login_save_failed);
        }
    }

    boolean shouldOfferToSave(Autocomplete.LoginEntry login) {
        if (!accepts(login)) return false;
        return !sameCredentials(login, read(originHost(login.origin)));
    }

    static boolean sameCredentials(Autocomplete.LoginEntry submitted, Autocomplete.LoginEntry saved) {
        return saved != null && accepts(submitted) && accepts(saved)
                && originHost(submitted.origin).equals(originHost(saved.origin))
                && submitted.username.equals(saved.username)
                && submitted.password.equals(saved.password);
    }

    void forgetHost(String host) {
        if (isOkounHost(host)) {
            boolean removed = records.edit().remove(host.toLowerCase(Locale.ROOT)).commit();
            showStatus(removed ? R.string.login_forgotten : R.string.login_forget_failed);
        }
    }

    private void showStatus(int message) {
        new android.os.Handler(android.os.Looper.getMainLooper())
                .post(() -> Toast.makeText(context, message, Toast.LENGTH_SHORT).show());
    }

    private static SecretKey loadKey() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return (SecretKey) store.getKey(KEY_ALIAS, null);
    }

    private static SecretKey getOrCreateKey() throws Exception {
        SecretKey key = loadKey();
        if (key != null) return key;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return generator.generateKey();
    }

    private static String encode(byte[] data) {
        return Base64.encodeToString(data, Base64.NO_WRAP);
    }

    private static byte[] decode(String value) {
        return Base64.decode(value, Base64.NO_WRAP);
    }
}
