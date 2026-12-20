package io.github.apdulium.matemixer;

import android.graphics.*;
import android.text.TextUtils;
import android.text.TextPaint;
import android.view.*;
import android.util.SparseArray;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;

// Android Canvas mixer. It shares the active PC session with the full panel,
// supports multiple simultaneous fingers and never scrolls horizontally.
final class NativeMixer extends View {
    private static final int MINT=0xff72ecd1, PEACH=0xffffbf89, BLUE=0xffa9bfff, WHITE=0xfff3f6ff;
    private final MainActivity host;
    private final Paint brush=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final TextPaint label=new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final ArrayList<Strip> strips=new ArrayList<>();
    private final SparseArray<Strip> fingers=new SparseArray<>();
    private static class Strip {
        String id,name;
        float peak;
        int volume;
        boolean mute;
        final RectF rect=new RectF();
        float top,bottom,button;
    }
    NativeMixer(MainActivity activity){
        super(activity);
        host=activity;
        label.setTextAlign(Paint.Align.CENTER);
        label.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));
        setContentDescription(host.tr("Сенсорный микшер","Touch mixer"));
    }
    void frame(String json){
        try{
            JSONArray list=new JSONArray(json);
            ArrayList<Strip> next=new ArrayList<>();
            for(int i=0;i<list.length()&&i<128;i++){
                JSONObject data=list.getJSONObject(i);
                String id=data.getString("id");
                Strip s=null;
                for(Strip old:strips)if(old.id.equals(id)){s=old;break;}
                if(s==null)s=new Strip();
                s.id=id;s.name=data.getString("name");
                if(fingers.indexOfValue(s)<0)s.volume=data.getInt("volume");
                s.mute=data.optBoolean("mute");
                double v=data.optDouble("peak",0);
                s.peak=(float)Math.max(0,Math.min(1,1+Math.log10(Math.max(.1,v)/100)/3));
                next.add(s);
            }
            if(next.size()!=strips.size())fingers.clear();
            strips.clear();strips.addAll(next);invalidate();
        }catch(Exception ignored){}
    }
    void card(Canvas c,RectF box,float r,int color){
        brush.setColor(color);
        c.drawRoundRect(box,r,r,brush);
    }
    void text(Canvas c,String s,float x,float y,float size,float width,int color){
        label.setColor(color);label.setTextSize(size);
        c.drawText(TextUtils.ellipsize(s,label,Math.max(1,width),TextUtils.TruncateAt.END).toString(),x,y-(label.ascent()+label.descent())*.5f,label);
    }
    @Override protected void onDraw(Canvas c){
        c.drawColor(0xff0a1222);
        int n=strips.size();
        if(n==0){text(c,host.tr("Нет связи с ПК","PC offline"),getWidth()/2f,getHeight()/2f,host.dp(19),getWidth(),WHITE);return;}
        int rows=1;
        double best=-1;
        for(int i=1;i<=n;i++){
            double w=getWidth()/Math.ceil((double)n/i),h=(double)getHeight()/i;
            double score=Math.min(w/104,h/228);
            if(score>best){best=score;rows=i;}
        }
        float h=(float)getHeight()/rows;
        float glow=android.animation.ValueAnimator.areAnimatorsEnabled()?host.lightLevel*.01f:0;
        double time=android.os.SystemClock.uptimeMillis()*.001*(.36+.65*glow);
        int index=0;
        for(int row=0;row<rows;row++){
            int length=(n-index+rows-row-1)/(rows-row);
            float w=(float)getWidth()/length;
            float gap=Math.min(host.dp(5),w*.04f);
            for(int col=0;col<length;col++){
                Strip s=strips.get(index++);
                RectF r=s.rect;r.set(col*w+gap,row*h+gap,(col+1)*w-gap,(row+1)*h-gap);
                int color=s.id.equals("out")?MINT:s.id.equals("mic")?PEACH:BLUE;
                float scale=Math.min(r.height()/280,r.width()/88);
                float radius=Math.min(host.dp(18),r.width()/7);
                card(c,r,radius,s.mute?0xff382335:0xff1a2841);
                float cx=r.centerX(),font=Math.min(host.dp(17),15*scale);
                text(c,s.name,cx,r.top+23*scale,font,r.width()*.92f,WHITE);
                text(c,s.volume+"%",cx,r.top+52*scale,Math.min(host.dp(27),24*scale),r.width(),color);
                s.button=r.bottom-Math.min(host.dp(58),46*scale);
                s.top=r.top+83*scale;
                s.bottom=s.button-24*scale;
                float x=cx-r.width()*.09f,thick=6*scale;
                float handle=s.bottom-(s.bottom-s.top)*s.volume/100f;
                if(glow>0&&!s.mute){
                    double phase=time-index*1.1;
                    float center=cx+r.width()*.22f*(float)Math.sin(phase);
                    float half=r.width()*.13f;
                    float pulse=.5f+.5f*(float)Math.cos(phase*1.4);
                    brush.setColor(color);
                    brush.setAlpha((int)(glow*(128+62*pulse+65*s.peak)));
                    c.drawRoundRect(center-half,r.top,center+half,r.top+2*scale,scale,scale,brush);
                    brush.setAlpha((int)(glow*(22+20*pulse+52*s.peak)));
                    c.drawCircle(x,handle,(17+3*pulse+3*s.peak)*scale,brush);
                    brush.setAlpha((int)(glow*(9+14*pulse+21*s.peak)));
                    c.drawCircle(x,handle,(22+3*pulse+4*s.peak)*scale,brush);
                }
                card(c,new RectF(x-thick,s.top,x+thick,s.bottom),thick,0xff080e1a);
                card(c,new RectF(x-thick,handle,x+thick,s.bottom),thick,color);
                brush.setColor(color);c.drawCircle(x,handle,13*scale,brush);
                brush.setColor(0xff121b2c);c.drawCircle(x,handle,6*scale,brush);
                float bar=r.right-r.width()*.19f;
                for(int j=0;j<28;j++){
                    float y=s.bottom-(s.bottom-s.top)*j/28;
                    int shade=j<20?MINT:j<25?PEACH:0xffff8795;
                    brush.setColor(j<s.peak*28?shade:0xff35435b);
                    c.drawRect(bar-4*scale,y-(s.bottom-s.top)*.028f,bar+4*scale,y,brush);
                }
                RectF btn=new RectF(r.left+gap,s.button,r.right-gap,r.bottom-gap);
                card(c,btn,radius*.7f,s.mute?0xff9f354b:0xff263751);
                text(c,s.mute?host.tr("Включить","Unmute"):host.tr("Отключить","Mute"),cx,btn.centerY(),font*.88f,btn.width()*.92f,WHITE);
            }
        }
    }
    private void drag(Strip s,float y){
        int value=Math.max(0,Math.min(100,Math.round((s.bottom-y)*100/(s.bottom-s.top))));
        if(value==s.volume)return;
        if(value/5!=s.volume/5)host.touch(false);
        s.volume=value;
        host.command(s.id,"volume",value);
        invalidate();
    }
    @Override public boolean onTouchEvent(MotionEvent e){
        int action=e.getActionMasked(),i=e.getActionIndex();
        if(action==MotionEvent.ACTION_DOWN||action==MotionEvent.ACTION_POINTER_DOWN){
            for(Strip s:strips)if(s.rect.contains(e.getX(i),e.getY(i))){
                if(e.getY(i)>=s.button){
                    host.touch(true);host.command(s.id,"mute",s.mute?0:1);
                }else if(e.getY(i)>=s.top-s.rect.height()*.04f&&fingers.indexOfValue(s)<0){
                    fingers.put(e.getPointerId(i),s);drag(s,e.getY(i));
                }
                break;
            }
        }else if(action==MotionEvent.ACTION_MOVE){
            for(int j=0;j<e.getPointerCount();j++){
                Strip s=fingers.get(e.getPointerId(j));
                if(s!=null)drag(s,e.getY(j));
            }
        }else if(action==MotionEvent.ACTION_CANCEL)fingers.clear();
        else if(action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_POINTER_UP)fingers.remove(e.getPointerId(i));
        return true;
    }
}
