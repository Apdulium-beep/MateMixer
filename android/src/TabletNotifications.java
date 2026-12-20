package io.github.apdulium.matemixer;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.Arrays;
import java.util.Comparator;
import org.json.JSONArray;
import org.json.JSONObject;

// No database, forwarding or background collection. A visible Home widget
// asks the system for a fresh snapshot of active notifications.
public final class TabletNotifications extends NotificationListenerService {
    private static volatile TabletNotifications connected;
    @Override public void onListenerConnected(){connected=this;}
    @Override public void onListenerDisconnected(){if(connected==this)connected=null;}
    @Override public void onDestroy(){
        if(connected==this)connected=null;
        super.onDestroy();
    }
    private static String text(Bundle extras,String key,int limit){
        CharSequence value=extras.getCharSequence(key);
        return PanelPolicy.clip(value==null?"":value.toString(),limit);
    }
    private String application(String pkg){
        try{
            PackageManager manager=getPackageManager();
            return PanelPolicy.clip(manager.getApplicationLabel(manager.getApplicationInfo(pkg,0)).toString(),72);
        }catch(Exception e){return PanelPolicy.clip(pkg,72);}
    }
    private JSONArray snapshot(boolean preview){
        JSONArray items=new JSONArray();
        StatusBarNotification[] all=getActiveNotifications();
        if(all==null)return items;
        Arrays.sort(all,Comparator.comparingLong(StatusBarNotification::getPostTime).reversed());
        for(StatusBarNotification entry:all){
            if(items.length()>=20)break;
            try{
                Notification n=entry.getNotification();
                if(!android.os.Process.myUserHandle().equals(entry.getUser())||
                    entry.getPackageName().equals(getPackageName())||entry.isOngoing()||
                    n.visibility==Notification.VISIBILITY_SECRET||(n.flags&Notification.FLAG_GROUP_SUMMARY)!=0)continue;
                JSONObject item=new JSONObject().put("id",entry.getKey().hashCode()).put("time",entry.getPostTime())
                    .put("app",application(entry.getPackageName()));
                if(preview&&n.extras!=null){
                    String title=text(n.extras,Notification.EXTRA_TITLE,140);
                    String body=text(n.extras,Notification.EXTRA_BIG_TEXT,420);
                    if(body.isEmpty())body=text(n.extras,Notification.EXTRA_TEXT,420);
                    if(body.isEmpty())body=text(n.extras,Notification.EXTRA_SUB_TEXT,420);
                    item.put("title",title).put("body",title.equals(body)?"":body);
                }
                items.put(item);
            }catch(Exception ignored){ /* skip one unreadable sender */ }
        }
        return items;
    }
    static String read(Context context,boolean preview){
        try{
            KeyguardManager keyguard=context.getSystemService(KeyguardManager.class);
            if(keyguard.isDeviceLocked())return "{\"state\":\"locked\"}";
            NotificationManager manager=context.getSystemService(NotificationManager.class);
            ComponentName name=new ComponentName(context,TabletNotifications.class);
            // Android 8.0 has the listener but not the permission query (API 27).
            boolean canQuery=android.os.Build.VERSION.SDK_INT>=27;
            if(canQuery&&!manager.isNotificationListenerAccessGranted(name))return "{\"state\":\"off\"}";
            TabletNotifications source=connected;
            if(source==null)return canQuery?"{\"state\":\"busy\"}":"{\"state\":\"off\"}";
            JSONArray items=source.snapshot(preview);
            if(connected!=source||keyguard.isDeviceLocked()||(canQuery&&!manager.isNotificationListenerAccessGranted(name)))
                return "{\"state\":\"off\"}";
            return new JSONObject().put("state","ready").put("items",items).toString();
        }catch(Exception e){return "{\"state\":\"unavailable\"}";}
    }
}
