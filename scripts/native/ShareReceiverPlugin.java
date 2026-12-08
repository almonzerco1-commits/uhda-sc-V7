package com.jdco.uhad;

import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;

@CapacitorPlugin(name = "ShareReceiver")
public class ShareReceiverPlugin extends Plugin {

  private static String safe(String s) {
    return s == null ? "file" : s.replaceAll("[^A-Za-z0-9._-]", "_");
  }

  private String displayName(Uri u) {
    String n = null;
    try (Cursor c = getContext().getContentResolver().query(u, null, null, null, null)) {
      if (c != null && c.moveToFirst()) {
        int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
        if (i >= 0) n = c.getString(i);
      }
    } catch (Exception e) {
      n = null;
    }
    return n == null ? "shared" : n;
  }

  private JSObject copyToCache(Uri u) throws Exception {
    String name = displayName(u);
    String mime = getContext().getContentResolver().getType(u);
    File f = new File(getContext().getCacheDir(), "sh-" + System.nanoTime() + "-" + safe(name));
    try (InputStream in = getContext().getContentResolver().openInputStream(u);
         OutputStream out = new FileOutputStream(f)) {
      byte[] buf = new byte[65536];
      int n;
      while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
    }
    JSObject o = new JSObject();
    o.put("name", name);
    o.put("mime", mime == null ? "" : mime);
    o.put("path", f.getAbsolutePath());
    return o;
  }

  /** يعيد الملفات المشاركة إلى التطبيق مرة واحدة فقط */
  @PluginMethod
  public void getShared(PluginCall call) {
    JSArray out = new JSArray();
    try {
      Intent in = getActivity().getIntent();
      String act = in == null ? null : in.getAction();
      if (Intent.ACTION_SEND.equals(act) || Intent.ACTION_SEND_MULTIPLE.equals(act)) {
        ArrayList<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(act)) {
          Uri u = in.getParcelableExtra(Intent.EXTRA_STREAM);
          if (u != null) uris.add(u);
        } else {
          ArrayList<Uri> l = in.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
          if (l != null) uris.addAll(l);
        }
        for (Uri u : uris) out.put(copyToCache(u));
        getActivity().setIntent(new Intent());
      }
      JSObject res = new JSObject();
      res.put("files", out);
      call.resolve(res);
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  /** يحوّل صفحة من PDF إلى صورة JPEG بأعلى دقة (الضلع الأطول حتى maxSide) */
  @PluginMethod
  public void renderPdf(PluginCall call) {
    try {
      String path = call.getString("path", "");
      int index = call.getInt("index", 0);
      int maxSide = call.getInt("maxSide", 4500);
      ParcelFileDescriptor pfd = ParcelFileDescriptor.open(new File(path), ParcelFileDescriptor.MODE_READ_ONLY);
      PdfRenderer r = new PdfRenderer(pfd);
      int count = r.getPageCount();
      if (index < 0 || index >= count) {
        r.close();
        pfd.close();
        call.reject("رقم صفحة غير صالح");
        return;
      }
      PdfRenderer.Page p = r.openPage(index);
      float pw = p.getWidth(), ph = p.getHeight();
      float s = Math.min(maxSide / Math.max(pw, ph), 8f);
      int w = Math.round(pw * s), h = Math.round(ph * s);
      Bitmap bm = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
      bm.eraseColor(Color.WHITE);
      p.render(bm, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
      p.close();
      r.close();
      pfd.close();
      File out = new File(getContext().getCacheDir(), "pdfp-" + System.nanoTime() + ".jpg");
      try (FileOutputStream fo = new FileOutputStream(out)) {
        bm.compress(Bitmap.CompressFormat.JPEG, 95, fo);
      }
      bm.recycle();
      JSObject res = new JSObject();
      res.put("pages", count);
      res.put("path", out.getAbsolutePath());
      res.put("w", w);
      res.put("h", h);
      call.resolve(res);
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  /** يحفظ ملفاً مختاراً من داخل التطبيق (PDF) في الكاش ليُقرأ لاحقاً */
  @PluginMethod
  public void importFile(PluginCall call) {
    try {
      String name = call.getString("name", "file.pdf");
      String data = call.getString("data", "");
      File f = new File(getContext().getCacheDir(), "imp-" + System.nanoTime() + "-" + safe(name));
      try (FileOutputStream fo = new FileOutputStream(f)) {
        fo.write(Base64.decode(data, Base64.DEFAULT));
      }
      JSObject res = new JSObject();
      res.put("path", f.getAbsolutePath());
      call.resolve(res);
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  /** يُغلق التطبيق ويعود المستخدم إلى تطبيق SC Scanner */
  @PluginMethod
  public void closeApp(PluginCall call) {
    getActivity().finish();
    call.resolve();
  }
}
