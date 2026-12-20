package io.github.apdulium.matemixer;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.text.InputType;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.ByteArrayInputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.util.Locale;
import java.util.concurrent.*;
import org.json.JSONObject;

@SuppressWarnings("deprecation")
public final class MainActivity extends Activity {
    private static final int MINT=0xff72ecd1, WHITE=0xffeef4ff, MUTED=0xffafbfde, DARK=0xff112035;
    private static final int CAMERA=7, IMAGE=8;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private SavedConnection saved;
    private Pairing active;
    private FrameLayout stage;
    private WebView web;
    private Scanner scanner;
    private NativeMixer nativeMixer;
    private View nativePane;
    private Vibrator vibrator;
    private TextView status;
    private ValueCallback<Uri[]> chooser;
    private int generation;
    private volatile boolean foreground;
    private volatile boolean feedback=true;
    int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
    String tr(String ru,String en){return "ru".equals(Locale.getDefault().getLanguage())?ru:en;}
    volatile int lightLevel=78;
    private String appName(){return "MateMixer   /   2.2";}
    private void fullscreen(){
        getWindow().getDecorView().setSystemUiVisibility(5894);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        if(Build.VERSION.SDK_INT>=33)setRecentsScreenshotEnabled(false);
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
            android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::onBackPressed);
        fullscreen();
        saved=new SavedConnection(this);
        vibrator=(Vibrator)getSystemService(VIBRATOR_SERVICE);
        stage=new FrameLayout(this);
        stage.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{0xff133e50,0xff152445,0xff2e2354}));
        stage.setOnApplyWindowInsetsListener((v,insets)->{
            if(Build.VERSION.SDK_INT>=28&&insets.getDisplayCutout()!=null){
                DisplayCutout cut=insets.getDisplayCutout();
                v.setPadding(cut.getSafeInsetLeft(),cut.getSafeInsetTop(),cut.getSafeInsetRight(),cut.getSafeInsetBottom());
            }
            return insets;
        });
        setContentView(stage);
        active=saved.read();
        landing("");
    }
    @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);if(focused)fullscreen();}
    private LinearLayout column(){
        LinearLayout l=new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);l.setGravity(Gravity.CENTER);return l;
    }
    private TextView title(String value,int sp,int color){
        TextView v=new TextView(this);v.setText(value);v.setTextColor(color);v.setTextSize(sp);
        v.setGravity(Gravity.CENTER);v.setPadding(dp(6),dp(5),dp(6),dp(5));return v;
    }
    private Button button(String text,boolean primary,Runnable action){
        Button b=new Button(this);
        b.setAllCaps(false);b.setText(text);b.setTextSize(15);b.setTextColor(primary?DARK:WHITE);
        b.setPadding(dp(14),dp(6),dp(14),dp(6));
        GradientDrawable bg=new GradientDrawable();bg.setCornerRadius(dp(15));
        bg.setColor(primary?MINT:0xff243654);b.setBackground(bg);
        b.setOnClickListener(v->{v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);action.run();});
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,dp(52));lp.setMargins(dp(6),dp(5),dp(6),dp(5));
        b.setLayoutParams(lp);
        return b;
    }
    private void destroyPanel(){
        if(chooser!=null){chooser.onReceiveValue(null);chooser=null;}
        if(scanner!=null){scanner.close();scanner=null;}
        stage.removeAllViews();
        if(web!=null){
            web.removeJavascriptInterface("MateAndroid");web.stopLoading();web.destroy();web=null;
        }
        nativeMixer=null;nativePane=null;
    }
    private void landing(String message){
        generation++;destroyPanel();
        LinearLayout row=new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);row.setGravity(Gravity.CENTER);
        row.setPadding(dp(26),dp(10),dp(26),dp(10));
        LinearLayout left=column(),right=column();
        row.addView(left,new LinearLayout.LayoutParams(0,-1,1));
        row.addView(right,new LinearLayout.LayoutParams(0,-1,1));
        ImageView icon=new ImageView(this);icon.setImageResource(getApplicationInfo().icon);
        left.addView(icon,dp(78),dp(78));
        TextView name=title(appName(),26,WHITE);name.setTypeface(Typeface.DEFAULT_BOLD);left.addView(name);
        left.addView(title(tr("Пульт для Windows  •  Wi-Fi и USB","Windows control panel  •  Wi-Fi & USB"),14,MUTED));
        status=title(message,15,MINT);left.addView(status);
        if(active!=null)right.addView(button(tr("Подключиться","Connect")+"  ·  "+Uri.parse(active.origin).getHost(),true,()->probe(active)));
        right.addView(button(tr("Сканировать QR-код","Scan QR code"),active==null,this::scan));
        right.addView(button(tr("Вставить ссылку","Enter link"),false,this::paste));
        if(active!=null)right.addView(button(tr("Забыть компьютер","Forget computer"),false,()->{
            saved.clear();active=null;CookieManager.getInstance().removeAllCookies(null);WebStorage.getInstance().deleteAllData();
            landing(tr("Подключение удалено","Connection removed"));
        }));
        else right.addView(title(tr("На ПК откройте MateMixer и выберите сеть. Для автоподключения включите постоянный QR в «Android и OBS».",
            "Open MateMixer on your PC and select a network. Enable the persistent QR in Android & OBS to reconnect after restarts."),13,MUTED));
        stage.addView(row);
    }
    private void paste(){
        generation++;
        EditText field=new EditText(this);
        field.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        field.setSingleLine();field.setHint("http://…:48731/#…");
        field.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        new AlertDialog.Builder(this).setTitle(tr("Ссылка с ПК","PC link")).setView(field)
            .setPositiveButton(tr("Подключиться","Connect"),(d,i)->accept(field.getText().toString()))
            .setNegativeButton(android.R.string.cancel,null).show();
    }
    private void scan(){
        generation++;
        if(checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.CAMERA},CAMERA);return;
        }
        destroyPanel();
        scanner=new Scanner(this,this::accept,()->landing(tr("Камера недоступна. Вставьте ссылку.","No camera. Enter the link instead.")));
        stage.addView(scanner);
        LinearLayout tools=column();
        tools.addView(button(tr("Назад","Back"),false,()->landing("")));
        stage.addView(tools,new FrameLayout.LayoutParams(dp(140),dp(72),Gravity.LEFT|Gravity.TOP));
        TextView hint=title(tr("Наведите камеру на QR-код MateMixer","Point the camera at the MateMixer QR code"),16,WHITE);
        hint.setBackgroundColor(0xb0112035);stage.addView(hint,new FrameLayout.LayoutParams(-1,dp(48),Gravity.BOTTOM));
    }
    @Override public void onRequestPermissionsResult(int code,String[] p,int[] grants){
        super.onRequestPermissionsResult(code,p,grants);
        if(code==CAMERA){
            if(grants.length>0&&grants[0]==PackageManager.PERMISSION_GRANTED)scan();
            else landing(tr("Камера отключена. Вставьте ссылку.","Camera access denied. Enter the link instead."));
        }
    }
    private void accept(String value){
        Pairing p=Pairing.parse(value);
        landing(p==null?tr("Нужна ссылка из окна MateMixer","Use the link from MateMixer"):"");
        if(p!=null)probe(p);
    }
    private void probe(Pairing p){
        if(p==null||isFinishing()||isDestroyed())return;
        int epoch=++generation;
        status.setText(tr("Подключение…","Connecting…"));
        worker.execute(()->{
            HttpURLConnection c=null;int code=0;
            try{
                c=(HttpURLConnection)new URL(p.origin+"/api/ping").openConnection(Proxy.NO_PROXY);
                c.setConnectTimeout(3500);c.setReadTimeout(3500);
                c.setUseCaches(false);c.setInstanceFollowRedirects(false);
                c.setRequestProperty("X-MateMixer",p.key);
                code=c.getResponseCode();
            }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
            int response=code;
            ui.post(()->{
                if(epoch!=generation||isFinishing()||isDestroyed()||!foreground)return;
                if(response==200){
                    if(!saved.save(p))Toast.makeText(this,tr("Ссылка действует до закрытия","Link saved for this session only"),Toast.LENGTH_LONG).show();
                    active=p;panel();
                }else if(response==401)status.setText(tr("Считайте новый QR-код на ПК","Scan the new QR code on the PC"));
                else if(response==404)status.setText(tr("Обновите MateMixer на ПК до 2.0","Update MateMixer on your PC to 2.0"));
                else{
                    status.setText(tr("ПК недоступен. Повтор через 5 с","PC offline. Retrying in 5 s"));
                    ui.postDelayed(()->{if(epoch==generation&&foreground)probe(p);},5000);
                }
            });
        });
    }
    private final class Bridge {
        private final int epoch=generation;
        private final java.util.concurrent.atomic.AtomicBoolean reading=new java.util.concurrent.atomic.AtomicBoolean();
        @JavascriptInterface public void requestNotices(int serial,boolean preview){
            if(!foreground||worker.isShutdown()||!reading.compareAndSet(false,true))return;
            try{
                worker.execute(()->{
                    String data=foreground?TabletNotifications.read(getApplicationContext(),preview):"{}";
                    reading.set(false);
                    ui.post(()->{
                        if(epoch==generation&&web!=null&&nativePane==null&&foreground)
                            web.evaluateJavascript("window.tabletSnapshot?.("+serial+","+JSONObject.quote(data)+")",null);
                    });
                });
            }catch(RejectedExecutionException ignored){reading.set(false);}
        }
        @JavascriptInterface public void noticeSettings(){
            ui.post(()->{
                if(epoch!=generation||web==null||!foreground||nativePane!=null)return;
                try{
                    startActivity(new Intent(android.provider.Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                }catch(Exception e){
                    Toast.makeText(MainActivity.this,tr("Откройте доступ к уведомлениям в настройках планшета",
                        "Open notification access in tablet settings"),Toast.LENGTH_LONG).show();
                }
            });
        }
        @JavascriptInterface public boolean motor(){return vibrator!=null&&vibrator.hasVibrator();}
        @JavascriptInterface public void pulse(int ms){
            if(!foreground||!motor())return;
            if(ms<0)vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0,250,160,250},-1));
            else if(ms==0)vibrator.cancel();
            else vibrator.vibrate(VibrationEffect.createOneShot(Math.min(110,Math.max(8,ms)),VibrationEffect.DEFAULT_AMPLITUDE));
        }
        @JavascriptInterface public void lighting(int amount){lightLevel=Math.max(0,Math.min(100,amount));}
        @JavascriptInterface public void openMixer(boolean enabled){feedback=enabled;ui.post(()->{if(web!=null&&nativePane==null)showMixer();});}
        @JavascriptInterface public void volumes(String json){
            if(json!=null&&json.length()<=131072)ui.post(()->{if(nativeMixer!=null)nativeMixer.frame(json);});
        }
    }
    void touch(boolean strong){
        if(feedback&&nativeMixer!=null)nativeMixer.performHapticFeedback(strong?HapticFeedbackConstants.VIRTUAL_KEY:HapticFeedbackConstants.CLOCK_TICK);
    }
    void command(String id,String op,int value){
        if(web!=null)web.evaluateJavascript("send("+JSONObject.quote(id)+","+JSONObject.quote(op)+","+value+")",null);
    }
    private void showMixer(){
        LinearLayout l=column();nativePane=l;
        LinearLayout bar=new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.addView(title(appName(),17,MINT),new LinearLayout.LayoutParams(0,-1,1));
        bar.addView(button(tr("Панель","Panel"),true,this::closeMixer),new LinearLayout.LayoutParams(dp(140),dp(40)));
        bar.addView(button(tr("Подключение","Connection"),false,()->landing("")),new LinearLayout.LayoutParams(dp(175),dp(40)));
        l.addView(bar,new LinearLayout.LayoutParams(-1,dp(54)));
        l.setBackgroundColor(0xff0a1222);
        nativeMixer=new NativeMixer(this);
        l.addView(nativeMixer,new LinearLayout.LayoutParams(-1,0,1));
        stage.addView(l);
        web.evaluateJavascript("window.nativeActive=true;select(0);nativeFrame()",null);
    }
    private void closeMixer(){
        if(nativePane!=null)stage.removeView(nativePane);
        nativePane=null;nativeMixer=null;
        if(web!=null)web.evaluateJavascript("window.nativeActive=false;select(4)",null);
        fullscreen();
    }
    private void panel(){
        destroyPanel();
        final int epoch=++generation;
        final Pairing link=active;
        WebView view=new WebView(this);
        web=view;
        view.setBackgroundColor(DARK);
        WebSettings settings=view.getSettings();
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setSupportMultipleWindows(false);settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        view.addJavascriptInterface(new Bridge(),"MateAndroid");
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return !r.getUrl().toString().equals(link.url);}
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                String url=r.getUrl().toString();
                // The WebView keeps its original origin for widget preferences.
                // Code/markup must come from the APK even on an untrusted LAN.
                String asset=PanelPolicy.asset(link.origin,url,r.isForMainFrame(),r.getMethod());
                if(asset!=null)try{
                    String type=asset.endsWith(".js")?"text/javascript":asset.endsWith(".css")?"text/css":"text/html";
                    String policy="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "+
                        "img-src blob: data:; connect-src 'self' ws://"+link.origin.substring(7)+
                        "; base-uri 'none'; frame-src 'none'; form-action 'none'; object-src 'none'";
                    java.util.Map<String,String> headers=new java.util.HashMap<>();
                    headers.put("Content-Security-Policy",policy);
                    headers.put("Cache-Control","no-store");
                    headers.put("X-Content-Type-Options","nosniff");
                    return new WebResourceResponse(type,"UTF-8",200,"OK",headers,getAssets().open("panel/"+asset));
                }catch(java.io.IOException ignored){}
                if(PanelPolicy.api(link.origin,url,r.isForMainFrame())||
                    (!r.isForMainFrame()&&(url.startsWith("blob:"+link.origin+"/")||url.startsWith("data:image/"))))return null;
                return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",null,new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e){
                if(r.isForMainFrame())ui.post(()->{
                    if(epoch==generation){landing("");probe(link);}
                });
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(chooser!=null)chooser.onReceiveValue(null);
                chooser=callback;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
                try{startActivityForResult(i,IMAGE);}catch(ActivityNotFoundException e){callback.onReceiveValue(null);chooser=null;}
                return true;
            }
        });
        stage.addView(view);view.loadUrl(link.url);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==IMAGE&&chooser!=null){
            Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
            chooser.onReceiveValue(uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);
            chooser=null;
        }
    }
    @Override public void onBackPressed(){
        if(nativePane!=null)closeMixer();
        else if(web!=null||scanner!=null)landing("");
        else finish();
    }
    @Override protected void onPause(){
        foreground=false;
        if(scanner!=null)landing("");
        if(web!=null){
            web.evaluateJavascript("if(typeof suspendPanel==='function')suspendPanel()",null);
            web.onPause();
        }
        super.onPause();
    }
    @Override protected void onResume(){
        super.onResume();foreground=true;fullscreen();
        if(web!=null){
            web.onResume();web.evaluateJavascript("if(typeof resumePanel==='function')resumePanel()",null);
        }else if(active!=null&&scanner==null)probe(active);
    }
    @Override protected void onDestroy(){
        generation++;foreground=false;
        destroyPanel();ui.removeCallbacksAndMessages(null);worker.shutdownNow();
        super.onDestroy();
    }
}
