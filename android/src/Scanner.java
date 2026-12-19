package io.github.apdulium.matemixer;

import android.content.Context;
import android.hardware.Camera;
import android.os.SystemClock;
import android.view.Surface;
import android.view.SurfaceView;
import android.view.SurfaceHolder;
import android.view.WindowManager;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.PlanarYUVLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;

// Local decoding also works on tablets without Google Play services.
@SuppressWarnings("deprecation")
final class Scanner extends SurfaceView implements SurfaceHolder.Callback {
    private final Consumer<String> result;
    private final Runnable error;
    private Camera camera;
    private final ExecutorService decoder=Executors.newSingleThreadExecutor();
    private volatile boolean busy,closed;
    private long last;
    Scanner(Context context,Consumer<String> result,Runnable error){
        super(context);
        this.result=result;
        this.error=error;
        getHolder().addCallback(this);
    }
    public void surfaceCreated(SurfaceHolder holder){
        if(closed)return;
        try{
            camera=Camera.open();
            Camera.Parameters params=camera.getParameters();
            List<String> modes=params.getSupportedFocusModes();
            if(modes!=null&&modes.contains(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE))
                params.setFocusMode(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE);
            Camera.Size choice=null;
            for(Camera.Size size:params.getSupportedPreviewSizes()){
                if(size.width<=1440&&size.height<=1080&&(choice==null||size.width>choice.width))choice=size;
            }
            if(choice!=null)params.setPreviewSize(choice.width,choice.height);
            camera.setParameters(params);
            Camera.CameraInfo info=new Camera.CameraInfo();
            for(int i=0;i<Camera.getNumberOfCameras();i++){
                Camera.getCameraInfo(i,info);
                if(info.facing==Camera.CameraInfo.CAMERA_FACING_BACK)break;
            }
            int rotation=((WindowManager)getContext().getSystemService(Context.WINDOW_SERVICE)).getDefaultDisplay().getRotation();
            int degrees=rotation==Surface.ROTATION_90?90:rotation==Surface.ROTATION_180?180:rotation==Surface.ROTATION_270?270:0;
            camera.setDisplayOrientation((info.orientation-degrees+360)%360);
            camera.setPreviewDisplay(holder);
            Camera.Size size=camera.getParameters().getPreviewSize();
            camera.setPreviewCallback((data,source)->{
                if(busy||closed||data==null||SystemClock.elapsedRealtime()-last<220)return;
                last=SystemClock.elapsedRealtime();
                busy=true;
                final byte[] luminance=java.util.Arrays.copyOf(data,size.width*size.height);
                decoder.execute(()->{
                    try{
                        PlanarYUVLuminanceSource image=new PlanarYUVLuminanceSource(luminance,size.width,size.height,0,0,size.width,size.height,false);
                        String text=new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(image))).getText();
                        if(Pairing.parse(text)!=null)post(()->{if(!closed)result.accept(text);});
                    }catch(Exception ignored){}finally{busy=false;}
                });
            });
            camera.startPreview();
        }catch(Exception ex){close();post(error);}
    }
    public void surfaceChanged(SurfaceHolder holder,int f,int w,int h){}
    public void surfaceDestroyed(SurfaceHolder holder){close();}
    void close(){
        closed=true;
        if(camera!=null){
            try{camera.setPreviewCallback(null);camera.stopPreview();}catch(RuntimeException ignored){}
            camera.release();
            camera=null;
        }
        decoder.shutdown();
    }
}
