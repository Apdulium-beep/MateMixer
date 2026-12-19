package io.github.apdulium.matemixer;

import java.net.URI;

// Reject foreign links, paths, credentials, DNS and other ports before
// the app can navigate or send any saved connection key.
final class Pairing {
    final String origin;
    final String key;
    final String url;
    private Pairing(String host,String token){
        origin="http://"+host+":48731";
        key=token;
        url=origin+"/#"+key;
    }
    static Pairing parse(String text){
        try {
            URI u=new URI(text.trim());
            String host=u.getHost();
            if(!"http".equals(u.getScheme())||u.getPort()!=48731||host==null||u.getUserInfo()!=null||
                u.getRawQuery()!=null||!"/".equals(u.getRawPath())||u.getRawFragment()==null||
                !u.getRawFragment().matches("[A-Fa-f0-9]{48}"))return null;
            String[] parts=host.split("\\.",-1);
            if(parts.length!=4)return null;
            int[] n=new int[4];
            for(int i=0;i<4;i++){
                if(!parts[i].matches("0|[1-9][0-9]{0,2}"))return null;
                n[i]=Integer.parseInt(parts[i]);if(n[i]>255)return null;
            }
            if(!host.equals("127.0.0.1")&&n[0]!=10&&!(n[0]==192&&n[1]==168)&&!(n[0]==172&&n[1]>=16&&n[1]<=31))return null;
            return new Pairing(host,u.getRawFragment());
        }catch(Exception e){return null;}
    }
}
