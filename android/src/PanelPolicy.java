package io.github.apdulium.matemixer;

final class PanelPolicy {
    private PanelPolicy(){}
    static String asset(String origin,String url,boolean mainFrame,String method){
        if(!"GET".equals(method)||!url.startsWith(origin+"/"))return null;
        String path=url.substring(origin.length()+1);
        if(mainFrame)return path.isEmpty()||path.matches("#[a-fA-F0-9]{48}")?"panel.html":null;
        return path.matches("[a-z0-9-]+\\.(js|css)")?path:null;
    }
    static boolean api(String origin,String url,boolean mainFrame){
        return !mainFrame&&url.startsWith(origin+"/api/");
    }
    static String clip(String value,int limit){
        value=value.replace('\r',' ').replace('\n',' ').trim();
        if(value.length()<=limit)return value;
        if(Character.isHighSurrogate(value.charAt(limit-1)))limit--;
        return value.substring(0,limit)+"…";
    }
}
