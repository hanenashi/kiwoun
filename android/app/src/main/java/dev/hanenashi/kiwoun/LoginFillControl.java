package dev.hanenashi.kiwoun;

import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.util.SparseArray;
import android.view.MotionEvent;
import android.view.View;
import android.widget.Button;
import android.widget.Toast;

import org.mozilla.geckoview.Autocomplete;
import org.mozilla.geckoview.Autofill;
import org.mozilla.geckoview.GeckoSession;

import java.net.URI;
import java.util.List;

final class LoginFillControl implements Autofill.Delegate {
    private final GeckoSession session;
    private final Autofill.Delegate systemAutofill;
    private final OkounLogins logins;
    private final Button button;
    private URI page;
    private Fields pressedFields;

    @SuppressLint("ClickableViewAccessibility")
    LoginFillControl(GeckoSession session, OkounLogins logins, Button button) {
        this.session = session;
        this.systemAutofill = session.getAutofillDelegate();
        this.logins = logins;
        this.button = button;
        button.setOnTouchListener((view, event) -> {
            if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
                pressedFields = findFields();
            } else if (event.getActionMasked() == MotionEvent.ACTION_UP
                    || event.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                // Let the native click consume the focused fields before Gecko handles blur.
                final Fields released = pressedFields;
                button.postDelayed(() -> {
                    if (pressedFields == released) pressedFields = null;
                    refresh();
                }, 200);
            }
            return false;
        });
        button.setOnClickListener(view -> showActions());
        button.setVisibility(View.GONE);
        session.setAutofillDelegate(this);
    }

    void locationChanged(String location) {
        pressedFields = null;
        try {
            page = URI.create(location);
        } catch (IllegalArgumentException ignored) {
            page = null;
        }
        refresh();
    }

    @Override
    public void onSessionStart(GeckoSession source) {
        if (systemAutofill != null) systemAutofill.onSessionStart(source);
        refresh();
    }

    @Override
    public void onSessionCancel(GeckoSession source) {
        pressedFields = null;
        if (systemAutofill != null) systemAutofill.onSessionCancel(source);
        button.setVisibility(View.GONE);
    }

    @Override
    public void onSessionCommit(GeckoSession source, Autofill.Node node, Autofill.NodeData data) {
        if (systemAutofill != null) systemAutofill.onSessionCommit(source, node, data);
        button.setVisibility(View.GONE);
    }

    @Override
    public void onNodeAdd(GeckoSession source, Autofill.Node node, Autofill.NodeData data) {
        if (systemAutofill != null) systemAutofill.onNodeAdd(source, node, data);
        refresh();
    }

    @Override
    public void onNodeRemove(GeckoSession source, Autofill.Node node, Autofill.NodeData data) {
        if (systemAutofill != null) systemAutofill.onNodeRemove(source, node, data);
        refresh();
    }

    @Override
    public void onNodeUpdate(GeckoSession source, Autofill.Node node, Autofill.NodeData data) {
        if (systemAutofill != null) systemAutofill.onNodeUpdate(source, node, data);
        refresh();
    }

    @Override
    public void onNodeFocus(GeckoSession source, Autofill.Node node, Autofill.NodeData data) {
        if (systemAutofill != null) systemAutofill.onNodeFocus(source, node, data);
        refresh();
    }

    @Override
    public void onNodeBlur(GeckoSession source, Autofill.Node node, Autofill.NodeData data) {
        if (systemAutofill != null) systemAutofill.onNodeBlur(source, node, data);
        button.post(this::refresh);
    }

    private void refresh() {
        button.setVisibility(pressedFields == null && findFields() == null ? View.GONE : View.VISIBLE);
    }

    private void showActions() {
        Fields shown = pressedFields != null ? pressedFields : findFields();
        if (shown == null) {
            refresh();
            return;
        }
        List<Autocomplete.LoginEntry> accounts = logins.readAll(shown.host);
        if (accounts == null || accounts.isEmpty()) {
            Toast.makeText(button.getContext(), R.string.login_fill_failed, Toast.LENGTH_SHORT).show();
            refresh();
            return;
        }
        String[] names = accounts.stream().map(login -> login.username).toArray(String[]::new);
        String[] ids = accounts.stream().map(login -> login.guid).toArray(String[]::new);
        new AlertDialog.Builder(button.getContext())
                .setTitle(R.string.login_picker_title)
                .setItems(names, (dialog, index) -> fill(shown, ids[index]))
                .setNeutralButton(R.string.login_manage, (dialog, which) -> showForget(shown.host, ids, names))
                .setNegativeButton(android.R.string.cancel, null)
                .show();
    }

    private void showForget(String host, String[] ids, String[] names) {
        new AlertDialog.Builder(button.getContext())
                .setTitle(R.string.login_forget_title)
                .setItems(names, (dialog, index) -> new AlertDialog.Builder(button.getContext())
                        .setMessage(button.getContext().getString(R.string.login_forget_confirm, names[index]))
                        .setPositiveButton(R.string.login_forget, (confirmation, which) -> {
                            logins.forgetAccount(host, ids[index]);
                            refresh();
                        })
                        .setNegativeButton(android.R.string.cancel, null)
                        .show())
                .setNegativeButton(android.R.string.cancel, null)
                .show();
    }

    private void fill(Fields shown, String id) {
        if (!shown.page.equals(page)) return;
        Fields current = findFields(shown.username);
        if (current == null || current.username != shown.username || current.password != shown.password) return;
        Autocomplete.LoginEntry login = logins.readAccount(current.host, id);
        if (login == null) {
            Toast.makeText(button.getContext(), R.string.login_fill_failed, Toast.LENGTH_SHORT).show();
            return;
        }
        var autofill = session.getAutofillSession();
        SparseArray<CharSequence> values = new SparseArray<>(2);
        values.put(autofill.dataFor(current.username).getId(), login.username);
        values.put(autofill.dataFor(current.password).getId(), login.password);
        autofill.autofill(values);
    }

    private Fields findFields() {
        return findFields(session.getAutofillSession().getFocused());
    }

    private Fields findFields(Autofill.Node focused) {
        if (focused == null || page == null || page.getRawAuthority() == null) return null;
        String host = OkounLogins.originHost(page.getScheme() + "://" + page.getRawAuthority());
        if (!logins.hasSavedLogin(host)) return null;

        var autofill = session.getAutofillSession();

        for (Autofill.Node form : autofill.getRoot().getChildren()) {
            if (!"form".equals(form.getTag()) || !host.equals(OkounLogins.originHost(form.getDomain()))
                    || !isLoginForm(form)) continue;
            Autofill.Node username = null;
            Autofill.Node password = null;
            for (Autofill.Node field : form.getChildren()) {
                if (!"input".equals(field.getTag()) || !field.getEnabled()
                        || !host.equals(OkounLogins.originHost(field.getDomain()))) continue;
                String name = field.getAttribute("name");
                if ("login".equals(name) && field.getHint() == Autofill.Hint.USERNAME) username = field;
                if ("password".equals(name) && field.getHint() == Autofill.Hint.PASSWORD) password = field;
            }
            if (username != null && password != null && (focused == username || focused == password)) {
                return new Fields(page, host, username, password);
            }
        }
        return null;
    }

    private boolean isLoginForm(Autofill.Node form) {
        String classes = form.getAttribute("class");
        String action = form.getAttribute("action");
        if (classes == null || !java.util.Arrays.asList(classes.split("\\s+")).contains("login")
                || !"post".equalsIgnoreCase(form.getAttribute("method")) || action == null) return false;
        try {
            URI target = page.resolve(action);
            String path = target.getPath();
            return target.getRawAuthority() != null
                    && OkounLogins.originHost(target.getScheme() + "://" + target.getRawAuthority()) != null
                    && page.getHost().equalsIgnoreCase(target.getHost())
                    && ("/".equals(path) || "/login.do".equals(path) || page.getPath().equals(path));
        } catch (IllegalArgumentException ignored) {
            return false;
        }
    }

    private static final class Fields {
        final URI page;
        final String host;
        final Autofill.Node username;
        final Autofill.Node password;

        Fields(URI page, String host, Autofill.Node username, Autofill.Node password) {
            this.page = page;
            this.host = host;
            this.username = username;
            this.password = password;
        }
    }
}
