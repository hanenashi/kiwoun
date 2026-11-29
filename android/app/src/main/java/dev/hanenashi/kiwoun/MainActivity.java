package dev.hanenashi.kiwoun;

import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.widget.ArrayAdapter;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;

import org.mozilla.geckoview.AllowOrDeny;
import org.mozilla.geckoview.Autocomplete;
import org.mozilla.geckoview.GeckoResult;
import org.mozilla.geckoview.GeckoRuntime;
import org.mozilla.geckoview.GeckoRuntimeSettings;
import org.mozilla.geckoview.GeckoSession;
import org.mozilla.geckoview.GeckoSession.PromptDelegate;
import org.mozilla.geckoview.GeckoView;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public final class MainActivity extends ComponentActivity {
    private static final String HOME = "https://www.okoun.cz/";
    private static final String READER = "resource://android/assets/web_extensions/kiwoun/";
    private static final String READER_ID = "kiwoun@hanenashi.dev";
    private static final int PICK_FILE = 1;

    private static GeckoRuntime runtime;
    private static OkounLogins logins;

    private GeckoSession session;
    private boolean canGoBack;
    private PromptDelegate.FilePrompt filePrompt;
    private GeckoResult<PromptDelegate.PromptResponse> fileResult;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        GeckoView view = new GeckoView(this);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xfff5f3ee);
        root.addView(view, new FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                var padding = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(padding.left, padding.top, padding.right, padding.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            root.setFitsSystemWindows(true);
        }
        setContentView(root);

        if (runtime == null) {
            runtime = GeckoRuntime.create(getApplicationContext(), new GeckoRuntimeSettings.Builder()
                    .loginAutofillEnabled(false)
                    .build());
            logins = new OkounLogins(this);
            runtime.setAutocompleteStorageDelegate(logins);
        }
        session = new GeckoSession();
        session.setNavigationDelegate(new GeckoSession.NavigationDelegate() {
            @Override
            public void onCanGoBack(GeckoSession source, boolean value) {
                canGoBack = value;
            }

            @Override
            public GeckoResult<AllowOrDeny> onLoadRequest(GeckoSession source, LoadRequest request) {
                Uri uri = Uri.parse(request.uri);
                if (isOkoun(uri)) return GeckoResult.fromValue(AllowOrDeny.ALLOW);
                if (request.hasUserGesture && isWebLink(uri)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri)
                                .addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (ActivityNotFoundException error) {
                        Toast.makeText(MainActivity.this, R.string.no_browser, Toast.LENGTH_SHORT).show();
                    }
                }
                return GeckoResult.fromValue(AllowOrDeny.DENY);
            }
        });
        session.setPromptDelegate(new PromptDelegate() {
            @Override
            public GeckoResult<PromptResponse> onLoginSave(GeckoSession source,
                    AutocompleteRequest<Autocomplete.LoginSaveOption> request) {
                for (var option : request.options) {
                    if (!OkounLogins.accepts(option.value)) continue;
                    GeckoResult<PromptResponse> result = new GeckoResult<>();
                    new AlertDialog.Builder(MainActivity.this)
                            .setTitle(R.string.login_save_title)
                            .setMessage(R.string.login_save_message)
                            .setPositiveButton(R.string.login_save, (dialog, button) -> {
                                if (!request.isComplete()) result.complete(request.confirm(option));
                            })
                            .setNegativeButton(android.R.string.cancel, null)
                            .setOnDismissListener(dialog -> {
                                if (!request.isComplete()) result.complete(request.dismiss());
                            })
                            .show();
                    return result;
                }
                return GeckoResult.fromValue(request.dismiss());
            }

            @Override
            public GeckoResult<PromptResponse> onLoginSelect(GeckoSession source,
                    AutocompleteRequest<Autocomplete.LoginSelectOption> request) {
                for (var option : request.options) {
                    if (!logins.isSaved(option.value)) continue;
                    GeckoResult<PromptResponse> result = new GeckoResult<>();
                    new AlertDialog.Builder(MainActivity.this)
                            .setTitle(R.string.login_fill_title)
                            .setMessage(R.string.login_fill_message)
                            .setPositiveButton(R.string.login_fill, (dialog, button) -> {
                                if (!request.isComplete()) result.complete(request.confirm(option));
                            })
                            .setNeutralButton(R.string.login_forget, (dialog, button) -> logins.forget(option.value))
                            .setNegativeButton(android.R.string.cancel, null)
                            .setOnDismissListener(dialog -> {
                                if (!request.isComplete()) result.complete(request.dismiss());
                            })
                            .show();
                    return result;
                }
                return GeckoResult.fromValue(request.dismiss());
            }

            @Override
            public GeckoResult<PromptResponse> onChoicePrompt(GeckoSession source, ChoicePrompt prompt) {
                return showChoices(prompt);
            }

            @Override
            public GeckoResult<PromptResponse> onAlertPrompt(GeckoSession source, AlertPrompt prompt) {
                GeckoResult<PromptResponse> result = new GeckoResult<>();
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(prompt.message)
                        .setPositiveButton(android.R.string.ok, null)
                        .setOnDismissListener(dialog -> {
                            if (!prompt.isComplete()) result.complete(prompt.dismiss());
                        })
                        .show();
                return result;
            }

            @Override
            public GeckoResult<PromptResponse> onButtonPrompt(GeckoSession source, ButtonPrompt prompt) {
                GeckoResult<PromptResponse> result = new GeckoResult<>();
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(prompt.message)
                        .setPositiveButton(android.R.string.ok, (dialog, which) -> {
                            if (!prompt.isComplete()) result.complete(prompt.confirm(ButtonPrompt.Type.POSITIVE));
                        })
                        .setNegativeButton(android.R.string.cancel, null)
                        .setOnDismissListener(dialog -> {
                            if (!prompt.isComplete()) result.complete(prompt.dismiss());
                        })
                        .show();
                return result;
            }

            @Override
            public GeckoResult<PromptResponse> onFilePrompt(GeckoSession source, FilePrompt prompt) {
                if (fileResult != null) return GeckoResult.fromValue(prompt.dismiss());
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, prompt.type == FilePrompt.Type.MULTIPLE);
                String[] types = prompt.mimeTypes;
                picker.setType(types != null && types.length == 1 ? types[0] : "*/*");
                if (types != null && types.length > 1) picker.putExtra(Intent.EXTRA_MIME_TYPES, types);
                try {
                    startActivityForResult(picker, PICK_FILE);
                } catch (ActivityNotFoundException error) {
                    return GeckoResult.fromValue(prompt.dismiss());
                }
                filePrompt = prompt;
                fileResult = new GeckoResult<>();
                return fileResult;
            }
        });
        session.open(runtime);
        view.setSession(session);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (canGoBack) session.goBack();
                else moveTaskToBack(true);
            }
        });
        startReader();
    }

    private GeckoResult<PromptDelegate.PromptResponse> showChoices(PromptDelegate.ChoicePrompt prompt) {
        List<PromptDelegate.ChoicePrompt.Choice> choices = new ArrayList<>();
        collectChoices(prompt.choices, choices);
        if (choices.isEmpty()) return GeckoResult.fromValue(prompt.dismiss());

        String[] labels = new String[choices.size()];
        boolean[] checked = new boolean[choices.size()];
        int selected = -1;
        for (int i = 0; i < choices.size(); i++) {
            labels[i] = choices.get(i).label;
            checked[i] = choices.get(i).selected;
            if (checked[i]) selected = i;
        }
        GeckoResult<PromptDelegate.PromptResponse> result = new GeckoResult<>();
        AlertDialog.Builder builder = new AlertDialog.Builder(this)
                .setTitle(prompt.title)
                .setNegativeButton(android.R.string.cancel, null)
                .setOnDismissListener(dialog -> {
                    if (!prompt.isComplete()) result.complete(prompt.dismiss());
                });
        if (prompt.type == PromptDelegate.ChoicePrompt.Type.MULTIPLE) {
            builder.setMultiChoiceItems(labels, checked, (dialog, index, value) -> checked[index] = value)
                    .setPositiveButton(android.R.string.ok, (dialog, which) -> {
                        List<String> ids = new ArrayList<>();
                        for (int i = 0; i < checked.length; i++) {
                            if (checked[i]) ids.add(choices.get(i).id);
                        }
                        if (!prompt.isComplete()) result.complete(prompt.confirm(ids.toArray(new String[0])));
                    });
        } else {
            builder.setSingleChoiceItems(new ArrayAdapter<>(this,
                    android.R.layout.select_dialog_singlechoice, labels), selected, (dialog, index) -> {
                        if (!prompt.isComplete()) result.complete(prompt.confirm(choices.get(index)));
                        dialog.dismiss();
                    });
        }
        builder.show();
        return result;
    }

    private static void collectChoices(PromptDelegate.ChoicePrompt.Choice[] source,
            List<PromptDelegate.ChoicePrompt.Choice> choices) {
        for (var choice : source) {
            if (choice.disabled || choice.separator) continue;
            if (choice.items == null) choices.add(choice);
            else collectChoices(choice.items, choices);
        }
    }

    private static boolean isWebLink(Uri uri) {
        return ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()))
                && uri.getHost() != null && uri.getUserInfo() == null;
    }

    private static boolean isOkoun(Uri uri) {
        return isWebLink(uri) && "https".equalsIgnoreCase(uri.getScheme())
                && (uri.getPort() == -1 || uri.getPort() == 443)
                && ("www.okoun.cz".equalsIgnoreCase(uri.getHost()) || "okoun.cz".equalsIgnoreCase(uri.getHost()));
    }

    private void startReader() {
        runtime.getWebExtensionController().ensureBuiltIn(READER, READER_ID).accept(
                extension -> runOnUiThread(() -> {
                    if (!isFinishing() && !isDestroyed()) session.loadUri(HOME);
                }),
                error -> runOnUiThread(() -> {
                    if (isFinishing() || isDestroyed()) return;
                    new AlertDialog.Builder(this)
                            .setMessage(R.string.boot_error)
                            .setPositiveButton(R.string.retry, (dialog, button) -> startReader())
                            .setNegativeButton(android.R.string.cancel, (dialog, button) -> finish())
                            .setOnCancelListener(dialog -> finish())
                            .show();
                }));
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_FILE || fileResult == null) return;
        List<Uri> files = new ArrayList<>();
        if (resultCode == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null) {
                for (int i = 0; i < clip.getItemCount(); i++) {
                    addSelectedFile(files, clip.getItemAt(i).getUri());
                }
            } else {
                addSelectedFile(files, data.getData());
            }
        }
        finishPicker(files);
    }

    private static void addSelectedFile(List<Uri> files, Uri uri) {
        if (uri != null && "content".equals(uri.getScheme())) files.add(uri);
    }

    private void finishPicker(List<Uri> files) {
        if (fileResult != null) {
            if (!filePrompt.isComplete()) {
                fileResult.complete(files.isEmpty()
                        ? filePrompt.dismiss()
                        : filePrompt.confirm(getApplicationContext(), files.toArray(new Uri[0])));
            }
            filePrompt = null;
            fileResult = null;
        }
    }

    @Override
    protected void onDestroy() {
        finishPicker(Collections.emptyList());
        if (session != null) session.close();
        super.onDestroy();
    }
}
