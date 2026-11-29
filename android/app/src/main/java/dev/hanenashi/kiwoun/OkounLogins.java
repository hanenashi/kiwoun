package dev.hanenashi.kiwoun;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;
import org.mozilla.geckoview.Autocomplete;
import org.mozilla.geckoview.GeckoResult;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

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
        List<Autocomplete.LoginEntry> entries = readAll(domain);
        return GeckoResult.fromValue(entries == null ? EMPTY : entries.toArray(EMPTY));
    }

    boolean hasSavedLogin(String host) {
        return isOkounHost(host) && records.contains(host.toLowerCase(Locale.ROOT));
    }

    // null means the record could not be read. Keep it intact on a failed write.
    synchronized List<Autocomplete.LoginEntry> readAll(String domain) {
        if (!isOkounHost(domain)) return null;
        String host = domain.toLowerCase(Locale.ROOT);
        List<Autocomplete.LoginEntry> entries = new ArrayList<>();
        String encrypted = records.getString(host, null);
        if (encrypted == null) return entries;
        try {
            JSONObject stored = new JSONObject(encrypted);
            SecretKey key = loadKey();
            if (key == null) return null;
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, decode(stored.getString("iv"))));
            cipher.updateAAD(host.getBytes(StandardCharsets.UTF_8));
            String clear = new String(cipher.doFinal(decode(stored.getString("data"))), StandardCharsets.UTF_8);

            // Pre-picker versions stored a single JSON object under the same host key.
            JSONArray accounts = clear.startsWith("[") ? new JSONArray(clear)
                    : new JSONArray().put(new JSONObject(clear));
            for (int i = 0; i < accounts.length(); i++) {
                JSONObject account = accounts.getJSONObject(i);
                Autocomplete.LoginEntry login = new Autocomplete.LoginEntry.Builder()
                        .guid(account.optString("id", host))
                        .origin(account.getString("origin"))
                        .formActionOrigin(account.optString("action", ""))
                        .username(account.getString("username"))
                        .password(account.getString("password"))
                        .build();
                if (!accepts(login) || !host.equals(originHost(login.origin))) return null;
                entries.add(login);
            }
            return entries;
        } catch (Exception ignored) {
            return null;
        }
    }

    synchronized Autocomplete.LoginEntry readAccount(String host, String id) {
        List<Autocomplete.LoginEntry> entries = readAll(host);
        if (entries == null) return null;
        for (var login : entries) {
            if (id.equals(login.guid)) return login;
        }
        return null;
    }

    @Override
    public synchronized void onLoginSave(Autocomplete.LoginEntry login) {
        if (!accepts(login)) return;
        String host = originHost(login.origin);
        List<Autocomplete.LoginEntry> entries = readAll(host);
        if (entries == null) {
            showStatus(R.string.login_save_failed);
            return;
        }
        int index = accountIndex(entries, login.username);
        if (index >= 0 && sameCredentials(login, entries.get(index))) return;
        Autocomplete.LoginEntry updated = new Autocomplete.LoginEntry.Builder()
                .guid(index >= 0 ? entries.get(index).guid : UUID.randomUUID().toString())
                .origin(login.origin)
                .formActionOrigin(login.formActionOrigin)
                .username(login.username)
                .password(login.password)
                .build();
        if (index >= 0) entries.set(index, updated);
        else entries.add(updated);
        showStatus(write(host, entries) ? R.string.login_saved : R.string.login_save_failed);
    }

    boolean shouldOfferToSave(Autocomplete.LoginEntry login) {
        if (!accepts(login)) return false;
        List<Autocomplete.LoginEntry> entries = readAll(originHost(login.origin));
        if (entries == null) return false;
        int index = accountIndex(entries, login.username);
        return index < 0 || !sameCredentials(login, entries.get(index));
    }

    private static int accountIndex(List<Autocomplete.LoginEntry> entries, String username) {
        for (int i = 0; i < entries.size(); i++) {
            if (username.equals(entries.get(i).username)) return i;
        }
        return -1;
    }

    static boolean sameCredentials(Autocomplete.LoginEntry submitted, Autocomplete.LoginEntry saved) {
        return saved != null && accepts(submitted) && accepts(saved)
                && originHost(submitted.origin).equals(originHost(saved.origin))
                && submitted.username.equals(saved.username)
                && submitted.password.equals(saved.password);
    }

    synchronized void forgetAccount(String host, String id) {
        List<Autocomplete.LoginEntry> entries = readAll(host);
        if (entries == null || !entries.removeIf(login -> id.equals(login.guid))) {
            showStatus(R.string.login_forget_failed);
            return;
        }
        showStatus(write(host, entries) ? R.string.login_forgotten : R.string.login_forget_failed);
    }

    private boolean write(String host, List<Autocomplete.LoginEntry> entries) {
        if (entries.isEmpty()) return records.edit().remove(host).commit();
        try {
            JSONArray clear = new JSONArray();
            for (var login : entries) {
                clear.put(new JSONObject().put("id", login.guid)
                        .put("origin", login.origin)
                        .put("action", login.formActionOrigin)
                        .put("username", login.username)
                        .put("password", login.password));
            }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
            cipher.updateAAD(host.getBytes(StandardCharsets.UTF_8));
            JSONObject stored = new JSONObject()
                    .put("iv", encode(cipher.getIV()))
                    .put("data", encode(cipher.doFinal(clear.toString().getBytes(StandardCharsets.UTF_8))));
            return records.edit().putString(host, stored.toString()).commit();
        } catch (Exception ignored) {
            return false;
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
