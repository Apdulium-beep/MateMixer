package io.github.apdulium.matemixer;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.PlanarYUVLuminanceSource;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import com.google.zxing.qrcode.QRCodeWriter;
public final class PairingTest {
    private static void check(boolean b){if(!b)throw new AssertionError();}
    public static void main(String[] args) throws Exception {
        String token="ABCDEF01".repeat(6);
        for(String host:new String[]{"127.0.0.1","10.9.4.3","172.16.0.1","172.31.1.40","192.168.65.2"}){
            String url="http://"+host+":48731/#"+token;
            Pairing p=Pairing.parse(url);
            check(p!=null&&url.equals(p.url)&&token.equals(p.key));
            BitMatrix code=new QRCodeWriter().encode(url,BarcodeFormat.QR_CODE,420,420);
            byte[] data=new byte[420*420];
            for(int y=0;y<420;y++)for(int x=0;x<420;x++)data[y*420+x]=(byte)(code.get(x,y)?0:255);
            PlanarYUVLuminanceSource image=new PlanarYUVLuminanceSource(data,420,420,0,0,420,420,false);
            String read=new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(image))).getText();
            check(Pairing.parse(read).url.equals(url));
        }
        for(String link:new String[]{"https://10.1.1.1:48731/","file:///","javascript:","http://10.0.0.1:48731/blocked",
            "http://host:48731/","http://10.0.0.1:48731/?x=1","http://127.0.0.1:22/","http://user@10.0.0.1:48731/",
            "http://172.32.1.1:48731/","http://192.0.2.1:48731/","http://172.15.3.8:48731/","http://192.168.1.999:48731/"})
            check(Pairing.parse(link+"#"+token)==null);
        check(Pairing.parse("http://127.0.0.1:48731/#abc")==null);
        check(Pairing.parse("http://127.0.0.1:48731/#"+token+"1")==null);
        System.out.println("Pairing: 5 valid QR round trips, 14 invalid links rejected");
    }
}
