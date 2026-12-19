package io.github.apdulium.matemixer;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class SavedConnection {
    private final SharedPreferences store;
    private static final String ALIAS="MateMixerConnection";
    SavedConnection(Context context){store=context.getSharedPreferences("private-link",Context.MODE_PRIVATE);}
    private SecretKey key() throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
        KeyGenerator kg=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return kg.generateKey();
    }
    boolean save(Pairing link){
        try{
            Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE,key());
            byte[] data=c.doFinal(link.url.getBytes(StandardCharsets.UTF_8));
            store.edit().putString("iv",Base64.encodeToString(c.getIV(),Base64.NO_WRAP))
                .putString("link",Base64.encodeToString(data,Base64.NO_WRAP)).apply();
            return true;
        }catch(Exception e){clear();return false;}
    }
    Pairing read(){
        if(!store.contains("link"))return null;
        try{
            Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
            byte[] iv=Base64.decode(store.getString("iv",""),Base64.NO_WRAP);
            c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,iv));
            return Pairing.parse(new String(c.doFinal(Base64.decode(store.getString("link",""),Base64.NO_WRAP)),StandardCharsets.UTF_8));
        }catch(Exception e){clear();return null;}
    }
    void clear(){store.edit().clear().apply();}
}
