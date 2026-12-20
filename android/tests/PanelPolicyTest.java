package io.github.apdulium.matemixer;

public class PanelPolicyTest {
    static void check(boolean ok){if(!ok)throw new AssertionError();}
    public static void main(String[] args){
        String pc="http://10.0.0.12:48731",key="0".repeat(48);
        for(String suffix:new String[]{"/","/#"+key})
            check("panel.html".equals(PanelPolicy.asset(pc,pc+suffix,true,"GET")));
        check("dashboard.js".equals(PanelPolicy.asset(pc,pc+"/dashboard.js",false,"GET")));
        check("v2.css".equals(PanelPolicy.asset(pc,pc+"/v2.css",false,"GET")));
        check(PanelPolicy.api(pc,pc+"/api/notifications?preview=false",false));
        check(!PanelPolicy.api(pc,pc+"/api/notifications",true));
        for(String url:new String[]{pc+"/panel.html",pc+"/foo/a.js",pc+"/xml",pc+"/panel.js?data",pc+"/%2Fdashboard.js",pc+"/../x.css","http://10.0.0.7:48731/api/notifications",pc+".invalid/api/ping"}){
            check(PanelPolicy.asset(pc,url,false,"GET")==null);
            check(!PanelPolicy.api(pc,url,false));
        }
        check(PanelPolicy.asset(pc,pc+"/panel.js",true,"GET")==null);
        check(PanelPolicy.asset(pc,pc+"/panel.js",false,"POST")==null);
        check(PanelPolicy.clip("a🎧b",2).equals("a…"));
        check(PanelPolicy.clip(" x\ny ",8).equals("x y"));
        System.out.println("Bundled panel routing, API boundary and notification text OK");
    }
}
